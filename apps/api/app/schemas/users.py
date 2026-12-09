import re
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, field_validator

from app.schemas.perfumes import PerfumeOut


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    username: str
    display_name: str | None
    avatar_url: str | None
    bio: str | None
    created_at: datetime


USERNAME_RE = re.compile(r"^[a-z0-9_]{3,20}$")
# Username assigned by the profile trigger to OAuth sign-ups (user_ + 8 hex chars of the id).
PLACEHOLDER_USERNAME_RE = re.compile(r"^user_[0-9a-f]{8}$")


class ProfileUpdate(BaseModel):
    username: str | None = None
    display_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None

    @field_validator("username")
    @classmethod
    def _check_username(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip().lower()
        if not USERNAME_RE.fullmatch(value):
            raise ValueError(
                "Username must be 3-20 characters: lowercase letters, numbers, underscores."
            )
        if PLACEHOLDER_USERNAME_RE.fullmatch(value):
            raise ValueError("Pick a username other than the default one.")
        return value


class UserSummary(BaseModel):
    """The compact user shape nested in leaderboard rows and friends blocks."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    username: str
    display_name: str | None
    avatar_url: str | None


class UserPerfumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    status: str
    sentiment: str | None = None  # 'liked' | 'fine' | 'disliked' for tried rows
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


class NamedCount(BaseModel):
    """One of accord / house (+ slug) / note is set, plus its count."""

    accord: str | None = None
    house: str | None = None
    slug: str | None = None
    note: str | None = None
    count: int


class MyStats(BaseModel):
    tried: int
    want: int
    followers: int
    following: int
    top_accords: list[NamedCount]
    top_houses: list[NamedCount]
    top_notes: list[NamedCount]
    comparisons: int


class LeaderboardRow(BaseModel):
    rank: int
    user: UserSummary
    tried_count: int


class LeaderboardMe(BaseModel):
    rank: int
    tried_count: int


class LeaderboardOut(BaseModel):
    items: list[LeaderboardRow]
    me: LeaderboardMe
