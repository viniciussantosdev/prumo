from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.connection_routes import router as connections_router
from app.api.dependencies import get_current_user, require_role
from app.db.session import get_db
from app.models import AdvisorAssignment, Company, User
from app.schemas import (
    AdvisorAssignmentRead,
    AdvisorAssignmentStatusUpdate,
    CompanyCreate,
    CompanyRead,
    UserCreate,
    UserRead,
)
from app.services.profile_service import (
    create_company,
    create_user,
    update_assignment_status,
)


router = APIRouter(
    prefix="/profiles",
    tags=["Perfis e empresas"],
)


@router.post("/users", response_model=UserRead, status_code=201)
def add_user(
    data: UserCreate,
    current_user: User = Depends(require_role("consultor")),
    db: Session = Depends(get_db),
):
    if data.role != "cliente":
        raise HTTPException(
            403,
            "Consultores podem cadastrar clientes.",
        )

    try:
        return create_user(db, data)
    except ValueError as error:
        raise HTTPException(409, str(error)) from error


@router.get("/users", response_model=list[UserRead])
def list_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "cliente":
        return [current_user]

    query = (
        select(User)
        .join(Company, Company.owner_id == User.id)
        .join(
            AdvisorAssignment,
            AdvisorAssignment.company_id == Company.id,
        )
        .where(
            AdvisorAssignment.advisor_id == current_user.id,
            AdvisorAssignment.status == "ativo",
        )
        .distinct()
        .order_by(User.id)
    )

    return db.scalars(query).all()


@router.post(
    "/companies",
    response_model=CompanyRead,
    status_code=201,
)
def add_company(
    data: CompanyCreate,
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    if data.owner_id != current_user.id:
        raise HTTPException(
            403,
            "Você só pode cadastrar sua própria empresa.",
        )

    try:
        return create_company(db, data)
    except LookupError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@router.get("/companies", response_model=list[CompanyRead])
def list_companies(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "cliente":
        query = select(Company).where(
            Company.owner_id == current_user.id
        )

    elif current_user.role == "consultor":
        query = (
            select(Company)
            .join(
                AdvisorAssignment,
                AdvisorAssignment.company_id == Company.id,
            )
            .where(
                AdvisorAssignment.advisor_id == current_user.id,
                AdvisorAssignment.status == "ativo",
            )
        )

    else:
        raise HTTPException(403, "Perfil sem acesso.")

    return db.scalars(query.order_by(Company.id)).all()


@router.post("/assignments")
def legacy_create_assignment(
    current_user: User = Depends(get_current_user),
):
    raise HTTPException(
        409,
        "Crie uma solicitação pela área Conexões.",
    )


@router.get(
    "/assignments",
    response_model=list[AdvisorAssignmentRead],
)
def list_assignments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "consultor":
        query = select(AdvisorAssignment).where(
            AdvisorAssignment.advisor_id == current_user.id
        )

    elif current_user.role == "cliente":
        query = (
            select(AdvisorAssignment)
            .join(
                Company,
                AdvisorAssignment.company_id == Company.id,
            )
            .where(Company.owner_id == current_user.id)
        )

    else:
        raise HTTPException(403, "Perfil sem acesso.")

    return db.scalars(
        query.order_by(AdvisorAssignment.id)
    ).all()


@router.patch(
    "/assignments/{assignment_id}/status",
    response_model=AdvisorAssignmentRead,
)
def change_assignment_status(
    assignment_id: int,
    data: AdvisorAssignmentStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    assignment = db.get(AdvisorAssignment, assignment_id)

    if assignment is None:
        raise HTTPException(404, "Vínculo não encontrado.")

    company = db.get(Company, assignment.company_id)

    is_owner = (
        current_user.role == "cliente"
        and company is not None
        and company.owner_id == current_user.id
    )

    is_advisor = (
        current_user.role == "consultor"
        and assignment.advisor_id == current_user.id
    )

    if not (is_owner or is_advisor):
        raise HTTPException(404, "Vínculo não encontrado.")

    if data.status != "encerrado":
        raise HTTPException(
            409,
            "A ativação exige aprovação pela área Conexões.",
        )

    assignment.status = "encerrado"
    db.commit()
    db.refresh(assignment)

    return assignment


router.include_router(connections_router)