from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import User
from app.schemas import UserRead
from app.schemas.auth import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
)
from app.services.auth_service import (
    login,
    register_account,
)


router = APIRouter(
    prefix="/auth",
    tags=["Autenticação"],
)


@router.post(
    "/register",
    response_model=UserRead,
    status_code=201,
)
def register_user(
    data: RegisterRequest,
    db: Session = Depends(get_db),
):
    try:
        return register_account(
            db,
            data,
        )

    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error),
        ) from error


@router.post(
    "/login",
    response_model=TokenResponse,
)
def login_user(
    data: LoginRequest,
    db: Session = Depends(get_db),
):
    access_token = login(
        db=db,
        email=data.email,
        password=data.password,
        role=data.role,
    )

    if access_token is None:
        raise HTTPException(
            status_code=401,
            detail="E-mail, senha ou perfil inválidos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return TokenResponse(
        access_token=access_token,
    )


@router.get(
    "/me",
    response_model=UserRead,
)
def read_current_user(
    current_user: User = Depends(get_current_user),
):
    return current_user