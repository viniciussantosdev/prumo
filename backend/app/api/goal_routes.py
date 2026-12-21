from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import User
from app.schemas.goal import GoalCreate, GoalProgressRead, GoalRead
from app.services.goal_service import create_goal, list_goals

router = APIRouter(prefix="/goals", tags=["Metas financeiras"])


@router.post("", response_model=GoalRead, status_code=201)
def add_goal(
    data: GoalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return create_goal(db, data, current_user)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except PermissionError as error:
        raise HTTPException(status_code=403, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("", response_model=list[GoalProgressRead])
def get_goals(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return list_goals(db, current_user)
    except PermissionError as error:
        raise HTTPException(status_code=403, detail=str(error)) from error