from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app import models
from app.api.advisor_routes import router as advisor_router
from app.api.auth_routes import router as auth_router
from app.api.budget_routes import router as budget_router
from app.api.dashboard_routes import router as dashboard_router
from app.api.entry_routes import router as entry_router
from app.api.goal_routes import router as goal_router
from app.api.mei_routes import router as mei_router
from app.api.profile_routes import router as profile_router
from app.db.base import Base
from app.db.migrations import add_password_hash_column
from app.db.session import engine

FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend"


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    add_password_hash_column(engine)
    yield


app = FastAPI(
    title="Prumo",
    lifespan=lifespan,
)

app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(entry_router)
app.include_router(dashboard_router)
app.include_router(budget_router)
app.include_router(goal_router)
app.include_router(mei_router)
app.include_router(advisor_router)


@app.get("/health", tags=["Sistema"])
def health():
    return {"status": "ok"}


app.mount(
    "/",
    StaticFiles(
        directory=FRONTEND_DIR,
        html=True,
    ),
    name="frontend",
)