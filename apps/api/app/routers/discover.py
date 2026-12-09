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
# rating is Fragrantica's 1–5 mean. Rank by a Bayesian average pulled towards PRIOR_RATING with
# the weight of PRIOR_VOTES votes, so a 4.9 from 500 voters does not beat a 4.6 from 28k.
TOP_RATED_MIN_VOTES = 500
PRIOR_RATING = 4.0
PRIOR_VOTES = 2000
CACHE_TTL_SECONDS = 300

_cache: dict[str, tuple[float, DiscoverOut]] = {}


def reset_cache() -> None:
    _cache.clear()


def _out(perfumes) -> list[PerfumeOut]:
    return [PerfumeOut.model_validate(p) for p in perfumes]


async def _top_rated(db: AsyncSession) -> list[Perfume]:
    weighted = (Perfume.rating * Perfume.rating_count + PRIOR_RATING * PRIOR_VOTES) / (
        Perfume.rating_count + PRIOR_VOTES
    )
    base = select(Perfume).order_by(weighted.desc(), Perfume.rating_count.desc(), Perfume.id)
    rows = (await db.scalars(base.where(Perfume.rating_count >= TOP_RATED_MIN_VOTES).limit(SECTION_SIZE))).all()
    if len(rows) < SECTION_SIZE:
        rows = (await db.scalars(base.where(Perfume.rating.is_not(None)).limit(SECTION_SIZE))).all()
    return list(rows)


async def _trending(db: AsyncSession, fallback: list[Perfume]) -> list[Perfume]:
    since = utcnow() - TRENDING_WINDOW
    ranked = (
        select(UserPerfume.perfume_id, func.count().label("n"))
        .where(UserPerfume.status == "tried", UserPerfume.created_at >= since)
        .group_by(UserPerfume.perfume_id)
        .order_by(func.count().desc(), UserPerfume.perfume_id)
        .limit(SECTION_SIZE)
    )
    ids = [row[0] for row in await db.execute(ranked)]
    rows = await perfumes_by_ids(db, ids)
    if len(rows) < SECTION_SIZE:
        seen = {p.id for p in rows}
        rows += [p for p in fallback if p.id not in seen][: SECTION_SIZE - len(rows)]
    return rows


async def _new_releases(db: AsyncSession) -> list[Perfume]:
    stmt = (
        select(Perfume)
        .where(Perfume.year.is_not(None))
        .order_by(Perfume.year.desc(), *popular_order())
        .limit(SECTION_SIZE)
    )
    return list((await db.scalars(stmt)).all())


async def _accord_sections(db: AsyncSession) -> list[AccordSection]:
    top = await dialect.accord_counts(db, select(Perfume.id), ACCORD_SECTIONS)
    sections = []
    for accord, _count in top:
        stmt = select(Perfume).where(dialect.has_accord(db, accord)).order_by(*popular_order()).limit(SECTION_SIZE)
        sections.append(AccordSection(accord=accord, perfumes=_out((await db.scalars(stmt)).all())))
    return sections


async def build_discover(db: AsyncSession) -> DiscoverOut:
    top_rated = await _top_rated(db)
    return DiscoverOut(
        trending=_out(await _trending(db, top_rated)),
        top_rated=_out(top_rated),
        new_releases=_out(await _new_releases(db)),
        accords=await _accord_sections(db),
    )


@router.get("", response_model=DiscoverOut)
async def discover(db: AsyncSession = Depends(get_db)):
    cached = _cache.get("discover")
    if cached and time.monotonic() - cached[0] < CACHE_TTL_SECONDS:
        return cached[1]
    result = await build_discover(db)
    _cache["discover"] = (time.monotonic(), result)
    return result
