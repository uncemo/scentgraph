import uuid

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.auth import get_current_user
from app.db import get_db
from app.main import app
from app.models import Base, House, Perfume, Profile

USER_ID = uuid.uuid4()
OTHER_USER_ID = uuid.uuid4()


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
    """Two profiles, one house, five perfumes."""
    db_session.add(Profile(id=USER_ID, username="doruk"))
    db_session.add(Profile(id=OTHER_USER_ID, username="friend"))
    house = House(name="Test House", slug="test-house")
    db_session.add(house)
    await db_session.flush()
    perfumes = [
        Perfume(house_id=house.id, name=f"Perfume {i}", year=2020 + i, concentration="EDP")
        for i in range(5)
    ]
    db_session.add_all(perfumes)
    await db_session.commit()
    return {"house": house, "perfumes": perfumes}


@pytest.fixture
async def client(db_session):
    """Authenticated client acting as USER_ID."""
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: USER_ID
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
async def anon_client(db_session):
    """Client with the real auth dependency (no override)."""
    app.dependency_overrides[get_db] = lambda: db_session
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()
