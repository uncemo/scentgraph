#!/usr/bin/env python
"""Bulk-import data/catalogue/*.jsonl into Postgres. Idempotent; safe to re-run.

    DATABASE_URL=postgresql+asyncpg://localhost:5432/scentgraph scripts/import_catalogue.py
    scripts/import_catalogue.py --dir tests/fixtures/catalogue --db postgresql://localhost/scentgraph_test
    scripts/import_catalogue.py --prune     # also delete catalogue perfumes no longer in the files

Input shapes (one JSON object per line):
  houses.jsonl         {name, slug}
  notes.jsonl          {name, family}
  perfumes.jsonl       {house_slug, name, year, concentration, gender, image_url, description,
                        accords: [str], rating, rating_count, source}
  perfume_notes.jsonl  {house_slug, perfume_name, note, position: top|heart|base}

How it works: each file is COPYed into a temp table, then merged with one INSERT ... ON CONFLICT
per table, so 57k perfumes / 500k links take seconds, not minutes. Perfumes are keyed on
(house slug, lower(name)) so the hand-written seed rows keep their ids when names match.
search_name = lower(unaccent(house || ' ' || name)). perfume_notes are synced for every perfume
present in the files (stale links removed, missing added). Nothing referenced by
user_perfumes / comparisons / rank_sessions / feed_events is ever deleted; without --prune no
perfume is deleted at all. houses.perfume_count / notes.perfume_count are refreshed at the end.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import asyncpg

ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DIR = ROOT / "data" / "catalogue"
LOCAL_DB = "postgresql://localhost:5432/scentgraph"

GENDERS = {"masculine", "feminine", "unisex"}
CONCENTRATIONS = {"EDT", "EDP", "Parfum", "Extrait", "Cologne"}
POSITIONS = {"top", "heart", "base"}


def asyncpg_url(url: str) -> str:
    return url.replace("postgresql+asyncpg://", "postgresql://", 1)


def read_jsonl(path: Path) -> Iterator[dict[str, Any]]:
    with path.open(encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                yield json.loads(line)


def clean_text(value: Any) -> str | None:
    if value is None:
        return None
    text = " ".join(str(value).split())
    return text or None


def clean_enum(value: Any, allowed: set[str]) -> str | None:
    return value if value in allowed else None


def clean_accords(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    seen: dict[str, None] = {}
    for item in value:
        text = clean_text(item)
        if text:
            seen.setdefault(text.lower(), None)
    return list(seen)[:8]


def clean_rating(value: Any) -> float | None:
    try:
        rating = float(value)
    except (TypeError, ValueError):
        return None
    return rating if 0 <= rating <= 5 else None


def clean_int(value: Any) -> int | None:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


# --- Row readers (dedupe on the upsert key; the first occurrence wins) --------------------


def house_rows(path: Path) -> list[tuple[str, str]]:
    rows: dict[str, tuple[str, str]] = {}
    for r in read_jsonl(path):
        slug, name = clean_text(r.get("slug")), clean_text(r.get("name"))
        if slug and name:
            rows.setdefault(slug.lower(), (name, slug.lower()))
    return list(rows.values())


def note_rows(path: Path) -> list[tuple[str, str | None]]:
    rows: dict[str, tuple[str, str | None]] = {}
    for r in read_jsonl(path):
        name = clean_text(r.get("name"))
        if name:
            rows.setdefault(name.lower(), (name.lower(), clean_text(r.get("family"))))
    return list(rows.values())


def perfume_rows(path: Path) -> list[tuple]:
    rows: dict[tuple[str, str], tuple] = {}
    for r in read_jsonl(path):
        slug, name = clean_text(r.get("house_slug")), clean_text(r.get("name"))
        if not slug or not name:
            continue
        rows.setdefault(
            (slug.lower(), name.lower()),
            (
                slug.lower(),
                name,
                clean_int(r.get("year")),
                clean_enum(r.get("concentration"), CONCENTRATIONS),
                clean_enum(r.get("gender"), GENDERS),
                clean_text(r.get("image_url")),
                clean_text(r.get("description")),
                clean_accords(r.get("accords")),
                clean_rating(r.get("rating")),
                clean_int(r.get("rating_count")),
                clean_text(r.get("source")),
            ),
        )
    return list(rows.values())


def link_rows(path: Path) -> list[tuple[str, str, str, str]]:
    rows: set[tuple[str, str, str, str]] = set()
    for r in read_jsonl(path):
        slug = clean_text(r.get("house_slug"))
        perfume = clean_text(r.get("perfume_name") or r.get("perfume") or r.get("name"))
        note = clean_text(r.get("note"))
        position = r.get("position")
        if slug and perfume and note and position in POSITIONS:
            rows.add((slug.lower(), perfume.lower(), note.lower(), position))
    return list(rows)


# --- SQL -------------------------------------------------------------------------------

CREATE_TEMP = """
create temp table tmp_houses (name text, slug text) on commit drop;
create temp table tmp_notes (name text, family text) on commit drop;
create temp table tmp_perfumes (
  house_slug text, name text, year int, concentration text, gender text, image_url text,
  description text, accords text[], rating numeric(3,2), rating_count int, source text
) on commit drop;
create temp table tmp_links (house_slug text, perfume_name text, note text, position text) on commit drop;
"""

# A catalogue house whose name is already taken by a house with a different slug would violate
# houses.name's unique constraint; keep the existing row and report the clash.
HOUSE_NAME_CLASHES = """
delete from tmp_houses t using houses h
 where h.name = t.name and h.slug <> t.slug
returning t.slug
"""

UPSERT_HOUSES = """
insert into houses (name, slug)
select name, slug from tmp_houses
on conflict (slug) do update set name = excluded.name
 where houses.name is distinct from excluded.name
"""

UPSERT_NOTES = """
insert into notes (name, family)
select name, family from tmp_notes
on conflict (name) do update set family = coalesce(excluded.family, notes.family)
 where notes.family is distinct from coalesce(excluded.family, notes.family)
"""

# Keyed on (house_id, lower(name)) so seed rows keep their ids. Returns which rows were new.
UPSERT_PERFUMES = """
insert into perfumes (house_id, name, year, concentration, gender, image_url, description,
                      accords, rating, rating_count, source, search_name)
select h.id, t.name, t.year, t.concentration, t.gender, t.image_url, t.description,
       t.accords, t.rating, t.rating_count, t.source,
       lower(unaccent(h.name || ' ' || t.name))
  from tmp_perfumes t
  join houses h on h.slug = t.house_slug
on conflict (house_id, lower(name)) do update set
  name          = excluded.name,
  year          = coalesce(excluded.year, perfumes.year),
  concentration = coalesce(excluded.concentration, perfumes.concentration),
  gender        = coalesce(excluded.gender, perfumes.gender),
  image_url     = coalesce(excluded.image_url, perfumes.image_url),
  description   = coalesce(excluded.description, perfumes.description),
  accords       = case when excluded.accords = '{}' then perfumes.accords else excluded.accords end,
  rating        = coalesce(excluded.rating, perfumes.rating),
  rating_count  = coalesce(excluded.rating_count, perfumes.rating_count),
  source        = coalesce(excluded.source, perfumes.source),
  search_name   = excluded.search_name
returning (xmax = 0) as inserted
"""

UNRESOLVED_HOUSES = "select count(*) from tmp_perfumes t where not exists (select 1 from houses h where h.slug = t.house_slug)"

RESOLVE_LINKS = """
create temp table tmp_links_resolved on commit drop as
select distinct p.id as perfume_id, n.id as note_id, t.position
  from tmp_links t
  join houses h   on h.slug = t.house_slug
  join perfumes p on p.house_id = h.id and lower(p.name) = t.perfume_name
  join notes n    on n.name = t.note
"""

UNRESOLVED_LINKS = "select (select count(*) from tmp_links) - (select count(*) from tmp_links_resolved)"

# Sync links for every perfume the catalogue describes: drop stale, add missing.
DELETE_STALE_LINKS = """
delete from perfume_notes pn
 where pn.perfume_id in (select distinct perfume_id from tmp_links_resolved)
   and not exists (
     select 1 from tmp_links_resolved r
      where r.perfume_id = pn.perfume_id and r.note_id = pn.note_id and r.position = pn.position)
"""

INSERT_LINKS = """
insert into perfume_notes (perfume_id, note_id, position)
select perfume_id, note_id, position from tmp_links_resolved
on conflict do nothing
"""

# Only catalogue-sourced perfumes absent from the files, and never anything a user touched.
PRUNE_PERFUMES = """
delete from perfumes p
 where p.source is not null
   and not exists (
     select 1 from tmp_perfumes t join houses h on h.slug = t.house_slug
      where h.id = p.house_id and lower(t.name) = lower(p.name))
   and not exists (select 1 from user_perfumes up where up.perfume_id = p.id)
   and not exists (select 1 from comparisons c where c.winner_id = p.id or c.loser_id = p.id)
   and not exists (select 1 from rank_sessions rs where rs.perfume_id = p.id)
   and not exists (select 1 from feed_events fe where fe.perfume_id = p.id)
"""

REFRESH_COUNTS = """
select public.refresh_house_counts(array(select id from houses));
select public.refresh_note_counts(array(select id from notes));
"""

TOTALS = """
select (select count(*) from houses), (select count(*) from notes),
       (select count(*) from perfumes), (select count(*) from perfume_notes)
"""


def tag(status: str) -> int:
    """Row count from an asyncpg command tag like 'INSERT 0 57255' or 'DELETE 3'."""
    return int(status.rsplit(" ", 1)[-1])


async def run(db_url: str, directory: Path, prune: bool) -> dict[str, int]:
    started = time.perf_counter()
    houses = house_rows(directory / "houses.jsonl")
    notes = note_rows(directory / "notes.jsonl")
    perfumes = perfume_rows(directory / "perfumes.jsonl")
    links = link_rows(directory / "perfume_notes.jsonl")
    read_s = time.perf_counter() - started

    conn = await asyncpg.connect(asyncpg_url(db_url))
    try:
        async with conn.transaction():
            await conn.execute(CREATE_TEMP)
            await conn.copy_records_to_table("tmp_houses", records=houses)
            await conn.copy_records_to_table("tmp_notes", records=notes)
            await conn.copy_records_to_table("tmp_perfumes", records=perfumes)
            await conn.copy_records_to_table("tmp_links", records=links)

            clashes = await conn.fetch(HOUSE_NAME_CLASHES)
            for row in clashes:
                print(f"  skipped house {row['slug']!r}: name already used by another house", file=sys.stderr)
            houses_written = tag(await conn.execute(UPSERT_HOUSES))
            notes_written = tag(await conn.execute(UPSERT_NOTES))
            perfume_flags = await conn.fetch(UPSERT_PERFUMES)
            unresolved_houses = await conn.fetchval(UNRESOLVED_HOUSES)

            await conn.execute(RESOLVE_LINKS)
            unresolved_links = await conn.fetchval(UNRESOLVED_LINKS)
            stale_links = tag(await conn.execute(DELETE_STALE_LINKS))
            new_links = tag(await conn.execute(INSERT_LINKS))
            pruned = tag(await conn.execute(PRUNE_PERFUMES)) if prune else 0
            await conn.execute(REFRESH_COUNTS)
            totals = await conn.fetchrow(TOTALS)
    finally:
        await conn.close()

    return {
        "houses_in_file": len(houses),
        "houses_written": houses_written,
        "houses_skipped_name_clash": len(clashes),
        "notes_in_file": len(notes),
        "notes_written": notes_written,
        "perfumes_in_file": len(perfumes),
        "perfumes_inserted": sum(1 for r in perfume_flags if r["inserted"]),
        "perfumes_updated": sum(1 for r in perfume_flags if not r["inserted"]),
        "perfumes_unresolved_house": unresolved_houses,
        "perfumes_pruned": pruned,
        "links_in_file": len(links),
        "links_unresolved": unresolved_links,
        "links_removed_stale": stale_links,
        "links_inserted": new_links,
        "total_houses": totals[0],
        "total_notes": totals[1],
        "total_perfumes": totals[2],
        "total_links": totals[3],
        "read_ms": round(read_s * 1000),
        "total_ms": round((time.perf_counter() - started) * 1000),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--dir", type=Path, default=DEFAULT_DIR, help="folder with the four .jsonl files")
    parser.add_argument("--db", default=os.environ.get("DATABASE_URL", LOCAL_DB))
    parser.add_argument("--prune", action="store_true", help="delete unreferenced catalogue perfumes missing from the files")
    args = parser.parse_args()
    for name in ("houses", "notes", "perfumes", "perfume_notes"):
        if not (args.dir / f"{name}.jsonl").exists():
            sys.exit(f"missing {args.dir / name}.jsonl")

    counts = asyncio.run(run(args.db, args.dir, args.prune))
    width = max(len(k) for k in counts)
    for key, value in counts.items():
        print(f"{key:<{width}}  {value:>8,}")


if __name__ == "__main__":
    main()
