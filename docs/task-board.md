# Task board

## Phase A — Foundations
- [x] 1. Monorepo layout + root `.gitignore` + `README.md`
- [ ] 2. `supabase/migrations/0001_init.sql` (all tables, RLS, profile trigger)
- [ ] 3. `supabase/seed.sql`
- [ ] 4. Apply migration + seed to Supabase

## Phase B — API
- [ ] 5. FastAPI skeleton: `main.py`, `config.py`, `db.py`, `/health`
- [ ] 6. SQLAlchemy models
- [ ] 7. JWT auth dependency + `/me`
- [ ] 8. `/perfumes` search + detail
- [ ] 9. `/me/perfumes` (want + tried entry points) + `rank_sessions`
- [ ] 10. Ranking service + `/rank/{session_id}/answer` + score recompute
- [ ] 11. Users + follow endpoints
- [ ] 12. Feed endpoint
- [ ] 13. Tests for ranking service + one integration test per router

## Phase C — Mobile
- [ ] 14. Expo project in `apps/mobile` with Router, fonts, theme constants
- [ ] 15. Auth screens + session persistence + auth gate
- [ ] 16. `lib/api.ts` + react-query provider
- [ ] 17. Search tab wired to `/perfumes`
- [ ] 18. Perfume detail wired to `/perfumes/{id}`
- [ ] 19. Rank modal + full tried flow
- [ ] 20. My Perfumes tab
- [ ] 21. Profile + `user/[username]` + follow
- [ ] 22. Feed tab
- [ ] 23. Polish pass: empty states, loading skeletons, error toasts

## Phase D — Ship prep
- [ ] 24. Environment config for dev/prod, EAS build setup
- [ ] 25. Keep docs updated
