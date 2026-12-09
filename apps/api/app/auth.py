from functools import lru_cache
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import get_db

bearer = HTTPBearer(auto_error=False)

ASYMMETRIC_ALGS = ["ES256", "RS256"]
DEV_SECRET = "dev-secret-change-me"


@lru_cache
def _jwks_client() -> PyJWKClient:
    """Supabase publishes its current JWT signing keys here (no API key needed)."""
    base = get_settings().supabase_url.rstrip("/")
    return PyJWKClient(f"{base}/auth/v1/.well-known/jwks.json", cache_keys=True)


def decode_token(token: str) -> dict:
    """Verify a Supabase access token.

    Projects using the newer JWT signing keys issue ES256/RS256 tokens with a
    `kid` header; those are verified against the project's JWKS. Projects still
    on the legacy shared secret issue HS256 tokens, verified with the secret.
    """
    settings = get_settings()
    header = jwt.get_unverified_header(token)
    if header.get("alg") in ASYMMETRIC_ALGS:
        key = _jwks_client().get_signing_key_from_jwt(token).key
        return jwt.decode(token, key, algorithms=ASYMMETRIC_ALGS, audience="authenticated")
    if settings.is_production and settings.supabase_jwt_secret == DEV_SECRET:
        # Anyone can mint a token with the public dev secret; never accept those in production.
        raise jwt.InvalidTokenError("HS256 tokens are not accepted with the development secret")
    return jwt.decode(
        token,
        settings.supabase_jwt_secret,
        algorithms=["HS256"],
        audience="authenticated",
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> UUID:
    """Verify the Supabase access token and return the user's id."""
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    try:
        return UUID(decode_token(credentials.credentials)["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token")


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> UUID | None:
    """Like get_current_user, but anonymous callers get None instead of 401.

    A token that is present but invalid is still rejected, so clients notice expiry.
    """
    if credentials is None:
        return None
    return get_current_user(credentials)


async def get_current_profile_id(
    user_id: UUID = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> UUID:
    """get_current_user, plus a profiles row must exist.

    A valid token for a user whose profile is missing (deleted, or the sign-up trigger did not
    fire) would otherwise surface as a foreign-key violation on the first write.
    """
    from app.models import Profile  # noqa: PLC0415  (models import auth-free modules only)

    if await db.get(Profile, user_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profile not found")
    return user_id
