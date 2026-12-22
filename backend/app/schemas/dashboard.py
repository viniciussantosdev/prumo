from datetime import date
from decimal import Decimal

from pydantic import BaseModel


class DashboardRead(BaseModel):
    period: str
    start_date: date
    end_date: date
    entries_count: int
    revenue_recorded: Decimal
    income_received: Decimal
    income_pending: Decimal
    expenses_paid: Decimal
    expenses_pending: Decimal
    cash_flow: Decimal
    explanation: str


class DashboardMonthRead(BaseModel):
    period: str
    entries_count: int
    revenue_recorded: Decimal
    income_received: Decimal
    income_pending: Decimal
    expenses_paid: Decimal
    expenses_pending: Decimal
    cash_flow: Decimal


class DashboardCategoryRead(BaseModel):
    category: str
    planned_amount: Decimal | None
    actual_amount: Decimal
    share_percent: Decimal
    over_budget_amount: Decimal | None


class DashboardChangesRead(BaseModel):
    revenue: Decimal
    expenses: Decimal
    cash_flow: Decimal


class DashboardDetailsRead(BaseModel):
    company_id: int
    company_name: str
    current: DashboardMonthRead
    previous: DashboardMonthRead
    series: list[DashboardMonthRead]
    categories: list[DashboardCategoryRead]
    changes: DashboardChangesRead | None
    explanation: str