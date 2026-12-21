from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import User
from app.schemas.mei_radar import MeiRadarRead
from app.services.mei_service import (
    FiscalParameterError,
    get_mei_radar,
)

router = APIRouter(
    prefix="/mei-radar",
    tags=["Radar do MEI"],
)


@router.get(
    "/{company_id}",
    response_model=MeiRadarRead,
)
def read_mei_radar(
    company_id: int,
    year: int | None = Query(
        default=None,
        ge=1900,
        le=9999,
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if company_id <= 0:
        raise HTTPException(
            status_code=422,
            detail="O ID da empresa deve ser positivo.",
        )

    selected_year = year if year is not None else date.today().year

    try:
        return get_mei_radar(
            db=db,
            current_user=current_user,
            company_id=company_id,
            year=selected_year,
        )

    except LookupError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error

    except FiscalParameterError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error),
        ) from error

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error