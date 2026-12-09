"""Who has ranked the most perfumes: everyone, or the people I follow plus me."""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.db import get_db
from app.models import Follow, Profile, UserPerfume
from app.schemas.users import LeaderboardMe, LeaderboardOut, LeaderboardRow, UserSummary

router = APIRouter(prefix="/leaderboard", tags=["leaderboard"])

Scope = Literal["friends", "everyone"]


def _ranked(scope: Scope, me: UUID):
    """Subquery: (profile id, tried_count, rank) over the scope; ties share a rank."""
    tried_count = (
        select(func.count())
        .where(UserPerfume.user_id == Profile.id, UserPerfume.status == "tried")
        .correlate(Profile)
        .scalar_subquery()
    )
    stmt = select(Profile.id.label("id"), tried_count.label("tried_count"))
    if scope == "friends":
        following = select(Follow.following_id).where(Follow.follower_id == me)
        stmt = stmt.where((Profile.id == me) | Profile.id.in_(following))
    counted = stmt.subquery()
    return select(
        counted.c.id,
        counted.c.tried_count,
        func.rank().over(order_by=counted.c.tried_count.desc()).label("rank"),
    ).subquery()


@router.get("", response_model=LeaderboardOut)
async def leaderboard(
    scope: Scope = Query("friends"),
    limit: int = Query(50, ge=1, le=100),
    me: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ranked = _ranked(scope, me)
    page = await db.execute(
        select(ranked.c.rank, ranked.c.tried_count, Profile)
        .join(Profile, Profile.id == ranked.c.id)
        .order_by(ranked.c.rank, Profile.username)
        .limit(limit)
    )
    mine = (
        await db.execute(select(ranked.c.rank, ranked.c.tried_count).where(ranked.c.id == me))
    ).first()
    if mine is None:
        raise HTTPException(404, "Profile not found")
    return LeaderboardOut(
        items=[
            LeaderboardRow(rank=rank, user=UserSummary.model_validate(profile), tried_count=count)
            for rank, count, profile in page
        ],
        me=LeaderboardMe(rank=mine.rank, tried_count=mine.tried_count),
    )
