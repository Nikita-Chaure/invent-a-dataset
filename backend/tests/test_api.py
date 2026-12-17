import os
import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.main import app, seed_demo_accounts_if_empty
from app.database import LocalDatabase, db_manager


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_db.json"
    with TestClient(app) as c:
        db_manager.client = None
        db_manager.db = LocalDatabase(file_path=db_file)
        db_manager.mode = "local_fallback"
        yield c


def test_full_end_to_end_pipeline(client):
    # 1. Health check
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    # 2. Password validation on registration
    weak = client.post(
        "/api/auth/register",
        json={
            "name": "Weak User",
            "email": "weak@example.com",
            "password": "weak",
            "role": "user",
        },
    )
    assert weak.status_code == 422

    # 3. Register User and Reviewer
    reg_user = client.post(
        "/api/auth/register",
        json={
            "name": "Alice Creator",
            "email": "alice@example.com",
            "password": "Password123",
            "role": "user",
        },
    )
    assert reg_user.status_code == 201
    user_token = reg_user.json()["access_token"]
    user_headers = {"Authorization": f"Bearer {user_token}"}

    reg_rev = client.post(
        "/api/auth/register",
        json={
            "name": "Bob Reviewer",
            "email": "bob@example.com",
            "password": "Password123",
            "role": "reviewer",
        },
    )
    assert reg_rev.status_code == 201
    rev_token = reg_rev.json()["access_token"]
    rev_headers = {"Authorization": f"Bearer {rev_token}"}

    # 4. Generate Dataset (Operating Systems Demo Mode)
    gen_resp = client.post(
        "/api/datasets/generate",
        headers=user_headers,
        json={
            "title": "Operating System Dataset",
            "topic": "Operating Systems",
            "description": "Generate question-answer pairs about operating systems processes, memory, and deadlocks.",
            "num_samples": 6,
            "target_audience": "Second-year engineering students",
            "difficulty": "Mixed",
            "output_format": "Question and Answer",
            "additional_instructions": "Include concrete OS examples.",
        },
    )
    assert gen_resp.status_code == 201
    gen_data = gen_resp.json()
    dataset_id = gen_data["dataset"]["id"]
    samples = gen_data["samples"]
    assert len(samples) == 6
    assert gen_data["dataset"]["generation_mode"] == "demo"
    assert gen_data["duplicate_report"]["engine"] == "all-MiniLM-L6-v2"
    assert samples[0]["validation"]["status"] in ("Valid", "Warning", "Invalid")
    assert "quality_score" in samples[0]["validation"]
    assert "disclaimer" in samples[0]["validation"]

    # 5. Role Enforcement: User cannot review samples
    sample_id = samples[0]["id"]
    forbidden_review = client.put(
        f"/api/samples/{sample_id}/review",
        headers=user_headers,
        json={"review_status": "approved", "reviewer_comment": "Should fail"},
    )
    assert forbidden_review.status_code == 403

    # 6. Reviewer approves, edits, and rejects samples
    approve_resp = client.put(
        f"/api/samples/{sample_id}/review",
        headers=rev_headers,
        json={
            "review_status": "approved",
            "reviewer_comment": "Clear and thorough explanation.",
            "edited_content": {
                "question": "Explain the difference between a process and a thread in an operating system?",
                "answer": "A process owns an isolated virtual address space and kernel resources, whereas threads within the same process share heap and code while maintaining separate stacks and registers.",
                "subtopic": "Process vs Thread",
                "difficulty": "Medium",
            },
        },
    )
    assert approve_resp.status_code == 200
    assert approve_resp.json()["sample"]["review_status"] == "approved"
    assert approve_resp.json()["sample"]["was_edited"] is True

    reject_id = samples[1]["id"]
    reject_resp = client.put(
        f"/api/samples/{reject_id}/review",
        headers=rev_headers,
        json={
            "review_status": "rejected",
            "reviewer_comment": "Answer is too brief; please explain more depth and avoid repetition.",
        },
    )
    assert reject_resp.status_code == 200
    assert reject_resp.json()["sample"]["review_status"] == "rejected"

    # 7. Semantic Duplicate Detection scan with all-MiniLM-L6-v2
    dup_resp = client.post(
        "/api/duplicates/scan",
        headers=user_headers,
        json={"dataset_id": dataset_id, "threshold": 0.85},
    )
    assert dup_resp.status_code == 200
    assert dup_resp.json()["total_samples"] == 6
    assert dup_resp.json()["engine"] == "all-MiniLM-L6-v2"

    # 8. Feedback-Guided Prompt Optimization
    opt_resp = client.post(
        "/api/prompts/optimize",
        headers=user_headers,
        json={"dataset_id": dataset_id, "apply_to_future": True},
    )
    assert opt_resp.status_code == 201
    pv = opt_resp.json()["prompt_version"]
    assert pv["is_active"] is True
    assert pv["stats"]["approved_count"] == 1
    assert pv["stats"]["rejected_count"] == 1
    assert len(pv["directives"]) >= 1

    # 9. Subsequent JSON Records generation uses active optimized prompt
    gen_json_resp = client.post(
        "/api/datasets/generate",
        headers=user_headers,
        json={
            "title": "Database Indexing Records",
            "topic": "Database Systems",
            "description": "Structured JSON records covering B-Trees, hash indexes, and query optimization.",
            "num_samples": 4,
            "target_audience": "Database engineering students",
            "difficulty": "Hard",
            "output_format": "JSON Records",
        },
    )
    assert gen_json_resp.status_code == 201
    assert gen_json_resp.json()["dataset"]["applied_prompt_version_id"] == pv["id"]
    assert len(gen_json_resp.json()["samples"]) == 4

    # 10. Analytics Overview reflects real DB stats across both datasets
    overview = client.get("/api/analytics/overview", headers=user_headers)
    assert overview.status_code == 200
    kpis = overview.json()["kpis"]
    assert kpis["total_datasets"] == 2
    assert kpis["total_samples"] == 10
    assert kpis["approved_samples"] == 1
    assert kpis["rejected_samples"] == 1
    assert kpis["pending_reviews"] == 8

    # 11. Export Dataset in JSON, JSONL, CSV
    for fmt in ("json", "jsonl", "csv"):
        exp = client.get(f"/api/datasets/{dataset_id}/export?format={fmt}&status=approved", headers=user_headers)
        assert exp.status_code == 200
        assert len(exp.content) > 0

    # 12. Settings update
    upd_set = client.put(
        "/api/settings",
        headers=user_headers,
        json={"llm_provider": "groq", "llm_model": "llama-3.3-70b-versatile", "similarity_threshold": 0.88},
    )
    assert upd_set.status_code == 200
    assert upd_set.json()["settings"]["similarity_threshold"] == 0.88
