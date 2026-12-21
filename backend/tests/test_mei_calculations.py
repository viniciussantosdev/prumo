import unittest
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from app.services.mei_calculations import calculate_mei_radar


@dataclass
class ExampleEntry:
    kind: str
    amount: Decimal
    entry_date: date


class MeiCalculationsTest(unittest.TestCase):

    def test_revenue_and_alert(self):
        entries = [
            ExampleEntry(
                "income",
                Decimal("85000.00"),
                date(2026, 6, 10),
            ),
            ExampleEntry(
                "expense",
                Decimal("5000.00"),
                date(2026, 6, 15),
            ),
            ExampleEntry(
                "income",
                Decimal("10000.00"),
                date(2025, 12, 20),
            ),
            ExampleEntry(
                "income",
                Decimal("2000.00"),
                date(2026, 12, 25),
            ),
        ]

        result = calculate_mei_radar(
            entries=entries,
            year=2026,
            annual_limit=Decimal("100000.00"),
            alert_percent=Decimal("80.00"),
            reference_date=date(2026, 6, 30),
        )

        self.assertEqual(
            result["recorded_revenue"],
            Decimal("85000.00"),
        )

        self.assertEqual(
            result["used_percent"],
            Decimal("85.00"),
        )

        self.assertEqual(
            result["remaining_amount"],
            Decimal("15000.00"),
        )

        self.assertEqual(result["status"], "atencao")
        self.assertEqual(result["entries_count"], 1)

    def test_limit_exceeded(self):
        entries = [
            ExampleEntry(
                "income",
                Decimal("110000.00"),
                date(2026, 8, 1),
            ),
        ]

        result = calculate_mei_radar(
            entries=entries,
            year=2026,
            annual_limit=Decimal("100000.00"),
            alert_percent=Decimal("80.00"),
            reference_date=date(2026, 12, 31),
        )

        self.assertEqual(
            result["status"],
            "limite_ultrapassado",
        )

        self.assertEqual(
            result["excess_amount"],
            Decimal("10000.00"),
        )

        self.assertEqual(
            result["remaining_amount"],
            Decimal("0.00"),
        )

    def test_projection_for_finished_year(self):
        entries = [
            ExampleEntry(
                "income",
                Decimal("50000.00"),
                date(2024, 5, 10),
            ),
        ]

        result = calculate_mei_radar(
            entries=entries,
            year=2024,
            annual_limit=Decimal("100000.00"),
            alert_percent=Decimal("80.00"),
            reference_date=date(2025, 1, 1),
        )

        self.assertEqual(
            result["estimated_revenue"],
            Decimal("50000.00"),
        )

        self.assertEqual(result["status"], "normal")

    def test_future_year_has_no_projection(self):
        result = calculate_mei_radar(
            entries=[],
            year=2027,
            annual_limit=Decimal("100000.00"),
            alert_percent=Decimal("80.00"),
            reference_date=date(2026, 12, 31),
        )

        self.assertIsNone(result["estimated_revenue"])

    def test_invalid_limit(self):
        with self.assertRaises(ValueError):
            calculate_mei_radar(
                entries=[],
                year=2026,
                annual_limit=Decimal("0"),
                alert_percent=Decimal("80.00"),
                reference_date=date(2026, 6, 1),
            )


if __name__ == "__main__":
    unittest.main()