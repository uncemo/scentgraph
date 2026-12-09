from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_profile_id, get_current_user
from app.db import get_db
from app.models import Follow, Profile, UserPerfume
from app.schemas.users import MyStats, ProfileCounts, ProfileOut, PublicProfile, UserPerfumeOut
from app.services.stats import user_stats

router = APIRouter(prefix="/users", tags=["users"])


async def _profile_by_username(db: AsyncSession, username: str) -> Profile:
    profile = await db.scalar(select(Profile).where(Profile.username == username))
    if profile is None:
        raise HTTPException(404, "User not found")
    return profile


async def _count(db: AsyncSession, stmt) -> int:
    return await db.scalar(select(func.count()).select_from(stmt.subquery()))


SUGGESTION_LIMIT = 10


async def _suggested_users(db: AsyncSession, me: UUID) -> list[Profile]:
    """People the caller does not follow yet, most followed first, then most recently active."""
    followed = select(Follow.following_id).where(Follow.follower_id == me)
    follower_count = (
        select(func.count()).where(Follow.following_id == Profile.id).scalar_subquery()
    )
    last_active = func.coalesce(
        select(func.max(UserPerfume.updated_at))
        .where(UserPerfume.user_id == Profile.id)
        .scalar_subquery(),
        Profile.created_at,
    )
    stmt = (
        select(Profile)
        .where(Profile.id != me, Profile.id.not_in(followed))
        .order_by(follower_count.desc(), last_active.desc(), Profile.username)
        .limit(SUGGESTION_LIMIT)
    )
    return list((await db.scalars(stmt)).all())


@router.get("", response_model=list[ProfileOut])
async def search_users(
    q: str | None = Query(None, max_length=50),
    limit: int = Query(20, ge=1, le=50),
    me: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Prefix match on username or display_name; without `q`, up to 10 suggested profiles."""
    if q is None or not q.strip():
        return await _suggested_users(db, me)
    prefix = q.strip().lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
    stmt = (
        select(Profile)
        .where(
            Profile.username.like(prefix, escape="\\")
            | func.lower(Profile.display_name).like(prefix, escape="\\")
        )
        .order_by(Profile.username)
        .limit(limit)
    )
    return (await db.scalars(stmt)).all()


@router.get("/{username}", response_model=PublicProfile)
async def get_user(
    username: str,
    me: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    profile = await _profile_by_username(db, username)

    counts = ProfileCounts(
        tried=await _count(
            db,
            select(UserPerfume.id).where(
                UserPerfume.user_id == profile.id, UserPerfume.status == "tried"
            ),
        ),
        want=await _count(
            db,
            select(UserPerfume.id).where(
                UserPerfume.user_id == profile.id, UserPerfume.status == "want"
            ),
        ),
        followers=await _count(
            db, select(Follow.follower_id).where(Follow.following_id == profile.id)
        ),
        following=await _count(
            db, select(Follow.following_id).where(Follow.follower_id == profile.id)
        ),
    )
    top = (
        await db.scalars(
            select(UserPerfume)
            .where(UserPerfume.user_id == profile.id, UserPerfume.status == "tried")
            .order_by(UserPerfume.rank_position)
            .limit(10)
        )
    ).all()
    return PublicProfile(
        **ProfileOut.model_validate(profile).model_dump(),
        counts=counts,
        top=[UserPerfumeOut.model_validate(row) for row in top],
        is_following=await db.get(Follow, (me, profile.id)) is not None,
    )


@router.get("/{username}/stats", response_model=MyStats)
async def public_stats(username: str, db: AsyncSession = Depends(get_db)):
    """Same shape as GET /me/stats, for any profile."""
    profile = await _profile_by_username(db, username)
    return await user_stats(db, profile.id)


@router.get("/{username}/perfumes", response_model=list[UserPerfumeOut])
async def user_perfumes(
    username: str,
    status: str = Query("tried", pattern="^(tried|want)$"),
    db: AsyncSession = Depends(get_db),
):
    profile = await _profile_by_username(db, username)
    stmt = select(UserPerfume).where(
        UserPerfume.user_id == profile.id, UserPerfume.status == status
    )
    if status == "tried":
        stmt = stmt.order_by(UserPerfume.rank_position)
    else:
        stmt = stmt.order_by(UserPerfume.created_at.desc())
    return (await db.scalars(stmt)).all()


@router.post("/{user_id}/follow", status_code=204)
async def follow_user(
    user_id: UUID,
    me: UUID = Depends(get_current_profile_id),
    db: AsyncSession = Depends(get_db),
):
    if user_id == me:
        raise HTTPException(400, "You cannot follow yourself")
    if await db.get(Profile, user_id) is None:
        raise HTTPException(404, "User not found")
    if await db.get(Follow, (me, user_id)) is not None:
        raise HTTPException(409, "Already following")
    db.add(Follow(follower_id=me, following_id=user_id))
    await db.commit()


@router.delete("/{user_id}/follow", status_code=204)
async def unfollow_user(
    user_id: UUID,
    me: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    follow = await db.get(Follow, (me, user_id))
    if follow is None:
        raise HTTPException(404, "Not following")
    await db.delete(follow)
    await db.commit()


@router.get("/{username}/followers", response_model=list[ProfileOut])
async def followers(username: str, db: AsyncSession = Depends(get_db)):
    profile = await _profile_by_username(db, username)
    return (
        await db.scalars(
            select(Profile)
            .join(Follow, Follow.follower_id == Profile.id)
            .where(Follow.following_id == profile.id)
        )
    ).all()


@router.get("/{username}/following", response_model=list[ProfileOut])
async def following(username: str, db: AsyncSession = Depends(get_db)):
    profile = await _profile_by_username(db, username)
    return (
        await db.scalars(
            select(Profile)
            .join(Follow, Follow.following_id == Profile.id)
            .where(Follow.follower_id == profile.id)
        )
    ).all()
