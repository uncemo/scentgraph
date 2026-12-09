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
    sentiment: str | None = None  # 'liked' | 'fine' | 'disliked' when tried
    rank_position: int | None
    score: float | None
    review: str | None


class FriendScore(BaseModel):
    username: str
    display_name: str | None
    avatar_url: str | None
    score: float


class FriendsBlock(BaseModel):
    """What the people the caller follows think of this perfume (empty when anonymous)."""

    avg_score: float | None = None
    count: int = 0
    top: list[FriendScore] = []


class PerfumeDetail(PerfumeOut):
    created_at: datetime
    description: str | None = None
    notes: NotesByPosition
    stats: PerfumeStats
    similar: list[PerfumeOut] = []
    me: MyPerfumeStatus | None = None
    friends: FriendsBlock = FriendsBlock()


class PerfumeWithStatus(PerfumeOut):
    """A perfume plus the caller's relationship to it (null when anonymous / not listed)."""

    me_status: str | None = None  # 'tried' | 'want' | None


class RecsOut(BaseModel):
    items: list[PerfumeOut]


class FeaturedListSummary(BaseModel):
    slug: str
    title: str
    subtitle: str
    perfume_count: int
    tried_count: int  # how many of them the caller has tried (0 when anonymous)
    cover_image_url: str | None


class FeaturedListsOut(BaseModel):
    items: list[FeaturedListSummary]


class FeaturedListDetail(BaseModel):
    slug: str
    title: str
    subtitle: str
    items: list[PerfumeWithStatus]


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
