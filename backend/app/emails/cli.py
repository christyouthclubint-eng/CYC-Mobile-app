"""Email tools for setup and development.

    python -m app.emails.cli test you@example.com   # send one email now, show any error
    python -m app.emails.cli preview                # write every email as HTML to look at
    python -m app.emails.cli outbox                 # list the latest emails and their status

Uses the same settings (.env) as the API.
"""

import argparse
import sys
from pathlib import Path

from app.core.config import settings
from app.emails import templates
from app.services.email_sender import (
    EmailError,
    EmailMessage,
    EmailUnavailable,
    build_email_sender,
)

# What each SMTP failure usually means with Gmail.
HINTS = {
    "SMTPAuthenticationError": "Gmail refused the sign-in. Use a 16-character App Password (not your normal password) and check SMTP_USERNAME.",
    "SMTPSenderRefused": "Gmail refused the sender. EMAIL_FROM must use the same address as SMTP_USERNAME.",
    "SMTPRecipientsRefused": "Gmail refused the recipient address. Check it for typos.",
    "SMTPNotSupportedError": "Wrong security mode for this port. Use 587 with SMTP_SECURITY=starttls, or 465 with ssl.",
    "SMTPServerDisconnected": "The connection closed early. Port 465 needs SMTP_SECURITY=ssl; port 587 needs starttls.",
    "TimeoutError": "Couldn't reach smtp.gmail.com. The host may block outgoing email ports (Render free instances block 465 and 587).",
    "ConnectionRefusedError": "Connection refused. Check SMTP_HOST and SMTP_PORT.",
    "OSError": "Network error reaching the mail server. Check SMTP_HOST, SMTP_PORT and that the host allows outgoing email ports.",
    "gaierror": "SMTP_HOST can't be found. It should be smtp.gmail.com.",
}


def samples() -> dict[str, templates.Rendered]:
    """Every email with example details, for previews."""
    return {
        "verify_email": templates.verify_email("482913", "Ada"),
        "welcome": templates.welcome("Ada"),
        "password_reset": templates.password_reset("731045"),
        "password_changed": templates.password_changed("Ada"),
        "account_locked": templates.account_locked("Ada", settings.login_lock_minutes),
        "google_linked": templates.google_linked("Ada"),
        "mfa_enabled": templates.mfa_enabled("Ada"),
        "mfa_disabled": templates.mfa_disabled("Ada"),
        "account_suspended": templates.account_suspended("Ada", "Repeated spam in the chapter feed"),
        "account_reinstated": templates.account_reinstated("Ada"),
        "account_deleted": templates.account_deleted("Ada"),
        "staff_role": templates.staff_role("Ada", "Chapter Coordinator", "Abuja Central", None),
        "chapter_joined": templates.chapter_joined("Ada", "Abuja Central"),
        "event_registered": templates.event_registered(
            "Ada", "Youth Prayer Night", "Fri 28 Nov 2026, 18:00 (Africa/Lagos)", "CYC Hall, Garki"
        ),
        "certificate_earned": templates.certificate_earned("Ada", "Foundations of Faith", "CYC-2026-4F7Q2K"),
        "payment_receipt": templates.payment_receipt("Ada", "Monthly dues", "₦6,000", "CYC-DUE-4f2a9c1e", 3),
        "notification": templates.notification(
            "New announcement in Abuja Central", "Rehearsals move to Saturday at 4pm.", "— Christ Youth Club"
        ),
    }


def test(to: str) -> int:
    sender = build_email_sender(settings)
    print(f"EMAIL_BACKEND={settings.email_backend}  host={settings.smtp_host}:{settings.smtp_port} ({settings.smtp_security})")
    print(f"From: {settings.email_from}")
    if settings.email_backend != "smtp":
        print("Not sending: EMAIL_BACKEND isn't smtp, so nothing would leave this computer.")
        return 1
    rendered = templates.verify_email("123456", None)
    message = EmailMessage(
        to=to,
        subject="CYC test email: your settings work",
        text="This is a test from the CYC API. If you can read it, Gmail sending works.\n\n" + rendered.text,
        html=rendered.html,
    )
    try:
        sender.send(message)
    except EmailUnavailable:
        print("Email is turned off (EMAIL_BACKEND=none).")
        return 1
    except EmailError as exc:
        cause = exc.__cause__
        name = type(cause).__name__ if cause else "Error"
        print(f"FAILED: {name}: {cause or exc}")
        print(HINTS.get(name, "See the troubleshooting table in docs/gmail-smtp.md."))
        return 1
    print(f"Sent to {to}. Check the inbox, and the spam folder the first time.")
    return 0


def preview(folder: str) -> int:
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    links = []
    for name, rendered in samples().items():
        (out / f"{name}.html").write_text(rendered.html, encoding="utf-8")
        (out / f"{name}.txt").write_text(f"Subject: {rendered.subject}\n\n{rendered.text}", encoding="utf-8")
        links.append(f'<li><a href="{name}.html">{name}</a> — {rendered.subject}</li>')
    (out / "index.html").write_text(
        "<!doctype html><meta charset=utf-8><title>CYC emails</title>"
        "<h1 style='font-family:sans-serif'>CYC emails</h1><ul style='font-family:sans-serif;line-height:1.8'>"
        + "".join(links)
        + "</ul>",
        encoding="utf-8",
    )
    print(f"Wrote {len(links)} emails to {out.resolve()}. Open index.html in a browser.")
    return 0


def outbox(limit: int) -> int:
    from sqlalchemy import select

    from app.db.session import SessionLocal
    from app.models.auth_security import OutboundEmail

    with SessionLocal() as db:
        rows = list(db.scalars(select(OutboundEmail).order_by(OutboundEmail.created_at.desc()).limit(limit)))
    if not rows:
        print("No emails yet.")
        return 0
    for row in rows:
        when = row.created_at.strftime("%Y-%m-%d %H:%M:%S")
        line = f"{when}  {row.status:<7} {row.template:<18} {row.to:<32} {row.subject}"
        if row.last_error:
            line += f"\n{'':>21}last error: {row.last_error}"
        print(line)
    pending = sum(1 for r in rows if r.status == "pending")
    if pending:
        print(f"\n{pending} pending: they go out when the notification worker runs (python -m app.workers.notifications).")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="CYC email tools")
    sub = parser.add_subparsers(dest="command", required=True)
    t = sub.add_parser("test", help="send one test email now and show any error")
    t.add_argument("to", help="address to send the test to")
    p = sub.add_parser("preview", help="write every email as HTML files")
    p.add_argument("--out", default="email-previews", help="folder (default: email-previews)")
    o = sub.add_parser("outbox", help="list the latest queued and sent emails")
    o.add_argument("--limit", type=int, default=15)
    args = parser.parse_args(argv)
    if args.command == "test":
        return test(args.to)
    if args.command == "preview":
        return preview(args.out)
    return outbox(args.limit)


if __name__ == "__main__":
    sys.exit(main())
