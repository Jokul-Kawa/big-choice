// Layout of the 3D world model shared by World3D.tsx and ModernSet.tsx.
import * as THREE from 'three';
import type { Season } from '../visuals.ts';

// ---------- layout (world units; the figure is 0.95 tall) ----------
export const PL = 5; // plinth half-size
export const xz = (u: number, v: number): [number, number] => [(u - 0.5) * 9, (v - 0.5) * 9];
export const HOME = xz(0.2, 0.6); // house centre
export const HW = 1.5, HD = 1.2, HH = 1.15; // house width (x), depth (z), wall height
export const DOOR_X = HOME[0] - 0.3, DOOR_Z = HOME[1] + HD / 2;
export const WALK_Z = 1.95; // pavement along the road
export const ROAD_Z = 2.85, ROAD_W = 1.2;
export const OFFICE_W = 1.6, FLOOR_H = 0.6, LOBBY = 0.35;
export const PLANT: [number, number] = [HOME[0] - 0.75, DOOR_Z + 0.27];
export const BARS: [number, number] = [-4.15, 1.8];
export const BAR_S = 1.35; // pallet and bars are drawn a little large so the savings read from the normal view
export const FIG = 0.95; // figure scale (a touch over true scale, as model railway figures often are)
export const lerp = THREE.MathUtils.lerp;
export const hash = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- architectural studio palette (ModernSet.tsx) ----------
/** Curated botanical & architectural seasonal terrain tones (high clarity per season, zero neon cartoon grass). */
export const SEASON_M: Record<Season, { ground: string; leaf: string; leaf2: string; pine: string }> = {
  spring: { ground: '#4A5F52', leaf: '#D89AAE', leaf2: '#5B7A62', pine: '#355D50' },
  summer: { ground: '#3E5548', leaf: '#3D6B52', leaf2: '#527E60', pine: '#284C42' },
  autumn: { ground: '#665B46', leaf: '#C97B3E', leaf2: '#D9A44E', pine: '#365848' },
  winter: { ground: '#6F7E8E', leaf: '#B6C4D2', leaf2: '#9AAAB9', pine: '#4F6C6B' },
};
/** Refined studio automotive lacquer colors. */
export const CAR_COLORS_M = ['#D4DAE4', '#334155', '#8C433E', '#2F6A63', '#B58D4C', '#515B6E'];
/** Crosswalk centre on the road (between two lane dashes). */
export const CROSS_X = 0.845;
