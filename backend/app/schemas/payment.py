import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Purpose = Literal["dues", "orphanage", "club"]


class PaymentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    purpose: Purpose
    # Gifts: amount in naira. Dues: leave out and give ``months``.
    amount_naira: int | None = Field(default=None, gt=0, le=10_000_000)
    months: int | None = Field(default=None, ge=1, le=24)
    # Where to send the member after paying (the app's own link, e.g.
    # cyc://payment-complete). Only app and localhost links are allowed.
    return_url: str | None = Field(default=None, max_length=300)


class PaymentStart(BaseModel):
    reference: str
    authorization_url: str
    access_code: str | None = None
    amount_naira: int
    callback_url: str


class PaymentRead(BaseModel):
    id: uuid.UUID
    reference: str
    purpose: Purpose
    amount_naira: float
    currency: str
    status: Literal["pending", "success", "failed", "abandoned"]
    channel: str | None
    dues_months: int | None
    dues_from: date | None
    paid_at: datetime | None
    created_at: datetime
    # Admin lists only.
    payer_name: str | None = None
    payer_email: str | None = None
    chapter_name: str | None = None


class DuesStatus(BaseModel):
    monthly_naira: int
    # Last month covered (first day of that month), or None if never paid.
    paid_through: date | None
    # True when this month is covered.
    up_to_date: bool
    # Where the next dues payment starts.
    next_month: date


class MyPayments(BaseModel):
    payments_enabled: bool
    dues: DuesStatus
    donation_min_naira: int
    payments: list[PaymentRead]


class PaymentTotals(BaseModel):
    purpose: Purpose
    count: int
    amount_naira: float


class AdminPayments(BaseModel):
    items: list[PaymentRead]
    total: int
    totals: list[PaymentTotals]
