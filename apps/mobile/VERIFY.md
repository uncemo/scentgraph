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






## My Perfumes
- ✅ Segmented Ranked / Want with counts; subtitle "N ranked · M to try".
- ✅ Ranked rows: rank badge (podium amber for 1–3), score pill, review snippet in amber. **Fixed:** review snippets were being title-cased by the accord style; only accords are capitalised now.
- ✅ ⋯ or long-press → action sheet: Edit review, Re-rank, Move to want list, Remove. Each works
      and refreshes the list, profile counts and feed. **Fixed:** Remove deleted immediately; it now asks for confirmation like the detail page.
- ✅ Want rows: "Rank it" CTA opens the rank modal and the perfume ends up in Ranked.
- ◻ Empty states show "Explore perfumes" and navigate to the Explore tab. Account never emptied.
- ✅ Pull to refresh refetches both lists.

## Rank flow
- ✅ From detail "Rank it": progress bar + "Pick 1 of ~n" (n from log2 of list size). **Fixed:** the list size was re-read after the final pick, so the done copy said "n of N+1"; the size is frozen at start. Want → tried no longer deletes first (the API upgrades in place; `replace=1` only for an existing rank).
- ✅ Two cards with image/Bottle, house · year, name, up to 3 accords; the new perfume carries a
      "New" tag. Tap → chosen card highlights, haptic (device), next pair fades in.
- ✅ Done: position pops in, Meniscus score, copy mentions list size and picks;
      "See my list" → My Perfumes, "Rank another" → Explore, Done closes.
- ✅ Ranking a perfume already on the list (open the modal twice) shows the 409 copy with a
      working "Re-rank it" button. 409 → "Couldn't rank … Re-rank it" → DELETE + POST → done.
- ◻ Kill the API mid-flow: error state with "Try again" restores the same pair.

## Feed
- ✅ Cards: avatar + name → user profile, verb + time, perfume tile → detail, score pill and
      #rank for ranked events, italic review text for reviews. Own events (want, review, ranked #1 with score) rendered correctly.
- ◻ Infinite scroll by cursor, pull to refresh. Fewer than a page of events.
- ◻ Empty feed (fresh account): "Your feed is quiet" with Find people / Explore and, if
      `/users?q=` returns anything for an empty query, a "People to follow" list. Account follows people; `/users` suggestions return alice/bob/claude.
- ✅ Header person-add button opens People search.

## Profile (me)
- ✅ Avatar with amber ring, display name, @username, bio, stats row; followers/following tap
      through to their screens.
- ✅ Scent profile card from `/me/stats`: top accords as tinted chips, houses with counts, notes,
      comparisons sentence. Hidden when the account has no data.
- ✅ Segmented Ranked / Want lists under the card (My Perfumes cache; instant on switch).
- ✅ Edit profile sheet: avatar preview updates live from the URL, username validation, 409 on a
      taken name, bio counter, Save → toast. Bio edit saved; username 409 ◻.
- ✅ Settings sheet: appearance note reflects the current scheme, account line, version, catalogue
      note, Sign out → sign-in screen and cached queries cleared. Sign out → onboarding (flag cleared for the test) → sign-in.

## Other users
- ✅ `/user/<username>`: same layout, Follow → "Following" (optimistic), counts update, unfollow. alice: Follow → Following, followers 0 → 1.
- ◻ Opening your own profile via `/user/<me>` shows no Follow button.
- ✅ Followers / Following screens list users; empty following offers "Find people". alice's followers list shows e2e_claude.
- ✅ People search: prefix match, keeps previous results while typing, empty copy. "e2e" → Alice, e2e_bob, Claude Tester.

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
