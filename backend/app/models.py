from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, EmailStr, Field, field_validator
import re


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    role: Literal["user", "reviewer"] = "user"

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters long.")
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain at least one uppercase letter.")
        if not re.search(r"[a-z]", v):
            raise ValueError("Password must contain at least one lowercase letter.")
        if not re.search(r"\d", v):
            raise ValueError("Password must contain at least one number.")
        return v


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class UserPublic(BaseModel):
    id: str
    name: str
    email: EmailStr
    role: Literal["user", "reviewer"]
    created_at: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class DatasetGenerateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=140)
    topic: str = Field(..., min_length=2, max_length=120)
    description: str = Field(..., min_length=10, max_length=2000)
    num_samples: int = Field(default=10, ge=1, le=100)
    target_audience: str = Field(default="University students and practitioners", min_length=2, max_length=200)
    difficulty: Literal["Easy", "Medium", "Hard", "Mixed"] = "Medium"
    output_format: Literal["Question and Answer", "JSON Records"] = "Question and Answer"
    additional_instructions: Optional[str] = Field(default="", max_length=1500)
    prompt_version_id: Optional[str] = None
    similarity_threshold: Optional[float] = Field(default=None, ge=0.5, le=0.99)


class SampleReviewRequest(BaseModel):
    review_status: Literal["approved", "rejected", "pending"]
    edited_content: Optional[Dict[str, Any]] = None
    reviewer_comment: Optional[str] = Field(default="", max_length=1000)


class DuplicateScanRequest(BaseModel):
    dataset_id: str
    threshold: float = Field(default=0.85, ge=0.5, le=0.99)


class PromptOptimizeRequest(BaseModel):
    dataset_id: Optional[str] = None
    topic: Optional[str] = None
    base_prompt: Optional[str] = None
    apply_to_future: bool = True


class UserSettingsUpdate(BaseModel):
    llm_provider: Optional[Literal["auto", "openai", "groq", "ollama", "custom"]] = "auto"
    llm_model: Optional[str] = Field(default="", max_length=100)
    llm_api_key: Optional[str] = Field(default="", max_length=300)
    llm_base_url: Optional[str] = Field(default="", max_length=300)
    similarity_threshold: Optional[float] = Field(default=0.85, ge=0.5, le=0.99)
