import os
from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

password_hasher = PasswordHash.recommended()

TOKEN_LIFETIME_MINUTES = 30


def get_secret_key() -> str:
    secret_key = os.getenv("PRUMO_SECRET_KEY")

    if not secret_key:
        raise RuntimeError(
            "PRUMO_SECRET_KEY não definida. "
            "Configure a chave antes de iniciar o Prumo."
        )

    return secret_key


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(
    password: str,
    password_hash: str,
) -> bool:
    return password_hasher.verify(
        password,
        password_hash,
    )


def create_access_token(
    user_id: int,
    role: str,
) -> str:
    secret_key = get_secret_key()

    expires_at = datetime.now(UTC) + timedelta(
        minutes=TOKEN_LIFETIME_MINUTES
    )

    payload = {
        "sub": str(user_id),
        "role": role,
        "exp": expires_at,
    }

    return jwt.encode(
        payload,
        secret_key,
        algorithm="HS256",
    )


def decode_access_token(token: str) -> dict:
    secret_key = get_secret_key()

    return jwt.decode(
        token,
        secret_key,
        algorithms=["HS256"],
    )