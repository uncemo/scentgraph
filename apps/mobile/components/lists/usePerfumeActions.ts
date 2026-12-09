// Shared ⊕ / bookmark behaviour for rows and feed cards: open the rank flow, save to Want to try,
// remove from my lists. Mutations invalidate every cache that shows my rows.
import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { addMyPerfume, ApiError, errorMessage, removeMyPerfume } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { useToast } from '@/components/Toast';
import type { Perfume } from '@/types/api';

export const MY_LIST_KEYS: string[][] = [['myPerfumes'], ['me'], ['myStats'], ['feed'], ['user'], ['userPerfumes'], ['perfume'], ['leaderboard'], ['featuredLists'], ['featuredList']];

export function usePerfumeActions() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  // Perfumes saved to Want during this screen's life, so rows flip to "Saved" before caches refetch.
  const [saved, setSaved] = useState<Set<string>>(() => new Set());

  const invalidateMine = useCallback(() => {
    for (const key of MY_LIST_KEYS) queryClient.invalidateQueries({ queryKey: key });
  }, [queryClient]);

  const rank = useCallback(
    (perfume: Pick<Perfume, 'id' | 'name'>) => {
      haptic.tap();
      router.push({ pathname: '/rank', params: { perfume_id: perfume.id, name: perfume.name } });
    },
    [router]
  );

  const saveWant = useCallback(
    async (perfume: Pick<Perfume, 'id' | 'name'>) => {
      setSaved((s) => new Set(s).add(perfume.id));
      try {
        await addMyPerfume({ perfume_id: perfume.id, status: 'want' });
        haptic.success();
        toast.success(`Saved ${perfume.name} to Want to try`, { action: { label: 'View', onPress: () => router.navigate('/lists?tab=want') } });
        invalidateMine();
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          toast.show(`${perfume.name} is already on your lists`);
          return;
        }
        setSaved((s) => {
          const n = new Set(s);
          n.delete(perfume.id);
          return n;
        });
        haptic.error();
        toast.error(errorMessage(e), { action: { label: 'Retry', onPress: () => saveWant(perfume) } });
      }
    },
    [invalidateMine, router, toast]
  );

  const remove = useCallback(
    async (perfume: Pick<Perfume, 'id' | 'name'>) => {
      try {
        await removeMyPerfume(perfume.id);
        setSaved((s) => {
          const n = new Set(s);
          n.delete(perfume.id);
          return n;
        });
        haptic.light();
        toast.show(`Removed ${perfume.name}`);
        invalidateMine();
      } catch (e) {
        haptic.error();
        toast.error(errorMessage(e), { action: { label: 'Retry', onPress: () => remove(perfume) } });
      }
    },
    [invalidateMine, toast]
  );

  return { rank, saveWant, remove, saved, invalidateMine };
}
