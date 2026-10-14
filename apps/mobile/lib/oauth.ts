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

/**
 * Where Supabase should send the browser after Google.
 * - Built app: scentgraph://auth/callback
 * - Expo Go:   exp://<host>:<port>/--/auth/callback
 * Supabase silently rejects redirect URLs whose host is an IP address (it falls back to the
 * project's Site URL, which is how the auth sheet ended up on "localhost:3000"). Expo Go uses the
 * Mac's LAN IP, so swap it for "localhost": the iOS auth sheet matches the returned URL on its
 * scheme only, so the host never has to be reachable for the code to come back to us.
 * Both patterns must be in Supabase → Authentication → URL Configuration → Redirect URLs
 * (`exp://**` and `scentgraph://**`).
 */
export function oauthRedirectUri(): string {
  const url = Linking.createURL('/auth/callback');
  return url.replace(/^exp:\/\/\d{1,3}(?:\.\d{1,3}){3}(:\d+)?/, (_m, port: string | undefined) => `exp://localhost${port ?? ''}`);
}

export async function signInWithGoogle(): Promise<OAuthResult> {
  const redirectTo = oauthRedirectUri();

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
