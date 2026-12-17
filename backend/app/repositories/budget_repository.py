from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AdvisorAssignment, Budget, Company, Entry


def get_company(db: Session, company_id: int) -> Company | None:
    return db.get(Company, company_id)


def get_budget(
    db: Session,
    company_id: int,
    category: str,
    month: str,
) -> Budget | None:
    query = select(Budget).where(
        Budget.company_id == company_id,
        Budget.category == category,
        Budget.month == month,
    )
    return db.scalar(query)


def add_budget(db: Session, budget: Budget) -> Budget:
    db.add(budget)
    db.commit()
    db.refresh(budget)
    return budget


def list_budgets_for_client(
    db: Session,
    user_id: int,
    month: str,
) -> list[Budget]:
    query = (
        select(Budget)
        .join(Company, Budget.company_id == Company.id)
        .where(
            Company.owner_id == user_id,
            Budget.month == month,
        )
        .order_by(Budget.category)
    )
    return list(db.scalars(query).all())


def list_budgets_for_advisor(
    db: Session,
    user_id: int,
    month: str,
) -> list[Budget]:
    query = (
        select(Budget)
        .join(Company, Budget.company_id == Company.id)
        .join(
            AdvisorAssignment,
            AdvisorAssignment.company_id == Company.id,
        )
        .where(
            AdvisorAssignment.advisor_id == user_id,
            AdvisorAssignment.status == "ativo",
            Budget.month == month,
        )
        .order_by(Budget.company_id, Budget.category)
    )
    return list(db.scalars(query).all())


def list_expenses(
    db: Session,
    company_ids: list[int],
    start_date: date,
    end_date: date,
) -> list[Entry]:
    if not company_ids:
        return []

    query = (
        select(Entry)
        .where(
            Entry.company_id.in_(company_ids),
            Entry.kind == "expense",
            Entry.entry_date >= start_date,
            Entry.entry_date <= end_date,
        )
        .order_by(Entry.entry_date)
    )
    return list(db.scalars(query).all())