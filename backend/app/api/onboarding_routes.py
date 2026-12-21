from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, require_role
from app.db.session import get_db
from app.models import User
from app.models.onboarding import CompanyPhoto
from app.repositories.mei_repository import get_accessible_company
from app.schemas.onboarding import (
    AdvisorProfileRead,
    AdvisorProfileWrite,
    CompanyProfileRead,
    CompanyProfileWrite,
    OnboardingStatus,
    PhotoUpdate,
)
from app.services.onboarding_service import (
    PasswordRequiredError,
    ProfileConflictError,
    list_owned_companies,
    needs_profile_setup,
    photo_to_data_url,
    read_advisor_profile,
    save_advisor_profile,
    save_company_profile,
    update_advisor_photo,
    update_company_photo,
)


router = APIRouter(
    prefix="/onboarding",
    tags=["Cadastro e perfil"],
)


@router.get("/status", response_model=OnboardingStatus)
def get_setup_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return OnboardingStatus(
        needs_setup=needs_profile_setup(db, current_user),
        role=current_user.role,
    )


@router.get(
    "/companies",
    response_model=list[CompanyProfileRead],
)
def get_my_companies(
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    return list_owned_companies(db, current_user)


@router.get("/companies/{company_id}/workspace-photo")
def get_workspace_company_photo(
    company_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    company = get_accessible_company(
        db,
        company_id,
        current_user,
    )

    if company is None:
        raise HTTPException(
            status_code=404,
            detail="Empresa não encontrada ou sem acesso.",
        )

    photo = db.get(CompanyPhoto, company.id)

    return {
        "company_id": company.id,
        "name": company.name,
        "photo_data_url": photo_to_data_url(
            photo.photo if photo else None
        ),
    }


@router.post(
    "/companies",
    response_model=CompanyProfileRead,
    status_code=201,
)
def create_company_profile(
    data: CompanyProfileWrite,
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    try:
        return save_company_profile(db, current_user, data)

    except ProfileConflictError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error),
        ) from error

    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error


@router.put(
    "/companies/{company_id}",
    response_model=CompanyProfileRead,
)
def update_company_profile(
    company_id: int,
    data: CompanyProfileWrite,
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    try:
        return save_company_profile(
            db, current_user, data, company_id
        )

    except LookupError as error:
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error

    except ProfileConflictError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error),
        ) from error

    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error


@router.put(
    "/companies/{company_id}/photo",
    response_model=CompanyProfileRead,
)
def change_company_photo(
    company_id: int,
    data: PhotoUpdate,
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    try:
        return update_company_photo(
            db, current_user, company_id, data
        )

    except LookupError as error:
        db.rollback()
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error

    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error


@router.get(
    "/advisor-profile",
    response_model=AdvisorProfileRead,
)
def get_my_advisor_profile(
    current_user: User = Depends(require_role("consultor")),
    db: Session = Depends(get_db),
):
    return read_advisor_profile(db, current_user)


@router.put(
    "/advisor-profile",
    response_model=AdvisorProfileRead,
)
def update_advisor_profile(
    data: AdvisorProfileWrite,
    current_user: User = Depends(require_role("consultor")),
    db: Session = Depends(get_db),
):
    try:
        return save_advisor_profile(db, current_user, data)

    except PasswordRequiredError as error:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error

    except ProfileConflictError as error:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=str(error),
        ) from error

    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error


@router.put(
    "/advisor-photo",
    response_model=AdvisorProfileRead,
)
def change_advisor_photo(
    data: PhotoUpdate,
    current_user: User = Depends(require_role("consultor")),
    db: Session = Depends(get_db),
):
    try:
        return update_advisor_photo(db, current_user, data)

    except ValueError as error:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=str(error),
        ) from error