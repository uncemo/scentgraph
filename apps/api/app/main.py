from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import feed, me, perfumes, rank, users

app = FastAPI(title="ScentGraph API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (perfumes.router, me.router, rank.router, users.router, feed.router):
    app.include_router(router, prefix="/v1")


@app.get("/health")
async def health():
    return {"status": "ok"}
