// Row actions shared by Search, House and the perfume page: ⊕ Rank (→ /rank) and Save (want list,
// optimistic toggle with toast). Knows which perfumes are already tried / wanted from the cached
// `['myPerfumes', status]` queries (same keys as Lists / the rank modal).
import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addMyPerfume, ApiError, errorMessage, getMyPerfumes, removeMyPerfume } from '@/lib/api';
import { useSession } from '@/lib/session';
import { haptic } from '@/lib/haptics';
import { useToast } from '@/components/Toast';
import type { Perfume } from '@/types/api';

type Target = Pick<Perfume, 'id' | 'name'>;

export function usePerfumeActions() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { session } = useSession();

  const tried = useQuery({ queryKey: ['myPerfumes', 'tried'], queryFn: () => getMyPerfumes('tried'), enabled: !!session, staleTime: 60_000 });
  const want = useQuery({ queryKey: ['myPerfumes', 'want'], queryFn: () => getMyPerfumes('want'), enabled: !!session, staleTime: 60_000 });

  const triedIds = useMemo(() => new Set((tried.data ?? []).map((r) => r.perfume.id)), [tried.data]);
  const wantIds = useMemo(() => new Set((want.data ?? []).map((r) => r.perfume.id)), [want.data]);

  // Optimistic overrides while a save / unsave is in flight (id → wanted?).
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});

  const isTried = useCallback((id: string) => triedIds.has(id), [triedIds]);
  const isWanted = useCallback((id: string) => optimistic[id] ?? wantIds.has(id), [optimistic, wantIds]);

  function invalidate(id: string) {
    queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
    queryClient.invalidateQueries({ queryKey: ['perfume', id] });
    queryClient.invalidateQueries({ queryKey: ['me'] });
    queryClient.invalidateQueries({ queryKey: ['myStats'] });
    queryClient.invalidateQueries({ queryKey: ['feed'] });
  }

  function clearOptimistic(id: string) {
    setOptimistic((o) => {
      if (!(id in o)) return o;
      const next = { ...o };
      delete next[id];
      return next;
    });
  }

  const saveMutation = useMutation({
    mutationFn: (p: Target) => addMyPerfume({ perfume_id: p.id, status: 'want' }),
    onMutate: (p) => setOptimistic((o) => ({ ...o, [p.id]: true })),
    onSuccess: async (_row, p) => {
      haptic.success();
      invalidate(p.id);
      toast.success(`Saved ${p.name}`, { action: { label: 'View', onPress: () => router.navigate({ pathname: '/lists', params: { tab: 'want' } }) } });
    },
    onError: (e, p) => {
      clearOptimistic(p.id);
      // 409 = already tried or wanted; refresh the lists silently.
      if (e instanceof ApiError && e.status === 409) {
        invalidate(p.id);
        return;
      }
      haptic.error();
      toast.error(errorMessage(e), { action: { label: 'Retry', onPress: () => saveMutation.mutate(p) } });
    },
    onSettled: (_r, _e, p) => {
      // Let the refetched list take over once it lands.
      setTimeout(() => clearOptimistic(p.id), 600);
    },
  });

  const unsaveMutation = useMutation({
    mutationFn: (p: Target) => removeMyPerfume(p.id),
    onMutate: (p) => setOptimistic((o) => ({ ...o, [p.id]: false })),
    onSuccess: (_r, p) => {
      haptic.light();
      invalidate(p.id);
      toast.show(`Removed ${p.name} from your want list`);
    },
    onError: (e, p) => {
      clearOptimistic(p.id);
      if (e instanceof ApiError && e.status === 404) {
        invalidate(p.id);
        return;
      }
      haptic.error();
      toast.error(errorMessage(e), { action: { label: 'Retry', onPress: () => unsaveMutation.mutate(p) } });
    },
    onSettled: (_r, _e, p) => {
      setTimeout(() => clearOptimistic(p.id), 600);
    },
  });

  /** Open the rank sheet for a perfume (re-rank when it is already on the list). */
  const rank = useCallback(
    (p: Target) => {
      haptic.tap();
      router.push({
        pathname: '/rank',
        // `perfume_id` is the v3 contract; `perfumeId` keeps the v2 modal working until it is replaced.
        params: { perfume_id: p.id, perfumeId: p.id, perfumeName: p.name, replace: triedIds.has(p.id) ? '1' : '0' },
      });
    },
    [router, triedIds]
  );

  /** Toggle the want list: save when not listed, remove when already wanted. No-op for tried perfumes. */
  const toggleSave = useCallback(
    (p: Target) => {
      if (triedIds.has(p.id)) {
        toast.show(`${p.name} is already in your ranked list`);
        return;
      }
      if (isWanted(p.id)) unsaveMutation.mutate(p);
      else saveMutation.mutate(p);
    },
    [triedIds, isWanted, saveMutation, unsaveMutation, toast]
  );

  return {
    signedIn: !!session,
    isTried,
    isWanted,
    rank,
    toggleSave,
    saving: saveMutation.isPending || unsaveMutation.isPending,
    /** Rows for lists that want to show a score next to a tried perfume. */
    triedScore: useCallback((id: string) => tried.data?.find((r) => r.perfume.id === id)?.score ?? null, [tried.data]),
  };
}
