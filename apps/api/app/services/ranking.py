"""Pairwise-insertion ranking with sentiment buckets (Beli model).

A user's tried perfumes form one ordered list (rank_position 1 = best) split into three
contiguous buckets: all 'liked' positions < all 'fine' < all 'disliked'. A new tried perfume
is slotted into its bucket via binary search: the search bounds (lo, hi) are indexes *within
the bucket* and live in a rank_sessions row, each answer narrows them and is stored
permanently in comparisons, and when lo == hi the perfume is inserted at the bucket's start
plus lo. Scores map evenly into the bucket's range (liked 10.0→7.0, fine 6.9→4.0, disliked
3.9→0.0), so a disliked perfume can never outscore a liked one.

The pure bound arithmetic is kept free of I/O so it can be unit-tested.
"""

import uuid
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Comparison, FeedEvent, Perfume, RankSession, UserPerfume
from app.models.base import utcnow

SENTIMENTS = ("liked", "fine", "disliked")  # best bucket first
DEFAULT_SENTIMENT = "liked"
# (top, bottom) of each bucket's score range.
SCORE_RANGES: dict[str, tuple[Decimal, Decimal]] = {
    "liked": (Decimal("10.0"), Decimal("7.0")),
    "fine": (Decimal("6.9"), Decimal("4.0")),
    "disliked": (Decimal("3.9"), Decimal("0.0")),
}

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
    """1-based position inside the bucket once the search has converged."""
    return lo + 1


def normalise_sentiment(value: str | None) -> str:
    """Rows and sessions from before the sentiment migration count as 'liked'."""
    return value if value in SENTIMENTS else DEFAULT_SENTIMENT


def higher_buckets(sentiment: str) -> tuple[str, ...]:
    """Buckets that sit above `sentiment` in the list."""
    return SENTIMENTS[: SENTIMENTS.index(normalise_sentiment(sentiment))]


def compute_score(position_in_bucket: int, bucket_size: int, sentiment: str) -> Decimal:
    """Score within the bucket's range; position 1 is always the top of the range.

    Steps of range/size, so the bottom of the range is approached but only reached by the
    last of a large bucket: liked (10→7) with 3 perfumes scores 10.0 / 9.0 / 8.0.
    """
    top, bottom = SCORE_RANGES[normalise_sentiment(sentiment)]
    step = (top - bottom) / bucket_size
    return (top - (position_in_bucket - 1) * step).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)


# --- DB operations -----------------------------------------------------------


def _sentiment_col():
    return func.coalesce(UserPerfume.sentiment, DEFAULT_SENTIMENT)


def _tried(user_id: uuid.UUID):
    return select(UserPerfume).where(UserPerfume.user_id == user_id, UserPerfume.status == "tried")


async def ranked_list(session: AsyncSession, user_id: uuid.UUID) -> list[UserPerfume]:
    result = await session.scalars(_tried(user_id).order_by(UserPerfume.rank_position))
    return list(result)


async def bucket_size(session: AsyncSession, user_id: uuid.UUID, sentiment: str) -> int:
    stmt = select(func.count()).select_from(
        _tried(user_id).where(_sentiment_col() == normalise_sentiment(sentiment)).subquery()
    )
    return await session.scalar(stmt) or 0


async def bucket_start(session: AsyncSession, user_id: uuid.UUID, sentiment: str) -> int:
    """1-based rank_position of the first slot in the bucket (= rows in higher buckets + 1)."""
    above = higher_buckets(sentiment)
    if not above:
        return 1
    stmt = select(func.count()).select_from(
        _tried(user_id).where(_sentiment_col().in_(above)).subquery()
    )
    return (await session.scalar(stmt) or 0) + 1


async def recompute_scores(session: AsyncSession, user_id: uuid.UUID) -> None:
    rows = await ranked_list(session, user_id)
    for sentiment in SENTIMENTS:
        bucket = [r for r in rows if normalise_sentiment(r.sentiment) == sentiment]
        for i, row in enumerate(bucket, start=1):
            row.sentiment = sentiment
            row.score = compute_score(i, len(bucket), sentiment)


async def opponent_at(
    session: AsyncSession, user_id: uuid.UUID, sentiment: str, index: int
) -> UserPerfume | None:
    """The user's tried perfume at 0-based `index` within the sentiment bucket."""
    result = await session.scalars(
        _tried(user_id)
        .where(_sentiment_col() == normalise_sentiment(sentiment))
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
    sentiment: str,
) -> UserPerfume:
    """Insert at rank_position, shifting lower entries down, and rescore.

    A want-list row for the same perfume is upgraded in place (keeps id, created_at, review).
    """
    sentiment = normalise_sentiment(sentiment)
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
    row.status, row.rank_position, row.sentiment = "tried", rank_position, sentiment
    await session.flush()
    await recompute_scores(session, user_id)
    session.add(
        FeedEvent(
            user_id=user_id,
            type="ranked",
            perfume_id=perfume_id,
            payload={
                "rank_position": rank_position,
                "score": float(row.score),
                "sentiment": sentiment,
            },
        )
    )
    return row


async def _close_gap(session: AsyncSession, user_id: uuid.UUID, position: int) -> None:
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


async def remove_ranked(
    session: AsyncSession, user_id: uuid.UUID, row: UserPerfume
) -> None:
    """Remove an entry; close the gap and rescore if it was ranked."""
    was_tried = row.status == "tried"
    position = row.rank_position
    await session.delete(row)
    await session.flush()
    if was_tried and position is not None:
        await _close_gap(session, user_id, position)


async def unrank(session: AsyncSession, user_id: uuid.UUID, row: UserPerfume, sentiment: str) -> None:
    """Take a tried row out of the list ahead of re-ranking it in another bucket.

    The row survives as a want-list entry carrying the new sentiment, so its id, created_at
    and review are kept when the new rank session upgrades it back in place.
    """
    position = row.rank_position
    row.status, row.rank_position, row.score = "want", None, None
    row.sentiment = normalise_sentiment(sentiment)
    await session.flush()
    if position is not None:
        await _close_gap(session, user_id, position)


async def start_ranking(
    session: AsyncSession, user_id: uuid.UUID, perfume_id: uuid.UUID, sentiment: str
) -> tuple[RankSession | None, UserPerfume | None]:
    """Begin the tried flow. Returns (session, None) when comparisons are
    needed, or (None, row) when the bucket was empty and the perfume was
    inserted directly at the bucket's start."""
    sentiment = normalise_sentiment(sentiment)
    n = await bucket_size(session, user_id, sentiment)
    if n == 0:
        position = await bucket_start(session, user_id, sentiment)
        row = await insert_ranked(session, user_id, perfume_id, position, sentiment)
        return None, row
    rank_session = RankSession(
        user_id=user_id, perfume_id=perfume_id, lo=0, hi=n, sentiment=sentiment
    )
    session.add(rank_session)
    await session.flush()
    return rank_session, None


async def current_comparison(
    session: AsyncSession, rank_session: RankSession
) -> tuple[Perfume, Perfume]:
    """The pair to show next: (new perfume, opponent at mid)."""
    new_perfume = await session.get(Perfume, rank_session.perfume_id)
    mid = midpoint(rank_session.lo, rank_session.hi)
    opponent = await opponent_at(session, rank_session.user_id, rank_session.sentiment, mid)
    return new_perfume, opponent.perfume


async def _finish(session: AsyncSession, rank_session: RankSession) -> UserPerfume:
    sentiment = normalise_sentiment(rank_session.sentiment)
    start = await bucket_start(session, rank_session.user_id, sentiment)
    row = await insert_ranked(
        session,
        rank_session.user_id,
        rank_session.perfume_id,
        start + rank_session.lo,
        sentiment,
    )
    rank_session.completed_at = utcnow()
    return row


async def answer(
    session: AsyncSession, rank_session: RankSession, winner_id: uuid.UUID
) -> UserPerfume | None:
    """Record one comparison answer. Returns the inserted row when the
    search converges, else None (more comparisons needed)."""
    mid = midpoint(rank_session.lo, rank_session.hi)
    opponent = await opponent_at(session, rank_session.user_id, rank_session.sentiment, mid)
    new_id = rank_session.perfume_id
    if opponent is None or winner_id not in (new_id, opponent.perfume_id):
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
    return await _finish(session, rank_session)


async def too_tough(session: AsyncSession, rank_session: RankSession) -> UserPerfume:
    """"Too tough to call": end the search at the midpoint of the current bounds."""
    mid = midpoint(rank_session.lo, rank_session.hi)
    rank_session.lo = rank_session.hi = mid
    return await _finish(session, rank_session)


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
