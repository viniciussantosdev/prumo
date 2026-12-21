from typing import Literal

from pydantic import (
    BaseModel,
    Field,
    SecretStr,
    field_validator,
)


LoginRole = Literal["cliente", "consultor"]


class LoginRequest(BaseModel):
    email: str = Field(
        min_length=3,
        max_length=254,
    )

    password: str = Field(min_length=1)

    role: LoginRole | None = None


class RegisterRequest(BaseModel):
    name: str = Field(
        min_length=1,
        max_length=120,
    )

    email: str = Field(
        min_length=3,
        max_length=254,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
    )

    password: SecretStr = Field(
        min_length=8,
        max_length=128,
    )

    role: LoginRole = "cliente"

    @field_validator("name", mode="before")
    @classmethod
    def normalize_name(cls, value):
        if isinstance(value, str):
            return value.strip()

        return value

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value):
        if isinstance(value, str):
            return value.strip().lower()

        return value


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"