from typing import Any, Dict
from fastapi import APIRouter, Depends

from ..auth import get_current_user
from ..config import settings
from ..database import get_db, utc_now
from ..models import UserSettingsUpdate
from ..services.activity_service import log_activity

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("")
async def get_user_settings(current_user: Dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    doc = await db["settings"].find_one({"user_id": current_user["id"]})
    raw_key = (doc.get("llm_api_key") if doc else "") or ""
    env_key_available = bool(settings.OPENAI_API_KEY or settings.GROQ_API_KEY or settings.LLM_API_KEY)

    masked = ""
    if raw_key:
        masked = ("*" * max(0, len(raw_key) - 4)) + raw_key[-4:]

    return {
        "settings": {
            "llm_provider": doc.get("llm_provider", "auto") if doc else "auto",
            "llm_model": doc.get("llm_model", settings.LLM_MODEL) if doc else settings.LLM_MODEL,
            "llm_base_url": doc.get("llm_base_url", settings.LLM_BASE_URL) if doc else settings.LLM_BASE_URL,
            "similarity_threshold": doc.get("similarity_threshold", settings.SIMILARITY_THRESHOLD) if doc else settings.SIMILARITY_THRESHOLD,
            "has_api_key": bool(raw_key),
            "masked_api_key": masked,
            "env_llm_configured": env_key_available,
            "embedding_model": settings.EMBEDDING_MODEL,
        }
    }


@router.put("")
async def update_user_settings(
    payload: UserSettingsUpdate,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    existing = await db["settings"].find_one({"user_id": current_user["id"]}) or {}
    now_iso = utc_now().isoformat()

    new_doc: Dict[str, Any] = {
        "user_id": current_user["id"],
        "llm_provider": payload.llm_provider or "auto",
        "llm_model": (payload.llm_model or "").strip(),
        "llm_base_url": (payload.llm_base_url or "").strip(),
        "similarity_threshold": payload.similarity_threshold or settings.SIMILARITY_THRESHOLD,
        "updated_at": now_iso,
    }

    # Only overwrite API key if caller sent a non-masked value or explicitly cleared it
    if payload.llm_api_key is not None:
        if payload.llm_api_key == "":
            new_doc["llm_api_key"] = ""
        elif not payload.llm_api_key.startswith("*"):
            new_doc["llm_api_key"] = payload.llm_api_key.strip()
        else:
            new_doc["llm_api_key"] = existing.get("llm_api_key", "")
    else:
        new_doc["llm_api_key"] = existing.get("llm_api_key", "")

    await db["settings"].update_one(
        {"user_id": current_user["id"]},
        {"$set": new_doc},
        upsert=True,
    )

    await log_activity(
        user_id=current_user["id"],
        user_name=current_user["name"],
        action_type="update_settings",
        description=f"Updated platform settings (provider: {new_doc['llm_provider']}, threshold: {new_doc['similarity_threshold']}).",
    )

    return await get_user_settings(current_user)
