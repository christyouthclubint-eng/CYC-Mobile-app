"""Donations and monthly dues through Paystack (Paystack itself is faked)."""

import hashlib
import hmac
import json
from datetime import UTC, datetime

import pytest

from app.core.config import settings
from app.services import payments

PAY = "/api/v1/payments"


class FakePaystack:
    def __init__(self):
        self.started = {}
        self.results = {}

    def initialize(self, **payload):
        self.started[payload["reference"]] = payload
        return {"authorization_url": f"https://checkout.paystack.com/{payload['reference']}", "access_code": "abc"}

    def verify(self, reference):
        amount = self.started[reference]["amount"]
        return self.results.get(reference, {"status": "success", "amount": amount, "currency": "NGN", "channel": "card", "id": 99, "paid_at": "2026-11-30T10:00:00.000Z"})


@pytest.fixture
def paystack(monkeypatch):
    fake = FakePaystack()
    monkeypatch.setattr(settings, "paystack_secret_key", "sk_test_secret")
    monkeypatch.setattr(payments, "get_paystack", lambda: fake)
    return fake


@pytest.fixture
def member(api):
    uid = api.add_user("ada")
    api.add_member(uid, api.add_chapter("Abuja"), "Ada Obi")
    api.act_as(uid)
    return uid


def test_payments_off_without_keys(api, member, monkeypatch):
    monkeypatch.setattr(settings, "paystack_secret_key", "")
    res = api.client.post(PAY, json={"purpose": "club", "amount_naira": 5000})
    assert res.status_code == 503 and res.json()["detail"]["code"] == "payments_off"
    assert api.client.get(f"{PAY}/me").json()["payments_enabled"] is False


def test_give_and_verify(api, member, paystack):
    res = api.client.post(PAY, json={"purpose": "orphanage", "amount_naira": 5000})
    assert res.status_code == 201, res.text
    start = res.json()
    assert start["authorization_url"].startswith("https://checkout.paystack.com/")
    assert paystack.started[start["reference"]]["amount"] == 500_000
    # Not listed until it's settled.
    assert api.client.get(f"{PAY}/me").json()["payments"] == []

    done = api.client.post(f"{PAY}/{start['reference']}/verify").json()
    assert done["status"] == "success" and done["amount_naira"] == 5000 and done["channel"] == "card"
    mine = api.client.get(f"{PAY}/me").json()["payments"]
    assert [p["purpose"] for p in mine] == ["orphanage"]


def test_wrong_amount_from_paystack_is_not_accepted(api, member, paystack):
    ref = api.client.post(PAY, json={"purpose": "club", "amount_naira": 5000}).json()["reference"]
    paystack.results[ref] = {"status": "success", "amount": 100, "currency": "NGN"}
    assert api.client.post(f"{PAY}/{ref}/verify").json()["status"] == "failed"


def test_dues_cover_months_in_order(api, member, paystack):
    me = api.client.get(f"{PAY}/me").json()["dues"]
    this_month = datetime.now(UTC).date().replace(day=1)
    assert me["up_to_date"] is False and me["next_month"] == this_month.isoformat()

    start = api.client.post(PAY, json={"purpose": "dues", "months": 3}).json()
    assert start["amount_naira"] == 3 * settings.dues_monthly_naira
    api.client.post(f"{PAY}/{start['reference']}/verify")
    dues = api.client.get(f"{PAY}/me").json()["dues"]
    assert dues["up_to_date"] is True
    assert dues["paid_through"] == payments._add_months(this_month, 2).isoformat()
    second = api.client.post(PAY, json={"purpose": "dues", "months": 1}).json()
    api.client.post(f"{PAY}/{second['reference']}/verify")
    assert api.client.get(f"{PAY}/me").json()["dues"]["paid_through"] == payments._add_months(this_month, 3).isoformat()


def test_small_gifts_refused(api, member, paystack):
    res = api.client.post(PAY, json={"purpose": "club", "amount_naira": 50})
    assert res.status_code == 400 and res.json()["detail"]["code"] == "amount_too_small"


def test_webhook_needs_a_valid_signature(api, member, paystack):
    ref = api.client.post(PAY, json={"purpose": "club", "amount_naira": 2000}).json()["reference"]
    body = json.dumps({"event": "charge.success", "data": {"reference": ref}}).encode()
    bad = api.client.post("/api/v1/webhooks/paystack", content=body, headers={"x-paystack-signature": "nope"})
    assert bad.status_code == 401
    sig = hmac.new(b"sk_test_secret", body, hashlib.sha512).hexdigest()
    ok = api.client.post("/api/v1/webhooks/paystack", content=body, headers={"x-paystack-signature": sig})
    assert ok.status_code == 200
    assert api.client.get(f"{PAY}/me").json()["payments"][0]["status"] == "success"


def test_receipt_email_and_others_cannot_verify(api, member, paystack):
    from app.services.email_sender import get_email_sender

    get_email_sender().outbox.clear()
    ref = api.client.post(PAY, json={"purpose": "club", "amount_naira": 2000}).json()["reference"]
    api.client.post(f"{PAY}/{ref}/verify")
    assert any("Receipt" in m.subject for m in get_email_sender().outbox)
    other = api.add_user("bola")
    api.act_as(other)
    assert api.client.post(f"{PAY}/{ref}/verify").status_code == 404
    assert api.client.get(PAY).status_code == 403


def test_admin_sees_payments_and_totals(api, member, paystack):
    from app.models import AccountRole

    ref = api.client.post(PAY, json={"purpose": "club", "amount_naira": 2000}).json()["reference"]
    api.client.post(f"{PAY}/{ref}/verify")
    api.act_as(api.add_user("admin", AccountRole.ADMIN))
    res = api.client.get(PAY).json()
    assert res["total"] == 1 and res["items"][0]["payer_name"] == "Ada Obi"
    assert res["totals"] == [{"purpose": "club", "count": 1, "amount_naira": 2000.0}]


def test_return_link_goes_back_to_the_app_only(api, member, paystack, monkeypatch):
    monkeypatch.setattr(settings, "payment_callback_url", "https://api.cyc.test/api/v1/payments/complete")
    ref = api.client.post(PAY, json={"purpose": "club", "amount_naira": 2000, "return_url": "cyc://payment-complete"}).json()["reference"]
    assert "return=cyc" in paystack.started[ref]["callback_url"]
    evil = api.client.post(PAY, json={"purpose": "club", "amount_naira": 2000, "return_url": "https://evil.example"}).json()["reference"]
    assert "return=" not in paystack.started[evil]["callback_url"]
    page = api.client.get(f"{PAY}/complete", params={"reference": ref, "return": "cyc://payment-complete"})
    assert page.status_code == 200 and f"cyc://payment-complete?reference={ref}" in page.text
    plain = api.client.get(f"{PAY}/complete", params={"reference": ref, "return": "https://evil.example"})
    assert "evil" not in plain.text
