import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useQueryClient } from '@tanstack/react-query';
import { signInWithGoogle } from '@/lib/oauth';
import { signInWithApple } from '@/lib/apple';
import { AppleButton, AuthScreen, Field, FormError, GoogleButton, OrDivider } from '@/components/AuthForm';
import { PillButton } from '@/components/PillButton';
import { makeStyles } from '@/lib/theme';
import { haptic } from '@/lib/haptics';

export default function SignIn() {
  const styles = useStyles();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [appleBusy, setAppleBusy] = useState(false);
  const queryClient = useQueryClient();
  const anyBusy = busy || googleBusy || appleBusy;

  async function handleSignIn() {
    if (!email || !password) return;
    setError(null);
    setBusy(true);
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (authError) {
      haptic.error();
      setError(authError.message === 'Invalid login credentials' ? 'Email or password is wrong.' : authError.message);
    }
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

  async function handleApple() {
    setError(null);
    setAppleBusy(true);
    const result = await signInWithApple();
    setAppleBusy(false);
    if (!result.ok) {
      if ('error' in result) {
        haptic.error();
        setError(result.error);
      }
      return;
    }
    // A first Apple sign-in may have just filled display_name; make sure /me is re-read.
    queryClient.invalidateQueries({ queryKey: ['me'] });
  }

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Sign in to keep ranking."
      footer={
        <Link href="/sign-up" asChild>
          <Pressable hitSlop={8} accessibilityRole="link" style={styles.switch}>
            <Text style={styles.switchText}>
              New here? <Text style={styles.switchAccent}>Create an account</Text>
            </Text>
          </Pressable>
        </Link>
      }
    >
      <Field
        icon="mail-outline"
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        value={email}
        onChangeText={setEmail}
        returnKeyType="next"
      />
      <Field
        icon="lock-closed-outline"
        placeholder="Password"
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={handleSignIn}
      />
      <FormError message={error} />
      <PillButton label="Sign in" size="lg" fullWidth onPress={handleSignIn} loading={busy} disabled={!email || !password || googleBusy || appleBusy} style={styles.primary} />
      <OrDivider />
      <AppleButton type="sign-in" onPress={handleApple} loading={appleBusy} disabled={anyBusy && !appleBusy} />
      <GoogleButton label="Continue with Google" onPress={handleGoogle} loading={googleBusy} disabled={anyBusy && !googleBusy} />
    </AuthScreen>
  );
}

const useStyles = makeStyles((t) => ({
  switch: {
    minHeight: 44,
    justifyContent: 'center',
  },
  switchText: {
    fontSize: 15,
    color: t.colors.muted,
  },
  switchAccent: {
    fontWeight: '600',
    color: t.colors.accent,
  },
  primary: {
    marginTop: 6,
  },
}));
