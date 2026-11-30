"""Group chats (your country, and everyone) and one-to-one messages.

Who can see what:
- The country group: members whose Chapter is in that country.
- The international group: every member with a profile.
- A direct chat: its two people.
Guests (not signed in) can't use chat. Suspended accounts can't sign in.
"""

import uuid
from collections import defaultdict
from datetime import UTC, datetime, timedelta

from sqlalchemy import and_, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.identity import UserId
from app.models.chapter import Chapter
from app.models.chat import ChatConversation, ChatMessage, ChatParticipant, ChatReaction
from app.models.notification import NotificationType
from app.models.user import AccountRole, User
from app.models.user_profile import UserProfile
from app.schemas.chat import (
    ATTACHMENT_TYPES,
    ChatList,
    ChatMessageCreate,
    ChatMessagePage,
    ChatMessageRead,
    ChatPerson,
    ChatPreview,
    ChatSummary,
    ChatUploadRequest,
    ReactionSummary,
)
from app.schemas.resource import FileUploadIntent
from app.services.errors import Forbidden, InvalidInput, NotFound, ServiceUnavailable
from app.services.object_storage import ObjectStorage, StorageUnavailable

INTERNATIONAL = "international"
REACTIONS = ("👍", "❤️", "🙏", "🙌", "😂", "🔥")
MAX_ATTACHMENT = {"image": 15 * 1024 * 1024, "video": 200 * 1024 * 1024, "audio": 25 * 1024 * 1024}
PAGE_SIZE = 40

COUNTRY_NAMES = {
    "NG": "Nigeria", "GH": "Ghana", "KE": "Kenya", "ZA": "South Africa", "CM": "Cameroon", "BJ": "Benin",
    "TG": "Togo", "SL": "Sierra Leone", "LR": "Liberia", "GB": "United Kingdom", "IE": "Ireland",
    "US": "United States", "CA": "Canada", "DE": "Germany", "FR": "France", "NL": "Netherlands",
    "IT": "Italy", "ES": "Spain", "AE": "United Arab Emirates", "AU": "Australia",
}

NOT_FOUND = NotFound("chat_not_found", "That chat doesn't exist or isn't yours.")
UNAVAILABLE = ServiceUnavailable("storage_unavailable", "File storage is not available right now.")


def _now() -> datetime:
    return datetime.now(UTC)


def _utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=UTC)


def country_name(code: str | None) -> str:
    return COUNTRY_NAMES.get((code or "").upper(), (code or "").upper())


# Who the viewer is


def _profile(db: Session, user_id: UserId) -> UserProfile:
    profile = db.get(UserProfile, user_id)
    if profile is None:
        raise Forbidden("profile_required", "Finish setting up your profile to use chat.")
    return profile


def _country_of(db: Session, profile: UserProfile) -> str | None:
    if profile.chapter_id is None:
        return None
    return db.scalar(select(Chapter.country_code).where(Chapter.id == profile.chapter_id))


def _is_staff(db: Session, user_id: UserId) -> bool:
    role = db.scalar(select(User.account_role).where(User.id == user_id))
    return role in (AccountRole.ADMIN, AccountRole.MODERATOR)


# Conversations


def _group(db: Session, key: str, kind: str, country: str | None = None) -> ChatConversation:
    convo = db.scalar(select(ChatConversation).where(ChatConversation.group_key == key))
    if convo is not None:
        return convo
    convo = ChatConversation(kind=kind, group_key=key, country_code=country)
    db.add(convo)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        convo = db.scalar(select(ChatConversation).where(ChatConversation.group_key == key))
    return convo


def _my_groups(db: Session, user_id: UserId) -> list[ChatConversation]:
    profile = _profile(db, user_id)
    groups = []
    country = _country_of(db, profile)
    if country:
        groups.append(_group(db, f"country:{country}", "country", country))
    groups.append(_group(db, INTERNATIONAL, "international"))
    return groups


def _direct_key(a: UserId, b: UserId) -> str:
    low, high = sorted([str(a), str(b)])
    return f"direct:{low}:{high}"


def _participant(db: Session, convo_id: uuid.UUID, user_id: UserId) -> ChatParticipant | None:
    return db.scalar(
        select(ChatParticipant).where(
            ChatParticipant.conversation_id == convo_id, ChatParticipant.user_id == user_id
        )
    )


def _can_see(db: Session, user_id: UserId, convo: ChatConversation) -> bool:
    if convo.kind == "direct":
        return _participant(db, convo.id, user_id) is not None
    profile = db.get(UserProfile, user_id)
    if profile is None:
        return False
    if convo.kind == "international":
        return True
    return _country_of(db, profile) == convo.country_code


def _conversation(db: Session, user_id: UserId, convo_id: uuid.UUID) -> ChatConversation:
    convo = db.get(ChatConversation, convo_id)
    if convo is None or not _can_see(db, user_id, convo):
        raise NOT_FOUND
    return convo


def _member_count(db: Session, convo: ChatConversation) -> int:
    if convo.kind == "direct":
        return 2
    query = (
        select(func.count())
        .select_from(UserProfile)
        .join(User, User.id == UserProfile.user_id)
        .where(User.is_active.is_(True))
    )
    if convo.kind == "country":
        query = query.join(Chapter, Chapter.id == UserProfile.chapter_id).where(
            Chapter.country_code == convo.country_code
        )
    return db.scalar(query) or 0


def _people(db: Session, user_ids: set) -> dict:
    """Display names, photos and Chapter names for the given people."""
    ids = [i for i in user_ids if i is not None]
    if not ids:
        return {}
    rows = db.execute(
        select(UserProfile.user_id, UserProfile.display_name, UserProfile.avatar_url, Chapter.name)
        .outerjoin(Chapter, Chapter.id == UserProfile.chapter_id)
        .where(UserProfile.user_id.in_(ids))
    ).all()
    return {
        row[0]: ChatPerson(user_id=row[0], display_name=row[1], avatar_url=row[2], subtitle=row[3]) for row in rows
    }


def _preview(message: ChatMessage, user_id: UserId, people: dict) -> ChatPreview:
    if message.deleted_at:
        text = "Message removed"
    elif message.kind == "audio":
        secs = message.duration_seconds or 0
        text = f"🎤 Voice note ({secs // 60}:{secs % 60:02d})"
    elif message.kind == "video":
        text = f"🎬 {message.body or 'Video'}"
    elif message.kind == "image":
        text = f"📷 {message.body or 'Photo'}"
    else:
        text = message.body or ""
    sender = people.get(message.sender_id)
    return ChatPreview(
        text=text,
        kind=message.kind,
        sender_name=sender.display_name if sender else None,
        mine=message.sender_id == user_id,
        created_at=message.created_at,
    )


def _summary(db: Session, user_id: UserId, convo: ChatConversation) -> ChatSummary:
    last = db.scalar(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == convo.id)
        .order_by(ChatMessage.created_at.desc())
        .limit(1)
    )
    me = _participant(db, convo.id, user_id)
    unread_query = select(func.count()).select_from(ChatMessage).where(
        ChatMessage.conversation_id == convo.id,
        ChatMessage.deleted_at.is_(None),
        ChatMessage.sender_id != user_id,
    )
    if me is not None and me.last_read_at is not None:
        unread_query = unread_query.where(ChatMessage.created_at > me.last_read_at)
    elif me is None and convo.kind != "direct":
        # Never opened this group: count the last day only, not all history.
        unread_query = unread_query.where(ChatMessage.created_at > _now() - timedelta(days=1))
    unread = db.scalar(unread_query) or 0

    other = None
    if convo.kind == "direct":
        other_id = db.scalar(
            select(ChatParticipant.user_id).where(
                ChatParticipant.conversation_id == convo.id, ChatParticipant.user_id != user_id
            )
        )
        other = _people(db, {other_id}).get(other_id)
    people = _people(db, {last.sender_id} if last else set())

    if convo.kind == "international":
        title, subtitle = "CYC International", "CYC members around the world"
    elif convo.kind == "country":
        name = country_name(convo.country_code)
        title, subtitle = f"CYC {name}", f"All CYC members in {name}"
    else:
        title = other.display_name if other else "Deleted user"
        subtitle = (other.subtitle if other else None) or "Direct message"

    return ChatSummary(
        id=convo.id,
        kind=convo.kind,
        title=title,
        subtitle=subtitle,
        member_count=_member_count(db, convo),
        unread_count=unread,
        last_message=_preview(last, user_id, people) if last else None,
        last_message_at=convo.last_message_at,
        other=other,
    )


def list_chats(db: Session, user_id: UserId) -> ChatList:
    groups = [_summary(db, user_id, c) for c in _my_groups(db, user_id)]
    db.commit()
    direct_convos = db.scalars(
        select(ChatConversation)
        .join(ChatParticipant, ChatParticipant.conversation_id == ChatConversation.id)
        .where(
            ChatConversation.kind == "direct",
            ChatParticipant.user_id == user_id,
            ChatConversation.last_message_at.is_not(None),
        )
        .order_by(ChatConversation.last_message_at.desc())
        .limit(100)
    ).all()
    direct = [_summary(db, user_id, c) for c in direct_convos]
    return ChatList(
        groups=groups, direct=direct, unread_total=sum(c.unread_count for c in groups + direct)
    )


def open_direct(db: Session, user_id: UserId, other_id: uuid.UUID) -> ChatSummary:
    if other_id == user_id:
        raise InvalidInput("chat_self", "You can't message yourself.")
    _profile(db, user_id)
    other = db.get(User, other_id)
    if other is None or not other.is_active or db.get(UserProfile, other_id) is None:
        raise NotFound("user_not_found", "That member can't be found.")
    key = _direct_key(user_id, other_id)
    convo = db.scalar(select(ChatConversation).where(ChatConversation.group_key == key))
    if convo is None:
        convo = ChatConversation(kind="direct", group_key=key)
        db.add(convo)
        db.flush()
        db.add_all(
            [
                ChatParticipant(conversation_id=convo.id, user_id=user_id),
                ChatParticipant(conversation_id=convo.id, user_id=other_id),
            ]
        )
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            convo = db.scalar(select(ChatConversation).where(ChatConversation.group_key == key))
    return _summary(db, user_id, convo)


# Messages


def _signed(storage: ObjectStorage | None, key: str | None) -> str | None:
    if not key or storage is None:
        return None
    try:
        return storage.presign_download(key, settings.storage_presign_ttl_seconds)
    except StorageUnavailable:
        return None


def _reads(
    db: Session, user_id: UserId, messages: list[ChatMessage], storage: ObjectStorage | None
) -> list[ChatMessageRead]:
    ids = [m.id for m in messages]
    reactions: dict = defaultdict(lambda: defaultdict(list))
    if ids:
        for message_id, reactor, emoji in db.execute(
            select(ChatReaction.message_id, ChatReaction.user_id, ChatReaction.emoji)
            .where(ChatReaction.message_id.in_(ids))
            .order_by(ChatReaction.created_at)
        ):
            reactions[message_id][emoji].append(reactor)
    reactor_ids = {u for by_emoji in reactions.values() for users in by_emoji.values() for u in users}
    people = _people(db, {m.sender_id for m in messages} | reactor_ids)
    staff = _is_staff(db, user_id)
    out = []
    for m in messages:
        deleted = m.deleted_at is not None
        summary = [
            ReactionSummary(
                emoji=emoji,
                count=len(users),
                mine=user_id in users,
                names=[
                    "You" if u == user_id else (people[u].display_name.split(" ")[0] if u in people else "Someone")
                    for u in users[:5]
                ],
            )
            for emoji, users in reactions[m.id].items()
        ]
        out.append(
            ChatMessageRead(
                id=m.id,
                conversation_id=m.conversation_id,
                kind=m.kind,
                body=None if deleted else m.body,
                attachment_url=None if deleted else _signed(storage, m.attachment_key),
                attachment_type=None if deleted else m.attachment_type,
                duration_seconds=m.duration_seconds,
                sender=people.get(m.sender_id),
                mine=m.sender_id == user_id,
                created_at=m.created_at,
                deleted=deleted,
                can_delete=not deleted and (m.sender_id == user_id or staff),
                reactions=[] if deleted else summary,
            )
        )
    return out


def list_messages(
    db: Session,
    user_id: UserId,
    convo_id: uuid.UUID,
    storage: ObjectStorage | None,
    before: datetime | None = None,
    after: datetime | None = None,
    limit: int = PAGE_SIZE,
) -> ChatMessagePage:
    """Newest messages (oldest first in the list). ``before`` loads older
    ones; ``after`` returns only what's new, for polling."""
    convo = _conversation(db, user_id, convo_id)
    limit = max(1, min(limit, 100))
    query = select(ChatMessage).where(ChatMessage.conversation_id == convo.id)
    if after is not None:
        query = query.where(ChatMessage.created_at > after).order_by(ChatMessage.created_at).limit(limit + 1)
        rows = list(db.scalars(query))
        has_more = len(rows) > limit
        rows = rows[:limit]
    else:
        if before is not None:
            query = query.where(ChatMessage.created_at < before)
        rows = list(db.scalars(query.order_by(ChatMessage.created_at.desc()).limit(limit + 1)))
        has_more = len(rows) > limit
        rows = list(reversed(rows[:limit]))
    return ChatMessagePage(chat=_summary(db, user_id, convo), messages=_reads(db, user_id, rows, storage), has_more=has_more)


def _attachment_prefix(convo_id: uuid.UUID, user_id: UserId) -> str:
    return f"chats/{convo_id}/{user_id}/"


def upload_intent(
    db: Session, user_id: UserId, convo_id: uuid.UUID, data: ChatUploadRequest, storage: ObjectStorage
) -> FileUploadIntent:
    convo = _conversation(db, user_id, convo_id)
    allowed = ATTACHMENT_TYPES[data.kind]
    if data.content_type not in allowed:
        raise InvalidInput("unsupported_file_type", f"That file type can't be sent as {data.kind}.")
    if data.size_bytes > MAX_ATTACHMENT[data.kind]:
        limit = MAX_ATTACHMENT[data.kind] // (1024 * 1024)
        raise InvalidInput("file_too_large", f"That file is too large (most {limit} MB).")
    extension = data.content_type.split("/")[-1].replace("quicktime", "mov").replace("x-m4a", "m4a").replace("mpeg", "mp3")
    key = f"{_attachment_prefix(convo.id, user_id)}{uuid.uuid4().hex}.{extension}"
    try:
        upload = storage.presign_upload(key, data.content_type, settings.storage_presign_ttl_seconds)
    except StorageUnavailable:
        raise UNAVAILABLE from None
    return FileUploadIntent(
        upload_url=upload.url,
        method="PUT",
        headers=upload.headers,
        object_key=key,
        expires_at=upload.expires_at,
        max_size_bytes=MAX_ATTACHMENT[data.kind],
    )


def _mark_read(db: Session, user_id: UserId, convo: ChatConversation, at: datetime) -> None:
    me = _participant(db, convo.id, user_id)
    if me is None:
        me = ChatParticipant(conversation_id=convo.id, user_id=user_id)
        db.add(me)
    if me.last_read_at is None or _utc(me.last_read_at) < _utc(at):
        me.last_read_at = at


def send_message(
    db: Session, user_id: UserId, convo_id: uuid.UUID, data: ChatMessageCreate, storage: ObjectStorage | None
) -> ChatMessageRead:
    convo = _conversation(db, user_id, convo_id)
    body = (data.body or "").strip() or None
    attachment_type = None
    key = None
    if data.kind == "text":
        if not body:
            raise InvalidInput("empty_message", "Write a message first.")
        if data.attachment_key:
            raise InvalidInput("invalid_upload", "Text messages can't have a file.")
    else:
        key = (data.attachment_key or "").strip()
        if not key or not key.startswith(_attachment_prefix(convo.id, user_id)) or ".." in key:
            raise InvalidInput("invalid_upload", "The file was not found. Try sending it again.")
        if storage is None:
            raise UNAVAILABLE
        try:
            stored = storage.head(key)
        except StorageUnavailable:
            raise UNAVAILABLE from None
        if stored is None:
            raise InvalidInput("invalid_upload", "The file was not found. Try sending it again.")
        if stored.content_type not in ATTACHMENT_TYPES[data.kind] or stored.size_bytes > MAX_ATTACHMENT[data.kind]:
            raise InvalidInput("unsupported_file_type", "That file type or size isn't allowed.")
        attachment_type = stored.content_type

    now = _now()
    message = ChatMessage(
        conversation_id=convo.id,
        sender_id=user_id,
        kind=data.kind,
        body=body,
        attachment_key=key,
        attachment_type=attachment_type,
        duration_seconds=data.duration_seconds if data.kind in ("audio", "video") else None,
        created_at=now,
    )
    db.add(message)
    convo.last_message_at = now
    _mark_read(db, user_id, convo, now)

    if convo.kind == "direct":
        from app.services import notifications

        others = list(
            db.scalars(
                select(ChatParticipant.user_id).where(
                    ChatParticipant.conversation_id == convo.id, ChatParticipant.user_id != user_id
                )
            )
        )
        sender = db.get(UserProfile, user_id)
        preview = _preview(message, user_id, {}).text
        # At most one alert per chat every 10 minutes.
        bucket = int(now.timestamp() // 600)
        notifications.notify(
            db,
            others,
            NotificationType.DIRECT_MESSAGE,
            title=f"New message from {sender.display_name if sender else 'a member'}",
            body=preview[:140],
            data={"chat_id": convo.id},
            actor_id=user_id,
            dedupe_key=f"dm:{convo.id}:{bucket}",
        )
    db.commit()
    db.refresh(message)
    return _reads(db, user_id, [message], storage)[0]


def mark_read(db: Session, user_id: UserId, convo_id: uuid.UUID) -> None:
    convo = _conversation(db, user_id, convo_id)
    _mark_read(db, user_id, convo, _now())
    db.commit()


def _message(db: Session, user_id: UserId, message_id: uuid.UUID) -> ChatMessage:
    message = db.get(ChatMessage, message_id)
    if message is None:
        raise NotFound("message_not_found", "That message doesn't exist.")
    _conversation(db, user_id, message.conversation_id)
    return message


def react(db: Session, user_id: UserId, message_id: uuid.UUID, emoji: str, on: bool, storage) -> ChatMessageRead:
    if emoji not in REACTIONS:
        raise InvalidInput("invalid_reaction", "That reaction isn't available.")
    message = _message(db, user_id, message_id)
    if message.deleted_at is not None:
        raise InvalidInput("message_removed", "That message was removed.")
    existing = db.scalar(
        select(ChatReaction).where(
            and_(ChatReaction.message_id == message.id, ChatReaction.user_id == user_id, ChatReaction.emoji == emoji)
        )
    )
    if on and existing is None:
        db.add(ChatReaction(message_id=message.id, user_id=user_id, emoji=emoji))
    elif not on and existing is not None:
        db.delete(existing)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
    return _reads(db, user_id, [message], storage)[0]


def delete_message(db: Session, user_id: UserId, message_id: uuid.UUID, storage: ObjectStorage | None) -> None:
    """Your own message, or any message for app moderators and admins. The
    message stays as "Message removed" so replies still make sense."""
    message = _message(db, user_id, message_id)
    if message.sender_id != user_id and not _is_staff(db, user_id):
        raise Forbidden("not_allowed", "You can only delete your own messages.")
    if message.deleted_at is not None:
        return
    message.deleted_at = _now()
    message.deleted_by = user_id
    key, message.attachment_key = message.attachment_key, None
    if message.sender_id != user_id:
        from app.services import audit

        audit.record(db, user_id, "chat.message_removed", "chat_message", message.id)
    db.commit()
    if key and storage is not None:
        try:
            storage.delete(key)
        except StorageUnavailable:
            pass


def members(db: Session, user_id: UserId, convo_id: uuid.UUID, query: str | None, limit: int = 50) -> list[ChatPerson]:
    """People in a chat, to start a direct message. Searchable by name."""
    convo = _conversation(db, user_id, convo_id)
    q = (
        select(UserProfile.user_id)
        .join(User, User.id == UserProfile.user_id)
        .where(User.is_active.is_(True), UserProfile.user_id != user_id)
    )
    if convo.kind == "country":
        q = q.join(Chapter, Chapter.id == UserProfile.chapter_id).where(Chapter.country_code == convo.country_code)
    elif convo.kind == "direct":
        q = q.join(ChatParticipant, ChatParticipant.user_id == UserProfile.user_id).where(
            ChatParticipant.conversation_id == convo.id
        )
    if query:
        q = q.where(UserProfile.display_name.ilike(f"%{query.strip()[:50]}%"))
    ids = list(db.scalars(q.order_by(UserProfile.display_name).limit(max(1, min(limit, 100)))))
    people = _people(db, set(ids))
    return [people[i] for i in ids if i in people]
