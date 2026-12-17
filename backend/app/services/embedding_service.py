import threading
from typing import Any, Dict, List, Optional, Tuple
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from ..config import settings
from .validation_service import flatten_sample_text

_MODEL_LOCK = threading.Lock()
_EMBEDDING_MODEL = None
_MODEL_LOAD_ERROR: Optional[str] = None


def _get_sentence_transformer():
    global _EMBEDDING_MODEL, _MODEL_LOAD_ERROR
    if _EMBEDDING_MODEL is not None:
        return _EMBEDDING_MODEL, None
    if _MODEL_LOAD_ERROR is not None:
        return None, _MODEL_LOAD_ERROR

    with _MODEL_LOCK:
        if _EMBEDDING_MODEL is not None:
            return _EMBEDDING_MODEL, None
        try:
            from sentence_transformers import SentenceTransformer

            try:
                _EMBEDDING_MODEL = SentenceTransformer(
                    settings.EMBEDDING_MODEL, local_files_only=True
                )
            except Exception:
                _EMBEDDING_MODEL = SentenceTransformer(settings.EMBEDDING_MODEL)
            return _EMBEDDING_MODEL, None
        except Exception as exc:
            _MODEL_LOAD_ERROR = str(exc)
            return None, _MODEL_LOAD_ERROR


def compute_embeddings(texts: List[str]) -> Tuple[np.ndarray, str, Optional[str]]:
    """Compute embeddings using all-MiniLM-L6-v2, with TF-IDF fallback if unavailable."""
    if not texts:
        return np.zeros((0, 1)), settings.EMBEDDING_MODEL, None

    model, err = _get_sentence_transformer()
    if model is not None:
        vectors = model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
        return np.asarray(vectors, dtype=np.float32), settings.EMBEDDING_MODEL, None

    vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
    try:
        matrix = vectorizer.fit_transform(texts).toarray()
    except ValueError:
        # Handle edge case where all tokens are stop words
        vectorizer = TfidfVectorizer(ngram_range=(1, 1))
        matrix = vectorizer.fit_transform(texts).toarray()
    return matrix, "tfidf-fallback", err


def detect_semantic_duplicates(
    samples: List[Dict[str, Any]],
    threshold: float = 0.85,
) -> Dict[str, Any]:
    """Run pairwise Cosine Similarity across dataset samples to detect semantic duplicates."""
    n = len(samples)
    if n == 0:
        return {
            "engine": settings.EMBEDDING_MODEL,
            "fallback_reason": None,
            "threshold": threshold,
            "total_samples": 0,
            "duplicate_count": 0,
            "duplicate_pairs": [],
            "sample_updates": {},
        }

    texts = [flatten_sample_text(s.get("content", {})) for s in samples]
    embeddings, engine_used, fallback_reason = compute_embeddings(texts)

    if n == 1:
        sid = samples[0].get("id") or str(samples[0].get("_id"))
        return {
            "engine": engine_used,
            "fallback_reason": fallback_reason,
            "threshold": threshold,
            "total_samples": 1,
            "duplicate_count": 0,
            "duplicate_pairs": [],
            "sample_updates": {
                sid: {"is_duplicate": False, "duplicate_of": None, "similarity_score": 0.0}
            },
        }

    sim_matrix = cosine_similarity(embeddings)
    np.fill_diagonal(sim_matrix, 0.0)

    sample_ids = [s.get("id") or str(s.get("_id")) for s in samples]
    duplicate_pairs: List[Dict[str, Any]] = []
    duplicate_of_map: Dict[str, str] = {}
    max_sim_map: Dict[str, float] = {sid: 0.0 for sid in sample_ids}

    for i in range(n):
        for j in range(i + 1, n):
            score = float(round(float(sim_matrix[i, j]), 4))
            if score > max_sim_map[sample_ids[i]]:
                max_sim_map[sample_ids[i]] = score
            if score > max_sim_map[sample_ids[j]]:
                max_sim_map[sample_ids[j]] = score

            if score >= threshold:
                primary_id = sample_ids[i]
                dup_id = sample_ids[j]
                if dup_id not in duplicate_of_map:
                    duplicate_of_map[dup_id] = primary_id

                text_i = texts[i]
                text_j = texts[j]
                duplicate_pairs.append({
                    "sample_a_id": primary_id,
                    "sample_b_id": dup_id,
                    "sample_a_index": i + 1,
                    "sample_b_index": j + 1,
                    "similarity_score": score,
                    "sample_a_preview": text_i[:160] + ("..." if len(text_i) > 160 else ""),
                    "sample_b_preview": text_j[:160] + ("..." if len(text_j) > 160 else ""),
                })

    duplicate_pairs.sort(key=lambda p: p["similarity_score"], reverse=True)

    sample_updates: Dict[str, Dict[str, Any]] = {}
    for sid in sample_ids:
        dup_target = duplicate_of_map.get(sid)
        sample_updates[sid] = {
            "is_duplicate": dup_target is not None,
            "duplicate_of": dup_target,
            "similarity_score": max_sim_map.get(sid, 0.0),
        }

    return {
        "engine": engine_used,
        "fallback_reason": fallback_reason,
        "threshold": threshold,
        "total_samples": n,
        "duplicate_count": len(duplicate_of_map),
        "duplicate_pairs": duplicate_pairs,
        "sample_updates": sample_updates,
    }
