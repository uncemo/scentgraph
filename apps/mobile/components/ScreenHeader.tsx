import { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles } from '@/lib/theme';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Small uppercase label above the title. */
  eyebrow?: string;
  right?: ReactNode;
  /** Rendered under the title block, full width (search fields, segmented controls). */
  children?: ReactNode;
  /** Compact variant for pushed screens (smaller title). */
  compact?: boolean;
  /** Rendered left of the title (back button). */
  left?: ReactNode;
}

export function ScreenHeader({ title, subtitle, eyebrow, right, children, compact, left }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  return (
    <View style={[styles.container, { paddingTop: insets.top + (compact ? 8 : 12) }]}>
      <View style={styles.row}>
        {left ? <View style={styles.left}>{left}</View> : null}
        <View style={styles.textBlock}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text style={compact ? styles.titleCompact : styles.title} numberOfLines={compact ? 1 : 2} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {children ? <View style={styles.children}>{children}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  container: {
    paddingHorizontal: t.spacing.gutter,
    paddingBottom: 12,
    backgroundColor: t.colors.paper,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  left: {
    paddingBottom: 2,
  },
  textBlock: {
    flex: 1,
  },
  eyebrow: {
    ...t.type.eyebrow,
    color: t.colors.amber,
    marginBottom: 6,
  },
  title: {
    ...t.type.display,
    color: t.colors.ink,
  },
  titleCompact: {
    ...t.type.h2,
    color: t.colors.ink,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 15,
    color: t.colors.muted,
  },
  right: {
    paddingBottom: 4,
    flexDirection: 'row',
    gap: 8,
  },
  children: {
    marginTop: 14,
  },
}));
