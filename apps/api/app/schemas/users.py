from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.schemas.perfumes import PerfumeOut


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    username: str
    display_name: str | None
    avatar_url: str | None
    bio: str | None
    created_at: datetime


class ProfileUpdate(BaseModel):
    display_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None


class UserPerfumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    status: str
    rank_position: int | None
    score: float | None
    review: str | None
    created_at: datetime
    updated_at: datetime
    perfume: PerfumeOut


class ProfileCounts(BaseModel):
    tried: int
    want: int
    followers: int
    following: int


class PublicProfile(ProfileOut):
    counts: ProfileCounts
    top: list[UserPerfumeOut]
    is_following: bool = False
