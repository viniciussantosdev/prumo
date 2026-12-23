from datetime import date
from decimal import Decimal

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
from app.schemas.cash_forecast import CashForecastRead
from app.services.cash_forecast_service import (
    get_cash_forecast,
)


router = APIRouter(
    prefix="/cash-forecast",
    tags=["Previsão de caixa"],
)


@router.get(
    "/companies/{company_id}",
    response_model=CashForecastRead,
)
def read_cash_forecast(
    company_id: int = Path(gt=0),
    start_date: date = Query(),
    end_date: date = Query(),
    opening_balance: Decimal = Query(
        max_digits=14,
        decimal_places=2,
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return get_cash_forecast(
            db=db,
            user=current_user,
            company_id=company_id,
            start_date=start_date,
            end_date=end_date,
            opening_balance=opening_balance,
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