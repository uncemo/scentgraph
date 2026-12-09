from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_optional_user
from app.db import get_db
from app.models import Perfume, PerfumeNote, UserPerfume
from app.schemas.perfumes import (
    MyPerfumeStatus,
    NotesByPosition,
    PerfumeDetail,
    PerfumeOut,
    PerfumePage,
    PerfumeStats,
)
from app.services import dialect
from app.services.catalogue import (
    Paging,
    PerfumeFilters,
    filters_from_query,
    list_perfumes,
    paging_from_query,
    perfumes_by_ids,
)

router = APIRouter(prefix="/perfumes", tags=["perfumes"])

SIMILAR_LIMIT = 8


@router.get("", response_model=PerfumePage)
async def search_perfumes(
    filters: PerfumeFilters = Depends(filters_from_query),
    paging: Paging = Depends(paging_from_query),
    db: AsyncSession = Depends(get_db),
):
    return await list_perfumes(db, filters, paging)


async def _notes_by_position(db: AsyncSession, perfume_id: UUID) -> NotesByPosition:
    notes = NotesByPosition()
    rows = await db.scalars(
        select(PerfumeNote).where(PerfumeNote.perfume_id == perfume_id).order_by(PerfumeNote.note_id)
    )
    for pn in rows:
        getattr(notes, pn.position).append(pn.note)
    for group in (notes.top, notes.heart, notes.base):
        group.sort(key=lambda n: n.name)
    return notes


async def _stats(db: AsyncSession, perfume_id: UUID) -> PerfumeStats:
    is_tried = UserPerfume.status == "tried"
    tried_count, want_count, avg_score = (
        await db.execute(
            select(
                func.count().filter(is_tried),
                func.count().filter(UserPerfume.status == "want"),
                func.avg(UserPerfume.score).filter(is_tried),
            ).where(UserPerfume.perfume_id == perfume_id)
        )
    ).one()
    return PerfumeStats(
        tried_count=int(tried_count),
        want_count=int(want_count),
        avg_score=round(float(avg_score), 1) if avg_score is not None else None,
    )


async def _me(db: AsyncSession, perfume_id: UUID, user_id: UUID | None) -> MyPerfumeStatus | None:
    if user_id is None:
        return None
    row = await db.scalar(
        select(UserPerfume).where(UserPerfume.user_id == user_id, UserPerfume.perfume_id == perfume_id)
    )
    if row is None:
        return None
    return MyPerfumeStatus(
        status=row.status,
        rank_position=row.rank_position,
        score=float(row.score) if row.score is not None else None,
        review=row.review,
    )


@router.get("/{perfume_id}", response_model=PerfumeDetail)
async def get_perfume(
    perfume_id: UUID,
    user_id: UUID | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    perfume = await db.get(Perfume, perfume_id)
    if perfume is None:
        raise HTTPException(404, "Perfume not found")

    similar_ids = await dialect.similar_perfume_ids(db, perfume, SIMILAR_LIMIT)
    return PerfumeDetail(
        **PerfumeOut.model_validate(perfume).model_dump(),
        created_at=perfume.created_at,
        description=perfume.description,
        notes=await _notes_by_position(db, perfume_id),
        stats=await _stats(db, perfume_id),
        similar=[PerfumeOut.model_validate(p) for p in await perfumes_by_ids(db, similar_ids)],
        me=await _me(db, perfume_id, user_id),
    )
