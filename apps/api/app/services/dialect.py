"""The only place that knows whether we are on Postgres or SQLite.

Production is Postgres (pg_trgm, unaccent, text[]). The test suite runs on SQLite, where
these features do not exist, so each helper has a plain fallback that gives the same
*shape* of answer (not the same ranking quality).
"""

from __future__ import annotations

import unicodedata
from collections import Counter
from collections.abc import Sequence
from typing import Any
from uuid import UUID

from sqlalchemy import ColumnElement, Select, String, any_, cast, func, literal, or_, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import House, Perfume, PerfumeNote

# Below this length word-similarity matches almost everything; prefix matching is enough.
MIN_TRIGRAM_LEN = 3


def is_postgres(db: AsyncSession) -> bool:
    return db.get_bind().dialect.name == "postgresql"


def normalise_query(q: str) -> str:
    """lower + strip accents, the Python twin of lower(unaccent(...)) used for search_name."""
    decomposed = unicodedata.normalize("NFKD", q.strip().lower())
    return " ".join("".join(ch for ch in decomposed if not unicodedata.combining(ch)).split())


def _like_escape(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def search_terms(db: AsyncSession, q: str) -> tuple[ColumnElement[bool], list[ColumnElement[Any]]]:
    """(where-clause, relevance order-by terms) for a free-text query."""
    norm = normalise_query(q)
    prefix = Perfume.search_name.like(_like_escape(norm) + "%", escape="\\")
    if not is_postgres(db):
        contains = f"%{_like_escape(norm)}%"
        where = (
            Perfume.search_name.like(contains, escape="\\")
            | Perfume.name.ilike(contains, escape="\\")
            | Perfume.house.has(House.name.ilike(contains, escape="\\"))
        )
        return where, [prefix.desc(), Perfume.name]

    where = prefix
    if len(norm) >= MIN_TRIGRAM_LEN:
        where = where | literal(norm).bool_op("<%")(Perfume.search_name)
    order = [
        prefix.desc(),
        func.word_similarity(norm, Perfume.search_name).desc(),
        func.similarity(Perfume.search_name, norm).desc(),
        Perfume.rating_count.desc().nulls_last(),
    ]
    return where, order


def has_accord(db: AsyncSession, accord: str) -> ColumnElement[bool]:
    accord = accord.strip().lower()
    if is_postgres(db):
        return literal(accord) == any_(Perfume.accords)
    # SQLite stores the list as JSON text: look for the quoted element.
    return cast(Perfume.accords, String).like(f'%"{_like_escape(accord)}"%', escape="\\")


DOMINANT_ACCORDS = 3  # accords are ordered by strength; the first three define the scent


def accord_is_dominant(db: AsyncSession, accord: str) -> ColumnElement[bool]:
    """True when `accord` is among the perfume's first DOMINANT_ACCORDS accords."""
    accord = accord.strip().lower()
    if is_postgres(db):
        # array_position is NULL when absent; coalesce so DESC ordering puts those last.
        return func.coalesce(func.array_position(Perfume.accords, accord) <= DOMINANT_ACCORDS, False)
    return or_(*(func.json_extract(Perfume.accords, f"$[{i}]") == accord for i in range(DOMINANT_ACCORDS)))


async def accord_counts(db: AsyncSession, perfume_ids: Select, limit: int) -> list[tuple[str, int]]:
    """Most frequent accords among the perfumes selected by `perfume_ids` (a select of Perfume.id)."""
    if is_postgres(db):
        accord = func.unnest(Perfume.accords).label("accord")
        inner = select(accord).where(Perfume.id.in_(perfume_ids)).subquery()
        stmt = (
            select(inner.c.accord, func.count())
            .group_by(inner.c.accord)
            .order_by(func.count().desc(), inner.c.accord)
            .limit(limit)
        )
        return [(row[0], row[1]) for row in await db.execute(stmt)]
    rows = await db.scalars(select(Perfume.accords).where(Perfume.id.in_(perfume_ids)))
    counter: Counter[str] = Counter()
    for accords in rows:
        counter.update(accords or [])
    return sorted(counter.items(), key=lambda kv: (-kv[1], kv[0]))[:limit]


# Candidates come from the GIN-indexed `accords @> top-3` containment (a few thousand rows at
# most); shared notes are then counted for those candidates only. Measured 25-50 ms on 57k rows.
_SIMILAR_BY_ACCORDS = """
    with cand as (
      select p.id, p.rating_count,
             cardinality(array(select unnest(p.accords) intersect select unnest(:accords ::text[])))
               as shared_accords
        from perfumes p
       where p.house_id <> :house_id and p.accords @> :top_accords ::text[]
         and p.id <> all (:exclude ::uuid[])
    ),
    sn as (
      select pn.perfume_id, count(distinct pn.note_id) as shared_notes
        from perfume_notes pn join cand c on c.id = pn.perfume_id
       where pn.note_id = any (:note_ids ::uuid[])
       group by pn.perfume_id
    )
    select c.id
      from cand c left join sn on sn.perfume_id = c.id
     order by c.shared_accords desc, coalesce(sn.shared_notes, 0) desc,
              c.rating_count desc nulls last, c.id
     limit :limit
"""

# Fallback for the few perfumes without accords: rank other houses' perfumes by shared notes.
_SIMILAR_BY_NOTES = """
    select p.id
      from perfumes p
      join (
        select pn.perfume_id, count(distinct pn.note_id) as shared_notes
          from perfume_notes pn
         where pn.note_id = any (:note_ids ::uuid[])
         group by pn.perfume_id
      ) sn on sn.perfume_id = p.id
     where p.house_id <> :house_id and p.id <> all (:exclude ::uuid[])
     order by sn.shared_notes desc, p.rating_count desc nulls last, p.id
     limit :limit
"""

TOP_ACCORDS_FOR_SIMILAR = 3


async def similar_perfume_ids(db: AsyncSession, perfume: Perfume, limit: int) -> list[UUID]:
    """Perfumes from other houses ranked by shared accords, then shared notes, then popularity.

    Candidates must contain the target's strongest accords; the containment is relaxed from the
    top 3 to the top 1, then to shared notes, only while fewer than `limit` rows were found, so
    the common case is one indexed query.
    """
    if not is_postgres(db):
        return await _similar_python(db, perfume, limit)
    note_ids = list(
        await db.scalars(
            select(PerfumeNote.note_id).where(PerfumeNote.perfume_id == perfume.id).distinct()
        )
    )
    accords = list(perfume.accords or [])
    found: list[UUID] = []

    async def extend(sql: str, **extra: Any) -> None:
        params = {
            "house_id": perfume.house_id, "note_ids": note_ids,
            "exclude": found, "limit": limit - len(found), **extra,
        }
        found.extend(row[0] for row in await db.execute(text(sql), params))

    for k in range(min(TOP_ACCORDS_FOR_SIMILAR, len(accords)), 0, -1):
        if len(found) >= limit:
            break
        await extend(_SIMILAR_BY_ACCORDS, accords=accords, top_accords=accords[:k])
    if len(found) < limit and note_ids:
        await extend(_SIMILAR_BY_NOTES)
    return found


async def _similar_python(db: AsyncSession, perfume: Perfume, limit: int) -> list[UUID]:
    target_notes = set(
        await db.scalars(select(PerfumeNote.note_id).where(PerfumeNote.perfume_id == perfume.id))
    )
    target_accords = set(perfume.accords or [])
    others = (
        await db.execute(
            select(Perfume.id, Perfume.accords, Perfume.rating_count).where(
                Perfume.house_id != perfume.house_id
            )
        )
    ).all()
    note_rows = await db.execute(
        select(PerfumeNote.perfume_id, func.count(func.distinct(PerfumeNote.note_id)))
        .where(PerfumeNote.note_id.in_(target_notes or [None]))
        .group_by(PerfumeNote.perfume_id)
    )
    shared_notes = dict(note_rows.all())
    scored: list[tuple[int, int, int, UUID]] = []
    for pid, accords, rating_count in others:
        sa = len(target_accords & set(accords or []))
        sn = shared_notes.get(pid, 0)
        if sa or sn:
            scored.append((-sa, -sn, -(rating_count or 0), pid))
    scored.sort(key=lambda row: (row[0], row[1], row[2], str(row[3])))
    return [row[3] for row in scored[:limit]]


def ordered_by_ids(perfumes: Sequence[Perfume], ids: Sequence[UUID]) -> list[Perfume]:
    by_id = {p.id: p for p in perfumes}
    return [by_id[i] for i in ids if i in by_id]


# --- Recommendations ---------------------------------------------------------
# Taste = the accords and notes of the user's best perfumes, weighted by how often each occurs
# among them. Candidates must share at least one preferred accord (GIN-indexed `&&`); they are
# ordered by summed accord weight, then summed note weight, then popularity.
_RECS_SQL = """
    with pref_accords as (select * from unnest(:accords ::text[], :accord_w ::int[]) as t(accord, w)),
    pref_notes as (select * from unnest(:note_ids ::uuid[], :note_w ::int[]) as t(note_id, w)),
    cand as (
      select p.id, p.rating_count,
             (select coalesce(sum(pa.w), 0) from pref_accords pa where pa.accord = any (p.accords))
               as accord_score
        from perfumes p
       where p.accords && :accords ::text[]
         and p.id <> all (:exclude ::uuid[])
    ),
    sn as (
      select pn.perfume_id, sum(pnw.w) as note_score
        from perfume_notes pn
        join pref_notes pnw on pnw.note_id = pn.note_id
        join cand c on c.id = pn.perfume_id
       group by pn.perfume_id
    )
    select c.id
      from cand c left join sn on sn.perfume_id = c.id
     order by c.accord_score desc, coalesce(sn.note_score, 0) desc,
              c.rating_count desc nulls last, c.id
     limit :limit
"""


async def recommend_ids(
    db: AsyncSession,
    accord_weights: dict[str, int],
    note_weights: dict[UUID, int],
    exclude: list[UUID],
    limit: int,
) -> list[UUID]:
    """Perfumes (not in `exclude`) that best match the weighted accords/notes, best first."""
    if not accord_weights:
        return []
    if is_postgres(db):
        params = {
            "accords": list(accord_weights), "accord_w": list(accord_weights.values()),
            "note_ids": list(note_weights), "note_w": list(note_weights.values()),
            "exclude": exclude, "limit": limit,
        }
        return [row[0] for row in await db.execute(text(_RECS_SQL), params)]

    rows = (await db.execute(select(Perfume.id, Perfume.accords, Perfume.rating_count))).all()
    excluded = set(exclude)
    note_rows = await db.execute(
        select(PerfumeNote.perfume_id, PerfumeNote.note_id).where(
            PerfumeNote.note_id.in_(list(note_weights) or [None])
        )
    )
    note_score: Counter[UUID] = Counter()
    for pid, nid in note_rows:
        note_score[pid] += note_weights[nid]
    scored = []
    for pid, accords, rating_count in rows:
        if pid in excluded:
            continue
        accord_score = sum(accord_weights.get(a, 0) for a in accords or [])
        if accord_score:
            scored.append((-accord_score, -note_score[pid], -(rating_count or 0), str(pid), pid))
    scored.sort(key=lambda row: row[:4])
    return [row[4] for row in scored[:limit]]
