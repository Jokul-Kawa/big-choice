// Bad-luck mode (manual 6.8): a fixed, labelled set of setbacks replayed on the player path instead of
// random luck. It is a stress test, never part of the ensemble or any score.
// The overlay data itself lives in content/ (plain data); this file holds the types and the verdict.
import type { EffectBlock, PackId } from './types.ts';
import type { RunResult } from './sim.ts';

/** One scheduled setback. It fires the world's risk with the same `catalogId` at month `t`. */
export interface Setback {
  t: number;
  catalogId: string;
  /** Event amount (e.g. the health-scare bill); replaces the risk's random amount. */
  amount?: number;
  /** Job loss: re-employment happens exactly this many months later, whatever the player chooses. */
  jobLossMonths?: number;
  /** Job loss: salary of the next job relative to the lost one. */
  reemployMultiplier?: number;
  /** Used only when the world has no risk with this catalogId: applied as plain blocks at month t. */
  effects?: EffectBlock[];
  /** Player-facing line, e.g. "第6个月 被裁员，半年后才找到工作". */
  label: string;
}

export interface BadLuckOverlay {
  id: string; // stable, stored with saves and badges
  pack: PackId;
  version: string;
  setbacks: Setback[];
}

export type BadLuckVerdict = 'survives' | 'bruised' | 'breaks';

export interface BadLuckReport {
  minRunway: number;
  debtMonths: number;
  maxDebt: number;
  minMood: number;
  burnoutMonths: number;
  verdict: BadLuckVerdict;
}

/**
 * Verdict per 6.8: Survives (never in debt) / Bruised (debt in ≤3 months) /
 * Breaks (debt in >3 months, or a debt larger than 6× that month's outflow).
 */
export function badLuckReport(r: RunResult): BadLuckReport {
  if (!r.complete || !r.months.length) throw new Error('Bad-luck report needs a complete recorded run');
  let minRunway = Infinity, debtMonths = 0, maxDebt = 0, minMood = Infinity, burnoutMonths = 0, deepDebt = false;
  for (const m of r.months) {
    minRunway = Math.min(minRunway, m.runway);
    minMood = Math.min(minMood, m.mood);
    if (m.flags.includes('burnout')) burnoutMonths++;
    if (m.cash < 0) {
      debtMonths++;
      maxDebt = Math.max(maxDebt, -m.cash);
      // Guard against near-zero outflow months (e.g. living with parents) tripping deepDebt on tiny debts.
      if (-m.cash > 6 * Math.max(m.outflow, 1000)) deepDebt = true;
    }
  }
  const verdict: BadLuckVerdict = debtMonths === 0 ? 'survives' : debtMonths > 3 || deepDebt ? 'breaks' : 'bruised';
  return { minRunway, debtMonths, maxDebt, minMood, burnoutMonths, verdict };
}
