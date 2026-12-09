// Pill buttons (Beli): primary = teal fill / white text, outlined = 1 px teal border, ghost = teal text.
// Radius 999. Use for "Rank", "Bookmark", "Rank your first perfume", floating actions.
import { ActivityIndicator, Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon, IconName } from '@/components/Icon';
import { haptic } from '@/lib/haptics';

export type PillVariant = 'primary' | 'outlined' | 'ghost' | 'danger';
export type PillSize = 'sm' | 'md' | 'lg';

interface PillButtonProps {
  label: string;
  onPress?: () => void;
  variant?: PillVariant;
  size?: PillSize;
  icon?: IconName;
  /** Icon after the label instead of before. */
  trailingIcon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  /** Stretch to the container width. */
  fullWidth?: boolean;
  /** Fire a haptic on press (default true for primary). */
  haptics?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const sizes: Record<PillSize, { height: number; font: number; icon: number; paddingH: number }> = {
  sm: { height: 32, font: 13, icon: 15, paddingH: 12 },
  md: { height: 40, font: 15, icon: 17, paddingH: 18 },
  lg: { height: 48, font: 16, icon: 19, paddingH: 22 },
};

export function PillButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  trailingIcon,
  loading,
  disabled,
  fullWidth,
  haptics,
  style,
  accessibilityLabel,
}: PillButtonProps) {
  const t = useTheme();
  const styles = useStyles();
  const s = sizes[size];
  const inactive = disabled || loading;
  const fg = variant === 'primary' ? t.colors.onAccent : variant === 'danger' ? t.colors.danger : t.colors.accent;
  const doHaptic = haptics ?? variant === 'primary';
  return (
    <Pressable
      onPress={() => {
        if (doHaptic) haptic.tap();
        onPress?.();
      }}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        { height: s.height, paddingHorizontal: s.paddingH },
        variant === 'primary' && styles.primary,
        variant === 'outlined' && styles.outlined,
        variant === 'danger' && styles.danger,
        fullWidth && styles.fullWidth,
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
          {trailingIcon ? <Icon name={trailingIcon} size={s.icon} color={fg} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  base: {
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  fullWidth: {
    alignSelf: 'stretch',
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
  outlined: {
    borderWidth: 1,
    borderColor: t.colors.accent,
    backgroundColor: 'transparent',
  },
  danger: {
    borderWidth: 1,
    borderColor: t.colors.danger,
    backgroundColor: 'transparent',
  },
  pressed: {
    backgroundColor: t.colors.accentTint,
  },
  inactive: {
    opacity: 0.5,
  },
  label: {
    fontWeight: '600',
  },
}));
