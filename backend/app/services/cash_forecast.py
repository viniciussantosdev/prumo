from collections import defaultdict
from datetime import date
from decimal import Decimal
from typing import Iterable, Protocol


ZERO = Decimal("0.00")


class ForecastEntry(Protocol):
    kind: str
    amount: Decimal
    entry_date: date
    paid: bool


def calculate_cash_forecast(
    entries: Iterable[ForecastEntry],
    start_date: date,
    end_date: date,
    opening_balance: Decimal,
) -> dict:
    if end_date < start_date:
        raise ValueError("Período inválido.")

    movements = defaultdict(
        lambda: {
            "income": ZERO,
            "expense": ZERO,
        }
    )

    expected_income = ZERO
    expected_expenses = ZERO

    for entry in entries:
        if entry.paid:
            continue

        if not start_date <= entry.entry_date <= end_date:
            continue

        if entry.kind == "income":
            expected_income += entry.amount
            movements[entry.entry_date]["income"] += entry.amount

        elif entry.kind == "expense":
            expected_expenses += entry.amount
            movements[entry.entry_date]["expense"] += entry.amount

    balance = opening_balance
    points = []

    for movement_date in sorted(movements):
        movement = movements[movement_date]

        balance += movement["income"] - movement["expense"]

        points.append({
            "date": movement_date,
            "income": movement["income"],
            "expenses": movement["expense"],
            "projected_balance": balance,
        })

    return {
        "opening_balance": opening_balance,
        "expected_income": expected_income,
        "expected_expenses": expected_expenses,
        "projected_balance": balance,
        "points": points,
    }