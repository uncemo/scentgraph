from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.models import House
from app.schemas.perfumes import HouseOut, HousePage
from app.services.dialect import normalise_query
from app.services.catalogue import (
    Paging,
    PerfumeFilters,
    filters_from_query,
    list_perfumes,
    paging_from_query,
)

router = APIRouter(prefix="/houses", tags=["houses"])


@router.get("", response_model=list[HouseOut])
async def list_houses(
    q: str | None = Query(None, max_length=100),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(House)
    if q and q.strip():
        # Slugs are ASCII-folded, so matching them covers accented queries on every dialect.
        slug_pattern = f"%{normalise_query(q).replace(' ', '-')}%"
        stmt = stmt.where(House.name.ilike(f"%{q.strip()}%") | House.slug.like(slug_pattern))
    stmt = stmt.order_by(House.perfume_count.desc(), House.name).limit(limit)
    return (await db.scalars(stmt)).all()


@router.get("/{slug}", response_model=HousePage)
async def get_house(
    slug: str,
    filters: PerfumeFilters = Depends(filters_from_query),
    paging: Paging = Depends(paging_from_query),
    db: AsyncSession = Depends(get_db),
):
    house = await db.scalar(select(House).where(House.slug == slug.lower()))
    if house is None:
        raise HTTPException(404, "House not found")
    filters.house = house.slug
    return HousePage(house=HouseOut.model_validate(house), perfumes=await list_perfumes(db, filters, paging))
