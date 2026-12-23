from datetime import date
from decimal import Decimal

from pydantic import BaseModel


class ForecastPoint(BaseModel):
    date: date
    income: Decimal
    expenses: Decimal
    projected_balance: Decimal


class CashForecastRead(BaseModel):
    company_id: int
    company_name: str
    start_date: date
    end_date: date
    opening_balance: Decimal
    expected_income: Decimal
    expected_expenses: Decimal
    projected_balance: Decimal
    points: list[ForecastPoint]
    explanation: str