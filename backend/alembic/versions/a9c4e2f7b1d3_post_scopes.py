"""Posts can live in a Chapter, a department or the whole platform.

Adds ``posts.scope`` and ``posts.department_id`` and lets ``chapter_id`` be
empty for department and platform posts. Every existing post is a Chapter
post, so it keeps working unchanged.

Revision ID: a9c4e2f7b1d3
Revises: d3f5a7c9e1b2
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "a9c4e2f7b1d3"
down_revision: Union[str, Sequence[str], None] = "d3f5a7c9e1b2"
branch_labels = None
depends_on = None

SCOPE_CHECK = (
    "(scope = 'chapter' AND chapter_id IS NOT NULL AND department_id IS NULL)"
    " OR (scope = 'department' AND department_id IS NOT NULL AND chapter_id IS NULL)"
    " OR (scope = 'platform' AND chapter_id IS NULL AND department_id IS NULL)"
)


def upgrade() -> None:
    with op.batch_alter_table("posts") as batch:
        batch.add_column(
            sa.Column("scope", sa.String(length=20), nullable=False, server_default="chapter")
        )
        batch.add_column(sa.Column("department_id", sa.Uuid(), nullable=True))
        batch.alter_column("chapter_id", existing_type=sa.Uuid(), nullable=True)
        batch.create_foreign_key(
            "fk_posts_department_id_departments",
            "departments",
            ["department_id"],
            ["id"],
            ondelete="CASCADE",
        )
        batch.create_check_constraint("ck_posts_scope_target", SCOPE_CHECK)
    op.create_index(
        "ix_posts_scope_feed", "posts", ["scope", "department_id", "created_at", "id"]
    )


def downgrade() -> None:
    # Department and platform posts have no Chapter to go back to.
    bind = op.get_bind()
    bind.execute(
        sa.text(
            "DELETE FROM comments WHERE post_id IN (SELECT id FROM posts WHERE scope <> 'chapter')"
        )
    )
    bind.execute(sa.text("DELETE FROM posts WHERE scope <> 'chapter'"))
    op.drop_index("ix_posts_scope_feed", table_name="posts")
    with op.batch_alter_table("posts") as batch:
        batch.drop_constraint("ck_posts_scope_target", type_="check")
        batch.drop_constraint("fk_posts_department_id_departments", type_="foreignkey")
        batch.alter_column("chapter_id", existing_type=sa.Uuid(), nullable=False)
        batch.drop_column("department_id")
        batch.drop_column("scope")
