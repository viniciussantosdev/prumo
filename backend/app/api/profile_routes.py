from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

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
def add_user(data: UserCreate, db: Session = Depends(get_db)):
    try:
        return create_user(db, data)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.get("/users", response_model=list[UserRead])
def list_users(db: Session = Depends(get_db)):
    return db.scalars(select(User).order_by(User.id)).all()


@router.post("/companies", response_model=CompanyRead, status_code=201)
def add_company(data: CompanyCreate, db: Session = Depends(get_db)):
    try:
        return create_company(db, data)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.get("/companies", response_model=list[CompanyRead])
def list_companies(db: Session = Depends(get_db)):
    return db.scalars(select(Company).order_by(Company.id)).all()


@router.post(
    "/assignments",
    response_model=AdvisorAssignmentRead,
    status_code=201,
)
def add_assignment(
    data: AdvisorAssignmentCreate,
    db: Session = Depends(get_db),
):
    try:
        return create_assignment(db, data)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


@router.get("/assignments", response_model=list[AdvisorAssignmentRead])
def list_assignments(db: Session = Depends(get_db)):
    return db.scalars(
        select(AdvisorAssignment).order_by(AdvisorAssignment.id)
    ).all()


@router.patch(
    "/assignments/{assignment_id}/status",
    response_model=AdvisorAssignmentRead,
)
def change_assignment_status(
    assignment_id: int,
    data: AdvisorAssignmentStatusUpdate,
    db: Session = Depends(get_db),
):
    try:
        return update_assignment_status(db, assignment_id, data)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error