from calendar import monthrange
from datetime import date

from sqlalchemy.orm import Session

from app.models import User
from app.schemas import DashboardRead
from app.services.entry_service import list_entries
from app.services.finance_calculations import summarize_entries


def get_dashboard(
    db: Session,
    current_user: User,
    year: int | None = None,
    month: int | None = None,
) -> DashboardRead:
    today = date.today()
    year = year or today.year
    month = month or today.month

    start_date = date(year, month, 1)
    end_date = date(year, month, monthrange(year, month)[1])

    user_entries = list_entries(db, current_user)
    entries_in_period = [
        entry
        for entry in user_entries
        if start_date <= entry.entry_date <= end_date
    ]

    totals = summarize_entries(entries_in_period)

    return DashboardRead(
        period=f"{year:04d}-{month:02d}",
        start_date=start_date,
        end_date=end_date,
        **totals,
        explanation=(
            "Faturamento registrado soma as receitas lançadas no período. "
            "Fluxo de caixa soma receitas recebidas e subtrai despesas pagas. "
            "Valores pendentes ainda não entraram ou saíram do caixa."
        ),
    )