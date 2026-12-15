from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import User
from app.schemas import EntryCreate, EntryRead
from app.services.entry_service import create_entry, list_entries

router = APIRouter(prefix="/entries", tags=["Lançamentos"])


@router.post("", response_model=EntryRead, status_code=201)
def add_entry(
    data: EntryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return create_entry(db, data, current_user)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except PermissionError as error:
        raise HTTPException(status_code=403, detail=str(error)) from error


@router.get("", response_model=list[EntryRead])
def get_entries(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return list_entries(db, current_user)
    except PermissionError as error:
        raise HTTPException(status_code=403, detail=str(error)) from error