from typing import Any, Dict, Optional
import uuid
from ..database import get_db, utc_now


async def log_activity(
    user_id: str,
    user_name: str,
    action_type: str,
    description: str,
    dataset_id: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> None:
    db = get_db()
    await db["activities"].insert_one({
        "_id": str(uuid.uuid4()),
        "user_id": user_id,
        "user_name": user_name,
        "action_type": action_type,
        "description": description,
        "dataset_id": dataset_id,
        "metadata": metadata or {},
        "created_at": utc_now().isoformat(),
    })
