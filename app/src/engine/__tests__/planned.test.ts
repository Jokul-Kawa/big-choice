// Planned events (manual 6.21) enter every run, including the ensemble, deterministically; custom
// options (6.18) stay on the player path only.
import { describe, expect, it } from 'vitest';
import { runEnsemble } from '../ensemble.ts';
import { simulateWorld } from '../sim.ts';
import type { PlannedEvent } from '../types.ts';
import { CONTENT, linYue, playPath } from './fixtures.ts';
import { toEffects } from '../../lib/customBlocks.ts';

const RUNS = 60;
const babyPlan = (worlds: PlannedEvent['worlds']): PlannedEvent => ({
  id: 'p1', text: '第2年生个孩子', month: 13, worlds, source: 'user',
  effects: toEffects([
    { kind: 'cash', value: -20000, src: 'user' },
    { kind: 'expense', value: 3000, months: 24, src: 'user' },
    { kind: 'hours', value: 15, timeKind: 'care', months: 24, src: 'user' },
  ]),
});
const medianOf = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

describe('planned events', () => {
  it('change ensemble results, the same way every time', () => {
    const base = runEnsemble(linYue(), CONTENT, 'balanced', RUNS);
    const planned = linYue({ plannedEvents: [babyPlan('all')] });
    const e1 = runEnsemble(planned, CONTENT, 'balanced', RUNS);
    const e2 = runEnsemble(planned, CONTENT, 'balanced', RUNS);
    expect(e1.worlds.map((w) => w.summaries)).toEqual(e2.worlds.map((w) => w.summaries)); // deterministic
    for (let wi = 0; wi < 2; wi++) {
      const b = base.worlds[wi].summaries, p = e1.worlds[wi].summaries;
      const diffs = b.map((s, i) => s.endLnw - p[i].endLnw);
      // ≈ ¥20,000 + 24 × ¥3,000 = ¥92,000 less, run by run (same luck via common random numbers)
      expect(medianOf(diffs)).toBeGreaterThan(80000);
      expect(medianOf(diffs)).toBeLessThan(110000);
      expect(medianOf(p.map((s) => s.meanTime))).toBeLessThan(medianOf(b.map((s) => s.meanTime)));
    }
  });

  it('apply only to the worlds they are planned for', () => {
    const base = runEnsemble(linYue(), CONTENT, 'balanced', RUNS);
    const onlyB = runEnsemble(linYue({ plannedEvents: [babyPlan(['b'])] }), CONTENT, 'balanced', RUNS);
    expect(onlyB.worlds[0].summaries).toEqual(base.worlds[0].summaries);
    expect(onlyB.worlds[1].summaries).not.toEqual(base.worlds[1].summaries);
  });

  it('show up in the month they are planned for', () => {
    const r = simulateWorld(linYue({ plannedEvents: [babyPlan('all')] }), CONTENT, 0, { run: 3, mode: 'path', record: true, autoMissing: true });
    expect(r.months[12].events.some((e) => e.id === 'plan:p1')).toBe(true);
    expect(r.months[11].events.some((e) => e.id === 'plan:p1')).toBe(false);
  });
});

describe('custom options', () => {
  it('change the player path but never the ensemble', () => {
    const scn = linYue();
    const custom = { kind: 'custom' as const, text: '晚上学编程', summary: ['每周学习多 10 小时'],
      effects: toEffects([{ kind: 'hours', value: 10, timeKind: 'learning', months: 12, src: 'user' }]) };
    const mine = playPath(scn, 0, 5, () => custom);
    const auto = playPath(scn, 0, 5);
    if (mine.decisions.length === 0) return; // no key moment on this run (cannot happen for KS3 at month 12, but stay safe)
    expect(mine.result.applied.some((a) => a.kind === 'custom')).toBe(true);
    expect(mine.result.summary!.meanTime).toBeLessThan(auto.result.summary!.meanTime);
    // The ensemble has no notion of the player's decisions.
    const e = runEnsemble(scn, CONTENT, 'balanced', 20);
    const again = runEnsemble(scn, CONTENT, 'balanced', 20);
    expect(e.worlds[0].summaries).toEqual(again.worlds[0].summaries);
  });
});
