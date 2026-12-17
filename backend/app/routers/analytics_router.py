from collections import defaultdict
from typing import Any, Dict, List
from fastapi import APIRouter, Depends

from ..auth import get_current_user
from ..database import get_db, serialize_doc
from .datasets_router import compute_dataset_stats

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/overview")
async def get_overview(current_user: Dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    ds_query = {} if current_user["role"] == "reviewer" else {"user_id": current_user["id"]}
    datasets = await db["datasets"].find(ds_query).sort("created_at", -1).to_list(length=500)
    ds_ids = [str(d["_id"]) for d in datasets]

    samples = (
        await db["samples"].find({"dataset_id": {"$in": ds_ids}}).to_list(length=10000)
        if ds_ids
        else []
    )

    total_datasets = len(datasets)
    total_samples = len(samples)
    approved_samples = sum(1 for s in samples if s.get("review_status") == "approved")
    rejected_samples = sum(1 for s in samples if s.get("review_status") == "rejected")
    pending_reviews = sum(1 for s in samples if s.get("review_status") == "pending")
    duplicate_samples = sum(1 for s in samples if s.get("is_duplicate"))

    valid_samples = sum(1 for s in samples if s.get("validation", {}).get("status") == "Valid")
    warning_samples = sum(1 for s in samples if s.get("validation", {}).get("status") == "Warning")
    invalid_samples = sum(1 for s in samples if s.get("validation", {}).get("status") == "Invalid")
    avg_quality_score = round(
        sum(s.get("validation", {}).get("quality_score", 0) for s in samples) / total_samples, 1
    ) if total_samples else 0.0

    # Recent datasets with live stats
    recent_datasets = []
    for ds in datasets[:5]:
        ds_copy = serialize_doc(ds)
        ds_copy["stats"] = await compute_dataset_stats(str(ds["_id"]))
        recent_datasets.append(ds_copy)

    # Recent activities
    act_query = {} if current_user["role"] == "reviewer" else {"user_id": current_user["id"]}
    activities = await db["activities"].find(act_query).sort("created_at", -1).limit(10).to_list(length=10)

    # Generation activity over dates (or per dataset)
    by_date: Dict[str, int] = defaultdict(int)
    by_topic: Dict[str, int] = defaultdict(int)
    for ds in datasets:
        created = str(ds.get("created_at", ""))[:10] or "Unknown"
        ds_count = sum(1 for s in samples if s.get("dataset_id") == str(ds["_id"]))
        by_date[created] += ds_count
        by_topic[ds.get("topic", "General")] += ds_count

    sorted_dates = sorted(by_date.keys())[-10:]
    generation_timeline = {
        "labels": sorted_dates,
        "values": [by_date[d] for d in sorted_dates],
    }

    topic_breakdown = {
        "labels": list(by_topic.keys())[:8],
        "values": [by_topic[t] for t in list(by_topic.keys())[:8]],
    }

    # Dataset quality scores comparison
    quality_by_dataset = []
    for ds in datasets[:8]:
        ds_samples = [s for s in samples if s.get("dataset_id") == str(ds["_id"])]
        avg = round(
            sum(s.get("validation", {}).get("quality_score", 0) for s in ds_samples) / len(ds_samples), 1
        ) if ds_samples else 0.0
        quality_by_dataset.append({
            "title": ds.get("title", "Untitled")[:24],
            "avg_score": avg,
            "duplicates": sum(1 for s in ds_samples if s.get("is_duplicate")),
            "total": len(ds_samples),
        })

    prompt_versions_count = await db["prompt_versions"].count_documents({})

    return {
        "kpis": {
            "total_datasets": total_datasets,
            "total_samples": total_samples,
            "approved_samples": approved_samples,
            "rejected_samples": rejected_samples,
            "pending_reviews": pending_reviews,
            "duplicate_samples": duplicate_samples,
            "valid_samples": valid_samples,
            "warning_samples": warning_samples,
            "invalid_samples": invalid_samples,
            "avg_quality_score": avg_quality_score,
            "prompt_versions_count": prompt_versions_count,
        },
        "charts": {
            "generation_timeline": generation_timeline,
            "review_distribution": {
                "labels": ["Approved", "Rejected", "Pending"],
                "values": [approved_samples, rejected_samples, pending_reviews],
            },
            "validation_distribution": {
                "labels": ["Valid", "Warning", "Invalid"],
                "values": [valid_samples, warning_samples, invalid_samples],
            },
            "topic_breakdown": topic_breakdown,
            "quality_by_dataset": quality_by_dataset,
        },
        "recent_datasets": recent_datasets,
        "recent_activities": [serialize_doc(a) for a in activities],
    }
