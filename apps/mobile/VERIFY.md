# Mobile verification checklist

Everything below was built against the v2 API contract (`docs/plan-2026-12-09.md`) while
Supabase Auth was paused, so none of it has been clicked through yet. `tsc --noEmit` is clean
and `expo export --platform web` builds. Run this list once Supabase is back, first in the web
harness (`http://localhost:8082`, Chrome, Metro already on 8082) and then in the iOS simulator
(`npx expo start --port 8082` → `i`). Tick items as they pass; log anything broken in
`docs/session-log.md` under the mobile heading.

Test accounts live in `docs/private/notes.md` (gitignored). Use `e2e_claude` for the walkthrough;
`e2e_alice` has six ranked perfumes and a review if you need a populated public profile.

## Setup
- [ ] API running on :8000 against the imported catalogue (10k+ rows), `/v1/discover` returns data.
- [ ] Web harness loads with no red box; console free of errors (expo-image, async-storage on web).
- [ ] Toggle macOS appearance (System Settings → Appearance) — the app follows it live. Repeat each
      screen below in dark mode at least once: no white flashes, no unreadable text, no light cards.

## Onboarding (first launch)
- [ ] Clear site data / reinstall → three cards appear before sign-in; swipe + dots + Next work.
- [ ] "Skip" → sign-in; "Get started" (last card) → sign-up; "I already have an account" → sign-in.
- [ ] Relaunch: onboarding does not show again (AsyncStorage `sg.onboarding.seen.v1`).

## Auth
- [ ] Sign-in with a wrong password shows the friendly inline error + error haptic (device).
- [ ] Sign-in success routes to Explore. Sign-up shows the live `You'll be @name` hint and the
      email-confirmation notice when confirmation is on.
- [ ] Google sign-in still opens the sheet (Expo Go) and lands on choose-username for new users.
- [ ] Choose-username: taken name → "That username is taken."; success → tabs.

## Explore tab
- [ ] Empty query: Recent (after a search), Trending (#1…#10 badges), Top rated, New releases,
      "Smells like …" rows, Browse tiles. Cards show real images with the Bottle fallback when
      `image_url` is null or fails; no layout shift while images load.
- [ ] Pull to refresh on the discover view.
- [ ] Type a name: results appear after ~250 ms debounce, old results stay dimmed while loading,
      total count label matches `total`, infinite scroll pages via `next_offset`, footer spinner.
- [ ] Sort chip opens the sheet; Relevance only offered when a query is present.
- [ ] Filters sheet: house picker searches `/houses` (counts shown), note picker searches `/notes`
      (family dot), gender/concentration/accord chips, year presets and typed range, Reset,
      "Show results". Badge on the filter button shows the active count.
- [ ] Active filter chips row: tap a chip's × to remove it; "Clear all" when > 1.
- [ ] "See all" on an accord row filters by that accord. Browse tiles apply filters / open People.
- [ ] Recent searches persist across reloads; Clear empties them.
- [ ] Empty result state offers "Clear filters" when filters are active.

## Perfume detail
- [ ] Hero image (or large Bottle), name, house link → house page, year/concentration/gender chips,
      rating pill with count, accord chips tinted, description collapsed to 4 lines with Read more.
- [ ] Community card: tried / want / avg score (Meniscus). Notes pyramid with Top/Heart/Base bars.
- [ ] Similar carousel navigates to other perfumes.
- [ ] Not listed: bar shows Rank it + Want. Want → success toast with "View", card switches to
      "On your want list", bar shows Rank it + Remove.
- [ ] Ranked: "Your take" card shows rank badge, score pill, review or empty hint; Add/Edit review
      opens the sheet (counter, Save disabled until changed, Remove when editing). Bar shows
      Edit review / Re-rank / trash. Remove asks for confirmation in an action sheet.
- [ ] Share: native share sheet on iOS; on web uses navigator.share or copies to clipboard (toast).
- [ ] Pull to refresh; back button; skeleton while loading; error view with retry (stop the API).

## House page
- [ ] Header shows house name, Bottle mark and perfume count; sort chips Popular/Newest/A–Z
      re-query; infinite scroll; rows show year · concentration and rating pill.

## My Perfumes
- [ ] Segmented Ranked / Want with counts; subtitle "N ranked · M to try".
- [ ] Ranked rows: rank badge (podium amber for 1–3), score pill, review snippet in amber.
- [ ] ⋯ or long-press → action sheet: Edit review, Re-rank, Move to want list, Remove. Each works
      and refreshes the list, profile counts and feed.
- [ ] Want rows: "Rank it" CTA opens the rank modal and the perfume ends up in Ranked.
- [ ] Empty states show "Explore perfumes" and navigate to the Explore tab.
- [ ] Pull to refresh refetches both lists.

## Rank flow
- [ ] From detail "Rank it": progress bar + "Pick 1 of ~n" (n from log2 of list size).
- [ ] Two cards with image/Bottle, house · year, name, up to 3 accords; the new perfume carries a
      "New" tag. Tap → chosen card highlights, haptic (device), next pair fades in.
- [ ] Done: position pops in, Meniscus score, copy mentions list size and picks;
      "See my list" → My Perfumes, "Rank another" → Explore, Done closes.
- [ ] Ranking a perfume already on the list (open the modal twice) shows the 409 copy with a
      working "Re-rank it" button.
- [ ] Kill the API mid-flow: error state with "Try again" restores the same pair.

## Feed
- [ ] Cards: avatar + name → user profile, verb + time, perfume tile → detail, score pill and
      #rank for ranked events, italic review text for reviews.
- [ ] Infinite scroll by cursor, pull to refresh.
- [ ] Empty feed (fresh account): "Your feed is quiet" with Find people / Explore and, if
      `/users?q=` returns anything for an empty query, a "People to follow" list.
- [ ] Header person-add button opens People search.

## Profile (me)
- [ ] Avatar with amber ring, display name, @username, bio, stats row; followers/following tap
      through to their screens.
- [ ] Scent profile card from `/me/stats`: top accords as tinted chips, houses with counts, notes,
      comparisons sentence. Hidden when the account has no data.
- [ ] Segmented Ranked / Want lists under the card (My Perfumes cache; instant on switch).
- [ ] Edit profile sheet: avatar preview updates live from the URL, username validation, 409 on a
      taken name, bio counter, Save → toast.
- [ ] Settings sheet: appearance note reflects the current scheme, account line, version, catalogue
      note, Sign out → sign-in screen and cached queries cleared.

## Other users
- [ ] `/user/<username>`: same layout, Follow → "Following" (optimistic), counts update, unfollow.
- [ ] Opening your own profile via `/user/<me>` shows no Follow button.
- [ ] Followers / Following screens list users; empty following offers "Find people".
- [ ] People search: prefix match, keeps previous results while typing, empty copy.

## Cross-cutting
- [ ] Every list has a skeleton, an empty view and an error view with Retry (stop the API to check).
- [ ] Haptics fire on rank picks, Rank it/Want, segment changes and chip taps (device only).
- [ ] VoiceOver / web a11y tree: every touchable has a label and role (spot check detail, Explore).
- [ ] Safe areas on a notched simulator: headers, sticky bar on detail, sheets' bottom padding.
- [ ] Keyboard: sheets and auth screens avoid the keyboard; lists dismiss it on drag.
- [ ] Long lists (house with 500+ perfumes) scroll at 60 fps — rows have a fixed height and
      `getItemLayout`.
- [ ] Toasts do not cover the sticky action bar on detail for too long (3.2 s).
