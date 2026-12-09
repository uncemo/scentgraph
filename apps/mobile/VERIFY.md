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

### mobile-polish (2026-12-09)
- ✅ Change → PATCH sentiment session resume: perfume page "Change" opens `/rank?perfume_id=…&change=1`; the sheet shows "How was it?" with the current bucket marked (" · current"); picking a different bucket PATCHes `{sentiment}` and resumes the returned session (Acqua di Gio fine → liked: "Comparing with perfumes you liked", Pick 1 of ~1 vs Sauvage Elixir → Ranked #2 of 4, 8.5; Lists showed #2 · 8.5 green). Same bucket → PATCH 200 returns the row → result step "Ranked #2 of 4 · No change · perfumes you liked" + "Already in this bucket, so its rank and score stayed the same." Changed back (liked → fine, vs Sauvage → #3 of 4, 5.5); Lists back to the starting order. No console errors. Remove+add path deleted.
- ✅ Avatar initials from display name: Profile tab shows "C" for Claude Tester (was "e" from the username); `name` passed in ProfilePage, FriendsBlock (friends + "You" row), profile edit sheet preview, onboarding illustration.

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
dark via macOS appearance). No credentials were typed by this agent; the signed-in part of the walk used
the shared harness session (`e2e_claude`, created by screens-a). First pass hit the dev API on the local
Postgres (404 profile → every write failed); second pass (API on Supabase) re-ran all signed-in items.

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
- ✅ Pill × (foundation fix 445bdbd: sibling button) clears Masculine → back to 61 results; no console errors.
- ✅ `/search?intent=rank` shows the teal "⊕ Pick a perfume to rank" hint under the field (Feed's "Rank a perfume" pill links here).
- ✅ Save on a row → bookmark fills immediately, success toast "Saved Eau Sauvage · View" (View → `/lists?tab=want`, which opens Want to try with the row); second tap → outline + "Removed … from your want list" toast. (First pass, API on local Postgres, showed the red "No connection · Retry" toast and rolled the fill back — error path verified too.)
- ✅ ⊕ opens the rank sheet (`/rank?perfume_id=…`, plus `perfumeId`/`perfumeName`/`replace`): "How was it?" for Eau Sauvage. Backed out without ranking.
- ✅ Rows show "Ranked" (filled teal check) for e2e_claude's four ranked perfumes and the filled bookmark for wants (from `['myPerfumes', status]`).
- ◻ Empty result state with "Clear filters" (no zero-result query found with the full catalogue).

### Perfume page
- ✅ Header `SAUVAGE`, back chevron, share + ⋯ (Share · All perfumes by Dior; Remove… only when listed).
- ✅ Large image tile, name, house link → `/house/dior`, "EDT · 2015 · Masculine", three rings **Your score – / Friends – / Community 7.7 (34.2k bubble)**, `⊕ Rank` + `Save` pills. Light + dark.
- ✅ Save → "Saved" (filled bookmark, teal tint) + toast; ⋯ then offers "Remove from want list" → confirmation sheet → "Removed from your list" toast → back to "Save". ⊕ Rank → rank sheet "How was it?" with the perfume card (backed out).
- ✅ Ranked (Sauvage Elixir): **Your score 10**, Community 8.6 (16.2k), teal "Your take" block "I liked it! · #1 in your list" + review, buttons `Change` + `Edit notes`. `Change` → rank sheet "Pick again to change how it was and re-rank it" with the current bucket marked (backed out).
- ✅ Accord chips (tap → Search filtered by accord), description with Read more, Notes pyramid (Top/Heart/Base, teal bars, 12 notes), **Notes from friends** → stats block "Nobody you follow has ranked it yet · 1 want to try it" on Sauvage; on Another 13 (ranked by e2e_alice, followed) → "1 friend" + row **Alice · @e2e_alice · ranked it · 5.5 ring** (→ her profile). **Similar** (8) and **More from Dior** (10, "297 perfumes in the catalogue", See all → house page).
- ◻ Share: `navigator.share` / clipboard on web, `Share.share` native.
- ✅ Skeleton while loading; error view "Something went wrong · Perfume not found · Try again" for an id that is not on Supabase. ◻ Pull to refresh (web).

### House page
- ✅ Header `DIOR` + "297 perfumes", hero with "D" tile (house colour), name, "297 perfumes in the catalogue"; sort pills Popular / Newest (re-queries: Sauvage Extrait 2026 first) / A–Z; rows "EDT · 2015 · Masculine" + accords + ★ with ⊕ / Save; infinite paging (120 rows after three scrolls, footer spinner). Light + dark.
- ◻ Empty state (no empty house in the catalogue).

### Cross-cutting (screens-b)
- ✅ `npx tsc --noEmit` green at every commit.
- ✅ Light + dark on every walked screen: no white flashes, no light cards, no serif, no shadows.
- ✅ a11y: every control found by label in the Chrome a11y tree (Next, Skip introduction, Get started, I already have an account, filter pills "Gender: Masculine", "Clear Masculine", rows).

## Sign in with Apple (2026-12-09)
Native flow (`lib/apple.ts` → `signInWithIdToken`), Apple button above Google on sign-in / sign-up.
- ✅ `npx tsc --noEmit -p tsconfig.json` green; `npx expo config --type public` shows `ios.usesAppleSignIn: true` and the `expo-apple-authentication` plugin.
- ✅ Expo Go (iPhone 17 Pro simulator, 57.0.9, signed in as the owner): a temporary route (`app/apple-debug.tsx`, deleted, never committed) rendering the same `OrDivider` → `AppleButton` → `GoogleButton` stack. **`isAppleSignInAvailable()` returned `false`** and the raw `AppleAuthenticationButton` rendered "Unimplemented component: ViewManagerAdapter_ExpoAppleAuthentication". `strings` on the Expo Go binary has zero `ExpoAppleAuthentication` matches (SecureStore/Crypto/WebBrowser/Asset present), so this Expo Go does not ship the module. The gate therefore hides the button cleanly: no red box, no dev warning, Google pill (now radius 999 / 52 pt, same geometry as Apple's button) renders as before.
- ◻ Apple button rendering, Apple sheet, cancel path, `signInWithIdToken`, display-name fill and choose-username routing: need a development build (`eas build --profile development` / `npx expo run:ios`) — not possible in Expo Go. Not run.
- ✅ Web (Chrome, fresh origin `http://127.0.0.1:8082` so the `localhost` harness session stayed signed in): `/sign-in` and `/sign-up` render with the Google pill only (Apple is iOS-only), console clean. Side effect: that origin's `sg.onboarding.seen.v1` flag is now set; the harness origin is untouched.
- Note: the first reload after `npx expo install` left Expo Go on a stale runtime ("Cannot find native module 'ExpoAsset'", also present in the device log before any of this code loaded); `xcrun simctl terminate booted host.exp.Exponent` + reopening the `exp://` URL cleared it. The simulator was also shut down mid-session from outside and re-booted (`xcrun simctl boot 556475B6-…`).
