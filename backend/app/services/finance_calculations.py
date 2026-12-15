from decimal import Decimal
from typing import Iterable

from app.models import Entry

ZERO = Decimal("0.00")


def summarize_entries(entries: Iterable[Entry]) -> dict[str, Decimal | int]:
    entries = list(entries)

    revenue_recorded = sum(
        (
            entry.amount
            for entry in entries
            if entry.kind == "income"
        ),
        ZERO,
    )
    income_received = sum(
        (
            entry.amount
            for entry in entries
            if entry.kind == "income" and entry.paid
        ),
        ZERO,
    )
    income_pending = sum(
        (
            entry.amount
            for entry in entries
            if entry.kind == "income" and not entry.paid
        ),
        ZERO,
    )
    expenses_paid = sum(
        (
            entry.amount
            for entry in entries
            if entry.kind == "expense" and entry.paid
        ),
        ZERO,
    )
    expenses_pending = sum(
        (
            entry.amount
            for entry in entries
            if entry.kind == "expense" and not entry.paid
        ),
        ZERO,
    )

    return {
        "entries_count": len(entries),
        "revenue_recorded": revenue_recorded,
        "income_received": income_received,
        "income_pending": income_pending,
        "expenses_paid": expenses_paid,
        "expenses_pending": expenses_pending,
        "cash_flow": income_received - expenses_paid,
    }