from sqlalchemy import CheckConstraint, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class AdvisorAssignment(Base):
    __tablename__ = "advisor_assignments"
    __table_args__ = (
        CheckConstraint(
            "status IN ('ativo', 'encerrado')",
            name="ck_advisor_assignments_status",
        ),
        UniqueConstraint(
            "advisor_id",
            "company_id",
            name="uq_advisor_assignments_advisor_company",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    advisor_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )
    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id"),
        nullable=False,
        index=True,
    )
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="ativo",
    )