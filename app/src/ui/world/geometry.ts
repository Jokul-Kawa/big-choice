// Shared picture geometry: isometric projection and where things stand, for SVG and HTML overlays.
import { clamp } from '../../engine/math.ts';
import type { World } from '../../engine/types.ts';
import type { MonthRecord } from '../../engine/sim.ts';

export type Pt = [number, number];
export const P = (u: number, v: number, h = 0): Pt => [+(200 + (u - v) * 170).toFixed(1), +(85 + (u + v) * 85 - h).toFixed(1)];

/** Where the office sits: farther from home for a longer commute. */
export function officeSpot(world: World) {
  const commuteMin = world.employment?.commuteMinutesOneWay.value ?? 30;
  const d = clamp(commuteMin / 100, 0.2, 1);
  return { commuteMin, ou: 0.3 + 0.5 * d, ov: 0.62 - 0.42 * d };
}
export function personAt(world: World, rec: MonthRecord | null): Pt {
  const { ou, ov } = officeSpot(world);
  return (rec ? rec.employed && !rec.searching : true) ? P(ou - 0.03, ov + 0.13) : P(0.31, 0.71);
}
export const VIEW_W = 400, VIEW_H = 272;
/** The character's head and the coin pile as fractions of the picture, for HTML overlays (speech bubble, money pops). */
export function overlaySpots(world: World, rec: MonthRecord | null) {
  const [x, y] = personAt(world, rec);
  const [cx, cy] = P(0.4, 0.84, 40);
  return { head: { x: x / VIEW_W, y: (y - 34) / VIEW_H }, coins: { x: cx / VIEW_W, y: cy / VIEW_H } };
}

