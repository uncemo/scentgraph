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
- [ ] 24b. Deploy API to Railway — project `scentgraph-api`, service `api`, variables and domain set 2026-10-14; **run `railway up --service api` from `apps/api`**, then check `/health`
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
- [ ] 37. Catalogue licensing review before public launch (Fragrantica-derived data)
- [ ] 24b. Railway deploy — still needs the owner to run the variables + `railway up` commands

