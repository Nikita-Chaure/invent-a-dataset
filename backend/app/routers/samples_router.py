from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from ..auth import get_current_user, require_reviewer
from ..database import get_db, serialize_doc, utc_now
from ..models import SampleReviewRequest
from ..services.activity_service import log_activity
from ..services.validation_service import flatten_sample_text, validate_sample
from .datasets_router import compute_dataset_stats

router = APIRouter(prefix="/api/samples", tags=["Review Samples"])


@router.get("")
async def list_samples(
    dataset_id: Optional[str] = Query(default=None),
    review_status: Optional[str] = Query(default=None),
    validation_status: Optional[str] = Query(default=None),
    is_duplicate: Optional[bool] = Query(default=None),
    search: Optional[str] = Query(default=None),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()

    # Determine accessible datasets
    ds_query = {} if current_user["role"] == "reviewer" else {"user_id": current_user["id"]}
    accessible_datasets = await db["datasets"].find(ds_query).to_list(length=500)
    ds_map = {str(d["_id"]): d for d in accessible_datasets}

    if dataset_id:
        if dataset_id not in ds_map:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found or unauthorized.")
        sample_query: Dict[str, Any] = {"dataset_id": dataset_id}
    else:
        if not ds_map:
            return {"samples": []}
        sample_query = {"dataset_id": {"$in": list(ds_map.keys())}}

    if review_status and review_status != "all":
        sample_query["review_status"] = review_status
    if is_duplicate is not None:
        sample_query["is_duplicate"] = is_duplicate

    samples = await db["samples"].find(sample_query).to_list(length=5000)

    filtered = []
    search_lower = (search or "").strip().lower()
    for s in samples:
        if validation_status and validation_status != "all":
            if s.get("validation", {}).get("status") != validation_status:
                continue
        if search_lower:
            blob = flatten_sample_text(s.get("content", {})).lower()
            if search_lower not in blob:
                continue
        item = serialize_doc(s)
        ds = ds_map.get(s.get("dataset_id", ""))
        item["dataset_title"] = ds.get("title") if ds else "Unknown Dataset"
        item["dataset_topic"] = ds.get("topic") if ds else ""
        item["output_format"] = ds.get("output_format") if ds else "Question and Answer"
        filtered.append(item)

    filtered.sort(key=lambda x: (x.get("dataset_title", ""), x.get("sample_index", 0)))
    return {"samples": filtered}


@router.put("/{sample_id}/review")
async def review_sample(
    sample_id: str,
    payload: SampleReviewRequest,
    reviewer: Dict[str, Any] = Depends(require_reviewer),
):
    db = get_db()
    sample = await db["samples"].find_one({"_id": sample_id})
    if not sample:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sample not found.")

    ds = await db["datasets"].find_one({"_id": sample["dataset_id"]})
    now_iso = utc_now().isoformat()

    update_fields: Dict[str, Any] = {
        "review_status": payload.review_status,
        "reviewer_comment": (payload.reviewer_comment or "").strip(),
        "reviewed_by": reviewer["name"],
        "reviewed_by_id": reviewer["id"],
        "reviewed_at": now_iso,
    }

    if payload.edited_content is not None:
        update_fields["content"] = payload.edited_content
        update_fields["was_edited"] = True
        if ds:
            sibling_samples = await db["samples"].find({"dataset_id": sample["dataset_id"]}).to_list(length=5000)
            prior_texts = [
                flatten_sample_text(s.get("content", {}))
                for s in sibling_samples
                if str(s["_id"]) != sample_id
            ]
            update_fields["validation"] = validate_sample(
                sample_content=payload.edited_content,
                topic=ds.get("topic", ""),
                title=ds.get("title", ""),
                description=ds.get("description", ""),
                output_format=ds.get("output_format", "Question and Answer"),
                prior_sample_texts=prior_texts,
            )

    await db["samples"].update_one({"_id": sample_id}, {"$set": update_fields})

    if ds:
        new_stats = await compute_dataset_stats(sample["dataset_id"])
        await db["datasets"].update_one(
            {"_id": sample["dataset_id"]},
            {"$set": {"stats": new_stats, "updated_at": now_iso}},
        )

    await log_activity(
        user_id=reviewer["id"],
        user_name=reviewer["name"],
        action_type="review_sample",
        description=(
            f"Marked sample #{sample.get('sample_index')} in '{ds.get('title') if ds else sample['dataset_id']}' "
            f"as {payload.review_status}" + (" (edited)" if payload.edited_content is not None else "") + "."
        ),
        dataset_id=sample["dataset_id"],
        metadata={"sample_id": sample_id, "review_status": payload.review_status},
    )

    updated = await db["samples"].find_one({"_id": sample_id})
    return {"sample": serialize_doc(updated)}
