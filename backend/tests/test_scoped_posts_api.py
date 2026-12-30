"""Platform-wide and department posts, and admins posting in a Chapter."""

import pytest

from app.models import AccountRole
from app.models.chapter_management import Department

API = "/api/v1"


@pytest.fixture
def world(api):
    """An admin, an app moderator, two Members in the Choir department, one in
    Ushering, and a Chapter that Alice belongs to."""
    ids = {name: api.add_user(name) for name in ("alice", "bob", "carol")}
    ids["admin"] = api.add_user("admin", AccountRole.ADMIN)
    ids["mod"] = api.add_user("mod", AccountRole.MODERATOR)
    with api.session_factory() as db:
        choir = Department(name="Choir")
        ushers = Department(name="Ushering")
        db.add_all([choir, ushers])
        db.commit()
        choir_id, ushers_id = choir.id, ushers.id
    cid = api.add_chapter("Abuja")
    api.add_member(ids["alice"], cid, "Alice")
    api.add_profile(ids["alice"], "Alice", department_id=choir_id)
    api.add_profile(ids["bob"], "Bob", department_id=choir_id)
    api.add_profile(ids["carol"], "Carol", department_id=ushers_id)
    api.add_profile(ids["admin"], "CYC Admin")
    return {"choir": str(choir_id), "ushers": str(ushers_id), "chapter_id": str(cid), **ids}


def as_user(api, user_id):
    api.act_as(user_id)
    return api.client


# Platform posts


def test_admin_posts_to_the_whole_platform(api, world):
    response = as_user(api, world["admin"]).post(
        f"{API}/platform/posts", json={"body": "Happy new year, CYC!"}
    )
    assert response.status_code == 201
    post = response.json()
    assert post["scope"] == "platform"
    assert post["chapter_id"] is None and post["department_id"] is None
    assert post["author_name"] == "CYC Admin"


@pytest.mark.parametrize("who", ["alice", "mod"])
def test_only_admins_post_to_the_platform(api, world, who):
    response = as_user(api, world[who]).post(f"{API}/platform/posts", json={"body": "Hi"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "admin_only"


def test_everyone_reads_and_comments_on_platform_posts(api, world):
    post = as_user(api, world["admin"]).post(
        f"{API}/platform/posts", json={"body": "Fasting week starts Monday"}
    ).json()

    feed = as_user(api, world["carol"]).get(f"{API}/platform/posts").json()
    assert [p["id"] for p in feed["items"]] == [post["id"]]

    comment = api.client.post(f"{API}/posts/{post['id']}/comments", json={"body": "Amen"})
    assert comment.status_code == 201
    assert comment.json()["author_name"] == "Carol"

    as_user(api, world["admin"])
    reply = api.client.post(f"{API}/posts/{post['id']}/comments", json={"body": "God bless"})
    assert reply.status_code == 201
    comments = api.client.get(f"{API}/posts/{post['id']}/comments").json()["items"]
    assert [c["body"] for c in comments] == ["Amen", "God bless"]
    assert api.client.get(f"{API}/posts/{post['id']}").json()["comment_count"] == 2


def test_platform_posts_show_on_home(api, world):
    as_user(api, world["admin"]).post(f"{API}/platform/posts", json={"body": "Welcome"})
    home = as_user(api, world["alice"]).get(f"{API}/me/home").json()
    assert [p["body"] for p in home["announcements"]] == ["Welcome"]


def test_moderator_removes_a_comment_on_a_platform_post(api, world):
    post = as_user(api, world["admin"]).post(
        f"{API}/platform/posts", json={"body": "Note"}
    ).json()
    comment = as_user(api, world["bob"]).post(
        f"{API}/posts/{post['id']}/comments", json={"body": "spam"}
    ).json()
    assert as_user(api, world["carol"]).delete(f"{API}/comments/{comment['id']}").status_code == 403
    assert as_user(api, world["mod"]).delete(f"{API}/comments/{comment['id']}").status_code == 204
    assert as_user(api, world["mod"]).delete(f"{API}/posts/{post['id']}").status_code == 204


# Department posts


def test_admin_posts_to_a_department(api, world):
    response = as_user(api, world["admin"]).post(
        f"{API}/departments/{world['choir']}/posts", json={"body": "Rehearsal at 4pm"}
    )
    assert response.status_code == 201
    assert response.json()["scope"] == "department"
    assert response.json()["department_id"] == world["choir"]


def test_members_cannot_post_to_a_department(api, world):
    response = as_user(api, world["alice"]).post(
        f"{API}/departments/{world['choir']}/posts", json={"body": "Hi"}
    )
    assert response.status_code == 403


def test_only_the_department_sees_and_comments(api, world):
    post = as_user(api, world["admin"]).post(
        f"{API}/departments/{world['choir']}/posts", json={"body": "New songs"}
    ).json()
    url = f"{API}/departments/{world['choir']}/posts"

    assert len(as_user(api, world["bob"]).get(url).json()["items"]) == 1
    assert api.client.post(f"{API}/posts/{post['id']}/comments", json={"body": "Yes"}).status_code == 201

    as_user(api, world["carol"])  # Ushering, not Choir
    assert api.client.get(url).status_code == 403
    assert api.client.get(f"{API}/posts/{post['id']}").status_code == 404
    assert api.client.post(f"{API}/posts/{post['id']}/comments", json={"body": "x"}).status_code == 404

    # Staff see every department.
    assert len(as_user(api, world["mod"]).get(url).json()["items"]) == 1


def test_department_feeds_are_separate(api, world):
    as_user(api, world["admin"])
    api.client.post(f"{API}/departments/{world['choir']}/posts", json={"body": "Choir"})
    api.client.post(f"{API}/departments/{world['ushers']}/posts", json={"body": "Ushers"})
    api.client.post(f"{API}/platform/posts", json={"body": "Everyone"})
    choir = api.client.get(f"{API}/departments/{world['choir']}/posts").json()["items"]
    platform = api.client.get(f"{API}/platform/posts").json()["items"]
    assert [p["body"] for p in choir] == ["Choir"]
    assert [p["body"] for p in platform] == ["Everyone"]


def test_unknown_department_is_404(api, world):
    url = f"{API}/departments/00000000-0000-0000-0000-000000000000/posts"
    assert as_user(api, world["admin"]).get(url).status_code == 404


def test_deleting_a_department_deletes_its_posts(api, world):
    as_user(api, world["admin"])
    post = api.client.post(
        f"{API}/departments/{world['ushers']}/posts", json={"body": "Bye"}
    ).json()
    api.client.post(f"{API}/posts/{post['id']}/comments", json={"body": "ok"})
    assert api.client.delete(f"{API}/departments/{world['ushers']}").status_code == 204
    assert api.client.get(f"{API}/posts/{post['id']}").status_code == 404


def test_reacting_follows_the_same_rules(api, world):
    post = as_user(api, world["admin"]).post(
        f"{API}/departments/{world['choir']}/posts", json={"body": "React"}
    ).json()
    as_user(api, world["carol"])
    url = f"{API}/reactions/posts/{post['id']}"
    assert api.client.put(url, json={"reaction_type": "like"}).status_code == 404
    as_user(api, world["bob"])
    assert api.client.put(url, json={"reaction_type": "like"}).status_code in (200, 201)


# Chapter posts


def test_admin_posts_and_comments_in_any_chapter(api, world):
    as_user(api, world["admin"])
    post = api.client.post(
        f"{API}/chapters/{world['chapter_id']}/posts", json={"body": "Visiting Sunday"}
    )
    assert post.status_code == 201
    assert post.json()["scope"] == "chapter"
    comment = api.client.post(
        f"{API}/posts/{post.json()['id']}/comments", json={"body": "See you"}
    )
    assert comment.status_code == 201
    feed = as_user(api, world["alice"]).get(f"{API}/chapters/{world['chapter_id']}/posts")
    assert [p["body"] for p in feed.json()["items"]] == ["Visiting Sunday"]
