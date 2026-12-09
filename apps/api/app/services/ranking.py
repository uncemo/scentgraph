"""Pairwise-insertion ranking.

A new tried perfume is slotted into the user's ranked list via binary search:
the search bounds (lo, hi) live in a rank_sessions row, each answer narrows
them and is stored permanently in comparisons, and when lo == hi the perfume
is inserted at position lo + 1.

The pure bound arithmetic is kept free of I/O so it can be unit-tested.
"""

import uuid
from decimal import Decimal

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Comparison, FeedEvent, Perfume, RankSession, UserPerfume
from app.models.base import utcnow

# --- Pure logic --------------------------------------------------------------


def midpoint(lo: int, hi: int) -> int:
    return (lo + hi) // 2


def advance(lo: int, hi: int, new_wins: bool) -> tuple[int, int]:
    """Narrow the search bounds after one comparison answer."""
    mid = midpoint(lo, hi)
    return (lo, mid) if new_wins else (mid + 1, hi)


def is_done(lo: int, hi: int) -> bool:
    return lo >= hi


def final_position(lo: int) -> int:
    """1-based rank position once the search has converged."""
    return lo + 1


def compute_score(rank_position: int, n: int) -> Decimal:
    """Score 0–10 derived from rank position; position 1 is always 10.0."""
    return Decimal(str(round(10 - (rank_position - 1) * (10 / n), 1)))


# --- DB operations -----------------------------------------------------------


async def ranked_list(session: AsyncSession, user_id: uuid.UUID) -> list[UserPerfume]:
    result = await session.scalars(
        select(UserPerfume)
        .where(UserPerfume.user_id == user_id, UserPerfume.status == "tried")
        .order_by(UserPerfume.rank_position)
    )
    return list(result)


async def recompute_scores(session: AsyncSession, user_id: uuid.UUID) -> None:
    rows = await ranked_list(session, user_id)
    n = len(rows)
    for row in rows:
        row.score = compute_score(row.rank_position, n)


async def opponent_at(
    session: AsyncSession, user_id: uuid.UUID, index: int
) -> UserPerfume | None:
    """The user's tried perfume at 0-based position `index` in their ranking."""
    result = await session.scalars(
        select(UserPerfume)
        .where(UserPerfume.user_id == user_id, UserPerfume.status == "tried")
        .order_by(UserPerfume.rank_position)
        .offset(index)
        .limit(1)
    )
    return result.first()


async def insert_ranked(
    session: AsyncSession,
    user_id: uuid.UUID,
    perfume_id: uuid.UUID,
    rank_position: int,
) -> UserPerfume:
    """Insert at rank_position, shifting lower entries down, and rescore.

    A want-list row for the same perfume is upgraded in place (keeps id, created_at, review).
    """
    await session.execute(
        update(UserPerfume)
        .where(
            UserPerfume.user_id == user_id,
            UserPerfume.status == "tried",
            UserPerfume.rank_position >= rank_position,
        )
        .values(rank_position=UserPerfume.rank_position + 1)
    )
    row = await session.scalar(
        select(UserPerfume).where(
            UserPerfume.user_id == user_id, UserPerfume.perfume_id == perfume_id
        )
    )
    if row is None:
        row = UserPerfume(user_id=user_id, perfume_id=perfume_id)
        session.add(row)
    row.status, row.rank_position = "tried", rank_position
    await session.flush()
    await recompute_scores(session, user_id)
    session.add(
        FeedEvent(
            user_id=user_id,
            type="ranked",
            perfume_id=perfume_id,
            payload={"rank_position": rank_position, "score": float(row.score)},
        )
    )
    return row


async def remove_ranked(
    session: AsyncSession, user_id: uuid.UUID, row: UserPerfume
) -> None:
    """Remove an entry; close the gap and rescore if it was ranked."""
    was_tried = row.status == "tried"
    position = row.rank_position
    await session.delete(row)
    await session.flush()
    if was_tried and position is not None:
        await session.execute(
            update(UserPerfume)
            .where(
                UserPerfume.user_id == user_id,
                UserPerfume.status == "tried",
                UserPerfume.rank_position > position,
            )
            .values(rank_position=UserPerfume.rank_position - 1)
        )
        await recompute_scores(session, user_id)


async def start_ranking(
    session: AsyncSession, user_id: uuid.UUID, perfume_id: uuid.UUID
) -> tuple[RankSession | None, UserPerfume | None]:
    """Begin the tried flow. Returns (session, None) when comparisons are
    needed, or (None, row) when the list was empty and the perfume was
    inserted directly at position 1."""
    n = len(await ranked_list(session, user_id))
    if n == 0:
        row = await insert_ranked(session, user_id, perfume_id, 1)
        return None, row
    rank_session = RankSession(user_id=user_id, perfume_id=perfume_id, lo=0, hi=n)
    session.add(rank_session)
    await session.flush()
    return rank_session, None


async def current_comparison(
    session: AsyncSession, rank_session: RankSession
) -> tuple[Perfume, Perfume]:
    """The pair to show next: (new perfume, opponent at mid)."""
    new_perfume = await session.get(Perfume, rank_session.perfume_id)
    mid = midpoint(rank_session.lo, rank_session.hi)
    opponent = await opponent_at(session, rank_session.user_id, mid)
    return new_perfume, opponent.perfume


async def answer(
    session: AsyncSession, rank_session: RankSession, winner_id: uuid.UUID
) -> UserPerfume | None:
    """Record one comparison answer. Returns the inserted row when the
    search converges, else None (more comparisons needed)."""
    mid = midpoint(rank_session.lo, rank_session.hi)
    opponent = await opponent_at(session, rank_session.user_id, mid)
    new_id = rank_session.perfume_id
    if winner_id not in (new_id, opponent.perfume_id):
        raise ValueError("winner_id is not part of the current comparison")

    new_wins = winner_id == new_id
    loser_id = opponent.perfume_id if new_wins else new_id
    session.add(
        Comparison(
            user_id=rank_session.user_id,
            winner_id=winner_id,
            loser_id=loser_id,
            session_id=rank_session.id,
        )
    )
    rank_session.lo, rank_session.hi = advance(rank_session.lo, rank_session.hi, new_wins)

    if not is_done(rank_session.lo, rank_session.hi):
        return None

    row = await insert_ranked(
        session, rank_session.user_id, new_id, final_position(rank_session.lo)
    )
    rank_session.completed_at = utcnow()
    return row


async def perfume_stats(
    session: AsyncSession, perfume_id: uuid.UUID
) -> tuple[int, float | None]:
    """(count of users who tried it, average score across users)."""
    tried_count, avg_score = (
        await session.execute(
            select(func.count(), func.avg(UserPerfume.score)).where(
                UserPerfume.perfume_id == perfume_id, UserPerfume.status == "tried"
            )
        )
    ).one()
    return tried_count, round(float(avg_score), 1) if avg_score is not None else None
