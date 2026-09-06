from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.schemas.perfumes import PerfumeOut
from app.schemas.users import ProfileOut


class FeedItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    type: str
    payload: dict[str, Any]
    created_at: datetime
    user: ProfileOut
    perfume: PerfumeOut | None


class FeedPage(BaseModel):
    items: list[FeedItem]
    next_cursor: str | None
