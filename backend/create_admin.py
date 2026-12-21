from getpass import getpass

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.user import AccountRole, User

email = input("Admin email: ").strip().lower()
password = getpass("Password (12+ characters, hidden as you type): ")
if len(password) < 12 or password != getpass("Password again: "):
    raise SystemExit("Too short or they don't match. Run it again.")

with SessionLocal() as db:
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(email=email)
        db.add(user)
    user.password_hash = hash_password(password)
    user.has_password = True
    user.is_active = True
    user.is_verified = True
    user.account_role = AccountRole.ADMIN
    db.commit()
    print("Admin ready:", user.email, user.account_role.value)