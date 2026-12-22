from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Response,
)
from sqlalchemy.orm import Session

from app.api.dependencies import require_role
from app.db.session import get_db
from app.models import User
from app.schemas.budget import BudgetCreate, BudgetRead
from app.schemas.entry import EntryCreate, EntryRead
from app.services.financial_management_service import (
    FinancialConflictError,
    delete_budget,
    delete_entry,
    list_owned_budgets,
    update_budget,
    update_entry,
)


router = APIRouter(
    prefix="/financial-management",
    tags=["Gestão financeira"],
)


def financial_error(
    error: Exception,
) -> HTTPException:
    if isinstance(error, PermissionError):
        return HTTPException(
            status_code=403,
            detail=str(error),
        )

    if isinstance(error, LookupError):
        return HTTPException(
            status_code=404,
            detail=str(error),
        )

    if isinstance(error, FinancialConflictError):
        return HTTPException(
            status_code=409,
            detail=str(error),
        )

    return HTTPException(
        status_code=400,
        detail=str(error),
    )


@router.put(
    "/entries/{entry_id}",
    response_model=EntryRead,
)
def edit_entry(
    entry_id: int,
    data: EntryCreate,
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    try:
        return update_entry(
            db,
            current_user,
            entry_id,
            data,
        )

    except (
        LookupError,
        PermissionError,
        ValueError,
    ) as error:
        db.rollback()

        raise financial_error(error) from error


@router.delete(
    "/entries/{entry_id}",
    status_code=204,
)
def remove_entry(
    entry_id: int,
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    try:
        delete_entry(
            db,
            current_user,
            entry_id,
        )

    except (
        LookupError,
        PermissionError,
    ) as error:
        db.rollback()

        raise financial_error(error) from error

    return Response(status_code=204)


@router.get(
    "/budgets",
    response_model=list[BudgetRead],
)
def get_owned_budgets(
    company_id: int = Query(gt=0),
    month: str | None = Query(
        default=None,
        pattern=r"^\d{4}-(0[1-9]|1[0-2])$",
    ),
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    try:
        return list_owned_budgets(
            db,
            current_user,
            company_id,
            month,
        )

    except (
        LookupError,
        PermissionError,
        ValueError,
    ) as error:
        raise financial_error(error) from error


@router.put(
    "/budgets/{budget_id}",
    response_model=BudgetRead,
)
def edit_budget(
    budget_id: int,
    data: BudgetCreate,
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    try:
        return update_budget(
            db,
            current_user,
            budget_id,
            data,
        )

    except (
        LookupError,
        PermissionError,
        ValueError,
        FinancialConflictError,
    ) as error:
        db.rollback()

        raise financial_error(error) from error


@router.delete(
    "/budgets/{budget_id}",
    status_code=204,
)
def remove_budget(
    budget_id: int,
    current_user: User = Depends(require_role("cliente")),
    db: Session = Depends(get_db),
):
    try:
        delete_budget(
            db,
            current_user,
            budget_id,
        )

    except (
        LookupError,
        PermissionError,
    ) as error:
        db.rollback()

        raise financial_error(error) from error

    return Response(status_code=204)