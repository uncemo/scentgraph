from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.db import CONNECTION_ERRORS, is_connection_error
from app.errors import CatchAllErrors
from app.routers import discover, feed, houses, leaderboard, lists, me, notes, perfumes, rank, users

settings = get_settings()

app = FastAPI(title="ScentGraph API", version="0.1.0")

# Added first so it ends up *inside* CORSMiddleware: its 500/503 responses get CORS headers.
app.add_middleware(CatchAllErrors)

# Auth is a Bearer token, never a cookie, so credentialed CORS is not needed. Keeping it off
# also lets a wildcard origin work in development (browsers reject "*" + credentials).
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

for router in (
    perfumes.router,
    houses.router,
    notes.router,
    discover.router,
    me.router,
    rank.router,
    users.router,
    feed.router,
    leaderboard.router,
    lists.router,
):
    app.include_router(router, prefix="/v1")


async def database_unavailable(request: Request, exc: Exception):
    """A database we cannot reach is a 503, not a 500. Unrelated errors stay a 500."""
    if is_connection_error(exc):
        return JSONResponse({"detail": "Database unavailable"}, status_code=503)
    raise exc


# Registered per class (not for Exception) so the handler runs inside the CORS middleware.
for exc_class in CONNECTION_ERRORS:
    app.add_exception_handler(exc_class, database_unavailable)


@app.get("/health")
async def health():
    return {"status": "ok", "environment": settings.environment}
