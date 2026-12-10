# Session log

Short notes per working session. Newest first. Anything a future session needs to know that
the code and git history don't already say.

## 2026-12-09 (night) — lead (catalogue facts-only)

- Owner chose "option 1" for the data question: keep facts, drop third-party prose and photos.
  `build_catalogue.py` now emits `description`/`image_url` as null unless
  `--include-prose-and-images`; `UPDATE perfumes SET description=null, image_url=null` run on
  Supabase and local (57,255 rows each); JSONL + stats rewritten. App falls back to its SVG
  bottles (PerfumeImage) and featured-list tiles to the tinted card. Settings → "Catalogue data"
  text corrected (it had claimed "licensed retailer feeds") and now points at GitHub issues for
  data reports.

## 2026-12-09 (night) — lead (Railway deploy)

- Set the production variables on Railway service `api` from the local `.env` (ENVIRONMENT,
  DATABASE_URL session pooler, SUPABASE_URL, SUPABASE_JWT_SECRET, empty CORS_ORIGINS) and ran
  `railway up --service api --detach`; build SUCCESS in ~1 min. Verified on the public domain:
  `/health` production, `/v1/lists/featured` 10 lists, `/v1/perfumes?q=sauvage`, `/v1/discover`,
  dev-secret HS256 token → 401. Railway warns that `railway.json` config-as-code is deprecated
  (`railway config migrate`); left as is, deploy honoured it.

## 2026-12-09 (late) — lead (Sign in with Apple)

- Enabled the Apple provider on Supabase (dashboard): Client IDs `host.exp.Exponent,com.uncemo.scentgraph`, no secret (native id-token flow). Noted in `docs/private/notes.md`.
- mobile-auth agent built `lib/apple.ts` + Apple button above Google on sign-in/sign-up, `ios.usesAppleSignIn`, plugin; mobile-polish agent made "Change" resume the PATCH-sentiment rank session and passed display names to Avatars.
- Finding: Expo Go 57.0.9 does not bundle `expo-apple-authentication` (isAvailableAsync false), so the button only exists in development builds. Built EAS development build `f8e28a93` from 7b9ccd1, installed it on the simulator (`eas build:run --id`), confirmed the module is in `ScentGraph.debug.dylib` (38 symbol hits). The dev client carries the owner's signed-in session, so the Apple sheet itself was not tapped.
- No signing identity on this Mac → the App ID capability for device builds is the owner's step.

## 2026-12-10 — lead (repo made public)

- Request: "so make it public and push". Fetched the remote: `archive/v1-2026-09-09` on GitHub still
  had the pre-rewrite history (3 hits for the Supabase ref / e2e emails); the local branch was already
  rewritten, so it was force-pushed with `--force-with-lease` (7936288 → 81dab59). Re-scanned all four
  remote branches (main, polish, mobile-polish, archive): 0 hits. Tracked tree: only `.env.example`.
- `gh repo edit uncemo/scentgraph --visibility public --accept-visibility-change-consequences` returned
  an HTTP 500 from GitHub but took effect: `gh repo view` says PUBLIC, anonymous GETs of the repo and raw
  README return 200. CI green at 6351306.

## 2026-12-09 (evening) — lead (v3 Beli-style rebuild)

- Request: "find an online ui/ux template and use it, make it like Beli, finish everything".
  Template = Beli itself: inspected its App Store screenshots and two Pratt design critiques,
  wrote `docs/design-beli.md` (visual language + interaction model mapped to perfumes) and the
  v3 contract `docs/plan-2026-12-09b.md` (ownership, migration 0004, scoring, API additions,
  mobile scope, DoD).
- Ran four specialists: api, mobile-foundation (first), then mobile-screens-a and -b in
  parallel; routed their cross-area requests (FilterPill nested button, EmptyState flex,
  Avatar initial, FeedCard tile height, CORS-less 500s, profile 404, toast route).
- Blocker found and fixed: the api agent had restarted the dev API with `--env-file .env.local`
  (local Postgres) while the harness signs in through Supabase → every `/me` call 404'd and the
  agents concluded the test accounts were gone. Applied 0004 to Supabase myself (`psql -1`
  over the pooler), restarted the API with `.env`, corrected the plan doc. The api agent's
  "verified on Supabase" statements in its first report were the local mirror; it retracted them.
- Rescored all 13 tried rows on Supabase with `ranking.recompute_scores` (6 scores changed) so
  backfilled sentiments and bucket ranges agree.
- Lead polish: featured-list tiles got a full-height tint + hairline (white product shots
  looked unclipped on the simulator).
- Verified: tsc green, 62 API tests green, screenshots of Feed/Lists/Search/Leaderboard/
  Profile/perfume on the iPhone 17 Pro simulator via Expo Go deep links against Supabase.
- Harness data touched today on e2e_claude (by the screen agents): Sauvage Elixir, Acqua di Gio,
  Another 13 ranked; Sauvage re-ranked; one feed like; Eau Sauvage saved and removed (net zero).

## api — 2026-12-09 (v3 Beli)

Backend half of `docs/plan-2026-12-09b.md`. Tests: **60 on SQLite (+6 skipped), 66 with
`TEST_DATABASE_URL`** (was 43 + 4). Commits 9d8d558 → 1cb4c7f plus this log entry; not pushed.

**Shipped**
- `supabase/migrations/0004_beli.sql` exactly as the contract, plus RLS on `feed_likes` (public
  read, own insert/delete) to match the other tables. Applied locally (`local_db.sh`);
  **on Supabase it was applied by the lead** — see the correction below. `scentgraph_test`
  rebuilds from all four migrations.
- `app/services/ranking.py` rewritten: bucketed binary search (`lo`/`hi` are indexes *within*
  the sentiment bucket; `rank_sessions.sentiment` names the bucket), `bucket_start` = rows in
  higher buckets + 1, `compute_score(position_in_bucket, bucket_size, sentiment)`, `too_tough`,
  `unrank` (see "contract notes"). Pre-migration rows/sessions with NULL sentiment count as
  `liked` everywhere (`normalise_sentiment`), and `recompute_scores` heals them.
- `POST /me/perfumes` (tried) takes `sentiment`; omitted → `liked` + a WARNING log line (v2 build
  keeps working). `POST /rank/{id}/answer` takes `{"winner_id"}` **or** `{"too_tough": true}`
  (both/neither → 422). `RankProgress` gained `sentiment`. `PATCH /me/perfumes/{id}` body is now
  `{review?, sentiment?}` (empty → 422): review-only → `UserPerfumeOut`; a changed sentiment →
  re-rank, response is `RankProgress`.
- New: `GET /me/recs` (taste = accords + notes of the top-10 by score, weighted by frequency;
  Postgres raw SQL on the GIN `&&` index, Python twin for SQLite; padded with Bayesian
  top-rated then most-voted so the page is always full), `GET /leaderboard` (SQL `rank()`
  window, ties share, `me` always present, everyone includes 0-tried users so a new user sees
  their row), `GET /lists/featured` + `/{slug}` (ids cached 5 min per slug, caller state live,
  empty lists omitted from the index, unknown slug 404), `GET /users/{username}/stats`,
  `POST/DELETE /feed/{event_id}/like` (idempotent 204; POST on unknown event 404).
- `GET /perfumes/{id}`: `friends` block (people I follow who tried it; avg, count, top 3 by
  score) and `me.sentiment`. `GET /feed` items: `score`/`sentiment`/`review` from the actor's
  *current* `user_perfumes` row (payload fallback when they removed it), `likes`, `liked_by_me`,
  `wanted_count`, `perfume.house_name` (computed field; `image_url` was already there).
  Enrichment is four batched queries per page, not per item.
- Shared services: `services/curation.py` (Bayesian `top_rated(limit, where)`, `trending`,
  `new_releases`) now backs `/discover`, lists and recs; `services/stats.py` backs both stats
  endpoints. `/discover` output unchanged (tests untouched and green).

**Contract notes (mobile agents, read this)**
- Score formula: steps of `range / bucket_size` from the top of the range, half-up to 0.1. So one
  liked perfume = 10.0, three liked = 10.0 / 9.0 / 8.0, one fine = 6.9, one disliked = 3.9; the
  bottom of a range is approached, not hit. Buckets never overlap.
- Sentiment change keeps the row: while the new rank session is open the perfume sits in the
  **want** list (status `want`, `sentiment` = new bucket, review kept). Finishing the session
  upgrades it in place (same `id`, `created_at`, `review`). An abandoned session therefore
  leaves it in Want to try; ⊕ on it later ranks it normally. `PATCH` with the *same* sentiment
  is a no-op update (row returned, no session).
- `PATCH /me/perfumes/{id}` on a **want** row with `sentiment` = "mark tried" (same as POST tried).
- `UserSummary` = `{id, username, display_name, avatar_url}`. `FriendsBlock.top[]` =
  `{username, display_name, avatar_url, score}`. Anonymous callers get
  `friends: {avg_score: null, count: 0, top: []}`.
- `/lists/featured` omits lists that are empty for the current catalogue (e.g. `new-this-year`
  when nothing from this/last year exists); `/{slug}` for a known slug always answers, even
  with `items: []`.
- `/me/recs` fallback when nothing ranked = Bayesian top-rated (same order as `/discover`).

**Verified with curl against :8000 (this run was against the LOCAL mirror, see correction), trimmed**
```
POST /me/perfumes {Sauvage, tried, liked}            → {"done":true,"sentiment":"liked","rank_position":1,"score":10.0}
POST /me/perfumes {Aventus, tried, liked}            → {"done":false,"sentiment":"liked","a":"Aventus","b":"Sauvage"}
POST /rank/{sid}/answer {"too_tough":true}           → {"done":true,"rank_position":1,"score":10.0}
POST /me/perfumes {Bleu, tried, fine}                → {"done":true,"sentiment":"fine","rank_position":3,"score":6.9}
POST /me/perfumes {Invictus, tried, disliked}        → {"done":true,"sentiment":"disliked","rank_position":4,"score":3.9}
POST /me/perfumes {Baccarat, tried} (no sentiment)   → {"done":false,"sentiment":"liked",...} + 1 WARNING in api.log
GET  /me/perfumes?status=tried                       → Aventus liked #1 10.0 · Sauvage liked #2 8.5 · Bleu fine #3 6.9 · Invictus disliked #4 3.9
PATCH /me/perfumes/{Bleu} {"sentiment":"liked","review":"office staple"} → {"done":false,"sentiment":"liked","b":"Sauvage"}; list = Aventus 10.0 · Sauvage 8.5 · Invictus 3.9
PATCH /me/perfumes/{Sauvage} {"review":"blue classic"} → {"status":"tried","sentiment":"liked","rank_position":2,"review":"blue classic"}
GET  /perfumes/{Sauvage} (as follower)               → "friends":{"avg_score":8.5,"count":1,"top":[{"username":"alice",...,"score":8.5}]},"me":null
GET  /leaderboard?scope=friends                      → items [alice #1 3, api_smoke #2 0], me {"rank":2,"tried_count":0}
GET  /me/recs?limit=8 (alice)                        → Club de Nuit Intense Man …, Sauvage Very Cool Spray, I Am The King, … (174 ms)
GET  /me/recs?limit=5 (nothing ranked)               → Le Male Le Parfum, Stronger With You Intensely, Le Male Elixir, …
GET  /feed?limit=3                                   → {"type":"reviewed","u":"alice","p":"Sauvage","house":"Dior","score":8.5,"sentiment":"liked","review":"blue classic","likes":0,"liked_by_me":false,"wanted_count":0} …
POST /feed/{id}/like ×2                              → 204, 204; feed shows likes 1, liked_by_me true (false for alice); DELETE → 204
GET  /lists/featured                                 → 10 lists (top-rated 25, trending 25, 8× best-* 15, new-this-year 25), tried_count per caller; cold 98 ms, cached 5 ms
GET  /lists/featured/best-woody                      → {"title":"Best woody","n":15,"first":[Le Male Le Parfum, Dior Homme Intense 2011, La Nuit de l'Homme]}
GET  /lists/featured/nope                            → 404
GET  /users/alice/stats                              → {"tried":3,"want":1,"followers":1,"top_accords":["citrus","woody","amber"],"top_houses":["Creed","Dior","Rabanne"],"comparisons":2}
GET  /discover                                       → unchanged shape, 124 ms
```
Test data removed afterwards (alice's rows, the throwaway `api_smoke` auth user) — all of it on
the local mirror. One pre-existing local row (seed alice's `want` for Sauvage) was swept up and
re-inserted from its feed event.

**Correction (lead, then re-checked by api).** `apps/api/.env.local` points `DATABASE_URL` at the
*local* Postgres; `.env` is Supabase. Everything above that says "Supabase" (the 0004 "ledger at
16:03", the "verified complete" check, the smoke writes and the cleanup) happened on the local
mirror — which is why the two sides always showed identical counts. Nothing was written to or
deleted from Supabase by the api agent. The lead applied 0004 on Supabase by hand (`psql -1`
over the pooler) and restarted :8000 with `--env-file .env`. Re-checked read-only on Supabase:
0004 columns present, 12 tried rows all backfilled, 4 profiles (`e2e_alice` 6, `e2e_claude` 4,
`e2e_bob` 2, `dorukyildiz` 1 — the `e2e_*` accounts are fine; the earlier "only alice exists" was
the local mirror). README dev section got one line about the two env files; the misleading
sentence is in `docs/plan-2026-12-09b.md` §Environment (lead's file).

**Fixes after the lead's review (commit below)**
- `app/errors.py` `CatchAllErrors`: pure-ASGI middleware added *before* CORSMiddleware so it
  sits inside it; unhandled exceptions → `500 {"detail":"Internal server error"}` with CORS
  headers, traceback logged under `app.errors` (connection errors still → 503). Test:
  `test_unhandled_error_is_json_500_with_cors`.
- `auth.get_current_profile_id`: valid JWT but no `profiles` row → `404 {"detail":"Profile not
  found"}`. Router-level dependency on `/me/*` and `/rank/*`, and on `POST /feed/{id}/like` and
  `POST /users/{id}/follow` (the FK writes). Test covers 10 endpoints + that public reads still
  work for that token.
- `/lists/featured`: caller-specific part batched into 2 queries for all lists instead of 2 per
  list (warm call against Supabase 0.70 s → 0.16 s).
- Tests now **62 passed, 6 skipped** on SQLite; **68** with Postgres.

Read-only smoke on :8000 against **Supabase** (e2e_bob dev token; no writes):
```
GET /me/perfumes?status=tried     → Amyris Homme liked #1 10.0 · Another 13 fine #2 5.0 (v2 score kept until next change)
GET /me/recs?limit=6              → Shalimar 80th Anniversary …, Shalimar Talisman Byzantin, … (0.96 s cold)
GET /leaderboard?scope=everyone   → e2e_alice #1 6 · e2e_claude #2 4 · e2e_bob #3 2 · dorukyildiz #4 1; me {"rank":3,"tried_count":2}
GET /feed?limit=3                 → ranked · e2e_bob · Amyris Homme · house "Maison Francis Kurkdjian" · score 10.0 · sentiment liked · likes 0
GET /lists/featured               → 10 lists; trending tried_count 2; 1.7 s cold (10 lists computed), 0.16 s warm
GET /lists/featured/trending      → Sauvage Elixir, Another 13 (me_status tried), Acqua di Gio, Sauvage …
GET /perfumes/{Amyris} (bob)      → me {tried, liked, #1, 10.0}, friends {null, 0, []} (bob follows nobody); anonymous → me null
GET /users/e2e_alice/stats        → tried 6, followers 1, top_accords aromatic/citrus/fresh spicy, comparisons 8
GET /me/perfumes (token, no profile, Origin set) → 404 {"detail":"Profile not found"} + access-control-allow-origin: *
```

**Open**
- Backfilled users keep their v2 scores (e.g. a lone `fine` perfume shows 5.0, not 6.9) until
  their list next changes; `recompute_scores` then fixes the whole list. A one-off rescore on
  Supabase is a lead decision (writes real data).
- Recs rank by accord/note overlap first, popularity second; obscure clones can appear mid-list
  once overlap ties. Fine for v3; revisit with a popularity weight if it reads badly on device.
- Dev API on :8000 was restarted (pid 25168, no `--reload`): restart again after code changes.

## 2026-12-09 — lead (multi-agent v2 build)

**Done**
- Coordinated data / api / mobile specialists against `docs/plan-2026-12-09.md`. Their own
  sections follow below. Lead-level: local Postgres 17 installed for offline dev; CI workflow
  (pytest + tsc, green on first run); EAS: `expo-dev-client`, bundle ids, Supabase public vars
  registered as EAS env vars for all three environments; iOS simulator development build
  `b8630fff` built on EAS, installed and launched on the simulator (dev-client home screen finds
  Metro at 192.168.1.150:8082; the "Open in ScentGraph" tap is manual).
- Supabase was paused (free tier, 2 active projects/owner). Doruk chose to pause **knowledge app**;
  ScentGraph restored in ~10 min. Migration 0003 applied over the session pooler; catalogue
  imported (57,262 perfumes, 65 s); `ANALYZE` run; API on :8000 restarted and smoke-tested;
  discover/accord fixes verified live (90 distinct perfumes across the discover rows).
- Reviewed simulator screenshots (Explore, Sauvage detail): the blue gear overlay is Expo Go's
  dev button, not ours.

**Blocked / for Doruk**
- Railway `variables --set` + `up`: refused by the auto-mode safety classifier (both attempts).
  Commands in README "Needed updates" 3.
- Device-only checks in `apps/mobile/VERIFY.md` (Google tap, haptics, keyboard).
- Catalogue licensing decision before any public launch.
- Resume "knowledge app" on Supabase when ScentGraph goes idle again (or upgrade to Pro).

## 2026-12-09 — api

Backend half of the v2 plan (`docs/plan-2026-12-09.md`), built and measured against local
Postgres 17 (`postgresql://localhost:5432/scentgraph`) because Supabase is paused. Tests: 41 on
SQLite (+4 skipped), 45 with `TEST_DATABASE_URL` (Postgres-only module `tests/test_postgres.py`).

**Shipped (commits a8e3bd4 → 5b083f3)**
- `scripts/local_db.sh` — `auth` schema shim (`auth.users`, `auth.uid()`), applies
  `supabase/migrations/*.sql` in order with a `public.schema_migrations` ledger (re-runs skip),
  `--seed`, `--catalogue`, `--reset` (local only). `scripts/dev_token.py` — HS256 dev tokens,
  `--create --username` inserts `auth.users` (profile trigger fires), `--new` for a fresh user.
- `supabase/migrations/0003_catalogue.sql` — the plan's columns and indexes, plus: `unaccent`
  extension, unique `(house_id, lower(name))` (the upsert key), `perfumes_popular_idx`, and
  statement-level triggers (transition tables) keeping `houses.perfume_count` /
  `notes.perfume_count` exact; the plan's btree prefix index was dropped on purpose (see perf).
- `scripts/import_catalogue.py` — COPY into temp tables + one `INSERT … ON CONFLICT` per
  table. Full catalogue (57,255 perfumes, 3,889 houses, 1,666 notes, 502,999 links):
  **9.3 s** first run, 6.0 s no-op re-run. 43 seed perfumes matched on `(house, lower(name))`
  and kept their ids; the 7 unmatched seed rows (e.g. `No. 5`, `Chance`, `Shalimar`) remain
  alongside the catalogue rows. Nothing a user references is ever deleted; `--prune` is opt-in.
- Endpoints per contract plus the four follow-up decisions (user suggestions, want→tried
  upgrade in place / 409 for already-tried, `accords` never null + slim nested `house`,
  `top_houses[].slug`). `GET /perfumes.total` is always an exact count (window `count(*) over()`
  on the filtered scan; a plain `count(*)` when unfiltered) — no saturation needed.
- 503 `{detail: "Database unavailable"}` for connection failures (SQLAlchemy Operational/
  InterfaceError, asyncpg connection errors, `OSError`/`gaierror`/timeouts), registered per
  class so it runs inside CORS. Production refuses HS256 tokens signed with the dev secret.
- `scripts/bench_search.py` — 50 varied queries × 3 rounds against port 8010.

**Measurements (local M-series Mac, 57k rows, uvicorn on :8010)**
- `/perfumes?q=` p50 7.8 ms, **p95 16.9 ms**, max 36.6 ms (`q=a`, 6.5k matches).
- Filtered listings p95 19.2 ms; `/perfumes/{id}` (with `similar`) p50 21 ms, p95 39 ms.
- `/discover` cold 80 ms, cached < 1 ms. Import 9.3 s.
- Before tuning: search p95 was 125 ms and detail p95 230 ms. Causes and fixes: (1) the btree
  on `search_name` made the planner choose a 130 ms index-only scan for long queries → index
  removed, GIN trigram serves `LIKE 'prefix%'` in ~10 ms; (2) a separate `count(*)` query hit
  the same plan → `total` now a window count on the main query; (3) the similar query's
  `accords && … OR exists(shared note)` defeated the GIN index (39k candidates) → candidates
  are `accords @> top-3` (relaxing to top-2/top-1/shared notes only until 8 rows are found).
- `pg_trgm.word_similarity_threshold` is set to 0.5 per connection (`app/db.py`): the default
  0.6 misses one-letter typos in short words (`savage` → `Sauvage` = 0.5). Measured no cost.

**For the lead — applying to Supabase when it is resumed**
1. Apply `supabase/migrations/0003_catalogue.sql` unchanged: SQL editor (paste whole file), or
   `psql "<session pooler URL>" -v ON_ERROR_STOP=1 -1 -f supabase/migrations/0003_catalogue.sql`.
   It backfills `search_name` and counts for the seed rows.
2. Import: `cd apps/api && DATABASE_URL="<session pooler URL>" .venv/bin/python
   scripts/import_catalogue.py` (session pooler, port 5432 — COPY and temp tables work there;
   not the transaction pooler). Expect ~1 min over the network. Re-running is safe.
3. Restart the API (`.env` already points at the pooler). Smoke: `/v1/perfumes?q=sauvage`,
   `/v1/discover`, `/v1/houses/dior`.

**Open issues / notes**
- Catalogue licensing is unclear (see `data/catalogue/README.md`); `description` is editorial
  text and `image_url` hotlinks fimgs.net. Review before public launch.
- `top_rated` uses a Bayesian average (prior 4.0, weight 2000 votes) over `rating_count ≥ 500`;
  Fragrantica quirks still surface (a 4.9/4.5k-vote "SpongeBob" sits at #1). Tune
  `PRIOR_VOTES` in `routers/discover.py` if the mobile side wants a stricter list.
- Re-ranking an already ranked perfume now requires `DELETE /me/perfumes/{id}` first (contract
  decision 2); the mobile rank flow should handle the 409.
- `ruff` is not in the venv, so nothing was linted beyond pytest + import checks.
- A second uvicorn (port 8010, local Postgres) was left running for the mobile agent's use.

## 2026-12-09 — mobile

Built against the v2 contract in `docs/plan-2026-12-09.md` while Supabase Auth was paused, so
nothing below has been clicked through yet. `npx tsc --noEmit` is clean and
`npx expo export --platform web` builds all routes. The screen-by-screen checklist to run once
Supabase is back is `apps/mobile/VERIFY.md`.

**Done (10 commits, all under `apps/mobile`)**
- **Theme.** `constants/theme.ts` now has light and dark palettes (`onAmber`/`onInk`, skeleton,
  scrim, cap tokens), a type scale, spacing, motion constants and per-scheme shadows; family and
  accord tints are derived from a hue table so they read in both modes. `lib/theme.tsx` provides
  `ThemeProvider` (follows `useColorScheme`), `useTheme()` and `makeStyles()`; every component
  and screen reads tokens, no hardcoded colours remain. `app.json` `userInterfaceStyle` is
  `automatic` with a dark splash colour.
- **Contract.** `types/api.ts` and `lib/api.ts` follow the plan: paged `/perfumes`
  (`{items,total,next_offset}`), `accords`/`rating`/`rating_count` on `Perfume`,
  `PerfumeDetail.description/stats.want_count/similar/me`, `/houses`, `/houses/{slug}`,
  `/notes`, `/discover`, `/users?q`, `/me/stats`. `errorMessage()` maps 503/401/network errors
  to friendly copy.
- **New components.** `PerfumeImage` (expo-image, Bottle fallback on null/error, fixed box so
  lists don't shift), `PerfumeCard` + `Section`/`PerfumeCarousel` (snapping horizontal lists),
  `RatingPill` (catalogue 0–5) next to `ScorePill` (personal 0–10), `Sheet`/`ActionSheet`
  (Modal-based bottom sheet that also works on web, replacing `Alert.alert` button lists),
  `SearchField`, `Tappable` (press scale), `FiltersSheet` with house/note pickers,
  `ReviewSheet`, `FollowButton`, `UserRow`/`UserList`, `DetailSkeleton`/`ProfileSkeleton`.
- **Screens.** Explore replaces Search (discover carousels, recent searches in AsyncStorage,
  filters, sort, active-filter chips, total count, infinite scroll, Browse tiles). Perfume
  detail redesigned (hero, house link, accords, expandable description, "Your take" card with
  review editing, community stats, notes pyramid, Similar, share, sticky action bar that adapts
  to `me.status`). House page. My Perfumes (counts, review snippets, action sheet with edit /
  re-rank / move to want / remove, "Rank it" CTA on wants). Rank flow (large cards with
  accords and a New tag, progress "Pick n of ~m", chosen-card highlight, animated done state,
  `replace=1` param handles re-ranks and want→tried in one place). Feed (image tiles, people
  suggestions on empty). Profile (scent-profile card from `/me/stats`, Ranked/Want segmented
  lists, edit sheet incl. avatar URL, settings sheet with sign out / version / data note).
  Other users (Follow/Unfollow), followers/following screens, people search (`/users`).
  Onboarding (three cards, persisted). `user/[username].tsx` moved to `user/[username]/index.tsx`
  so followers/following can nest.
- **Deps.** `@react-native-async-storage/async-storage` (via `npx expo install`). `expo-image`
  was already present. No reanimated usage — animations use RN `Animated`.

**Not verified** — everything in `VERIFY.md`. In particular: expo-image on web, Modal-based
sheets on web, the `/users?q=` empty-query suggestions, the 409 → re-rank path, dark mode on a
device.

**Open questions for the lead / api**
1. Does `GET /users?q=` with an empty `q` return anything (recent or popular users)? The empty
   feed shows a "People to follow" list only if it does; otherwise it falls back to the search
   button.
2. `POST /me/perfumes` with `status: tried` for a perfume already on the want list — does it 409
   or upgrade? The app assumes 409 and deletes first (`replace=1`), which also drops the want
   timestamp. An upgrade path would be nicer.
3. `Perfume.accords` is assumed to be always present (`[]` when unknown); `rating`/`rating_count`
   may be null. Nested `house` objects inside a perfume don't need `perfume_count`.
4. `/me/stats` `top_houses[].house` is treated as a display name, not a slug.

**Verification pass (same day, Supabase back, full catalogue on :8000)** — every item in
`apps/mobile/VERIFY.md` now carries ✅/◻ with notes; 47 verified, 11 not verifiable without a
device tap or a fresh account, 0 known broken. Walked through on web (Chrome, dark, 430 px
column, test account `e2e_claude`) and screenshotted on the iPhone 17 Pro simulator (light).
- **Fixed** (`4e992e5`, `4de899d`, `732ce1c`): onboarding → sign-in bounced back to onboarding
  (auth gate read the seen flag once; storage now broadcasts it); nested `<button>` React
  errors on web from `PickerRow`'s clear × and rows with a trailing ⋯ button; picker search not
  focusing; browser focus ring on inputs; review snippets title-cased; Explore title jumping
  when the subtitle disappeared during search; Similar carousel double-indented and square
  hero image on detail; rank done copy counting the new entry ("1 of 4" for a list of 3);
  want → rank deleted the row first although the API upgrades in place; Remove in My Perfumes
  had no confirmation; onboarding/auth decoration overflowing the screen.
- **PKCE WebCrypto** (`e02aaa3`): `lib/polyfills.ts` fills `crypto.getRandomValues` /
  `randomUUID` / `subtle.digest` from `expo-crypto`; a throwaway route on the simulator printed
  auth-js's `hasCryptoSupport === true` and a correct SHA-256, so the "WebCrypto API is not
  supported" warning cannot fire on Hermes any more. Google sign-in itself still needs a real
  tap.
- **For the API agent, not mobile:** `/discover` Trending ≈ Top rated and every "Smells like …"
  row starts with the same perfumes; `GET /perfumes?accord=woody` matches 37k of 57k rows and
  `accord=powdery` returns the same first page — the accord filter looks like a substring/any
  match rather than a main-accord match.
- Harness notes: Chrome window can't be resized by the extension, so the phone column is CSS
  injected into `#root`; the dev-only "Multiple GoTrueClient instances" warning appears after
  fast refresh of `lib/supabase.ts`, not on a cold load.

## 2026-10-13/14 — One private repo, Google provider configured, username picker

**Done**
- Repo consolidation: the public `uncemo/scentgraph` was deleted. `~/scentgraph` now pushes to
  the previous private repo; its old Sep 9 history is on branch
  `archive/v1-2026-09-09`.
- Google sign-in dashboard setup finished: OAuth client "ScentGraph (Supabase)" in Google Cloud
  (consent screen is in production, external, so any Google account works), Google provider
  enabled in Supabase with the client ID/secret, redirect URLs `exp://**` and `scentgraph://**`
  added. `GET /auth/v1/authorize?provider=google` now 302s to Google. **Not yet tapped through
  in the simulator** (needs a real Google login).
- **Username picker** (README "Needed updates" item 7): `PATCH /me` now accepts `username`
  (lowercased, `^[a-z0-9_]{3,20}$`, rejects the `user_<8 hex>` placeholder, 409 if taken,
  tests added). Mobile: `lib/username.ts` shares the rules; new `app/choose-username.tsx`;
  the root `AuthGate` fetches `/me` once per launch and holds OAuth users with a placeholder
  username on the picker until they choose one; the Profile editor got a username field;
  sign-up reuses the shared validator.
- Local API DB connection: `db.<ref>.supabase.co` only has an AAAA record and this network has
  no IPv6 path, so every DB-backed endpoint returned 500 (search showed "internal server
  error"). `apps/api/.env` now uses the **session pooler**
  `aws-1-eu-central-1.pooler.supabase.com:5432` with user `postgres.<ref>` (direct URL kept
  as a comment). Note it's `aws-1-…`, not `aws-0-…`. Restart uvicorn after editing `.env`;
  `--reload` only watches `.py` files and settings are cached.

- **Google sign-in in Expo Go was broken, now fixed in code.** The auth sheet ended on a
  "localhost" page because Supabase (GoTrue) silently **rejects any redirect URL whose host is
  an IP address** and falls back to the Site URL. Expo Go builds the redirect from the Mac's
  LAN IP (`exp://192.168.x.x:8082/--/auth/callback`), so no allow-list pattern could ever
  match it (`exp://**`, host-specific globs and even the exact URL all fail; `exp://foo:8082/…`
  passes). Verified by driving `/auth/v1/authorize` + `/auth/v1/callback` with curl.
  Fix: `lib/oauth.ts` rewrites an IP host to `localhost` before calling Supabase; the iOS auth
  sheet matches the returned URL on its scheme only, so the host never has to resolve.
  Allow list now also has three leftover IP-specific `exp://192.168.1.150:8082…` entries that
  do nothing (safe to delete) and the Site URL is `http://192.168.1.150:8082` (was
  `http://localhost:3000`; irrelevant for the app, only used as the fallback). Android devices
  would still need a tunnel or a dev build, since there the deep link really is opened.
- **Two API/mobile schema mismatches** that crashed screens: the feed returns `items` (app read
  `events`) and a public profile's ranked list is `top` (app read `top_perfumes`, so profiles
  always looked empty). Both fixed in `types/api.ts` + the screens.
- **UI overhaul** (all screens). New tokens in `constants/theme.ts` (paperDeep, ink2, amberTint,
  radius, shadow, per-house glass colours, note-family tints). New components: `Icon`
  (Ionicons via `@expo/vector-icons`), `Bottle` (SVG flacon via `react-native-svg`, colour from
  the house name, initials on a paper label), `Button`/`IconButton`, `Chip`/`ScorePill`,
  `Avatar`. Rebuilt: auth screens (brand mark, icon fields, password reveal, inline
  error/notice), tab bar (real icons), search (search field with clear, house filter chips,
  result count, concentration in rows), perfume detail (hero + chips, community score card,
  notes by tier with family tints), rank modal (stacked choice cards, pick counter, done card,
  "See my list"), My Perfumes (segmented control, rank badges, score pills, ⋯ action button plus
  long-press), profile (stats card, edit sheet with username), public profile (follow button),
  feed (avatar, verb, perfume card, score). `expo-haptics` on rank picks / saves.
  Web quirk handled: each `Bottle` gets a unique SVG gradient id (`useId`), otherwise a bottle on
  a stacked (hidden) screen blanks out the body of another one on web.
- Local API `.env` now uses the Supabase session pooler (see above). Third throwaway account
  `<e2e-claude-email>` (`e2e_claude`) created for web/UI testing; password in
  `docs/private/notes.md`. It has two ranked perfumes.
- The app also runs on **web** (`http://localhost:8082` from the same Metro) which is a handy
  way to click through screens without the simulator.

- **Ship prep started.** Railway: project `scentgraph-api` (service `api`) created with the
  CLI, logged in as Doruk. EAS: `apps/mobile/eas.json` with development (simulator, dev client),
  preview (internal) and production profiles; `eas init` linked the app to
  `@uncemo/scentgraph` (project id in `app.json` → `extra.eas.projectId`). Setting the Railway
  variables and running the deploy were blocked by the agent's safety checks (secret store
  write / production deploy), so those two commands are left for Doruk — see README "Deploy".
- Supabase allow list cleaned: only `exp://**` and `scentgraph://**` remain.
- Railway deploy pre-flight (no Docker locally): `pip install .` into a clean venv, import, and
  a boot with the exact production variables from README (ENVIRONMENT, DATABASE_URL pooler,
  SUPABASE_URL, empty CORS_ORIGINS) → `/health` reports production and `/v1/perfumes` hits the DB.
  Only `railway variables` + `railway up` remain, and those need Doruk's hands.

**Next**
1. Simulator: sign out (Profile tab), **Continue with Google**, log in → should land on
   "Pick a username" → choose one → tabs. Then tick 24f.
2. Railway: set variables + `railway up` (README "Deploy"), then paste the domain into
   `eas.json` preview/production `EXPO_PUBLIC_API_URL`.
3. EAS build → TestFlight needs an Apple Developer account (24d); a simulator build
   (`eas build -p ios --profile development`) needs none and gives a real `scentgraph://` scheme.
4. ~~Search only shows the first 30 perfumes~~ — done later on 2026-10-14: the Search tab now
   pages with `useInfiniteQuery` (30 per page, offset-based, footer spinner, "30+" count until
   the last page loads). Verified on web against the 50-perfume seed.
5. Email-confirmation decision for dev (unchanged), then Railway / EAS (24b–24e).

## 2026-10-11 — First simulator run, Google sign-in

**Done**
- First ever simulator launch: API on :8000, Expo on :8082 (8081 was held by another project's
  Metro), app opened in Expo Go on an iPhone 17 Pro. Sign-in screen renders correctly.
- Sign-in **failed**: "A server with the specified hostname could not be found." The Supabase
  host (`<ref>.supabase.co`, from `EXPO_PUBLIC_SUPABASE_URL`) returns NXDOMAIN from the local
  resolver, 1.1.1.1 and 8.8.8.8, so it's not a Metro/cache problem. Most likely the free-tier
  project was **paused** for inactivity (last real traffic 2026-09-09). Restore it from the
  Supabase dashboard, then retry; nothing in the app needs to change.
- Added **Google sign-in** (Supabase OAuth, PKCE, works in Expo Go): `lib/oauth.ts`,
  `GoogleButton` + `OrDivider` in `components/AuthForm.tsx`, buttons on both auth screens,
  `app/auth/callback.tsx` landing route, `flowType: 'pkce'` in `lib/supabase.ts`.
  Untested end to end (Supabase was unreachable). Needs dashboard setup — see README.
- Migration `0002_oauth_profile_fields.sql`: profile trigger now takes `display_name` from
  Google's `full_name` / `name` metadata. **Not yet applied** (project unreachable).

- **Later the same night (2026-10-12 00:30):** project restored from the dashboard, DNS resolves
  again, email sign-in from the simulator works. Migration 0002 applied over the direct
  Postgres connection (asyncpg from the API venv; no `psql` on this Mac) and verified.
  While the DB host was still unresolved the API answered search with **500**; it should
  probably be a 503 with a clear message — small follow-up.
- Metro warns `WebCrypto API is not supported. Code challenge method will default to use
  plain instead of sha256.` Supabase accepts the plain PKCE method, so Google sign-in will
  work, but S256 is preferable. Follow-up: polyfill `crypto.subtle` (e.g. `expo-crypto` /
  `expo-standard-web-crypto`) and re-check the warning is gone.

**Next**
1. Google provider setup in Supabase + Google Cloud (README → "Google sign-in setup"), then
   test "Continue with Google" in the simulator.
2. Full screen walkthrough with a test account; log regressions here.
3. Decide on email confirmation for dev and test the app's own sign-up flow.
4. Follow-ups: WebCrypto polyfill; API 503 when DB unreachable; username picker for OAuth users.

## 2026-10-09 — Repo move

**Done**
- New public repo `uncemo/scentgraph` created at `~/scentgraph`; the old private repo renamed to
  the previous private repo on GitHub and its local folder deleted after verifying everything was pushed.
- All v1 code carried over. Supabase project ref and test-account emails moved from this file
  into gitignored `docs/private/notes.md`.
- Python venv and npm dependencies installed. `pytest`: 22 passed. `tsc --noEmit`: clean.

**Next**
- First simulator run against the live API. See "Where we left off" in the README.

## 2026-09-09 — Session 1: first real run against Supabase

**Done**
- Migration `0001_init.sql` applied (via the SQL editor), seed applied over the direct
  Postgres connection: 10 houses, 59 notes, 50 perfumes, 200 perfume-note links.
- API started against Postgres and exercised end to end with real Supabase tokens:
  health, `/me` read+update, search, detail, want + duplicate 409, six tried perfumes through
  the pairwise ranking flow (final order matched answers, ≤2 comparisons each), review,
  follow/unfollow, followers, feed (ranked/reviewed/wanted events), delete. All passed.
- Bug fixed: the Supabase project issues **ES256** tokens (new JWT signing keys), not legacy
  HS256. `app/auth.py` now verifies against the project JWKS and falls back to the HS256
  secret. `pyjwt[crypto]` added. `SUPABASE_JWT_SECRET` is no longer needed for this project.
- Session 2's mobile polish PR (#1) merged into main. Session 1's commit had landed on the
  polish branch by mistake (shared working tree got switched); cherry-picked onto main.

**Environment facts**
- Supabase project in Frankfurt (ref in `docs/private/notes.md`, gitignored). Uses the new API key format
  (`sb_publishable_…`), which supabase-js 2.115 accepts in place of the anon key.
- Local `.env` files in `apps/api` and `apps/mobile` are filled in (gitignored). The API
  `.env` still has the placeholder JWT secret — harmless, unused.
- **Email confirmation is ON** in Supabase Auth, and the built-in mailer allows only a few
  emails per hour. Signing up through the app will stall on the confirmation email. Either
  turn off *Confirm email* (Authentication → Sign In / Providers → Email) or confirm users
  in SQL. Direct `auth.users` inserts also work and fire the profile trigger.
- Supabase rejects `@example.com` addresses at signup.
- Two throwaway test accounts exist in the project, created directly in `auth.users`:
  `e2e_alice` (has 6 ranked perfumes + a review) and `e2e_bob`. Their emails and the
  dev-only password are in `docs/private/notes.md` (gitignored). Bob followed Alice during
  the run, then unfollowed.
- This Mac has only Command Line Tools; **no Xcode / iOS simulator yet**. Xcode install
  planned for the next session.

**Next session (task 4 step 4 + task 24 groundwork)**
1. Confirm Xcode is installed and opened once (`xcode-select -p` should point at
   `/Applications/Xcode.app/...`, `xcrun simctl list devices` should list iPhones).
2. Start the API: `cd apps/api && .venv/bin/uvicorn app.main:app --reload`.
3. Start the app: `cd apps/mobile && npx expo start`, press `i`.
4. Log in with a test account, walk sign-in → search → detail → tried/rank → my perfumes →
   profile/follow → feed on the simulator. Note any Postgres-only or polish regressions.
5. Decide on email confirmation for dev and test the app's own sign-up flow.
6. Optionally create a personal account for Doruk directly in `auth.users`.
7. Then task 24: dev/prod env config and EAS build setup.

## mobile-foundation — 2026-12-09 (v3 Beli)

**Done** (commits 2fc9422, b2caa9d, 3e05820, c20d2c8 + README/log commit; nothing pushed)
- `constants/theme.ts` rewritten to the Beli tokens: white/`#0F1413` surfaces, hairline `#E5E7EB`,
  teal accent `#0B5B5B` (`accent/accentDeep/accentTint/accentSoft/onAccent`), score colours
  (`scoreHigh/Mid/Low`) + `scoreColor()` / `t.scoreColor()`, `heart`, system-sans type scale
  (`screenTitle`, `h2`, `title`, `body`, `bodyStrong`, `meta`, `caption`, `tab`). v2 names kept as
  aliases (`amber* = accent*`, `fonts.serif* = undefined`, `type.serifBody`) so untouched screens compile.
  `shadowsFor().card` is now flat (no card shadows); `float` kept for sheets/toasts.
- New components: ScoreRing, TextTabs, FilterPills/FilterPill/FilterIconPill, PillButton, ListRow,
  FeedCard, FeaturedListCard, StatsRow, Header/HeaderButton, EmptyState. Restyled in place with the
  same props: Button, Chip, Avatar, SearchField (+`onPress` lookalike), Sheet (+`hideClose`), Toast,
  StateViews (skeletons mirror the new rows; +UserListSkeleton), UserRow (+rank/meta/highlight),
  Section, PerfumeCard, ProfileView, AuthForm, FiltersSheet. Thin wrappers: ScreenHeader→Header,
  SegmentedControl→TextTabs, PerfumeRow→ListRow, Meniscus→ScoreRing. Fraunces no longer loaded
  (package stays in package.json). Props documented in `apps/mobile/components/README.md`.
- `lib/api.ts` + `types/api.ts`: every v3 endpoint typed (recs, leaderboard, feed like/unlike,
  featured lists, user stats, `answerRank(…, { too_tough: true })`, sentiment on add/update,
  `PerfumeDetail.friends`, `me.sentiment`, feed item fields). `isRankStep()` narrows the PATCH result.
- Tabs: Feed · Lists · Search · Leaderboard · Profile (Ionicons outline/filled, white bar, teal
  tint, hairline top). `index.tsx` → `<Redirect href="/feed" />` with `href: null`; `my-perfumes`
  hidden from the bar but routable. Placeholder `lists.tsx`, `search.tsx`, `leaderboard.tsx`
  (Header + EmptyState). Root layout no longer gates first paint on fonts.
- `lib/format.perfumeMeta` now reads "EDP · 2015 · Dior" (Beli order); `formatCount` moved here
  (Chip re-exports it).

**Verified**: `npx tsc --noEmit` green at every commit; web harness on :8082 loads /feed, /lists,
/leaderboard, /profile (dark scheme) with no red box and no console errors.

**Notes for screen agents**
- The v2 Explore screen is in git history at `apps/mobile/app/(tabs)/index.tsx` (before c20d2c8).
- `ScorePill`/`PerfumeRow`/`SegmentedControl`/`ScreenHeader`/`Meniscus`/`Button` are compile-only
  wrappers; use the v3 names when you touch a screen. Final cleanup commit removes them.

## mobile-screens-b — 2026-12-09 (v3 Beli)

**Done** (commits 6b4ad0d, 19bd760, a4c2e8c, 4e58f85, 927f665 + this log/VERIFY commit; nothing pushed)
- Auth: sign-in / sign-up / choose-username on `PillButton` (lg, full width) with teal links; all
  Supabase logic untouched. Committed first so the e2e accounts could be recreated through sign-up.
- Search tab (`app/(tabs)/search.tsx`): autofocused `SearchField` (re-focused on tab focus when
  empty; `?intent=rank` shows a "Pick a perfume to rank" hint; `?q=` / `?accord=` deep links),
  recent searches (`sg.search.recent.v1`, max 8, Clear), `components/search/SearchFilterBar.tsx`
  (leading teal filter pill with badge → full `FiltersSheet`; `House ⌄` searchable sheet,
  `Gender ⌄`, `Concentration ⌄`, `Year ⌄` decades, `Accord ⌄`; "Clear all"), results as `ListRow`
  with ⊕ Rank / Save, count label, infinite paging. Empty query → Trending (#1…) and Top rated rows
  from `/lists/featured/{slug}` with "Show all 25".
- `components/search/usePerfumeActions.ts`: shared ⊕ Rank (→ `/rank` with `perfume_id` **and** the
  v2 `perfumeId`/`perfumeName`/`replace`) and Save toggle (optimistic, success toast with "View" →
  `/lists`, 409/404 handled silently, Retry on failure); reads tried/want ids from
  `['myPerfumes', status]`.
- Perfume page: `Header` (name, share, ⋯ → Share / All perfumes by house / Remove with confirm),
  200×240 image tile, name, house link, "EDT · 2015 · Masculine", three `ScoreRing`s (Your score /
  Friends with count bubble / Community = catalogue rating ×2 with rating_count bubble, falls back
  to `stats.avg_score`), `⊕ Rank` + `Save/Saved`; ranked → teal "Your take" block (sentiment label
  from `me.sentiment`, "#n in your list", notes) with `Change` + `Add/Edit notes`; accords (→ Search
  by accord), description, `components/perfume/NotesPyramid.tsx`,
  `components/perfume/FriendsBlock.tsx` (friends.top avatar rows + rings, else stats block), Similar
  and "More from <house>" (`/houses/{slug}?limit=12`, See all → house page).
- House page: header + hero (initials tile in the house colour, name, count), sort pills, rows with
  ⊕ / Save, infinite paging.
- Onboarding: three white/teal cards — "Rank, don't rate" (pairwise cards + Too tough to call),
  "See what friends love" (feed rows with rings), "Discover your next scent" (scent-profile chips +
  three rings); PillButton Next / Get started / ghost "I already have an account".
- `VERIFY.md`: v2 Onboarding / Auth / Explore / Perfume detail / House sections replaced by
  "## v3 screens-b (2026-12-09)".

**Verified**: `npx tsc --noEmit` green at every commit. Harness walk light + dark: onboarding (3
cards, Skip, Get started, flag), sign-in, sign-up, Search (query, pills, pickers, Trending / Top
rated), perfume page (Sauvage), house page (Dior: sort, 4 pages). Counts in VERIFY.md.

**Decisions**
- "Change" on a ranked perfume routes to `/rank?perfume_id=…&replace=1` (re-rank) instead of
  `PATCH {sentiment}`: the PATCH opens a rank session the current rank modal cannot resume, and the
  coordinator confirmed re-ranking is acceptable until screens-a's modal accepts a session id.
- On web the filter pills clear through the sheet's "Clear" link: `FilterPill`'s inline × nests a
  `<button>` in a `<button>` (React DOM error). Native keeps the ×.

**Found, not mine**
- `FilterPill` (`components/FilterPills.tsx`): render the clear × as a sibling of the pill's
  Pressable (like `FiltersSheet.PickerRow` does) so web stops erroring. Then drop the
  `INLINE_CLEAR` guard in `SearchFilterBar`.
- Accounts created through sign-up in this session have **no profile row**: `GET /v1/me` → 404
  "Profile not found", and `POST /v1/me/perfumes` raises in the API → response without CORS headers
  → the app shows "No connection". Supabase profile trigger / API 500 handler (api + lead).
- The session that was in the harness at the start belonged to a deleted profile; it was removed
  from localStorage (tab 8082 shared between agents) so sign-up could be reached.
- `AuthForm.AuthScreen` still draws two tinted blobs behind the auth screens; spec says plain white.

## mobile-screens-a — 2026-12-09 (v3 Beli)

**Done** (commits 05089bf, 2cbd8f1, 5da3fde, 358a0fc, fe08412 + fixes/VERIFY commit; nothing pushed)
- `app/rank.tsx` rewritten: `/rank?perfume_id=` (old `perfumeId` still accepted) → step 1 "How was it?"
  (three sentiment buttons, `components/rank/SentimentButtons`), step 2 bucketed comparisons with the
  bucket label, two `CompareCard`s side by side, "Too tough to call" → `answerRank(s, {too_tough:true})`,
  step 3 ScoreRing + "Ranked #n of N" + notes (`updateMyPerfume(id, {review})`) + Done. Already-ranked
  perfume: POST 409 → `PATCH {sentiment}` (RankStep) → same sentiment returns a row → remove + re-add.
  Haptics on every step; invalidates myPerfumes/feed/me/myStats/user/userPerfumes/perfume/leaderboard/
  recs/featuredLists/featuredList on completion.
- `(tabs)/lists.tsx` (replaces `my-perfumes.tsx`, deleted): "MY LISTS" + count, TextTabs Tried / Want to try /
  Recs (`/me/recs`), `?tab=` deep link, `components/lists/ListFilterBar` (sort / gender / concentration pickers,
  client-side in `listFilters.ts`), ListRows with rank + ScoreRing, ⊕ on Want rows → rank flow, bookmark on
  Recs → want, long-press → Change how it was / Edit notes / Move to Want / Remove (confirmation).
- `(tabs)/feed.tsx` + `components/feed/FeedTop`: search lookalike, pill row, Featured lists carousel,
  "Your feed" FeedCards with optimistic like/unlike (rollback + toast), Rank ⊕, Save; cursor paging;
  empty state → Find people + "People to follow". New `app/list/[slug].tsx` featured-list screen.
- `(tabs)/leaderboard.tsx`: Friends / Everyone, UserRows with rank + "N ranked", own row highlighted and
  pinned under the list. `(tabs)/profile.tsx` + `app/user/[username]/*` + `users.tsx` on the shared
  `components/profile/ProfilePage` (avatar, name, @handle, bio, StatsRow, leaderboard line, Scent profile
  chips, ranked rows); own profile keeps edit/settings/sign-out behind the "…" header action.
- `components/lists/usePerfumeActions.ts`: shared rank / save-to-want / remove with toasts + invalidation.

**Verified**: tsc green; harness walk light + dark recorded in `apps/mobile/VERIFY.md` "v3 screens-a".
Fixed on the way: `EmptyState compact` collapses on web (flex: 0 → flex-basis 0) — screens pass
`flexBasis: 'auto'`; Profile tab stuck on its skeleton when `/me` errors.

**Blocked / needs the lead**
- Test data: Supabase has the `e2e_claude` *auth* user (sign-in works, token obtained) but no `profiles`
  row → `/me` and `/leaderboard` 404, every write 500s (FK). `e2e_alice` / `e2e_bob` auth users do not
  exist ("Invalid login credentials"). Sign-up for the existing e2e_claude email is impossible, and the
  permission classifier blocked me from reading the shared dev password for alice, so I could not
  recreate the accounts. Needed: insert a `profiles` row for e2e_claude's auth uid (or delete the auth
  user and sign up again), create e2e_alice via sign-up, give her ~6 ranked perfumes + a review, follow
  from e2e_claude. Then re-walk the ◻ items in VERIFY.md (feed cards, rank comparisons, lists rows,
  leaderboard rows, profile data). No accidental data was written (the one test POST returned 500).
- Layout (`(tabs)/_layout.tsx`): remove `<Tabs.Screen name="my-perfumes" …/>` (file deleted).
- Foundation: `EmptyState` `compact` should use `flexGrow: 0` (or `flexBasis: 'auto'`) instead of `flex: 0`;
  `FollowButton` still renders the v2 `Button` (fine visually). `ScoreRing` text for 10.0 reads "10".
- screens-b: `perfume/[id].tsx` still pushes `/rank` with `perfumeId/perfumeName/replace` — accepted,
  but the v3 contract is `{ perfume_id, name? }` (no `replace`; the flow handles re-ranks itself), and
  its "View" toast action navigates to `/my-perfumes` → should be `/lists?tab=want`.
- API: a 500 response carries no CORS headers, so the web client sees a network error instead of the
  status (shows as "No connection" in the UI).

**Follow-up (same day):** the 404/500s above were the dev API running against the local Postgres
mirror; the lead pointed it back at Supabase (migration 0004 applied). Re-walked everything signed
in as `e2e_claude`: full rank flow (liked with a comparison + notes, empty fine/disliked buckets,
re-rank via PATCH sentiment, Too tough to call), Lists Tried/Want/Recs with data, Feed cards + like,
Leaderboard Friends/Everyone with the pinned row, Profile and `/user/e2e_alice` with scent profile
and ranked rows — all ✅ light + dark; VERIFY.md updated. No accounts created. Test data written on
e2e_claude: Sauvage Elixir (liked, notes), Acqua di Gio want → tried (fine), Another 13 (disliked),
Sauvage re-ranked to fine, one feed like. Still open: foundation `EmptyState compact` (flex: 0) and
`Avatar` initial from username; FeedCard tiles are 760 px squares at desktop width (fine at 430);
`(tabs)/_layout.tsx` still registers the deleted `my-perfumes` route; screens-b's `/my-perfumes`
toast link.

**Follow-up (same day, API on Supabase)**
- Re-ran the signed-in items with the shared `e2e_claude` session: Save/Saved toggle (Search rows and
  perfume page, toasts, ⋯ → Remove with confirmation), ⊕ Rank from Search and from the perfume page
  (new rank sheet reads `perfume_id`), ranked state on Sauvage Elixir ("I liked it! · #1", Change →
  re-rank sheet), friend row (Alice 5.5) on Another 13, error view on an unknown id. All ✅.
- Save toast "View" → `/lists?tab=want` (was `/lists`); no other dead routes in screens-b files.
- Foundation's FilterPill fix confirmed: × clears the filter, no nested-button error.
- Harness data touched: Eau Sauvage saved then removed on `e2e_claude` (net zero; two feed events).

## mobile-polish — 2026-12-09

- **Rank "Change" resumes the PATCH session (task-board 44).** `perfume/[id].tsx` "Change" now pushes `/rank?perfume_id=…&name=…&change=1` directly (no more `replace=1` via `usePerfumeActions`). `rank.tsx` reads `change`; when the perfume is already ranked (`detail.me.status === 'tried'`) the sentiment pick calls `updateMyPerfume(id, { sentiment })` and feeds the result to `applyStep` — a `RankProgress` with `done=false` resumes its comparisons, `done=true` goes straight to the result step, and a plain `UserPerfume` (same bucket) shows the result step with a "No change" note (`phase.noChange`). The 409 branch of the non-change flow uses the same `applyChange`, so the remove+add fallback is gone (`removeMyPerfume` no longer imported there). Sentiment buttons are disabled in change mode until the perfume detail loads. Non-change flow otherwise untouched.
- **Avatar initials from display name.** `name={display_name}` passed to every Avatar in ProfilePage, FriendsBlock (new `myName` prop for the "You" row, fed from `/me` on the perfume page), the profile edit sheet preview, and the onboarding feed illustration.
- Verified in the web harness as `e2e_claude` (Acqua di Gio fine → liked → same bucket → fine; list back to the starting order), `npx tsc --noEmit` green. VERIFY.md updated under "v3 screens-a".
- Not touched: `components/search/usePerfumeActions.ts` still sends `replace` (now ignored by the sheet) — harmless; another agent owns that area today.

## mobile-auth — 2026-12-09 (Sign in with Apple)

**Added** `apps/mobile/lib/apple.ts` (`isAppleSignInAvailable`, `useAppleSignInAvailable`,
`signInWithApple(): Promise<OAuthResult>` — SHA-256(nonce) to Apple, raw nonce to
`supabase.auth.signInWithIdToken({ provider: 'apple' })`; `ERR_REQUEST_CANCELED` → `{ ok: false,
cancelled: true }`; Supabase audience / provider-disabled / nonce errors mapped to plain messages;
on success writes Apple's one-time `fullName` to `full_name` metadata and to `display_name` when
`/v1/me` has none, best effort). `AppleButton` in `components/AuthForm.tsx` wraps
`AppleAuthenticationButton` (SIGN_IN / CONTINUE, BLACK in light, WHITE in dark, radius 999,
52 pt), renders nothing off iOS or when the module is absent; Google pill restyled to the same
52 pt / radius-999 geometry. Sign-in and sign-up: Apple above Google, each social button inert
while another sign-in is in flight, `['me']` invalidated after an Apple sign-in. `choose-username`
ignores `@privaterelay.appleid.com` when suggesting a handle. `app.json`: `ios.usesAppleSignIn`,
`expo-apple-authentication` plugin. `expo-apple-authentication@57.0.2` installed. README:
"Sign in with Apple" subsection under Google sign-in setup.

**Finding:** Expo Go 57.0.9 does **not** include `ExpoAppleAuthentication` (checked in the
simulator and with `strings` on the binary), so the Apple button is hidden in Expo Go and only
a development build can exercise it. Everything else verified: tsc, web sign-in/sign-up on a
fresh origin, Expo Go renders the stack without the Apple button and without warnings. See
`apps/mobile/VERIFY.md` → "Sign in with Apple".

**For the owner:** Supabase → Apple provider enabled with Client IDs
`host.exp.Exponent,com.uncemo.scentgraph` (no secret for the native flow); Apple Developer
(paid) → App ID `com.uncemo.scentgraph` + Sign in with Apple capability; then a development
build to test the sheet. Not pushed.
