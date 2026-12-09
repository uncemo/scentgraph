# ScentGraph v3 design — "Beli for perfume"

Reference (the online template we follow): **Beli** (iOS, "Your top restaurants, ranked"),
App Store listing https://apps.apple.com/us/app/beli/id1478375386 (screenshots inspected
2026-12-09) plus two published design critiques:
- https://ixd.prattsi.org/2026/09/a-design-critique-of-beli-restaurant-discovery-and-social-platform/
- https://ixd.prattsi.org/2022/02/design-critique-beli-ios-app/
We copy the interaction model and visual language (not assets, not the wordmark).
ScentGraph = Beli with perfumes instead of restaurants.

## Visual language (what the screenshots show)
- **Surfaces:** pure white background (`#FFFFFF`), no paper tint, no card shadows. Separation
  by 1 px hairlines (`#E5E7EB`) and whitespace. Dark mode: `#0F1413` background, `#182020` cards.
- **Accent:** deep teal `#0B5B5B` (logo, active tab underline, primary buttons, filter chip
  tint, bookmark fill). Hover/pressed `#094A4A`. Tint `rgba(11,91,91,0.10)`.
- **Score colour:** scores are shown in a **circular badge**: white fill, 1.5 px ring, number in
  the ring colour, 13–15 px semibold. Ring colour by score: ≥ 8.0 green `#1E8E5A`, 5.0–7.9
  amber `#D98E04`, < 5.0 red `#D14343`. A small dark-teal count bubble (`2k`) may hang off
  the bottom-right of the ring (community count).
- **Map pins / list pills:** green rounded pills with icon + score (we use the same pill for
  "ranked" markers in lists and carousels).
- **Typography:** system sans only (SF Pro / Roboto). No serif. Screen titles 13 px uppercase
  tracking 1 centred in the header (`MY LISTS`), section titles 22 px bold with a chevron
  (`Restaurants ⌄`), body 15 px, meta 13 px grey `#6B7280`, names bold inline in sentences
  ("**Judy** ranked **Rosario's**").
- **Tabs inside screens:** text tab bar, 15 px, active = bold ink + 2 px teal underline,
  inactive grey (`Been · Want to Try · Recs · Guides · More ⌄`).
- **Filter row:** horizontally scrolling outlined pills (`City ⌄`, `Reserve`, `Open now`,
  `Cuisine ⌄`), 34 px tall, radius 999, 1 px hairline; the leading filter icon pill is teal-tinted
  and shows a count badge when filters are active.
- **Primary pill buttons:** teal fill, white text, radius 999 (`Reserve now`, `Recs Nearby`,
  `View Map` floating bottom-right).
- **Cards:** list rows, not shadowed cards. Row = title bold 17 px, meta line 13 px grey
  (`$$$$ | Caribbean` → for us `EDP · 2015 · Dior`), second meta line, score ring right, action
  icons (`⊕` add, bookmark) bottom-right of the row, hairline below.
- **Feed card:** avatar 40 px, sentence "**Judy** ranked **Rosario's** with **Eliot Frost**",
  meta line with icon (`🍴 Astoria, Queens · ↻ 1 visit`), score ring top-right, **two photos
  side by side** with radius 12, "**Notes:** …", counts line (`❤ 131 · 422 bookmarks`), action
  row heart / send / ⊕ / bookmark, date, then comments. For us: bottle image + house image
  (or one image), "Notes:" = review, "bookmarks" = people who want it.
- **Icons:** thin outline (Ionicons outline set), 22–24 px; filled variants only for active state.
- **Header:** white, centred uppercase title, left back chevron, right share / more (…).
- **Home/Feed top:** search field "Search a perfume, member, etc", under it a row of teal pills
  (for us: `Rank a perfume`, `Trending`, `Recs for you`), then **Featured Lists** carousel of
  image cards with "You've tried 3 of 10", then **Your Feed**.

## Interaction model (Beli's, mapped to perfumes)
- **Add (⊕) → sentiment → compare.** Tapping ⊕ on any perfume opens the rank sheet:
  1. "How was it?" three big reaction buttons: **I liked it!** / **It was fine** / **I didn't like it**
  2. Pairwise cards: "Which do you prefer?" two perfume cards side by side; tap one; a
     **Too tough to call** text button underneath (places it at the midpoint and ends the search).
  3. Result: "Ranked #3 of 12 · 8.6" with the score ring, Add notes field, Done.
  Comparisons only happen inside the same sentiment bucket; scores live in bucket ranges
  (liked 7.0–10.0, fine 4.0–6.9, disliked 0.0–3.9) so a disliked perfume can never outscore a liked one.
- **Lists tab** = "MY LISTS": `Tried · Want to try · Recs` text tabs; filters (sort, house,
  gender, concentration); rows with score ring; ⊕ and bookmark actions; count in header.
- **Perfume page:** large image, name, house, `EDP · 2015 · Unisex`, three score rings in a row
  (**Your score** / **Friends** / **Community**), buttons `⊕ Rank` (teal) and `Bookmark`
  (outlined), accords as chips, notes pyramid, "Notes from friends" (reviews with avatars),
  "Similar", "More from <house>".
- **Profile:** avatar, name, @username, bio, stats row `Tried · Want · Followers · Following`
  (tappable), **Scent profile** (top accords/notes/houses as chips), rank badge ("#42 on the
  leaderboard"), then the ranked list (same rows).
- **Leaderboard:** `Friends · Everyone` tabs, rows `#rank · avatar · name · N ranked`, your own
  row pinned at the bottom.
- **Feed:** as above; like (heart) on an item; tap name → profile; tap perfume → page.
- Empty states always carry one teal action ("Rank your first perfume").

## Things the critiques flag — do not repeat
- Icon-only actions in a crowded row: label them (`Save`, `Rank`), max three per row.
- Hidden interactivity: things that can be tapped look tappable (chevrons, underlines).
- Cross-category comparisons confuse: show the sentiment bucket label during comparisons
  ("Comparing with perfumes you liked").
- "See all" too small: use a full-width "Explore featured lists ›" row.
