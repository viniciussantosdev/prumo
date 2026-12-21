from datetime import date
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class FiscalParameter(Base):
    __tablename__ = "fiscal_parameters"

    __table_args__ = (
        UniqueConstraint(
            "tax_profile",
            "valid_from",
            name="uq_fiscal_profile_start",
        ),
        CheckConstraint(
            "valid_until >= valid_from",
            name="ck_fiscal_validity",
        ),
        CheckConstraint(
            "annual_limit > 0",
            name="ck_fiscal_limit",
        ),
        CheckConstraint(
            "alert_percent > 0 AND alert_percent <= 100",
            name="ck_fiscal_alert",
        ),
        CheckConstraint(
            "review_status IN "
            "('demonstrativo', 'pendente', 'revisado')",
            name="ck_fiscal_review_status",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
    )

    tax_profile: Mapped[str] = mapped_column(
        String(60),
        nullable=False,
    )

    valid_from: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    valid_until: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    annual_limit: Mapped[Decimal] = mapped_column(
        Numeric(14, 2),
        nullable=False,
    )

    alert_percent: Mapped[Decimal] = mapped_column(
        Numeric(5, 2),
        nullable=False,
    )

    source: Mapped[str] = mapped_column(
        String(500),
        nullable=False,
    )

    review_status: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
    )