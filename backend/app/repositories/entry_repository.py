from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AdvisorAssignment, Company, Entry


def get_company(db: Session, company_id: int) -> Company | None:
    return db.get(Company, company_id)


def add_entry(db: Session, entry: Entry) -> Entry:
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def list_entries_for_client(db: Session, user_id: int) -> list[Entry]:
    query = (
        select(Entry)
        .join(Company, Entry.company_id == Company.id)
        .where(Company.owner_id == user_id)
        .order_by(Entry.entry_date.desc(), Entry.id.desc())
    )
    return list(db.scalars(query).all())


def list_entries_for_advisor(db: Session, user_id: int) -> list[Entry]:
    query = (
        select(Entry)
        .join(Company, Entry.company_id == Company.id)
        .join(
            AdvisorAssignment,
            AdvisorAssignment.company_id == Company.id,
        )
        .where(
            AdvisorAssignment.advisor_id == user_id,
            AdvisorAssignment.status == "ativo",
        )
        .order_by(Entry.entry_date.desc(), Entry.id.desc())
    )
    return list(db.scalars(query).all())