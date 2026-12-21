from datetime import date

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Path,
    Query,
)
from sqlalchemy.orm import Session

from app.api.dependencies import require_role
from app.db.session import get_db
from app.models import User
from app.schemas.advisor import AdvisorSummaryRead
from app.services.advisor_service import get_advisor_summary

router = APIRouter(
    prefix="/advisor",
    tags=["Área do contador"],
)


@router.get(
    "/companies/{company_id}/summary",
    response_model=AdvisorSummaryRead,
)
def read_advisor_summary(
    company_id: int = Path(gt=0),
    year: int | None = Query(
        default=None,
        ge=1900,
        le=9999,
    ),
    month: int | None = Query(
        default=None,
        ge=1,
        le=12,
    ),
    current_user: User = Depends(require_role("consultor")),
    db: Session = Depends(get_db),
):
    today = date.today()

    selected_year = year if year is not None else today.year
    selected_month = month if month is not None else today.month

    try:
        return get_advisor_summary(
            db=db,
            current_user=current_user,
            company_id=company_id,
            year=selected_year,
            month=selected_month,
        )

    except PermissionError as error:
        raise HTTPException(
            status_code=403,
            detail=str(error),
        ) from error

    except LookupError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error