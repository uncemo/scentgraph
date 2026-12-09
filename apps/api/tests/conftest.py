import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.auth import get_current_user, get_optional_user
from app.db import get_db
from app.main import app
from app.models import Base, House, Note, Perfume, PerfumeNote, Profile
from app.routers import discover, lists

USER_ID = uuid.uuid4()
OTHER_USER_ID = uuid.uuid4()


@pytest.fixture(autouse=True)
def _fresh_caches():
    discover.reset_cache()
    lists.reset_cache()
    yield
    discover.reset_cache()
    lists.reset_cache()


@pytest.fixture
async def db_session():
    engine = create_async_engine(
        "sqlite+aiosqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    async with session_factory() as session:
        yield session
    await engine.dispose()


@pytest.fixture
async def seeded(db_session):
    """Two profiles, one house, five perfumes (Perfume 0..4, years 2020..2024)."""
    db_session.add(Profile(id=USER_ID, username="doruk", display_name="Doruk Y"))
    db_session.add(Profile(id=OTHER_USER_ID, username="friend", display_name="A Friend"))
    house = House(name="Test House", slug="test-house")
    db_session.add(house)
    await db_session.flush()
    accords = [["woody", "amber"], ["woody", "citrus"], ["floral"], ["citrus", "fresh spicy"], ["woody"]]
    perfumes = [
        Perfume(
            house_id=house.id,
            name=f"Perfume {i}",
            year=2020 + i,
            concentration="EDP" if i % 2 == 0 else "EDT",
            gender="unisex" if i < 3 else "masculine",
            accords=accords[i],
            rating=3.5 + i / 10,
            rating_count=100 * (5 - i),
            search_name=f"test house perfume {i}",
        )
        for i in range(5)
    ]
    db_session.add_all(perfumes)
    await db_session.commit()
    return {"house": house, "perfumes": perfumes}


@pytest.fixture
async def catalogue(seeded, db_session):
    """A second house with accented names, notes and links, on top of `seeded`."""
    house = House(name="Été Libre", slug="ete-libre")
    db_session.add(house)
    await db_session.flush()
    ete = Perfume(
        house_id=house.id, name="Été Sauvage", year=2019, gender="feminine", concentration="Extrait",
        accords=["citrus", "woody"], rating=4.2, rating_count=40, search_name="ete libre ete sauvage",
        description="Summer in a bottle.",
    )
    nuit = Perfume(
        house_id=house.id, name="Nuit Rouge", year=2022, gender="unisex",
        accords=["amber", "rose"], rating=4.6, rating_count=800, search_name="ete libre nuit rouge",
    )
    db_session.add_all([ete, nuit])
    bergamot, musk, rose = Note(name="bergamot", family="citrus"), Note(name="musk", family="musky"), Note(name="rose", family="floral")
    db_session.add_all([bergamot, musk, rose])
    await db_session.flush()
    p = seeded["perfumes"]
    links = [
        (p[0].id, bergamot.id, "top"), (p[0].id, musk.id, "base"),
        (p[1].id, bergamot.id, "top"),
        (ete.id, bergamot.id, "top"), (ete.id, musk.id, "base"),
        (nuit.id, rose.id, "heart"),
    ]
    db_session.add_all([PerfumeNote(perfume_id=a, note_id=b, position=c) for a, b, c in links])
    bergamot.perfume_count, musk.perfume_count, rose.perfume_count = 3, 2, 1
    seeded["house"].perfume_count, house.perfume_count = 5, 2
    await db_session.commit()
    return {**seeded, "house2": house, "ete": ete, "nuit": nuit, "notes": {"bergamot": bergamot, "musk": musk, "rose": rose}}


def _client_for(db_session, user_id):
    app.dependency_overrides[get_db] = lambda: db_session
    if user_id is not None:
        app.dependency_overrides[get_current_user] = lambda: user_id
        app.dependency_overrides[get_optional_user] = lambda: user_id
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


@pytest.fixture
async def client(db_session):
    """Authenticated client acting as USER_ID."""
    async with _client_for(db_session, USER_ID) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
async def anon_client(db_session):
    """Client with the real auth dependencies (no override)."""
    async with _client_for(db_session, None) as c:
        yield c
    app.dependency_overrides.clear()
