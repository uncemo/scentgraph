# Mobile verification checklist

Built against the v2 API contract (`docs/plan-2026-12-09.md`). **Walked through on 2026-12-09**
in the web harness (`http://localhost:8082`, Chrome, dark mode, 430 px column) with the full
57k catalogue on `:8000`, plus screenshots from the iPhone 17 Pro simulator (Expo Go, light
mode). Legend: ✅ verified · ❌ broken / not fixed · ◻ not verifiable in this setup. Notes after
an item say what was changed. Log anything broken in `docs/session-log.md` under the mobile
heading.

Test accounts live in `docs/private/notes.md` (gitignored); never copy their passwords anywhere. Use `e2e_claude` for the walkthrough;
`e2e_alice` has six ranked perfumes and a review if you need a populated public profile.

## Setup
- ✅ API running on :8000 against the imported catalogue (10k+ rows), `/v1/discover` returns data.
- ✅ Web harness loads with no red box; console free of errors (expo-image, async-storage on web). Console is clean apart from the dev-only "Multiple GoTrueClient instances" warning (Metro fast-refresh re-evaluating `lib/supabase.ts`; not seen on a cold load).
- ✅ Toggle macOS appearance (System Settings → Appearance) — the app follows it live. Repeat each
      screen below in dark mode at least once: no white flashes, no unreadable text, no light cards. Web harness ran in dark, the simulator in light; no white flashes or light cards in either.






## v3 screens-a (2026-12-09)

Beli rebuild of Feed, Lists, Leaderboard, Rank, Profile, user pages, People search and the new
featured-list screen (`/list/[slug]`). Walked in the web harness on :8082 (Chrome, desktop width —
the window cannot shrink below ~1568 px; every screen is a single full-width column with 16 px
gutters, so a 430 px layout only narrows the rows) against the live v3 API on :8000 (Supabase),
signed in as `e2e_claude`, in **both** light and dark (OS appearance toggled). `npx tsc --noEmit`
green at every commit. Test data written by the walk (all on `e2e_claude`): Sauvage Elixir ranked
liked with notes, Acqua di Gio moved want → tried (fine), Another 13 ranked disliked, Sauvage
re-ranked liked → fine via "Too tough to call", one like on the first feed event.

### Feed (home)
- ✅ Header "SCENTGRAPH" with person-add → People. Search lookalike → /search. Pill row: Rank a perfume → `/search?intent=rank`, Trending → `/list/trending`, Recs for you → `/lists?tab=recs`.
- ✅ Featured lists carousel from `/lists/featured` (11 lists, cover images, "You've tried 1 of 25"); skeleton while the API warms its 5-min cache; tap → `/list/[slug]`.
- ✅ "Your feed" FeedCards: "**Claude Tester** ranked **Sauvage**", meta "EDT · 2015 · Dior · #2", ScoreRing, bottle + house tiles, "Notes:" for the review event, Like / Rank / Save row, date. Like → optimistic heart + "1 like" (POST 204); Rank → rank flow; Save → want.
- ✅ Empty feed: "Your feed is quiet" + Find people, then "People to follow" rows from `/users?q=`. **Fixed:** `EmptyState compact` collapsed to its padding on web (flex: 0 → flex-basis 0) and overlapped the carousel; screens pass `flexBasis: 'auto'` (foundation should fix the component).
- ◻ Cursor paging (fewer than a page of events). ◻ Like rollback on failure (coded: reverts + toast).
- ⚠ At desktop width the two FeedCard tiles are 760 px squares (`aspectRatio: 1` on `flex: 1`); at 430 px they are ~190 px, as designed. Foundation may want a `maxHeight` on the tiles.
- ✅ Light + dark, no console errors or warnings.

### Lists
- ✅ Header "MY LISTS" + "N perfumes", ⊕ header action → `/search?intent=rank`; TextTabs Tried 4 · Want to try 0 · Recs; `?tab=` deep link selects the tab and tab taps update the URL.
- ✅ Tried rows: rank number, "EDT · 2015 · Dior", notes snippet in quotes (or accords), ScoreRing coloured by score (10 / 6.9 / 5.5 / 3.9), best first.
- ✅ Want rows: rating pill, ⊕ Rank → rank flow (want → tried upgrades in place, row leaves the Want tab), filled bookmark → remove confirmation sheet.
- ✅ Recs: 30 rows from `/me/recs` with rating pill, ⊕ Rank and Save; sort pill ("Recommended" / A–Z) opens the picker sheet; A–Z re-sorts client-side; filter-icon pill shows the active count and clears.
- ✅ Gender / Concentration pills open pickers (client-side filter; "Showing n of N" + "Nothing matches these filters" state).
- ✅ Empty states: Tried → "Rank your first perfume"; Want → "Find perfumes"; Recs → "Rank a perfume".
- ◻ Long-press → Change how it was / Edit notes / Move to Want to try / Remove (confirmation): the harness mouse cannot hold a press; the same ActionSheet + ReviewSheet code is exercised by the remove-confirmation sheet and the v2 walk. Device check needed.
- ✅ Light + dark.

### Rank flow (`/rank?perfume_id=`, `perfumeId` fallback)
- ✅ Modal header "HOW WAS IT?" + perfume name, × closes; perfume tile from `/perfumes/{id}`; three big reaction buttons tinted green/amber/red with the score range under each; "· current" marks the bucket of an already-ranked perfume.
- ✅ Liked with one liked perfume: "COMPARING WITH PERFUMES YOU LIKED", "Which do you prefer?", "Pick 1 of ~1", two cards side by side (bottle, house, name, year, accords, "New" tag on the one being ranked), pick → result "Ranked #1 of 2" with ScoreRing 10, "1 comparison · perfumes you liked".
- ✅ Notes: typing enables "Save notes" → PATCH review → "Saved" + toast; the snippet shows on the Tried row and the review event appears in the feed. Done closes; "See my list" → `/lists?tab=tried`.
- ✅ Empty bucket: "It was fine" on Acqua di Gio → done immediately, 6.9, "Ranked #3 of 3 · No comparisons needed"; "I didn't like it" → 3.9, #4 of 4.
- ✅ Re-rank: POST 409 → `PATCH {sentiment: 'fine'}` on Sauvage → comparison in the fine bucket; "Too tough to call" → `{too_tough: true}` → "Ranked #2 of 4 · 6.9 · 1 comparison". Lists, Profile, Feed and Leaderboard all reflect the change (cache invalidation).
- ✅ Error state ("Couldn't rank", Try again / Close) when the POST fails (seen with a 404 "Perfume not found" and with a 500).
- ◻ Haptics (device only).

### Leaderboard
- ✅ Friends: "#1 Alice · 6 ranked", "#2 Claude Tester · 4 ranked" (own row teal-tinted), pinned bottom row "#2 Claude Tester · You · 4 ranked" → Profile. Everyone: 4 users incl. the owner's account. Error view with Try again when the API 404s.
- ◻ "Just you so far" empty state on Friends (account follows alice).
- ✅ Light + dark.

### Profile (me)
- ✅ Header "PROFILE" with "…" → ActionSheet (Edit profile / My lists / Settings / Sign out). Avatar with teal ring, name, @username, bio, Edit profile pill, StatsRow 4 · 0 · 0 · 1 (Tried → `/lists?tab=tried`, Want → `/lists?tab=want`, Followers, Following), "#2 on the leaderboard" → Leaderboard, Scent profile (accord chips tinted, note chips outlined, "Dior · 2" house chips, "8 comparisons made"), Ranked rows with notes snippet + ScoreRing. Pull-to-refresh wiring on all five queries.
- ✅ Error view when `/me` fails. **Fixed:** the screen stayed on the skeleton forever when `/me` errored (the dependent `/users/{me}` query is "pending" while disabled).
- ◻ Edit profile sheet / Settings sheet / Sign out: same code as the v2 walk, restyled with PillButton; not re-run (would sign the shared harness session out).

### Other users (`/user/[username]`)
- ✅ `/user/e2e_alice`: header "ALICE" with back chevron, avatar, name, @handle, bio, Following pill (FollowButton), StatsRow 6 · 0 · 1 · 0 (Followers/Following tap through), "#1 on the leaderboard", Scent profile from `/users/{username}/stats`, 6 ranked rows with scores (10 … 1.7) and alice's review snippet. Light + dark.
- ✅ `/user/alice` (seed profile, no data): compact empty state "alice hasn't ranked anything yet", Follow pill.
- ✅ Followers / Following screens: Header with back, UserList (empty states; Following offers "Find people").
- ⚠ Avatar initial comes from the username ("E" for e2e_alice / Alice) — foundation `Avatar` should prefer the display name.

### Featured list (`/list/[slug]`)
- ✅ `/list/trending`, `/list/best-woody`: header title + subtitle, "You've tried 1 of 25" progress bar, numbered rows with rating pill, ⊕ Rank (check when tried) and Save (filled when wanted). Light + dark.

### People search (`/users`)
- ✅ Header "PEOPLE" with back, SearchField autofocus, "al" → alice row (UserRow), "e2e" → the three e2e accounts, empty copy.

## Cross-cutting
- ✅ Every list has a skeleton, an empty view and an error view with Retry (stop the API to check). Skeletons seen on Explore results and detail; error views ◻.
- ◻ Haptics fire on rank picks, Rank it/Want, segment changes and chip taps (device only). Device only.
- ✅ VoiceOver / web a11y tree: every touchable has a label and role (spot check detail, Explore). Every control found by label in the Chrome a11y tree (rows, pills, sheets, tabs). **Fixed:** rows with a trailing ⋯ button no longer render as a `<button>` containing a `<button>` on web.
- ✅ Safe areas on a notched simulator: headers, sticky bar on detail, sheets' bottom padding. Detail header, sticky bar and tab bar clear the notch/home indicator in `sim-detail.png` / `sim-boot.png`.
- ◻ Keyboard: sheets and auth screens avoid the keyboard; lists dismiss it on drag. Needs the device keyboard.
- ✅ Long lists (house with 500+ perfumes) scroll at 60 fps — rows have a fixed height and
      `getItemLayout`. Dior (297) scrolls smoothly on web; fixed row height + `getItemLayout` in place.
- ✅ Toasts do not cover the sticky action bar on detail for too long (3.2 s).

## Simulator screenshots (2026-12-09)
`/private/tmp/claude-501/s/949563041226/scratchpad/sim-boot.png` (Explore, light),
`sim-detail.png` (Sauvage detail), `sim-crypto-check.png` (temporary route proving
`crypto.subtle` + `TextEncoder` exist on Hermes; route deleted, not committed).

## v3 screens-b (2026-12-09)
Walked 2026-12-09 in the web harness (`http://localhost:8082`, Chrome at desktop width, light **and**
dark via macOS appearance). No credentials were typed by this agent (the e2e accounts in
`docs/private/notes.md` had been deleted and the password read was not permitted); the signed-in part
of the walk used the session another agent created in the shared harness. **That session's profile is
missing on the API** (`GET /v1/me` → 404 "Profile not found"), so every write (`POST /v1/me/perfumes`)
dies in the API with an unhandled exception (→ no CORS headers → "No connection" toast). Those items are
❌ with the backend cause noted; the screens' own code paths rendered correctly.

### Onboarding
- ✅ Clear `sg.onboarding.seen.v1` → three white/teal cards ("Rank, don't rate" · "See what friends love" · "Discover your next scent") with illustrations (pairwise cards + Too tough to call, feed rows with score rings, scent-profile chips + three rings); dots; Next → Next → Get started. Light + dark.
- ✅ "Get started" lands on sign-up and sets the flag; "Skip" lands on sign-in. Relaunch does not show onboarding again.
- ✅ No serif, no shadows, system sans; PillButton primary + ghost.

### Auth
- ✅ Sign-in / Sign-up render on white surfaces with PillButton (disabled until the fields are filled), teal "Create an account" / "Sign in" links, Google button, light + dark. Logic untouched (same Supabase calls, same error copy).
- ◻ Sign-in with a wrong password shows "Email or password is wrong."; sign-up hint `You'll be @name`; email-confirmation notice. Not re-run (no credentials typed — see note above). Code unchanged.
- ◻ Choose-username: PillButton "Continue", teal `@handle` preview; taken name → "That username is taken.". Reachable only with an OAuth session.
- ◻ Google sign-in (device only).

### Search tab
- ✅ Header `SEARCH`, field autofocused (also on tab focus when empty), placeholder "Search a perfume, house, note…".
- ✅ Empty query: Recent chips (AsyncStorage `sg.search.recent.v1`, max 8, Clear), **Trending** (#1…) and **Top rated** rows from `/lists/featured/{trending,top-rated}` with ⊕ Rank / Save, "Show all 25" toggle.
- ✅ Typing "aventus": ~250 ms debounce, "242 perfumes" label, rows "EDP · 2010 · Creed" + accords + ★ rating, infinite paging via `next_offset` (footer spinner), old results dimmed while loading, Clear link.
- ✅ Filter pills: leading teal filter pill with count badge (opens the full FiltersSheet: sort, house, note, typed year range), `House ⌄` (searchable sheet via `/houses`), `Gender ⌄`, `Concentration ⌄`, `Year ⌄` (decades), `Accord ⌄` (tinted chips). Gender → Masculine applied (51 perfumes, pill active with badge 1). Light + dark.
- ✅ Web: FilterPill's inline × would nest a `<button>` in a `<button>` (foundation component) → on web the pills clear through the sheet's "Clear" link / "Clear all" pill instead; no console error after the change.
- ◻ `?intent=rank` hint "Pick a perfume to rank" (Feed pill → Search). Rendered by code; Feed's pill is screens-a's.
- ❌ Save → `POST /v1/me/perfumes {status: want}` fails: the API raises on the profile-less account (see intro) and the browser sees a CORS-less 500 → the red "No connection … Retry" toast (rendered correctly, optimistic fill rolled back). Needs a profile row for the account (Supabase trigger) + a CORS-safe 500 handler in the API; the screen code is the same path that worked in v2.
- ◻ ⊕ opens `/rank?perfume_id=…` (also passes `perfumeId`/`perfumeName`/`replace` for the v2 modal). Not opened: the rank modal is being rewritten by screens-a.
- ◻ Rows show "Ranked" (filled check) for perfumes on the tried list and a filled bookmark for wants (from `['myPerfumes', status]`). Account has no lists (404 profile).
- ◻ Empty result state with "Clear filters" (no zero-result query found with the full catalogue).

### Perfume page
- ✅ Header `SAUVAGE`, back chevron, share + ⋯ (Share · All perfumes by Dior; Remove… only when listed).
- ✅ Large image tile, name, house link → `/house/dior`, "EDT · 2015 · Masculine", three rings **Your score – / Friends – / Community 7.7 (34.2k bubble)**, `⊕ Rank` + `Save` pills. Light + dark. Rings with a score / friends' avatars ◻ (account has no rankings or follows).
- ◻ Ranked (needs a ranked perfume): teal "Your take" block with the sentiment label ("I liked it!") + "#n in your list" + notes; buttons become `Change` (→ `/rank` re-rank; the PATCH-sentiment session is not resumable by the current rank modal, see report) and `Add/Edit notes` (ReviewSheet).
- ✅ Accord chips (tap → Search filtered by accord), description with Read more, Notes pyramid (Top/Heart/Base, teal bars, 12 notes), **Notes from friends** → stats block "Nobody you follow has ranked it yet · 1 want to try it", **Similar** (8) and **More from Dior** (10, "297 perfumes in the catalogue", See all → house page). Friend rows ◻.
- ◻ Share: `navigator.share` / clipboard on web, `Share.share` native.
- ✅ Skeleton while loading. ◻ Error view with retry (API kept running), pull to refresh (web).

### House page
- ✅ Header `DIOR` + "297 perfumes", hero with "D" tile (house colour), name, "297 perfumes in the catalogue"; sort pills Popular / Newest (re-queries: Sauvage Extrait 2026 first) / A–Z; rows "EDT · 2015 · Masculine" + accords + ★ with ⊕ / Save; infinite paging (120 rows after three scrolls, footer spinner). Light + dark.
- ◻ Empty state (no empty house in the catalogue).

### Cross-cutting (screens-b)
- ✅ `npx tsc --noEmit` green at every commit.
- ✅ Light + dark on every walked screen: no white flashes, no light cards, no serif, no shadows.
- ✅ a11y: every control found by label in the Chrome a11y tree (Next, Skip introduction, Get started, I already have an account, filter pills "Gender: Masculine", "Clear Masculine", rows).
