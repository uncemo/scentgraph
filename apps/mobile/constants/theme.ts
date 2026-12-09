// Design tokens — v3 "Beli for perfume" (docs/design-beli.md).
// White surfaces, hairline separation, deep-teal accent, score rings coloured by value,
// system sans only. Light + dark.
//
// Components never import `colors` directly: they call `useTheme()` (lib/theme.tsx) and read
// `theme.colors`, so every screen follows the system colour scheme.
//
// Compatibility: the v2 names (`amber*`, `paper*`, `fonts.serif*`, `type.serifBody`) are kept as
// aliases so screens still compile while they are being rewritten. New code should use the
// `accent*` names and `type.*` without the serif entries.

import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export type Scheme = 'light' | 'dark';

const TEAL = '#0B5B5B';
const TEAL_DEEP = '#094A4A';

export const light = {
  /** Screen background. */
  paper: '#FFFFFF',
  /** Subtle fill for inputs, skeleton tiles, image tiles. */
  paperDeep: '#F3F4F6',
  card: '#FFFFFF',
  cardRaised: '#FFFFFF',
  ink: '#111827',
  ink2: '#374151',
  muted: '#6B7280',
  hairline: '#E5E7EB',
  hairlineStrong: '#D1D5DB',

  /** Deep teal: logo, active tab, primary buttons, filter tint, bookmark fill. */
  accent: TEAL,
  /** Pressed / hover accent. */
  accentDeep: TEAL_DEEP,
  /** Solid light teal (chips, avatar fallbacks). */
  accentSoft: '#D6E7E7',
  /** 10 % teal wash behind selected pills / pressed rows. */
  accentTint: 'rgba(11,91,91,0.10)',
  /** Text/icon colour on an accent fill. */
  onAccent: '#FFFFFF',

  // v2 aliases (= accent). Remove once no screen reads them.
  amber: TEAL,
  amberDeep: TEAL_DEEP,
  amberSoft: '#D6E7E7',
  amberTint: 'rgba(11,91,91,0.10)',
  onAmber: '#FFFFFF',

  /** Text/icon colour on an ink fill (toasts, selected chips). */
  onInk: '#FFFFFF',
  danger: '#D14343',
  dangerTint: 'rgba(209,67,67,0.10)',
  success: '#1E8E5A',
  successTint: 'rgba(30,142,90,0.12)',

  /** Score ring colours: ≥ 8.0 / 5.0–7.9 / < 5.0. */
  scoreHigh: '#1E8E5A',
  scoreMid: '#D98E04',
  scoreLow: '#D14343',
  /** Liked heart. */
  heart: '#E0245E',

  /** Skeleton blocks. */
  skeleton: '#EEF0F2',
  /** Dimming layer behind sheets. */
  scrim: 'rgba(17,24,39,0.45)',
  /** Glass highlight used on bottles / glossy surfaces. */
  gloss: 'rgba(255,255,255,0.35)',
  /** Bottle cap. */
  cap: '#1F2937',
  capHighlight: '#4B5563',
};

export type Palette = typeof light;

const TEAL_DARK = '#3AAFAF';
const TEAL_DARK_DEEP = '#6CCACA';

export const dark: Palette = {
  paper: '#0F1413',
  paperDeep: '#182020',
  card: '#182020',
  cardRaised: '#1F2A29',
  ink: '#F3F5F4',
  ink2: '#C9D1CF',
  muted: '#8B9593',
  hairline: '#243030',
  hairlineStrong: '#334040',

  accent: TEAL_DARK,
  accentDeep: TEAL_DARK_DEEP,
  accentSoft: '#143838',
  accentTint: 'rgba(58,175,175,0.16)',
  onAccent: '#07201F',

  amber: TEAL_DARK,
  amberDeep: TEAL_DARK_DEEP,
  amberSoft: '#143838',
  amberTint: 'rgba(58,175,175,0.16)',
  onAmber: '#07201F',

  onInk: '#0F1413',
  danger: '#E06565',
  dangerTint: 'rgba(224,101,101,0.16)',
  success: '#3DBB7E',
  successTint: 'rgba(61,187,126,0.16)',

  scoreHigh: '#3DBB7E',
  scoreMid: '#E8A526',
  scoreLow: '#E06565',
  heart: '#F0567F',

  skeleton: '#1F2A29',
  scrim: 'rgba(0,0,0,0.6)',
  gloss: 'rgba(255,255,255,0.18)',
  cap: '#0B0F0E',
  capHighlight: '#334040',
};

export const palettes: Record<Scheme, Palette> = { light, dark };

/** Score thresholds (docs/design-beli.md). */
export const SCORE_HIGH = 8.0;
export const SCORE_MID = 5.0;

/** Ring / number colour for a 0–10 score. `null` → muted (no score yet). */
export function scoreColor(score: number | null | undefined, palette: Palette = light): string {
  if (score == null || Number.isNaN(score)) return palette.muted;
  if (score >= SCORE_HIGH) return palette.scoreHigh;
  if (score >= SCORE_MID) return palette.scoreMid;
  return palette.scoreLow;
}

export type Sentiment = 'liked' | 'fine' | 'disliked';

/** Bucket a score falls in (mirrors the API's ranges: liked 7.0–10, fine 4.0–6.9, disliked 0–3.9). */
export function sentimentForScore(score: number): Sentiment {
  if (score >= 7) return 'liked';
  if (score >= 4) return 'fine';
  return 'disliked';
}

export const sentimentLabel: Record<Sentiment, string> = {
  liked: 'I liked it!',
  fine: 'It was fine',
  disliked: "I didn't like it",
};

/**
 * Font families. System sans everywhere (SF Pro on iOS, Roboto on Android, the UA stack on web),
 * so every entry is `undefined` = "platform default". The serif names survive only so v2 screens
 * compile; `fontFamily: undefined` is a no-op in a style object.
 */
export const fonts: { sans: string | undefined; serif: string | undefined; serifBold: string | undefined; serifLight: string | undefined } = {
  sans: undefined,
  serif: undefined,
  serifBold: undefined,
  serifLight: undefined,
};

export const radius = {
  xs: 6,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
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
  gutter: 16,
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

/** Browsers draw their own focus ring around inputs; our fields show focus with the teal border instead. */
export const webInputReset: TextStyle = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : {};

/** Minimum touch target (Apple HIG). */
export const touch = { min: 44 };

/**
 * Type scale (system sans). Colours are applied by the caller.
 * - screenTitle: 13 px uppercase, tracking 1, centred header ("MY LISTS")
 * - h2: 22 px bold section titles ("Featured lists ⌄")
 * - title: 17 px bold row titles
 * - body 15, meta/caption 13 grey
 * - tab: 15 px text-tab labels
 */
export const type: Record<
  'display' | 'h1' | 'h2' | 'h3' | 'title' | 'body' | 'bodyStrong' | 'bodySm' | 'meta' | 'caption' | 'eyebrow' | 'screenTitle' | 'tab' | 'serifBody',
  TextStyle
> = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.4 },
  h1: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.3 },
  h2: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  h3: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
  bodySm: { fontSize: 14, lineHeight: 19 },
  meta: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
  eyebrow: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' },
  screenTitle: { fontSize: 13, lineHeight: 18, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' },
  tab: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  /** v2 alias; same as body at 16. */
  serifBody: { fontSize: 16, lineHeight: 24 },
};

export interface Shadows {
  card: ViewStyle;
  float: ViewStyle;
}

/** Beli has no card shadows: `card` is flat (separation by hairlines); `float` stays for sheets/toasts/FABs. */
export function shadowsFor(scheme: Scheme): Shadows {
  const strength = scheme === 'dark' ? 0.5 : 1;
  return {
    card: { shadowOpacity: 0, elevation: 0 },
    float: {
      shadowColor: '#000000',
      shadowOpacity: 0.14 * strength,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 6,
    },
  };
}

/** Glass tints for bottles / avatar fallbacks. Picked deterministically per name so a house always looks the same. */
const glass = ['#0B5B5B', '#4F6B7A', '#5F7F72', '#7C6A4F', '#8E5A6A', '#5E6B8A', '#6E6E7A', '#9A7B3A', '#7A5C8E', '#B07A4A'];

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
    : { bg: lighten(hue, 0.82), fg: darken(hue, 0.3) };
}

/** Alias kept for note pills. */
export const noteFamilyTint = familyTint;

/** Accord names from the catalogue read as "woody" / "warm spicy"; same tint machinery as notes. */
export const accordTint = familyTint;
