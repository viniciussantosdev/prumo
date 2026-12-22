from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Path,
    Query,
)
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import User
from app.schemas.dashboard import (
    DashboardDetailsRead,
    DashboardRead,
)
from app.services.dashboard_details_service import (
    get_dashboard_details,
)
from app.services.dashboard_service import get_dashboard


router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"],
)


@router.get("", response_model=DashboardRead)
def read_dashboard(
    year: int | None = Query(default=None, ge=2000, le=2100),
    month: int | None = Query(default=None, ge=1, le=12),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_dashboard(
        db,
        current_user,
        year,
        month,
    )


@router.get(
    "/companies/{company_id}/details",
    response_model=DashboardDetailsRead,
)
def read_dashboard_details(
    company_id: int = Path(gt=0),
    year: int = Query(ge=2000, le=2100),
    month: int = Query(ge=1, le=12),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return get_dashboard_details(
            db,
            current_user,
            company_id,
            year,
            month,
        )

    except LookupError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error