import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addMyPerfume, getPerfume, ApiError } from '@/lib/api';
import { colors, fonts } from '@/constants/theme';
import { Bottle } from '@/components/Bottle';
import { Meniscus } from '@/components/Meniscus';
import { NotePill } from '@/components/NotePill';
import { ErrorView, LoadingView } from '@/components/StateViews';
import type { Note } from '@/types/api';

function NoteGroup({ title, notes }: { title: string; notes: Note[] }) {
  if (notes.length === 0) return null;
  return (
    <View style={styles.noteGroup}>
      <Text style={styles.noteGroupTitle}>{title}</Text>
      <View style={styles.pills}>
        {notes.map((n) => (
          <NotePill key={n.id} label={n.name} />
        ))}
      </View>
    </View>
  );
}

export default function PerfumeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['perfume', id],
    queryFn: () => getPerfume(id),
  });

  const wantMutation = useMutation({
    mutationFn: () => addMyPerfume({ perfume_id: id, status: 'want' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });

  if (isPending) return <LoadingView />;
  if (isError) return <ErrorView message={error.message} onRetry={refetch} />;

  const meta = [data.house.name, data.concentration, data.year ? String(data.year) : null]
    .filter(Boolean)
    .join(' · ');

  const wantError =
    wantMutation.error instanceof ApiError && wantMutation.error.status === 409
      ? 'Already in your list.'
      : wantMutation.error?.message;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()} hitSlop={12}>
        <Text style={styles.back}>← Back</Text>
      </Pressable>

      <View style={styles.hero}>
        <Bottle houseName={data.house.name} size={88} />
        <Text style={styles.name}>{data.name}</Text>
        <Text style={styles.meta}>{meta}</Text>
      </View>

      <View style={styles.statsRow}>
        <Meniscus score={data.stats.avg_score} label={`${data.stats.tried_count} tried`} />
      </View>

      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.dim]}
          onPress={() => router.push({ pathname: '/rank', params: { perfumeId: data.id, perfumeName: data.name } })}
        >
          <Text style={styles.primaryBtnText}>Tried it</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, (pressed || wantMutation.isPending) && styles.dim]}
          disabled={wantMutation.isPending || wantMutation.isSuccess}
          onPress={() => wantMutation.mutate()}
        >
          <Text style={styles.secondaryBtnText}>
            {wantMutation.isSuccess ? 'On your want list ✓' : 'Want to try'}
          </Text>
        </Pressable>
      </View>
      {wantMutation.isError ? <Text style={styles.error}>{wantError}</Text> : null}

      <NoteGroup title="Top notes" notes={data.notes.top} />
      <NoteGroup title="Heart notes" notes={data.notes.heart} />
      <NoteGroup title="Base notes" notes={data.notes.base} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  content: {
    paddingTop: 70,
    paddingHorizontal: 24,
    paddingBottom: 48,
  },
  back: {
    color: colors.amber,
    fontSize: 16,
    marginBottom: 20,
  },
  hero: {
    alignItems: 'center',
    gap: 6,
  },
  name: {
    fontFamily: fonts.serifBold,
    fontSize: 28,
    color: colors.ink,
    textAlign: 'center',
    marginTop: 14,
  },
  meta: {
    fontSize: 15,
    color: colors.muted,
  },
  statsRow: {
    alignItems: 'center',
    marginTop: 24,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 28,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.amber,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontFamily: fonts.serif,
    fontSize: 16,
    color: colors.paper,
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.amber,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontFamily: fonts.serif,
    fontSize: 16,
    color: colors.amber,
  },
  dim: {
    opacity: 0.6,
  },
  error: {
    marginTop: 12,
    color: colors.danger,
    fontSize: 14,
    textAlign: 'center',
  },
  noteGroup: {
    marginTop: 32,
  },
  noteGroupTitle: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.ink,
    marginBottom: 12,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
