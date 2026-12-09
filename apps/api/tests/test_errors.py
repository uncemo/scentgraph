import jwt
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app import auth
from app.config import Settings
from app.db import get_db, is_connection_error
from app.main import app


@pytest.fixture
async def unreachable_client():
    """A client whose database is a closed local port."""
    engine = create_async_engine("postgresql+asyncpg://localhost:1/nothing")
    factory = async_sessionmaker(engine, expire_on_commit=False)

    async def _db():
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db] = _db
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()
    await engine.dispose()


async def test_database_down_is_503(unreachable_client):
    resp = await unreachable_client.get("/v1/perfumes", headers={"Origin": "http://localhost:8082"})
    assert resp.status_code == 503
    assert resp.json() == {"detail": "Database unavailable"}
    assert resp.headers.get("access-control-allow-origin")  # handler runs inside CORS


def test_connection_error_classifier():
    assert is_connection_error(ConnectionRefusedError())
    assert is_connection_error(OSError("Multiple exceptions: Connect call failed"))
    assert not is_connection_error(OSError("No space left on device"))
    assert not is_connection_error(ValueError("x"))


def test_production_rejects_tokens_signed_with_dev_secret(monkeypatch):
    settings = Settings(
        _env_file=None,
        environment="production",
        database_url="postgresql+asyncpg://u:p@db.example.com:5432/postgres",
        supabase_url="https://ref.supabase.co",
        cors_origins="",
    )
    monkeypatch.setattr(auth, "get_settings", lambda: settings)
    token = jwt.encode({"sub": "x", "aud": "authenticated"}, auth.DEV_SECRET, algorithm="HS256")
    with pytest.raises(jwt.InvalidTokenError):
        auth.decode_token(token)
