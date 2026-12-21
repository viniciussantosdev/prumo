from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class GoalCreate(BaseModel):
    company_id: int = Field(gt=0)
    title: str = Field(min_length=1, max_length=150)
    target_amount: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2,
    )
    saved_amount: Decimal = Field(
        default=Decimal("0"),
        ge=0,
        max_digits=12,
        decimal_places=2,
    )
    deadline: date


class GoalRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    title: str
    target_amount: Decimal
    saved_amount: Decimal
    deadline: date


class GoalProgressRead(GoalRead):
    remaining_amount: Decimal
    months_remaining: int
    monthly_saving: Decimal | None
    progress_percent: Decimal
    explanation: str