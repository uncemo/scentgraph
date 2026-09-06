from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class HouseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str


class PerfumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    year: int | None
    concentration: str | None
    gender: str | None
    image_url: str | None
    house: HouseOut


class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    family: str | None


class NotesByPosition(BaseModel):
    top: list[NoteOut] = []
    heart: list[NoteOut] = []
    base: list[NoteOut] = []


class PerfumeStats(BaseModel):
    tried_count: int
    avg_score: float | None


class PerfumeDetail(PerfumeOut):
    created_at: datetime
    notes: NotesByPosition
    stats: PerfumeStats
