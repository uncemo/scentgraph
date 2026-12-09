// Shared loading / empty / error views and skeletons so every screen handles all three states.
// EmptyView is the v2 name for EmptyState; ErrorView, ListSkeleton, FeedSkeleton, DetailSkeleton,
// ProfileSkeleton, SkeletonBlock, ListFooterLoading, LoadingView live here.
import { ReactNode, useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleProp, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, useTheme } from '@/lib/theme';
import type { IconName } from '@/components/Icon';
import { EmptyState } from '@/components/EmptyState';
import { PillButton } from '@/components/PillButton';
import { errorMessage } from '@/lib/api';
import { LIST_ROW_HEIGHT } from '@/components/ListRow';
import { USER_ROW_HEIGHT } from '@/components/UserRow';

export function LoadingView() {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.container} accessibilityLabel="Loading">
      <ActivityIndicator color={t.colors.accent} />
    </View>
  );
}

/** v2 name; same as EmptyState with `hint` → `body`. */
export function EmptyView({
  title,
  hint,
  icon = 'sparkles-outline',
  action,
  compact,
}: {
  title: string;
  hint?: string;
  icon?: IconName;
  action?: ReactNode;
  /** Less vertical padding, for inline use inside scroll views. */
  compact?: boolean;
}) {
  return <EmptyState title={title} body={hint} icon={icon} action={action} compact={compact} />;
}

export function ErrorView({ message, error, onRetry, compact }: { message?: string; error?: unknown; onRetry?: () => void; compact?: boolean }) {
  const text = message ?? (error !== undefined ? errorMessage(error) : undefined);
  return (
    <EmptyState
      icon="cloud-offline-outline"
      tone="danger"
      title="Something went wrong"
      body={text}
      compact={compact}
      action={onRetry ? <PillButton label="Try again" variant="outlined" icon="refresh" onPress={onRetry} /> : undefined}
    />
  );
}

/** Small footer spinner for infinite lists while the next page loads. */
export function ListFooterLoading({ visible }: { visible: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  if (!visible) return null;
  return (
    <View style={styles.footer}>
      <ActivityIndicator color={t.colors.accent} />
    </View>
  );
}

/** Pulsing placeholder block. Compose these into screen-specific skeletons. */
export function SkeletonBlock({
  width,
  height,
  radius: r = 6,
  style,
}: {
  width: number | `${number}%`;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const pulse = usePulse();
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: t.colors.skeleton, opacity: pulse }, style]} />;
}

/** Skeleton that mirrors ListRow so lists don't jump when data lands. */
export function ListSkeleton({ rows = 8, withRank = false, withRing = true }: { rows?: number; withRank?: boolean; withRing?: boolean }) {
  const styles = useStyles();
  return (
    <View accessibilityLabel="Loading list">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.skeletonRow}>
          {withRank ? <SkeletonBlock width={22} height={16} radius={4} /> : null}
          <SkeletonBlock width={52} height={64} radius={12} />
          <View style={styles.skeletonInfo}>
            <SkeletonBlock width={`${55 + ((i * 17) % 30)}%`} height={16} />
            <SkeletonBlock width={`${30 + ((i * 11) % 20)}%`} height={12} style={{ marginTop: 8 }} />
            <SkeletonBlock width={`${40 + ((i * 7) % 20)}%`} height={12} style={{ marginTop: 6 }} />
          </View>
          {withRing ? <SkeletonBlock width={40} height={40} radius={20} /> : null}
        </View>
      ))}
    </View>
  );
}

/** Skeleton that mirrors UserRow. */
export function UserListSkeleton({ rows = 8 }: { rows?: number }) {
  const styles = useStyles();
  return (
    <View accessibilityLabel="Loading people">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.skeletonUserRow}>
          <SkeletonBlock width={40} height={40} radius={20} />
          <View style={styles.skeletonInfo}>
            <SkeletonBlock width={`${40 + ((i * 17) % 30)}%`} height={15} />
            <SkeletonBlock width={`${25 + ((i * 11) % 20)}%`} height={12} style={{ marginTop: 7 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Skeleton for the Feed's card layout (head, two image tiles, a line). */
export function FeedSkeleton({ cards = 4 }: { cards?: number }) {
  const styles = useStyles();
  return (
    <View accessibilityLabel="Loading feed">
      {Array.from({ length: cards }, (_, i) => (
        <View key={i} style={styles.skeletonCard}>
          <View style={styles.skeletonCardHead}>
            <SkeletonBlock width={40} height={40} radius={20} />
            <View style={styles.skeletonInfo}>
              <SkeletonBlock width={`${50 + ((i * 13) % 25)}%`} height={15} />
              <SkeletonBlock width="35%" height={12} style={{ marginTop: 8 }} />
            </View>
            <SkeletonBlock width={40} height={40} radius={20} />
          </View>
          <View style={styles.skeletonImages}>
            <SkeletonBlock width="49%" height={150} radius={12} />
            <SkeletonBlock width="49%" height={150} radius={12} />
          </View>
          <SkeletonBlock width="60%" height={12} />
        </View>
      ))}
    </View>
  );
}

/** Skeleton for the perfume detail page: image, title, three rings, chips. */
export function DetailSkeleton() {
  const styles = useStyles();
  return (
    <View style={styles.detailSkeleton} accessibilityLabel="Loading perfume">
      <SkeletonBlock width={180} height={180} radius={16} style={{ alignSelf: 'center' }} />
      <SkeletonBlock width="70%" height={24} style={{ alignSelf: 'center', marginTop: 20 }} />
      <SkeletonBlock width="40%" height={14} style={{ alignSelf: 'center', marginTop: 10 }} />
      <View style={styles.skeletonRings}>
        <SkeletonBlock width={56} height={56} radius={28} />
        <SkeletonBlock width={56} height={56} radius={28} />
        <SkeletonBlock width={56} height={56} radius={28} />
      </View>
      <View style={styles.skeletonChips}>
        <SkeletonBlock width={120} height={40} radius={20} />
        <SkeletonBlock width={120} height={40} radius={20} />
      </View>
      <View style={styles.skeletonChips}>
        <SkeletonBlock width={64} height={26} radius={13} />
        <SkeletonBlock width={56} height={26} radius={13} />
        <SkeletonBlock width={72} height={26} radius={13} />
      </View>
    </View>
  );
}

/** Skeleton for profile headers. */
export function ProfileSkeleton() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.detailSkeleton, styles.fill, { paddingTop: insets.top + 12 }]} accessibilityLabel="Loading profile">
      <SkeletonBlock width={88} height={88} radius={44} style={{ alignSelf: 'center', marginTop: 24 }} />
      <SkeletonBlock width="50%" height={22} style={{ alignSelf: 'center', marginTop: 16 }} />
      <SkeletonBlock width="30%" height={14} style={{ alignSelf: 'center', marginTop: 8 }} />
      <SkeletonBlock width="100%" height={64} radius={0} style={{ marginTop: 24 }} />
      <View style={[styles.skeletonChips, { justifyContent: 'flex-start' }]}>
        <SkeletonBlock width={72} height={26} radius={13} />
        <SkeletonBlock width={88} height={26} radius={13} />
        <SkeletonBlock width={60} height={26} radius={13} />
      </View>
      <View style={{ marginHorizontal: -16, marginTop: 16 }}>
        <ListSkeleton rows={4} withRank />
      </View>
    </View>
  );
}

function usePulse() {
  const value = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(value, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [value]);
  return value;
}

const useStyles = makeStyles((t) => ({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  skeletonRow: {
    height: LIST_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: t.spacing.gutter,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  skeletonUserRow: {
    height: USER_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: t.spacing.gutter,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  skeletonInfo: {
    flex: 1,
  },
  skeletonCard: {
    paddingHorizontal: t.spacing.gutter,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  skeletonCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  skeletonImages: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailSkeleton: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 12,
  },
  fill: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  skeletonRings: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 32,
    marginTop: 20,
  },
  skeletonChips: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
}));
