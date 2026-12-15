from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, require_role
from app.db.session import get_db
from app.models import AdvisorAssignment, Company, User
from app.schemas import (
    AdvisorAssignmentCreate,
    AdvisorAssignmentRead,
    AdvisorAssignmentStatusUpdate,
    CompanyCreate,
    CompanyRead,
    UserCreate,
    UserRead,
)
from app.services.profile_service import (
    create_assignment,
    create_company,
    create_user,
    update_assignment_status,
)

router = APIRouter(prefix="/profiles", tags=["Perfis e empresas"])


@router.post("/users", response_model=UserRead, status_code=201)
def add_user(
    data: UserCreate,
    current_user: User = Depends(require_role("consultor")),
    db: Session = Depends(get_db),
):
    if data.role != "cliente":
        raise HTTPException(
            status_code=403,
            detail="Consultores podem cadastrar clientes, não outros consultores.",
        )

    try:
        return create_user(db, data)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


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


@router.post("/companies", response_model=CompanyRead, status_code=201)
def add_company(
    data: CompanyCreate,
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    if data.owner_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="Você só pode cadastrar uma empresa para o seu próprio perfil.",
        )

    try:
        return create_company(db, data)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.get("/companies", response_model=list[CompanyRead])
def list_companies(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "cliente":
        query = select(Company).where(Company.owner_id == current_user.id)
    else:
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

    return db.scalars(query.order_by(Company.id)).all()


@router.post(
    "/assignments",
    response_model=AdvisorAssignmentRead,
    status_code=201,
)
def add_assignment(
    data: AdvisorAssignmentCreate,
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    company = db.get(Company, data.company_id)
    if company is None:
        raise HTTPException(status_code=404, detail="A empresa não foi encontrada.")
    if company.owner_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="Você só pode vincular consultores à sua própria empresa.",
        )

    try:
        return create_assignment(db, data)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.get("/assignments", response_model=list[AdvisorAssignmentRead])
def list_assignments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "consultor":
        query = select(AdvisorAssignment).where(
            AdvisorAssignment.advisor_id == current_user.id
        )
    else:
        query = (
            select(AdvisorAssignment)
            .join(
                Company,
                AdvisorAssignment.company_id == Company.id,
            )
            .where(Company.owner_id == current_user.id)
        )

    return db.scalars(query.order_by(AdvisorAssignment.id)).all()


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
        raise HTTPException(status_code=404, detail="O vínculo não foi encontrado.")

    company = db.get(Company, assignment.company_id)
    can_manage_as_client = (
        current_user.role == "cliente"
        and company is not None
        and company.owner_id == current_user.id
    )
    can_manage_as_advisor = (
        current_user.role == "consultor"
        and assignment.advisor_id == current_user.id
    )

    if not (can_manage_as_client or can_manage_as_advisor):
        raise HTTPException(
            status_code=403,
            detail="Você não tem permissão para alterar este vínculo.",
        )

    try:
        return update_assignment_status(db, assignment_id, data)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error