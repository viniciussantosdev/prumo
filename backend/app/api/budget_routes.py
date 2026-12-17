from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import Budget, User
from app.schemas import (
    BudgetComparisonRead,
    BudgetCreate,
    BudgetRead,
)
from app.services.budget_service import compare_budgets, create_budget

router = APIRouter(prefix="/budgets", tags=["Orçamento"])


@router.post("", response_model=BudgetRead, status_code=201)
def add_budget(
    data: BudgetCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return create_budget(db, data, current_user)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except PermissionError as error:
        raise HTTPException(status_code=403, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.get("", response_model=list[BudgetComparisonRead])
def get_budget_comparison(
    month: str | None = Query(
        default=None,
        pattern=r"^\d{4}-(0[1-9]|1[0-2])$",
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if month is not None:
        try:
            datetime.strptime(month, "%Y-%m")
        except ValueError as error:
            raise HTTPException(
                status_code=422,
                detail="Informe o mês no formato AAAA-MM.",
            ) from error

    try:
        return compare_budgets(db, current_user, month)
    except PermissionError as error:
        raise HTTPException(status_code=403, detail=str(error)) from error