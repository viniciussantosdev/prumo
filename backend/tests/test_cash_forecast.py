import unittest
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from app.services.cash_forecast import calculate_cash_forecast


@dataclass
class ExampleEntry:
    kind: str
    amount: Decimal
    entry_date: date
    paid: bool = False


class CashForecastTest(unittest.TestCase):

    def test_projected_balance(self):
        entries = [
            ExampleEntry(
                "income",
                Decimal("2000.00"),
                date(2026, 12, 10),
            ),
            ExampleEntry(
                "expense",
                Decimal("3500.00"),
                date(2026, 12, 15),
            ),
        ]

        result = calculate_cash_forecast(
            entries=entries,
            start_date=date(2026, 12, 1),
            end_date=date(2026, 12, 31),
            opening_balance=Decimal("5000.00"),
        )

        self.assertEqual(
            result["projected_balance"],
            Decimal("3500.00"),
        )

        self.assertEqual(len(result["points"]), 2)

    def test_paid_entries_are_ignored(self):
        entries = [
            ExampleEntry(
                "expense",
                Decimal("500.00"),
                date(2026, 12, 10),
                paid=True,
            ),
        ]

        result = calculate_cash_forecast(
            entries=entries,
            start_date=date(2026, 12, 1),
            end_date=date(2026, 12, 31),
            opening_balance=Decimal("1000.00"),
        )

        self.assertEqual(
            result["projected_balance"],
            Decimal("1000.00"),
        )

    def test_invalid_period(self):
        with self.assertRaises(ValueError):
            calculate_cash_forecast(
                entries=[],
                start_date=date(2026, 12, 31),
                end_date=date(2026, 12, 1),
                opening_balance=Decimal("0.00"),
            )

    def test_entries_outside_period_are_ignored(self):
        entries = [
            ExampleEntry(
                "income",
                Decimal("800.00"),
                date(2027, 1, 5),
            ),
        ]

        result = calculate_cash_forecast(
            entries=entries,
            start_date=date(2026, 12, 1),
            end_date=date(2026, 12, 31),
            opening_balance=Decimal("1000.00"),
        )

        self.assertEqual(
            result["expected_income"],
            Decimal("0.00"),
        )


if __name__ == "__main__":
    unittest.main()