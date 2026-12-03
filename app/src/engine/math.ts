import type { Num } from './types.ts';
import { uniformKey } from './rng.ts';

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Inverse CDF of triangular(min, mode, max) at u in [0, 1). */
export function triangular(u: number, min: number, mode: number, max: number): number {
  if (max <= min) return mode;
  const m = clamp(mode, min, max);
  const uu = clamp(u, 0, 1);
  const f = (m - min) / (max - min);
  if (uu < f) return min + Math.sqrt(uu * (max - min) * (m - min));
  return max - Math.sqrt((1 - uu) * (max - min) * (max - m));
}

/** Sample a Num for one run: ranged values are triangular(min, value, max), others fixed. */
export function sampleNum(n: Num, seed: number, key: string, index = 0): number {
  if (n.min === undefined && n.max === undefined) return n.value;
  const lo = n.min ?? n.value;
  const hi = n.max ?? n.value;
  return triangular(uniformKey(seed, key, index), lo, n.value, hi);
}

/** Expected value of a Num (mean of the triangular distribution). */
export function meanNum(n: Num): number {
  if (n.min === undefined && n.max === undefined) return n.value;
  return ((n.min ?? n.value) + n.value + (n.max ?? n.value)) / 3;
}

/** Annual (or windowed) probability → monthly hazard (manual 6.7). */
export function monthlyHazard(pYear: number, windowMonths = 12): number {
  if (pYear <= 0) return 0;
  if (pYear >= 1) return 1;
  const w = Math.max(1, windowMonths);
  return 1 - Math.pow(1 - pYear, 1 / w);
}

/** Percentile (0..100) of a sorted numeric array, linear interpolation. */
export function percentileSorted(sorted: ArrayLike<number>, p: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  if (n === 1) return sorted[0];
  const cp = clamp(p, 0, 100);
  const x = (cp / 100) * (n - 1);
  const i = Math.floor(x);
  const f = x - i;
  return i + 1 < n ? sorted[i] * (1 - f) + sorted[i + 1] * f : sorted[i];
}

export function median(values: ArrayLike<number>): number {
  const s = Float64Array.from(values).sort();
  return percentileSorted(s, 50);
}

export const round2 = (v: number): number => Math.round(v * 100) / 100;
