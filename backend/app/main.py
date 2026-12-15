from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.profile_routes import router as profile_router
from app.db.base import Base
from app.db.session import engine
from app import models  # importa os modelos para registrá-los no metadata


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Prumo", lifespan=lifespan)
app.include_router(profile_router)


@app.get("/health", tags=["Sistema"])
def health():
    return {"status": "ok"}