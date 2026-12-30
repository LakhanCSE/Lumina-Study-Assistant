from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import init_db
from app.routers import decks, flashcards, generate, materials, review
from app.schemas import HealthStatus

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Local-first AI Study Assistant powered by FastAPI, SQLite, SM-2, and Google Gemini.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(decks.router)
app.include_router(materials.router)
app.include_router(generate.router)
app.include_router(flashcards.router)
app.include_router(review.router)


@app.get("/api/health", response_model=HealthStatus, tags=["system"])
def health_check():
    current = get_settings()
    return HealthStatus(
        status="ok",
        app_name=current.app_name,
        gemini_configured=current.has_gemini_key,
        gemini_model=current.gemini_model,
        max_upload_size_mb=current.max_upload_size_mb,
        database_ready=True,
    )
