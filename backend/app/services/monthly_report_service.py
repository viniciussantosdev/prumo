import csv
from calendar import monthrange
from datetime import date
from decimal import Decimal
from io import StringIO

from sqlalchemy.orm import Session

from app.models import User
from app.repositories.advisor_repository import (
    list_company_entries,
)
from app.repositories.mei_repository import (
    get_accessible_company,
)


def safe_csv_text(value: str) -> str:
    text = str(value or "")

    if text.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + text

    if text.startswith(("\t", "\r", "\n")):
        return "'" + text

    return text


def format_csv_amount(value: Decimal) -> str:
    return f"{value:.2f}".replace(".", ",")


def generate_monthly_report(
    db: Session,
    user: User,
    company_id: int,
    year: int,
    month: int,
) -> bytes:
    if not 2000 <= year <= 2100:
        raise ValueError("Ano inválido.")

    if not 1 <= month <= 12:
        raise ValueError("Mês inválido.")

    company = get_accessible_company(
        db,
        company_id,
        user,
    )

    if company is None:
        raise LookupError(
            "Empresa não encontrada ou sem acesso."
        )

    start_date = date(year, month, 1)

    end_date = date(
        year,
        month,
        monthrange(year, month)[1],
    )

    entries = list_company_entries(
        db,
        company_id,
        start_date,
        end_date,
    )

    entries.sort(
        key=lambda entry: (entry.entry_date, entry.id)
    )

    output = StringIO(newline="")

    writer = csv.writer(
        output,
        delimiter=";",
        lineterminator="\r\n",
    )

    writer.writerow([
        "Data",
        "Tipo",
        "Descrição",
        "Categoria",
        "Valor (R$)",
        "Situação",
    ])

    for entry in entries:
        kind = (
            "Receita"
            if entry.kind == "income"
            else "Despesa"
        )

        if entry.paid:
            status = (
                "Recebido"
                if entry.kind == "income"
                else "Pago"
            )
        else:
            status = "Pendente"

        writer.writerow([
            entry.entry_date.strftime("%d/%m/%Y"),
            kind,
            safe_csv_text(entry.description),
            safe_csv_text(entry.category),
            format_csv_amount(entry.amount),
            status,
        ])

    return output.getvalue().encode("utf-8-sig")