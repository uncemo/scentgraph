from functools import lru_cache
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # "development" is permissive (wildcard CORS allowed). "production" refuses unsafe config at startup.
    environment: Literal["development", "production"] = "development"

    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/postgres"
    supabase_jwt_secret: str = "dev-secret-change-me"
    supabase_url: str = ""

    # Comma-separated browser origins allowed to call the API. The native app sends no Origin
    # header, so CORS only matters for the web build and browser tools. Empty = no browser origins.
    cors_origins: str = "*"

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @model_validator(mode="after")
    def _refuse_unsafe_production(self) -> "Settings":
        if not self.is_production:
            return self
        problems = []
        if "*" in self.cors_origin_list:
            problems.append("CORS_ORIGINS must list explicit origins (or be empty), not '*'")
        if not self.supabase_url:
            problems.append("SUPABASE_URL is required")
        if "localhost" in self.database_url or "postgres:postgres@" in self.database_url:
            problems.append("DATABASE_URL still points at the local default")
        if problems:
            raise ValueError("Unsafe production config: " + "; ".join(problems))
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
