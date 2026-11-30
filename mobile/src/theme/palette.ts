// Colours for light and dark mode, taken from the Figma screens.
// A "tone" is a colour family: `soft` = card background, `strong` = accent / icon circle,
// `onStrong` sits on strong, `onSoft` is text on soft.
// In dark mode soft and strong swap roles (deep cards, pastel accents), like the designs.

export type Tone = {
  soft: string;
  strong: string;
  onStrong: string;
  onSoft: string;
};

export type ToneKey = 'red' | 'green' | 'amber' | 'neutral';

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  muted: string;
  primary: string;
  onPrimary: string;
  link: string;
  gold: string;
  red: Tone;
  green: Tone;
  amber: Tone;
  neutral: Tone;
};

/** Brand colours that stay the same in light and dark mode. */
export const brand = {
  red: '#9A0000',
  gold: '#C9A13A',
  green: '#1F9D3A',
  blush: '#FFC9C0',
  ink: '#1B1815',
  white: '#FFFFFF',
};

export const lightPalette: Palette = {
  bg: '#F8F6F1',
  surface: '#F2EFE9',
  surfaceAlt: '#E9E5DE',
  border: '#E0DBD2',
  text: '#1B1815',
  muted: '#6F6860',
  primary: '#9A0000',
  onPrimary: '#FFFFFF',
  link: '#9A0000',
  gold: brand.gold,
  red: { soft: '#FFD9D3', strong: '#9A0000', onStrong: '#FFFFFF', onSoft: '#9A0000' },
  green: { soft: '#BFEDB4', strong: '#2E6A34', onStrong: '#FFFFFF', onSoft: '#1E4D23' },
  amber: { soft: '#FFE1A6', strong: '#6B4E00', onStrong: '#FFFFFF', onSoft: '#2B1F00' },
  neutral: { soft: '#E9E5DE', strong: '#2A2622', onStrong: '#FFFFFF', onSoft: '#2A2622' },
};

export const darkPalette: Palette = {
  bg: '#141210',
  surface: '#1F1C1A',
  surfaceAlt: '#2A2724',
  border: '#37322E',
  text: '#F5F1EA',
  muted: '#A39B91',
  primary: '#FFB4A8',
  onPrimary: '#4A0D05',
  link: '#FFB4A8',
  gold: '#D4AB45',
  red: { soft: '#8F0000', strong: '#FFB4A8', onStrong: '#8F0000', onSoft: '#FFE5E0' },
  green: { soft: '#1F4A22', strong: '#BFEDB4', onStrong: '#1F4A22', onSoft: '#D8F5D0' },
  amber: { soft: '#5A4300', strong: '#F2C14E', onStrong: '#3D2D00', onSoft: '#FFE9B8' },
  neutral: { soft: '#2A2724', strong: '#F5F1EA', onStrong: '#1B1815', onSoft: '#F5F1EA' },
};

export function tone(p: Palette, key: ToneKey): Tone {
  return p[key];
}

/** Adds transparency to a #RRGGBB colour. */
export function alpha(hex: string, a: number): string {
  const v = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${v}`;
}
