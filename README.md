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

## Last session (2026-09-09)

Two Claude Code sessions ran in parallel: session 1 on the API and database, session 2 on the
mobile app. Details and environment gotchas are in [`docs/session-log.md`](docs/session-log.md).

**Session 1 — database, API, end-to-end (task 4)**
- Migration and seed applied to the Supabase project: 10 houses, 59 notes, 50 perfumes.
- API run against Postgres with real Supabase logins. Search, detail, want, tried + pairwise
  ranking, review, follow, feed all passed. Ranking order matched the answers given.
- Fixed auth: the project issues ES256 tokens, so the API now verifies against the project
  JWKS with an HS256 fallback. The JWT secret env var is no longer required.
- Two throwaway test accounts created directly in `auth.users` (see session log).

**Session 2 — mobile polish pass (task 23, PR #1)**
- Toast provider with error/success variants and inline retry, used across follow, want,
  remove, re-rank and sign-out failures.
- Skeleton loaders that mirror the perfume rows and feed cards instead of spinners.
- Pull-to-refresh on Search, My Perfumes, Feed, Profile, user profile and detail.
- Search keeps previous results while typing; feed shows a footer spinner while paging.
- Rank modal retries the same pair on network failure; already-ranked stays non-retryable.
- Safe-area insets for headers; unused Expo template assets removed.

## To do

Full list in [`docs/task-board.md`](docs/task-board.md). Immediate next steps, in order:

1. Install Xcode and open it once so the iOS Simulator is available.
2. Run the API and the app in the simulator and walk every screen with a test account.
   Log any Postgres-only or polish regressions.
3. Decide on email confirmation for dev (currently on, and the built-in mailer is
   rate-limited) so the app's own sign-up flow can be tested.
4. Task 24: dev/prod environment config and EAS build setup, then TestFlight.
5. Catalogue growth per the plan below (affiliate feeds → LLM-filled notes → user additions).

**JWT verification.** The API accepts both token formats Supabase issues. Projects on the newer
JWT signing keys issue ES256 tokens, which are verified against the project's public JWKS at
`SUPABASE_URL/auth/v1/.well-known/jwks.json` — no secret needed. Projects still on the legacy
shared secret issue HS256 tokens, verified with `SUPABASE_JWT_SECRET`.

**Email confirmation in dev.** Supabase's built-in mailer is rate-limited to a few emails per
hour. For local testing either disable *Confirm email* under Authentication → Providers → Email,
or confirm test users directly in SQL (`update auth.users set email_confirmed_at = now() where email = ...`).

## Deploying the API (Railway)

`apps/api` ships a `Dockerfile` and `railway.json`, so Railway builds and runs it with no
extra setup. One-time steps in the Railway dashboard:

1. New project → Deploy from GitHub repo → pick `uncemo/scentgraph`.
2. In the service settings, set **Root Directory** to `apps/api`. Railway then finds the
   `railway.json` and builds from the Dockerfile.
3. Add the variables under **Variables**:

   | Variable | Value |
   |---|---|
   | `ENVIRONMENT` | `production` |
   | `DATABASE_URL` | the Supabase **session pooler** string (see below) |
   | `SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `CORS_ORIGINS` | empty, or the web build's origin(s) once one exists |

4. Generate a public domain under **Settings → Networking**. `GET /health` should return
   `{"status": "ok", "environment": "production"}`.

**Database URL on a host.** Supabase's direct connection host (`db.<ref>.supabase.co`) is
IPv6-only, and Railway has no IPv6 egress, so it will time out. Use the *session pooler*
string from Project Settings → Database (port 5432, host `aws-0-<region>.pooler.supabase.com`,
user `postgres.<ref>`), with the `postgresql+asyncpg://` prefix. Do not use the transaction
pooler on port 6543; asyncpg's prepared statements break on it.

**Production guardrails.** With `ENVIRONMENT=production` the API refuses to start if
`CORS_ORIGINS` is `*`, `SUPABASE_URL` is empty, or `DATABASE_URL` still points at the local
default. CORS only matters for browsers; the native app sends no Origin header.

## Catalogue data plan (target: 20k+ perfumes)

The seed catalogue is hand-written and tiny. The path to a full catalogue, in order:

1. **Names, images, affiliate links from retailer feeds.** Online perfume retailers give
   approved affiliates a full product feed that is licensed for display (the opposite of
   scraping). FragranceNet (17k+ products, via Rakuten) and FragranceX (15k+, CSV over FTP)
   are the primary sources; Notino / Perfume.com / Sephora feeds can top up. Feeds are
   SKU-level, so bottle sizes must be collapsed into one perfume. The union of a few feeds
   passes 20k distinct perfumes. Affiliate approval takes days and wants a live site or app.
2. **Notes, year, gender from an LLM.** Feeds rarely carry the note pyramid or launch year.
   Run each distinct name through Claude (Batch API, Haiku) with a fixed JSON schema and a
   confidence score; store as `verified = false`.
3. **Cross-check the head.** Verify the top few hundred houses against brand sites and
   Wikidata, since that is where users actually rank.
4. **Users fill the tail.** "Add a perfume" and "suggest an edit" flows with a moderation flag.

Schema additions needed: `source`, `external_id`, `affiliate_url`, `verified` on `perfumes`.

**Sources deliberately not used**

- *Fragrantica / Parfumo scrapes, including the Kaggle dumps of them.* Their terms forbid it and
  the EU sui generis database right applies to reusers, not just the scraper. This project is
  hosted in Frankfurt.
- *Open Beauty Facts.* Open, but ODbL share-alike could force publishing our own database,
  including the comparison data that is the core asset.
