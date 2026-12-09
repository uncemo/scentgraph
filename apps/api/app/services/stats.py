"""Profile statistics, shared by GET /me/stats and GET /users/{username}/stats."""

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Comparison, Follow, House, Note, Perfume, PerfumeNote, UserPerfume
from app.schemas.users import MyStats, NamedCount
from app.services import dialect

TOP_N = 5


async def count_rows(db: AsyncSession, stmt) -> int:
    return await db.scalar(select(func.count()).select_from(stmt.subquery())) or 0


async def user_stats(db: AsyncSession, user_id: UUID) -> MyStats:
    mine = select(UserPerfume.perfume_id).where(UserPerfume.user_id == user_id)
    tried_ids = mine.where(UserPerfume.status == "tried")

    top_houses = await db.execute(
        select(House.name, House.slug, func.count())
        .join(Perfume, Perfume.house_id == House.id)
        .where(Perfume.id.in_(tried_ids))
        .group_by(House.name, House.slug)
        .order_by(func.count().desc(), House.name)
        .limit(TOP_N)
    )
    distinct_perfumes = func.count(func.distinct(PerfumeNote.perfume_id))
    top_notes = await db.execute(
        select(Note.name, distinct_perfumes)
        .join(PerfumeNote, PerfumeNote.note_id == Note.id)
        .where(PerfumeNote.perfume_id.in_(tried_ids))
        .group_by(Note.name)
        .order_by(distinct_perfumes.desc(), Note.name)
        .limit(TOP_N)
    )
    return MyStats(
        tried=await count_rows(db, tried_ids),
        want=await count_rows(db, mine.where(UserPerfume.status == "want")),
        followers=await count_rows(db, select(Follow.follower_id).where(Follow.following_id == user_id)),
        following=await count_rows(db, select(Follow.following_id).where(Follow.follower_id == user_id)),
        top_accords=[
            NamedCount(accord=a, count=c) for a, c in await dialect.accord_counts(db, tried_ids, TOP_N)
        ],
        top_houses=[NamedCount(house=h, slug=slug, count=c) for h, slug, c in top_houses],
        top_notes=[NamedCount(note=n, count=c) for n, c in top_notes],
        comparisons=await count_rows(db, select(Comparison.id).where(Comparison.user_id == user_id)),
    )
