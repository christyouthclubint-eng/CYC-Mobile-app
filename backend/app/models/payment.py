"""Donations and monthly dues paid through Paystack."""

import uuid
from datetime import UTC, date, datetime

from sqlalchemy import (
    JSON,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import Uuid

from app.db.session import Base


def utc_now() -> datetime:
    return datetime.now(UTC)


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (
        CheckConstraint("purpose IN ('dues', 'orphanage', 'club')", name="ck_payments_purpose"),
        CheckConstraint("status IN ('pending', 'success', 'failed', 'abandoned')", name="ck_payments_status"),
        CheckConstraint("amount_kobo > 0", name="ck_payments_amount"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    # Our reference, sent to Paystack and back in its webhook.
    reference: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    purpose: Mapped[str] = mapped_column(String(20), nullable=False)
    # Amounts are in kobo (₦1 = 100 kobo), as Paystack uses.
    amount_kobo: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="NGN", nullable=False)
    # Dues: how many months this pays for, starting from ``dues_from``.
    dues_months: Mapped[int | None] = mapped_column(Integer, nullable=True)
    dues_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    chapter_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(12), default="pending", nullable=False)
    channel: Mapped[str | None] = mapped_column(String(30), nullable=True)
    paystack_id: Mapped[str | None] = mapped_column(String(40), nullable=True)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    raw: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
