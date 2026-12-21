from sqlalchemy import ForeignKey, LargeBinary, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class CompanyDetails(Base):
    __tablename__ = "company_details"

    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id"),
        primary_key=True,
    )

    legal_name: Mapped[str] = mapped_column(
        String(160),
        nullable=False,
    )

    cnpj: Mapped[str] = mapped_column(
        String(14),
        unique=True,
        nullable=False,
    )

    contact_email: Mapped[str | None] = mapped_column(
        String(254),
        nullable=True,
    )

    phone: Mapped[str | None] = mapped_column(
        String(30),
        nullable=True,
    )


class AdvisorProfile(Base):
    __tablename__ = "advisor_profiles"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        primary_key=True,
    )

    crc: Mapped[str | None] = mapped_column(
        String(40),
        nullable=True,
    )

    phone: Mapped[str | None] = mapped_column(
        String(30),
        nullable=True,
    )

    bio: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    photo: Mapped[bytes | None] = mapped_column(
        LargeBinary,
        nullable=True,
    )


class CompanyPhoto(Base):
    __tablename__ = "company_photos"

    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id"),
        primary_key=True,
    )

    photo: Mapped[bytes] = mapped_column(
        LargeBinary,
        nullable=False,
    )