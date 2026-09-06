import base64
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.db import get_db
from app.models import FeedEvent, Follow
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
    events = (await db.scalars(stmt)).all()

    has_more = len(events) > limit
    events = events[:limit]
    return FeedPage(
        items=[FeedItem.model_validate(e) for e in events],
        next_cursor=_encode_cursor(events[-1]) if has_more and events else None,
    )
