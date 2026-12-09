import logging
import uuid

import jwt
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app import auth
from app.config import Settings
from app.auth import get_current_user, get_optional_user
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


async def test_unhandled_error_is_json_500_with_cors(db_session, seeded, caplog):
    """A bug in a route must reach the browser as a readable 500, not a CORS failure."""

    def _broken_db():
        raise RuntimeError("boom in a dependency")

    app.dependency_overrides[get_db] = _broken_db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
            with caplog.at_level(logging.ERROR, logger="app.errors"):
                resp = await c.get("/v1/perfumes", headers={"Origin": "http://localhost:8082"})
    finally:
        app.dependency_overrides.clear()
    assert resp.status_code == 500
    assert resp.json() == {"detail": "Internal server error"}
    assert resp.headers.get("access-control-allow-origin")
    record = next(r for r in caplog.records if "Unhandled error" in r.message)
    assert record.exc_info and "boom in a dependency" in record.getMessage() + str(record.exc_info[1])


async def test_valid_token_without_profile_is_404(db_session, seeded):
    """Deleted profile (or sign-up trigger not fired): every `me` write/read says so, no FK crash."""
    ghost = uuid.uuid4()
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: ghost
    app.dependency_overrides[get_optional_user] = lambda: ghost
    perfume_id = str(seeded["perfumes"][0].id)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
            for method, path, body in [
                ("POST", "/v1/me/perfumes", {"perfume_id": perfume_id, "status": "want"}),
                ("POST", "/v1/me/perfumes", {"perfume_id": perfume_id, "status": "tried", "sentiment": "liked"}),
                ("GET", "/v1/me/perfumes", None),
                ("GET", "/v1/me/stats", None),
                ("GET", "/v1/me/recs", None),
                ("GET", "/v1/me", None),
                ("PATCH", "/v1/me", {"bio": "x"}),
                ("POST", f"/v1/rank/{uuid.uuid4()}/answer", {"too_tough": True}),
                ("POST", f"/v1/feed/{uuid.uuid4()}/like", None),
                ("POST", f"/v1/users/{seeded['perfumes'][0].house_id}/follow", None),
            ]:
                resp = await c.request(method, path, json=body)
                assert resp.status_code == 404, (method, path, resp.status_code)
                assert resp.json() == {"detail": "Profile not found"}, (method, path)
            # Public reads still work for the same token
            assert (await c.get("/v1/feed")).status_code == 200
            assert (await c.get(f"/v1/perfumes/{perfume_id}")).status_code == 200
    finally:
        app.dependency_overrides.clear()
