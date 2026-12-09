import { forwardRef, useState } from 'react';
import { Pressable, TextInput, TextInputProps, View } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { webInputReset } from '@/constants/theme';
import { Icon } from '@/components/Icon';

interface SearchFieldProps extends TextInputProps {
  value: string;
  onChangeText: (v: string) => void;
  onClear?: () => void;
  /** Hairline-free, filled variant for use inside sheets. */
  compact?: boolean;
}

export const SearchField = forwardRef<TextInput, SearchFieldProps>(function SearchField({ value, onChangeText, onClear, compact, style, ...props }, ref) {
  const t = useTheme();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, compact && styles.compact, focused && styles.focused]}>
      <Icon name="search" size={18} color={focused ? t.colors.amber : t.colors.muted} />
      <TextInput
        ref={ref}
        style={[styles.input, style]}
        placeholderTextColor={t.colors.muted}
        selectionColor={t.colors.amber}
        value={value}
        onChangeText={onChangeText}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="never"
        accessibilityLabel={typeof props.placeholder === 'string' ? props.placeholder : 'Search'}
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
    borderWidth: 1.5,
    borderColor: t.colors.hairline,
    backgroundColor: t.colors.card,
    borderRadius: t.radius.m,
    paddingHorizontal: 14,
    height: 50,
  },
  compact: {
    height: 44,
    borderWidth: 0,
    backgroundColor: t.colors.paperDeep,
  },
  focused: {
    borderColor: t.colors.amber,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: t.colors.ink,
    paddingVertical: 0,
    height: '100%',
    ...webInputReset,
  },
}));
