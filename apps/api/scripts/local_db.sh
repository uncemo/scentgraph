#!/usr/bin/env bash
# Bring a local Postgres up to the ScentGraph schema.
#
#   scripts/local_db.sh [--seed] [--catalogue] [--reset] [DATABASE_URL]
#
# - Creates the `auth` schema shim Supabase normally provides (auth.users + auth.uid()).
# - Applies supabase/migrations/*.sql in filename order, exactly as written, recording each
#   in public.schema_migrations so re-runs are no-ops (migrations are not idempotent).
# - --seed       loads supabase/seed.sql (idempotent: on conflict do nothing).
# - --catalogue  runs scripts/import_catalogue.py against the same database.
# - --reset      drops and recreates the public + auth schemas first (local only!).
#
# DATABASE_URL defaults to $DATABASE_URL, then postgresql://localhost:5432/scentgraph.
# Accepts the SQLAlchemy form (postgresql+asyncpg://...) and strips the driver for psql.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
MIGRATIONS="$ROOT/supabase/migrations"
SEED_FILE="$ROOT/supabase/seed.sql"

SEED=0; CATALOGUE=0; RESET=0; URL=""
for arg in "$@"; do
  case "$arg" in
    --seed) SEED=1 ;;
    --catalogue) CATALOGUE=1 ;;
    --reset) RESET=1 ;;
    -h|--help) sed -n '2,15p' "$0"; exit 0 ;;
    *) URL="$arg" ;;
  esac
done
URL="${URL:-${DATABASE_URL:-postgresql://localhost:5432/scentgraph}}"
PSQL_URL="${URL/postgresql+asyncpg:/postgresql:}"

PSQL="${PSQL:-$(command -v psql || echo /opt/homebrew/opt/postgresql@17/bin/psql)}"
run_sql() { "$PSQL" "$PSQL_URL" -v ON_ERROR_STOP=1 -q "$@"; }

if [[ "$RESET" == 1 ]]; then
  case "$PSQL_URL" in
    *localhost*|*127.0.0.1*) ;;
    *) echo "refusing --reset on a non-local database: $PSQL_URL" >&2; exit 1 ;;
  esac
  echo "resetting schemas public + auth"
  run_sql -c "drop schema if exists public cascade; drop schema if exists auth cascade; create schema public;"
fi

echo "auth shim"
run_sql <<'SQL'
create schema if not exists auth;
create table if not exists auth.users (
  id                 uuid primary key default gen_random_uuid(),
  email              text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at         timestamptz not null default now()
);
-- Supabase's auth.uid() reads the JWT claim; locally there is no JWT, so it reads a setting.
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table if not exists public.schema_migrations (
  filename   text primary key,
  applied_at timestamptz not null default now()
);
SQL

for file in "$MIGRATIONS"/*.sql; do
  name="$(basename "$file")"
  applied="$(run_sql -tA -c "select 1 from public.schema_migrations where filename = '$name'")"
  if [[ "$applied" == "1" ]]; then
    echo "skip  $name"
    continue
  fi
  echo "apply $name"
  run_sql -1 -f "$file" -c "insert into public.schema_migrations (filename) values ('$name')"
done

if [[ "$SEED" == 1 ]]; then
  echo "seed  $(basename "$SEED_FILE")"
  run_sql -1 -f "$SEED_FILE"
fi

if [[ "$CATALOGUE" == 1 ]]; then
  PY="$HERE/../.venv/bin/python"; [[ -x "$PY" ]] || PY=python3
  DATABASE_URL="$URL" "$PY" "$HERE/import_catalogue.py"
fi

echo "done: $PSQL_URL"
