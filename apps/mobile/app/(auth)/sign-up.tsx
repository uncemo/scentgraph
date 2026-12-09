import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useQueryClient } from '@tanstack/react-query';
import { signInWithGoogle } from '@/lib/oauth';
import { signInWithApple } from '@/lib/apple';
import { AppleButton, AuthScreen, Field, FormError, FormNotice, GoogleButton, OrDivider } from '@/components/AuthForm';
import { PillButton } from '@/components/PillButton';
import { normalizeUsername, usernameProblem } from '@/lib/username';
import { makeStyles } from '@/lib/theme';
import { haptic } from '@/lib/haptics';

export default function SignUp() {
  const styles = useStyles();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [appleBusy, setAppleBusy] = useState(false);
  const queryClient = useQueryClient();
  const anyBusy = busy || googleBusy || appleBusy;

  const clean = normalizeUsername(username);
  const liveProblem = username.length >= 3 ? usernameProblem(clean) : null;

  async function handleSignUp() {
    setError(null);
    setNotice(null);
    const problem = usernameProblem(clean);
    if (problem) {
      setError(problem);
      return;
    }
    if (password.length < 6) {
      setError('Password needs at least 6 characters.');
      return;
    }
    setBusy(true);
    const { data, error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { username: clean } },
    });
    setBusy(false);
    if (authError) {
      haptic.error();
      setError(authError.message);
      return;
    }
    if (!data.session) {
      haptic.success();
      setNotice('Check your email to confirm your account, then sign in.');
    }
    // With email confirmation off, a session exists and the auth gate redirects.
  }

  async function handleGoogle() {
    setError(null);
    setGoogleBusy(true);
    const result = await signInWithGoogle();
    setGoogleBusy(false);
    if (!result.ok && 'error' in result) setError(result.error);
  }

  async function handleApple() {
    setError(null);
    setNotice(null);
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
      title="Create account"
      subtitle="Rank what you've smelled. Find what's next."
      footer={
        <Link href="/sign-in" asChild>
          <Pressable hitSlop={8} accessibilityRole="link" style={styles.switch}>
            <Text style={styles.switchText}>
              Already have an account? <Text style={styles.switchAccent}>Sign in</Text>
            </Text>
          </Pressable>
        </Link>
      }
    >
      <Field
        icon="at-outline"
        placeholder="Username"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        value={username}
        onChangeText={setUsername}
        returnKeyType="next"
        hint={liveProblem ?? (clean ? `You'll be @${clean}` : '3–20 characters: lowercase letters, numbers, underscores.')}
      />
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
        placeholder="Password (min 6 characters)"
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={handleSignUp}
      />
      <FormError message={error} />
      <FormNotice message={notice} />
      <PillButton label="Create account" size="lg" fullWidth onPress={handleSignUp} loading={busy} disabled={!email || !password || !username || googleBusy || appleBusy} style={styles.primary} />
      <OrDivider />
      <AppleButton type="continue" onPress={handleApple} loading={appleBusy} disabled={anyBusy && !appleBusy} />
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
