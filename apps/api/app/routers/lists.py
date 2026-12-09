"""Featured lists: computed from the catalogue (not stored), ids cached in process for five
minutes; the caller-specific parts (tried_count, me_status) are computed per request."""

import time
from dataclasses import dataclass
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_optional_user
from app.db import get_db
from app.models import Perfume, UserPerfume
from app.models.base import utcnow
from app.schemas.perfumes import (
    FeaturedListDetail,
    FeaturedListsOut,
    FeaturedListSummary,
    PerfumeOut,
    PerfumeWithStatus,
)
from app.services import curation, dialect
from app.services.catalogue import perfumes_by_ids

router = APIRouter(prefix="/lists", tags=["lists"])

CACHE_TTL_SECONDS = 300
BIG_LIST = 25
ACCORD_LIST = 15
ACCORD_LISTS = ("woody", "fresh", "floral", "sweet", "citrus", "oriental", "aromatic", "powdery")


@dataclass(frozen=True)
class ListSpec:
    slug: str
    title: str
    subtitle: str


SPECS: list[ListSpec] = [
    ListSpec("top-rated", "Top rated", "The community's highest-rated perfumes"),
    ListSpec("trending", "Trending", "Most ranked in the last 30 days"),
    *[
        ListSpec(f"best-{a}", f"Best {a}", f"The best {a} perfumes, by rating")
        for a in ACCORD_LISTS
    ],
    ListSpec("new-this-year", "New this year", "The most talked-about recent releases"),
]
SPEC_BY_SLUG = {spec.slug: spec for spec in SPECS}

_cache: dict[str, tuple[float, list[UUID]]] = {}


def reset_cache() -> None:
    _cache.clear()


async def _compute_ids(db: AsyncSession, slug: str) -> list[UUID]:
    if slug == "top-rated":
        rows = await curation.top_rated(db, BIG_LIST)
    elif slug == "trending":
        rows = await curation.trending(db, set(), BIG_LIST)
    elif slug == "new-this-year":
        year = utcnow().year
        rows = await curation.new_releases(db, BIG_LIST, years=(year, year - 1))
    else:
        accord = slug.removeprefix("best-")
        rows = await curation.top_rated(db, ACCORD_LIST, where=dialect.has_accord(db, accord))
    return [p.id for p in rows]


async def list_ids(db: AsyncSession, slug: str) -> list[UUID]:
    cached = _cache.get(slug)
    if cached and time.monotonic() - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]
    ids = await _compute_ids(db, slug)
    _cache[slug] = (time.monotonic(), ids)
    return ids


async def _my_statuses(db: AsyncSession, user_id: UUID | None, ids: list[UUID]) -> dict[UUID, str]:
    if user_id is None or not ids:
        return {}
    rows = await db.execute(
        select(UserPerfume.perfume_id, UserPerfume.status).where(
            UserPerfume.user_id == user_id, UserPerfume.perfume_id.in_(ids)
        )
    )
    return dict(rows.all())


@router.get("/featured", response_model=FeaturedListsOut)
async def featured_lists(
    user_id: UUID | None = Depends(get_optional_user), db: AsyncSession = Depends(get_db)
):
    """Every non-empty featured list with the caller's progress through it.

    The caller-specific part is two queries across all lists, not two per list: on a remote
    database the round trips dominate (measured 0.7 s → ~0.1 s against Supabase)."""
    ids_by_slug = {spec.slug: await list_ids(db, spec.slug) for spec in SPECS}
    all_ids = list({i for ids in ids_by_slug.values() for i in ids})
    statuses = await _my_statuses(db, user_id, all_ids)
    images: dict[UUID, str | None] = {}
    if all_ids:
        images = dict(
            (await db.execute(select(Perfume.id, Perfume.image_url).where(Perfume.id.in_(all_ids)))).all()
        )
    items = []
    for spec in SPECS:
        ids = ids_by_slug[spec.slug]
        if not ids:
            continue
        items.append(
            FeaturedListSummary(
                slug=spec.slug,
                title=spec.title,
                subtitle=spec.subtitle,
                perfume_count=len(ids),
                tried_count=sum(1 for i in ids if statuses.get(i) == "tried"),
                cover_image_url=next((images[i] for i in ids if images.get(i)), None),
            )
        )
    return FeaturedListsOut(items=items)


@router.get("/featured/{slug}", response_model=FeaturedListDetail)
async def featured_list(
    slug: str,
    user_id: UUID | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    spec = SPEC_BY_SLUG.get(slug)
    if spec is None:
        raise HTTPException(404, "List not found")
    ids = await list_ids(db, slug)
    statuses = await _my_statuses(db, user_id, ids)
    perfumes = await perfumes_by_ids(db, ids)
    return FeaturedListDetail(
        slug=spec.slug,
        title=spec.title,
        subtitle=spec.subtitle,
        items=[
            PerfumeWithStatus(**PerfumeOut.model_validate(p).model_dump(), me_status=statuses.get(p.id))
            for p in perfumes
        ],
    )
