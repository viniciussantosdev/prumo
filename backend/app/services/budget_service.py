from calendar import monthrange
from datetime import date
from decimal import Decimal

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Budget, User
from app.repositories.budget_repository import (
    add_budget,
    get_budget,
    get_company,
    list_budgets_for_advisor,
    list_budgets_for_client,
    list_expenses,
)
from app.schemas import BudgetCreate


ZERO = Decimal("0.00")


def create_budget(
    db: Session,
    data: BudgetCreate,
    current_user: User,
) -> Budget:
    if current_user.role != "cliente":
        raise PermissionError(
            "Somente clientes podem cadastrar orçamentos."
        )

    company = get_company(db, data.company_id)

    if company is None:
        raise LookupError(
            "A empresa não foi encontrada."
        )

    if company.owner_id != current_user.id:
        raise PermissionError(
            "Você só pode orçar sua própria empresa."
        )

    existing = get_budget(
        db,
        data.company_id,
        data.category,
        data.month,
    )

    if existing is not None:
        raise ValueError(
            "Já existe orçamento para essa categoria e mês. "
            "Use Gerenciar orçamentos para editá-lo."
        )

    budget = Budget(**data.model_dump())

    try:
        return add_budget(db, budget)

    except IntegrityError as error:
        db.rollback()

        raise ValueError(
            "Não foi possível salvar. Confira se já existe "
            "um orçamento para essa categoria e mês."
        ) from error


def compare_budgets(
    db: Session,
    current_user: User,
    month: str | None = None,
) -> list[dict]:
    month = month or date.today().strftime("%Y-%m")

    year_number, month_number = map(
        int,
        month.split("-"),
    )

    start_date = date(
        year_number,
        month_number,
        1,
    )

    end_date = date(
        year_number,
        month_number,
        monthrange(year_number, month_number)[1],
    )

    if current_user.role == "cliente":
        budgets = list_budgets_for_client(
            db,
            current_user.id,
            month,
        )

    elif current_user.role == "consultor":
        budgets = list_budgets_for_advisor(
            db,
            current_user.id,
            month,
        )

    else:
        raise PermissionError(
            "Perfil sem acesso aos orçamentos."
        )

    company_ids = list({
        budget.company_id
        for budget in budgets
    })

    expenses = list_expenses(
        db,
        company_ids,
        start_date,
        end_date,
    )

    realized_by_category: dict[
        tuple[int, str], Decimal
    ] = {}

    for expense in expenses:
        key = (
            expense.company_id,
            expense.category,
        )

        realized_by_category[key] = (
            realized_by_category.get(key, ZERO)
            + expense.amount
        )

    comparison = []

    for budget in budgets:
        actual = realized_by_category.get(
            (budget.company_id, budget.category),
            ZERO,
        )

        planned = budget.planned_amount

        comparison.append({
            "company_id": budget.company_id,
            "category": budget.category,
            "month": budget.month,
            "planned_amount": planned,
            "actual_amount": actual,
            "percent_used": (
                (actual / planned * 100).quantize(
                    Decimal("0.1")
                )
                if planned > ZERO
                else ZERO
            ),
            "remaining_amount": max(
                planned - actual,
                ZERO,
            ),
            "over_budget_amount": max(
                actual - planned,
                ZERO,
            ),
        })

    return comparison