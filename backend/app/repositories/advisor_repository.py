from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Entry


def list_company_entries(
    db: Session,
    company_id: int,
    start_date: date,
    end_date: date,
) -> list[Entry]:
    query = select(Entry).where(
        Entry.company_id == company_id,
        Entry.entry_date >= start_date,
        Entry.entry_date <= end_date,
    )

    return list(db.scalars(query).all())