from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, status

from ..auth import get_current_user
from ..database import get_db, serialize_doc, utc_now
from ..models import DuplicateScanRequest
from ..services.activity_service import log_activity
from ..services.embedding_service import detect_semantic_duplicates
from .datasets_router import compute_dataset_stats

router = APIRouter(prefix="/api/duplicates", tags=["Semantic Duplicate Detection"])


@router.post("/scan")
async def scan_duplicates(
    payload: DuplicateScanRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    ds = await db["datasets"].find_one({"_id": payload.dataset_id})
    if not ds:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found.")
    if current_user["role"] != "reviewer" and ds.get("user_id") != current_user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to scan this dataset.")

    samples = await db["samples"].find({"dataset_id": payload.dataset_id}).to_list(length=5000)
    samples.sort(key=lambda s: s.get("sample_index", 0))

    report = detect_semantic_duplicates(samples, threshold=payload.threshold)

    for sid, upd in report["sample_updates"].items():
        await db["samples"].update_one({"_id": sid}, {"$set": upd})

    now_iso = utc_now().isoformat()
    new_stats = await compute_dataset_stats(payload.dataset_id)
    await db["datasets"].update_one(
        {"_id": payload.dataset_id},
        {
            "$set": {
                "stats": new_stats,
                "embedding_engine": report["engine"],
                "similarity_threshold": payload.threshold,
                "updated_at": now_iso,
            }
        },
    )

    await log_activity(
        user_id=current_user["id"],
        user_name=current_user["name"],
        action_type="duplicate_scan",
        description=(
            f"Ran semantic duplicate scan ({report['engine']}, threshold {payload.threshold}) "
            f"on '{ds.get('title')}': found {report['duplicate_count']} duplicate(s)."
        ),
        dataset_id=payload.dataset_id,
    )

    updated_samples = await db["samples"].find({"dataset_id": payload.dataset_id}).to_list(length=5000)
    updated_samples.sort(key=lambda s: s.get("sample_index", 0))

    return {
        "dataset_id": payload.dataset_id,
        "dataset_title": ds.get("title"),
        "engine": report["engine"],
        "fallback_reason": report["fallback_reason"],
        "threshold": payload.threshold,
        "total_samples": report["total_samples"],
        "duplicate_count": report["duplicate_count"],
        "duplicate_pairs": report["duplicate_pairs"],
        "samples": [serialize_doc(s) for s in updated_samples],
    }


@router.delete("/sample/{sample_id}")
async def remove_duplicate_sample(
    sample_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    sample = await db["samples"].find_one({"_id": sample_id})
    if not sample:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sample not found.")

    ds = await db["datasets"].find_one({"_id": sample["dataset_id"]})
    if ds and current_user["role"] != "reviewer" and ds.get("user_id") != current_user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")

    await db["samples"].delete_one({"_id": sample_id})
    if ds:
        new_stats = await compute_dataset_stats(sample["dataset_id"])
        await db["datasets"].update_one(
            {"_id": sample["dataset_id"]},
            {"$set": {"stats": new_stats, "updated_at": utc_now().isoformat()}},
        )

    await log_activity(
        user_id=current_user["id"],
        user_name=current_user["name"],
        action_type="remove_duplicate",
        description=f"Removed duplicate sample #{sample.get('sample_index')} from '{ds.get('title') if ds else sample['dataset_id']}'.",
        dataset_id=sample["dataset_id"],
    )
    return {"message": "Sample removed successfully."}
