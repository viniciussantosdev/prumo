from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    verify_password,
)
from app.models import User
from app.schemas.auth import LoginRole, RegisterRequest
from app.schemas.user import UserCreate
from app.services.profile_service import create_user


def login(
    db: Session,
    email: str,
    password: str,
    role: LoginRole | None = None,
) -> str | None:
    email = email.strip().lower()

    user = db.scalar(
        select(User).where(User.email == email)
    )

    if user is None or not user.password_hash:
        return None

    if not verify_password(
        password,
        user.password_hash,
    ):
        return None

    if role is not None and user.role != role:
        return None

    return create_access_token(
        user.id,
        user.role,
    )


def register_account(
    db: Session,
    data: RegisterRequest,
) -> User:
    user_data = UserCreate(
        name=data.name,
        email=data.email,
        password=data.password,
        role=data.role,
    )

    try:
        return create_user(
            db,
            user_data,
        )

    except IntegrityError as error:
        db.rollback()

        raise ValueError(
            "Já existe um usuário com este e-mail."
        ) from error