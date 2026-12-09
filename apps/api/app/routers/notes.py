from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import Note
from app.schemas.perfumes import NoteOut

router = APIRouter(prefix="/notes", tags=["notes"])


@router.get("", response_model=list[NoteOut])
async def list_notes(
    q: str | None = Query(None, max_length=100),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Note)
    if q and q.strip():
        stmt = stmt.where(Note.name.ilike(f"%{q.strip()}%"))
    stmt = stmt.order_by(Note.perfume_count.desc(), Note.name).limit(limit)
    return (await db.scalars(stmt)).all()
