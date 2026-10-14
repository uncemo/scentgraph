// Shared chrome for the sign-in / sign-up / username screens.
import { ReactNode, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius } from '@/constants/theme';
import { Icon, IconName } from '@/components/Icon';
import { Button } from '@/components/Button';
import { Bottle } from '@/components/Bottle';

export function AuthScreen({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.blobA} pointerEvents="none" />
      <View style={styles.blobB} pointerEvents="none" />
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <Bottle houseName="ScentGraph" size={30} tint={colors.amber} />
          <Text style={styles.wordmark}>ScentGraph</Text>
        </View>
        <View style={styles.hero}>
          <Text style={styles.title}>{title}</Text>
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
}

export function Field({ icon, hint, secureTextEntry, style, ...props }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);
  return (
    <View>
      <View style={[styles.field, focused && styles.fieldFocused, props.multiline && styles.fieldMultiline]}>
        {icon ? (
          <View style={styles.fieldIcon}>
            <Icon name={icon} size={18} color={focused ? colors.amber : colors.muted} />
          </View>
        ) : null}
        <TextInput
          placeholderTextColor={colors.muted}
          secureTextEntry={secureTextEntry && !reveal}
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
          <Pressable onPress={() => setReveal((v) => !v)} hitSlop={10} style={styles.reveal} accessibilityLabel={reveal ? 'Hide password' : 'Show password'}>
            <Icon name={reveal ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function PrimaryButton({ label, onPress, disabled, loading }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean }) {
  return <Button label={label} onPress={onPress} disabled={disabled} loading={loading} style={styles.primary} />;
}

export function OrDivider() {
  return (
    <View style={styles.divider}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>or</Text>
      <View style={styles.dividerLine} />
    </View>
  );
}

export function GoogleButton({ label, onPress, disabled, loading }: { label: string; onPress: () => void; disabled?: boolean; loading?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.googleButton, (pressed || disabled || loading) && styles.dim]}
    >
      <Icon name="logo-google" size={18} color={colors.ink} />
      <Text style={styles.googleText}>{label}</Text>
    </Pressable>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.error}>
      <Icon name="alert-circle" size={16} color={colors.danger} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

export function FormNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.notice}>
      <Icon name="mail-unread-outline" size={16} color={colors.amberDeep} />
      <Text style={styles.noticeText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.paper },
  blobA: {
    position: 'absolute',
    top: -120,
    right: -100,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: colors.amberSoft,
    opacity: 0.55,
  },
  blobB: {
    position: 'absolute',
    bottom: -160,
    left: -120,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: colors.paperDeep,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 36,
  },
  wordmark: {
    fontFamily: fonts.serifBold,
    fontSize: 20,
    color: colors.amber,
    letterSpacing: -0.3,
  },
  hero: {
    gap: 8,
  },
  title: {
    fontFamily: fonts.serifBold,
    fontSize: 36,
    lineHeight: 42,
    color: colors.ink,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 16,
    color: colors.muted,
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
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.hairline,
    backgroundColor: colors.card,
    borderRadius: radius.m,
    paddingLeft: 14,
    paddingRight: 8,
    minHeight: 54,
  },
  fieldFocused: {
    borderColor: colors.amber,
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
    color: colors.ink,
    paddingVertical: 14,
    paddingRight: 8,
  },
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  reveal: {
    padding: 8,
  },
  hint: {
    marginTop: 6,
    marginLeft: 4,
    fontSize: 12,
    color: colors.muted,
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
    backgroundColor: colors.hairline,
  },
  dividerText: {
    fontSize: 13,
    color: colors.muted,
  },
  googleButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: colors.hairline,
    backgroundColor: colors.card,
    borderRadius: radius.m,
    height: 54,
  },
  dim: {
    opacity: 0.6,
  },
  googleText: {
    fontFamily: fonts.serif,
    fontSize: 16,
    color: colors.ink,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.dangerTint,
    borderRadius: radius.s,
    padding: 12,
  },
  errorText: {
    flex: 1,
    color: colors.danger,
    fontSize: 14,
    lineHeight: 19,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.amberTint,
    borderRadius: radius.s,
    padding: 12,
  },
  noticeText: {
    flex: 1,
    color: colors.amberDeep,
    fontSize: 14,
    lineHeight: 19,
  },
});
