from contextlib import asynccontextmanager
import uuid
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .auth import hash_password
from .config import settings
from .database import db_manager, get_db, utc_now
from .routers import (
    analytics_router,
    auth_router,
    datasets_router,
    duplicates_router,
    prompts_router,
    samples_router,
    settings_router,
)


async def seed_demo_accounts_if_empty():
    db = get_db()
    if db is None:
        return
    user_count = await db["users"].count_documents({})
    if user_count == 0:
        now_iso = utc_now().isoformat()
        await db["users"].insert_many([
            {
                "_id": str(uuid.uuid4()),
                "name": "Demo Dataset Creator",
                "email": "user@inventdataset.ai",
                "password_hash": hash_password("DemoUser123"),
                "role": "user",
                "created_at": now_iso,
            },
            {
                "_id": str(uuid.uuid4()),
                "name": "Demo Human Reviewer",
                "email": "reviewer@inventdataset.ai",
                "password_hash": hash_password("DemoRev123"),
                "role": "reviewer",
                "created_at": now_iso,
            },
        ])


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db_manager.connect()
    await seed_demo_accounts_if_empty()
    yield
    await db_manager.disconnect()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Human-in-the-Loop Synthetic Dataset Engineering Platform with Feedback-Guided Prompt Optimization",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(datasets_router.router)
app.include_router(samples_router.router)
app.include_router(duplicates_router.router)
app.include_router(prompts_router.router)
app.include_router(analytics_router.router)
app.include_router(settings_router.router)


@app.get("/api/health")
async def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database_mode": db_manager.mode,
        "embedding_model": settings.EMBEDDING_MODEL,
        "env_llm_configured": bool(settings.OPENAI_API_KEY or settings.GROQ_API_KEY or settings.LLM_API_KEY),
    }
