from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Path,
    Response,
)
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import User
from app.schemas.goal import (
    GoalCreate,
    GoalProgressRead,
    GoalRead,
)
from app.services.goal_management import (
    delete_goal,
    update_goal,
)
from app.services.goal_service import (
    create_goal,
    list_goals,
)


router = APIRouter(
    prefix="/goals",
    tags=["Metas financeiras"],
)


@router.post(
    "",
    response_model=GoalRead,
    status_code=201,
)
def add_goal(
    data: GoalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return create_goal(db, data, current_user)

    except LookupError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error

    except PermissionError as error:
        raise HTTPException(
            status_code=403,
            detail=str(error),
        ) from error

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error


@router.get(
    "",
    response_model=list[GoalProgressRead],
)
def get_goals(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return list_goals(db, current_user)

    except PermissionError as error:
        raise HTTPException(
            status_code=403,
            detail=str(error),
        ) from error


@router.put(
    "/{goal_id}",
    response_model=GoalRead,
)
def edit_goal(
    data: GoalCreate,
    goal_id: int = Path(gt=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return update_goal(
            db,
            current_user,
            goal_id,
            data,
        )

    except LookupError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error

    except PermissionError as error:
        raise HTTPException(
            status_code=403,
            detail=str(error),
        ) from error

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error


@router.delete(
    "/{goal_id}",
    status_code=204,
)
def remove_goal(
    goal_id: int = Path(gt=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        delete_goal(db, current_user, goal_id)

    except LookupError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error

    except PermissionError as error:
        raise HTTPException(
            status_code=403,
            detail=str(error),
        ) from error

    return Response(status_code=204)