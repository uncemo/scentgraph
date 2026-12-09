import socket
from collections.abc import AsyncIterator

import asyncpg
from sqlalchemy import event
from sqlalchemy.exc import DBAPIError, InterfaceError, OperationalError
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.config import get_settings

# pg_trgm's default (0.6) misses one-letter typos in short words ("savage" vs "sauvage" = 0.5).
# 0.5 keeps candidate sets small on 57k rows (measured 2026-12-09) while catching those.
WORD_SIMILARITY_THRESHOLD = 0.5


def configure_engine(engine: AsyncEngine) -> AsyncEngine:
    """Per-connection session settings. Safe behind Supabase's session pooler (connections are pinned)."""
    if engine.dialect.name != "postgresql":
        return engine

    @event.listens_for(engine.sync_engine, "connect")
    def _set_session_settings(dbapi_connection, _record):
        dbapi_connection.run_async(
            lambda conn: conn.execute(
                f"set pg_trgm.word_similarity_threshold = {WORD_SIMILARITY_THRESHOLD}"
            )
        )

    return engine


engine = configure_engine(create_async_engine(get_settings().database_url, pool_pre_ping=True))
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_db() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session


# Raised when Postgres is down, paused, unresolvable, or refusing connections. asyncpg surfaces
# connection failures as plain OSError subclasses (ConnectionRefusedError, socket.gaierror) or
# a bare OSError("Multiple exceptions: ..."), which SQLAlchemy does not wrap, hence the mix of
# SQLAlchemy and OS-level classes. The app registers a 503 handler for each of these.
CONNECTION_ERRORS: tuple[type[Exception], ...] = (
    DBAPIError,
    asyncpg.PostgresConnectionError,
    asyncpg.InterfaceError,
    OSError,
    TimeoutError,
)


def is_connection_error(exc: BaseException) -> bool:
    if isinstance(exc, DBAPIError):
        return exc.connection_invalidated or isinstance(exc, (OperationalError, InterfaceError))
    if isinstance(exc, (asyncpg.PostgresConnectionError, asyncpg.InterfaceError)):
        return True
    if isinstance(exc, (ConnectionError, socket.gaierror, TimeoutError)):
        return True
    return type(exc) is OSError and "connect" in str(exc).lower()
