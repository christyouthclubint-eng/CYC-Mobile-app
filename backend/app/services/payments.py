"""Donations and monthly dues through Paystack.

1. The app asks for a payment: ``start`` saves it as pending and gets a
   Paystack checkout link (``/transaction/initialize``).
2. The member pays on Paystack's page (card, bank, transfer, USSD).
3. Paystack calls our webhook (``charge.success``, signed with the secret
   key), and the app also asks us to ``verify`` when the browser closes.
   Either way we confirm with Paystack's ``/transaction/verify`` before
   marking it paid, so a payment is never trusted from the app alone.
"""

import hashlib
import hmac
import secrets
from datetime import UTC, date, datetime

from urllib.parse import urlencode, urlparse

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.identity import UserId
from app.models.chapter import Chapter
from app.models.notification import NotificationType
from app.models.payment import Payment
from app.models.user import AccountRole, User
from app.models.user_profile import UserProfile
from app.schemas.payment import (
    AdminPayments,
    DuesStatus,
    MyPayments,
    PaymentCreate,
    PaymentRead,
    PaymentStart,
    PaymentTotals,
)
from app.services.errors import Forbidden, InvalidInput, NotFound, ServiceUnavailable

OFF = ServiceUnavailable("payments_off", "Payments aren't set up yet.")
PAYSTACK_DOWN = ServiceUnavailable("paystack_unavailable", "Couldn't reach Paystack. Please try again.")
PURPOSE_TITLES = {"dues": "Monthly dues", "orphanage": "Gift to the orphanage", "club": "Gift to the club"}


class Paystack:
    """The few Paystack calls we use. Swapped out in tests."""

    def __init__(self, secret_key: str, base_url: str) -> None:
        self.secret_key = secret_key
        self.base_url = base_url.rstrip("/")

    def _request(self, method: str, path: str, json: dict | None = None) -> dict:
        try:
            response = httpx.request(
                method,
                f"{self.base_url}{path}",
                json=json,
                headers={"Authorization": f"Bearer {self.secret_key}"},
                timeout=20,
            )
        except httpx.HTTPError as exc:
            raise PAYSTACK_DOWN from exc
        body = response.json() if response.content else {}
        if response.status_code >= 500:
            raise PAYSTACK_DOWN
        if not body.get("status"):
            raise InvalidInput("paystack_error", body.get("message") or "Paystack refused the payment.")
        return body.get("data") or {}

    def initialize(self, **payload) -> dict:
        return self._request("POST", "/transaction/initialize", payload)

    def verify(self, reference: str) -> dict:
        return self._request("GET", f"/transaction/verify/{reference}")


_client: Paystack | None = None


def get_paystack() -> Paystack:
    global _client
    if not settings.paystack_secret_key:
        raise OFF
    if _client is None or _client.secret_key != settings.paystack_secret_key:
        _client = Paystack(settings.paystack_secret_key, settings.paystack_base_url)
    return _client


def _now() -> datetime:
    return datetime.now(UTC)


def _month_start(d: date) -> date:
    return date(d.year, d.month, 1)


def _add_months(d: date, n: int) -> date:
    month = d.month - 1 + n
    return date(d.year + month // 12, month % 12 + 1, 1)


APP_SCHEMES = ("cyc", "exp", "exps")


def safe_return_url(url: str) -> bool:
    """Only send people back to the app (or a local dev server), never to
    an arbitrary website."""
    parsed = urlparse(url)
    if parsed.scheme in APP_SCHEMES:
        return True
    return parsed.scheme in ("http", "https") and parsed.hostname in ("localhost", "127.0.0.1")


def dues_status(db: Session, user_id: UserId) -> DuesStatus:
    rows = db.execute(
        select(Payment.dues_from, Payment.dues_months).where(
            Payment.user_id == user_id, Payment.purpose == "dues", Payment.status == "success"
        )
    ).all()
    paid_through = None
    for start, months in rows:
        if start and months:
            last = _add_months(start, months - 1)
            if paid_through is None or last > paid_through:
                paid_through = last
    this_month = _month_start(_now().date())
    up_to_date = paid_through is not None and paid_through >= this_month
    next_month = _add_months(paid_through, 1) if up_to_date else this_month
    return DuesStatus(
        monthly_naira=settings.dues_monthly_naira,
        paid_through=paid_through,
        up_to_date=up_to_date,
        next_month=next_month,
    )


def _read(payment: Payment, people: dict | None = None) -> PaymentRead:
    extra = (people or {}).get(payment.user_id, (None, None, None))
    return PaymentRead(
        id=payment.id,
        reference=payment.reference,
        purpose=payment.purpose,
        amount_naira=payment.amount_kobo / 100,
        currency=payment.currency,
        status=payment.status,
        channel=payment.channel,
        dues_months=payment.dues_months,
        dues_from=payment.dues_from,
        paid_at=payment.paid_at,
        created_at=payment.created_at,
        payer_name=extra[0],
        payer_email=extra[1],
        chapter_name=extra[2],
    )


def my_payments(db: Session, user_id: UserId) -> MyPayments:
    rows = db.scalars(
        select(Payment)
        .where(Payment.user_id == user_id, Payment.status != "pending")
        .order_by(Payment.created_at.desc())
        .limit(100)
    )
    return MyPayments(
        payments_enabled=bool(settings.paystack_secret_key),
        dues=dues_status(db, user_id),
        donation_min_naira=settings.donation_min_naira,
        payments=[_read(p) for p in rows],
    )


def start(db: Session, user_id: UserId, data: PaymentCreate, paystack: Paystack) -> PaymentStart:
    user = db.get(User, user_id)
    profile = db.get(UserProfile, user_id)
    if user is None or not user.is_active:
        raise Forbidden("not_allowed", "Sign in to give.")
    dues_from = None
    if data.purpose == "dues":
        months = data.months or 1
        amount_naira = months * settings.dues_monthly_naira
        dues_from = dues_status(db, user_id).next_month
    else:
        months = None
        if data.amount_naira is None:
            raise InvalidInput("amount_required", "Choose an amount.")
        if data.amount_naira < settings.donation_min_naira:
            raise InvalidInput("amount_too_small", f"The smallest gift is ₦{settings.donation_min_naira:,}.")
        amount_naira = data.amount_naira

    reference = f"CYC-{data.purpose[:3].upper()}-{secrets.token_hex(8)}"
    callback = settings.payment_callback_url or None
    if callback and data.return_url and safe_return_url(data.return_url):
        callback = f"{callback}?{urlencode({'return': data.return_url})}"
    payment = Payment(
        user_id=user_id,
        reference=reference,
        purpose=data.purpose,
        amount_kobo=amount_naira * 100,
        dues_months=months,
        dues_from=dues_from,
        chapter_id=profile.chapter_id if profile else None,
        status="pending",
        created_at=_now(),
        updated_at=_now(),
    )
    db.add(payment)
    db.flush()
    checkout = paystack.initialize(
        email=user.email,
        amount=payment.amount_kobo,
        currency="NGN",
        reference=reference,
        **({"callback_url": callback} if callback else {}),
        metadata={
            "purpose": data.purpose,
            "months": months,
            "user_id": str(user_id),
            "custom_fields": [
                {"display_name": "For", "variable_name": "purpose", "value": PURPOSE_TITLES[data.purpose]}
            ],
        },
    )
    url = checkout.get("authorization_url")
    if not url:
        db.rollback()
        raise PAYSTACK_DOWN
    db.commit()
    return PaymentStart(
        reference=reference,
        authorization_url=url,
        access_code=checkout.get("access_code"),
        amount_naira=amount_naira,
        callback_url=callback or "",
    )


def _apply(db: Session, payment: Payment, data: dict) -> None:
    """Record Paystack's verified answer for this payment."""
    status = data.get("status")
    if payment.status == "success":
        return
    amount_ok = int(data.get("amount") or 0) == payment.amount_kobo
    currency_ok = (data.get("currency") or "NGN") == payment.currency
    if status == "success" and amount_ok and currency_ok:
        payment.status = "success"
        payment.channel = data.get("channel")
        payment.paystack_id = str(data.get("id") or "") or None
        paid = data.get("paid_at") or data.get("paidAt")
        try:
            payment.paid_at = datetime.fromisoformat(paid.replace("Z", "+00:00")) if paid else _now()
        except ValueError:
            payment.paid_at = _now()
        payment.raw = {k: data.get(k) for k in ("id", "status", "amount", "currency", "channel", "paid_at", "gateway_response")}
        _thank(db, payment)
    elif status in ("failed", "abandoned") or (status == "success" and not (amount_ok and currency_ok)):
        payment.status = "failed" if status != "abandoned" else "abandoned"
        payment.raw = {k: data.get(k) for k in ("status", "amount", "currency", "gateway_response")}
    payment.updated_at = _now()


def _thank(db: Session, payment: Payment) -> None:
    from app.emails import templates
    from app.services import email_codes, mailer, notifications

    if payment.user_id is None:
        return
    user = db.get(User, payment.user_id)
    name = email_codes.display_name(db, payment.user_id)
    naira = f"₦{payment.amount_kobo // 100:,}"
    title = PURPOSE_TITLES[payment.purpose]
    if user is not None:
        mailer.send(
            db,
            user.email,
            templates.payment_receipt(name, title, naira, payment.reference, payment.dues_months),
            "payment_receipt",
        )
    notifications.notify(
        db,
        [payment.user_id],
        NotificationType.PAYMENT_RECEIVED,
        title="Thank you for giving",
        body=f"{title}: {naira} received.",
        data={"payment_id": payment.id},
        dedupe_key=f"payment:{payment.id}",
    )


def verify(db: Session, user_id: UserId | None, reference: str, paystack: Paystack) -> PaymentRead:
    payment = db.scalar(select(Payment).where(Payment.reference == reference).with_for_update())
    if payment is None or (user_id is not None and payment.user_id != user_id):
        raise NotFound("payment_not_found", "That payment doesn't exist.")
    if payment.status != "success":
        _apply(db, payment, paystack.verify(reference))
        db.commit()
    return _read(payment)


def valid_signature(body: bytes, signature: str | None) -> bool:
    if not signature or not settings.paystack_secret_key:
        return False
    expected = hmac.new(settings.paystack_secret_key.encode(), body, hashlib.sha512).hexdigest()
    return hmac.compare_digest(expected, signature)


def handle_webhook(db: Session, event: dict, paystack: Paystack) -> None:
    """Paystack's signed event. We still double-check with ``verify``."""
    if event.get("event") not in ("charge.success", "charge.failed"):
        return
    reference = (event.get("data") or {}).get("reference")
    if not reference:
        return
    payment = db.scalar(select(Payment).where(Payment.reference == reference).with_for_update())
    if payment is None or payment.status == "success":
        return
    _apply(db, payment, paystack.verify(reference))
    db.commit()


def admin_list(
    db: Session, user_id: UserId, purpose: str | None, status: str | None, limit: int, offset: int
) -> AdminPayments:
    role = db.scalar(select(User.account_role).where(User.id == user_id))
    if role != AccountRole.ADMIN:
        raise Forbidden("admin_required", "Only admins can see payments.")
    query = select(Payment)
    if purpose:
        query = query.where(Payment.purpose == purpose)
    if status:
        query = query.where(Payment.status == status)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = list(db.scalars(query.order_by(Payment.created_at.desc()).limit(limit).offset(offset)))
    ids = {p.user_id for p in rows if p.user_id}
    people = {}
    if ids:
        for uid, name, email, chapter in db.execute(
            select(User.id, UserProfile.display_name, User.email, Chapter.name)
            .outerjoin(UserProfile, UserProfile.user_id == User.id)
            .outerjoin(Chapter, Chapter.id == UserProfile.chapter_id)
            .where(User.id.in_(ids))
        ):
            people[uid] = (name, email, chapter)
    totals = [
        PaymentTotals(purpose=p, count=c, amount_naira=(k or 0) / 100)
        for p, c, k in db.execute(
            select(Payment.purpose, func.count(), func.sum(Payment.amount_kobo))
            .where(Payment.status == "success")
            .group_by(Payment.purpose)
        )
    ]
    return AdminPayments(items=[_read(p, people) for p in rows], total=total, totals=totals)


