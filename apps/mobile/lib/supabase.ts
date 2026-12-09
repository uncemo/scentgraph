// Supabase is used for AUTH ONLY. All data goes through the FastAPI backend (lib/api.ts).
import 'react-native-url-polyfill/auto';
import '@/lib/polyfills';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const secureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // SecureStore is unavailable on web; fall back to default (localStorage).
    ...(Platform.OS !== 'web' ? { storage: secureStoreAdapter } : {}),
    // PKCE so OAuth (Google) can finish inside the app via exchangeCodeForSession.
    flowType: 'pkce',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
