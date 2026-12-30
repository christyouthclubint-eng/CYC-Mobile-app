"""Posts and comments in a Chapter, a department or the whole platform.

Every post has a ``scope``:

- ``platform``: every signed-in user reads and comments; only platform admins
  post. Platform moderators and admins can delete anyone's.
- ``department``: the department's Members and platform staff read and
  comment; only platform admins post. Platform moderators and admins delete.
- ``chapter``: the rules below.

Chapter posts:

- A Chapter's Members, staff and platform staff read its posts and comments.
  A Guest reads only the posts a Coordinator granted them, with their
  comments. Anything else answers 404.
- Writing a post or comment, or reacting, needs Chapter membership (or a
  staff role) and no ban from that Chapter. Guests are read-only.
- Only the author edits. The author, the Chapter's Moderators and
  Coordinator, or platform moderators and admins can delete. When someone
  else deletes it, the author is told and it goes in the audit log with the
  removed text.

Reactions point at posts and comments by ``target_type`` + ``target_id``
without a foreign key, so deleting content here also deletes its reactions.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.identity import UserId
from app.models.chapter_access_grant import ChapterAccessGrantItem
from app.models.chapter_management import Department
from app.models.post import Comment, Post, PostScope
from app.models.reaction import Reaction
from app.models.user_profile import UserProfile
from app.schemas.post import (
    CommentCreate,
    CommentRead,
    CommentUpdate,
    PostCreate,
    PostRead,
    PostUpdate,
)
from app.services import audit, chapter_access, notifications, pagination
from app.services.chapter_access import ChapterRole
from app.services.errors import Forbidden, NotFound

POST_NOT_FOUND = NotFound("post_not_found", "Post not found.")
COMMENT_NOT_FOUND = NotFound("comment_not_found", "Comment not found.")
DEPARTMENT_NOT_FOUND = NotFound("department_not_found", "Department not found.")
ADMIN_ONLY = Forbidden(
    "admin_only", "Only platform admins can post to the whole platform or a department."
)


def _now() -> datetime:
    return datetime.now(UTC)


def _comment_counts(db: Session, post_ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
    if not post_ids:
        return {}
    rows = db.execute(
        select(Comment.post_id, func.count())
        .where(Comment.post_id.in_(post_ids))
        .group_by(Comment.post_id)
    )
    return dict(rows.all())


def _authors(db: Session, user_ids) -> dict[uuid.UUID, tuple[str, str | None]]:
    """(display name, avatar) for each author who has a profile."""
    ids = list(set(user_ids))
    if not ids:
        return {}
    rows = db.execute(
        select(UserProfile.user_id, UserProfile.display_name, UserProfile.avatar_url).where(
            UserProfile.user_id.in_(ids)
        )
    )
    return {row.user_id: (row.display_name, row.avatar_url) for row in rows}


def _post_read(
    post: Post,
    comment_count: int,
    author: tuple[str, str | None] | None = None,
) -> PostRead:
    return PostRead.model_validate(
        {
            "id": post.id,
            "scope": post.scope,
            "chapter_id": post.chapter_id,
            "department_id": post.department_id,
            "author_id": post.author_id,
            "author_name": author[0] if author else None,
            "author_avatar_url": author[1] if author else None,
            "body": post.body,
            "comment_count": comment_count,
            "created_at": post.created_at,
            "updated_at": post.updated_at,
            "edited_at": post.edited_at,
        }
    )


def _post_reads(db: Session, rows: list[Post]) -> list[PostRead]:
    counts = _comment_counts(db, [row.id for row in rows])
    authors = _authors(db, [row.author_id for row in rows])
    return [_post_read(row, counts.get(row.id, 0), authors.get(row.author_id)) for row in rows]


def post_read(db: Session, post: Post) -> PostRead:
    return _post_reads(db, [post])[0]


def comment_read(db: Session, comment: Comment) -> CommentRead:
    return _comment_reads(db, [comment])[0]


def _comment_reads(db: Session, rows: list[Comment]) -> list[CommentRead]:
    authors = _authors(db, [row.author_id for row in rows])
    out = []
    for row in rows:
        author = authors.get(row.author_id)
        read = CommentRead.model_validate(row)
        read.author_name = author[0] if author else None
        read.author_avatar_url = author[1] if author else None
        out.append(read)
    return out


# Who can do what, by scope


def _in_department(db: Session, user_id: UserId, department_id: uuid.UUID) -> bool:
    return (
        db.scalar(select(UserProfile.department_id).where(UserProfile.user_id == user_id))
        == department_id
    )


def _can_read_department(db: Session, user_id: UserId, department_id: uuid.UUID) -> bool:
    return chapter_access.is_platform_moderator(db, user_id) or _in_department(
        db, user_id, department_id
    )


def _get_department(db: Session, department_id: uuid.UUID) -> Department:
    department = db.get(Department, department_id)
    if department is None:
        raise DEPARTMENT_NOT_FOUND
    return department


def _can_moderate_post(db: Session, user_id: UserId, post: Post) -> bool:
    if post.scope == PostScope.CHAPTER:
        return chapter_access.can_moderate(db, user_id, post.chapter_id)
    return chapter_access.is_platform_moderator(db, user_id)


def _require_participate_post(db: Session, user_id: UserId, post: Post) -> None:
    """Comment or react on this post."""
    if post.scope == PostScope.CHAPTER:
        _require_participate(db, user_id, post.chapter_id)
    elif post.scope == PostScope.DEPARTMENT and not _can_read_department(
        db, user_id, post.department_id
    ):
        raise Forbidden(
            "department_membership_required",
            "Only this department's Members can comment or react here.",
        )


def _visible_post(
    db: Session, user_id: UserId, post_id: uuid.UUID
) -> tuple[Post, ChapterRole | None]:
    """The post and the user's role in its Chapter (None for a granted Guest)."""
    post = db.get(Post, post_id)
    if post is None:
        raise POST_NOT_FOUND
    if post.scope == PostScope.PLATFORM:
        return post, None
    if post.scope == PostScope.DEPARTMENT:
        if _can_read_department(db, user_id, post.department_id):
            return post, None
        raise POST_NOT_FOUND
    if chapter_access.can_read(db, user_id, post.chapter_id):
        return post, chapter_access.chapter_role(db, user_id, post.chapter_id)
    if chapter_access.has_grant(db, user_id, post.chapter_id, post_id=post.id):
        return post, None
    raise POST_NOT_FOUND


def _require_open_chapter(db: Session, user_id: UserId, chapter_id: uuid.UUID) -> None:
    """404 for a missing Chapter, or an archived one unless you're app staff."""
    chapter = chapter_access.get_chapter(db, chapter_id)
    if not chapter.is_active and not chapter_access.is_platform_moderator(db, user_id):
        raise chapter_access.CHAPTER_NOT_FOUND


def _require_participate(db: Session, user_id: UserId, chapter_id: uuid.UUID) -> None:
    try:
        chapter_access.require_participate(db, user_id, chapter_id)
    except NotFound:
        raise POST_NOT_FOUND from None
    except Forbidden as error:
        if error.code == "chapter_access_denied":
            raise Forbidden(
                "membership_required",
                "Only this Chapter's Members can post, comment or react here.",
            ) from None
        raise


def _delete_reactions(db: Session, target_type: str, target_ids) -> None:
    db.execute(
        delete(Reaction).where(
            Reaction.target_type == target_type,
            Reaction.target_id.in_(target_ids),
        )
    )


def delete_posts(
    db: Session,
    *,
    chapter_id: uuid.UUID | None = None,
    department_id: uuid.UUID | None = None,
    post_id: uuid.UUID | None = None,
) -> None:
    """Delete posts, their comments and the reactions on both. No commit."""
    if chapter_id:
        where = Post.chapter_id == chapter_id
    elif department_id:
        where = Post.department_id == department_id
    else:
        where = Post.id == post_id
    post_ids = select(Post.id).where(where)
    comment_ids = select(Comment.id).where(Comment.post_id.in_(post_ids))
    _delete_reactions(db, "comment", comment_ids)
    _delete_reactions(db, "post", post_ids)
    db.execute(delete(Comment).where(Comment.post_id.in_(post_ids)))
    db.execute(delete(Post).where(Post.id.in_(post_ids)))


# Posts


def create_post(
    db: Session, user_id: UserId, chapter_id: uuid.UUID, data: PostCreate
) -> PostRead:
    _require_open_chapter(db, user_id, chapter_id)
    _require_participate(db, user_id, chapter_id)
    post = Post(
        scope=PostScope.CHAPTER, chapter_id=chapter_id, author_id=user_id, body=data.body
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return post_read(db, post)


def create_platform_post(db: Session, user_id: UserId, data: PostCreate) -> PostRead:
    if not chapter_access.is_platform_admin(db, user_id):
        raise ADMIN_ONLY
    post = Post(scope=PostScope.PLATFORM, author_id=user_id, body=data.body)
    db.add(post)
    db.flush()
    audit.record(db, user_id, "post.platform_created", "post", post.id, data={})
    db.commit()
    db.refresh(post)
    return post_read(db, post)


def create_department_post(
    db: Session, user_id: UserId, department_id: uuid.UUID, data: PostCreate
) -> PostRead:
    _get_department(db, department_id)
    if not chapter_access.is_platform_admin(db, user_id):
        raise ADMIN_ONLY
    post = Post(
        scope=PostScope.DEPARTMENT,
        department_id=department_id,
        author_id=user_id,
        body=data.body,
    )
    db.add(post)
    db.flush()
    audit.record(
        db,
        user_id,
        "post.department_created",
        "post",
        post.id,
        data={"department_id": department_id},
    )
    db.commit()
    db.refresh(post)
    return post_read(db, post)


def _page(db: Session, statement, limit: int, cursor: str | None):
    if cursor:
        statement = statement.where(
            pagination.after_cursor(Post.created_at, Post.id, cursor, newest_first=True)
        )
    statement = statement.order_by(
        *pagination.order_by(Post.created_at, Post.id, newest_first=True)
    ).limit(limit + 1)
    rows, next_cursor = pagination.split_page(list(db.scalars(statement)), limit)
    return _post_reads(db, rows), next_cursor


def list_platform_feed(
    db: Session, user_id: UserId, limit: int, cursor: str | None
) -> tuple[list[PostRead], str | None]:
    """Platform-wide posts, newest first. Every signed-in user sees them."""
    return _page(db, select(Post).where(Post.scope == PostScope.PLATFORM), limit, cursor)


def list_department_feed(
    db: Session,
    user_id: UserId,
    department_id: uuid.UUID,
    limit: int,
    cursor: str | None,
) -> tuple[list[PostRead], str | None]:
    """A department's posts, for its Members and platform staff."""
    _get_department(db, department_id)
    if not _can_read_department(db, user_id, department_id):
        raise Forbidden(
            "department_membership_required",
            "Join this department to see its posts.",
        )
    statement = select(Post).where(
        Post.scope == PostScope.DEPARTMENT, Post.department_id == department_id
    )
    return _page(db, statement, limit, cursor)


def list_feed(
    db: Session,
    user_id: UserId,
    chapter_id: uuid.UUID,
    limit: int,
    cursor: str | None,
) -> tuple[list[PostRead], str | None]:
    """A Chapter's posts, newest first. Guests see only posts granted to them."""
    _require_open_chapter(db, user_id, chapter_id)
    statement = select(Post).where(
        Post.scope == PostScope.CHAPTER, Post.chapter_id == chapter_id
    )
    if not chapter_access.can_read(db, user_id, chapter_id):
        granted = chapter_access.granted_ids(
            db, user_id, ChapterAccessGrantItem.post_id
        )
        statement = statement.where(Post.id.in_(granted))
    return _page(db, statement, limit, cursor)


def get_post(db: Session, user_id: UserId, post_id: uuid.UUID) -> PostRead:
    post, _ = _visible_post(db, user_id, post_id)
    return post_read(db, post)


def update_post(
    db: Session, user_id: UserId, post_id: uuid.UUID, data: PostUpdate
) -> PostRead:
    post, _ = _visible_post(db, user_id, post_id)
    if post.author_id != user_id:
        raise Forbidden("not_author", "Only the author can edit this post.")
    post.body = data.body
    post.edited_at = _now()
    db.commit()
    db.refresh(post)
    return post_read(db, post)


def remove_post(db: Session, actor_id: UserId, post: Post, **audit_data) -> None:
    """A moderator removes someone's post. No commit."""
    audit.record(
        db,
        actor_id,
        "post.removed",
        "post",
        post.id,
        chapter_id=post.chapter_id,
        data={"author_id": post.author_id, "body": post.body, **audit_data},
    )
    notifications.content_removed(
        db, "post", post.author_id, post.chapter_id, actor_id, {"post_id": post.id}
    )
    delete_posts(db, post_id=post.id)


def remove_comment(db: Session, actor_id: UserId, comment: Comment, **audit_data) -> None:
    """A moderator removes someone's comment. No commit."""
    chapter_id = db.scalar(select(Post.chapter_id).where(Post.id == comment.post_id))
    audit.record(
        db,
        actor_id,
        "comment.removed",
        "comment",
        comment.id,
        chapter_id=chapter_id,
        data={
            "author_id": comment.author_id,
            "post_id": comment.post_id,
            "body": comment.body,
            **audit_data,
        },
    )
    notifications.content_removed(
        db,
        "comment",
        comment.author_id,
        chapter_id,
        actor_id,
        {"post_id": comment.post_id, "comment_id": comment.id},
    )
    _delete_reactions(db, "comment", [comment.id])
    db.delete(comment)


def delete_post(db: Session, user_id: UserId, post_id: uuid.UUID) -> None:
    post, _ = _visible_post(db, user_id, post_id)
    if post.author_id == user_id:
        delete_posts(db, post_id=post.id)
    elif _can_moderate_post(db, user_id, post):
        remove_post(db, user_id, post)
    else:
        raise Forbidden("not_allowed", "You can't delete this post.")
    db.commit()


# Comments


def create_comment(
    db: Session, user_id: UserId, post_id: uuid.UUID, data: CommentCreate
) -> CommentRead:
    post, _ = _visible_post(db, user_id, post_id)
    _require_participate_post(db, user_id, post)
    comment = Comment(post_id=post.id, author_id=user_id, body=data.body)
    db.add(comment)
    db.flush()
    if post.author_id != user_id:
        notifications.comment_added(db, post, comment)
    db.commit()
    db.refresh(comment)
    return comment_read(db, comment)


def list_comments(
    db: Session,
    user_id: UserId,
    post_id: uuid.UUID,
    limit: int,
    cursor: str | None,
) -> tuple[list[CommentRead], str | None]:
    """A post's comments, oldest first."""
    _visible_post(db, user_id, post_id)
    statement = select(Comment).where(Comment.post_id == post_id)
    if cursor:
        statement = statement.where(
            pagination.after_cursor(Comment.created_at, Comment.id, cursor, newest_first=False)
        )
    statement = statement.order_by(
        *pagination.order_by(Comment.created_at, Comment.id, newest_first=False)
    ).limit(limit + 1)
    rows, next_cursor = pagination.split_page(list(db.scalars(statement)), limit)
    return _comment_reads(db, rows), next_cursor


def _visible_comment(
    db: Session, user_id: UserId, comment_id: uuid.UUID
) -> tuple[Comment, ChapterRole | None]:
    comment = db.get(Comment, comment_id)
    if comment is None:
        raise COMMENT_NOT_FOUND
    try:
        _, role = _visible_post(db, user_id, comment.post_id)
    except NotFound:
        raise COMMENT_NOT_FOUND from None
    return comment, role


def update_comment(
    db: Session, user_id: UserId, comment_id: uuid.UUID, data: CommentUpdate
) -> CommentRead:
    comment, _ = _visible_comment(db, user_id, comment_id)
    if comment.author_id != user_id:
        raise Forbidden("not_author", "Only the author can edit this comment.")
    comment.body = data.body
    comment.edited_at = _now()
    db.commit()
    db.refresh(comment)
    return comment_read(db, comment)


def delete_comment(db: Session, user_id: UserId, comment_id: uuid.UUID) -> None:
    comment, _ = _visible_comment(db, user_id, comment_id)
    post = db.get(Post, comment.post_id)
    if comment.author_id == user_id:
        _delete_reactions(db, "comment", [comment.id])
        db.delete(comment)
    elif _can_moderate_post(db, user_id, post):
        remove_comment(db, user_id, comment)
    else:
        raise Forbidden("not_allowed", "You can't delete this comment.")
    db.commit()


def visible_post(db: Session, user_id: UserId, post_id: uuid.UUID):
    """The post and the user's Chapter role, or 404 if they can't see it."""
    return _visible_post(db, user_id, post_id)


def visible_comment(db: Session, user_id: UserId, comment_id: uuid.UUID):
    """The comment and the user's Chapter role, or 404 if they can't see it."""
    return _visible_comment(db, user_id, comment_id)


# Reactions hook


def ensure_can_react(
    db: Session, user_id: UserId, target_type: str, target_id: uuid.UUID
) -> None:
    """Check a reaction target exists, is visible, and the user takes part.

    For the reactions endpoints to call before saving a reaction. Raises
    ``NotFound`` (404) or ``Forbidden`` (403) like the other endpoints here.
    """
    if target_type == "post":
        post, _ = _visible_post(db, user_id, target_id)
    elif target_type == "comment":
        comment, _ = _visible_comment(db, user_id, target_id)
        post = db.get(Post, comment.post_id)
    else:
        raise ValueError(f"Unknown reaction target type: {target_type}")
    _require_participate_post(db, user_id, post)
