import logging
from collections import Counter
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_profile_id, get_current_user
from app.db import get_db
from app.models import FeedEvent, Perfume, PerfumeNote, Profile, UserPerfume
from app.schemas.perfumes import PerfumeOut, RecsOut
from app.schemas.rank import ComparisonPair, RankProgress, UserPerfumeCreate, UserPerfumeUpdate
from app.schemas.users import MyStats, ProfileOut, ProfileUpdate, UserPerfumeOut
from app.services import curation, dialect, ranking
from app.services.catalogue import perfumes_by_ids, popular_order
from app.services.stats import user_stats

log = logging.getLogger(__name__)

RECS_TASTE_SIZE = 10  # the user's best perfumes define their taste
RECS_MAX = 50

router = APIRouter(prefix="/me", tags=["me"], dependencies=[Depends(get_current_profile_id)])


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


@router.get("/stats", response_model=MyStats)
async def my_stats(user_id: UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    return await user_stats(db, user_id)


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


async def _rank_progress(db: AsyncSession, rank_session, row) -> RankProgress:
    """Commit and describe the state after start_ranking / an answer."""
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

    sentiment = body.sentiment
    if sentiment is None:
        # v2 clients do not send one; keep them working until the rank sheet ships.
        log.warning("POST /me/perfumes without sentiment (user %s); defaulting to 'liked'", user_id)
        sentiment = ranking.DEFAULT_SENTIMENT

    rank_session, row = await ranking.start_ranking(db, user_id, body.perfume_id, sentiment)
    return await _rank_progress(db, rank_session, row)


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


@router.patch("/perfumes/{perfume_id}", response_model=RankProgress | UserPerfumeOut)
async def update_perfume(
    perfume_id: UUID,
    body: UserPerfumeUpdate,
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Set the review and/or change the sentiment.

    A changed sentiment takes the perfume out of the ranked list and starts a fresh rank
    session in the new bucket; the response is then a RankProgress (as for POST). Otherwise the
    updated row is returned.
    """
    existing = await db.scalar(
        select(UserPerfume).where(
            UserPerfume.user_id == user_id, UserPerfume.perfume_id == perfume_id
        )
    )
    if existing is None:
        raise HTTPException(404, "Perfume not in your list")

    if "review" in body.model_fields_set:
        existing.review = body.review
        db.add(
            FeedEvent(
                user_id=user_id,
                type="reviewed",
                perfume_id=perfume_id,
                payload={"review": body.review},
            )
        )

    rerank = body.sentiment is not None and (
        existing.status != "tried" or ranking.normalise_sentiment(existing.sentiment) != body.sentiment
    )
    if not rerank:
        await db.commit()
        return UserPerfumeOut.model_validate(existing)

    if existing.status == "tried":
        await ranking.unrank(db, user_id, existing, body.sentiment)
    rank_session, row = await ranking.start_ranking(db, user_id, perfume_id, body.sentiment)
    return await _rank_progress(db, rank_session, row)


@router.get("/recs", response_model=RecsOut)
async def my_recs(
    limit: int = Query(20, ge=1, le=RECS_MAX),
    user_id: UUID = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Perfumes the user has neither tried nor wanted, closest to the accords and notes of
    their top-10 by score; the catalogue's top-rated when nothing is ranked yet."""
    mine = (await db.scalars(select(UserPerfume).where(UserPerfume.user_id == user_id))).all()
    exclude = [row.perfume_id for row in mine]
    top = sorted(
        (r for r in mine if r.status == "tried" and r.score is not None),
        key=lambda r: (-r.score, r.rank_position or 0),
    )[:RECS_TASTE_SIZE]

    ids: list[UUID] = []
    if top:
        accord_weights: Counter[str] = Counter()
        for row in top:
            accord_weights.update(row.perfume.accords or [])
        note_rows = await db.execute(
            select(PerfumeNote.note_id).where(PerfumeNote.perfume_id.in_([r.perfume_id for r in top]))
        )
        note_weights = Counter(nid for (nid,) in note_rows)
        ids = await dialect.recommend_ids(db, dict(accord_weights), dict(note_weights), exclude, limit)
    perfumes = await perfumes_by_ids(db, ids)
    # Pad with the catalogue's top-rated, then the most voted, so the page is full whenever the
    # catalogue allows (a new user sees the top-rated list).
    seen = set(exclude) | {p.id for p in perfumes}
    if len(perfumes) < limit:
        padding = await curation.top_rated(db, limit + len(seen))
        perfumes += [p for p in padding if p.id not in seen][: limit - len(perfumes)]
        seen |= {p.id for p in perfumes}
    if len(perfumes) < limit:
        popular = select(Perfume).order_by(*popular_order()).limit(limit - len(perfumes))
        if seen:
            popular = popular.where(Perfume.id.not_in(seen))
        perfumes += list((await db.scalars(popular)).all())
    return RecsOut(items=[PerfumeOut.model_validate(p) for p in perfumes])
