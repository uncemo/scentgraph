import base64
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_profile_id, get_current_user
from app.db import get_db
from app.models import FeedEvent, FeedLike, Follow, UserPerfume
from app.schemas.feed import FeedItem, FeedPage

router = APIRouter(prefix="/feed", tags=["feed"])


def _encode_cursor(event: FeedEvent) -> str:
    raw = f"{event.created_at.isoformat()}|{event.id}"
    return base64.urlsafe_b64encode(raw.encode()).decode()


def _decode_cursor(cursor: str) -> tuple[datetime, UUID]:
    try:
        raw = base64.urlsafe_b64decode(cursor.encode()).decode()
        ts, event_id = raw.split("|")
        return datetime.fromisoformat(ts), UUID(event_id)
    except Exception:
        raise HTTPException(400, "Invalid cursor")


async def _enrich(db: AsyncSession, events: list[FeedEvent], me: UUID) -> list[FeedItem]:
    """Attach likes, the actor's current standing on the perfume, and want counts (4 queries)."""
    if not events:
        return []
    event_ids = [e.id for e in events]
    perfume_ids = {e.perfume_id for e in events if e.perfume_id is not None}
    actor_ids = {e.user_id for e in events}

    likes = dict(
        (
            await db.execute(
                select(FeedLike.event_id, func.count())
                .where(FeedLike.event_id.in_(event_ids))
                .group_by(FeedLike.event_id)
            )
        ).all()
    )
    liked_by_me = set(
        await db.scalars(
            select(FeedLike.event_id).where(FeedLike.user_id == me, FeedLike.event_id.in_(event_ids))
        )
    )
    standing: dict[tuple[UUID, UUID], UserPerfume] = {}
    wanted: dict[UUID, int] = {}
    if perfume_ids:
        rows = await db.scalars(
            select(UserPerfume).where(
                UserPerfume.user_id.in_(actor_ids), UserPerfume.perfume_id.in_(perfume_ids)
            )
        )
        standing = {(r.user_id, r.perfume_id): r for r in rows}
        wanted = dict(
            (
                await db.execute(
                    select(UserPerfume.perfume_id, func.count())
                    .where(UserPerfume.perfume_id.in_(perfume_ids), UserPerfume.status == "want")
                    .group_by(UserPerfume.perfume_id)
                )
            ).all()
        )

    items = []
    for e in events:
        item = FeedItem.model_validate(e)
        row = standing.get((e.user_id, e.perfume_id)) if e.perfume_id else None
        payload = e.payload or {}
        if row is not None and row.status == "tried":
            item.score = float(row.score) if row.score is not None else None
            item.sentiment = row.sentiment
        else:  # unranked since (or a want event): fall back to what the event recorded
            item.score = payload.get("score")
            item.sentiment = payload.get("sentiment")
        item.review = row.review if row is not None else payload.get("review")
        item.likes = int(likes.get(e.id, 0))
        item.liked_by_me = e.id in liked_by_me
        item.wanted_count = int(wanted.get(e.perfume_id, 0)) if e.perfume_id else 0
        items.append(item)
    return items


@router.get("", response_model=FeedPage)
async def get_feed(
    cursor: str | None = None,
    limit: int = Query(20, ge=1, le=100),
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    following_ids = select(Follow.following_id).where(Follow.follower_id == user_id)
    stmt = select(FeedEvent).where(
        FeedEvent.user_id.in_(following_ids) | (FeedEvent.user_id == user_id)
    )
    if cursor:
        ts, event_id = _decode_cursor(cursor)
        stmt = stmt.where(
            or_(
                FeedEvent.created_at < ts,
                (FeedEvent.created_at == ts) & (FeedEvent.id < event_id),
            )
        )
    stmt = stmt.order_by(FeedEvent.created_at.desc(), FeedEvent.id.desc()).limit(limit + 1)
    events = list((await db.scalars(stmt)).all())

    has_more = len(events) > limit
    events = events[:limit]
    return FeedPage(
        items=await _enrich(db, events, user_id),
        next_cursor=_encode_cursor(events[-1]) if has_more and events else None,
    )


@router.post("/{event_id}/like", status_code=204)
async def like_event(
    event_id: UUID,
    user_id: UUID = Depends(get_current_profile_id),
    db: AsyncSession = Depends(get_db),
):
    """Idempotent: liking twice is a 204 both times."""
    if await db.get(FeedEvent, event_id) is None:
        raise HTTPException(404, "Feed event not found")
    if await db.get(FeedLike, (user_id, event_id)) is None:
        db.add(FeedLike(user_id=user_id, event_id=event_id))
        await db.commit()


@router.delete("/{event_id}/like", status_code=204)
async def unlike_event(
    event_id: UUID,
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Idempotent: removing a like that is not there is still a 204."""
    like = await db.get(FeedLike, (user_id, event_id))
    if like is not None:
        await db.delete(like)
        await db.commit()
