"""Group chats and direct messages. The app polls ``after=`` every few
seconds while a chat is open."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id
from app.core.identity import UserId
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.schemas.chat import (
    ChatList,
    ChatMessageCreate,
    ChatMessagePage,
    ChatMessageRead,
    ChatPerson,
    ChatSummary,
    ChatUploadRequest,
    DirectChatCreate,
)
from app.schemas.resource import FileUploadIntent
from app.services import chat
from app.services.object_storage import ObjectStorage, get_object_storage

router = APIRouter(prefix="/chats", tags=["Chat"])
messages_router = APIRouter(prefix="/chat-messages", tags=["Chat"])

CurrentUserId = Annotated[UserId, Depends(get_current_user_id)]
DbSession = Annotated[Session, Depends(get_db)]
Storage = Annotated[ObjectStorage, Depends(get_object_storage)]


@router.get("", response_model=ChatList)
def list_chats(user_id: CurrentUserId, db: DbSession):
    """Your country group, the international group and your direct chats,
    with unread counts."""
    return chat.list_chats(db, user_id)


@router.post("/direct", response_model=ChatSummary)
def open_direct(data: DirectChatCreate, user_id: CurrentUserId, db: DbSession):
    """Open (or create) a one-to-one chat with another member."""
    return chat.open_direct(db, user_id, data.user_id)


@router.get("/{chat_id}/messages", response_model=ChatMessagePage)
def list_messages(
    chat_id: UUID,
    user_id: CurrentUserId,
    db: DbSession,
    storage: Storage,
    before: datetime | None = None,
    after: datetime | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 40,
):
    return chat.list_messages(db, user_id, chat_id, storage, before, after, limit)


@router.post("/{chat_id}/messages", response_model=ChatMessageRead, status_code=status.HTTP_201_CREATED)
@limiter.limit("30/minute")
def send_message(
    request: Request, chat_id: UUID, data: ChatMessageCreate, user_id: CurrentUserId, db: DbSession, storage: Storage
):
    """Send text, or a photo, video or voice note uploaded with
    ``/attachments/upload-intent``."""
    return chat.send_message(db, user_id, chat_id, data, storage)


@router.post("/{chat_id}/attachments/upload-intent", response_model=FileUploadIntent)
@limiter.limit("20/minute")
def attachment_upload_intent(
    request: Request, chat_id: UUID, data: ChatUploadRequest, user_id: CurrentUserId, db: DbSession, storage: Storage
):
    return chat.upload_intent(db, user_id, chat_id, data, storage)


@router.post("/{chat_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_read(chat_id: UUID, user_id: CurrentUserId, db: DbSession):
    chat.mark_read(db, user_id, chat_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{chat_id}/members", response_model=list[ChatPerson])
def chat_members(
    chat_id: UUID, user_id: CurrentUserId, db: DbSession, q: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
):
    return chat.members(db, user_id, chat_id, q, limit)


@messages_router.put("/{message_id}/reactions/{emoji}", response_model=ChatMessageRead)
def add_reaction(message_id: UUID, emoji: str, user_id: CurrentUserId, db: DbSession, storage: Storage):
    return chat.react(db, user_id, message_id, emoji, True, storage)


@messages_router.delete("/{message_id}/reactions/{emoji}", response_model=ChatMessageRead)
def remove_reaction(message_id: UUID, emoji: str, user_id: CurrentUserId, db: DbSession, storage: Storage):
    return chat.react(db, user_id, message_id, emoji, False, storage)


@messages_router.delete("/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_message(message_id: UUID, user_id: CurrentUserId, db: DbSession, storage: Storage):
    chat.delete_message(db, user_id, message_id, storage)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
