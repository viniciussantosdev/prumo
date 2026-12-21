import json
from datetime import date
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select

from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import FiscalParameter


FIXTURE_PATH = (
    Path(__file__).resolve().parents[1]
    / "fixtures"
    / "fiscal_parameters.demo.json"
)


def seed_fiscal_demo():
    Base.metadata.create_all(bind=engine)

    with FIXTURE_PATH.open(
        encoding="utf-8"
    ) as file:
        records = json.load(file)

    with SessionLocal() as db:
        for record in records:
            if record["review_status"] != "demonstrativo":
                raise ValueError(
                    "O arquivo aceita apenas dados demonstrativos."
                )

            valid_from = date.fromisoformat(
                record["valid_from"]
            )

            existing = db.scalar(
                select(FiscalParameter).where(
                    FiscalParameter.tax_profile
                    == record["tax_profile"],
                    FiscalParameter.valid_from
                    == valid_from,
                )
            )

            if existing is not None:
                print("Parâmetro já cadastrado.")
                continue

            parameter = FiscalParameter(
                tax_profile=record["tax_profile"],
                valid_from=valid_from,
                valid_until=date.fromisoformat(
                    record["valid_until"]
                ),
                annual_limit=Decimal(
                    record["annual_limit"]
                ),
                alert_percent=Decimal(
                    record["alert_percent"]
                ),
                source=record["source"],
                review_status=record["review_status"],
            )

            db.add(parameter)

        db.commit()

    print("Carga demonstrativa concluída.")


if __name__ == "__main__":
    seed_fiscal_demo()