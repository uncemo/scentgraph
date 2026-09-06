# ScentGraph

A mobile app for ranking and discovering fragrances. Mark perfumes as **Tried** or **Want**; new Tried perfumes are slotted into your personal ranked list through quick pairwise comparisons ("Which do you prefer — A or B?"). Every comparison is stored — that preference data is the long-term asset.

## Stack

| Layer | Choice |
|---|---|
| Mobile app | React Native + Expo (SDK 56), Expo Router, TypeScript |
| Backend API | Python 3.12, FastAPI, SQLAlchemy 2.x (async), Pydantic v2 |
| Database + Auth | Supabase (Postgres, Frankfurt EU) — Supabase Auth issues JWTs |

The mobile app uses Supabase **only for auth**; all data reads/writes go through the FastAPI backend.

## Repo layout

```
apps/
  mobile/        # Expo app
  api/           # FastAPI app
supabase/
  migrations/    # SQL migrations (source of truth for schema)
docs/
  project-context.md
  task-board.md
```

## Running locally

**Database (one-time):** in the Supabase dashboard SQL editor, run `supabase/migrations/0001_init.sql`, then `supabase/seed.sql`.

**API** (`apps/api`):

```bash
cd apps/api
python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
cp .env.example .env    # fill in DATABASE_URL and SUPABASE_JWT_SECRET
.venv/bin/uvicorn app.main:app --reload    # http://127.0.0.1:8000, docs at /docs
.venv/bin/pytest        # run tests
```

**Mobile** (`apps/mobile`):

```bash
cd apps/mobile
npm install
cp .env.example .env    # fill in Supabase URL + anon key
npx expo start          # press i for iOS simulator, or scan the QR with Expo Go
```
