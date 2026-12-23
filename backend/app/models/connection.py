from datetime import UTC, datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def utc_now():
    return datetime.now(UTC).replace(tzinfo=None)


class Connection(Base):
    __tablename__ = "connections"

    __table_args__ = (
        UniqueConstraint(
            "company_id",
            "advisor_id",
            name="uq_connections_company_advisor",
        ),
        CheckConstraint(
            "status IN ('pendente', 'aceita', 'recusada')",
            name="ck_connections_status",
        ),
        CheckConstraint(
            "initiator_role IN ('cliente', 'consultor')",
            name="ck_connections_initiator",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id"),
        index=True,
    )

    advisor_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True,
    )

    initiator_role: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(
        String(20),
        default="pendente",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utc_now,
    )


class ConnectionMessage(Base):
    __tablename__ = "connection_messages"

    id: Mapped[int] = mapped_column(primary_key=True)

    connection_id: Mapped[int] = mapped_column(
        ForeignKey("connections.id"),
        index=True,
    )

    sender_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
    )

    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=utc_now,
    )