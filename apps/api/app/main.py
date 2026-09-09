from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import feed, me, perfumes, rank, users

settings = get_settings()

app = FastAPI(title="ScentGraph API", version="0.1.0")

# Auth is a Bearer token, never a cookie, so credentialed CORS is not needed. Keeping it off
# also lets a wildcard origin work in development (browsers reject "*" + credentials).
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

for router in (perfumes.router, me.router, rank.router, users.router, feed.router):
    app.include_router(router, prefix="/v1")


@app.get("/health")
async def health():
    return {"status": "ok", "environment": settings.environment}
