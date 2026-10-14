// Design tokens. Warm "paper and amber" palette, Fraunces serif for display text,
// the system sans for body copy.

export const colors = {
  paper: '#FAF8F4',
  paperDeep: '#F1ECE3',
  card: '#FFFFFF',
  ink: '#1A1714',
  ink2: '#4A433C',
  muted: '#7A736B',
  hairline: '#E6E1D8',
  hairlineStrong: '#D6CFC3',
  amber: '#A66B3D',
  amberDeep: '#8A5630',
  amberSoft: '#EAD9C8',
  amberTint: 'rgba(166,107,61,0.10)',
  danger: '#A63D3D',
  dangerTint: 'rgba(166,61,61,0.10)',
  success: '#4E7A5A',
};

export const fonts = {
  serif: 'Fraunces_600SemiBold',
  serifBold: 'Fraunces_700Bold',
  serifLight: 'Fraunces_400Regular',
};

export const radius = {
  s: 10,
  m: 14,
  l: 20,
  xl: 28,
  pill: 999,
};

export const spacing = {
  xs: 4,
  s: 8,
  m: 16,
  l: 24,
  xl: 32,
  xxl: 48,
};

/** Soft card shadow; pair with a white background. */
export const shadow = {
  card: {
    shadowColor: '#1A1714',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  float: {
    shadowColor: '#1A1714',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
};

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

/** Mix a hex colour towards white (amount 0–1). */
export function lighten(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  return `#${[mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Mix a hex colour towards black (amount 0–1). */
export function darken(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix = (c: number) => Math.round(c * (1 - amount));
  return `#${[mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Background tint for a note pill, keyed on the note's family. */
export function noteFamilyTint(family: string | null | undefined): { bg: string; fg: string } {
  const f = (family ?? '').toLowerCase();
  const pick = (bg: string, fg: string) => ({ bg, fg });
  if (f.includes('citrus')) return pick('#F6EBC2', '#7A6412');
  if (f.includes('floral') || f.includes('rose')) return pick('#F4DDE2', '#8A3F52');
  if (f.includes('wood')) return pick('#E6D6C4', '#6B4A2E');
  if (f.includes('spic')) return pick('#F3D8C1', '#8A4E24');
  if (f.includes('green') || f.includes('herb') || f.includes('aromatic')) return pick('#DCE8D4', '#3F6A3A');
  if (f.includes('fresh') || f.includes('aquatic') || f.includes('marine') || f.includes('ozonic')) return pick('#D8E6EC', '#2F5D70');
  if (f.includes('sweet') || f.includes('gourmand') || f.includes('vanilla')) return pick('#EEDDCB', '#7A4F2A');
  if (f.includes('fruit')) return pick('#F6DECF', '#8A4A2E');
  if (f.includes('musk') || f.includes('animal') || f.includes('powder')) return pick('#E9E1E8', '#6A4F6B');
  if (f.includes('amber') || f.includes('resin') || f.includes('balsam') || f.includes('oriental')) return pick('#EAD9C8', '#8A5630');
  if (f.includes('smok') || f.includes('leather') || f.includes('tobacco')) return pick('#DBD4CE', '#4A3F38');
  if (f.includes('earth') || f.includes('moss')) return pick('#E0DCCC', '#55512F');
  return pick(colors.paperDeep, colors.ink2);
}
