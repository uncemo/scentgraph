"""Perfume listing: filters, sorts, paging. Shared by /perfumes, /houses/{slug} and /discover."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal
from uuid import UUID

from fastapi import Query
from sqlalchemy import Select, exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import House, Note, Perfume, PerfumeNote
from app.schemas.perfumes import PerfumeOut, PerfumePage
from app.services import dialect

Sort = Literal["relevance", "popular", "newest", "name"]
MAX_PAGE = 50


@dataclass
class PerfumeFilters:
    q: str | None = None
    house: str | None = None
    note: str | None = None
    accord: str | None = None
    gender: str | None = None
    concentration: str | None = None
    year_from: int | None = None
    year_to: int | None = None
    sort: Sort | None = None

    @property
    def is_unfiltered(self) -> bool:
        return all(
            value in (None, "")
            for value in (self.q, self.house, self.note, self.accord, self.gender,
                          self.concentration, self.year_from, self.year_to)
        )


def filters_from_query(
    q: str | None = Query(None, max_length=200),
    house: str | None = Query(None, description="house slug"),
    note: str | None = Query(None, description="note name"),
    accord: str | None = None,
    gender: str | None = Query(None, pattern="^(masculine|feminine|unisex)$"),
    concentration: str | None = Query(None, pattern="^(EDT|EDP|Parfum|Extrait|Cologne)$"),
    year_from: int | None = Query(None, ge=1700),
    year_to: int | None = Query(None, le=2100),
    sort: Sort | None = None,
) -> PerfumeFilters:
    """FastAPI dependency: the shared filter query parameters."""
    return PerfumeFilters(q, house, note, accord, gender, concentration, year_from, year_to, sort)


@dataclass
class Paging:
    limit: int
    offset: int


def paging_from_query(
    limit: int = Query(20, ge=1, le=MAX_PAGE), offset: int = Query(0, ge=0)
) -> Paging:
    return Paging(limit, offset)


def popular_order() -> list:
    return [
        Perfume.rating_count.desc().nulls_last(),
        Perfume.rating.desc().nulls_last(),
        Perfume.name,
        Perfume.id,
    ]


def apply_filters(db: AsyncSession, stmt: Select, f: PerfumeFilters) -> tuple[Select, list]:
    """Add WHERE clauses for every set filter; return the statement and relevance order terms."""
    relevance: list = []
    if f.q and f.q.strip():
        where, relevance = dialect.search_terms(db, f.q)
        stmt = stmt.where(where)
    if f.house:
        stmt = stmt.where(Perfume.house.has(House.slug == f.house.lower()))
    if f.note:
        stmt = stmt.where(
            exists(
                select(PerfumeNote.perfume_id)
                .join(Note)
                .where(PerfumeNote.perfume_id == Perfume.id, Note.name == f.note.strip().lower())
            )
        )
    if f.accord:
        stmt = stmt.where(dialect.has_accord(db, f.accord))
    if f.gender:
        stmt = stmt.where(Perfume.gender == f.gender)
    if f.concentration:
        stmt = stmt.where(Perfume.concentration == f.concentration)
    if f.year_from is not None:
        stmt = stmt.where(Perfume.year >= f.year_from)
    if f.year_to is not None:
        stmt = stmt.where(Perfume.year <= f.year_to)
    return stmt, relevance


def apply_sort(stmt: Select, sort: Sort | None, relevance: list, lead: list | None = None) -> Select:
    """relevance when there is a query (default), else popular; newest / name on request.

    `lead` terms (e.g. "accord is dominant") go first for the popular sort, so filtering by an
    accord surfaces perfumes defined by it rather than the same global bestsellers every time.
    """
    if sort is None:
        sort = "relevance" if relevance else "popular"
    if sort == "relevance" and relevance:
        return stmt.order_by(*relevance, Perfume.id)
    if sort == "newest":
        return stmt.order_by(Perfume.year.desc().nulls_last(), *popular_order())
    if sort == "name":
        return stmt.order_by(Perfume.name, Perfume.id)
    return stmt.order_by(*(lead or []), *popular_order())


async def list_perfumes(db: AsyncSession, f: PerfumeFilters, paging: Paging) -> PerfumePage:
    # With filters, total rides along as a window count: one indexed scan instead of a second
    # count query (which the planner tends to run as a slower full index scan for long trigram
    # queries). Unfiltered browsing instead walks the popular index and counts the table once.
    if f.is_unfiltered:
        stmt, relevance = select(Perfume), []
        total = await db.scalar(select(func.count()).select_from(Perfume))
    else:
        stmt, relevance = apply_filters(db, select(Perfume, func.count().over().label("total")), f)
        total = None
    lead = [dialect.accord_is_dominant(db, f.accord).desc()] if f.accord else []
    stmt = apply_sort(stmt, f.sort, relevance, lead).limit(paging.limit).offset(paging.offset)
    rows = (await db.execute(stmt)).all()
    items = [row[0] for row in rows]
    if total is None:
        if rows:
            total = rows[0].total
        else:  # offset past the end (or no matches): count separately
            count_stmt, _ = apply_filters(db, select(Perfume.id), f)
            total = await db.scalar(select(func.count()).select_from(count_stmt.subquery()))
    next_offset = paging.offset + paging.limit
    return PerfumePage(
        items=[PerfumeOut.model_validate(p) for p in items],
        total=total or 0,
        next_offset=next_offset if next_offset < (total or 0) else None,
    )


async def perfumes_by_ids(db: AsyncSession, ids: list[UUID]) -> list[Perfume]:
    if not ids:
        return []
    rows = (await db.scalars(select(Perfume).where(Perfume.id.in_(ids)))).all()
    return dialect.ordered_by_ids(rows, ids)
