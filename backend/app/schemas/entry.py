from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


EntryKind = Literal["income", "expense"]


class EntryCreate(BaseModel):
    company_id: int = Field(gt=0)
    kind: EntryKind
    description: str = Field(min_length=1, max_length=180)
    category: str = Field(min_length=1, max_length=80)
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    entry_date: date
    paid: bool = False


class EntryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: int
    kind: EntryKind
    description: str
    category: str
    amount: Decimal
    entry_date: date
    paid: bool