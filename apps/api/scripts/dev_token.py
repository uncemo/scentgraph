#!/usr/bin/env python
"""Mint an HS256 dev token for a user id, optionally creating the local user first.

    scripts/dev_token.py <user-uuid>
    scripts/dev_token.py <user-uuid> --create --username alice [--email alice@example.com]
    scripts/dev_token.py --new --username alice          # random uuid

The token is signed with SUPABASE_JWT_SECRET (env, else apps/api/.env, else the dev
default), which is what the API verifies HS256 tokens against in development. Supabase
itself issues ES256 tokens, so this only works against a local or dev API.

--create inserts an auth.users row (the 0001 trigger then creates the profile) when the
user is missing. DATABASE_URL comes from --db, else the environment, else the local default.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import time
import uuid
import warnings
from pathlib import Path

import asyncpg
import jwt

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.config import get_settings  # noqa: E402

warnings.filterwarnings("ignore", message="The HMAC key is")  # dev secret is short on purpose

LOCAL_DB = "postgresql://localhost:5432/scentgraph"


def asyncpg_url(url: str) -> str:
    return url.replace("postgresql+asyncpg://", "postgresql://", 1)


def mint(user_id: uuid.UUID, secret: str, ttl_seconds: int) -> str:
    now = int(time.time())
    claims = {
        "sub": str(user_id),
        "aud": "authenticated",
        "role": "authenticated",
        "iat": now,
        "exp": now + ttl_seconds,
    }
    return jwt.encode(claims, secret, algorithm="HS256")


async def ensure_user(db_url: str, user_id: uuid.UUID, username: str | None, email: str | None) -> bool:
    """Insert auth.users (and, via trigger, profiles) if missing. Returns True when created."""
    conn = await asyncpg.connect(asyncpg_url(db_url))
    try:
        exists = await conn.fetchval("select 1 from auth.users where id = $1", user_id)
        if exists:
            return False
        meta = {"username": username} if username else {}
        await conn.execute(
            "insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3::jsonb)",
            user_id,
            email or f"{username or user_id}@local.test",
            json.dumps(meta),
        )
        return True
    finally:
        await conn.close()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("user_id", nargs="?", help="user uuid (omit with --new)")
    parser.add_argument("--new", action="store_true", help="generate a fresh uuid (implies --create)")
    parser.add_argument("--create", action="store_true", help="insert auth.users + profile if missing")
    parser.add_argument("--username", help="username for the created profile (3-20 chars, lowercase)")
    parser.add_argument("--email")
    parser.add_argument("--db", default=os.environ.get("DATABASE_URL", LOCAL_DB))
    parser.add_argument("--secret", default=os.environ.get("SUPABASE_JWT_SECRET") or get_settings().supabase_jwt_secret)
    parser.add_argument("--ttl", type=int, default=7 * 24 * 3600, help="seconds until expiry (default 7 days)")
    args = parser.parse_args()

    if args.new:
        user_id, args.create = uuid.uuid4(), True
    elif args.user_id:
        user_id = uuid.UUID(args.user_id)
    else:
        parser.error("give a user uuid or --new")

    if args.create:
        created = asyncio.run(ensure_user(args.db, user_id, args.username, args.email))
        print(f"user {user_id} {'created' if created else 'exists'}", file=sys.stderr)

    print(mint(user_id, args.secret, args.ttl))


if __name__ == "__main__":
    main()
