// Design tokens. Warm "paper and amber" palette in light mode, "ink and brass" in dark mode,
// Fraunces serif for display text, the system sans for body copy.
//
// Components never import `colors` directly: they call `useTheme()` (lib/theme.tsx) and read
// `theme.colors`, so every screen follows the system colour scheme.

import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export type Scheme = 'light' | 'dark';

export const light = {
  paper: '#FAF8F4',
  paperDeep: '#F1ECE3',
  card: '#FFFFFF',
  cardRaised: '#FFFFFF',
  ink: '#1A1714',
  ink2: '#4A433C',
  muted: '#7A736B',
  hairline: '#E6E1D8',
  hairlineStrong: '#D6CFC3',
  amber: '#A66B3D',
  amberDeep: '#8A5630',
  amberSoft: '#EAD9C8',
  amberTint: 'rgba(166,107,61,0.10)',
  /** Text/icon colour on an amber fill. */
  onAmber: '#FAF8F4',
  /** Text/icon colour on an ink fill (toasts, selected chips). */
  onInk: '#FAF8F4',
  danger: '#A63D3D',
  dangerTint: 'rgba(166,61,61,0.10)',
  success: '#4E7A5A',
  successTint: 'rgba(78,122,90,0.12)',
  /** Skeleton blocks. */
  skeleton: '#E6E1D8',
  /** Dimming layer behind sheets. */
  scrim: 'rgba(26,23,20,0.45)',
  /** Glass highlight used on bottles / glossy surfaces. */
  gloss: 'rgba(255,255,255,0.35)',
  /** Bottle cap. */
  cap: '#2B241F',
  capHighlight: '#4A3F36',
};

export type Palette = typeof light;

export const dark: Palette = {
  paper: '#14110E',
  paperDeep: '#1E1915',
  card: '#221C17',
  cardRaised: '#2A231D',
  ink: '#F3EEE6',
  ink2: '#CFC6BA',
  muted: '#948B80',
  hairline: '#2F2822',
  hairlineStrong: '#3F362E',
  amber: '#D39A68',
  amberDeep: '#E8B686',
  amberSoft: '#3B2B1E',
  amberTint: 'rgba(211,154,104,0.16)',
  onAmber: '#1A120B',
  onInk: '#14110E',
  danger: '#D96F6F',
  dangerTint: 'rgba(217,111,111,0.16)',
  success: '#7DB38B',
  successTint: 'rgba(125,179,139,0.16)',
  skeleton: '#2A231D',
  scrim: 'rgba(0,0,0,0.6)',
  gloss: 'rgba(255,255,255,0.18)',
  cap: '#0E0B09',
  capHighlight: '#3A312A',
};

export const palettes: Record<Scheme, Palette> = { light, dark };

export const fonts = {
  serif: 'Fraunces_600SemiBold',
  serifBold: 'Fraunces_700Bold',
  serifLight: 'Fraunces_400Regular',
};

export const radius = {
  xs: 6,
  s: 10,
  m: 14,
  l: 20,
  xl: 28,
  pill: 999,
};

export const spacing = {
  xxs: 2,
  xs: 4,
  s: 8,
  sm: 12,
  m: 16,
  l: 24,
  xl: 32,
  xxl: 48,
  /** Horizontal screen gutter. */
  gutter: 20,
};

/** Durations (ms) and spring presets for the few animations we run. */
export const motion = {
  fast: 140,
  base: 220,
  slow: 380,
  spring: { speed: 18, bounciness: 5 },
  springSoft: { speed: 14, bounciness: 8 },
  /** Scale applied to cards while pressed. */
  pressScale: 0.97,
};

/** Browsers draw their own focus ring around inputs; our fields show focus with the amber border instead. */
export const webInputReset: TextStyle = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : {};

/** Minimum touch target (Apple HIG). */
export const touch = { min: 44 };

/** Type scale. Serif for display, system sans for body. Colours are applied by the caller. */
export const type: Record<
  'display' | 'h1' | 'h2' | 'h3' | 'title' | 'body' | 'bodySm' | 'caption' | 'eyebrow' | 'serifBody',
  TextStyle
> = {
  display: { fontFamily: fonts.serifBold, fontSize: 34, lineHeight: 40, letterSpacing: -0.5 },
  h1: { fontFamily: fonts.serifBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  h2: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  h3: { fontFamily: fonts.serif, fontSize: 18, lineHeight: 24 },
  title: { fontFamily: fonts.serif, fontSize: 16, lineHeight: 21 },
  body: { fontSize: 15, lineHeight: 22 },
  bodySm: { fontSize: 14, lineHeight: 20 },
  caption: { fontSize: 12, lineHeight: 16 },
  eyebrow: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' },
  serifBody: { fontFamily: fonts.serifLight, fontSize: 16, lineHeight: 25 },
};

export interface Shadows {
  card: ViewStyle;
  float: ViewStyle;
}

export function shadowsFor(scheme: Scheme): Shadows {
  // Dark surfaces get their depth from borders; shadows would only muddy the paper.
  const strength = scheme === 'dark' ? 0.5 : 1;
  return {
    card: {
      shadowColor: '#000000',
      shadowOpacity: 0.07 * strength,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 2,
    },
    float: {
      shadowColor: '#000000',
      shadowOpacity: 0.16 * strength,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 10 },
      elevation: 8,
    },
  };
}

/** Glass tints for bottles. Picked deterministically per house so a house always looks the same. */
const glass = ['#A66B3D', '#7C6A4F', '#8E5A6A', '#5E6B8A', '#5F7F72', '#9A7B3A', '#6E6E7A', '#B07A4A', '#4F6B7A', '#7A5C8E'];

export function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function houseColor(houseName: string): string {
  return glass[hashString(houseName.toLowerCase()) % glass.length]!;
}

function hexParts(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mix a hex colour towards white (amount 0–1). */
export function lighten(hex: string, amount: number): string {
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  return `#${hexParts(hex).map(mix).map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Mix a hex colour towards black (amount 0–1). */
export function darken(hex: string, amount: number): string {
  const mix = (c: number) => Math.round(c * (1 - amount));
  return `#${hexParts(hex).map(mix).map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** `rgba()` string from a hex colour. */
export function alpha(hex: string, a: number): string {
  const [r, g, b] = hexParts(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export interface Tint {
  bg: string;
  fg: string;
}

/** Base hues for olfactive families / accords. Tints are derived per scheme. */
const familyHues: Array<[RegExp, string]> = [
  [/citrus|bergamot|lemon|orange|grapefruit/, '#C7A21A'],
  [/white floral|tuberose|jasmine|gardenia/, '#C78FA3'],
  [/floral|rose|iris|violet|peony/, '#B8607A'],
  [/wood|cedar|sandalwood|oud|vetiver/, '#8B5E34'],
  [/warm spic|cinnamon|clove|cardamom/, '#B5541F'],
  [/fresh spic|pepper|ginger|spic/, '#C27A3A'],
  [/green|herb|aromatic|lavender|mint|tea/, '#5A8C4E'],
  [/fresh|aquatic|marine|ozonic|water|citric/, '#4C86A3'],
  [/sweet|gourmand|vanilla|caramel|honey|almond|chocolate|coffee/, '#9A5E2E'],
  [/fruit|berry|apple|peach|coconut|tropical/, '#C2552F'],
  [/musk|animal|powder|aldehyd|soft/, '#8A6B91'],
  [/amber|resin|balsam|oriental|incense|benzoin|labdanum/, '#A66B3D'],
  [/smok|leather|tobacco|rum|whiskey|boozy/, '#5F5048'],
  [/earth|moss|patchouli|mineral|metallic|salty/, '#6E6A3C'],
  [/nutty|cacao|beeswax|lactonic|milky/, '#9C7B4F'],
];

function hueFor(label: string | null | undefined): string | null {
  const f = (label ?? '').toLowerCase();
  if (!f) return null;
  for (const [re, hue] of familyHues) if (re.test(f)) return hue;
  return null;
}

/** Background/foreground pair for a note family or accord, adapted to the colour scheme. */
export function familyTint(label: string | null | undefined, scheme: Scheme, palette: Palette = palettes[scheme]): Tint {
  const hue = hueFor(label);
  if (!hue) return { bg: palette.paperDeep, fg: palette.ink2 };
  return scheme === 'dark'
    ? { bg: alpha(hue, 0.22), fg: lighten(hue, 0.42) }
    : { bg: lighten(hue, 0.8), fg: darken(hue, 0.3) };
}

/** Alias kept for note pills. */
export const noteFamilyTint = familyTint;

/** Accord names from the catalogue read as "woody" / "warm spicy"; same tint machinery as notes. */
export const accordTint = familyTint;
