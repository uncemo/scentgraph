// Pressable with a subtle scale-down on press. Use for cards; rows use a background tint instead.
import { ReactNode, useRef } from 'react';
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '@/lib/theme';

interface TappableProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  /** Scale while pressed; defaults to the theme's pressScale. */
  scaleTo?: number;
}

export function Tappable({ style, children, scaleTo, onPressIn, onPressOut, disabled, ...rest }: TappableProps) {
  const t = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const target = scaleTo ?? t.motion.pressScale;
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        Animated.spring(scale, { toValue: target, useNativeDriver: true, speed: 40, bounciness: 0 }).start();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, ...t.motion.spring }).start();
        onPressOut?.(e);
      }}
    >
      <Animated.View style={[style, { transform: [{ scale }] }, disabled && { opacity: 0.6 }]}>{children}</Animated.View>
    </Pressable>
  );
}
