from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Iterable, Protocol


class FinancialEntry(Protocol):
    kind: str
    amount: Decimal
    entry_date: date


def round_decimal(value: Decimal) -> Decimal:
    return value.quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )


def calculate_mei_radar(
    entries: Iterable[FinancialEntry],
    year: int,
    annual_limit: Decimal,
    alert_percent: Decimal,
    reference_date: date,
) -> dict:
    if annual_limit <= 0:
        raise ValueError("O limite anual deve ser positivo.")

    if not 0 < alert_percent <= 100:
        raise ValueError("O percentual de alerta é inválido.")

    start_date = date(year, 1, 1)
    end_date = date(year, 12, 31)
    cutoff_date = min(reference_date, end_date)

    revenue = Decimal("0")
    entries_count = 0

    for entry in entries:
        if (
            entry.kind == "income"
            and start_date <= entry.entry_date <= cutoff_date
        ):
            revenue += entry.amount
            entries_count += 1

    used_percent = revenue / annual_limit * Decimal("100")

    remaining = max(
        annual_limit - revenue,
        Decimal("0"),
    )

    excess = max(
        revenue - annual_limit,
        Decimal("0"),
    )

    if revenue > annual_limit:
        status = "limite_ultrapassado"
    elif revenue == annual_limit:
        status = "limite_atingido"
    elif used_percent >= alert_percent:
        status = "atencao"
    else:
        status = "normal"

    projection = None

    if reference_date >= start_date:
        total_days = (end_date - start_date).days + 1
        elapsed_days = (cutoff_date - start_date).days + 1

        projection = round_decimal(
            revenue
            / Decimal(elapsed_days)
            * Decimal(total_days)
        )

    return {
        "year": year,
        "recorded_revenue": round_decimal(revenue),
        "annual_limit": annual_limit,
        "used_percent": round_decimal(used_percent),
        "remaining_amount": round_decimal(remaining),
        "excess_amount": round_decimal(excess),
        "alert_percent": alert_percent,
        "status": status,
        "estimated_revenue": projection,
        "entries_count": entries_count,
    }