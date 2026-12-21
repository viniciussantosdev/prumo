from datetime import date

from sqlalchemy.orm import Session

from app.models import User
from app.repositories.mei_repository import (
    get_accessible_company,
    get_fiscal_parameters,
    list_company_revenue,
)
from app.schemas.mei_radar import MeiRadarRead
from app.services.mei_calculations import calculate_mei_radar


class FiscalParameterError(Exception):
    pass


def get_mei_radar(
    db: Session,
    current_user: User,
    company_id: int,
    year: int,
) -> MeiRadarRead:
    company = get_accessible_company(
        db,
        company_id,
        current_user,
    )

    if company is None:
        raise LookupError(
            "Empresa não encontrada ou sem acesso."
        )

    if company.tax_profile.strip().upper() != "MEI":
        raise ValueError(
            "A empresa precisa ter o perfil tributário MEI."
        )

    parameters = get_fiscal_parameters(db, year)

    if not parameters:
        raise FiscalParameterError(
            "Não há parâmetro fiscal disponível para este ano."
        )

    if len(parameters) > 1:
        raise FiscalParameterError(
            "Existem parâmetros fiscais sobrepostos para este ano."
        )

    parameter = parameters[0]
    today = date.today()

    entries = list_company_revenue(
        db=db,
        company_id=company.id,
        start_date=date(year, 1, 1),
        end_date=min(today, date(year, 12, 31)),
    )

    result = calculate_mei_radar(
        entries=entries,
        year=year,
        annual_limit=parameter.annual_limit,
        alert_percent=parameter.alert_percent,
        reference_date=today,
    )

    return MeiRadarRead(
        company_id=company.id,
        company_name=company.name,
        reference_date=today,
        valid_from=parameter.valid_from,
        valid_until=parameter.valid_until,
        source=parameter.source,
        review_status=parameter.review_status,
        explanation=(
            "O radar soma as receitas registradas no ano até a "
            "data de referência, incluindo recebimentos pendentes. "
            "A projeção usa a média diária registrada. "
            "Os indicadores são estimativas demonstrativas "
            "e exigem revisão de um contador."
        ),
        **result,
    )