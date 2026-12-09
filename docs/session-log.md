# Session log

Short notes per working session. Newest first. Anything a future session needs to know that
the code and git history don't already say.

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

## 2026-10-13/14 — One private repo, Google provider configured, username picker

**Done**
- Repo consolidation: the public `uncemo/scentgraph` was deleted. `~/scentgraph` now pushes to
  the private `uncemo/scentgraph_solo`; its old Sep 9 history is on branch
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
  `scentgraph_solo` on GitHub and its local folder deleted after verifying everything was pushed.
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
