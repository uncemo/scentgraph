// Modal: pairwise comparison flow. Started with ?perfumeId=...&perfumeName=...
// The modal opens the ranking session itself (POST /me/perfumes {status: "tried"}),
// then walks the binary search via POST /rank/{session_id}/answer until done.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { addMyPerfume, answerRank, ApiError } from '@/lib/api';
import { colors, fonts, radius, shadow } from '@/constants/theme';
import { Bottle } from '@/components/Bottle';
import { Meniscus } from '@/components/Meniscus';
import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { LoadingView } from '@/components/StateViews';
import type { Comparison, Perfume, RankStep } from '@/types/api';

type Phase =
  | { kind: 'starting' }
  | { kind: 'comparing'; sessionId: string; pair: Comparison }
  | { kind: 'done'; rankPosition: number; score: number }
  | { kind: 'error'; message: string; retry?: () => void };

function ChoiceCard({ perfume, onPress, disabled }: { perfume: Perfume; onPress: () => void; disabled: boolean }) {
  const meta = [perfume.house.name, perfume.year ? String(perfume.year) : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Prefer ${perfume.name}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed, disabled && styles.cardDisabled]}
    >
      <Bottle houseName={perfume.house.name} size={56} />
      <View style={styles.cardText}>
        <Text style={styles.cardName} numberOfLines={2}>
          {perfume.name}
        </Text>
        <Text style={styles.cardHouse} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <View style={styles.cardPick}>
        <Icon name="chevron-forward" size={18} color={colors.amber} />
      </View>
    </Pressable>
  );
}

export default function RankModal() {
  const { perfumeId, perfumeName } = useLocalSearchParams<{ perfumeId: string; perfumeName?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>({ kind: 'starting' });
  const [answering, setAnswering] = useState(false);
  const [answered, setAnswered] = useState(0);
  const started = useRef(false);

  function applyStep(step: RankStep, sessionId?: string) {
    if (step.done) {
      queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['perfume', perfumeId] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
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
          setPhase({ kind: 'error', message: 'This one is already ranked. Use “Re-rank” in My Perfumes to place it again.' });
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
    Haptics.selectionAsync().catch(() => {});
    try {
      const step = await answerRank(current.sessionId, winnerId);
      setAnswered((n) => n + 1);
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

  function close() {
    router.back();
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.topBar}>
        <View style={styles.topText}>
          <Text style={styles.kicker}>Ranking</Text>
          <Text style={styles.subject} numberOfLines={1}>
            {perfumeName ?? 'your perfume'}
          </Text>
        </View>
        <IconButton icon="close" onPress={close} accessibilityLabel="Close" />
      </View>

      {phase.kind === 'starting' && <LoadingView />}

      {phase.kind === 'comparing' && (
        <View style={styles.body}>
          <Text style={styles.question}>Which do you prefer?</Text>
          <Text style={styles.hint}>
            {answered === 0 ? 'A few quick picks slot it into your list.' : `${answered} ${answered === 1 ? 'pick' : 'picks'} so far`}
          </Text>
          <View style={styles.cards}>
            <ChoiceCard perfume={phase.pair.a} onPress={() => choose(phase.pair.a.id)} disabled={answering} />
            <View style={styles.vsRow}>
              <View style={styles.vsLine} />
              <Text style={styles.vs}>or</Text>
              <View style={styles.vsLine} />
            </View>
            <ChoiceCard perfume={phase.pair.b} onPress={() => choose(phase.pair.b.id)} disabled={answering} />
          </View>
        </View>
      )}

      {phase.kind === 'done' && (
        <View style={styles.body}>
          <View style={styles.doneCard}>
            <Meniscus score={phase.score} size={112} />
            <Text style={styles.doneKicker}>Slotted in at</Text>
            <Text style={styles.donePosition}>#{phase.rankPosition}</Text>
            <Text style={styles.doneHint}>
              {perfumeName ?? 'It'} now sits at number {phase.rankPosition} in your list with a score of {phase.score.toFixed(1)}.
            </Text>
          </View>
          <View style={styles.doneActions}>
            <Button label="See my list" icon="podium-outline" onPress={() => router.replace('/my-perfumes')} />
            <Button label="Done" variant="ghost" onPress={close} />
          </View>
        </View>
      )}

      {phase.kind === 'error' && (
        <View style={styles.body}>
          <View style={styles.errorIcon}>
            <Icon name="alert-circle-outline" size={28} color={colors.danger} />
          </View>
          <Text style={styles.question}>Couldn't rank</Text>
          <Text style={styles.errorText}>{phase.message}</Text>
          <View style={styles.doneActions}>
            {phase.retry ? <Button label="Try again" icon="refresh" onPress={phase.retry} /> : null}
            <Button label="Close" variant={phase.retry ? 'ghost' : 'primary'} onPress={close} />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  topText: {
    flex: 1,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.amber,
  },
  subject: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.ink,
    marginTop: 2,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 24,
  },
  question: {
    fontFamily: fonts.serifBold,
    fontSize: 28,
    color: colors.ink,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  hint: {
    marginTop: 6,
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
  },
  cards: {
    marginTop: 28,
    gap: 6,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.hairline,
    borderRadius: radius.l,
    padding: 16,
    ...shadow.card,
  },
  cardPressed: {
    borderColor: colors.amber,
    backgroundColor: colors.amberTint,
  },
  cardDisabled: {
    opacity: 0.7,
  },
  cardText: {
    flex: 1,
  },
  cardName: {
    fontFamily: fonts.serif,
    fontSize: 19,
    color: colors.ink,
    lineHeight: 24,
  },
  cardHouse: {
    marginTop: 3,
    fontSize: 13,
    color: colors.muted,
  },
  cardPick: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.amberTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  vsLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.hairline,
  },
  vs: {
    fontFamily: fonts.serifLight,
    fontSize: 14,
    color: colors.muted,
  },
  doneCard: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radius.xl,
    padding: 28,
    ...shadow.card,
  },
  doneKicker: {
    marginTop: 20,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  donePosition: {
    fontFamily: fonts.serifBold,
    fontSize: 64,
    lineHeight: 70,
    color: colors.amber,
    letterSpacing: -2,
  },
  doneHint: {
    marginTop: 8,
    fontSize: 15,
    color: colors.ink2,
    textAlign: 'center',
    lineHeight: 22,
  },
  doneActions: {
    marginTop: 24,
    gap: 6,
  },
  errorIcon: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.dangerTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  errorText: {
    marginTop: 8,
    fontSize: 15,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 22,
  },
});
