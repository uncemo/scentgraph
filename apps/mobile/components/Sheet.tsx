// Bottom sheet built on Modal: scrim, slide-up white card, grab handle, title row. Works on web too
// (where Alert/ActionSheet don't), so it also backs our ActionSheet.
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon, IconName } from '@/components/Icon';
import { haptic } from '@/lib/haptics';

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Right-side header element (e.g. a "Reset" link). */
  headerRight?: ReactNode;
  /** Pinned under the scrolling content (primary buttons). */
  footer?: ReactNode;
  /** Let the content take most of the screen (pickers, long forms). */
  tall?: boolean;
  /** Render children directly (no ScrollView) — for FlatLists inside. */
  flat?: boolean;
  /** Hide the × close button (sheets that must be completed, e.g. the rank flow). */
  hideClose?: boolean;
}

export function Sheet({ visible, onClose, title, subtitle, children, headerRight, footer, tall, flat, hideClose }: SheetProps) {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.spring(progress, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 2 }).start();
    } else if (mounted) {
      Animated.timing(progress, { toValue: 0, duration: t.motion.base, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, mounted, progress, t.motion.base]);

  if (!mounted) return null;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [400, 0] });
  const body = flat ? (
    <View style={[styles.body, tall && styles.bodyTall]}>{children}</View>
  ) : (
    <ScrollView
      style={tall ? styles.bodyTall : undefined}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      bounces={false}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[styles.scrim, { opacity: progress }]}>
          <Pressable style={styles.flex} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          style={[styles.card, tall && styles.cardTall, { paddingBottom: Math.max(insets.bottom, 12), transform: [{ translateY }] }]}
          accessibilityViewIsModal
        >
          <View style={styles.handle} />
          {title ? (
            <View style={styles.head}>
              <View style={styles.headText}>
                <Text style={styles.title} accessibilityRole="header">
                  {title}
                </Text>
                {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
              </View>
              {headerRight}
              {hideClose ? null : (
                <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
                  <Icon name="close" size={18} color={t.colors.ink} />
                </Pressable>
              )}
            </View>
          ) : null}
          {body}
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export interface SheetAction {
  label: string;
  icon?: IconName;
  destructive?: boolean;
  onPress: () => void;
}

/** Action list in a Sheet. Replaces Alert.alert button lists (which don't render on web). */
export function ActionSheet({ visible, onClose, title, subtitle, actions }: { visible: boolean; onClose: () => void; title?: string; subtitle?: string; actions: SheetAction[] }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={subtitle}>
      <View style={styles.actions}>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            onPress={() => {
              haptic.light();
              onClose();
              // Let the sheet start closing before the action navigates or mutates.
              setTimeout(a.onPress, 50);
            }}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
          >
            {a.icon ? <Icon name={a.icon} size={22} color={a.destructive ? t.colors.danger : t.colors.ink} /> : null}
            <Text style={[styles.actionLabel, a.destructive && { color: t.colors.danger }]}>{a.label}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  flex: { flex: 1 },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: t.colors.scrim,
  },
  card: {
    backgroundColor: t.colors.card,
    borderTopLeftRadius: t.radius.xl,
    borderTopRightRadius: t.radius.xl,
    paddingTop: 8,
    maxHeight: '88%',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    borderWidth: t.isDark ? 1 : 0,
    borderBottomWidth: 0,
    borderColor: t.colors.hairline,
    ...t.shadow.float,
  },
  cardTall: {
    height: '88%',
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: t.colors.hairlineStrong,
    marginBottom: 10,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: t.spacing.gutter,
    paddingBottom: 12,
  },
  headText: {
    flex: 1,
  },
  title: {
    ...t.type.h3,
    fontSize: 18,
    color: t.colors.ink,
  },
  subtitle: {
    marginTop: 2,
    ...t.type.meta,
    color: t.colors.muted,
  },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: t.colors.paperDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: t.spacing.gutter,
  },
  bodyTall: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: t.spacing.gutter,
    paddingBottom: 8,
  },
  footer: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: t.colors.hairline,
  },
  actions: {
    paddingBottom: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 52,
    paddingHorizontal: 8,
    borderRadius: t.radius.s,
  },
  actionPressed: {
    backgroundColor: t.colors.accentTint,
  },
  actionLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: t.colors.ink,
  },
}));
