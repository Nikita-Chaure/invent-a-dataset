import asyncio
import json
import os
import uuid
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import certifi
from motor.motor_asyncio import AsyncIOMotorClient

from .config import settings


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def serialize_doc(doc: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if doc is None:
        return None
    out = {}
    for k, v in doc.items():
        if k == "_id":
            out["id"] = str(v)
        elif isinstance(v, datetime):
            out[k] = v.isoformat()
        else:
            out[k] = v
    return out


def _matches_filter(doc: Dict[str, Any], filt: Dict[str, Any]) -> bool:
    if not filt:
        return True
    for key, val in filt.items():
        if key == "$or":
            if not any(_matches_filter(doc, sub) for sub in val):
                return False
            continue
        doc_val = doc.get(key)
        if isinstance(val, dict):
            for op, target in val.items():
                if op == "$in":
                    if doc_val not in target:
                        return False
                elif op == "$ne":
                    if doc_val == target:
                        return False
                elif op == "$gte":
                    if doc_val is None or doc_val < target:
                        return False
                elif op == "$lte":
                    if doc_val is None or doc_val > target:
                        return False
                elif op == "$gt":
                    if doc_val is None or doc_val <= target:
                        return False
                elif op == "$lt":
                    if doc_val is None or doc_val >= target:
                        return False
        else:
            if doc_val != val:
                return False
    return True


def _apply_update(doc: Dict[str, Any], update: Dict[str, Any]) -> None:
    if "$set" in update:
        for k, v in update["$set"].items():
            doc[k] = deepcopy(v)
    if "$inc" in update:
        for k, v in update["$inc"].items():
            doc[k] = (doc.get(k) or 0) + v


class LocalCursor:
    def __init__(self, docs: List[Dict[str, Any]]):
        self._docs = docs

    def sort(self, field: str, direction: int = 1) -> "LocalCursor":
        reverse = direction == -1

        def sort_key(d: Dict[str, Any]) -> str:
            val = d.get(field, "")
            if isinstance(val, datetime):
                return val.isoformat()
            return str(val)

        self._docs.sort(key=sort_key, reverse=reverse)
        return self

    def limit(self, n: int) -> "LocalCursor":
        self._docs = self._docs[:n]
        return self

    async def to_list(self, length: Optional[int] = None) -> List[Dict[str, Any]]:
        if length is not None:
            return deepcopy(self._docs[:length])
        return deepcopy(self._docs)


class LocalInsertOneResult:
    def __init__(self, inserted_id: str):
        self.inserted_id = inserted_id


class LocalInsertManyResult:
    def __init__(self, inserted_ids: List[str]):
        self.inserted_ids = inserted_ids


class LocalUpdateResult:
    def __init__(self, matched_count: int, modified_count: int):
        self.matched_count = matched_count
        self.modified_count = modified_count


class LocalDeleteResult:
    def __init__(self, deleted_count: int):
        self.deleted_count = deleted_count


class LocalCollection:
    def __init__(self, store: "LocalDatabase", name: str):
        self._store = store
        self._name = name

    @property
    def _rows(self) -> List[Dict[str, Any]]:
        return self._store._data.setdefault(self._name, [])

    async def create_index(self, *args, **kwargs):
        return None

    async def find_one(self, filt: Optional[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
        filt = filt or {}
        for row in self._rows:
            if _matches_filter(row, filt):
                return deepcopy(row)
        return None

    def find(self, filt: Optional[Dict[str, Any]] = None) -> LocalCursor:
        filt = filt or {}
        matched = [deepcopy(r) for r in self._rows if _matches_filter(r, filt)]
        return LocalCursor(matched)

    async def insert_one(self, doc: Dict[str, Any]) -> LocalInsertOneResult:
        item = deepcopy(doc)
        if "_id" not in item:
            item["_id"] = str(uuid.uuid4())
        self._rows.append(item)
        self._store.save()
        return LocalInsertOneResult(item["_id"])

    async def insert_many(self, docs: List[Dict[str, Any]]) -> LocalInsertManyResult:
        ids = []
        for doc in docs:
            item = deepcopy(doc)
            if "_id" not in item:
                item["_id"] = str(uuid.uuid4())
            self._rows.append(item)
            ids.append(item["_id"])
        self._store.save()
        return LocalInsertManyResult(ids)

    async def update_one(self, filt: Dict[str, Any], update: Dict[str, Any], upsert: bool = False) -> LocalUpdateResult:
        for row in self._rows:
            if _matches_filter(row, filt):
                _apply_update(row, update)
                self._store.save()
                return LocalUpdateResult(1, 1)
        if upsert:
            new_doc = {k: v for k, v in filt.items() if not k.startswith("$")}
            _apply_update(new_doc, update)
            if "_id" not in new_doc:
                new_doc["_id"] = str(uuid.uuid4())
            self._rows.append(new_doc)
            self._store.save()
            return LocalUpdateResult(0, 1)
        return LocalUpdateResult(0, 0)

    async def update_many(self, filt: Dict[str, Any], update: Dict[str, Any]) -> LocalUpdateResult:
        matched = 0
        for row in self._rows:
            if _matches_filter(row, filt):
                _apply_update(row, update)
                matched += 1
        if matched:
            self._store.save()
        return LocalUpdateResult(matched, matched)

    async def delete_one(self, filt: Dict[str, Any]) -> LocalDeleteResult:
        for idx, row in enumerate(self._rows):
            if _matches_filter(row, filt):
                self._rows.pop(idx)
                self._store.save()
                return LocalDeleteResult(1)
        return LocalDeleteResult(0)

    async def delete_many(self, filt: Dict[str, Any]) -> LocalDeleteResult:
        before = len(self._rows)
        self._store._data[self._name] = [r for r in self._rows if not _matches_filter(r, filt)]
        deleted = before - len(self._rows)
        if deleted:
            self._store.save()
        return LocalDeleteResult(deleted)

    async def count_documents(self, filt: Optional[Dict[str, Any]] = None) -> int:
        filt = filt or {}
        return sum(1 for r in self._rows if _matches_filter(r, filt))


class LocalDatabase:
    """JSON-persisted Mongo-compatible local store used only when MONGODB_URI is unavailable."""

    def __init__(self, file_path: Optional[Path] = None):
        if file_path is None:
            data_dir = Path(__file__).resolve().parent.parent / "data"
            data_dir.mkdir(parents=True, exist_ok=True)
            file_path = data_dir / "local_db.json"
        self.file_path = file_path
        self._data: Dict[str, List[Dict[str, Any]]] = {}
        self.load()

    def load(self) -> None:
        if self.file_path.exists():
            try:
                raw = self.file_path.read_text(encoding="utf-8")
                self._data = json.loads(raw) if raw.strip() else {}
            except Exception:
                self._data = {}
        else:
            self._data = {}

    def save(self) -> None:
        def default_serializer(obj):
            if isinstance(obj, datetime):
                return obj.isoformat()
            return str(obj)

        self.file_path.parent.mkdir(parents=True, exist_ok=True)
        self.file_path.write_text(
            json.dumps(self._data, default=default_serializer, indent=2),
            encoding="utf-8",
        )

    def __getitem__(self, name: str) -> LocalCollection:
        return LocalCollection(self, name)


class DatabaseManager:
    def __init__(self):
        self.client: Optional[AsyncIOMotorClient] = None
        self.db: Any = None
        self.mode: str = "uninitialized"

    async def connect(self, custom_local_path: Optional[Path] = None) -> None:
        if settings.MONGODB_URI and custom_local_path is None:
            try:
                client = AsyncIOMotorClient(
                    settings.MONGODB_URI,
                    serverSelectionTimeoutMS=5000,
                    tlsCAFile=certifi.where(),
                )
                await client.admin.command("ping")
                self.client = client
                self.db = client[settings.MONGODB_DB_NAME]
                self.mode = "mongodb_atlas"
                await self._ensure_indexes()
                return
            except Exception as exc:
                if not settings.ALLOW_LOCAL_DB_FALLBACK:
                    raise RuntimeError(f"Failed to connect to MongoDB Atlas: {exc}") from exc

        self.client = None
        self.db = LocalDatabase(file_path=custom_local_path)
        self.mode = "local_fallback"

    async def _ensure_indexes(self) -> None:
        if self.db is None or self.mode != "mongodb_atlas":
            return
        await self.db["users"].create_index("email", unique=True)
        await self.db["datasets"].create_index("user_id")
        await self.db["samples"].create_index("dataset_id")
        await self.db["samples"].create_index("review_status")
        await self.db["prompt_versions"].create_index("created_at")
        await self.db["activities"].create_index("created_at")

    async def disconnect(self) -> None:
        if self.client is not None:
            self.client.close()
            self.client = None


db_manager = DatabaseManager()


def get_db():
    return db_manager.db
