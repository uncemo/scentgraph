from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, computed_field

from app.schemas.perfumes import PerfumeOut
from app.schemas.users import ProfileOut


class FeedPerfume(PerfumeOut):
    @computed_field  # type: ignore[prop-decorator]
    @property
    def house_name(self) -> str:
        return self.house.name


class FeedItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    type: str
    payload: dict[str, Any]
    created_at: datetime
    user: ProfileOut
    perfume: FeedPerfume | None
    # v3 enrichment: the actor's current standing on the perfume, social counts.
    score: float | None = None
    sentiment: str | None = None
    review: str | None = None
    likes: int = 0
    liked_by_me: bool = False
    wanted_count: int = 0


class FeedPage(BaseModel):
    items: list[FeedItem]
    next_cursor: str | None
