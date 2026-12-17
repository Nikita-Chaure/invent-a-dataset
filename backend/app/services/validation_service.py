import re
from typing import Any, Dict, List, Set

STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of",
    "with", "by", "from", "is", "are", "was", "were", "be", "been", "being",
    "that", "this", "these", "those", "it", "its", "as", "what", "how", "why",
    "when", "where", "which", "who", "can", "could", "should", "would", "do",
    "does", "did", "using", "used", "use", "about", "into", "between", "generate",
    "dataset", "samples", "pairs", "question", "answer", "students",
}

PLACEHOLDER_VALUES = {"", "n/a", "na", "none", "null", "tbd", "todo", "...", "placeholder", "unknown"}

QUALITY_DISCLAIMER = (
    "Quality score is an automated structural, relevance, and consistency indicator only. "
    "It is NOT proof of factual correctness—human review is recommended."
)


def _tokenize(text: str) -> List[str]:
    return re.findall(r"[a-zA-Z0-9]{2,}", (text or "").lower())


def _extract_keywords(text: str) -> Set[str]:
    return {t for t in _tokenize(text) if t not in STOPWORDS}


def flatten_sample_text(content: Dict[str, Any]) -> str:
    parts: List[str] = []
    for key, val in content.items():
        if isinstance(val, dict):
            parts.append(flatten_sample_text(val))
        elif isinstance(val, list):
            parts.append(" ".join(str(x) for x in val))
        elif val is not None:
            parts.append(str(val))
    return " ".join(parts).strip()


def validate_sample(
    sample_content: Dict[str, Any],
    topic: str,
    title: str,
    description: str,
    output_format: str,
    prior_sample_texts: List[str],
) -> Dict[str, Any]:
    """Run 5-dimension automated quality validation on a generated sample."""
    full_text = flatten_sample_text(sample_content)
    sample_tokens = _tokenize(full_text)
    sample_kw = _extract_keywords(full_text)
    context_kw = _extract_keywords(f"{topic} {title} {description}")

    checks: Dict[str, Dict[str, str]] = {}
    score = 100

    # 1. Missing Values Check
    if output_format == "Question and Answer":
        required_keys = ["question", "answer"]
    else:
        required_keys = ["prompt_or_input", "expected_output"]

    missing_fields = []
    for key in required_keys:
        val = sample_content.get(key)
        val_str = str(val).strip() if val is not None else ""
        if not val_str or val_str.lower() in PLACEHOLDER_VALUES:
            missing_fields.append(key)

    empty_any = [
        k for k, v in sample_content.items()
        if v is None or (isinstance(v, str) and v.strip().lower() in PLACEHOLDER_VALUES)
    ]

    if missing_fields:
        checks["missing_values"] = {
            "status": "failed",
            "message": f"Missing or placeholder required field(s): {', '.join(missing_fields)}.",
        }
        score -= 35
    elif empty_any:
        checks["missing_values"] = {
            "status": "warning",
            "message": f"Optional field(s) empty: {', '.join(empty_any)}.",
        }
        score -= 10
    else:
        checks["missing_values"] = {
            "status": "passed",
            "message": "All required and auxiliary fields are populated.",
        }

    # 2. Formatting Check
    if output_format == "Question and Answer":
        has_q = isinstance(sample_content.get("question"), str)
        has_a = isinstance(sample_content.get("answer"), str)
        if has_q and has_a:
            q_text = sample_content["question"].strip()
            if not q_text.endswith("?") and len(q_text.split()) < 6:
                checks["formatting"] = {
                    "status": "warning",
                    "message": "Question field is valid text but may benefit from explicit interrogative phrasing.",
                }
                score -= 6
            else:
                checks["formatting"] = {
                    "status": "passed",
                    "message": "Follows Question and Answer schema.",
                }
        else:
            checks["formatting"] = {
                "status": "failed",
                "message": "Does not conform to Question and Answer string format.",
            }
            score -= 30
    else:
        has_struct = (
            isinstance(sample_content, dict)
            and len(sample_content.keys()) >= 3
            and isinstance(sample_content.get("prompt_or_input"), str)
            and isinstance(sample_content.get("expected_output"), str)
        )
        if has_struct:
            checks["formatting"] = {
                "status": "passed",
                "message": "Follows structured JSON Records schema.",
            }
        else:
            checks["formatting"] = {
                "status": "failed",
                "message": "Missing structured JSON Record fields (prompt_or_input, expected_output).",
            }
            score -= 30

    # 3. Completeness Check
    primary_input = str(
        sample_content.get("question") or sample_content.get("prompt_or_input") or ""
    ).strip()
    primary_output = str(
        sample_content.get("answer") or sample_content.get("expected_output") or ""
    ).strip()

    if len(primary_input) < 12 or len(primary_output) < 25:
        checks["completeness"] = {
            "status": "failed",
            "message": "Content is too brief to be complete or self-contained.",
        }
        score -= 25
    elif len(primary_output) < 55:
        checks["completeness"] = {
            "status": "warning",
            "message": "Response is valid but relatively brief; could include deeper explanation.",
        }
        score -= 10
    else:
        checks["completeness"] = {
            "status": "passed",
            "message": f"Complete prompt/output pair ({len(primary_output.split())} words in response).",
        }

    # 4. Relevance Check
    overlap = sample_kw.intersection(context_kw)
    # Also check substring match for multi-word topic phrases
    topic_lower = topic.lower().strip()
    topic_terms = [t for t in _tokenize(topic_lower) if t not in STOPWORDS]
    topic_hit = any(t in full_text.lower() for t in topic_terms) if topic_terms else True

    if len(overlap) >= 2 or (topic_hit and len(overlap) >= 1):
        checks["relevance"] = {
            "status": "passed",
            "message": f"Strong topic alignment ({len(overlap)} domain keyword match(es)).",
        }
    elif len(overlap) == 1 or topic_hit:
        checks["relevance"] = {
            "status": "warning",
            "message": "Moderate topic keyword overlap; verify domain specificity during human review.",
        }
        score -= 12
    else:
        checks["relevance"] = {
            "status": "failed",
            "message": f"Low lexical alignment with requested topic '{topic}'.",
        }
        score -= 28

    # 5. Repetition Check (intra-sample & lexical batch overlap)
    # Intra-sample trigram repetition
    trigrams = [tuple(sample_tokens[i : i + 3]) for i in range(max(0, len(sample_tokens) - 2))]
    intra_ratio = (1 - (len(set(trigrams)) / len(trigrams))) if trigrams else 0.0

    # Batch-level Jaccard overlap against prior samples
    max_jaccard = 0.0
    for prev in prior_sample_texts:
        prev_kw = _extract_keywords(prev)
        union = sample_kw.union(prev_kw)
        if union:
            jac = len(sample_kw.intersection(prev_kw)) / len(union)
            if jac > max_jaccard:
                max_jaccard = jac

    if intra_ratio > 0.35 or max_jaccard > 0.72:
        checks["repetition"] = {
            "status": "failed",
            "message": "High phrase repetition or near-identical overlap with another sample.",
        }
        score -= 22
    elif intra_ratio > 0.18 or max_jaccard > 0.52:
        checks["repetition"] = {
            "status": "warning",
            "message": "Moderate phrasing similarity with earlier samples in this batch.",
        }
        score -= 10
    else:
        checks["repetition"] = {
            "status": "passed",
            "message": "Distinct phrasing with low lexical repetition.",
        }

    score = max(0, min(100, score))
    failed_count = sum(1 for c in checks.values() if c["status"] == "failed")
    warning_count = sum(1 for c in checks.values() if c["status"] == "warning")

    if failed_count > 0 or score < 60:
        status = "Invalid"
    elif warning_count > 0 or score < 85:
        status = "Warning"
    else:
        status = "Valid"

    return {
        "status": status,
        "quality_score": score,
        "checks": checks,
        "disclaimer": QUALITY_DISCLAIMER,
    }
