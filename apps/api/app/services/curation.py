"""Catalogue-wide curated selections shared by /discover, /lists/featured and /me/recs:
Bayesian top-rated, most-ranked (trending), newest releases."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Perfume, UserPerfume
from app.models.base import utcnow
from app.services.catalogue import perfumes_by_ids, popular_order

TRENDING_WINDOW = timedelta(days=30)
# rating is Fragrantica's 1–5 mean. Rank by a Bayesian average pulled towards the catalogue's
# mean rating with the weight of PRIOR_VOTES votes, so broad consensus beats a 4.9 from 4.5k
# voters (vote counts run past 30k). Only perfumes with TOP_RATED_MIN_VOTES qualify; the bar
# drops to TOP_RATED_FALLBACK_VOTES, then to 1, while fewer than `limit` clear it.
TOP_RATED_MIN_VOTES = 5000
TOP_RATED_FALLBACK_VOTES = 1000
PRIOR_VOTES = 25000


async def bayesian_rating(db: AsyncSession) -> ColumnElement[Any]:
    prior_rating = float(await db.scalar(select(func.avg(Perfume.rating))) or 0)
    return (Perfume.rating * Perfume.rating_count + prior_rating * PRIOR_VOTES) / (
        Perfume.rating_count + PRIOR_VOTES
    )


async def top_rated(
    db: AsyncSession, limit: int, where: ColumnElement[bool] | None = None
) -> list[Perfume]:
    """Best `limit` perfumes by Bayesian rating, optionally within a filter (e.g. an accord)."""
    weighted = await bayesian_rating(db)
    base = select(Perfume).order_by(weighted.desc(), Perfume.rating_count.desc(), Perfume.id)
    if where is not None:
        base = base.where(where)
    rows: list[Perfume] = []
    for min_votes in (TOP_RATED_MIN_VOTES, TOP_RATED_FALLBACK_VOTES, 1):
        rows = list((await db.scalars(base.where(Perfume.rating_count >= min_votes).limit(limit))).all())
        if len(rows) >= limit:
            break
    return rows


async def most_ranked(db: AsyncSession, since, exclude: set, limit: int) -> list[Perfume]:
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


async def trending(db: AsyncSession, exclude: set, limit: int) -> list[Perfume]:
    """Most ranked in the last 30 days; padded with most ranked all-time, then the most voted
    catalogue perfumes. The padding never repeats anything in `exclude`."""
    rows = await most_ranked(db, utcnow() - TRENDING_WINDOW, set(), limit)
    seen = exclude | {p.id for p in rows}
    if len(rows) < limit:
        rows += await most_ranked(db, None, seen, limit - len(rows))
        seen |= {p.id for p in rows}
    if len(rows) < limit:
        popular = select(Perfume).where(Perfume.id.not_in(seen)).order_by(*popular_order())
        rows += list((await db.scalars(popular.limit(limit - len(rows)))).all())
    return rows


async def new_releases(db: AsyncSession, limit: int, years: tuple[int, ...] | None = None) -> list[Perfume]:
    """Newest first (or, with `years`, the most voted perfumes released in those years)."""
    stmt = select(Perfume).where(Perfume.year.is_not(None))
    if years:
        stmt = stmt.where(Perfume.year.in_(years)).order_by(*popular_order())
    else:
        stmt = stmt.order_by(Perfume.year.desc(), *popular_order())
    return list((await db.scalars(stmt.limit(limit))).all())
