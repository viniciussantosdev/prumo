from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Budget


def list_company_month_budgets(
    db: Session,
    company_id: int,
    month: str,
) -> list[Budget]:
    query = (
        select(Budget)
        .where(
            Budget.company_id == company_id,
            Budget.month == month,
        )
        .order_by(Budget.category)
    )

    return list(db.scalars(query).all())