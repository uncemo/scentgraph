# Mobile components — v3 Beli (2026-12-09)

One line per component. All read tokens from `useTheme()` (`t.colors`, `t.type`, `t.spacing`, `t.radius`, `t.scoreColor(score)`).
Tokens: `t.colors.accent / accentDeep / accentTint / accentSoft / onAccent`, `scoreHigh / scoreMid / scoreLow`, `heart`, `paper / paperDeep / card`, `ink / ink2 / muted`, `hairline / hairlineStrong`, `danger / success`.
Type: `t.type.screenTitle` (13 upper, tracking 1), `h2` (22 bold), `title` (17 bold), `body` (15), `bodyStrong`, `meta` (13), `caption` (12), `tab` (15), `eyebrow`. No serif; `fontFamily` is never set.
`v2` = kept only so old screens compile; prefer the v3 component named next to it.

## Core (v3)

- **ScoreRing** `{ score: number|null, size?: 's'|'m'|'l'|number (32/40/56), count?: number (teal bubble), label?: string (caption under), color?: string, emptyText?: string, style? }` — ring + number coloured green ≥ 8 / amber ≥ 5 / red; null → dashed muted "–". `ringDiameter(size)` helper.
- **TextTabs** `{ tabs: {value, label, count?}[], value, onChange, scrollable?, noBorder?, style? }` — underline text tabs, hairline under the bar. Generic over the value string type.
- **FilterPills** `{ children, inset?, style? }` horizontal scroll row. **FilterPill** `{ label, active?, onPress, chevron?, icon?, onClear?, accessibilityLabel? }` 34 px outlined pill (active = teal tint). **FilterIconPill** `{ count?, onPress, icon? }` leading teal pill with count badge. `FILTER_PILL_HEIGHT = 34`.
- **PillButton** `{ label, onPress, variant?: 'primary'|'outlined'|'ghost'|'danger', size?: 'sm'|'md'|'lg' (32/40/48), icon?, trailingIcon?, loading?, disabled?, fullWidth?, haptics?, style? }` — radius 999; primary = teal fill.
- **ListRow** `{ perfume, onPress?, onLongPress?, rank?, score?: number|null (ring; null = empty ring; omit = none), scoreCount?, meta? (default "EDP · 2015 · House"), detail?: string|null (default top-3 accords; null hides), onAdd?, added?, onBookmark?, bookmarked?, showRating?, trailing?, chevron?, divider? }` — 92 px row (`LIST_ROW_HEIGHT`), image tile 52×64, bold title, two grey meta lines, ring + labelled ⊕/bookmark actions right, hairline below.
- **FeedCard** `{ item: FeedEvent, onLike?(item), onAdd?(item), onBookmark?(item), bookmarked?, onPressUser?(item), onPressPerfume?(item), hideImages? }` — avatar 40, "**Name** ranked **Perfume**", meta line, ScoreRing top-right, two tiles (bottle + house), "Notes:" review, "131 likes · 422 want it", Like/Rank/Save row (labelled), date. Renders `item.liked_by_me`/`item.likes` as given (update optimistically). Default taps push `/user/[username]` and `/perfume/[id]`.
- **FeaturedListCard** `{ list: FeaturedListSummary, onPress, width? (180) }` — image card with title over a dark wash, "You've tried 3 of 10" under. `FEATURED_CARD_WIDTH`, `FEATURED_CARD_GAP`.
- **StatsRow** `{ items: {label, value: number|string, onPress?}[], bordered? (true), style? }` — `Tried · Want · Followers · Following`; cells with onPress are tappable.
- **UserRow** `{ user: Profile, trailing?, onPress? (default → /user/[username]), rank?, meta? (default "@handle · bio"), highlight? (teal tint + ring, your pinned row), divider? }` — 64 px (`USER_ROW_HEIGHT`).
- **Header** `{ title, subtitle?, left?, right?, onBack?: (() => void)|true, children?, border? (true), noInset?, large? }` — white, centred 13 px uppercase title, 44 px row + safe-area; children render under full-width. **HeaderButton** `{ icon, onPress, accessibilityLabel, color?, disabled? }` 44 pt icon action for the slots. `HEADER_ROW_HEIGHT = 44`.
- **SearchField** `{ value, onChangeText, onClear?, compact?, onPress?, ...TextInputProps }` — grey fill, radius 12, teal border on focus; with `onPress` it renders a non-editable lookalike (Feed → Search). forwardRef to TextInput.
- **Sheet** `{ visible, onClose, title?, subtitle?, headerRight?, footer?, tall?, flat?, hideClose?, children }` bottom sheet (works on web). **ActionSheet** `{ visible, onClose, title?, subtitle?, actions: {label, icon?, destructive?, onPress}[] }`.
- **Chip** `{ label, family?: string|null (olfactive tint), icon?, trailingIcon?, selected? (teal fill), onPress?, size?: 'sm'|'md', outlined?, style? }` — accords, notes, scent-profile items. **RatingPill** `{ rating (0–5), count?, size?, onDark? }`. **ScorePill** (v2 → ScoreRing). `formatCount` re-exported (lives in `lib/format`).
- **Avatar** `{ username, uri?, size? (44), ring? (teal) }` — image or initial on a username-derived tint.
- **PerfumeImage** `{ perfume: Pick<Perfume,'image_url'|'house'|'name'>, size, height?, tile?, style? }` — remote image with Bottle fallback; `tile` = grey rounded box.
- **EmptyState** `{ icon?, title, body?, actionLabel?, onAction?, action?: ReactNode, compact?, tone?: 'accent'|'danger', style? }` — teal-tinted icon circle, one teal pill action.
- **StateViews**: `LoadingView`, `ErrorView { message?, error?, onRetry?, compact? }`, `ListFooterLoading { visible }`, `SkeletonBlock { width, height, radius?, style? }`, `ListSkeleton { rows?, withRank?, withRing? }` (mirrors ListRow), `UserListSkeleton { rows? }`, `FeedSkeleton { cards? }`, `DetailSkeleton`, `ProfileSkeleton`, `EmptyView` (v2 → EmptyState, `hint` = body).
- **Toast**: wrap once in `ToastProvider` (done in `app/_layout.tsx`); `const toast = useToast(); toast.show(msg, { action? , durationMs? }) / toast.success(msg) / toast.error(msg, { action: { label, onPress } })`.
- **Icon** `{ name: IconName (Ionicons), size? (20), color? }`.
- **Tappable** Pressable with press-scale, for cards. `{ style, children, scaleTo?, ...PressableProps }`.
- **Section**: `SectionHeader { title, subtitle?, actionLabel?, onAction?, right? }` (22 px bold + teal "See all ›"), `PerfumeCarousel { perfumes, loading?, ranked?, hideWhenEmpty?, cardWidth?, ...SectionHeaderProps }`.
- **PerfumeCard** `{ perfume, score?, rank?, width? (148), onPress? }` vertical carousel card. `PERFUME_CARD_WIDTH`, `PERFUME_CARD_GAP`.
- **FollowButton** `{ userId, username, following, size?, onChanged?, style? }` — optimistic follow/unfollow with toast.
- **ReviewSheet** `{ visible, onClose, perfume, initial }` — edit the review (`REVIEW_MAX = 600`).
- **FiltersSheet** `{ visible, onClose, value: Filters, onApply, hasQuery, resultCount? }` — full filter sheet (sort, house, gender, concentration, accord, note, year). Filters model in `lib/filters.ts`.
- **AuthForm**: `AuthScreen { title, subtitle, children, footer?, topLeft? }`, `Field { icon?, hint?, label?, maxLength?, showCount?, ...TextInputProps }`, `PrimaryButton`, `GoogleButton`, `OrDivider`, `FormError { message }`, `FormNotice { message }`.
- **NotePill** `{ label, family?, onPress? }`, **AccordChip** `{ accord, size?, onPress?, selected? }` — Chip wrappers.
- **Bottle** `{ houseName, size?, tint?, plain? }` SVG flacon fallback; `bottleHeight(size)`.
- **UserList** `{ users, isPending, isError, error?, refetch, isRefetching?, emptyTitle, emptyHint?, emptyIcon?, emptyAction?, keyboardShouldPersistTaps? }` — FlatList of UserRows with states.
- **ProfileView** (v2 profile layout; screens-a will replace) `{ profile: PublicProfile, self?, actions?, topBar?, stats?, statsLoading?, refreshing?, onRefresh? }`.

## v2 wrappers (compile-only; replace when you touch a screen)

- **Button** `{ label, onPress, variant?: 'primary'|'secondary'|'ghost'|'danger'|'ink', size?: 'lg'|'md'|'sm', icon?, loading?, disabled?, style? }` → PillButton. **IconButton** `{ icon, onPress, size?, tone?, accessibilityLabel }` → HeaderButton.
- **ScreenHeader** `{ title, subtitle?, right?, left?, children? }` → Header. `eyebrow`/`compact` ignored.
- **SegmentedControl** `{ options, value, onChange }` → TextTabs.
- **PerfumeRow** `{ perfume, onPress?, onLongPress?, rank?, score?, subtitle?, trailing?, chevron?, showRating?, detail? }` → ListRow. `PERFUME_ROW_HEIGHT === LIST_ROW_HEIGHT`. **RankBadge** `{ rank, size? }` still exported.
- **Meniscus** `{ score, size?, label? }` → ScoreRing.

## lib helpers worth knowing

- `lib/format`: `formatCount(n)`, `perfumeMeta(p)` → "EDP · 2015 · Dior", `perfumeFacts(p)` → "EDP · 2015 · Unisex", `timeAgo(iso)`, `plural`, `capitalize`, `shareText`, `estimateComparisons`.
- `constants/theme`: `scoreColor(score, palette)`, `sentimentForScore(score)`, `sentimentLabel` ("I liked it!" / "It was fine" / "I didn't like it"), `houseColor(name)`, `lighten/darken/alpha`, `familyTint`.
- `lib/api`: see function docstrings; v3 adds `getRecs`, `getLeaderboard(scope)`, `likeFeedItem/unlikeFeedItem`, `getFeaturedLists/getFeaturedList(slug)`, `getUserStats(username)`, `answerRank(session, winnerId | { too_tough: true })`, `addMyPerfume({ perfume_id, status: 'tried', sentiment })`, `updateMyPerfume(id, { sentiment })` (returns a RankStep; `isRankStep(x)` narrows).
- `lib/haptics`: `haptic.select() / light() / tap() / success() / warning() / error()` (no-ops on web).
