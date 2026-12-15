from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import create_access_token, verify_password
from app.models import User


def login(db: Session, email: str, password: str) -> str | None:
    user = db.scalar(select(User).where(User.email == email))

    if user is None or user.password_hash is None:
        return None

    if not verify_password(password, user.password_hash):
        return None

    return create_access_token(user.id, user.role)