// Search field (Beli): grey fill, radius 12, search icon, clear button; teal border on focus.
// Pass `onPress` to render a non-editable lookalike that navigates (Feed → Search).
import { forwardRef, useState } from 'react';
import { Pressable, Text, TextInput, TextInputProps, View } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { webInputReset } from '@/constants/theme';
import { Icon } from '@/components/Icon';

interface SearchFieldProps extends TextInputProps {
  value: string;
  onChangeText: (v: string) => void;
  onClear?: () => void;
  /** Slightly shorter, for use inside sheets. */
  compact?: boolean;
  /** Render as a button that looks like the field (no keyboard); value/onChangeText are ignored. */
  onPress?: () => void;
}

export const SearchField = forwardRef<TextInput, SearchFieldProps>(function SearchField({ value, onChangeText, onClear, compact, onPress, style, ...props }, ref) {
  const t = useTheme();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);
  const placeholder = typeof props.placeholder === 'string' ? props.placeholder : 'Search';

  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="search" accessibilityLabel={placeholder} style={({ pressed }) => [styles.field, compact && styles.compact, pressed && { opacity: 0.8 }]}>
        <Icon name="search" size={18} color={t.colors.muted} />
        <Text style={styles.placeholder} numberOfLines={1}>
          {placeholder}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={[styles.field, compact && styles.compact, focused && styles.focused]}>
      <Icon name="search" size={18} color={focused ? t.colors.accent : t.colors.muted} />
      <TextInput
        ref={ref}
        style={[styles.input, style]}
        placeholderTextColor={t.colors.muted}
        selectionColor={t.colors.accent}
        value={value}
        onChangeText={onChangeText}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="never"
        accessibilityLabel={placeholder}
        accessibilityRole="search"
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
      />
      {value ? (
        <Pressable
          onPress={() => {
            onChangeText('');
            onClear?.();
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Icon name="close-circle" size={18} color={t.colors.hairlineStrong} />
        </Pressable>
      ) : null}
    </View>
  );
});

const useStyles = makeStyles((t) => ({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: t.colors.paperDeep,
    borderRadius: t.radius.m,
    paddingHorizontal: 12,
    height: 44,
  },
  compact: {
    height: 40,
  },
  focused: {
    borderColor: t.colors.accent,
    backgroundColor: t.colors.paper,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: t.colors.ink,
    paddingVertical: 0,
    height: '100%',
    ...webInputReset,
  },
  placeholder: {
    flex: 1,
    fontSize: 16,
    color: t.colors.muted,
  },
}));
