import uuid
from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.db.session import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class PostScope:
    """Where a post lives. Admins post in all three; Members only in their Chapter."""

    CHAPTER = "chapter"
    DEPARTMENT = "department"
    PLATFORM = "platform"
    ALL = (CHAPTER, DEPARTMENT, PLATFORM)


class Post(Base):
    __tablename__ = "posts"

    __table_args__ = (
        # Chapter feed: newest first, ties broken by id.
        Index("ix_posts_chapter_feed", "chapter_id", "created_at", "id"),
        # Department and platform feeds.
        Index("ix_posts_scope_feed", "scope", "department_id", "created_at", "id"),
        CheckConstraint(
            "(scope = 'chapter' AND chapter_id IS NOT NULL AND department_id IS NULL)"
            " OR (scope = 'department' AND department_id IS NOT NULL AND chapter_id IS NULL)"
            " OR (scope = 'platform' AND chapter_id IS NULL AND department_id IS NULL)",
            name="ck_posts_scope_target",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    scope: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default=PostScope.CHAPTER,
        server_default=PostScope.CHAPTER,
    )
    chapter_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("chapters.id", ondelete="CASCADE"),
        nullable=True,
    )
    department_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("departments.id", ondelete="CASCADE"),
        nullable=True,
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        nullable=False,
    )
    edited_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )


class Comment(Base):
    __tablename__ = "comments"

    __table_args__ = (
        # Comments on a post: oldest first, ties broken by id.
        Index("ix_comments_post_thread", "post_id", "created_at", "id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    post_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("posts.id", ondelete="CASCADE"),
        nullable=False,
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        nullable=False,
    )
    edited_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
