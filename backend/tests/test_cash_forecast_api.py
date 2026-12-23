import os
import unittest
from datetime import date
from decimal import Decimal
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.cash_forecast_routes import router
from app.core.security import create_access_token
from app.db.base import Base
from app.db.session import get_db
from app.models import (
    AdvisorAssignment,
    Company,
    Entry,
    User,
)


class CashForecastAPITest(unittest.TestCase):

    def setUp(self):
        self.secret = patch.dict(
            os.environ,
            {"PRUMO_SECRET_KEY": "chave-exclusiva-para-testes"},
        )
        self.secret.start()
        self.addCleanup(self.secret.stop)

        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        self.addCleanup(self.engine.dispose)

        Base.metadata.create_all(self.engine)

        self.Session = sessionmaker(bind=self.engine)
        self.db = self.Session()
        self.addCleanup(self.db.close)

        self.owner = User(
            name="Cliente Teste",
            email="cliente@teste.test",
            role="cliente",
        )

        self.other = User(
            name="Outro Cliente",
            email="outro@teste.test",
            role="cliente",
        )

        self.advisor = User(
            name="Contador Teste",
            email="contador@teste.test",
            role="consultor",
        )

        self.db.add_all([
            self.owner,
            self.other,
            self.advisor,
        ])
        self.db.flush()

        self.company = Company(
            name="Empresa Teste",
            owner_id=self.owner.id,
            tax_profile="MEI",
        )

        self.db.add(self.company)
        self.db.flush()

        self.assignment = AdvisorAssignment(
            advisor_id=self.advisor.id,
            company_id=self.company.id,
            status="ativo",
        )

        self.db.add(self.assignment)

        self.db.add_all([
            Entry(
                company_id=self.company.id,
                kind="income",
                description="Venda prevista",
                category="Vendas",
                amount=Decimal("2000.00"),
                entry_date=date(2026, 12, 10),
                paid=False,
            ),
            Entry(
                company_id=self.company.id,
                kind="expense",
                description="Aluguel previsto",
                category="Aluguel",
                amount=Decimal("1500.00"),
                entry_date=date(2026, 12, 15),
                paid=False,
            ),
            Entry(
                company_id=self.company.id,
                kind="expense",
                description="Despesa paga",
                category="Serviços",
                amount=Decimal("300.00"),
                entry_date=date(2026, 12, 5),
                paid=True,
            ),
        ])

        self.db.commit()

        def override_get_db():
            db = self.Session()
            try:
                yield db
            finally:
                db.close()

        app = FastAPI()
        app.include_router(router)
        app.dependency_overrides[get_db] = override_get_db

        self.client = TestClient(app)
        self.addCleanup(self.client.close)

        self.url = (
            f"/cash-forecast/companies/{self.company.id}"
        )

        self.params = {
            "start_date": "2026-12-01",
            "end_date": "2026-12-31",
            "opening_balance": "5000.00",
        }

    def auth_headers(self, user):
        token = create_access_token(
            user.id,
            user.role,
        )

        return {"Authorization": f"Bearer {token}"}

    def test_owner_forecast(self):
        response = self.client.get(
            self.url,
            params=self.params,
            headers=self.auth_headers(self.owner),
        )

        self.assertEqual(response.status_code, 200)

        data = response.json()

        self.assertEqual(
            Decimal(data["projected_balance"]),
            Decimal("5500.00"),
        )

        self.assertEqual(
            Decimal(data["expected_expenses"]),
            Decimal("1500.00"),
        )

        self.assertEqual(len(data["points"]), 2)

    def test_without_authentication(self):
        response = self.client.get(
            self.url,
            params=self.params,
        )

        self.assertEqual(response.status_code, 401)

    def test_other_client_cannot_access(self):
        response = self.client.get(
            self.url,
            params=self.params,
            headers=self.auth_headers(self.other),
        )

        self.assertEqual(response.status_code, 404)

    def test_active_advisor_can_access(self):
        response = self.client.get(
            self.url,
            params=self.params,
            headers=self.auth_headers(self.advisor),
        )

        self.assertEqual(response.status_code, 200)

    def test_closed_assignment_cannot_access(self):
        self.assignment.status = "encerrado"
        self.db.commit()

        response = self.client.get(
            self.url,
            params=self.params,
            headers=self.auth_headers(self.advisor),
        )

        self.assertEqual(response.status_code, 404)

    def test_invalid_period(self):
        params = {
            **self.params,
            "start_date": "2027-01-01",
        }

        response = self.client.get(
            self.url,
            params=params,
            headers=self.auth_headers(self.owner),
        )

        self.assertEqual(response.status_code, 422)

    def test_invalid_token(self):
        response = self.client.get(
            self.url,
            params=self.params,
            headers={"Authorization": "Bearer invalido"},
        )

        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()