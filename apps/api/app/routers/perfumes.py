from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import House, Note, Perfume, PerfumeNote
from app.schemas.perfumes import (
    NotesByPosition,
    PerfumeDetail,
    PerfumeOut,
    PerfumeStats,
)
from app.services import ranking

router = APIRouter(prefix="/perfumes", tags=["perfumes"])


@router.get("", response_model=list[PerfumeOut])
async def search_perfumes(
    q: str | None = None,
    house: str | None = None,
    note: str | None = None,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Perfume).join(House)
    if q:
        pattern = f"%{q}%"
        stmt = stmt.where(Perfume.name.ilike(pattern) | House.name.ilike(pattern))
    if house:
        stmt = stmt.where(House.slug == house)
    if note:
        stmt = stmt.where(
            exists(
                select(PerfumeNote.perfume_id)
                .join(Note)
                .where(PerfumeNote.perfume_id == Perfume.id, Note.name.ilike(note))
            )
        )
    stmt = stmt.order_by(Perfume.name).limit(limit).offset(offset)
    return (await db.scalars(stmt)).all()


@router.get("/{perfume_id}", response_model=PerfumeDetail)
async def get_perfume(perfume_id: UUID, db: AsyncSession = Depends(get_db)):
    perfume = await db.get(Perfume, perfume_id)
    if perfume is None:
        raise HTTPException(404, "Perfume not found")

    notes = NotesByPosition()
    perfume_notes = await db.scalars(
        select(PerfumeNote).where(PerfumeNote.perfume_id == perfume_id)
    )
    for pn in perfume_notes:
        getattr(notes, pn.position).append(pn.note)

    tried_count, avg_score = await ranking.perfume_stats(db, perfume_id)
    return PerfumeDetail(
        **PerfumeOut.model_validate(perfume).model_dump(),
        created_at=perfume.created_at,
        notes=notes,
        stats=PerfumeStats(tried_count=tried_count, avg_score=avg_score),
    )
