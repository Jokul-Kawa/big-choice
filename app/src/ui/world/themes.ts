// World themes (manual 15.2/15.3, D55): decoration tokens for the modern 3D world (world3d/ModernSet.tsx, ThemeFX.tsx)
// and, more lightly, the SVG fallback (Diorama.tsx). A theme changes how things look, never what they show:
//  - the `day` input (free hours) still runs from a bright day sky to a dark evening sky in every theme, and lamps,
//    signs and windows still light only at dusk;
//  - seasons stay readable (ground and tree colours still follow the calendar month; a theme only tints them);
//  - number-driven pieces (office windows, gold bars, plant, debt board, face) are never themed.
// A new theme is one entry in THEMES; no engine or scene change. Plain data, no three.js (shared.ts imports it).
import type { ThemeId } from '../../shop/cosmetics.ts';

/** Sky gradient stops: full day (k = 1) and dusk (k = 0); weather greying is applied on top. */
export interface SkyStops { dayTop: string; dayHor: string; duskTop: string; duskHor: string }
/** A pair [dusk, day]: the value is interpolated by `day`. */
export type DuskDay<T> = [T, T];

export interface WorldTheme {
  sky: SkyStops;
  /** Sun glow painted into the sky texture, 'r,g,b': [dusk, day]. */
  glow: DuskDay<string>;
  sun: DuskDay<string>;
  hemiSky: DuskDay<string>;
  hemiGround: DuskDay<string>;
  rim: DuskDay<string>;
  rimI: DuskDay<number>;
  /** Optional coloured fill light from the front right (neon). */
  fill?: { color: string; i: DuskDay<number> };
  /** Background city: building bodies, awnings, shop signs. */
  pal: string[];
  awning: string[];
  sign: string[];
  /** Unlit city window glass by day / at dusk, and the colours lit city windows cycle through (decoration only). */
  winDay: string;
  winDusk: string;
  winLit: Array<[number, number, number]>;
  /** Tree crowns are mixed toward this colour; the season colour still shows through. */
  crown?: { color: string; amount: number; /** share applied to pines (0 keeps them green) */ pine: number;
    /** tint every other round tree only (the rest keep the plain season colour, so mixing never turns muddy) */ alternate?: boolean };
  /** Ground (grass and slab top) is mixed toward this colour; the season colour still shows through. */
  ground?: { color: string; amount: number };
  /** Snow caps on every roof, not only in winter. */
  roofSnow?: boolean;
  /** Falling particles: one Points draw per world. */
  drift?: { kind: 'petal' | 'snow'; count: number; colors: string[]; size: number; fall: number; sway: number };
  /** SVG fallback sky. */
  svgSky: SkyStops;
}

const mixHex = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
};

// Architectural Obsidian Studio palette: refined stone, concrete, anodized slate & muted bronze (replaces candy pastels).
const PAL = ['#5B6474', '#6E7786', '#464F5E', '#7E786E', '#3C4657', '#8E867B', '#505B6C', '#666E7C'];
const AWNING = ['#A8574A', '#2D7D78', '#B88940', '#5E5896', '#8E5369'];
const SIGN = ['#E6954C', '#2DD4BF', '#F0B84E', '#A78BFA'];
const WARM: Array<[number, number, number]> = [[3.0, 2.05, 0.92]];

const DEFAULT: WorldTheme = {
  sky: { dayTop: '#162235', dayHor: '#3B4F6B', duskTop: '#080C17', duskHor: '#1E233C' },
  glow: ['245,168,108', '255,228,186'],
  sun: ['#F49A62', '#FFEBD0'], hemiSky: ['#445482', '#95B5DF'], hemiGround: ['#1B1E2E', '#4A4E5D'], rim: ['#7DD3FC', '#C2E0FF'], rimI: [1.35, 0.95],
  pal: PAL, awning: AWNING, sign: SIGN,
  winDay: '#3B5878', winDusk: '#1A2338', winLit: WARM,
  svgSky: { dayTop: '#162235', dayHor: '#374B66', duskTop: '#080C17', duskHor: '#202642' },
};

export const THEMES: Record<ThemeId, WorldTheme> = {
  default: DEFAULT,
  // 樱花季: midnight-rose studio twilight, muted dusty sakura blossom accents, gentle drifting petals.
  sakura: {
    ...DEFAULT,
    sky: { dayTop: '#24233C', dayHor: '#6E506A', duskTop: '#110D22', duskHor: '#452846' },
    glow: ['255,148,182', '255,214,228'],
    sun: ['#F28AA8', '#FFE4EC'], hemiSky: ['#6B558C', '#C4A8D8'], hemiGround: ['#2A1D2D', '#5E4B59'], rim: ['#F9A8D4', '#FBCFE8'], rimI: [1.45, 1.05],
    pal: PAL.map((c) => mixHex(c, '#9E7488', 0.2)),
    awning: ['#B85C7D', '#9B6580', '#C48D52', '#7561A8', '#A64D6D'],
    crown: { color: '#E090AE', amount: 0.82, pine: 0, alternate: true },
    drift: { kind: 'petal', count: 170, colors: ['#F4B4CA', '#E088A8', '#FAD6E4', '#D97B9D'], size: 0.13, fall: 0.32, sway: 0.4 },
    svgSky: { dayTop: '#24233C', dayHor: '#694B66', duskTop: '#110D22', duskHor: '#442646' },
  },
  // 雪夜: nordic dark-slate frost, silver snow caps, crisp cool studio key light and glowing warm interior windows.
  snow: {
    ...DEFAULT,
    sky: { dayTop: '#19293D', dayHor: '#4E637D', duskTop: '#0A1022', duskHor: '#243150' },
    glow: ['158,196,255', '218,236,255'],
    sun: ['#8CB2F0', '#E4F0FF'], hemiSky: ['#3D5282', '#A8C4E8'], hemiGround: ['#1C2538', '#526278'], rim: ['#93C5FD', '#DBEAFE'], rimI: [1.45, 1.05],
    pal: PAL.map((c) => mixHex(c, '#8BA0B8', 0.24)),
    winDay: '#4C6B8A', winDusk: '#1A243C',
    crown: { color: '#C8D6E5', amount: 0.45, pine: 0.65 },
    ground: { color: '#9BAEC2', amount: 0.55 },
    roofSnow: true,
    drift: { kind: 'snow', count: 300, colors: ['#E2ECF8', '#C8DCF0'], size: 0.08, fall: 0.5, sway: 0.22 },
    svgSky: { dayTop: '#19293D', dayHor: '#4B607A', duskTop: '#0A1022', duskHor: '#22304E' },
  },
  // 霓虹夜城: architectural cyberpunk metropolis with cyan/magenta rim lights and glowing reflections.
  neon: {
    ...DEFAULT,
    sky: { dayTop: '#14193D', dayHor: '#4C2866', duskTop: '#070518', duskHor: '#3B1142' },
    glow: ['244,63,168', '167,139,250'],
    sun: ['#E84A9E', '#D8C4FF'], hemiSky: ['#382478', '#8A74D8'], hemiGround: ['#1B0F30', '#382B54'], rim: ['#F43FA8', '#C084FC'], rimI: [1.9, 1.25],
    fill: { color: '#22D3EE', i: [1.25, 0.55] },
    pal: ['#31385C', '#24455E', '#482F63', '#2B3252', '#522C4E', '#21405C', '#3C3166', '#22474E'],
    awning: ['#E82E8A', '#06B6D4', '#EAB308', '#8B5CF6', '#10B981'],
    sign: ['#F43FA8', '#22D3EE', '#FACC15', '#A78BFA'],
    winDay: '#38A8C8', winDusk: '#1A1638', winLit: [[3.0, 0.65, 2.35], [0.4, 2.5, 3.0], [3.0, 2.0, 0.9]],
    svgSky: { dayTop: '#14193D', dayHor: '#482462', duskTop: '#070518', duskHor: '#3A1042' },
  },
  // 金色黄昏: sculptural bronze-hour grading, warm amber horizon & dramatic architectural rim.
  golden: {
    ...DEFAULT,
    sky: { dayTop: '#2E2528', dayHor: '#875F46', duskTop: '#1A1120', duskHor: '#6B342C' },
    glow: ['245,140,72', '255,204,132'],
    sun: ['#F47B3A', '#FFD28E'], hemiSky: ['#704B56', '#CFA27E'], hemiGround: ['#2B1E1A', '#5E4638'], rim: ['#FBBF24', '#FDE68A'], rimI: [1.5, 1.1],
    pal: PAL.map((c) => mixHex(c, '#A87C52', 0.22)),
    winDay: '#687C8A',
    crown: { color: '#C48E3A', amount: 0.26, pine: 0.3 },
    ground: { color: '#7D6744', amount: 0.22 },
    svgSky: { dayTop: '#2E2528', dayHor: '#805A42', duskTop: '#1A1120', duskHor: '#663028' },
  },
};

export const themeOf = (id: ThemeId | undefined): WorldTheme => THEMES[id ?? 'default'] ?? DEFAULT;
