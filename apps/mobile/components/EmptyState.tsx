// Empty state (Beli): outline icon in a teal-tinted circle, title, body, one teal pill action.
import { ReactNode } from 'react';
import { StyleProp, Text, View, ViewStyle } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon, IconName } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  body?: string;
  /** Teal pill action. */
  actionLabel?: string;
  onAction?: () => void;
  /** Custom action node (used instead of actionLabel/onAction). */
  action?: ReactNode;
  /** Less vertical padding, for inline use inside scroll views / list footers. */
  compact?: boolean;
  tone?: 'accent' | 'danger';
  style?: StyleProp<ViewStyle>;
}

export function EmptyState({ icon = 'sparkles-outline', title, body, actionLabel, onAction, action, compact, tone = 'accent', style }: EmptyStateProps) {
  const t = useTheme();
  const styles = useStyles();
  const fg = tone === 'danger' ? t.colors.danger : t.colors.accent;
  const bg = tone === 'danger' ? t.colors.dangerTint : t.colors.accentTint;
  return (
    <View style={[styles.container, compact && styles.compact, style]}>
      <View style={[styles.iconCircle, { backgroundColor: bg }]}>
        <Icon name={icon} size={28} color={fg} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {action ? (
        <View style={styles.action}>{action}</View>
      ) : actionLabel && onAction ? (
        <View style={styles.action}>
          <PillButton label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    paddingBottom: 64,
    gap: 8,
  },
  compact: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
    paddingVertical: 32,
    paddingBottom: 32,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    ...t.type.h3,
    fontSize: 19,
    color: t.colors.ink,
    textAlign: 'center',
  },
  body: {
    ...t.type.bodySm,
    color: t.colors.muted,
    textAlign: 'center',
    maxWidth: 300,
  },
  action: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
}));
