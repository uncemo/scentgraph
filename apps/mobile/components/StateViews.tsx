// Shared loading / empty / error views so every screen handles all three states.
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';

export function LoadingView() {
  return (
    <View style={styles.container}>
      <ActivityIndicator color={colors.amber} />
    </View>
  );
}

export function EmptyView({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Something went wrong</Text>
      {message ? <Text style={styles.hint}>{message}</Text> : null}
      {onRetry ? (
        <Pressable onPress={onRetry} style={styles.retry}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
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
  radius = 6,
  style,
}: {
  width: number | `${number}%`;
  height: number;
  radius?: number;
  style?: object;
}) {
  const pulse = usePulse();
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: colors.hairline, opacity: pulse }, style]} />;
}

/** Skeleton that mirrors PerfumeRow so lists don't jump when data lands. */
export function ListSkeleton({ rows = 8, withRank = false }: { rows?: number; withRank?: boolean }) {
  return (
    <View>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.skeletonRow}>
          {withRank ? <SkeletonBlock width={20} height={18} /> : null}
          <SkeletonBlock width={40} height={40} radius={10} />
          <View style={styles.skeletonInfo}>
            <SkeletonBlock width={`${55 + ((i * 17) % 30)}%`} height={16} />
            <SkeletonBlock width={`${30 + ((i * 11) % 20)}%`} height={12} style={{ marginTop: 6 }} />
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
          <SkeletonBlock width={40} height={40} radius={10} />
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
    gap: 8,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.ink,
    textAlign: 'center',
  },
  hint: {
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  retry: {
    marginTop: 12,
    borderWidth: 1.5,
    borderColor: colors.amber,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  retryText: {
    fontFamily: fonts.serif,
    color: colors.amber,
    fontSize: 14,
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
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
    borderRadius: 16,
    padding: 16,
  },
});
