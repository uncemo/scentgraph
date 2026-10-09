import pytest

from app.config import Settings

PROD_OK = {
    "environment": "production",
    "database_url": "postgresql+asyncpg://postgres.ref:pw@aws-0-eu-central-1.pooler.supabase.com:5432/postgres",
    "supabase_url": "https://ref.supabase.co",
    "cors_origins": "",
}


def test_development_allows_wildcard_cors():
    s = Settings(_env_file=None, environment="development", cors_origins="*")
    assert s.cors_origin_list == ["*"]


def test_production_accepts_explicit_config():
    s = Settings(_env_file=None, **PROD_OK)
    assert s.is_production
    assert s.cors_origin_list == []


def test_production_accepts_listed_origins():
    s = Settings(_env_file=None, **{**PROD_OK, "cors_origins": "https://scentgraph.app, https://www.scentgraph.app"})
    assert s.cors_origin_list == ["https://scentgraph.app", "https://www.scentgraph.app"]


@pytest.mark.parametrize(
    "override, fragment",
    [
        ({"cors_origins": "*"}, "CORS_ORIGINS"),
        ({"supabase_url": ""}, "SUPABASE_URL"),
        ({"database_url": "postgresql+asyncpg://postgres:postgres@localhost:5432/postgres"}, "DATABASE_URL"),
    ],
)
def test_production_refuses_unsafe_values(override, fragment):
    with pytest.raises(ValueError, match=fragment):
        Settings(_env_file=None, **{**PROD_OK, **override})
