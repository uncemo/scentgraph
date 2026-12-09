"""Explore-tab sections. The whole payload is computed from catalogue-wide aggregates, so it is
cached in-process for five minutes; `reset_cache()` exists for tests."""

import time
from datetime import timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import Perfume, UserPerfume
from app.models.base import utcnow
from app.schemas.perfumes import AccordSection, DiscoverOut, PerfumeOut
from app.services import dialect
from app.services.catalogue import perfumes_by_ids, popular_order

router = APIRouter(prefix="/discover", tags=["discover"])

SECTION_SIZE = 10
ACCORD_SECTIONS = 6
TRENDING_WINDOW = timedelta(days=30)
# rating is Fragrantica's 1–5 mean. Rank by a Bayesian average pulled towards the catalogue's
# mean rating with the weight of PRIOR_VOTES votes, so broad consensus beats a 4.9 from 4.5k
# voters (vote counts run past 30k). Only perfumes with TOP_RATED_MIN_VOTES qualify; the bar
# drops to TOP_RATED_FALLBACK_VOTES when fewer than a section's worth clear it.
TOP_RATED_MIN_VOTES = 5000
TOP_RATED_FALLBACK_VOTES = 1000
PRIOR_VOTES = 25000
CACHE_TTL_SECONDS = 300

_cache: dict[str, tuple[float, DiscoverOut]] = {}


def reset_cache() -> None:
    _cache.clear()


def _out(perfumes) -> list[PerfumeOut]:
    return [PerfumeOut.model_validate(p) for p in perfumes]


async def _top_rated(db: AsyncSession) -> list[Perfume]:
    prior_rating = float(await db.scalar(select(func.avg(Perfume.rating))) or 0)
    weighted = (Perfume.rating * Perfume.rating_count + prior_rating * PRIOR_VOTES) / (
        Perfume.rating_count + PRIOR_VOTES
    )
    base = select(Perfume).order_by(weighted.desc(), Perfume.rating_count.desc(), Perfume.id)
    for min_votes in (TOP_RATED_MIN_VOTES, TOP_RATED_FALLBACK_VOTES, 1):
        rows = (await db.scalars(base.where(Perfume.rating_count >= min_votes).limit(SECTION_SIZE))).all()
        if len(rows) >= SECTION_SIZE:
            break
    return list(rows)


async def _most_ranked(db: AsyncSession, since, exclude: set, limit: int) -> list[Perfume]:
    """Perfumes most often marked tried (since `since`, or all time when None), most first."""
    stmt = (
        select(UserPerfume.perfume_id, func.count().label("n"))
        .where(UserPerfume.status == "tried")
        .group_by(UserPerfume.perfume_id)
        .order_by(func.count().desc(), UserPerfume.perfume_id)
        .limit(limit)
    )
    if exclude:  # NOT IN () is invalid and NOT IN (NULL) never matches, so only add it when needed
        stmt = stmt.where(UserPerfume.perfume_id.not_in(exclude))
    if since is not None:
        stmt = stmt.where(UserPerfume.created_at >= since)
    return await perfumes_by_ids(db, [row[0] for row in await db.execute(stmt)])


async def _trending(db: AsyncSession, exclude: set) -> list[Perfume]:
    """Most ranked in the last 30 days; padded with most ranked all-time, then the most voted
    catalogue perfumes. The padding never repeats anything in `exclude` (the top-rated row)."""
    rows = await _most_ranked(db, utcnow() - TRENDING_WINDOW, set(), SECTION_SIZE)
    seen = exclude | {p.id for p in rows}
    if len(rows) < SECTION_SIZE:
        rows += await _most_ranked(db, None, seen, SECTION_SIZE - len(rows))
        seen |= {p.id for p in rows}
    if len(rows) < SECTION_SIZE:
        popular = select(Perfume).where(Perfume.id.not_in(seen)).order_by(*popular_order())
        rows += list((await db.scalars(popular.limit(SECTION_SIZE - len(rows)))).all())
    return rows


async def _new_releases(db: AsyncSession) -> list[Perfume]:
    stmt = (
        select(Perfume)
        .where(Perfume.year.is_not(None))
        .order_by(Perfume.year.desc(), *popular_order())
        .limit(SECTION_SIZE)
    )
    return list((await db.scalars(stmt)).all())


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
    top_rated = await _top_rated(db)
    trending = await _trending(db, {p.id for p in top_rated})
    new_releases = await _new_releases(db)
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
