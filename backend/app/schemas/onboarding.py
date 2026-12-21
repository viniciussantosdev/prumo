import re
from typing import Literal

from pydantic import (
    BaseModel,
    Field,
    SecretStr,
    field_validator,
    model_validator,
)


class CompanyProfileWrite(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    legal_name: str = Field(min_length=1, max_length=160)
    cnpj: str = Field(min_length=14, max_length=18)
    tax_profile: str = Field(min_length=1, max_length=60)

    contact_email: str | None = Field(
        default=None,
        max_length=254,
    )

    phone: str | None = Field(
        default=None,
        max_length=30,
    )

    photo_base64: str | None = Field(
        default=None,
        max_length=2800000,
    )

    @field_validator("name", "legal_name", "tax_profile")
    @classmethod
    def clean_required_text(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Preencha este campo.")

        return value

    @field_validator("cnpj")
    @classmethod
    def normalize_cnpj(cls, value: str) -> str:
        value = re.sub(r"[./\-\s]", "", value).upper()

        if not re.fullmatch(r"[A-Z0-9]{12}[0-9]{2}", value):
            raise ValueError(
                "Informe um CNPJ com 14 caracteres válidos."
            )

        return value

    @field_validator("contact_email")
    @classmethod
    def validate_email(cls, value: str | None):
        if not value or not value.strip():
            return None

        value = value.strip().lower()

        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("E-mail de contato inválido.")

        return value


class CompanyProfileRead(BaseModel):
    id: int
    name: str
    tax_profile: str
    legal_name: str | None = None
    cnpj: str | None = None
    contact_email: str | None = None
    phone: str | None = None
    photo_data_url: str | None = None


class AdvisorProfileWrite(BaseModel):
    name: str | None = Field(
        default=None,
        min_length=1,
        max_length=120,
    )

    email: str | None = Field(
        default=None,
        min_length=3,
        max_length=254,
    )

    current_password: SecretStr | None = None

    crc: str | None = Field(default=None, max_length=40)
    phone: str | None = Field(default=None, max_length=30)
    bio: str | None = Field(default=None, max_length=1000)

    photo_base64: str | None = Field(
        default=None,
        max_length=2800000,
    )

    remove_photo: bool = False

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None):
        if value is None:
            return None

        value = value.strip()

        if not value:
            raise ValueError("Informe seu nome.")

        return value

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str | None):
        if value is None:
            return None

        value = value.strip().lower()

        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
            raise ValueError("E-mail inválido.")

        return value


class AdvisorProfileRead(BaseModel):
    name: str
    email: str
    crc: str | None = None
    phone: str | None = None
    bio: str | None = None
    photo_data_url: str | None = None


class PhotoUpdate(BaseModel):
    photo_base64: str | None = Field(
        default=None,
        max_length=2800000,
    )

    remove_photo: bool = False

    @model_validator(mode="after")
    def validate_action(self):
        if bool(self.photo_base64) == self.remove_photo:
            raise ValueError(
                "Envie uma foto ou solicite sua remoção."
            )

        return self


class OnboardingStatus(BaseModel):
    needs_setup: bool
    role: Literal["cliente", "consultor"]