// v2 Button, restyled to Beli pills. New code should use PillButton; this stays for existing screens.
// primary = teal fill, secondary = outlined teal, ghost = grey text, danger = red outline, ink = dark fill.
import { ActivityIndicator, Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon, IconName } from '@/components/Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'ink';
type Size = 'lg' | 'md' | 'sm';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const sizes: Record<Size, { height: number; font: number; icon: number; paddingH: number }> = {
  lg: { height: 50, font: 16, icon: 19, paddingH: 22 },
  md: { height: 40, font: 15, icon: 17, paddingH: 18 },
  sm: { height: 32, font: 13, icon: 15, paddingH: 12 },
};

export function Button({ label, onPress, variant = 'primary', size = 'lg', icon, loading, disabled, style, accessibilityLabel }: ButtonProps) {
  const t = useTheme();
  const styles = useStyles();
  const s = sizes[size];
  const inactive = disabled || loading;
  const fg =
    variant === 'primary'
      ? t.colors.onAccent
      : variant === 'ink'
        ? t.colors.onInk
        : variant === 'danger'
          ? t.colors.danger
          : variant === 'ghost'
            ? t.colors.muted
            : t.colors.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        { height: s.height, paddingHorizontal: s.paddingH },
        variant === 'primary' && styles.primary,
        variant === 'ink' && styles.ink,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.dangerBtn,
        pressed && (variant === 'primary' ? styles.primaryPressed : styles.pressed),
        inactive && styles.inactive,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={s.icon} color={fg} /> : null}
          <Text style={[styles.label, { color: fg, fontSize: s.font }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** Round icon-only button (back, close, more). Always at least 44pt of hit area. */
export function IconButton({
  icon,
  onPress,
  size = 40,
  tone = 'paper',
  accessibilityLabel,
  disabled,
}: {
  icon: IconName;
  onPress?: () => void;
  size?: number;
  tone?: 'paper' | 'card' | 'ink' | 'amber' | 'accent' | 'glass' | 'plain';
  accessibilityLabel: string;
  disabled?: boolean;
}) {
  const t = useTheme();
  const styles = useStyles();
  const bg =
    tone === 'ink'
      ? t.colors.ink
      : tone === 'amber' || tone === 'accent'
        ? t.colors.accent
        : tone === 'card'
          ? t.colors.card
          : tone === 'glass'
            ? t.colors.scrim
            : tone === 'plain'
              ? 'transparent'
              : t.colors.paperDeep;
  const fg = tone === 'ink' ? t.colors.onInk : tone === 'amber' || tone === 'accent' ? t.colors.onAccent : tone === 'glass' ? '#FFFFFF' : t.colors.ink;
  const slop = Math.max(0, (t.touch.min - size) / 2);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={slop + 4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.iconButton,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        tone === 'card' && styles.iconButtonCard,
        pressed && styles.pressed,
        disabled && styles.inactive,
      ]}
    >
      <Icon name={icon} size={Math.round(size * 0.55)} color={fg} />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  base: {
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  primary: {
    backgroundColor: t.colors.accent,
  },
  primaryPressed: {
    backgroundColor: t.colors.accentDeep,
  },
  ink: {
    backgroundColor: t.colors.ink,
  },
  secondary: {
    borderWidth: 1,
    borderColor: t.colors.accent,
    backgroundColor: 'transparent',
  },
  dangerBtn: {
    borderWidth: 1,
    borderColor: t.colors.danger,
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.7,
  },
  inactive: {
    opacity: 0.5,
  },
  label: {
    fontWeight: '600',
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonCard: {
    borderWidth: 1,
    borderColor: t.colors.hairline,
  },
}));
