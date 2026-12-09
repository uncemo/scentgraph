// Sign in with Apple — native flow, iOS only (expo-apple-authentication has no Android/web
// implementation). Works in Expo Go on iOS with no extra setup; a device/TestFlight build needs
// the Sign in with Apple capability on the App ID (see README → "Sign in with Apple").
// 1. ask iOS for an Apple ID credential, binding the request to a nonce we choose
// 2. hand the returned identity token (a JWT) to Supabase, which checks its signature, the nonce
//    and that its audience is one of the dashboard "Client IDs" (host.exp.Exponent for Expo Go,
//    com.uncemo.scentgraph for builds)
// 3. the auth gate then routes to the tabs, or to choose-username for a brand-new account.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { supabase } from '@/lib/supabase';
import { getMe, updateMe } from '@/lib/api';
import type { OAuthResult } from '@/lib/oauth';

export async function isAppleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

/** `false` until the availability check resolves; stays `false` off iOS. */
export function useAppleSignInAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    isAppleSignInAvailable().then((ok) => {
      if (active) setAvailable(ok);
    });
    return () => {
      active = false;
    };
  }, []);
  return available;
}

export async function signInWithApple(): Promise<OAuthResult> {
  // Apple gets the SHA-256 of the nonce; Supabase gets the raw one and hashes it itself to
  // compare with the `nonce` claim inside the identity token.
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);

  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
  } catch (err) {
    if (isCancelled(err)) return { ok: false, cancelled: true };
    return { ok: false, error: appleErrorMessage(err) };
  }
  if (!credential.identityToken) return { ok: false, error: 'Apple did not return a sign-in token. Please try again.' };

  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce: rawNonce,
  });
  if (error) return { ok: false, error: supabaseErrorMessage(error.message) };

  // Apple sends the name only on the very first sign-in for this Apple ID and never in the
  // identity token, so the profile trigger (which reads full_name/name from the metadata) leaves
  // display_name empty. Fill it now, best effort — a failure must not undo the sign-in.
  await rememberFullName(credential.fullName);
  return { ok: true };
}

function fullNameToString(fullName: AppleAuthentication.AppleAuthenticationFullName | null): string {
  if (!fullName) return '';
  return [fullName.givenName, fullName.familyName]
    .map((part) => part?.trim() ?? '')
    .filter(Boolean)
    .join(' ');
}

async function rememberFullName(fullName: AppleAuthentication.AppleAuthenticationFullName | null) {
  const name = fullNameToString(fullName);
  if (!name) return;
  try {
    // Same metadata key Google populates, so choose-username can suggest a handle from it.
    await supabase.auth.updateUser({ data: { full_name: name } });
  } catch {
    // Metadata is a nicety; the profile row below is what the app shows.
  }
  try {
    const me = await getMe();
    if (!me.display_name?.trim()) await updateMe({ display_name: name });
  } catch {
    // Offline or API down: the user can still set a display name from their profile.
  }
}

function isCancelled(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === 'ERR_REQUEST_CANCELED';
}

function appleErrorMessage(err: unknown): string {
  const code = typeof err === 'object' && err !== null ? (err as { code?: string }).code : undefined;
  switch (code) {
    case 'ERR_REQUEST_FAILED':
      return 'Apple did not complete the sign-in. Please try again.';
    case 'ERR_REQUEST_NOT_HANDLED':
    case 'ERR_REQUEST_NOT_INTERACTIVE':
      return 'Apple could not show the sign-in sheet. Check that you are signed in to iCloud in Settings.';
    case 'ERR_REQUEST_UNKNOWN':
      return 'Apple sign-in is not set up on this device. Sign in to iCloud in Settings, then try again.';
    default:
      return err instanceof Error && err.message ? err.message : 'Could not start Apple sign-in.';
  }
}

/** Supabase's messages are written for developers; translate the ones a user can hit. */
function supabaseErrorMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('audience')) return 'This app is not registered for Apple sign-in yet.';
  if (m.includes('not enabled') || m.includes('unsupported provider')) return 'Apple sign-in is not switched on for this app yet.';
  if (m.includes('nonce')) return 'Apple sign-in failed a security check. Please try again.';
  if (m.includes('network') || m.includes('fetch')) return 'No connection. Check your network and try again.';
  return message;
}
