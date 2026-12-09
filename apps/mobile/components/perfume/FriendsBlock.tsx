// "Notes from friends" (perfume page): rows of the people you follow who ranked it, with their
// score ring; falls back to the community stats block when nobody you follow has ranked it (or
// when the caller is anonymous and the API sends no friends block).
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { makeStyles, useTheme } from '@/lib/theme';
import { plural } from '@/lib/format';
import { Avatar } from '@/components/Avatar';
import { ScoreRing } from '@/components/ScoreRing';
import { Icon } from '@/components/Icon';
import type { PerfumeDetail } from '@/types/api';

interface FriendsBlockProps {
  friends: PerfumeDetail['friends'];
  stats: PerfumeDetail['stats'];
  /** Review the signed-in user wrote (shown first, labelled "You"). */
  myReview?: string | null;
  myScore?: number | null;
  myUsername?: string | null;
  myName?: string | null;
}

export function FriendsBlock({ friends, stats, myReview, myScore, myUsername, myName }: FriendsBlockProps) {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const top = friends?.top ?? [];
  const tried = stats.tried_count;
  const want = stats.want_count;

  if (top.length === 0 && !myReview) {
    return (
      <View style={styles.statsRow}>
        <ScoreRing score={stats.avg_score} size="l" color={stats.avg_score == null ? undefined : t.colors.accent} />
        <View style={styles.flex}>
          <Text style={styles.statsTitle}>{friends && friends.count === 0 ? 'Nobody you follow has ranked it yet' : stats.avg_score == null ? 'No community score yet' : 'Community score'}</Text>
          <Text style={styles.statsHint}>
            {tried === 0 && want === 0
              ? 'Be the first to rank it.'
              : [tried ? `${plural(tried, 'person has', 'people have')} ranked it` : null, want ? `${want} want to try it` : null].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {myReview && myUsername ? (
        <View style={styles.row}>
          <Avatar username={myUsername} name={myName} size={36} ring />
          <View style={styles.flex}>
            <Text style={styles.name}>You</Text>
            <Text style={styles.review}>“{myReview}”</Text>
          </View>
          <ScoreRing score={myScore} size="s" />
        </View>
      ) : null}
      {top.map((f) => (
        <Pressable
          key={f.username}
          onPress={() => router.push(`/user/${f.username}`)}
          accessibilityRole="button"
          accessibilityLabel={`${f.display_name ?? f.username}, scored ${f.score.toFixed(1)}`}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Avatar username={f.username} name={f.display_name} uri={f.avatar_url} size={36} />
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1}>
              {f.display_name ?? f.username}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              @{f.username} · ranked it
            </Text>
          </View>
          <ScoreRing score={f.score} size="s" />
          <Icon name="chevron-forward" size={16} color={t.colors.hairlineStrong} />
        </Pressable>
      ))}
      {friends && friends.count > top.length ? (
        <Text style={styles.more}>
          {friends.count - top.length} more {friends.count - top.length === 1 ? 'friend has' : 'friends have'} ranked it
          {friends.avg_score != null ? ` · average ${friends.avg_score.toFixed(1)}` : ''}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 4,
  },
  statsTitle: {
    ...t.type.bodyStrong,
    color: t.colors.ink,
  },
  statsHint: {
    marginTop: 3,
    ...t.type.meta,
    color: t.colors.muted,
  },
  list: {
    gap: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  pressed: {
    backgroundColor: t.colors.accentTint,
  },
  name: {
    ...t.type.bodyStrong,
    color: t.colors.ink,
  },
  meta: {
    ...t.type.meta,
    color: t.colors.muted,
    marginTop: 1,
  },
  review: {
    ...t.type.bodySm,
    color: t.colors.ink2,
    marginTop: 2,
  },
  more: {
    ...t.type.meta,
    color: t.colors.muted,
    paddingTop: 10,
  },
}));
