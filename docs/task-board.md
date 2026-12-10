# Task board

## Phase A — Foundations
- [x] 1. Monorepo layout + root `.gitignore` + `README.md`
- [x] 2. `supabase/migrations/0001_init.sql` (all tables, RLS, profile trigger)
- [x] 3. `supabase/seed.sql`
- [x] 4. Apply migration + seed to Supabase

## Phase B — API
- [x] 5. FastAPI skeleton: `main.py`, `config.py`, `db.py`, `/health`
- [x] 6. SQLAlchemy models
- [x] 7. JWT auth dependency + `/me`
- [x] 8. `/perfumes` search + detail
- [x] 9. `/me/perfumes` (want + tried entry points) + `rank_sessions`
- [x] 10. Ranking service + `/rank/{session_id}/answer` + score recompute
- [x] 11. Users + follow endpoints
- [x] 12. Feed endpoint
- [x] 13. Tests for ranking service + one integration test per router

## Phase C — Mobile
- [x] 14. Expo project in `apps/mobile` with Router, fonts, theme constants
- [x] 15. Auth screens + session persistence + auth gate
- [x] 16. `lib/api.ts` + react-query provider
- [x] 17. Search tab wired to `/perfumes`
- [x] 18. Perfume detail wired to `/perfumes/{id}`
- [x] 19. Rank modal + full tried flow
- [x] 20. My Perfumes tab
- [x] 21. Profile + `user/[username]` + follow
- [x] 22. Feed tab
- [x] 23. Polish pass: empty states, loading skeletons, error toasts

## Phase D — Ship prep
- [x] 24a. API: production guardrails (`ENVIRONMENT`, CORS lockdown), Dockerfile, `railway.json`
- [x] 24b. Deploy API to Railway — deployed 2026-12-09, `/health` → production
- [x] 24c. Mobile: `eas.json` development/preview/production profiles (2026-10-14; put the Railway domain into the preview/production `EXPO_PUBLIC_API_URL`); EAS project `@uncemo/scentgraph` linked
- [ ] 24d. EAS build → TestFlight (needs Apple Developer + Expo accounts)
- [ ] 24e. Re-enable email confirmation with a real mail provider (Resend/Postmark) before launch
- [ ] 24f. Google sign-in: code done 2026-10-11, migration 0002 applied 2026-10-12, Google provider + redirect URLs configured 2026-10-13; **remaining: tap through once in the simulator**
- [x] 26. Username picker after Google sign-in (`choose-username` screen, `PATCH /me` accepts `username`) — 2026-10-14
- [x] 27. UI overhaul: design tokens, SVG bottles, icons, rebuilt every screen — 2026-10-14
- [x] 28. Fix feed (`items`) and profile (`top`) schema mismatches that crashed those screens — 2026-10-14
- [ ] 25. Keep docs updated (ongoing — README + docs/session-log.md)

## Phase E — v2 (2026-12-09, multi-agent build)
- [x] 29. Catalogue of 57k perfumes: build script, migration 0003, bulk importer, applied to Supabase
- [x] 30. API v2: paged trigram search + filters, discover, houses, notes, user suggestions, me/stats, 503 handling
- [x] 31. Mobile v2: themes (light/dark), Explore + filters, detail/house/rank/my-perfumes/feed/profile/users redesign, onboarding, settings
- [x] 32. Mobile verification in web harness (VERIFY.md: 47 ✅, 11 device-only ◻)
- [x] 33. PKCE S256 WebCrypto polyfill
- [x] 34. CI (pytest + tsc) on GitHub Actions
- [x] 35. Local Postgres dev workflow (local_db.sh, dev_token.py)
- [x] 36. EAS simulator development build — built, installed and launched on iPhone 17 Pro 2026-12-09 (`eas build:run -p ios --latest`); needs a tap to confirm 'Open in ScentGraph' and then loads from Metro
- [x] 37. Catalogue licensing: reduced to facts only 2026-12-09 (descriptions + image URLs removed everywhere; build script opt-in flag; in-app data notice + report link)
- [x] 47. Repo public — archive branch rewritten + force-pushed, all branches scanned clean, visibility flipped 2026-12-10
- [x] 24b. Railway deploy — variables set + `railway up` 2026-12-09; `/health` production OK on api-production-f2bb0.up.railway.app


## Phase F — v3 Beli-style rebuild (2026-12-09 evening, multi-agent)
- [x] 38. Design spec from Beli's App Store screens + critiques (`docs/design-beli.md`), v3 contract (`docs/plan-2026-12-09b.md`)
- [x] 39. Migration 0004 (sentiment buckets, feed_likes, rank_sessions.sentiment) applied to Supabase + local; existing rows backfilled and rescored
- [x] 40. API v3: bucketed ranking + too-tough, /leaderboard, /me/recs, /lists/featured, feed likes, friends scores, users stats, CORS-safe 500s, profile 404 — 62 tests
- [x] 41. Mobile foundation: Beli tokens, ScoreRing/TextTabs/FilterPills/PillButton/ListRow/FeedCard/…, five-tab layout, typed v3 client, v2 aliases removed
- [x] 42. Mobile screens: Feed, Lists, Rank, Leaderboard, Profile/user, Search, Perfume, House, Onboarding, Auth — VERIFY.md 64 ✅ / 13 ◻ / 0 ❌
- [x] 43. Simulator screenshot pass (Expo Go, iPhone 17 Pro, Supabase data) — Feed, Lists, Search, Leaderboard, Profile, perfume page
- [x] 44. `/rank` session resume for sentiment change (`change=1` → PATCH sentiment → continue session)
- [x] 45. Sign in with Apple: native id-token flow (`lib/apple.ts`, Apple button above Google), `ios.usesAppleSignIn`, Supabase Apple provider enabled with Client IDs `host.exp.Exponent,com.uncemo.scentgraph` — needs a development build (Expo Go 57 lacks the module) and, for devices, the App ID capability on a paid Apple Developer account
- [ ] 46. Verify the Apple sheet: EAS development build `f8e28a93` (commit 7b9ccd1, contains ExpoAppleAuthentication) is installed on the iPhone 17 Pro simulator and loads from Metro; it is signed in as the owner, so sign out → Sign in with Apple (simulator needs an Apple ID in Settings)
