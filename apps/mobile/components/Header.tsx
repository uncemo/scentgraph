// Screen header (Beli): white, centred 13 px uppercase title, left back chevron, right share / more.
// Pass `onBack` for the chevron, or any node in `left` / `right`. Children render under the
// title row full-width (search fields, text tabs).
import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon, IconName } from '@/components/Icon';

interface HeaderProps {
  title: string;
  /** Small grey line under the title ("12 perfumes"). */
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  /** Show a back chevron on the left; defaults to router.back(). */
  onBack?: (() => void) | true;
  /** Rendered under the title row, full width. */
  children?: ReactNode;
  /** Hairline under the header (default true; turn off when TextTabs draw their own). */
  border?: boolean;
  /** Skip the top safe-area inset (header inside a sheet or below another bar). */
  noInset?: boolean;
  /** Left-align a larger title instead of the centred uppercase one (rare; profile name). */
  large?: boolean;
}

export const HEADER_ROW_HEIGHT = 44;

export function Header({ title, subtitle, left, right, onBack, children, border = true, noInset, large }: HeaderProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const back = onBack ? <HeaderButton icon="chevron-back" accessibilityLabel="Back" onPress={onBack === true ? () => router.back() : onBack} /> : null;
  return (
    <View style={[styles.container, { paddingTop: noInset ? 0 : insets.top }, border && !children && styles.border]}>
      <View style={styles.row}>
        <View style={styles.side}>{left ?? back}</View>
        <View style={styles.titleBlock}>
          <Text style={large ? styles.titleLarge : styles.title} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={[styles.side, styles.sideRight]}>{right}</View>
      </View>
      {children ? <View style={[border && styles.border]}>{children}</View> : null}
    </View>
  );
}

/** 44 pt icon-only header action (share, more, close). Always give an accessibilityLabel. */
export function HeaderButton({ icon, onPress, accessibilityLabel, color, disabled }: { icon: IconName; onPress?: () => void; accessibilityLabel: string; color?: string; disabled?: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={4} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.disabled]}>
      <Icon name={icon} size={24} color={color ?? t.colors.ink} />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  container: {
    backgroundColor: t.colors.paper,
  },
  border: {
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  row: {
    height: HEADER_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  side: {
    minWidth: 88,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sideRight: {
    justifyContent: 'flex-end',
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    ...t.type.screenTitle,
    color: t.colors.ink,
  },
  titleLarge: {
    ...t.type.h3,
    color: t.colors.ink,
  },
  subtitle: {
    ...t.type.caption,
    color: t.colors.muted,
    marginTop: 1,
  },
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  pressed: {
    backgroundColor: t.colors.accentTint,
  },
  disabled: {
    opacity: 0.4,
  },
}));
