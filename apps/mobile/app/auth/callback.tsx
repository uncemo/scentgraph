// Landing route for the OAuth redirect. Normally the auth sheet captures the redirect and
// lib/oauth.ts finishes the exchange, so this only renders if iOS hands the deep link to
// the app directly; the root AuthGate then routes to the right place.
import { Redirect } from 'expo-router';

export default function AuthCallback() {
  return <Redirect href="/" />;
}
