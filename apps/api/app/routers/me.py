from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.db import get_db
from app.models import (
    Comparison,
    FeedEvent,
    Follow,
    House,
    Note,
    Perfume,
    PerfumeNote,
    Profile,
    UserPerfume,
)
from app.schemas.rank import ComparisonPair, RankProgress, ReviewUpdate, UserPerfumeCreate
from app.schemas.users import (
    MyStats,
    NamedCount,
    ProfileOut,
    ProfileUpdate,
    UserPerfumeOut,
)
from app.services import dialect, ranking

TOP_N = 5

router = APIRouter(prefix="/me", tags=["me"])


async def _get_profile(db: AsyncSession, user_id: UUID) -> Profile:
    profile = await db.get(Profile, user_id)
    if profile is None:
        raise HTTPException(404, "Profile not found")
    return profile


@router.get("", response_model=ProfileOut)
async def get_me(
    user_id: UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    return await _get_profile(db, user_id)


@router.patch("", response_model=ProfileOut)
async def update_me(
    body: ProfileUpdate,
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    profile = await _get_profile(db, user_id)
    changes = body.model_dump(exclude_unset=True)
    new_username = changes.get("username")
    if new_username is not None and new_username != profile.username:
        taken = await db.scalar(
            select(Profile.id).where(Profile.username == new_username, Profile.id != user_id)
        )
        if taken is not None:
            raise HTTPException(409, "That username is taken")
    for field, value in changes.items():
        setattr(profile, field, value)
    try:
        await db.commit()
    except IntegrityError:
        # Lost a race with another sign-up for the same username.
        await db.rollback()
        raise HTTPException(409, "That username is taken")
    return profile


async def _count(db: AsyncSession, stmt) -> int:
    return await db.scalar(select(func.count()).select_from(stmt.subquery())) or 0


@router.get("/stats", response_model=MyStats)
async def my_stats(user_id: UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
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
    top_notes = await db.execute(
        select(Note.name, func.count(func.distinct(PerfumeNote.perfume_id)))
        .join(PerfumeNote, PerfumeNote.note_id == Note.id)
        .where(PerfumeNote.perfume_id.in_(tried_ids))
        .group_by(Note.name)
        .order_by(func.count(func.distinct(PerfumeNote.perfume_id)).desc(), Note.name)
        .limit(TOP_N)
    )
    return MyStats(
        tried=await _count(db, tried_ids),
        want=await _count(db, mine.where(UserPerfume.status == "want")),
        followers=await _count(db, select(Follow.follower_id).where(Follow.following_id == user_id)),
        following=await _count(db, select(Follow.following_id).where(Follow.follower_id == user_id)),
        top_accords=[
            NamedCount(accord=a, count=c) for a, c in await dialect.accord_counts(db, tried_ids, TOP_N)
        ],
        top_houses=[NamedCount(house=h, slug=slug, count=c) for h, slug, c in top_houses],
        top_notes=[NamedCount(note=n, count=c) for n, c in top_notes],
        comparisons=await _count(db, select(Comparison.id).where(Comparison.user_id == user_id)),
    )


@router.get("/perfumes", response_model=list[UserPerfumeOut])
async def my_perfumes(
    status: str = Query("tried", pattern="^(tried|want)$"),
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(UserPerfume).where(
        UserPerfume.user_id == user_id, UserPerfume.status == status
    )
    if status == "tried":
        stmt = stmt.order_by(UserPerfume.rank_position)
    else:
        stmt = stmt.order_by(UserPerfume.created_at.desc())
    return (await db.scalars(stmt)).all()


@router.post("/perfumes", response_model=RankProgress)
async def add_perfume(
    body: UserPerfumeCreate,
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if body.status not in ("tried", "want"):
        raise HTTPException(422, "status must be 'tried' or 'want'")
    perfume = await db.get(Perfume, body.perfume_id)
    if perfume is None:
        raise HTTPException(404, "Perfume not found")

    existing = await db.scalar(
        select(UserPerfume).where(
            UserPerfume.user_id == user_id, UserPerfume.perfume_id == body.perfume_id
        )
    )

    if body.status == "want":
        if existing is not None:
            raise HTTPException(409, "Perfume already in your list")
        db.add(UserPerfume(user_id=user_id, perfume_id=body.perfume_id, status="want"))
        db.add(FeedEvent(user_id=user_id, type="wanted", perfume_id=body.perfume_id))
        await db.commit()
        return RankProgress(done=True)

    # tried: a want-list entry is upgraded in place when the ranking completes (see
    # ranking.insert_ranked); an already ranked perfume must be removed first.
    if existing is not None and existing.status == "tried":
        raise HTTPException(409, "Perfume already ranked")

    rank_session, row = await ranking.start_ranking(db, user_id, body.perfume_id)
    if row is not None:
        await db.commit()
        return RankProgress(done=True, rank_position=row.rank_position, score=float(row.score))

    a, b = await ranking.current_comparison(db, rank_session)
    await db.commit()
    return RankProgress(
        session_id=rank_session.id,
        next_comparison=ComparisonPair.model_validate({"a": a, "b": b}, from_attributes=True),
    )


@router.delete("/perfumes/{perfume_id}", status_code=204)
async def remove_perfume(
    perfume_id: UUID,
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    existing = await db.scalar(
        select(UserPerfume).where(
            UserPerfume.user_id == user_id, UserPerfume.perfume_id == perfume_id
        )
    )
    if existing is None:
        raise HTTPException(404, "Perfume not in your list")
    await ranking.remove_ranked(db, user_id, existing)
    await db.commit()


@router.patch("/perfumes/{perfume_id}", response_model=UserPerfumeOut)
async def update_review(
    perfume_id: UUID,
    body: ReviewUpdate,
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    existing = await db.scalar(
        select(UserPerfume).where(
            UserPerfume.user_id == user_id, UserPerfume.perfume_id == perfume_id
        )
    )
    if existing is None:
        raise HTTPException(404, "Perfume not in your list")
    existing.review = body.review
    db.add(
        FeedEvent(
            user_id=user_id,
            type="reviewed",
            perfume_id=perfume_id,
            payload={"review": body.review},
        )
    )
    await db.commit()
    return existing
