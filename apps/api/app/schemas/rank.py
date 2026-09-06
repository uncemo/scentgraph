from uuid import UUID

from pydantic import BaseModel

from app.schemas.perfumes import PerfumeOut


class UserPerfumeCreate(BaseModel):
    perfume_id: UUID
    status: str  # 'tried' | 'want'


class ReviewUpdate(BaseModel):
    review: str


class ComparisonPair(BaseModel):
    a: PerfumeOut
    b: PerfumeOut


class RankAnswer(BaseModel):
    winner_id: UUID


class RankProgress(BaseModel):
    """Returned when marking a perfume tried and after each comparison answer.

    Either an in-progress state (session_id + next_comparison) or a
    terminal state (done + rank_position + score).
    """

    done: bool = False
    session_id: UUID | None = None
    next_comparison: ComparisonPair | None = None
    rank_position: int | None = None
    score: float | None = None
