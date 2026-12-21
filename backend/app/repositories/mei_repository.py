from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    AdvisorAssignment,
    Company,
    Entry,
    FiscalParameter,
    User,
)


def get_accessible_company(
    db: Session,
    company_id: int,
    user: User,
) -> Company | None:
    query = select(Company).where(
        Company.id == company_id,
    )

    if user.role == "cliente":
        query = query.where(
            Company.owner_id == user.id,
        )

    elif user.role == "consultor":
        query = query.join(
            AdvisorAssignment,
            AdvisorAssignment.company_id == Company.id,
        ).where(
            AdvisorAssignment.advisor_id == user.id,
            AdvisorAssignment.status == "ativo",
        )

    else:
        return None

    return db.scalar(query)


def get_fiscal_parameters(
    db: Session,
    year: int,
) -> list[FiscalParameter]:
    query = select(FiscalParameter).where(
        FiscalParameter.tax_profile == "MEI",
        FiscalParameter.valid_from <= date(year, 1, 1),
        FiscalParameter.valid_until >= date(year, 12, 31),
        FiscalParameter.review_status.in_(
            ["demonstrativo", "revisado"]
        ),
    )

    return list(db.scalars(query).all())


def list_company_revenue(
    db: Session,
    company_id: int,
    start_date: date,
    end_date: date,
) -> list[Entry]:
    query = select(Entry).where(
        Entry.company_id == company_id,
        Entry.kind == "income",
        Entry.entry_date >= start_date,
        Entry.entry_date <= end_date,
    )

    return list(db.scalars(query).all())