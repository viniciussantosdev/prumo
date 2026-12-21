from datetime import date
from decimal import Decimal

from pydantic import BaseModel

from app.schemas.mei_radar import MeiRadarRead


class AdvisorSummaryRead(BaseModel):
    company_id: int
    company_name: str
    tax_profile: str

    start_date: date
    end_date: date

    entries_count: int
    revenue_recorded: Decimal

    income_received: Decimal
    income_pending: Decimal

    expenses_paid: Decimal
    expenses_pending: Decimal

    cash_flow: Decimal

    alerts: list[str]

    mei_radar: MeiRadarRead | None
    mei_message: str | None

    explanation: str