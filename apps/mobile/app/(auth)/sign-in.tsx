import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { signInWithGoogle } from '@/lib/oauth';
import { AuthScreen, Field, FormError, GoogleButton, OrDivider, PrimaryButton } from '@/components/AuthForm';
import { colors } from '@/constants/theme';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  async function handleSignIn() {
    setError(null);
    setBusy(true);
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (authError) setError(authError.message);
    // On success the auth gate in the root layout redirects to the tabs.
  }

  async function handleGoogle() {
    setError(null);
    setGoogleBusy(true);
    const result = await signInWithGoogle();
    setGoogleBusy(false);
    if (!result.ok && 'error' in result) setError(result.error);
    // Cancelled: stay on the screen silently. Success: the auth gate redirects.
  }

  return (
    <AuthScreen title="Welcome back" subtitle="Sign in to keep ranking.">
      <Field
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        value={email}
        onChangeText={setEmail}
      />
      <Field
        placeholder="Password"
        secureTextEntry
        autoComplete="password"
        value={password}
        onChangeText={setPassword}
      />
      <FormError message={error} />
      <PrimaryButton label={busy ? 'Signing in…' : 'Sign in'} onPress={handleSignIn} disabled={busy || !email || !password} />
      <OrDivider />
      <GoogleButton label={googleBusy ? 'Opening Google…' : 'Continue with Google'} onPress={handleGoogle} disabled={busy || googleBusy} />
      <Link href="/sign-up" asChild>
        <Pressable style={styles.switch}>
          <Text style={styles.switchText}>
            New here? <Text style={styles.switchAccent}>Create an account</Text>
          </Text>
        </Pressable>
      </Link>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  switch: {
    marginTop: 20,
    alignItems: 'center',
  },
  switchText: {
    fontSize: 14,
    color: colors.muted,
  },
  switchAccent: {
    color: colors.amber,
  },
});
