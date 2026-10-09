// Modal: pairwise comparison flow. Started with ?perfumeId=...&perfumeName=...
// The modal opens the ranking session itself (POST /me/perfumes {status: "tried"}),
// then walks the binary search via POST /rank/{session_id}/answer until done.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { addMyPerfume, answerRank, ApiError } from '@/lib/api';
import { colors, fonts } from '@/constants/theme';
import { Bottle } from '@/components/Bottle';
import { LoadingView } from '@/components/StateViews';
import type { Comparison, Perfume, RankStep } from '@/types/api';

type Phase =
  | { kind: 'starting' }
  | { kind: 'comparing'; sessionId: string; pair: Comparison }
  | { kind: 'done'; rankPosition: number; score: number }
  | { kind: 'error'; message: string; retry?: () => void };

function ChoiceCard({ perfume, onPress, disabled }: { perfume: Perfume; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <Bottle houseName={perfume.house.name} size={64} />
      <Text style={styles.cardName} numberOfLines={3}>
        {perfume.name}
      </Text>
      <Text style={styles.cardHouse} numberOfLines={1}>
        {perfume.house.name}
      </Text>
    </Pressable>
  );
}

export default function RankModal() {
  const { perfumeId, perfumeName } = useLocalSearchParams<{ perfumeId: string; perfumeName?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>({ kind: 'starting' });
  const [answering, setAnswering] = useState(false);
  const started = useRef(false);

  function applyStep(step: RankStep, sessionId?: string) {
    if (step.done) {
      queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['perfume', perfumeId] });
      setPhase({ kind: 'done', rankPosition: step.rank_position, score: step.score });
    } else {
      setPhase({ kind: 'comparing', sessionId: sessionId ?? step.session_id, pair: step.next_comparison });
    }
  }

  function start() {
    if (!perfumeId) return;
    setPhase({ kind: 'starting' });
    addMyPerfume({ perfume_id: perfumeId, status: 'tried' })
      .then((res) => applyStep(res as RankStep))
      .catch((e: unknown) => {
        // 409 = already on the list; retrying won't help, so no retry button.
        if (e instanceof ApiError && e.status === 409) {
          setPhase({ kind: 'error', message: 'Already ranked — remove it from My Perfumes first to re-rank.' });
          return;
        }
        setPhase({ kind: 'error', message: e instanceof Error ? e.message : 'Could not start ranking.', retry: start });
      });
  }

  useEffect(() => {
    if (started.current || !perfumeId) return;
    started.current = true;
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfumeId]);

  async function choose(winnerId: string) {
    if (phase.kind !== 'comparing' || answering) return;
    const current = phase;
    setAnswering(true);
    try {
      const step = await answerRank(current.sessionId, winnerId);
      applyStep(step, current.sessionId);
    } catch (e) {
      // The comparison wasn't recorded; retry puts the same pair back on screen.
      setPhase({
        kind: 'error',
        message: e instanceof Error ? e.message : 'Something went wrong.',
        retry: () => setPhase(current),
      });
    } finally {
      setAnswering(false);
    }
  }

  return (
    <View style={styles.screen}>
      {phase.kind === 'starting' && <LoadingView />}

      {phase.kind === 'comparing' && (
        <View style={styles.body}>
          <Text style={styles.kicker}>Ranking {perfumeName ?? 'your perfume'}</Text>
          <Text style={styles.question}>Which do you prefer?</Text>
          <View style={styles.cards}>
            <ChoiceCard perfume={phase.pair.a} onPress={() => choose(phase.pair.a.id)} disabled={answering} />
            <Text style={styles.vs}>or</Text>
            <ChoiceCard perfume={phase.pair.b} onPress={() => choose(phase.pair.b.id)} disabled={answering} />
          </View>
        </View>
      )}

      {phase.kind === 'done' && (
        <View style={styles.body}>
          <Text style={styles.doneKicker}>Slotted in</Text>
          <Text style={styles.donePosition}>#{phase.rankPosition}</Text>
          <Text style={styles.doneScore}>score {phase.score.toFixed(1)}</Text>
          <Pressable style={styles.doneBtn} onPress={() => router.back()}>
            <Text style={styles.doneBtnText}>Done</Text>
          </Pressable>
        </View>
      )}

      {phase.kind === 'error' && (
        <View style={styles.body}>
          <Text style={styles.question}>Couldn't rank</Text>
          <Text style={styles.errorText}>{phase.message}</Text>
          {phase.retry ? (
            <Pressable style={styles.doneBtn} onPress={phase.retry}>
              <Text style={styles.doneBtnText}>Try again</Text>
            </Pressable>
          ) : null}
          <Pressable style={phase.retry ? styles.closeLink : styles.doneBtn} onPress={() => router.back()}>
            <Text style={phase.retry ? styles.closeLinkText : styles.doneBtnText}>Close</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  kicker: {
    fontSize: 14,
    color: colors.muted,
    marginBottom: 8,
  },
  question: {
    fontFamily: fonts.serifBold,
    fontSize: 26,
    color: colors.ink,
    marginBottom: 36,
    textAlign: 'center',
  },
  cards: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 18,
    paddingVertical: 28,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 10,
  },
  cardPressed: {
    borderColor: colors.amber,
    backgroundColor: 'rgba(166,107,61,0.06)',
  },
  cardName: {
    fontFamily: fonts.serif,
    fontSize: 17,
    color: colors.ink,
    textAlign: 'center',
  },
  cardHouse: {
    fontSize: 13,
    color: colors.muted,
  },
  vs: {
    fontFamily: fonts.serifLight,
    fontSize: 15,
    color: colors.muted,
  },
  doneKicker: {
    fontSize: 15,
    color: colors.muted,
  },
  donePosition: {
    fontFamily: fonts.serifBold,
    fontSize: 64,
    color: colors.amber,
    marginVertical: 4,
  },
  doneScore: {
    fontFamily: fonts.serif,
    fontSize: 20,
    color: colors.ink,
  },
  doneBtn: {
    marginTop: 40,
    backgroundColor: colors.amber,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 48,
  },
  doneBtnText: {
    fontFamily: fonts.serif,
    fontSize: 16,
    color: colors.paper,
  },
  errorText: {
    fontSize: 15,
    color: colors.muted,
    textAlign: 'center',
  },
  closeLink: {
    marginTop: 18,
    padding: 8,
  },
  closeLinkText: {
    fontSize: 15,
    color: colors.muted,
  },
});
