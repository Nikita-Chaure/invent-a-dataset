import uuid
from fastapi import APIRouter, Depends, HTTPException, status

from ..auth import create_access_token, get_current_user, hash_password, verify_password
from ..database import get_db, serialize_doc, utc_now
from ..models import TokenResponse, UserLogin, UserPublic, UserRegister
from ..services.activity_service import log_activity

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: UserRegister):
    db = get_db()
    email = payload.email.lower().strip()
    existing = await db["users"].find_one({"email": email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user_id = str(uuid.uuid4())
    now_iso = utc_now().isoformat()
    user_doc = {
        "_id": user_id,
        "name": payload.name.strip(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "role": payload.role,
        "created_at": now_iso,
    }
    await db["users"].insert_one(user_doc)
    await log_activity(
        user_id=user_id,
        user_name=user_doc["name"],
        action_type="register",
        description=f"Registered new {payload.role} account ({email}).",
    )

    token = create_access_token(user_id=user_id, email=email, role=payload.role)
    return TokenResponse(
        access_token=token,
        user=UserPublic(
            id=user_id,
            name=user_doc["name"],
            email=email,
            role=payload.role,
            created_at=now_iso,
        ),
    )


@router.post("/login", response_model=TokenResponse)
async def login(payload: UserLogin):
    db = get_db()
    email = payload.email.lower().strip()
    user = await db["users"].find_one({"email": email})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    user_id = str(user["_id"])
    await log_activity(
        user_id=user_id,
        user_name=user["name"],
        action_type="login",
        description=f"{user['name']} signed in as {user['role']}.",
    )
    token = create_access_token(user_id=user_id, email=email, role=user["role"])
    created_at = user.get("created_at")
    if not isinstance(created_at, str):
        created_at = created_at.isoformat()

    return TokenResponse(
        access_token=token,
        user=UserPublic(
            id=user_id,
            name=user["name"],
            email=email,
            role=user["role"],
            created_at=created_at,
        ),
    )


@router.get("/me", response_model=UserPublic)
async def get_me(current_user=Depends(get_current_user)):
    return UserPublic(**current_user)


@router.post("/logout")
async def logout(current_user=Depends(get_current_user)):
    await log_activity(
        user_id=current_user["id"],
        user_name=current_user["name"],
        action_type="logout",
        description=f"{current_user['name']} logged out.",
    )
    return {"message": "Logged out successfully."}
