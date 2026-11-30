"""Group chats and direct messages."""

import pytest

from app.main import app
from app.models import AccountRole
from app.services.object_storage import InMemoryObjectStorage, get_object_storage

CHATS = "/api/v1/chats"
MESSAGES = "/api/v1/chat-messages"


@pytest.fixture
def people(api):
    ids = {n: api.add_user(n) for n in ("ada", "bola", "kofi", "loner")}
    ids["mod"] = api.add_user("mod", AccountRole.MODERATOR)
    abuja = api.add_chapter("Abuja", country_code="NG")
    lagos = api.add_chapter("Lagos", country_code="NG")
    accra = api.add_chapter("Accra", country_code="GH")
    api.add_member(ids["ada"], abuja, "Ada Obi")
    api.add_member(ids["bola"], lagos, "Bola Ade")
    api.add_member(ids["kofi"], accra, "Kofi Mensah")
    api.add_profile(ids["loner"], "No Chapter")
    api.add_profile(ids["mod"], "Moderator")
    return ids


@pytest.fixture
def storage(api):
    store = InMemoryObjectStorage()
    app.dependency_overrides[get_object_storage] = lambda: store
    yield store
    app.dependency_overrides.pop(get_object_storage, None)


def chats(api, user):
    api.act_as(user)
    res = api.client.get(CHATS)
    assert res.status_code == 200, res.text
    return res.json()


def group(api, user, kind):
    return next(g for g in chats(api, user)["groups"] if g["kind"] == kind)


def send(api, chat_id, text="Hello", **extra):
    res = api.client.post(f"{CHATS}/{chat_id}/messages", json={"body": text, **extra})
    assert res.status_code == 201, res.text
    return res.json()


def test_members_get_their_country_and_international_groups(api, people):
    listing = chats(api, people["ada"])
    kinds = [g["kind"] for g in listing["groups"]]
    assert kinds == ["country", "international"]
    country = listing["groups"][0]
    assert country["title"] == "CYC Nigeria" and country["member_count"] == 2
    assert [g["kind"] for g in chats(api, people["loner"])["groups"]] == ["international"]


def test_country_group_is_shared_within_the_country_only(api, people):
    ng = group(api, people["ada"], "country")["id"]
    send(api, ng, "Bible study on Saturday")
    api.act_as(people["bola"])
    page = api.client.get(f"{CHATS}/{ng}/messages").json()
    assert [m["body"] for m in page["messages"]] == ["Bible study on Saturday"]
    assert page["messages"][0]["sender"]["display_name"] == "Ada Obi"
    assert page["messages"][0]["sender"]["subtitle"] == "Abuja"
    api.act_as(people["kofi"])
    assert api.client.get(f"{CHATS}/{ng}/messages").status_code == 404


def test_unread_counts_and_read(api, people):
    intl = group(api, people["ada"], "international")["id"]
    send(api, intl, "Hi everyone")
    send(api, intl, "Prayer at 6pm")
    assert group(api, people["kofi"], "international")["unread_count"] == 2
    assert chats(api, people["kofi"])["unread_total"] == 2
    api.client.post(f"{CHATS}/{intl}/read")
    assert group(api, people["kofi"], "international")["unread_count"] == 0
    # Your own messages are never unread.
    assert group(api, people["ada"], "international")["unread_count"] == 0


def test_polling_returns_only_new_messages(api, people):
    intl = group(api, people["ada"], "international")["id"]
    first = send(api, intl, "one")
    send(api, intl, "two")
    page = api.client.get(f"{CHATS}/{intl}/messages", params={"after": first["created_at"]}).json()
    assert [m["body"] for m in page["messages"]] == ["two"]


def test_direct_messages_are_private_and_notify(api, people):
    api.act_as(people["ada"])
    dm = api.client.post(f"{CHATS}/direct", json={"user_id": str(people["kofi"])}).json()
    assert dm["kind"] == "direct" and dm["title"] == "Kofi Mensah"
    again = api.client.post(f"{CHATS}/direct", json={"user_id": str(people["kofi"])}).json()
    assert again["id"] == dm["id"]
    send(api, dm["id"], "Hey Kofi")

    listing = chats(api, people["kofi"])
    assert [c["title"] for c in listing["direct"]] == ["Ada Obi"]
    assert listing["direct"][0]["unread_count"] == 1
    notes = api.client.get("/api/v1/notifications").json()
    items = notes["items"] if isinstance(notes, dict) else notes
    assert any("Ada Obi" in n["title"] for n in items)

    api.act_as(people["bola"])
    assert api.client.get(f"{CHATS}/{dm['id']}/messages").status_code == 404
    assert api.client.post(f"{CHATS}/direct", json={"user_id": str(people["bola"])}).status_code == 400


def test_reactions(api, people):
    intl = group(api, people["ada"], "international")["id"]
    message = send(api, intl, "Amen")
    api.act_as(people["kofi"])
    res = api.client.put(f"{MESSAGES}/{message['id']}/reactions/🙏")
    assert res.status_code == 200
    assert res.json()["reactions"] == [{"emoji": "🙏", "count": 1, "mine": True, "names": ["You"]}]
    api.act_as(people["ada"])
    seen = api.client.get(f"{CHATS}/{intl}/messages").json()["messages"][0]["reactions"]
    assert seen == [{"emoji": "🙏", "count": 1, "mine": False, "names": ["Kofi"]}]
    assert api.client.put(f"{MESSAGES}/{message['id']}/reactions/💀").status_code == 400
    api.act_as(people["kofi"])
    assert api.client.delete(f"{MESSAGES}/{message['id']}/reactions/🙏").json()["reactions"] == []


def test_deleting_messages(api, people):
    intl = group(api, people["ada"], "international")["id"]
    mine = send(api, intl, "oops")
    api.act_as(people["kofi"])
    assert api.client.delete(f"{MESSAGES}/{mine['id']}").status_code == 403
    api.act_as(people["mod"])
    assert api.client.delete(f"{MESSAGES}/{mine['id']}").status_code == 204
    page = api.client.get(f"{CHATS}/{intl}/messages").json()
    assert page["messages"][0]["deleted"] is True and page["messages"][0]["body"] is None


def test_voice_note_upload(api, people, storage):
    intl = group(api, people["ada"], "international")["id"]
    intent = api.client.post(
        f"{CHATS}/{intl}/attachments/upload-intent",
        json={"kind": "audio", "content_type": "audio/mp4", "size_bytes": 300_000},
    )
    assert intent.status_code == 200, intent.text
    key = intent.json()["object_key"]
    storage.put(key, "audio/mp4", 300_000)
    message = send(api, intl, None, kind="audio", attachment_key=key, duration_seconds=42)
    assert message["kind"] == "audio" and message["duration_seconds"] == 42
    assert message["attachment_url"]
    # Someone else's upload key can't be reused.
    api.act_as(people["kofi"])
    res = api.client.post(f"{CHATS}/{intl}/messages", json={"kind": "audio", "attachment_key": key})
    assert res.status_code == 400


def test_empty_and_guest_messages_refused(api, people):
    intl = group(api, people["ada"], "international")["id"]
    assert api.client.post(f"{CHATS}/{intl}/messages", json={"body": "   "}).status_code == 400
    api.act_as(None)
    # (Without a token the real API answers 401 before reaching chat.)
    assert api.client.get(CHATS).status_code in (401, 403)


def test_members_search(api, people):
    ng = group(api, people["ada"], "country")["id"]
    res = api.client.get(f"{CHATS}/{ng}/members", params={"q": "bol"})
    assert [p["display_name"] for p in res.json()] == ["Bola Ade"]
