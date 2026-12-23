from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import User
from app.services import connection_service as service


router = APIRouter(
    prefix="/connections",
    tags=["Conexões e chat"],
)


class ConnectionCreate(BaseModel):
    company_id: int = Field(gt=0)
    advisor_id: int = Field(gt=0)


class ConnectionResponse(BaseModel):
    accept: bool


class MessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


def run_service(function, *args):
    try:
        return function(*args)
    except service.ConnectionError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=str(error),
        ) from error


@router.get("/directory")
def search(
    q: str = Query(min_length=2, max_length=160),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return run_service(
        service.search_directory, db, user, q
    )


@router.get("")
def list_connections(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return run_service(
        service.list_connections, db, user
    )


@router.post("", status_code=201)
def create_connection(
    data: ConnectionCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return run_service(
        service.request_connection,
        db,
        user,
        data.company_id,
        data.advisor_id,
    )


@router.post("/threads/{assignment_id}")
def open_thread(
    assignment_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return run_service(
        service.open_existing_thread,
        db,
        user,
        assignment_id,
    )


@router.patch("/{connection_id}/response")
def respond(
    connection_id: int,
    data: ConnectionResponse,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return run_service(
        service.respond_connection,
        db,
        user,
        connection_id,
        data.accept,
    )


@router.get("/{connection_id}/messages")
def messages(
    connection_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return run_service(
        service.read_messages,
        db,
        user,
        connection_id,
    )


@router.post(
    "/{connection_id}/messages",
    status_code=201,
)
def send_message(
    connection_id: int,
    data: MessageCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    run_service(
        service.send_message,
        db,
        user,
        connection_id,
        data.body,
    )

    return {"status": "enviada"}