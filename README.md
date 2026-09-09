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
cp .env.example .env    # fill in DATABASE_URL and SUPABASE_URL (see note on JWT verification below)
.venv/bin/uvicorn app.main:app --reload    # http://127.0.0.1:8000, docs at /docs
.venv/bin/pytest        # run tests
```

**Mobile** (`apps/mobile`):

```bash
cd apps/mobile
npm install
cp .env.example .env    # fill in Supabase URL + anon (or publishable) key
npx expo start          # press i for iOS simulator, or scan the QR with Expo Go
```

**JWT verification.** The API accepts both token formats Supabase issues. Projects on the newer
JWT signing keys issue ES256 tokens, which are verified against the project's public JWKS at
`SUPABASE_URL/auth/v1/.well-known/jwks.json` — no secret needed. Projects still on the legacy
shared secret issue HS256 tokens, verified with `SUPABASE_JWT_SECRET`.

**Email confirmation in dev.** Supabase's built-in mailer is rate-limited to a few emails per
hour. For local testing either disable *Confirm email* under Authentication → Providers → Email,
or confirm test users directly in SQL (`update auth.users set email_confirmed_at = now() where email = ...`).
