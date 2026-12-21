import unittest
from datetime import date
from decimal import Decimal

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.db.base import Base
from app.models import AdvisorAssignment, Company, Entry, User
from app.services.advisor_service import get_advisor_summary


class AdvisorSummaryTest(unittest.TestCase):

    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)

        self.client = User(
            id=1,
            name="Cliente Teste",
            email="cliente@teste.example",
            role="cliente",
        )

        self.advisor = User(
            id=2,
            name="Contador Teste",
            email="contador@teste.example",
            role="consultor",
        )

        self.db.add_all([self.client, self.advisor])
        self.db.flush()

        self.company = Company(
            id=1,
            name="Empresa autorizada",
            tax_profile="ME",
            owner_id=self.client.id,
        )

        self.other_company = Company(
            id=2,
            name="Empresa sem vínculo",
            tax_profile="ME",
            owner_id=self.client.id,
        )

        self.db.add_all([self.company, self.other_company])
        self.db.flush()

        self.assignment = AdvisorAssignment(
            advisor_id=self.advisor.id,
            company_id=self.company.id,
            status="ativo",
        )

        self.db.add(self.assignment)

        records = [
            (1, "income", "1000.00", date(2026, 12, 5), True),
            (1, "income", "300.00", date(2026, 12, 6), False),
            (1, "expense", "1200.00", date(2026, 12, 7), True),
            (1, "expense", "50.00", date(2026, 12, 8), False),
            (1, "income", "9999.00", date(2026, 11, 5), True),
            (2, "income", "8888.00", date(2026, 12, 5), True),
        ]

        for company_id, kind, amount, entry_date, paid in records:
            self.db.add(
                Entry(
                    company_id=company_id,
                    kind=kind,
                    description="Lançamento de teste",
                    category="Teste",
                    amount=Decimal(amount),
                    entry_date=entry_date,
                    paid=paid,
                )
            )

        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def get_summary(self, company_id, user):
        return get_advisor_summary(
            db=self.db,
            current_user=user,
            company_id=company_id,
            year=2026,
            month=12,
        )

    def test_authorized_company_summary(self):
        result = self.get_summary(1, self.advisor)

        self.assertEqual(
            result.revenue_recorded,
            Decimal("1300.00"),
        )

        self.assertEqual(
            result.income_received,
            Decimal("1000.00"),
        )

        self.assertEqual(
            result.expenses_paid,
            Decimal("1200.00"),
        )

        self.assertEqual(
            result.cash_flow,
            Decimal("-200.00"),
        )

        self.assertEqual(result.entries_count, 4)
        self.assertEqual(len(result.alerts), 3)
        self.assertIsNone(result.mei_radar)

    def test_company_without_link_is_denied(self):
        with self.assertRaises(LookupError):
            self.get_summary(2, self.advisor)

    def test_inactive_link_is_denied(self):
        self.assignment.status = "encerrado"
        self.db.commit()

        with self.assertRaises(LookupError):
            self.get_summary(1, self.advisor)

    def test_client_cannot_access_advisor_summary(self):
        with self.assertRaises(PermissionError):
            self.get_summary(1, self.client)


if __name__ == "__main__":
    unittest.main()