"""The email tools used during setup."""

import smtplib

from app.core.config import settings
from app.emails import cli


def test_preview_writes_every_email(tmp_path, capsys):
    assert cli.main(["preview", "--out", str(tmp_path)]) == 0
    names = {p.stem for p in tmp_path.glob("*.html")} - {"index"}
    assert names == set(cli.samples())
    assert "CHRIST YOUTH CLUB" in (tmp_path / "verify_email.html").read_text(encoding="utf-8")
    assert "Subject:" in (tmp_path / "welcome.txt").read_text(encoding="utf-8")


def test_test_refuses_without_smtp(capsys):
    assert cli.main(["test", "a@example.com"]) == 1
    assert "isn't smtp" in capsys.readouterr().out


def test_test_explains_a_wrong_app_password(monkeypatch, capsys):
    class Refusing:
        def __init__(self, *a, **k):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def ehlo(self):
            pass

        def starttls(self, **k):
            pass

        def login(self, *a):
            raise smtplib.SMTPAuthenticationError(535, b"Username and Password not accepted")

    monkeypatch.setattr(smtplib, "SMTP", Refusing)
    for name, value in {
        "email_backend": "smtp",
        "smtp_host": "smtp.gmail.com",
        "smtp_username": "cyc@example.com",
        "smtp_password": "wrong",
        "email_from": "CYC <cyc@example.com>",
        "smtp_security": "starttls",
    }.items():
        monkeypatch.setattr(settings, name, value)
    assert cli.main(["test", "a@example.com"]) == 1
    out = capsys.readouterr().out
    assert "SMTPAuthenticationError" in out and "App Password" in out
