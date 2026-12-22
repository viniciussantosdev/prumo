from calendar import monthrange
from datetime import date
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models import Budget, Entry, User
from app.repositories.advisor_repository import list_company_entries
from app.repositories.dashboard_details_repository import (
    list_company_month_budgets,
)
from app.repositories.mei_repository import get_accessible_company
from app.schemas.dashboard import (
    DashboardCategoryRead,
    DashboardChangesRead,
    DashboardDetailsRead,
    DashboardMonthRead,
)
from app.services.finance_calculations import summarize_entries


ZERO = Decimal("0.00")


def shift_month(
    year: int,
    month: int,
    offset: int,
) -> tuple[int, int]:
    index = year * 12 + month - 1 + offset

    return index // 12, index % 12 + 1


def month_key(year: int, month: int) -> str:
    return f"{year:04d}-{month:02d}"


def month_end(year: int, month: int) -> date:
    return date(
        year,
        month,
        monthrange(year, month)[1],
    )


def summarize_month(
    entries: list[Entry],
    year: int,
    month: int,
) -> DashboardMonthRead:
    period = month_key(year, month)

    selected = [
        entry
        for entry in entries
        if entry.entry_date.strftime("%Y-%m") == period
    ]

    return DashboardMonthRead(
        period=period,
        **summarize_entries(selected),
    )


def summarize_categories(
    entries: list[Entry],
    budgets: list[Budget],
    period: str,
) -> list[DashboardCategoryRead]:
    actual_by_category: dict[str, Decimal] = {}

    for entry in entries:
        if entry.kind != "expense":
            continue

        if entry.entry_date.strftime("%Y-%m") != period:
            continue

        actual_by_category[entry.category] = (
            actual_by_category.get(entry.category, ZERO)
            + entry.amount
        )

    planned_by_category = {
        budget.category: budget.planned_amount
        for budget in budgets
    }

    total = sum(actual_by_category.values(), ZERO)

    categories = (
        set(actual_by_category)
        | set(planned_by_category)
    )

    result = []

    for category in categories:
        actual = actual_by_category.get(category, ZERO)
        planned = planned_by_category.get(category)

        share = (
            (actual / total * 100).quantize(Decimal("0.1"))
            if total > ZERO
            else ZERO
        )

        over_budget = (
            max(actual - planned, ZERO)
            if planned is not None
            else None
        )

        result.append(
            DashboardCategoryRead(
                category=category,
                planned_amount=planned,
                actual_amount=actual,
                share_percent=share,
                over_budget_amount=over_budget,
            )
        )

    return sorted(
        result,
        key=lambda item: item.actual_amount,
        reverse=True,
    )


def calculate_changes(
    current: DashboardMonthRead,
    previous: DashboardMonthRead,
) -> DashboardChangesRead | None:
    if previous.entries_count == 0:
        return None

    return DashboardChangesRead(
        revenue=(
            current.revenue_recorded
            - previous.revenue_recorded
        ),
        expenses=(
            current.expenses_paid
            - previous.expenses_paid
        ),
        cash_flow=(
            current.cash_flow
            - previous.cash_flow
        ),
    )


def get_dashboard_details(
    db: Session,
    user: User,
    company_id: int,
    year: int,
    month: int,
) -> DashboardDetailsRead:
    company = get_accessible_company(
        db,
        company_id,
        user,
    )

    if company is None:
        raise LookupError(
            "Empresa não encontrada ou sem acesso."
        )

    periods = [
        shift_month(year, month, offset)
        for offset in range(-5, 1)
    ]

    first_year, first_month = periods[0]

    entries = list_company_entries(
        db,
        company.id,
        date(first_year, first_month, 1),
        month_end(year, month),
    )

    series = [
        summarize_month(entries, item_year, item_month)
        for item_year, item_month in periods
    ]

    current = series[-1]
    previous = series[-2]

    budgets = list_company_month_budgets(
        db,
        company.id,
        current.period,
    )

    categories = summarize_categories(
        entries,
        budgets,
        current.period,
    )

    return DashboardDetailsRead(
        company_id=company.id,
        company_name=company.name,
        current=current,
        previous=previous,
        series=series,
        categories=categories,
        changes=calculate_changes(current, previous),
        explanation=(
            "Faturamento soma as receitas registradas. "
            "O fluxo de caixa considera receitas recebidas "
            "e despesas pagas. A comparação de orçamento "
            "considera todas as despesas registradas no mês, "
            "incluindo as pendentes. Os indicadores são "
            "demonstrativos e não representam lucro contábil."
        ),
    )