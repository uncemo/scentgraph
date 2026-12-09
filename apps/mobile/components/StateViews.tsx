// Shared loading / empty / error views so every screen handles all three states.
import { ReactNode, useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleProp, View, ViewStyle, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon, IconName } from '@/components/Icon';
import { Button } from '@/components/Button';
import { errorMessage } from '@/lib/api';
import { PERFUME_ROW_HEIGHT } from '@/components/PerfumeRow';

export function LoadingView() {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.container} accessibilityLabel="Loading">
      <ActivityIndicator color={t.colors.amber} />
    </View>
  );
}

function IconCircle({ name, tone = 'amber' }: { name: IconName; tone?: 'amber' | 'danger' }) {
  const t = useTheme();
  const styles = useStyles();
  const bg = tone === 'danger' ? t.colors.dangerTint : t.colors.amberTint;
  const fg = tone === 'danger' ? t.colors.danger : t.colors.amber;
  return (
    <View style={[styles.iconCircle, { backgroundColor: bg }]}>
      <Icon name={name} size={28} color={fg} />
    </View>
  );
}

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
  const styles = useStyles();
  return (
    <View style={[styles.container, compact && styles.compact]}>
      <IconCircle name={icon} />
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

export function ErrorView({ message, error, onRetry, compact }: { message?: string; error?: unknown; onRetry?: () => void; compact?: boolean }) {
  const styles = useStyles();
  const text = message ?? (error !== undefined ? errorMessage(error) : undefined);
  return (
    <View style={[styles.container, compact && styles.compact]}>
      <IconCircle name="cloud-offline-outline" tone="danger" />
      <Text style={styles.title} accessibilityRole="header">
        Something went wrong
      </Text>
      {text ? <Text style={styles.hint}>{text}</Text> : null}
      {onRetry ? (
        <View style={styles.action}>
          <Button label="Try again" variant="secondary" size="md" icon="refresh" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

/** Small footer spinner for infinite lists while the next page loads. */
export function ListFooterLoading({ visible }: { visible: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  if (!visible) return null;
  return (
    <View style={styles.footer}>
      <ActivityIndicator color={t.colors.amber} />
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

/** Skeleton that mirrors PerfumeRow so lists don't jump when data lands. */
export function ListSkeleton({ rows = 8, withRank = false }: { rows?: number; withRank?: boolean }) {
  const styles = useStyles();
  return (
    <View accessibilityLabel="Loading list">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.skeletonRow}>
          {withRank ? <SkeletonBlock width={28} height={28} radius={14} /> : null}
          <SkeletonBlock width={44} height={56} radius={10} />
          <View style={styles.skeletonInfo}>
            <SkeletonBlock width={`${55 + ((i * 17) % 30)}%`} height={16} />
            <SkeletonBlock width={`${30 + ((i * 11) % 20)}%`} height={12} style={{ marginTop: 8 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Skeleton for the Feed's card layout. */
export function FeedSkeleton({ cards = 5 }: { cards?: number }) {
  const styles = useStyles();
  return (
    <View style={styles.feedSkeleton} accessibilityLabel="Loading feed">
      {Array.from({ length: cards }, (_, i) => (
        <View key={i} style={styles.skeletonCard}>
          <View style={styles.skeletonCardHead}>
            <SkeletonBlock width={40} height={40} radius={20} />
            <View style={styles.skeletonInfo}>
              <SkeletonBlock width={`${50 + ((i * 13) % 25)}%`} height={15} />
              <SkeletonBlock width="35%" height={12} style={{ marginTop: 8 }} />
            </View>
          </View>
          <SkeletonBlock width="100%" height={64} radius={14} style={{ marginTop: 12 }} />
        </View>
      ))}
    </View>
  );
}

/** Skeleton for the perfume detail page: hero, chips, cards. */
export function DetailSkeleton() {
  const styles = useStyles();
  return (
    <View style={styles.detailSkeleton} accessibilityLabel="Loading perfume">
      <SkeletonBlock width={150} height={190} radius={20} style={{ alignSelf: 'center' }} />
      <SkeletonBlock width="70%" height={28} style={{ alignSelf: 'center', marginTop: 24 }} />
      <SkeletonBlock width="40%" height={16} style={{ alignSelf: 'center', marginTop: 10 }} />
      <View style={styles.skeletonChips}>
        <SkeletonBlock width={64} height={26} radius={13} />
        <SkeletonBlock width={56} height={26} radius={13} />
        <SkeletonBlock width={72} height={26} radius={13} />
      </View>
      <SkeletonBlock width="100%" height={96} radius={20} style={{ marginTop: 28 }} />
      <SkeletonBlock width="100%" height={140} radius={20} style={{ marginTop: 16 }} />
    </View>
  );
}

/** Skeleton for profile headers. */
export function ProfileSkeleton() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.detailSkeleton, styles.fill, { paddingTop: insets.top + 12 }]} accessibilityLabel="Loading profile">
      <SkeletonBlock width={92} height={92} radius={46} style={{ alignSelf: 'center', marginTop: 24 }} />
      <SkeletonBlock width="50%" height={24} style={{ alignSelf: 'center', marginTop: 16 }} />
      <SkeletonBlock width="30%" height={14} style={{ alignSelf: 'center', marginTop: 8 }} />
      <SkeletonBlock width="100%" height={72} radius={20} style={{ marginTop: 24 }} />
      <SkeletonBlock width="100%" height={120} radius={20} style={{ marginTop: 16 }} />
      <ListSkeleton rows={4} withRank />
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
    paddingBottom: 64,
    gap: 8,
  },
  compact: {
    flex: 0,
    paddingVertical: 32,
    paddingBottom: 32,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    ...t.type.h3,
    fontSize: 20,
    color: t.colors.ink,
    textAlign: 'center',
  },
  hint: {
    ...t.type.bodySm,
    color: t.colors.muted,
    textAlign: 'center',
    maxWidth: 300,
  },
  action: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  skeletonRow: {
    height: PERFUME_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: t.spacing.gutter,
  },
  skeletonInfo: {
    flex: 1,
  },
  feedSkeleton: {
    paddingHorizontal: 16,
    gap: 12,
  },
  skeletonCard: {
    backgroundColor: t.colors.card,
    borderWidth: 1,
    borderColor: t.colors.hairline,
    borderRadius: t.radius.l,
    padding: 14,
  },
  skeletonCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  detailSkeleton: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 12,
  },
  fill: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  skeletonChips: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
  },
}));
