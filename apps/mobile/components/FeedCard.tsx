// Feed card (Beli): avatar 40, sentence "**Judy** ranked **Rosario's**", meta line with icon,
// score ring top-right, two images side by side (bottle + house tile), "Notes:" review,
// counts line "❤ 131 · 422 want it", labelled action row (Like / Rank / Save), date.
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { makeStyles, useTheme } from '@/lib/theme';
import { houseColor, lighten, alpha } from '@/constants/theme';
import { Avatar } from '@/components/Avatar';
import { Icon, IconName } from '@/components/Icon';
import { PerfumeImage } from '@/components/PerfumeImage';
import { ScoreRing } from '@/components/ScoreRing';
import { formatCount, perfumeMeta, timeAgo } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import type { FeedEvent } from '@/types/api';

interface FeedCardProps {
  item: FeedEvent;
  /** Toggle like; the card renders `item.liked_by_me` / `item.likes` so update them optimistically. */
  onLike?: (item: FeedEvent) => void;
  /** ⊕ "Rank" on the perfume. Hidden when omitted. */
  onAdd?: (item: FeedEvent) => void;
  /** Bookmark "Save" (want). Hidden when omitted. */
  onBookmark?: (item: FeedEvent) => void;
  bookmarked?: boolean;
  /** Default: push /user/[username]. */
  onPressUser?: (item: FeedEvent) => void;
  /** Default: push /perfume/[id]. */
  onPressPerfume?: (item: FeedEvent) => void;
  /** Hide the two-image strip (compact lists). */
  hideImages?: boolean;
}

function verbFor(item: FeedEvent): string {
  switch (item.type) {
    case 'ranked':
      return 'ranked';
    case 'wanted':
      return 'wants to try';
    case 'reviewed':
      return 'reviewed';
    default:
      return 'added';
  }
}

export function FeedCard({ item, onLike, onAdd, onBookmark, bookmarked, onPressUser, onPressPerfume, hideImages }: FeedCardProps) {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const user = item.user;
  const perfume = item.perfume;
  const name = user.display_name || user.username;
  const houseName = perfume?.house?.name ?? perfume?.house_name ?? '';
  const score = item.score ?? item.payload?.score ?? null;
  const review = item.review ?? item.payload?.review ?? null;
  const tint = houseColor(houseName || '?');

  const goUser = () => (onPressUser ? onPressUser(item) : router.push(`/user/${user.username}`));
  const goPerfume = () => {
    if (!perfume) return;
    if (onPressPerfume) onPressPerfume(item);
    else router.push(`/perfume/${perfume.id}`);
  };

  return (
    <View style={styles.card}>
      {/* head */}
      <View style={styles.head}>
        <Pressable onPress={goUser} accessibilityRole="button" accessibilityLabel={`${name}'s profile`}>
          <Avatar username={user.username} name={user.display_name} uri={user.avatar_url} size={40} />
        </Pressable>
        <View style={styles.headText}>
          <Text style={styles.sentence}>
            <Text style={styles.strong} onPress={goUser} suppressHighlighting>
              {name}
            </Text>{' '}
            {verbFor(item)}{' '}
            {perfume ? (
              <Text style={styles.strong} onPress={goPerfume} suppressHighlighting>
                {perfume.name}
              </Text>
            ) : (
              <Text style={styles.strong}>a perfume</Text>
            )}
          </Text>
          {perfume ? (
            <View style={styles.metaRow}>
              <Icon name="flask-outline" size={13} color={t.colors.muted} />
              <Text style={styles.meta} numberOfLines={1}>
                {perfumeMeta({ ...perfume, house: perfume.house ?? { id: '', name: houseName, slug: '' } })}
                {item.payload?.rank_position != null ? `  ·  #${item.payload.rank_position}` : ''}
              </Text>
            </View>
          ) : null}
        </View>
        {score != null ? <ScoreRing score={score} size="m" /> : null}
      </View>

      {/* images */}
      {perfume && !hideImages ? (
        <Pressable onPress={goPerfume} accessibilityRole="button" accessibilityLabel={`${perfume.name} by ${houseName}`} style={styles.images}>
          <View style={styles.imageTile}>
            <PerfumeImage perfume={{ ...perfume, house: perfume.house ?? { id: '', name: houseName, slug: '' } }} size={160} height={160} style={styles.imageFill} />
          </View>
          <View style={[styles.imageTile, styles.houseTile, { backgroundColor: t.isDark ? alpha(tint, 0.28) : lighten(tint, 0.82) }]}>
            <Text style={[styles.houseInitial, { color: t.isDark ? lighten(tint, 0.45) : tint }]} numberOfLines={1} adjustsFontSizeToFit>
              {houseName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'}
            </Text>
            <Text style={[styles.houseName, { color: t.isDark ? lighten(tint, 0.45) : tint }]} numberOfLines={2}>
              {houseName}
            </Text>
          </View>
        </Pressable>
      ) : null}

      {/* notes */}
      {review ? (
        <Text style={styles.notes} numberOfLines={4}>
          <Text style={styles.strong}>Notes: </Text>
          {review}
        </Text>
      ) : null}

      {/* counts */}
      {item.likes > 0 || item.wanted_count > 0 ? (
        <Text style={styles.counts}>
          {item.likes > 0 ? `${formatCount(item.likes)} ${item.likes === 1 ? 'like' : 'likes'}` : ''}
          {item.likes > 0 && item.wanted_count > 0 ? '  ·  ' : ''}
          {item.wanted_count > 0 ? `${formatCount(item.wanted_count)} want it` : ''}
        </Text>
      ) : null}

      {/* actions */}
      <View style={styles.actions}>
        {onLike ? (
          <CardAction
            icon={item.liked_by_me ? 'heart' : 'heart-outline'}
            label={item.liked_by_me ? 'Liked' : 'Like'}
            color={item.liked_by_me ? t.colors.heart : undefined}
            onPress={() => onLike(item)}
          />
        ) : null}
        {onAdd && perfume ? <CardAction icon="add-circle-outline" label="Rank" onPress={() => onAdd(item)} /> : null}
        {onBookmark && perfume ? (
          <CardAction icon={bookmarked ? 'bookmark' : 'bookmark-outline'} label={bookmarked ? 'Saved' : 'Save'} color={bookmarked ? t.colors.accent : undefined} onPress={() => onBookmark(item)} />
        ) : null}
        <Text style={styles.date}>{timeAgo(item.created_at)}</Text>
      </View>
    </View>
  );
}

function CardAction({ icon, label, color, onPress }: { icon: IconName; label: string; color?: string; onPress: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={() => {
        haptic.light();
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={22} color={color ?? t.colors.ink2} />
      <Text style={[styles.actionLabel, color ? { color } : null]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 12,
    backgroundColor: t.colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  headText: {
    flex: 1,
    gap: 3,
    paddingTop: 1,
  },
  sentence: {
    ...t.type.body,
    color: t.colors.ink,
  },
  strong: {
    fontWeight: '700',
    color: t.colors.ink,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  meta: {
    ...t.type.meta,
    color: t.colors.muted,
    flexShrink: 1,
  },
  images: {
    flexDirection: 'row',
    gap: 8,
  },
  imageTile: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 220,
    borderRadius: t.radius.m,
    overflow: 'hidden',
    backgroundColor: t.colors.paperDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageFill: {
    width: '100%',
    height: '100%',
  },
  houseTile: {
    padding: 12,
    gap: 4,
  },
  houseInitial: {
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -1,
  },
  houseName: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  notes: {
    ...t.type.body,
    color: t.colors.ink2,
  },
  counts: {
    ...t.type.meta,
    color: t.colors.muted,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: t.colors.ink2,
  },
  date: {
    marginLeft: 'auto',
    ...t.type.caption,
    color: t.colors.muted,
  },
}));
