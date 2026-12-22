from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Budget, Company, Entry, User
from app.schemas.budget import BudgetCreate
from app.schemas.entry import EntryCreate


class FinancialConflictError(Exception):
    pass


def require_owned_company(
    db: Session,
    user: User,
    company_id: int,
) -> Company:
    if user.role != "cliente":
        raise PermissionError(
            "Somente clientes podem alterar dados financeiros."
        )

    company = db.scalar(
        select(Company).where(
            Company.id == company_id,
            Company.owner_id == user.id,
        )
    )

    if company is None:
        raise LookupError(
            "Empresa não encontrada para este usuário."
        )

    return company


def get_owned_entry(
    db: Session,
    user: User,
    entry_id: int,
) -> Entry:
    entry = db.get(Entry, entry_id)

    if entry is None:
        raise LookupError(
            "Lançamento não encontrado."
        )

    require_owned_company(
        db,
        user,
        entry.company_id,
    )

    return entry


def get_owned_budget(
    db: Session,
    user: User,
    budget_id: int,
) -> Budget:
    budget = db.get(Budget, budget_id)

    if budget is None:
        raise LookupError(
            "Orçamento não encontrado."
        )

    require_owned_company(
        db,
        user,
        budget.company_id,
    )

    return budget


def update_entry(
    db: Session,
    user: User,
    entry_id: int,
    data: EntryCreate,
) -> Entry:
    entry = get_owned_entry(
        db,
        user,
        entry_id,
    )

    if data.company_id != entry.company_id:
        raise PermissionError(
            "Não é possível transferir o lançamento."
        )

    description = data.description.strip()
    category = data.category.strip()

    if not description or not category:
        raise ValueError(
            "Preencha a descrição e a categoria."
        )

    entry.kind = data.kind
    entry.description = description
    entry.category = category
    entry.amount = data.amount
    entry.entry_date = data.entry_date
    entry.paid = data.paid

    db.commit()
    db.refresh(entry)

    return entry


def delete_entry(
    db: Session,
    user: User,
    entry_id: int,
) -> None:
    entry = get_owned_entry(
        db,
        user,
        entry_id,
    )

    db.delete(entry)
    db.commit()


def list_owned_budgets(
    db: Session,
    user: User,
    company_id: int,
    month: str | None = None,
) -> list[Budget]:
    require_owned_company(
        db,
        user,
        company_id,
    )

    query = select(Budget).where(
        Budget.company_id == company_id,
    )

    if month:
        query = query.where(
            Budget.month == month,
        )

    query = query.order_by(
        Budget.month.desc(),
        Budget.category,
    )

    return list(
        db.scalars(query).all()
    )


def update_budget(
    db: Session,
    user: User,
    budget_id: int,
    data: BudgetCreate,
) -> Budget:
    budget = get_owned_budget(
        db,
        user,
        budget_id,
    )

    if data.company_id != budget.company_id:
        raise PermissionError(
            "Não é possível transferir o orçamento."
        )

    category = data.category.strip()

    if not category:
        raise ValueError(
            "Informe a categoria."
        )

    duplicate = db.scalar(
        select(Budget.id).where(
            Budget.company_id == budget.company_id,
            Budget.category == category,
            Budget.month == data.month,
            Budget.id != budget.id,
        )
    )

    if duplicate is not None:
        raise FinancialConflictError(
            "Já existe orçamento para essa categoria e mês."
        )

    budget.category = category
    budget.month = data.month
    budget.planned_amount = data.planned_amount

    try:
        db.commit()

    except IntegrityError as error:
        db.rollback()

        raise FinancialConflictError(
            "Já existe orçamento para essa categoria e mês."
        ) from error

    db.refresh(budget)

    return budget


def delete_budget(
    db: Session,
    user: User,
    budget_id: int,
) -> None:
    budget = get_owned_budget(
        db,
        user,
        budget_id,
    )

    db.delete(budget)
    db.commit()