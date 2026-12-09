from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_profile_id, get_current_user
from app.db import get_db
from app.models import RankSession
from app.schemas.rank import ComparisonPair, RankAnswer, RankProgress
from app.services import ranking

router = APIRouter(prefix="/rank", tags=["rank"], dependencies=[Depends(get_current_profile_id)])


@router.post("/{session_id}/answer", response_model=RankProgress)
async def answer_comparison(
    session_id: UUID,
    body: RankAnswer,
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Answer the current pair with `winner_id`, or send `too_tough: true` to stop comparing
    and place the perfume at the midpoint of the remaining range."""
    rank_session = await db.get(RankSession, session_id)
    if rank_session is None or rank_session.user_id != user_id:
        raise HTTPException(404, "Ranking session not found")
    if rank_session.completed_at is not None:
        raise HTTPException(409, "Ranking session already completed")

    if body.too_tough:
        row = await ranking.too_tough(db, rank_session)
    else:
        try:
            row = await ranking.answer(db, rank_session, body.winner_id)
        except ValueError as exc:
            raise HTTPException(400, str(exc))

    if row is not None:
        await db.commit()
        return RankProgress(
            done=True, sentiment=row.sentiment, rank_position=row.rank_position, score=float(row.score)
        )

    a, b = await ranking.current_comparison(db, rank_session)
    await db.commit()
    return RankProgress(
        session_id=rank_session.id,
        sentiment=rank_session.sentiment,
        next_comparison=ComparisonPair.model_validate({"a": a, "b": b}, from_attributes=True),
    )
