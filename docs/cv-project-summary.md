# ScentGraph — factual project brief

_Verified against the repo on 2026-10-18; tests and type check run that day._

## 1. What it does

ScentGraph is an iOS app for perfume collectors. You search a catalogue, mark a perfume as tried,
and the app places it on your personal list by asking a few "which do you prefer?" questions, so
there are no star ratings. Your ranked list is a public profile; you can follow others and see
what they rank and review in a feed.

## 2. Current status

- **Works end to end** on the iOS simulator and web build against the live Supabase database:
  email sign-in, search with infinite scroll, perfume detail, ranking flow, my-perfumes, profile
  editing, other users' profiles, follow/unfollow, feed. Hand-verified 2026-10-14.
- **Google sign-in** is configured and the redirect bug is fixed in code, but the final simulator
  tap-through is not recorded as done (`docs/task-board.md` item 24f).
- **Deployment**: database and auth run on Supabase (Frankfurt, free tier). A Railway project and
  Docker image exist, but the API is **not deployed**: the public domain returns 404 today. No
  TestFlight build.
- **Users**: none. The database holds 4 profiles (3 test accounts), 10 ranked entries and 10
  comparisons, all from development.
- **Unfinished**: Railway deploy, TestFlight, sign-up email provider, catalogue beyond the
  50-perfume seed.

## 3. Architecture

Monorepo, three parts:

- `apps/mobile`: Expo SDK 57 / React Native, expo-router (typed routes), TypeScript, TanStack
  Query, react-native-svg. Supabase JS for auth only; all data goes through the API with a Bearer
  token (`lib/api.ts`).
- `apps/api`: FastAPI, async SQLAlchemy 2 + asyncpg, Pydantic v2, PyJWT. Verifies Supabase
  tokens and owns all business rules. Dockerised (`Dockerfile`, `railway.json`).
- `supabase/`: Postgres schema in two SQL migrations plus seed; row-level security and a trigger
  that creates a profile on sign-up.

Runs: Postgres and auth on Supabase; API on the developer's Mac (Railway prepared); app in Expo
Go or as a web build.

## 4. Hard numbers

| Metric | Value | Check |
|---|---|---|
| Application code | 5,484 lines: 1,175 Python, 3,875 TS/TSX, 434 SQL | `wc -l`; excludes tests, `node_modules`, `.venv`, lockfiles, `*.d.ts` |
| Tests | 24 cases, 7 files, **24 passed** 2026-10-18. Mobile: 0 tests, `tsc` clean | `pytest -q` |
| API endpoints | 17 (16 under `/v1` in 5 routers, plus `/health`) | route decorators |
| Database tables | 10, with 20 RLS policies, 6 indexes | `0001_init.sql` |
| Commits | 11 on `main` (2026-10-09 to 10-14); 14 earlier (2026-09-06 to 09-09) on `archive/v1-2026-09-09` | `git log` |

## 5. Technically interesting parts

- **Binary-search ranking** (`apps/api/app/services/ranking.py`): placing a perfume among n takes
  ⌈log₂ n⌉ comparisons. Bounds live in a `rank_sessions` row, each answer narrows them and is
  persisted in `comparisons`, insertion shifts lower rows with one `UPDATE`. The bound arithmetic
  is pure functions with their own tests.
- **Dual JWT verification** (`apps/api/app/auth.py`): newer Supabase projects sign ES256 tokens
  with rotating keys, older ones use an HS256 secret. The code inspects the token header and
  verifies against the project JWKS or the secret.
- **OAuth redirect rewrite** (`apps/mobile/lib/oauth.ts`): Supabase rejects redirect URLs whose
  host is an IP, which Expo Go always produces. The helper rewrites the IP to `localhost`; iOS
  matches the return URL on scheme only, so the auth code still arrives.
- **Fail-closed production config** (`apps/api/app/config.py`): in production the settings model
  refuses to start with wildcard CORS, a local database URL, or no Supabase URL. Tested.
- **Cursor-paged feed** (`apps/api/app/routers/feed.py`): base64 cursor on (created_at, id), so
  new events never shift pages.

## 6. Problems hit and fixed (session log and commits)

- **401 on every request** (2026-09-09): project issued ES256, API expected HS256. Fixed with JWKS.
- **Supabase unreachable** (2026-10-11): free-tier project paused after idle; restored.
- **Every DB call 500** (2026-10-14): direct DB host is IPv6-only. Switched to the IPv4 pooler.
- **Google sign-in landed on "localhost"** (2026-10-14): the IP-redirect rejection above; fixed in
  `oauth.ts`, allow list cut to two patterns.
- **Mobile types disagreed with API responses** (`items`/`events`, `top`/`top_perfumes`): commit
  `6576694`.
- **OAuth users got placeholder usernames**: username picker, server validation, 409 on
  collision backed by the unique index (`6576694`).

## 7. Measurable outcomes

None with real users. The only evidence: in the 2026-09-09 run, six perfumes were placed with at
most two comparisons each, matching the log₂ bound. A real number needs a deployed API with
request logging, users, comparisons-per-placement versus list size, and p95 latency from Railway.

## 8. Limitations and next steps

- Not deployed, no users; the Railway deploy is one command away but unverified.
- API uses the Postgres service role, so RLS only guards direct client access.
- No mobile tests; API tests run on SQLite, not Postgres.
- Substring search over 50 seeded perfumes; no images.
- PKCE falls back to the plain method in Expo Go (no WebCrypto polyfill).
- Next: Railway deploy, TestFlight, WebCrypto polyfill, Postgres-backed tests, catalogue import.
