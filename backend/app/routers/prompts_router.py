import uuid
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, status
from langchain_openai import ChatOpenAI

from ..auth import get_current_user
from ..database import get_db, serialize_doc, utc_now
from ..models import PromptOptimizeRequest
from ..services.activity_service import log_activity
from ..services.llm_service import resolve_llm_config
from ..services.prompt_service import analyze_feedback_for_optimization

router = APIRouter(prefix="/api/prompts", tags=["Prompt Optimization"])


@router.get("")
async def list_prompt_versions(current_user: Dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    versions = await db["prompt_versions"].find({}).sort("created_at", -1).to_list(length=100)
    return {"prompt_versions": [serialize_doc(v) for v in versions]}


@router.post("/optimize", status_code=status.HTTP_201_CREATED)
async def optimize_prompt(
    payload: PromptOptimizeRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()

    topic = payload.topic
    base_prompt = payload.base_prompt

    if payload.dataset_id:
        ds = await db["datasets"].find_one({"_id": payload.dataset_id})
        if not ds:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found.")
        samples = await db["samples"].find({"dataset_id": payload.dataset_id}).to_list(length=5000)
        topic = topic or ds.get("topic")
        base_prompt = base_prompt or ds.get("rendered_prompt")
    else:
        ds_query = {} if current_user["role"] == "reviewer" else {"user_id": current_user["id"]}
        datasets = await db["datasets"].find(ds_query).to_list(length=200)
        ds_ids = [str(d["_id"]) for d in datasets]
        samples = await db["samples"].find({"dataset_id": {"$in": ds_ids}}).to_list(length=5000) if ds_ids else []

    analysis = analyze_feedback_for_optimization(
        samples=samples,
        base_prompt=base_prompt,
        topic=topic,
    )

    # Optionally enhance with live LLM synthesis if API key is configured
    user_settings = await db["settings"].find_one({"user_id": current_user["id"]})
    llm_cfg = resolve_llm_config(user_settings)
    optimization_mode = "rule-guided"

    if llm_cfg["has_live_llm"]:
        try:
            llm_kwargs: Dict[str, Any] = {
                "model": llm_cfg["model"],
                "api_key": llm_cfg["api_key"],
                "temperature": 0.3,
            }
            if llm_cfg["base_url"]:
                llm_kwargs["base_url"] = llm_cfg["base_url"]
            llm = ChatOpenAI(**llm_kwargs)
            comments_text = "\n".join(f"- {c}" for c in analysis["sample_comments"]) or "- No explicit comments; optimize for diversity and depth."
            issues_text = "\n".join(f"- {i}" for i in analysis["issues_detected"])
            prompt_msg = (
                f"Refine this synthetic dataset generation prompt using reviewer feedback.\n"
                f"Topic: {topic or 'General'}\n"
                f"Detected issues:\n{issues_text}\n"
                f"Reviewer comments:\n{comments_text}\n\n"
                f"Base prompt:\n{analysis['original_prompt']}\n\n"
                f"Return ONLY the improved prompt text."
            )
            resp = await llm.ainvoke(prompt_msg)
            refined = resp.content if isinstance(resp.content, str) else str(resp.content)
            if refined.strip():
                analysis["optimized_prompt"] = refined.strip()
                optimization_mode = "llm-guided"
        except Exception:
            optimization_mode = "rule-guided"

    existing_count = await db["prompt_versions"].count_documents({})
    version_num = existing_count + 1

    if payload.apply_to_future:
        await db["prompt_versions"].update_many({}, {"$set": {"is_active": False}})

    pv_id = str(uuid.uuid4())
    now_iso = utc_now().isoformat()
    pv_doc = {
        "_id": pv_id,
        "version": f"v{version_num}.0",
        "topic": topic or "All Domains",
        "dataset_id": payload.dataset_id,
        "created_by": current_user["name"],
        "created_by_id": current_user["id"],
        "optimization_mode": optimization_mode,
        "is_active": payload.apply_to_future,
        "stats": analysis["stats"],
        "issues_detected": analysis["issues_detected"],
        "directives": analysis["directives"],
        "directives_text": analysis["directives_text"],
        "original_prompt": analysis["original_prompt"],
        "optimized_prompt": analysis["optimized_prompt"],
        "sample_comments": analysis["sample_comments"],
        "created_at": now_iso,
    }
    await db["prompt_versions"].insert_one(pv_doc)

    await log_activity(
        user_id=current_user["id"],
        user_name=current_user["name"],
        action_type="optimize_prompt",
        description=f"Generated Prompt Optimization {pv_doc['version']} ({optimization_mode}) from {analysis['stats']['total_analyzed']} samples.",
        dataset_id=payload.dataset_id,
    )

    return {"prompt_version": serialize_doc(pv_doc)}


@router.put("/{prompt_id}/activate")
async def activate_prompt_version(
    prompt_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    pv = await db["prompt_versions"].find_one({"_id": prompt_id})
    if not pv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prompt version not found.")

    await db["prompt_versions"].update_many({}, {"$set": {"is_active": False}})
    await db["prompt_versions"].update_one({"_id": prompt_id}, {"$set": {"is_active": True}})
    updated = await db["prompt_versions"].find_one({"_id": prompt_id})
    return {"prompt_version": serialize_doc(updated)}
