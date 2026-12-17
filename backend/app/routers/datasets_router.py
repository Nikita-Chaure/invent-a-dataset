import csv
import io
import json
import uuid
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from ..auth import get_current_user
from ..config import settings
from ..database import get_db, serialize_doc, utc_now
from ..models import DatasetGenerateRequest
from ..services.activity_service import log_activity
from ..services.embedding_service import detect_semantic_duplicates
from ..services.llm_service import generate_synthetic_samples
from ..services.validation_service import flatten_sample_text, validate_sample

router = APIRouter(prefix="/api/datasets", tags=["Datasets"])


async def compute_dataset_stats(dataset_id: str) -> Dict[str, Any]:
    db = get_db()
    samples = await db["samples"].find({"dataset_id": dataset_id}).to_list(length=5000)
    total = len(samples)
    approved = sum(1 for s in samples if s.get("review_status") == "approved")
    rejected = sum(1 for s in samples if s.get("review_status") == "rejected")
    pending = sum(1 for s in samples if s.get("review_status") == "pending")
    duplicates = sum(1 for s in samples if s.get("is_duplicate"))
    valid = sum(1 for s in samples if s.get("validation", {}).get("status") == "Valid")
    warning = sum(1 for s in samples if s.get("validation", {}).get("status") == "Warning")
    invalid = sum(1 for s in samples if s.get("validation", {}).get("status") == "Invalid")
    avg_score = round(
        sum(s.get("validation", {}).get("quality_score", 0) for s in samples) / total, 1
    ) if total else 0.0
    return {
        "total_samples": total,
        "approved_samples": approved,
        "rejected_samples": rejected,
        "pending_samples": pending,
        "duplicate_samples": duplicates,
        "valid_samples": valid,
        "warning_samples": warning,
        "invalid_samples": invalid,
        "avg_quality_score": avg_score,
    }


@router.post("/generate", status_code=status.HTTP_201_CREATED)
async def generate_dataset(
    payload: DatasetGenerateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()

    user_settings = await db["settings"].find_one({"user_id": current_user["id"]})
    threshold = payload.similarity_threshold or (
        user_settings.get("similarity_threshold") if user_settings else None
    ) or settings.SIMILARITY_THRESHOLD

    # Resolve optional feedback-guided prompt optimization directives
    feedback_directives = ""
    applied_prompt_id = None
    if payload.prompt_version_id:
        pv = await db["prompt_versions"].find_one({"_id": payload.prompt_version_id})
        if pv:
            feedback_directives = pv.get("directives_text", "")
            applied_prompt_id = str(pv["_id"])
    else:
        active_pv = await db["prompt_versions"].find_one({"is_active": True})
        if active_pv:
            feedback_directives = active_pv.get("directives_text", "")
            applied_prompt_id = str(active_pv["_id"])

    try:
        gen_result = await generate_synthetic_samples(
            title=payload.title,
            topic=payload.topic,
            description=payload.description,
            num_samples=payload.num_samples,
            target_audience=payload.target_audience,
            difficulty=payload.difficulty,
            output_format=payload.output_format,
            additional_instructions=payload.additional_instructions or "",
            feedback_directives=feedback_directives,
            user_settings=user_settings,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"LLM generation failed: {str(exc)}",
        )

    dataset_id = str(uuid.uuid4())
    now_iso = utc_now().isoformat()

    raw_samples = gen_result["samples"]
    sample_docs: List[Dict[str, Any]] = []
    prior_texts: List[str] = []

    for idx, content in enumerate(raw_samples):
        validation = validate_sample(
            sample_content=content,
            topic=payload.topic,
            title=payload.title,
            description=payload.description,
            output_format=payload.output_format,
            prior_sample_texts=prior_texts,
        )
        prior_texts.append(flatten_sample_text(content))
        sample_id = str(uuid.uuid4())
        sample_docs.append({
            "_id": sample_id,
            "dataset_id": dataset_id,
            "sample_index": idx + 1,
            "content": content,
            "original_content": content,
            "validation": validation,
            "review_status": "pending",
            "reviewer_comment": "",
            "reviewed_by": None,
            "reviewed_at": None,
            "was_edited": False,
            "is_duplicate": False,
            "duplicate_of": None,
            "similarity_score": 0.0,
            "created_at": now_iso,
        })

    # Run Sentence Transformers (all-MiniLM-L6-v2) + Cosine Similarity duplicate scan
    dup_report = detect_semantic_duplicates(sample_docs, threshold=threshold)
    for sdoc in sample_docs:
        upd = dup_report["sample_updates"].get(sdoc["_id"])
        if upd:
            sdoc["is_duplicate"] = upd["is_duplicate"]
            sdoc["duplicate_of"] = upd["duplicate_of"]
            sdoc["similarity_score"] = upd["similarity_score"]

    if sample_docs:
        await db["samples"].insert_many(sample_docs)

    total = len(sample_docs)
    valid_count = sum(1 for s in sample_docs if s["validation"]["status"] == "Valid")
    warning_count = sum(1 for s in sample_docs if s["validation"]["status"] == "Warning")
    invalid_count = sum(1 for s in sample_docs if s["validation"]["status"] == "Invalid")
    avg_score = round(sum(s["validation"]["quality_score"] for s in sample_docs) / total, 1) if total else 0.0

    dataset_doc = {
        "_id": dataset_id,
        "user_id": current_user["id"],
        "owner_name": current_user["name"],
        "title": payload.title.strip(),
        "topic": payload.topic.strip(),
        "description": payload.description.strip(),
        "num_samples_requested": payload.num_samples,
        "target_audience": payload.target_audience.strip(),
        "difficulty": payload.difficulty,
        "output_format": payload.output_format,
        "additional_instructions": (payload.additional_instructions or "").strip(),
        "rendered_prompt": gen_result["rendered_prompt"],
        "applied_prompt_version_id": applied_prompt_id,
        "generation_mode": gen_result["generation_mode"],
        "provider": gen_result["provider"],
        "model": gen_result["model"],
        "demo_notice": gen_result["demo_notice"],
        "embedding_engine": dup_report["engine"],
        "similarity_threshold": threshold,
        "status": "completed",
        "stats": {
            "total_samples": total,
            "approved_samples": 0,
            "rejected_samples": 0,
            "pending_samples": total,
            "duplicate_samples": dup_report["duplicate_count"],
            "valid_samples": valid_count,
            "warning_samples": warning_count,
            "invalid_samples": invalid_count,
            "avg_quality_score": avg_score,
        },
        "created_at": now_iso,
        "updated_at": now_iso,
    }
    await db["datasets"].insert_one(dataset_doc)

    await log_activity(
        user_id=current_user["id"],
        user_name=current_user["name"],
        action_type="generate_dataset",
        description=f"Generated {total} samples for '{payload.title}' ({gen_result['generation_mode'].upper()} mode).",
        dataset_id=dataset_id,
        metadata={"topic": payload.topic, "mode": gen_result["generation_mode"]},
    )

    return {
        "dataset": serialize_doc(dataset_doc),
        "samples": [serialize_doc(s) for s in sample_docs],
        "duplicate_report": {
            "engine": dup_report["engine"],
            "fallback_reason": dup_report["fallback_reason"],
            "threshold": threshold,
            "duplicate_count": dup_report["duplicate_count"],
            "duplicate_pairs": dup_report["duplicate_pairs"],
        },
    }


@router.get("")
async def list_datasets(current_user: Dict[str, Any] = Depends(get_current_user)):
    db = get_db()
    query = {} if current_user["role"] == "reviewer" else {"user_id": current_user["id"]}
    datasets = await db["datasets"].find(query).sort("created_at", -1).to_list(length=200)
    enriched = []
    for ds in datasets:
        ds_id = str(ds["_id"])
        ds_stats = await compute_dataset_stats(ds_id)
        ds["stats"] = ds_stats
        enriched.append(serialize_doc(ds))
    return {"datasets": enriched}


@router.get("/{dataset_id}")
async def get_dataset_detail(
    dataset_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    ds = await db["datasets"].find_one({"_id": dataset_id})
    if not ds:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found.")
    if current_user["role"] != "reviewer" and ds.get("user_id") != current_user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this dataset.")

    samples = await db["samples"].find({"dataset_id": dataset_id}).to_list(length=5000)
    samples.sort(key=lambda s: s.get("sample_index", 0))
    ds["stats"] = await compute_dataset_stats(dataset_id)
    return {
        "dataset": serialize_doc(ds),
        "samples": [serialize_doc(s) for s in samples],
    }


@router.delete("/{dataset_id}")
async def delete_dataset(
    dataset_id: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    ds = await db["datasets"].find_one({"_id": dataset_id})
    if not ds:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found.")
    if current_user["role"] != "reviewer" and ds.get("user_id") != current_user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this dataset.")

    await db["samples"].delete_many({"dataset_id": dataset_id})
    await db["datasets"].delete_one({"_id": dataset_id})
    await log_activity(
        user_id=current_user["id"],
        user_name=current_user["name"],
        action_type="delete_dataset",
        description=f"Deleted dataset '{ds.get('title')}'.",
        dataset_id=dataset_id,
    )
    return {"message": "Dataset deleted successfully."}


@router.get("/{dataset_id}/export")
async def export_dataset(
    dataset_id: str,
    format: str = Query(default="json", pattern="^(json|jsonl|csv)$"),
    status_filter: str = Query(default="all", alias="status", pattern="^(all|approved|valid)$"),
    exclude_duplicates: bool = Query(default=False),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    db = get_db()
    ds = await db["datasets"].find_one({"_id": dataset_id})
    if not ds:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found.")
    if current_user["role"] != "reviewer" and ds.get("user_id") != current_user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to export this dataset.")

    samples = await db["samples"].find({"dataset_id": dataset_id}).to_list(length=5000)
    samples.sort(key=lambda s: s.get("sample_index", 0))

    if status_filter == "approved":
        samples = [s for s in samples if s.get("review_status") == "approved"]
    elif status_filter == "valid":
        samples = [s for s in samples if s.get("validation", {}).get("status") == "Valid"]

    if exclude_duplicates:
        samples = [s for s in samples if not s.get("is_duplicate")]

    safe_slug = "".join(c if c.isalnum() or c in "-_" else "_" for c in ds.get("title", "dataset")).strip("_") or "dataset"

    records = []
    for s in samples:
        records.append({
            "sample_index": s.get("sample_index"),
            **s.get("content", {}),
            "review_status": s.get("review_status"),
            "validation_status": s.get("validation", {}).get("status"),
            "quality_score": s.get("validation", {}).get("quality_score"),
            "is_duplicate": s.get("is_duplicate"),
            "reviewer_comment": s.get("reviewer_comment", ""),
        })

    await log_activity(
        user_id=current_user["id"],
        user_name=current_user["name"],
        action_type="export_dataset",
        description=f"Exported {len(records)} sample(s) from '{ds.get('title')}' as {format.upper()}.",
        dataset_id=dataset_id,
    )

    if format == "json":
        payload = {
            "dataset": {
                "id": str(ds["_id"]),
                "title": ds.get("title"),
                "topic": ds.get("topic"),
                "difficulty": ds.get("difficulty"),
                "output_format": ds.get("output_format"),
                "generation_mode": ds.get("generation_mode"),
                "exported_count": len(records),
                "exported_at": utc_now().isoformat(),
            },
            "samples": records,
        }
        return Response(
            content=json.dumps(payload, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="{safe_slug}.json"'},
        )

    if format == "jsonl":
        lines = "\n".join(json.dumps(r) for r in records)
        return Response(
            content=lines,
            media_type="application/x-ndjson",
            headers={"Content-Disposition": f'attachment; filename="{safe_slug}.jsonl"'},
        )

    # CSV
    output = io.StringIO()
    if records:
        all_keys: List[str] = []
        for r in records:
            for k in r.keys():
                if k not in all_keys:
                    all_keys.append(k)
        writer = csv.DictWriter(output, fieldnames=all_keys)
        writer.writeheader()
        for r in records:
            row = {k: (json.dumps(v) if isinstance(v, (dict, list)) else v) for k, v in r.items()}
            writer.writerow(row)
    else:
        output.write("sample_index,review_status\n")

    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{safe_slug}.csv"'},
    )
