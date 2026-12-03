import type { ThemeName } from './types.ts';

/** Colours for 3D scenes. The brand colours are fixed; the neutrals follow the page theme. */
export interface Palette {
  /** Lines, outlines and labels. */
  ink: number;
  /** Quieter lines, such as the ground dots. */
  inkSoft: number;
  /** Neutral object colour. */
  clay: number;
  /** A second, darker neutral. */
  stone: number;
  shadowOpacity: number;
  purple: number;
  lilac: number;
  blue: number;
  sky: number;
  cyan: number;
  neon: number;
  pink: number;
  red: number;
  yellow: number;
  bronze: number;
  green: number;
  sage: number;
  white: number;
}

const brand = {
  purple: 0x5718c0,
  lilac: 0xab77ff,
  blue: 0x115ef3,
  sky: 0x3fb5fe,
  cyan: 0x99edff,
  neon: 0xadff00,
  pink: 0xffc4d8,
  red: 0xec0648,
  yellow: 0xfff000,
  bronze: 0x403700,
  green: 0x004012,
  sage: 0xe5ece7,
  white: 0xffffff,
} as const;

export function getPalette(theme: ThemeName): Palette {
  if (theme === 'dark') {
    return {
      ...brand,
      ink: 0xf7f5fa,
      inkSoft: 0x8f8d97,
      clay: 0x4a4852,
      stone: 0x2e2c35,
      shadowOpacity: 0.5,
      // Lift the two darkest brand colours so they stay visible on a dark stage.
      purple: 0x7a3df0,
      bronze: 0x8a7a1a,
      green: 0x1f8a3d,
    };
  }
  return {
    ...brand,
    ink: 0x0b0b0d,
    inkSoft: 0x86848c,
    clay: 0xffffff,
    stone: 0xcfd6d1,
    shadowOpacity: 0.16,
  };
}
