# Project context

ScentGraph — fragrance ranking app modeled on Beli's pairwise-comparison mechanic.

- Core loop: Tried/Want → pairwise ranking flow → personal ranked list with 0–10 scores → social feed.
- Every pairwise comparison is stored permanently in `comparisons` (data flywheel; future B2B analytics).
- Mobile app talks to FastAPI only; supabase-js is used only for auth.
- Supabase project: Frankfurt EU region, free tier, RLS enabled.
- No scraped perfume data — seed catalogue is hand-written.

## Out of MVP scope
Dupes/similar-perfume recommendations, leaderboards, notifications, dark mode.
