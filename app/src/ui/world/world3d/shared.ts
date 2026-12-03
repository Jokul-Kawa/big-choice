// Tiny shared bits between WorldView (main bundle) and the lazily loaded 3D chunk. Keep three.js out of here.
import type { ThemeId } from '../../../shop/cosmetics.ts';
import { themeOf } from '../themes.ts';

/** Drag state written by WorldView's pointer handlers and read every frame by the camera rig. */
export interface Drag { yaw: number; pitch: number; at: number }
/** DOM event WorldView dispatches on the overlay element while dragging, so a 'demand' frameloop still redraws. */
export const KICK_EVENT = 'w3d-kick';

export const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join('')}`;
};
/** CSS backdrop while the 3D chunk loads: matches the modern sky horizon colour. */
export function backdrop(day: number, weather: 'sun' | 'cloud' | 'rain' | 'storm', theme: ThemeId = 'default'): string {
  return modernSky(day, weather, theme)[1];
}

/**
 * Modern look: a clean sky gradient [top, horizon]. Fresh blue-white by day; at dusk (few free hours) a soft
 * lavender-to-peach evening; greyer in rain. Same `day` and weather inputs as backdrop().
 */
export function modernSky(day: number, weather: 'sun' | 'cloud' | 'rain' | 'storm', theme: ThemeId = 'default'): [string, string] {
  const k = Math.pow(day, 0.8), s = themeOf(theme).sky; // world theme (themes.ts): only the colours change, not the day → dusk rule
  let top = mix(s.duskTop, s.dayTop, k), hor = mix(s.duskHor, s.dayHor, k);
  const g = weather === 'storm' ? 0.55 : weather === 'rain' ? 0.4 : weather === 'cloud' ? 0.18 : 0;
  if (g) { top = mix(top, '#8C949E', g); hor = mix(hor, '#C9CED4', g); }
  return [top, hor];
}

let glOk: boolean | undefined;
/** WebGL available? `?svg` in the URL forces the SVG fallback (for testing). */
export function hasWebGL(): boolean {
  if (glOk !== undefined) return glOk;
  try {
    if (typeof location !== 'undefined' && /[?&]svg\b/.test(location.search)) return (glOk = false);
    const c = document.createElement('canvas');
    glOk = !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { glOk = false; }
  return glOk;
}
export const markNoWebGL = () => { glOk = false; };
