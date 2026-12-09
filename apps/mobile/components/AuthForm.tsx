// Shared chrome for the sign-in / sign-up / username screens.
import { ReactNode, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, TextInputProps, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, useTheme } from '@/lib/theme';
import { webInputReset } from '@/constants/theme';
import { Icon, IconName } from '@/components/Icon';
import { Button } from '@/components/Button';
import { Bottle } from '@/components/Bottle';

export function AuthScreen({
  title,
  subtitle,
  children,
  footer,
  topLeft,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  topLeft?: ReactNode;
}) {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.blobA} pointerEvents="none" />
      <View style={styles.blobB} pointerEvents="none" />
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        {topLeft ? <View style={styles.topLeft}>{topLeft}</View> : null}
        <View style={styles.brand}>
          <Bottle houseName="ScentGraph" size={30} tint={t.colors.amber} plain />
          <Text style={styles.wordmark}>ScentGraph</Text>
        </View>
        <View style={styles.hero}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View style={styles.form}>{children}</View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

interface FieldProps extends TextInputProps {
  icon?: IconName;
  /** Inline validation hint shown under the field. */
  hint?: string;
  /** Visible label above the field (sheets); placeholder-only when omitted. */
  label?: string;
  /** Show a live character counter against this maximum. */
  maxLength?: number;
  showCount?: boolean;
}

export function Field({ icon, hint, label, secureTextEntry, style, maxLength, showCount, ...props }: FieldProps) {
  const t = useTheme();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);
  const length = typeof props.value === 'string' ? props.value.length : 0;
  return (
    <View>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View style={[styles.field, focused && styles.fieldFocused, props.multiline && styles.fieldMultiline]}>
        {icon ? (
          <View style={styles.fieldIcon}>
            <Icon name={icon} size={18} color={focused ? t.colors.amber : t.colors.muted} />
          </View>
        ) : null}
        <TextInput
          placeholderTextColor={t.colors.muted}
          secureTextEntry={secureTextEntry && !reveal}
          maxLength={maxLength}
          selectionColor={t.colors.amber}
          accessibilityLabel={label ?? (typeof props.placeholder === 'string' ? props.placeholder : undefined)}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          {...props}
          style={[styles.input, props.multiline && styles.inputMultiline, style]}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setReveal((v) => !v)}
            hitSlop={10}
            style={styles.reveal}
            accessibilityRole="button"
            accessibilityLabel={reveal ? 'Hide password' : 'Show password'}
          >
            <Icon name={reveal ? 'eye-off-outline' : 'eye-outline'} size={18} color={t.colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {hint || (showCount && maxLength) ? (
        <View style={styles.hintRow}>
          <Text style={styles.hint}>{hint ?? ''}</Text>
          {showCount && maxLength ? (
            <Text style={[styles.hint, length > maxLength * 0.9 && { color: t.colors.amberDeep }]}>
              {length}/{maxLength}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function PrimaryButton({ label, onPress, disabled, loading }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean }) {
  const styles = useStyles();
  return <Button label={label} onPress={onPress} disabled={disabled} loading={loading} style={styles.primary} />;
}

export function OrDivider() {
  const styles = useStyles();
  return (
    <View style={styles.divider}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>or</Text>
      <View style={styles.dividerLine} />
    </View>
  );
}

export function GoogleButton({ label, onPress, disabled, loading }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.googleButton, (pressed || disabled || loading) && styles.dim]}
    >
      <Icon name="logo-google" size={18} color={t.colors.ink} />
      <Text style={styles.googleText}>{label}</Text>
    </Pressable>
  );
}

export function FormError({ message }: { message: string | null }) {
  const t = useTheme();
  const styles = useStyles();
  if (!message) return null;
  return (
    <View style={styles.error} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <Icon name="alert-circle" size={16} color={t.colors.danger} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function FormNotice({ message }: { message: string | null }) {
  const t = useTheme();
  const styles = useStyles();
  if (!message) return null;
  return (
    <View style={styles.notice} accessibilityLiveRegion="polite">
      <Icon name="mail-unread-outline" size={16} color={t.colors.amberDeep} />
      <Text style={styles.noticeText}>{message}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, backgroundColor: t.colors.paper, overflow: 'hidden' },
  blobA: {
    position: 'absolute',
    top: -120,
    right: -100,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: t.colors.amberSoft,
    opacity: 0.55,
  },
  blobB: {
    position: 'absolute',
    bottom: -160,
    left: -120,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: t.colors.paperDeep,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  topLeft: {
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 36,
  },
  wordmark: {
    fontFamily: t.fonts.serifBold,
    fontSize: 20,
    color: t.colors.amber,
    letterSpacing: -0.3,
  },
  hero: {
    gap: 8,
  },
  title: {
    fontFamily: t.fonts.serifBold,
    fontSize: 36,
    lineHeight: 42,
    color: t.colors.ink,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 16,
    color: t.colors.muted,
    lineHeight: 23,
  },
  form: {
    marginTop: 32,
    gap: 12,
  },
  footer: {
    marginTop: 28,
    alignItems: 'center',
  },
  fieldLabel: {
    ...t.type.eyebrow,
    color: t.colors.muted,
    marginBottom: 6,
    marginLeft: 4,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: t.colors.hairline,
    backgroundColor: t.colors.card,
    borderRadius: t.radius.m,
    paddingLeft: 14,
    paddingRight: 8,
    minHeight: 54,
  },
  fieldFocused: {
    borderColor: t.colors.amber,
  },
  fieldMultiline: {
    alignItems: 'flex-start',
    paddingTop: 4,
  },
  fieldIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: t.colors.ink,
    paddingVertical: 14,
    paddingRight: 8,
    ...webInputReset,
  },
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  reveal: {
    padding: 8,
  },
  hintRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    marginHorizontal: 4,
    gap: 8,
  },
  hint: {
    fontSize: 12,
    color: t.colors.muted,
    flexShrink: 1,
  },
  primary: {
    marginTop: 6,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: t.colors.hairline,
  },
  dividerText: {
    fontSize: 13,
    color: t.colors.muted,
  },
  googleButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: t.colors.hairline,
    backgroundColor: t.colors.card,
    borderRadius: t.radius.m,
    height: 54,
  },
  dim: {
    opacity: 0.6,
  },
  googleText: {
    fontFamily: t.fonts.serif,
    fontSize: 16,
    color: t.colors.ink,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: t.colors.dangerTint,
    borderRadius: t.radius.s,
    padding: 12,
  },
  errorText: {
    flex: 1,
    color: t.colors.danger,
    fontSize: 14,
    lineHeight: 19,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: t.colors.amberTint,
    borderRadius: t.radius.s,
    padding: 12,
  },
  noticeText: {
    flex: 1,
    color: t.colors.amberDeep,
    fontSize: 14,
    lineHeight: 19,
  },
}));
