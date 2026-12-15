from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import AdvisorAssignment, Company, User
from app.schemas import (
    AdvisorAssignmentCreate,
    AdvisorAssignmentStatusUpdate,
    CompanyCreate,
    UserCreate,
)


def create_user(db: Session, data: UserCreate) -> User:
    existing = db.scalar(select(User).where(User.email == data.email))
    if existing:
        raise ValueError("Já existe um usuário com este e-mail.")

    user = User(
        name=data.name,
        email=data.email,
        role=data.role,
        password_hash=hash_password(data.password.get_secret_value()),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def create_company(db: Session, data: CompanyCreate) -> Company:
    owner = db.get(User, data.owner_id)
    if owner is None:
        raise LookupError("O usuário responsável não foi encontrado.")
    if owner.role != "cliente":
        raise ValueError("O responsável pela empresa precisa ter perfil de cliente.")

    company = Company(**data.model_dump())
    db.add(company)
    db.commit()
    db.refresh(company)
    return company


def create_assignment(
    db: Session,
    data: AdvisorAssignmentCreate,
) -> AdvisorAssignment:
    advisor = db.get(User, data.advisor_id)
    if advisor is None:
        raise LookupError("O consultor não foi encontrado.")
    if advisor.role != "consultor":
        raise ValueError("O usuário indicado não tem perfil de consultor.")
    if db.get(Company, data.company_id) is None:
        raise LookupError("A empresa não foi encontrada.")

    existing = db.scalar(
        select(AdvisorAssignment).where(
            AdvisorAssignment.advisor_id == data.advisor_id,
            AdvisorAssignment.company_id == data.company_id,
        )
    )
    if existing:
        raise ValueError(
            "Já existe um vínculo entre este consultor e esta empresa."
        )

    assignment = AdvisorAssignment(**data.model_dump())
    db.add(assignment)
    db.commit()
    db.refresh(assignment)
    return assignment


def update_assignment_status(
    db: Session,
    assignment_id: int,
    data: AdvisorAssignmentStatusUpdate,
) -> AdvisorAssignment:
    assignment = db.get(AdvisorAssignment, assignment_id)
    if assignment is None:
        raise LookupError("O vínculo não foi encontrado.")

    assignment.status = data.status
    db.commit()
    db.refresh(assignment)
    return assignment