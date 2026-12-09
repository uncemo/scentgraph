// Small typed wrapper over AsyncStorage for local-only preferences.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  onboardingSeen: 'sg.onboarding.seen.v1',
  recentSearches: 'sg.search.recent.v1',
} as const;

export async function getOnboardingSeen(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEYS.onboardingSeen)) === '1';
  } catch {
    return true; // if storage is broken, don't trap the user on onboarding
  }
}

// The auth gate reads the flag once at launch; onboarding flips it mid-session, so it
// also broadcasts the change synchronously, before the (async) write and the navigation.
const onboardingListeners = new Set<(seen: boolean) => void>();

export function subscribeOnboardingSeen(listener: (seen: boolean) => void): () => void {
  onboardingListeners.add(listener);
  return () => {
    onboardingListeners.delete(listener);
  };
}

export async function setOnboardingSeen(): Promise<void> {
  onboardingListeners.forEach((l) => l(true));
  try {
    await AsyncStorage.setItem(KEYS.onboardingSeen, '1');
  } catch {
    // ignore
  }
}

export const MAX_RECENT = 8;

export async function getRecentSearches(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.recentSearches);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

export async function pushRecentSearch(term: string): Promise<string[]> {
  const clean = term.trim();
  if (clean.length < 2) return getRecentSearches();
  const current = await getRecentSearches();
  const next = [clean, ...current.filter((s) => s.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_RECENT);
  try {
    await AsyncStorage.setItem(KEYS.recentSearches, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function clearRecentSearches(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.recentSearches);
  } catch {
    // ignore
  }
}
