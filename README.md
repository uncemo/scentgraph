# ScentGraph

A mobile app for ranking and discovering fragrances. Mark perfumes as **Tried** or **Want**; new
Tried perfumes are slotted into your personal ranked list through quick pairwise comparisons
("Which do you prefer — A or B?"). Every comparison is stored — that preference data is the
long-term asset.

This repo is the fresh start for the project as of **2026-10-09**. The v1 code was carried
over from the previous private repo (`scentgraph_solo`); this README records where that work
stands and what still needs doing. Private details (Supabase project ref, test accounts) live
in the gitignored `docs/private/notes.md`, and real credentials only in gitignored `.env` files.

## Stack

| Layer | Choice |
|---|---|
| Mobile app | React Native + Expo (SDK 56), Expo Router, TypeScript |
| Backend API | Python 3.12, FastAPI, SQLAlchemy 2.x (async), Pydantic v2 |
| Database + Auth | Supabase (Postgres, Frankfurt EU) — Supabase Auth issues JWTs |

The mobile app uses Supabase **only for auth**; all data reads/writes go through the FastAPI
backend.

## Current state

### Done

**Database** — `0001_init.sql` migration (all tables, RLS, profile trigger) and a hand-written
seed (10 houses, 59 notes, 50 perfumes, 200 perfume-note links) are applied to the Supabase
project.

**API** — full v1 surface, tested end to end against the real Supabase project with real logins:

- `/health`, `/me` read + update
- `/perfumes` search and detail
- `/me/perfumes` want + tried entry points, duplicate guard (409)
- pairwise ranking engine: `rank_sessions`, `/rank/{session_id}/answer`, score recompute
  (final order matched the answers given, ≤2 comparisons per new perfume)
- reviews, users, follow/unfollow, followers, feed (ranked / reviewed / wanted events)
- JWT verification supports both Supabase token formats: ES256 via the project JWKS (no
  secret needed) with an HS256 fallback for legacy projects
- unit tests for the ranking service plus one integration test per router
- production guardrails: with `ENVIRONMENT=production` the API refuses to start if
  `CORS_ORIGINS` is `*`, `SUPABASE_URL` is empty, or `DATABASE_URL` is the local default
- `Dockerfile` + `railway.json` ready for Railway

**Mobile** — all v1 screens built on an editorial theme:

- auth screens, session persistence, auth gate
- Search, Perfume detail, Rank modal + full Tried flow, My Perfumes, Profile,
  `user/[username]` + follow, Feed
- polish pass: toasts with inline retry, skeleton loaders, pull-to-refresh everywhere,
  search keeps previous results while typing, feed footer spinner while paging, rank modal
  retries the same pair on network failure, safe-area insets

**Environment** — Xcode is installed on the dev Mac (2026-09-17). Local `.env` files for the
API and mobile app are filled in and gitignored.

### Not yet verified

- The mobile app has **never been run in the iOS Simulator against the live API**. All API
  testing so far was done with HTTP calls, and the mobile polish pass was reviewed in code only.
- The app's own sign-up flow has not been tested, because email confirmation is on in Supabase
  and the built-in mailer allows only a few emails per hour.

## Where we left off (2026-10-11)

**Done this session**

- First simulator run. The app launches in Expo Go on an iPhone 17 Pro and the sign-in
  screen renders. Expo had to run on port 8082 because another project held 8081.
- Sign-in first failed because the free-tier Supabase project had been **paused for
  inactivity** (hostname returned NXDOMAIN). Restored from the dashboard; email sign-in from
  the simulator then worked.
- Google sign-in added (code only, untested — see "Google sign-in setup" below).
- Migration `supabase/migrations/0002_oauth_profile_fields.sql` applied.

**Pick up here**

1. If the project was paused again: dashboard → **Restore project**, wait until
   `nslookup <ref>.supabase.co` resolves (ref is in `docs/private/notes.md`).
2. Do the "Google sign-in setup" steps below.
3. Start both halves and walk every screen:
   ```bash
   cd apps/api && .venv/bin/uvicorn app.main:app --reload
   ```
   ```bash
   cd apps/mobile && npx expo start --port 8082   # then press i
   ```
   sign-in (email and Google) → search → detail → tried/rank → my perfumes → profile/follow → feed.
4. Log anything broken in `docs/session-log.md`, fix it, then continue with "Needed updates".

**Housekeeping reminder.** `apps/api/.env`, `apps/mobile/.env` and `docs/private/notes.md` exist
only on the dev Mac. Keep a copy in a password manager so a fresh clone can be made to work.
On the free tier, open the project (or hit the API) at least weekly or Supabase pauses it.

## Google sign-in setup

The app uses Supabase's OAuth flow with PKCE (`apps/mobile/lib/oauth.ts`), so it works in
Expo Go without a native Google module. One-time setup:

1. **Google Cloud Console** → APIs & Services → Credentials → Create credentials →
   OAuth client ID → type **Web application**. Add the authorised redirect URI
   `https://<ref>.supabase.co/auth/v1/callback`. Copy the client ID and client secret.
   (If prompted, configure the OAuth consent screen first: External, app name ScentGraph.)
2. **Supabase** → Authentication → Sign In / Providers → **Google** → enable, paste the client
   ID and secret, save.
3. **Supabase** → Authentication → URL Configuration → **Redirect URLs** → add:
   - `exp://**` (Expo Go during development)
   - `scentgraph://**` (built app; matches `scheme` in `app.json`)
4. Google users get a profile with username `user_<8 chars>` and their Google name as display
   name (after migration 0002). A "choose your username" step after first OAuth sign-in is a
   follow-up task.

## Needed updates

In order of priority:

1. **First simulator run.** Start the API (`uvicorn app.main:app --reload`) and the app
   (`npx expo start`, press `i`), log in with a test account and walk every screen:
   sign-in → search → detail → tried/rank → my perfumes → profile/follow → feed.
   Log any Postgres-only or polish regressions.
2. **Decide on email confirmation for dev.** Either turn off *Confirm email* under
   Authentication → Providers → Email in Supabase, or confirm test users in SQL
   (`update auth.users set email_confirmed_at = now() where email = ...`). Then test sign-up
   from the app.
3. **Deploy the API to Railway** (task 24b). Root directory `apps/api`; variables
   `ENVIRONMENT=production`, `DATABASE_URL` (Supabase **session pooler**, port 5432, with the
   `postgresql+asyncpg://` prefix — the direct host is IPv6-only and Railway has no IPv6
   egress; the transaction pooler on 6543 breaks asyncpg prepared statements), `SUPABASE_URL`,
   `CORS_ORIGINS`. `GET /health` should return `{"status": "ok", "environment": "production"}`.
4. **Mobile dev/prod config** (task 24c). `eas.json` with dev and prod profiles pointing at the
   local vs hosted API.
5. **EAS build → TestFlight** (task 24d). Needs Apple Developer and Expo accounts.
6. **Real mail provider** (task 24e). Re-enable email confirmation with Resend or Postmark
   before launch.
7. **Username picker after Google sign-in.** OAuth users currently get `user_<8 chars>`.
8. **Catalogue growth** (see plan below). Schema additions needed on `perfumes`: `source`,
   `external_id`, `affiliate_url`, `verified`.
9. **Keep docs current** (task 25). This README plus a session log.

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

**Sources deliberately not used**

- *Fragrantica / Parfumo scrapes, including the Kaggle dumps of them.* Their terms forbid it and
  the EU sui generis database right applies to reusers, not just the scraper. This project is
  hosted in Frankfurt.
- *Open Beauty Facts.* Open, but ODbL share-alike could force publishing our own database,
  including the comparison data that is the core asset.

## Running locally

**API** (`apps/api`):

```bash
cd apps/api
python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
cp .env.example .env    # fill in DATABASE_URL and SUPABASE_URL
.venv/bin/uvicorn app.main:app --reload    # http://127.0.0.1:8000, docs at /docs
.venv/bin/pytest
```

**Mobile** (`apps/mobile`):

```bash
cd apps/mobile
npm install
cp .env.example .env    # fill in Supabase URL + publishable key
npx expo start          # press i for iOS simulator
```
