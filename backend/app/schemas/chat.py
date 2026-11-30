import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

ChatKind = Literal["country", "international", "direct"]
MessageKind = Literal["text", "image", "video", "audio"]


class ChatPerson(BaseModel):
    user_id: uuid.UUID
    display_name: str
    avatar_url: str | None = None
    # e.g. "Abuja Central" or "Chapter Coordinator"
    subtitle: str | None = None


class ChatPreview(BaseModel):
    text: str
    kind: MessageKind
    sender_name: str | None = None
    mine: bool = False
    created_at: datetime


class ChatSummary(BaseModel):
    id: uuid.UUID
    kind: ChatKind
    title: str
    subtitle: str
    member_count: int
    unread_count: int
    last_message: ChatPreview | None = None
    last_message_at: datetime | None = None
    # Direct chats: the other person.
    other: ChatPerson | None = None


class ChatList(BaseModel):
    groups: list[ChatSummary]
    direct: list[ChatSummary]
    unread_total: int


class ReactionSummary(BaseModel):
    emoji: str
    count: int
    mine: bool
    # A few names, for "Grace, Kemi and 3 others".
    names: list[str]


class ChatMessageRead(BaseModel):
    id: uuid.UUID
    conversation_id: uuid.UUID
    kind: MessageKind
    body: str | None
    attachment_url: str | None = None
    attachment_type: str | None = None
    duration_seconds: int | None = None
    sender: ChatPerson | None
    mine: bool
    created_at: datetime
    deleted: bool = False
    can_delete: bool = False
    reactions: list[ReactionSummary] = []


class ChatMessagePage(BaseModel):
    chat: ChatSummary
    messages: list[ChatMessageRead]
    has_more: bool


class DirectChatCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    user_id: uuid.UUID


class ChatMessageCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: MessageKind = "text"
    body: str | None = Field(default=None, max_length=2000)
    attachment_key: str | None = Field(default=None, max_length=500)
    duration_seconds: int | None = Field(default=None, ge=0, le=60 * 60)
    # Lets the app match its optimistic bubble to the saved message.
    client_id: str | None = Field(default=None, max_length=64)


ATTACHMENT_TYPES = {
    "image": ("image/jpeg", "image/png", "image/webp", "image/heic"),
    "video": ("video/mp4", "video/quicktime", "video/webm"),
    "audio": ("audio/mp4", "audio/m4a", "audio/x-m4a", "audio/aac", "audio/mpeg", "audio/webm", "audio/ogg"),
}


class ChatUploadRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["image", "video", "audio"]
    content_type: str = Field(max_length=100)
    size_bytes: int = Field(gt=0)
