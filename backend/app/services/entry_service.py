from sqlalchemy.orm import Session

from app.models import Entry, User
from app.repositories.entry_repository import (
    add_entry,
    get_company,
    list_entries_for_advisor,
    list_entries_for_client,
)
from app.schemas import EntryCreate


def create_entry(
    db: Session,
    data: EntryCreate,
    current_user: User,
) -> Entry:
    if current_user.role != "cliente":
        raise PermissionError("Somente clientes podem cadastrar lançamentos.")

    company = get_company(db, data.company_id)
    if company is None:
        raise LookupError("A empresa não foi encontrada.")

    if company.owner_id != current_user.id:
        raise PermissionError("Você só pode lançar dados na sua própria empresa.")

    entry = Entry(**data.model_dump())
    return add_entry(db, entry)


def list_entries(db: Session, current_user: User) -> list[Entry]:
    if current_user.role == "cliente":
        return list_entries_for_client(db, current_user.id)

    if current_user.role == "consultor":
        return list_entries_for_advisor(db, current_user.id)

    raise PermissionError("Perfil sem acesso aos lançamentos.")