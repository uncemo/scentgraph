# ScentGraph

A mobile app for ranking and discovering fragrances. Mark perfumes as **Tried** or **Want**; new
Tried perfumes are slotted into your personal ranked list through quick pairwise comparisons
("Which do you prefer — A or B?"). Every comparison is stored — that preference data is the
long-term asset.

The UI follows [Beli](https://apps.apple.com/us/app/beli/id1478375386)'s ranking model, applied to
perfume: react first (*I liked it / It was fine / I didn't like it*), then a few pairwise
comparisons place the perfume in your list and give it a score out of 10. A 57k-perfume catalogue,
friends' scores, featured lists, a leaderboard and a feed round it out.

| Feed | Lists | Search | Perfume |
|---|---|---|---|
| ![Feed](docs/screenshots/feed.png) | ![Lists](docs/screenshots/lists.png) | ![Search](docs/screenshots/search.png) | ![Perfume](docs/screenshots/perfume.png) |

**Status (December 2026):** feature-complete for a private beta. API deployed on Railway, mobile
app runs in Expo development builds; not yet on TestFlight. Code is MIT-licensed (see `LICENSE`).
The catalogue data is **not** in this repo and **not** covered by the licence: it is built by
`apps/api/scripts/build_catalogue.py` from the Decant project's Fragrantica-derived dump and is
**facts only** (names, houses, years, notes, accords, aggregate ratings). Descriptions and photos
are not redistributed; the app draws its own bottle illustrations. Provenance and caveats in
`data/catalogue/README.md`; data issues → GitHub issues. Private details
(Supabase project, test accounts) live in the gitignored `docs/private/notes.md`, and real
credentials only in gitignored `.env` files.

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

## Where we left off (2026-12-09, evening — v3 "Beli for perfume")

**Done in the v3 build (lead + api, mobile-foundation, mobile-screens-a, mobile-screens-b agents)**

- **Design**: the app now follows Beli's UI/UX (`docs/design-beli.md`: white surfaces, deep teal
  accent, score rings coloured green/amber/red, underline text tabs, outlined filter pills, list
  rows instead of cards, Beli-style feed cards). Contract: `docs/plan-2026-12-09b.md`.
- **Ranking like Beli**: `How was it?` → *I liked it! / It was fine / I didn't like it* →
  pairwise comparisons inside that bucket with **Too tough to call** → score in the bucket's
  range (liked 7–10, fine 4–6.9, disliked 0–3.9). Migration `0004_beli.sql` (applied to
  Supabase and local), `sentiment` on `user_perfumes`, existing rows backfilled and rescored.
- **API v3**: `/leaderboard` (friends/everyone, own row always present), `/me/recs`,
  `/lists/featured` + `/lists/featured/{slug}` (top-rated, trending, best-<accord>, new-this-year),
  feed likes (`POST/DELETE /feed/{id}/like`) and enriched feed items, `friends` scores on
  `/perfumes/{id}`, `/users/{username}/stats`, `PATCH /me/perfumes/{id}` with `sentiment`,
  JSON 500s that keep CORS headers, 404 `Profile not found` for valid tokens without a profile.
  62 tests (+6 Postgres-only).
- **Mobile v3**: five tabs **Feed · Lists · Search · Leaderboard · Profile**; Feed with featured
  lists carousel, teal action pills and likeable cards; Lists with Tried / Want to try / Recs;
  Search with recent searches, filter pills and trending/top-rated rows; perfume page with
  three score rings (you / friends / community), "Your take" block, friends' notes; house page;
  leaderboard; profile with stats row, scent profile and leaderboard rank; onboarding and auth
  restyled. VERIFY.md: screens-a 41 ✅ / 6 ◻, screens-b 23 ✅ / 7 ◻, 0 ❌. Screenshot-checked
  on the iPhone 17 Pro simulator (Expo Go) against Supabase.
- **Env files**: `apps/api/.env` = Supabase, `apps/api/.env.local` = local Postgres mirror.
  Run the dev API with `--env-file .env` when the mobile app (Supabase Auth) talks to it.

**Pick up here**

1. ~~Railway deploy~~ done 2026-12-09 — API live at `https://api-production-f2bb0.up.railway.app`.
2. Real device: Continue with Google, haptics, keyboard, pull-to-refresh (VERIFY.md ◻ items).
4. Sign in with Apple: install the latest EAS development build on the simulator
   (`eas build:run -p ios --latest`), sign the simulator into an Apple ID, tap *Sign in with
   Apple*. For devices/TestFlight, enable the capability on the App ID first (see below).

## Where we left off (2026-12-09, midday — v2)

**Done today (multi-agent build: data, api, mobile specialists + lead)**

- **Catalogue: 57,262 perfumes / 3,889 houses / 1,668 notes / 503k note links** imported into
  Supabase. Built by `apps/api/scripts/build_catalogue.py` from the Decant project's public
  Fragrantica-derived dump (provenance + caveats in `data/catalogue/README.md`; the JSONL is
  gitignored, regenerate with the command there). **2026-12-09 (night): catalogue reduced to facts
  only** — descriptions and image URLs nulled in Supabase, local Postgres and the JSONL; the build
  script drops them by default (`--include-prose-and-images` opt-in).
- **API v2** (`supabase/migrations/0003_catalogue.sql`, applied): paged `/perfumes` with trigram
  search + filters (house, note, accord, gender, concentration, year) + sorts, `/perfumes/{id}`
  with stats/similar/me, `/houses`, `/houses/{slug}`, `/notes`, `/discover` (cached), `/users?q`
  (suggestions when empty), `/me/stats`, 503 on DB loss, want→tried upgrade in place. 41 tests
  (+4 Postgres-only). Search p95 17 ms server-side on 57k rows; ~130–350 ms from a laptop.
- **Mobile v2**: light/dark theme tokens, Explore (discover carousels, filters sheet, infinite
  scroll), redesigned detail/house/rank/my-perfumes/feed/profile/user screens, people search,
  onboarding, settings, PKCE S256 via WebCrypto polyfill. 47 checklist items verified in the web
  harness (`apps/mobile/VERIFY.md`); boots in the simulator.
- **Local dev without Supabase**: Postgres 17 via Homebrew, `apps/api/scripts/local_db.sh`,
  `scripts/dev_token.py`. See "Running locally".
- **CI**: `.github/workflows/ci.yml` runs pytest + tsc on push (green).
- **EAS**: `expo-dev-client`, bundle id `com.uncemo.scentgraph`, Supabase public vars registered
  as EAS environment variables for development/preview/production.
- Supabase free tier allows 2 active projects per owner: **knowledge app was paused** (owner's
  decision) so ScentGraph could be resumed. Resume it again from the dashboard when needed.

**Pick up here**

1. `curl -s https://<ref>.supabase.co/auth/v1/health -H "apikey: $EXPO_PUBLIC_SUPABASE_ANON_KEY"`
   (free tier pauses after ~7 idle days; restore from the dashboard).
2. Start both halves (`apps/api`: `.venv/bin/uvicorn app.main:app --reload`; `apps/mobile`:
   `npx expo start --port 8082`, press `i`).
3. ~~Railway deploy~~ — done 2026-12-09 (see "Needed updates" item 3).
4. On a real device: Continue with Google, haptics, keyboard avoidance (VERIFY.md ◻ items).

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

   Supabase rejects redirect URLs whose host is an **IP address** (it silently falls back to
   the Site URL), and Expo Go builds its redirect from the Mac's LAN IP. `lib/oauth.ts`
   therefore rewrites `exp://<ip>:<port>/…` to `exp://localhost:<port>/…` before calling
   Supabase; the iOS auth sheet matches on the scheme only, so this is safe. Don't "fix" it by
   adding IP patterns to the allow list — they never match.
4. Google users get a profile with username `user_<8 chars>` and their Google name as display
   name (after migration 0002); the app then holds them on `choose-username` until they pick a
   real handle.

### Sign in with Apple

iOS only, native flow (`apps/mobile/lib/apple.ts`, `AppleButton` in `components/AuthForm.tsx`,
package `expo-apple-authentication`). The app asks iOS for an Apple ID credential bound to a
nonce (SHA-256 of a random UUID goes to Apple, the raw UUID to Supabase), then calls
`supabase.auth.signInWithIdToken({ provider: 'apple', token, nonce })`. No browser, no redirect
URLs. The button sits above Google on sign-in ("Sign in with Apple") and sign-up ("Continue
with Apple"), renders nothing on Android/web, and is hidden when the native module is missing.

**Already in code:** `app.json` has `ios.usesAppleSignIn: true` and the
`expo-apple-authentication` plugin (EAS adds the `com.apple.developer.applesignin` entitlement
from that); cancel is silent; Supabase errors are mapped to plain-language messages; Apple sends
the user's name only on the very first sign-in, so the app writes it to the profile's
`display_name` (when empty) and to `full_name` metadata; new accounts get the `user_<8 chars>`
placeholder from the DB trigger and go through `choose-username` exactly like Google users
(Apple's "Hide My Email" relay address is ignored when suggesting a handle).

**Supabase dashboard** (Authentication → Sign In / Providers → Apple):
- Enable the provider.
- **Client IDs:** `host.exp.Exponent,com.uncemo.scentgraph` — the audience of the identity
  token is the bundle id of the app that asked for it. (Expo Go's id is listed for completeness;
  see the caveat below.)
- Secret key: not needed for the native flow (only the web/OAuth flow needs the generated JWT).

**Apple Developer (paid account), before any device or TestFlight build:**
- Certificates, Identifiers & Profiles → Identifiers → App ID `com.uncemo.scentgraph` →
  enable the **Sign in with Apple** capability (as primary App ID). EAS Build picks this up and
  regenerates the provisioning profile; nothing else to configure for the native flow.
- Personal (free) teams cannot use this capability, so a local `expo run:ios` on a device
  without the paid account will show the button but the sheet fails.

**Expo Go caveat (checked 2026-12-09):** the Expo Go 57.0.9 binary ships no
`ExpoAppleAuthentication` module (`isAvailableAsync()` is `false`, the native button is
"Unimplemented component"), so in Expo Go the Apple button is simply hidden and Google is the
only social option. Testing the Apple sheet needs a development build
(`eas build --profile development` or `npx expo run:ios`); on the simulator the sheet shows but
completing it needs an Apple ID signed in to the simulator's Settings.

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
3. ~~**Deploy the API to Railway** (task 24b).~~ **Done 2026-12-09**: project `scentgraph-api`,
   service `api`, variables `ENVIRONMENT=production`, `DATABASE_URL` (Supabase session pooler),
   `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `CORS_ORIGINS=` set with `railway variables`, deployed
   with `railway up --service api --detach`. Public URL
   `https://api-production-f2bb0.up.railway.app` (`/health` → `{"status":"ok","environment":"production"}`;
   `/v1/lists/featured`, `/v1/perfumes?q=`, `/v1/discover` answer; tokens signed with the dev secret are refused with 401).
   Redeploy = the same `railway up` from `apps/api`. `eas.json` preview/production already point
   `EXPO_PUBLIC_API_URL` at this domain. Railway has deprecated `railway.json` config-as-code in
   favour of `.railway/railway.ts` (`railway config migrate`); the deploy still worked with it.
4. ~~**Mobile dev/prod config** (task 24c).~~ Done: `eas.json` has development (simulator +
   dev client), preview and production profiles; the app is linked to EAS project
   `@uncemo/scentgraph`.
5. **EAS build → TestFlight** (task 24d). Needs Apple Developer and Expo accounts.
6. **Real mail provider** (task 24e). Re-enable email confirmation with Resend or Postmark
   before launch.
7. ~~**Username picker after Google sign-in.**~~ Done 2026-10-14: OAuth users are held on
   `choose-username` until they replace the `user_<8 chars>` placeholder.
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

## API (v1)

All routes live under `/v1` (the FastAPI docs are at `/docs`). Public unless marked **auth**.
Full contract: `docs/plan-2026-12-09.md`.

| Route | Returns |
|---|---|
| `GET /perfumes` | Page `{ items: Perfume[], total, next_offset }`. Query: `q` (fuzzy on `house name`, accents ignored), `house` (slug), `note`, `accord`, `gender`, `concentration`, `year_from`, `year_to`, `sort` = `relevance` (default with `q`) \| `popular` (default otherwise) \| `newest` \| `name`, `limit` ≤ 50, `offset` |
| `GET /perfumes/{id}` | `PerfumeDetail`: list fields + `description`, `notes` {top,heart,base}, `stats` {tried_count, want_count, avg_score}, `similar` (≤ 8, other houses, by shared accords then notes), `me` {status, rank_position, score, review} when a token is sent |
| `GET /houses?q&limit` | `[{ id, name, slug, perfume_count }]` by perfume_count desc |
| `GET /houses/{slug}` | `{ house, perfumes: page }` — same paging/filter params as `/perfumes` |
| `GET /notes?q&limit` | `[{ id, name, family, perfume_count }]` |
| `GET /discover` | `{ trending, top_rated, new_releases, accords: [{accord, perfumes}] }`, ≤ 10 each, cached 5 min |
| `GET /users?q&limit` **auth** | Profiles whose username / display name starts with `q`; without `q`, up to 10 suggestions (not followed yet, most followers first) |
| `GET /me`, `PATCH /me` **auth** | Own profile |
| `GET /me/stats` **auth** | `{ tried, want, followers, following, top_accords [{accord,count}], top_houses [{house,slug,count}], top_notes [{note,count}], comparisons }` |
| `GET /me/perfumes?status=` **auth** | Own tried (ranked) or want list |
| `POST /me/perfumes` **auth** | Add `{perfume_id, status}`; `tried` starts the pairwise rank flow (a want-list row is upgraded in place; already ranked → 409) |
| `POST /rank/{session_id}/answer` **auth** | Answer one comparison |
| `PATCH` / `DELETE /me/perfumes/{id}` **auth** | Review / remove |
| `GET /users/{username}` … | Public profile, lists, followers/following, follow/unfollow |
| `GET /feed` **auth** | Cursor-paged events from people you follow |

`Perfume` list items carry `accords: string[]` (never null), `rating` (Fragrantica's 1–5 mean,
as-is), `rating_count` (vote count, the popularity signal) and `house: {id, name, slug}`. When the database is unreachable every route
answers `503 {"detail": "Database unavailable"}`.

### Catalogue data

`data/catalogue/*.jsonl` (57k perfumes, 3.9k houses, 1.7k notes, 503k note links; see
`data/catalogue/README.md` for provenance) is loaded by `apps/api/scripts/import_catalogue.py`:
COPY into temp tables, then one `INSERT … ON CONFLICT` per table keyed on
`(house, lower(name))`, so the hand-written seed rows keep their ids. ~9 s locally; re-runs are
no-ops; nothing a user references is ever deleted (`--prune` removes unreferenced catalogue rows
that left the files). `houses.perfume_count` / `notes.perfume_count` are kept by triggers.

## Running locally

**API** (`apps/api`):

```bash
cd apps/api
python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
cp .env.example .env    # fill in DATABASE_URL and SUPABASE_URL
.venv/bin/uvicorn app.main:app --reload    # http://127.0.0.1:8000, docs at /docs
.venv/bin/pytest
```

Against a **local Postgres** instead of Supabase (needs `psql`; the local DB gets a shim for
Supabase's `auth.users`):

```bash
createdb scentgraph
apps/api/scripts/local_db.sh --seed --catalogue           # migrations + seed + 57k-perfume import
cd apps/api && DATABASE_URL=postgresql+asyncpg://localhost:5432/scentgraph .venv/bin/uvicorn app.main:app --reload
# Two env files: `.env` = Supabase (default), `.env.local` = local Postgres mirror → `uvicorn ... --env-file .env.local`. Migrations for Supabase use the DSN in `.env`.
.venv/bin/python scripts/dev_token.py --new --username you  # HS256 dev token (+ local user)
.venv/bin/python scripts/bench_search.py --base http://localhost:8000 --detail
createdb scentgraph_test && TEST_DATABASE_URL=postgresql+asyncpg://localhost:5432/scentgraph_test .venv/bin/pytest  # + Postgres-only tests
```

**Mobile** (`apps/mobile`):

```bash
cd apps/mobile
npm install
cp .env.example .env    # fill in Supabase URL + publishable key
npx expo start          # press i for iOS simulator
```
