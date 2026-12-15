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