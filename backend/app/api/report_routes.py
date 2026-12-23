from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Path,
    Query,
    Response,
)
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import User
from app.services.monthly_report_service import (
    generate_monthly_report,
)


router = APIRouter(
    prefix="/reports",
    tags=["Relatórios"],
)


@router.get("/companies/{company_id}/monthly.csv")
def download_monthly_report(
    company_id: int = Path(gt=0),
    year: int = Query(ge=2000, le=2100),
    month: int = Query(ge=1, le=12),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        content = generate_monthly_report(
            db=db,
            user=current_user,
            company_id=company_id,
            year=year,
            month=month,
        )

    except LookupError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    filename = (
        f"prumo-relatorio-{company_id}-"
        f"{year}-{month:02d}.csv"
    )

    return Response(
        content=content,
        media_type="text/csv",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{filename}"'
            ),
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )