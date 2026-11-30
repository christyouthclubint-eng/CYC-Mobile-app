"""Donations and monthly dues (Paystack)."""

import json
from typing import Annotated

from html import escape
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_id
from app.core.identity import UserId
from app.core.rate_limit import limiter
from app.db.session import get_db
from app.schemas.payment import (
    AdminPayments,
    MyPayments,
    PaymentCreate,
    PaymentRead,
    PaymentStart,
)
from app.services import payments

router = APIRouter(prefix="/payments", tags=["Payments"])
webhook_router = APIRouter(prefix="/webhooks", tags=["Payments"])

CurrentUserId = Annotated[UserId, Depends(get_current_user_id)]
DbSession = Annotated[Session, Depends(get_db)]


@router.get("/me", response_model=MyPayments)
def my_payments(user_id: CurrentUserId, db: DbSession):
    """Your dues status and past payments."""
    return payments.my_payments(db, user_id)


@router.post("", response_model=PaymentStart, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
def start_payment(request: Request, data: PaymentCreate, user_id: CurrentUserId, db: DbSession):
    """Start paying dues or giving. Open ``authorization_url`` (Paystack
    checkout) in a browser, then call ``/payments/{reference}/verify``."""
    return payments.start(db, user_id, data, payments.get_paystack())


@router.post("/{reference}/verify", response_model=PaymentRead)
@limiter.limit("20/minute")
def verify_payment(request: Request, reference: str, user_id: CurrentUserId, db: DbSession):
    return payments.verify(db, user_id, reference, payments.get_paystack())


@router.get("", response_model=AdminPayments)
def admin_payments(
    user_id: CurrentUserId,
    db: DbSession,
    purpose: str | None = None,
    status_filter: Annotated[str | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    """All payments with totals (admins)."""
    return payments.admin_list(db, user_id, purpose, status_filter, limit, offset)


@router.get("/complete", response_class=HTMLResponse, include_in_schema=False)
def payment_complete(reference: str | None = None, trxref: str | None = None, return_: Annotated[str | None, Query(alias="return")] = None):
    """Paystack sends the member here after checkout. Hands them back to the
    app (which then checks the payment), or says they can close the page."""
    ref = reference or trxref or ""
    target = None
    if return_ and payments.safe_return_url(return_):
        joiner = "&" if "?" in return_ else "?"
        target = f"{return_}{joiner}{urlencode({'reference': ref})}"
    link = (
        f'<p><a href="{escape(target, quote=True)}" style="display:inline-block;padding:12px 22px;background:#990000;'
        f'color:#fff;border-radius:999px;text-decoration:none;font-weight:700">Back to the CYC app</a></p>'
        f"<script>location.replace({target!r});</script>"
        if target
        else "<p>You can close this page and go back to the CYC app.</p>"
    )
    html = (
        "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'>"
        "<title>CYC payment</title><body style='font-family:sans-serif;text-align:center;padding:48px 20px;color:#1D1B19'>"
        "<h1 style='font-size:22px'>Thank you</h1><p>We're confirming your payment.</p>"
        f"{link}</body>"
    )
    return HTMLResponse(html, headers={"Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"})


@webhook_router.post("/paystack", status_code=status.HTTP_200_OK, include_in_schema=False)
async def paystack_webhook(request: Request, db: DbSession):
    body = await request.body()
    if not payments.valid_signature(body, request.headers.get("x-paystack-signature")):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Bad signature")
    try:
        event = json.loads(body)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Bad body") from None
    payments.handle_webhook(db, event, payments.get_paystack())
    return Response(status_code=status.HTTP_200_OK)
