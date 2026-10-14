// Shared loading / empty / error views so every screen handles all three states.
import { ReactNode, useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '@/constants/theme';
import { Icon, IconName } from '@/components/Icon';
import { Button } from '@/components/Button';

export function LoadingView() {
  return (
    <View style={styles.container}>
      <ActivityIndicator color={colors.amber} />
    </View>
  );
}

function IconCircle({ name, tone = 'amber' }: { name: IconName; tone?: 'amber' | 'danger' }) {
  const bg = tone === 'danger' ? colors.dangerTint : colors.amberTint;
  const fg = tone === 'danger' ? colors.danger : colors.amber;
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
}: {
  title: string;
  hint?: string;
  icon?: IconName;
  action?: ReactNode;
}) {
  return (
    <View style={styles.container}>
      <IconCircle name={icon} />
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <View style={styles.container}>
      <IconCircle name="cloud-offline-outline" tone="danger" />
      <Text style={styles.title}>Something went wrong</Text>
      {message ? <Text style={styles.hint}>{message}</Text> : null}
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
  if (!visible) return null;
  return (
    <View style={styles.footer}>
      <ActivityIndicator color={colors.amber} />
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
  style?: object;
}) {
  const pulse = usePulse();
  return (
    <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: colors.hairline, opacity: pulse }, style]} />
  );
}

/** Skeleton that mirrors PerfumeRow so lists don't jump when data lands. */
export function ListSkeleton({ rows = 8, withRank = false }: { rows?: number; withRank?: boolean }) {
  return (
    <View>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.skeletonRow}>
          {withRank ? <SkeletonBlock width={28} height={28} radius={14} /> : null}
          <SkeletonBlock width={44} height={57} radius={10} />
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
  return (
    <View style={styles.feedSkeleton}>
      {Array.from({ length: cards }, (_, i) => (
        <View key={i} style={styles.skeletonCard}>
          <SkeletonBlock width={40} height={40} radius={20} />
          <View style={styles.skeletonInfo}>
            <SkeletonBlock width={`${70 + ((i * 13) % 25)}%`} height={15} />
            <SkeletonBlock width="40%" height={12} style={{ marginTop: 8 }} />
          </View>
        </View>
      ))}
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    paddingBottom: 64,
    gap: 8,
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
    fontFamily: fonts.serif,
    fontSize: 20,
    color: colors.ink,
    textAlign: 'center',
  },
  hint: {
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  action: {
    marginTop: 12,
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  skeletonInfo: {
    flex: 1,
  },
  feedSkeleton: {
    paddingHorizontal: 20,
    gap: 12,
  },
  skeletonCard: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radius.l,
    padding: 16,
  },
});
