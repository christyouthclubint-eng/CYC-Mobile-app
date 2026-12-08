"""Admin accounts from the command line.

    python -m app.admin_cli create-admin you@example.com
    python -m app.admin_cli set-password you@example.com

create-admin creates the account (asking for a password, which is never
shown) or, if the email already has an account, makes it an admin. The
account is marked as verified, so it can sign in straight away.

set-password gives any account a new password and signs it out everywhere.
"""

import argparse
import getpass
import sys

from sqlalchemy import select

from app.core.passwords import password_problem
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.refresh_session import RefreshSession
from app.models.user import AccountRole, User
from app.services import audit


def create_admin(email: str) -> int:
    email = email.strip().lower()
    if "@" not in email:
        print("That doesn't look like an email address.")
        return 1

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            password = _ask_password(email)
            user = User(
                email=email,
                password_hash=hash_password(password),
                has_password=True,
                is_verified=True,
                account_role=AccountRole.ADMIN,
            )
            db.add(user)
            db.flush()
            action = "created"
        else:
            if user.account_role == AccountRole.ADMIN and user.is_active:
                print(f"{email} is already an admin.")
                return 0
            user.account_role = AccountRole.ADMIN
            user.is_verified = True
            user.is_active = True
            action = "promoted"
        audit.record(db, None, f"admin_{action}_from_cli", "user", user.id, data={"email": email})
        db.commit()
    finally:
        db.close()

    print(f"Done: {email} is now an admin ({action}). Sign in to the dashboard with it.")
    return 0


def set_password(email: str) -> int:
    email = email.strip().lower()
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            print(f"No account uses {email}.")
            return 1
        print(f"Setting a new password for {email}.")
        user.password_hash = hash_password(_ask_password(email, intro=False))
        user.has_password = True
        user.failed_login_count = 0
        user.locked_until = None
        # Sign out every device that used the old password.
        for session in db.scalars(select(RefreshSession).where(RefreshSession.user_id == user.id)):
            db.delete(session)
        audit.record(db, None, "password_set_from_cli", "user", user.id, data={"email": email})
        db.commit()
    finally:
        db.close()
    print(f"Done: {email} has a new password.")
    return 0


def _ask_password(email: str, intro: bool = True) -> str:
    if intro:
        print(f"Creating a new admin account for {email}.")
    while True:
        password = getpass.getpass("Choose a password (12+ characters, hidden as you type): ")
        problem = password_problem(password, email)
        if problem:
            print(problem)
            continue
        if getpass.getpass("Type it again: ") != password:
            print("Those don't match. Try again.")
            continue
        return password


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m app.admin_cli")
    sub = parser.add_subparsers(dest="command", required=True)
    make = sub.add_parser("create-admin", help="Create an admin account, or make an existing account an admin.")
    make.add_argument("email")
    reset = sub.add_parser("set-password", help="Give an account a new password.")
    reset.add_argument("email")
    args = parser.parse_args(argv)
    if args.command == "create-admin":
        return create_admin(args.email)
    if args.command == "set-password":
        return set_password(args.email)
    return 1


if __name__ == "__main__":
    sys.exit(main())