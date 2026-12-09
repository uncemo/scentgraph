from typing import Literal
from uuid import UUID

from pydantic import BaseModel, model_validator

from app.schemas.perfumes import PerfumeOut

Sentiment = Literal["liked", "fine", "disliked"]


class UserPerfumeCreate(BaseModel):
    perfume_id: UUID
    status: str  # 'tried' | 'want'
    # Required for status='tried' by the v3 contract; omitted → 'liked' with a warning so the
    # v2 mobile build keeps working until its rank sheet lands.
    sentiment: Sentiment | None = None


class UserPerfumeUpdate(BaseModel):
    """PATCH /me/perfumes/{id}: set a review and/or move the perfume to another bucket."""

    review: str | None = None
    sentiment: Sentiment | None = None

    @model_validator(mode="after")
    def _something_to_do(self):
        if "review" not in self.model_fields_set and self.sentiment is None:
            raise ValueError("Provide review and/or sentiment")
        return self


# Kept for callers importing the v2 name.
ReviewUpdate = UserPerfumeUpdate


class ComparisonPair(BaseModel):
    a: PerfumeOut
    b: PerfumeOut


class RankAnswer(BaseModel):
    """Either the id of the preferred perfume or `too_tough` (place at the midpoint)."""

    winner_id: UUID | None = None
    too_tough: bool = False

    @model_validator(mode="after")
    def _exactly_one(self):
        if (self.winner_id is None) == (not self.too_tough):
            raise ValueError("Send winner_id or too_tough: true (not both)")
        return self


class RankProgress(BaseModel):
    """Returned when marking a perfume tried and after each comparison answer.

    Either an in-progress state (session_id + next_comparison) or a
    terminal state (done + rank_position + score).
    """

    done: bool = False
    session_id: UUID | None = None
    sentiment: Sentiment | None = None
    next_comparison: ComparisonPair | None = None
    rank_position: int | None = None
    score: float | None = None
