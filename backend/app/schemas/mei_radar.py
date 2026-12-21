from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel


class MeiRadarRead(BaseModel):
    company_id: int
    company_name: str
    year: int
    reference_date: date

    recorded_revenue: Decimal
    annual_limit: Decimal
    used_percent: Decimal
    remaining_amount: Decimal
    excess_amount: Decimal
    alert_percent: Decimal

    status: Literal[
        "normal",
        "atencao",
        "limite_atingido",
        "limite_ultrapassado",
    ]

    estimated_revenue: Decimal | None
    entries_count: int

    valid_from: date
    valid_until: date
    source: str

    review_status: Literal[
        "demonstrativo",
        "revisado",
    ]

    explanation: str