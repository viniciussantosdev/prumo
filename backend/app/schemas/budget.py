from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class BudgetCreate(BaseModel):
    company_id: int = Field(gt=0)
    category: str = Field(min_length=1, max_length=80)
    month: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    planned_amount: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2,
    )


class BudgetRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    category: str
    month: str
    planned_amount: Decimal


class BudgetComparisonRead(BaseModel):
    company_id: int
    category: str
    month: str
    planned_amount: Decimal
    actual_amount: Decimal
    percent_used: Decimal
    remaining_amount: Decimal
    over_budget_amount: Decimal