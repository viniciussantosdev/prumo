from calendar import monthrange
from datetime import date

from sqlalchemy.orm import Session

from app.models import User
from app.repositories.advisor_repository import list_company_entries
from app.repositories.mei_repository import get_accessible_company
from app.schemas.advisor import AdvisorSummaryRead
from app.services.finance_calculations import summarize_entries
from app.services.mei_service import (
    FiscalParameterError,
    get_mei_radar,
)


def get_advisor_summary(
    db: Session,
    current_user: User,
    company_id: int,
    year: int,
    month: int,
) -> AdvisorSummaryRead:
    if current_user.role != "consultor":
        raise PermissionError(
            "Somente contadores podem acessar este painel."
        )

    company = get_accessible_company(
        db,
        company_id,
        current_user,
    )

    if company is None:
        raise LookupError(
            "Empresa não encontrada ou sem vínculo ativo."
        )

    start_date = date(year, month, 1)

    end_date = date(
        year,
        month,
        monthrange(year, month)[1],
    )

    entries = list_company_entries(
        db,
        company.id,
        start_date,
        end_date,
    )

    totals = summarize_entries(entries)

    alerts = []

    if totals["cash_flow"] < 0:
        alerts.append(
            "O fluxo de caixa registrado no período está negativo."
        )

    if totals["income_pending"] > 0:
        alerts.append(
            "Existem receitas pendentes de recebimento."
        )

    if totals["expenses_pending"] > 0:
        alerts.append(
            "Existem despesas pendentes de pagamento."
        )

    if not entries:
        alerts.append(
            "Nenhum lançamento encontrado neste período."
        )

    mei_radar = None
    mei_message = None

    if company.tax_profile.strip().upper() == "MEI":
        try:
            mei_radar = get_mei_radar(
                db=db,
                current_user=current_user,
                company_id=company.id,
                year=year,
            )

            if mei_radar.status == "atencao":
                alerts.append(
                    "O faturamento anual alcançou o percentual "
                    "de atenção configurado no radar."
                )

            elif mei_radar.status == "limite_atingido":
                alerts.append(
                    "O faturamento registrado atingiu "
                    "o limite cadastrado no radar."
                )

            elif mei_radar.status == "limite_ultrapassado":
                alerts.append(
                    "O faturamento registrado ultrapassou "
                    "o limite cadastrado no radar."
                )

        except FiscalParameterError as error:
            mei_message = str(error)

    return AdvisorSummaryRead(
        company_id=company.id,
        company_name=company.name,
        tax_profile=company.tax_profile,
        start_date=start_date,
        end_date=end_date,
        alerts=alerts,
        mei_radar=mei_radar,
        mei_message=mei_message,
        explanation=(
            "O resumo financeiro considera os lançamentos "
            "da empresa no mês selecionado. O fluxo de caixa "
            "subtrai despesas pagas das receitas recebidas. "
            "O Radar do MEI considera o ano selecionado até "
            "a data de referência. Os indicadores são "
            "demonstrativos e exigem revisão profissional."
        ),
        **totals,
    )