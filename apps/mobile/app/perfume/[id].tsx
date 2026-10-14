import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { addMyPerfume, getPerfume, ApiError } from '@/lib/api';
import { colors, fonts, radius, shadow } from '@/constants/theme';
import { Bottle } from '@/components/Bottle';
import { Meniscus } from '@/components/Meniscus';
import { Chip } from '@/components/Chip';
import { Button, IconButton } from '@/components/Button';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useToast } from '@/components/Toast';
import type { Note } from '@/types/api';

function NoteRow({ title, notes }: { title: string; notes: Note[] }) {
  if (notes.length === 0) return null;
  return (
    <View style={styles.noteRow}>
      <Text style={styles.noteRowTitle}>{title}</Text>
      <View style={styles.pills}>
        {notes.map((n) => (
          <Chip key={n.id} label={n.name} family={n.family} />
        ))}
      </View>
    </View>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function PerfumeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const { data, isPending, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['perfume', id],
    queryFn: () => getPerfume(id),
  });

  const wantMutation = useMutation({
    mutationFn: () => addMyPerfume({ perfume_id: id, status: 'want' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast.success('Saved to your want list');
    },
    onError: (e) => {
      // 409 = already tried or wanted; that's not a failure worth a red toast.
      if (e instanceof ApiError && e.status === 409) return;
      toast.error(`Could not save: ${e.message}`, { action: { label: 'Retry', onPress: () => wantMutation.mutate() } });
    },
  });

  if (isPending) return <LoadingView />;
  if (isError) return <ErrorView message={error.message} onRetry={refetch} />;

  const alreadyListed = wantMutation.error instanceof ApiError && wantMutation.error.status === 409;
  const wantDone = wantMutation.isSuccess || alreadyListed;
  const totalNotes = data.notes.top.length + data.notes.heart.length + data.notes.base.length;
  const tried = data.stats.tried_count;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.amber} />}
      >
        <View style={styles.topBar}>
          <IconButton icon="chevron-back" tone="card" onPress={() => router.back()} accessibilityLabel="Back" />
        </View>

        <View style={styles.hero}>
          <View style={styles.heroGlow} />
          <Bottle houseName={data.house.name} size={104} />
          <Text style={styles.name}>{data.name}</Text>
          <Text style={styles.house}>{data.house.name}</Text>
          <View style={styles.metaChips}>
            {data.year ? <Chip label={String(data.year)} icon="calendar-outline" size="sm" /> : null}
            {data.concentration ? <Chip label={data.concentration} icon="water-outline" size="sm" /> : null}
            {data.gender ? <Chip label={capitalize(data.gender)} size="sm" /> : null}
          </View>
        </View>

        <View style={styles.statsCard}>
          <Meniscus score={data.stats.avg_score} size={72} />
          <View style={styles.statsText}>
            <Text style={styles.statsTitle}>{data.stats.avg_score == null ? 'No score yet' : 'Community score'}</Text>
            <Text style={styles.statsHint}>
              {tried === 0 ? 'Be the first to rank it.' : `${tried} ${tried === 1 ? 'person has' : 'people have'} ranked it.`}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Button
            label="I've tried it"
            icon="checkmark-circle-outline"
            onPress={() => router.push({ pathname: '/rank', params: { perfumeId: data.id, perfumeName: data.name } })}
            style={styles.flex}
          />
          <Button
            label={wantMutation.isPending ? 'Saving' : wantDone ? 'On your list' : 'Want to try'}
            icon={wantDone ? 'bookmark' : 'bookmark-outline'}
            variant="secondary"
            loading={wantMutation.isPending}
            disabled={wantDone}
            onPress={() => wantMutation.mutate()}
            style={styles.flex}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notes</Text>
          {totalNotes === 0 ? (
            <Text style={styles.sectionEmpty}>No notes listed yet.</Text>
          ) : (
            <View style={styles.notes}>
              <NoteRow title="Top" notes={data.notes.top} />
              <NoteRow title="Heart" notes={data.notes.heart} />
              <NoteRow title="Base" notes={data.notes.base} />
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  content: {
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hero: {
    alignItems: 'center',
    marginTop: 12,
    gap: 6,
  },
  heroGlow: {
    position: 'absolute',
    top: 10,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: colors.amberSoft,
    opacity: 0.5,
  },
  name: {
    fontFamily: fonts.serifBold,
    fontSize: 30,
    lineHeight: 36,
    color: colors.ink,
    textAlign: 'center',
    marginTop: 18,
    letterSpacing: -0.4,
    paddingHorizontal: 12,
  },
  house: {
    fontFamily: fonts.serif,
    fontSize: 16,
    color: colors.amber,
  },
  metaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginTop: 28,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radius.l,
    padding: 16,
    ...shadow.card,
  },
  statsText: {
    flex: 1,
  },
  statsTitle: {
    fontFamily: fonts.serif,
    fontSize: 17,
    color: colors.ink,
  },
  statsHint: {
    marginTop: 4,
    fontSize: 14,
    color: colors.muted,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  flex: {
    flex: 1,
  },
  section: {
    marginTop: 32,
  },
  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 20,
    color: colors.ink,
    marginBottom: 14,
  },
  sectionEmpty: {
    fontSize: 14,
    color: colors.muted,
  },
  notes: {
    gap: 16,
  },
  noteRow: {
    gap: 8,
  },
  noteRowTitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
