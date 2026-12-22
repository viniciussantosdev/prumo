import re
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class BudgetCreate(BaseModel):
    company_id: int = Field(gt=0)

    category: str = Field(
        min_length=1,
        max_length=80,
    )

    month: str = Field(
        pattern=r"^\d{4}-(0[1-9]|1[0-2])$",
    )

    planned_amount: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2,
    )

    @field_validator("category")
    @classmethod
    def clean_category(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Informe a categoria.")

        return value

    @field_validator("month")
    @classmethod
    def validate_month(cls, value: str) -> str:
        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", value):
            raise ValueError("Use o formato AAAA-MM.")

        year = int(value[:4])

        if not 2000 <= year <= 2100:
            raise ValueError(
                "O ano deve estar entre 2000 e 2100."
            )

        return value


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