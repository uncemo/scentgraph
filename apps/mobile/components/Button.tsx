import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, fonts, radius } from '@/constants/theme';
import { Icon, IconName } from '@/components/Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'lg' | 'md' | 'sm';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

const sizes: Record<Size, { height: number; font: number; icon: number; paddingH: number }> = {
  lg: { height: 54, font: 17, icon: 20, paddingH: 22 },
  md: { height: 44, font: 15, icon: 18, paddingH: 18 },
  sm: { height: 36, font: 14, icon: 16, paddingH: 14 },
};

export function Button({ label, onPress, variant = 'primary', size = 'lg', icon, loading, disabled, style }: ButtonProps) {
  const s = sizes[size];
  const inactive = disabled || loading;
  const fg =
    variant === 'primary' ? colors.paper : variant === 'danger' ? colors.danger : variant === 'ghost' ? colors.muted : colors.amber;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        { height: s.height, paddingHorizontal: s.paddingH },
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.dangerBtn,
        pressed && styles.pressed,
        inactive && styles.inactive,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={s.icon} color={fg} /> : null}
          <Text style={[styles.label, { color: fg, fontSize: s.font }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Round icon-only button (back, close, more). */
export function IconButton({
  icon,
  onPress,
  size = 40,
  tone = 'paper',
  accessibilityLabel,
}: {
  icon: IconName;
  onPress?: () => void;
  size?: number;
  tone?: 'paper' | 'card' | 'ink';
  accessibilityLabel?: string;
}) {
  const bg = tone === 'ink' ? colors.ink : tone === 'card' ? colors.card : colors.paperDeep;
  const fg = tone === 'ink' ? colors.paper : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.iconButton,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        tone === 'card' && styles.iconButtonCard,
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size={Math.round(size * 0.5)} color={fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.m,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primary: {
    backgroundColor: colors.amber,
  },
  secondary: {
    borderWidth: 1.5,
    borderColor: colors.amber,
    backgroundColor: 'transparent',
  },
  dangerBtn: {
    backgroundColor: colors.dangerTint,
  },
  pressed: {
    opacity: 0.75,
  },
  inactive: {
    opacity: 0.5,
  },
  label: {
    fontFamily: fonts.serif,
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonCard: {
    borderWidth: 1,
    borderColor: colors.hairline,
  },
});
