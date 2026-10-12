# Session log

Short notes per working session. Newest first. Anything a future session needs to know that
the code and git history don't already say.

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
