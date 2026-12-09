// Theme context: resolves the palette from the system colour scheme and exposes it to every
// component through `useTheme()`. `makeStyles` turns a StyleSheet factory into a hook so screens
// keep the familiar `styles.x` shape while reading theme tokens.
import { createContext, ReactNode, useContext, useMemo } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import {
  fonts,
  motion,
  palettes,
  radius,
  Scheme,
  shadowsFor,
  spacing,
  touch,
  type,
  type Palette,
  type Shadows,
  familyTint,
  scoreColor as scoreColorFor,
  type Tint,
} from '@/constants/theme';

export interface Theme {
  scheme: Scheme;
  isDark: boolean;
  colors: Palette;
  fonts: typeof fonts;
  radius: typeof radius;
  spacing: typeof spacing;
  motion: typeof motion;
  touch: typeof touch;
  type: typeof type;
  shadow: Shadows;
  /** Tint for a note family or accord label in the current scheme. */
  tint: (label: string | null | undefined) => Tint;
  /** Ring / number colour for a 0–10 score in the current scheme (green ≥ 8, amber ≥ 5, red below; muted for null). */
  scoreColor: (score: number | null | undefined) => string;
}

export function buildTheme(scheme: Scheme): Theme {
  const colors = palettes[scheme];
  return {
    scheme,
    isDark: scheme === 'dark',
    colors,
    fonts,
    radius,
    spacing,
    motion,
    touch,
    type,
    shadow: shadowsFor(scheme),
    tint: (label) => familyTint(label, scheme, colors),
    scoreColor: (score) => scoreColorFor(score, colors),
  };
}

const ThemeContext = createContext<Theme>(buildTheme('light'));

export function ThemeProvider({ children, scheme }: { children: ReactNode; scheme?: Scheme }) {
  const system = useColorScheme();
  const resolved: Scheme = scheme ?? (system === 'dark' ? 'dark' : 'light');
  const theme = useMemo(() => buildTheme(resolved), [resolved]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/**
 * `const useStyles = makeStyles((t) => ({ row: { color: t.colors.ink } }))`
 * then inside a component: `const styles = useStyles();`
 */
export function makeStyles<T extends StyleSheet.NamedStyles<T>>(factory: (theme: Theme) => T): () => T {
  const cache = new Map<Scheme, T>();
  return function useStyles() {
    const theme = useTheme();
    return useMemo(() => {
      const hit = cache.get(theme.scheme);
      if (hit) return hit;
      const created = StyleSheet.create(factory(theme));
      cache.set(theme.scheme, created);
      return created;
    }, [theme]);
  };
}
