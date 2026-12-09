"""Explore-tab sections. The whole payload is computed from catalogue-wide aggregates, so it is
cached in-process for five minutes; `reset_cache()` exists for tests."""

import time

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import Perfume
from app.schemas.perfumes import AccordSection, DiscoverOut, PerfumeOut
from app.services import curation, dialect
from app.services.catalogue import popular_order

router = APIRouter(prefix="/discover", tags=["discover"])

SECTION_SIZE = 10
ACCORD_SECTIONS = 6
CACHE_TTL_SECONDS = 300

_cache: dict[str, tuple[float, DiscoverOut]] = {}


def reset_cache() -> None:
    _cache.clear()


def _out(perfumes) -> list[PerfumeOut]:
    return [PerfumeOut.model_validate(p) for p in perfumes]


async def _accord_sections(db: AsyncSession, exclude: set) -> list[AccordSection]:
    """One row per most-common accord: perfumes carrying it, dominant (first 3) first, then
    popular; nothing shown in an earlier row or section appears again."""
    top = await dialect.accord_counts(db, select(Perfume.id), ACCORD_SECTIONS)
    sections = []
    seen = set(exclude)
    for accord, _count in top:
        stmt = (
            select(Perfume)
            .where(dialect.has_accord(db, accord))
            .order_by(dialect.accord_is_dominant(db, accord).desc(), *popular_order())
            .limit(SECTION_SIZE)
        )
        if seen:
            stmt = stmt.where(Perfume.id.not_in(seen))
        rows = (await db.scalars(stmt)).all()
        seen |= {p.id for p in rows}
        sections.append(AccordSection(accord=accord, perfumes=_out(rows)))
    return sections


async def build_discover(db: AsyncSession) -> DiscoverOut:
    top_rated = await curation.top_rated(db, SECTION_SIZE)
    trending = await curation.trending(db, {p.id for p in top_rated}, SECTION_SIZE)
    new_releases = await curation.new_releases(db, SECTION_SIZE)
    shown = {p.id for p in (*top_rated, *trending, *new_releases)}
    return DiscoverOut(
        trending=_out(trending),
        top_rated=_out(top_rated),
        new_releases=_out(new_releases),
        accords=await _accord_sections(db, shown),
    )


@router.get("", response_model=DiscoverOut)
async def discover(db: AsyncSession = Depends(get_db)):
    cached = _cache.get("discover")
    if cached and time.monotonic() - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]
    result = await build_discover(db)
    _cache["discover"] = (time.monotonic(), result)
    return result
