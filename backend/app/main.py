from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import models
from app.api.auth_routes import router as auth_router
from app.api.entry_routes import router as entry_router
from app.api.profile_routes import router as profile_router
from app.db.base import Base
from app.db.migrations import add_password_hash_column
from app.db.session import engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    add_password_hash_column(engine)
    yield


app = FastAPI(title="Prumo", lifespan=lifespan)
app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(entry_router)


@app.get("/health", tags=["Sistema"])
def health():
    return {"status": "ok"}