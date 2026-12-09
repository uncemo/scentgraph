from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, field_validator


class HouseRef(BaseModel):
    """The house as nested inside a perfume."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str


class HouseOut(HouseRef):
    perfume_count: int = 0


class PerfumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    year: int | None
    concentration: str | None
    gender: str | None
    image_url: str | None
    accords: list[str] = []
    rating: float | None = None
    rating_count: int | None = None
    house: HouseRef

    @field_validator("accords", mode="before")
    @classmethod
    def _accords_never_null(cls, value):
        return list(value) if value else []


class PerfumePage(BaseModel):
    items: list[PerfumeOut]
    total: int
    next_offset: int | None


class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    family: str | None
    perfume_count: int = 0


class NotesByPosition(BaseModel):
    top: list[NoteOut] = []
    heart: list[NoteOut] = []
    base: list[NoteOut] = []


class PerfumeStats(BaseModel):
    tried_count: int
    want_count: int = 0
    avg_score: float | None


class MyPerfumeStatus(BaseModel):
    """The caller's own relationship to a perfume (null when not in their lists)."""

    status: str  # 'tried' | 'want'
    rank_position: int | None
    score: float | None
    review: str | None


class PerfumeDetail(PerfumeOut):
    created_at: datetime
    description: str | None = None
    notes: NotesByPosition
    stats: PerfumeStats
    similar: list[PerfumeOut] = []
    me: MyPerfumeStatus | None = None


class HousePage(BaseModel):
    house: HouseOut
    perfumes: PerfumePage


class AccordSection(BaseModel):
    accord: str
    perfumes: list[PerfumeOut]


class DiscoverOut(BaseModel):
    trending: list[PerfumeOut]
    top_rated: list[PerfumeOut]
    new_releases: list[PerfumeOut]
    accords: list[AccordSection]
