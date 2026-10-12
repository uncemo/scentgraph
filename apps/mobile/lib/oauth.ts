// Google sign-in via Supabase OAuth (PKCE). Works in Expo Go and in a built app:
// 1. ask Supabase for the Google authorize URL (no automatic redirect)
// 2. open it in the system auth sheet
// 3. Google -> Supabase -> redirects back to our app with ?code=...
// 4. exchange that code for a session; the auth gate then routes to the tabs.
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

export type OAuthResult = { ok: true } | { ok: false; error: string } | { ok: false; cancelled: true };

export async function signInWithGoogle(): Promise<OAuthResult> {
  // exp://.../--/auth/callback in Expo Go, scentgraph://auth/callback in a build.
  // Both must be in Supabase → Authentication → URL Configuration → Redirect URLs.
  const redirectTo = Linking.createURL('/auth/callback');

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) return { ok: false, error: error?.message ?? 'Could not start Google sign-in.' };

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return { ok: false, cancelled: true };

  const { queryParams } = Linking.parse(result.url);
  const code = typeof queryParams?.code === 'string' ? queryParams.code : null;
  const providerError = typeof queryParams?.error_description === 'string' ? queryParams.error_description : null;
  if (!code) return { ok: false, error: providerError ?? 'Google sign-in did not return a code.' };

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) return { ok: false, error: exchangeError.message };
  return { ok: true };
}
