from datetime import date
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models import User
from app.repositories.advisor_repository import (
    list_company_entries,
)
from app.repositories.mei_repository import (
    get_accessible_company,
)
from app.schemas.cash_forecast import CashForecastRead
from app.services.cash_forecast import (
    calculate_cash_forecast,
)


def get_cash_forecast(
    db: Session,
    user: User,
    company_id: int,
    start_date: date,
    end_date: date,
    opening_balance: Decimal,
) -> CashForecastRead:
    if end_date < start_date:
        raise ValueError(
            "A data final deve ser igual ou posterior "
            "à data inicial."
        )

    company = get_accessible_company(
        db,
        company_id,
        user,
    )

    if company is None:
        raise LookupError(
            "Empresa não encontrada ou sem acesso."
        )

    entries = list_company_entries(
        db,
        company_id,
        start_date,
        end_date,
    )

    forecast = calculate_cash_forecast(
        entries=entries,
        start_date=start_date,
        end_date=end_date,
        opening_balance=opening_balance,
    )

    return CashForecastRead(
        company_id=company.id,
        company_name=company.name,
        start_date=start_date,
        end_date=end_date,
        **forecast,
        explanation=(
            "A previsão considera o saldo inicial informado "
            "e os lançamentos pendentes com data dentro do "
            "período. Valores realizados não são somados "
            "novamente. O saldo projetado é uma estimativa."
        ),
    )