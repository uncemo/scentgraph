from functools import lru_cache
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from app.config import get_settings

bearer = HTTPBearer(auto_error=False)

ASYMMETRIC_ALGS = ["ES256", "RS256"]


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
    header = jwt.get_unverified_header(token)
    if header.get("alg") in ASYMMETRIC_ALGS:
        key = _jwks_client().get_signing_key_from_jwt(token).key
        return jwt.decode(token, key, algorithms=ASYMMETRIC_ALGS, audience="authenticated")
    return jwt.decode(
        token,
        get_settings().supabase_jwt_secret,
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
