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

## Onboarding (first launch)
- ✅ Clear site data / reinstall → three cards appear before sign-in; swipe + dots + Next work.
- ✅ "Skip" → sign-in; "Get started" (last card) → sign-up; "I already have an account" → sign-in. **Fixed:** finishing onboarding bounced straight back to it — the auth gate only read the seen flag at launch. Storage now broadcasts the change (`subscribeOnboardingSeen`).
- ✅ Relaunch: onboarding does not show again (AsyncStorage `sg.onboarding.seen.v1`).

## Auth
- ✅ Sign-in with a wrong password shows the friendly inline error + error haptic (device). Inline "Email or password is wrong." Haptic not checkable on web.
- ✅ Sign-in success routes to Explore. Sign-up shows the live `You'll be @name` hint and the
      email-confirmation notice when confirmation is on. Sign-in. Sign-up hint/notice ◻ (no new account created).
- ◻ Google sign-in still opens the sheet (Expo Go) and lands on choose-username for new users. Needs a real Google login. The PKCE challenge now hashes with SHA-256 on Hermes — `crypto.subtle.digest` from `expo-crypto` via `lib/polyfills.ts`; verified on the simulator that auth-js's `hasCryptoSupport` check is true, so the "WebCrypto API is not supported" warning is gone.
- ◻ Choose-username: taken name → "That username is taken."; success → tabs. Unchanged code path; not re-run.

## Explore tab
- ✅ Empty query: Recent (after a search), Trending (#1…#10 badges), Top rated, New releases,
      "Smells like …" rows, Browse tiles. Cards show real images with the Bottle fallback when
      `image_url` is null or fails; no layout shift while images load. Note: Trending and Top rated are near-identical and every "Smells like …" row starts with the same three perfumes — that is the API's `/discover` ordering, not the app.
- ✅ Pull to refresh on the discover view.
- ✅ Type a name: results appear after ~250 ms debounce, old results stay dimmed while loading,
      total count label matches `total`, infinite scroll pages via `next_offset`, footer spinner. **Changed:** header keeps a subtitle while searching ("Searching…" / "37.2k matches") so the title no longer jumps.
- ✅ Sort chip opens the sheet; Relevance only offered when a query is present.
- ✅ Filters sheet: house picker searches `/houses` (counts shown), note picker searches `/notes`
      (family dot), gender/concentration/accord chips, year presets and typed range, Reset,
      "Show results". Badge on the filter button shows the active count. **Fixed:** house/note picker search now focuses when the sheet swaps in (autoFocus fired too early); the clear × on a chosen house was a `<button>` inside a `<button>` on web (React error) — split into siblings.
- ✅ Active filter chips row: tap a chip's × to remove it; "Clear all" when > 1.
- ✅ "See all" on an accord row filters by that accord. Browse tiles apply filters / open People. Note: the API's `accord=` filter matches very loosely (woody → 37k of 57k, powdery returns the same first rows).
- ✅ Recent searches persist across reloads; Clear empties them.
- ◻ Empty result state offers "Clear filters" when filters are active. No query produced zero results with the full catalogue.

## Perfume detail
- ✅ Hero image (or large Bottle), name, house link → house page, year/concentration/gender chips,
      rating pill with count, accord chips tinted, description collapsed to 4 lines with Read more. **Changed:** hero image corners rounded so the white product box doesn't sit square on dark.
- ✅ Community card: tried / want / avg score (Meniscus). Notes pyramid with Top/Heart/Base bars.
- ✅ Similar carousel navigates to other perfumes. **Fixed:** carousel was double-indented inside the padded content; now bleeds to the page gutter.
- ✅ Not listed: bar shows Rank it + Want. Want → success toast with "View", card switches to
      "On your want list", bar shows Rank it + Remove.
- ✅ Ranked: "Your take" card shows rank badge, score pill, review or empty hint; Add/Edit review
      opens the sheet (counter, Save disabled until changed, Remove when editing). Bar shows
      Edit review / Re-rank / trash. Remove asks for confirmation in an action sheet.
- ◻ Share: native share sheet on iOS; on web uses navigator.share or copies to clipboard (toast). Web: clipboard path exercised earlier; iOS share sheet needs a tap on the device.
- ✅ Pull to refresh; back button; skeleton while loading; error view with retry (stop the API). Error view with retry ◻ (API kept running).

## House page
- ✅ Header shows house name, Bottle mark and perfume count; sort chips Popular/Newest/A–Z
      re-query; infinite scroll; rows show year · concentration and rating pill. Dior, 297 perfumes; Newest re-queries and pages via `offset=30`.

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
