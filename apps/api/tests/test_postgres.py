"""Postgres-only behaviour: trigram search, unaccent, text[] accords, the import script.

Skipped unless TEST_DATABASE_URL is set, e.g.
    createdb scentgraph_test
    TEST_DATABASE_URL=postgresql+asyncpg://localhost:5432/scentgraph_test .venv/bin/python -m pytest tests/test_postgres.py
The database is reset (schemas dropped) and rebuilt from the real migrations + seed each run.
"""

import os
import subprocess
import sys
import uuid
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.auth import get_current_user, get_optional_user
from app.db import configure_engine, get_db
from app.main import app

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not TEST_DATABASE_URL, reason="TEST_DATABASE_URL not set")

API_DIR = Path(__file__).resolve().parents[1]
FIXTURE_DIR = API_DIR / "tests" / "fixtures" / "catalogue"
PG_USER_ID = uuid.uuid4()

sys.path.insert(0, str(API_DIR / "scripts"))


@pytest.fixture(scope="module")
def imported():
    """Fresh schema + seed, then the fixture catalogue imported twice (idempotency)."""
    from import_catalogue import run  # noqa: PLC0415

    import asyncio

    subprocess.run(
        [str(API_DIR / "scripts" / "local_db.sh"), "--reset", "--seed", TEST_DATABASE_URL],
        check=True,
        capture_output=True,
    )
    first = asyncio.run(run(TEST_DATABASE_URL, FIXTURE_DIR, prune=False))
    second = asyncio.run(run(TEST_DATABASE_URL, FIXTURE_DIR, prune=False))
    return first, second


@pytest.fixture
async def pg_session(imported):
    engine = configure_engine(create_async_engine(TEST_DATABASE_URL))
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as session:
        yield session
    await engine.dispose()


@pytest.fixture
async def pg_client(pg_session):
    await pg_session.execute(
        text("insert into auth.users (id, email, raw_user_meta_data) values (:id, 'pg@local.test', '{\"username\": \"pguser\"}') on conflict do nothing"),
        {"id": PG_USER_ID},
    )
    await pg_session.commit()
    app.dependency_overrides[get_db] = lambda: pg_session
    app.dependency_overrides[get_current_user] = lambda: PG_USER_ID
    app.dependency_overrides[get_optional_user] = lambda: PG_USER_ID
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()


def test_import_counts_and_idempotency(imported):
    first, second = imported
    assert first["perfumes_inserted"] == 5          # 7 in file: 1 orphan house, 1 matches seed Sauvage
    assert first["perfumes_updated"] == 1
    assert first["perfumes_unresolved_house"] == 1
    assert first["links_unresolved"] == 1           # unknown note; bad position dropped at read time
    assert first["links_removed_stale"] == 2        # seed Sauvage's hand-written links replaced
    assert first["houses_written"] == 2             # dior already existed with the same name
    assert second["perfumes_inserted"] == 0
    assert second["links_inserted"] == 0 and second["links_removed_stale"] == 0
    assert second["total_perfumes"] == first["total_perfumes"] == 55


async def test_seed_row_keeps_id_and_gains_catalogue_fields(pg_session):
    rows = (await pg_session.execute(text(
        "select p.id, p.source, p.accords, p.search_name, p.rating, h.perfume_count "
        "from perfumes p join houses h on h.id = p.house_id where p.name = 'Sauvage'"
    ))).all()
    assert len(rows) == 1
    _id, source, accords, search_name, rating, house_count = rows[0]
    assert source == "fixture:1" and accords[0] == "fresh spicy" and float(rating) == 4.21
    assert search_name == "dior sauvage"
    assert house_count == 7  # 5 seed + 2 new
    counts = dict((await pg_session.execute(text("select name, perfume_count from notes where name in ('musk','oud','ambroxan')"))).all())
    assert counts == {"musk": 13, "oud": 4, "ambroxan": 3}  # musk counted once per perfume despite two positions
    assert await pg_session.scalar(text("select count(*) from perfumes where name = 'Orphan'")) == 0
    assert await pg_session.scalar(text("select concentration from perfumes where name = 'Nuit Rouge'")) is None


async def test_trigram_and_unaccent_search(pg_client):
    async def names(**params):
        resp = await pg_client.get("/v1/perfumes", params=params)
        assert resp.status_code == 200, resp.text
        return [p["name"] for p in resp.json()["items"]]

    fuzzy = await names(q="savage")                                               # one-letter typo
    assert fuzzy[0] == "Sauvage" and set(fuzzy) == {"Sauvage", "Sauvage Elixir", "Été Sauvage"}
    assert (await names(q="dior sauv"))[0] == "Sauvage"                           # prefix on house + name
    assert (await names(q="Été sauvage"))[0] == "Été Sauvage"                     # accents both sides
    assert (await names(q="ete sauvage"))[0] == "Été Sauvage"
    assert "Dior Homme Intense 2011" in await names(q="homme intense")           # word similarity mid-string
    assert await names(q="zzzzqqq") == []
    assert await names(q="%") == []                                              # wildcards are literal

    assert set(await names(accord="warm spicy")) == {"Sauvage Elixir", "Nuit Rouge"}
    assert set(await names(accord="warm spicy", house="dior")) == {"Sauvage Elixir"}
    assert await names(note="ambroxan", house="dior", sort="name") == ["Sauvage", "Sauvage Elixir"]


async def test_detail_similar_and_discover_on_postgres(pg_client, pg_session):
    sauvage_id = await pg_session.scalar(text("select id from perfumes where name = 'Sauvage'"))
    resp = await pg_client.get(f"/v1/perfumes/{sauvage_id}")
    assert resp.status_code == 200
    body = resp.json()
    assert body["accords"][:2] == ["fresh spicy", "amber"]
    similar = [p["name"] for p in body["similar"]]
    assert similar and all(p["house"]["slug"] != "dior" for p in body["similar"])
    assert similar[0] == "Été Sauvage"  # shares citrus + aromatic accords and bergamot

    resp = await pg_client.get("/v1/discover")
    assert resp.status_code == 200
    accords = [s["accord"] for s in resp.json()["accords"]]
    assert len(accords) == 6 and len(set(accords)) == 6

    resp = await pg_client.get("/v1/me/stats")
    assert resp.status_code == 200
    assert resp.json()["tried"] == 0 and resp.json()["top_accords"] == []
