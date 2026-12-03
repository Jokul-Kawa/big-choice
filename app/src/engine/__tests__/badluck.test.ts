// Manual 6.16 T9 (stress test) and the 6.8 verdict.
import { describe, expect, it } from 'vitest';
import type { Decision, Scenario } from '../types.ts';
import { simulateWorld, type RunResult } from '../sim.ts';
import { badLuckReport, type BadLuckOverlay } from '../badluck.ts';
import { BAD_LUCK_JOB } from '../../content/badluck.ts';
import { CONTENT, deterministicWorld, linYue } from './fixtures.ts';

/** T7's world (persona P1, World B) with its real risk list, so the overlay has risks to fire. */
function t7World(probationMonths = 6): Scenario {
  const scn = linYue();
  const src = scn.options[1];
  const b = deterministicWorld(src);
  b.employment = { ...b.employment!, probationMonths, monthsPerYear: { value: 12, source: 'user' }, commuteCostMonthly: { value: 600, source: 'user' } };
  b.expenses = [
    { id: 'rent', name: 'rent', amount: { value: 3800, source: 'user' }, frequency: 'monthly', start: 1, category: 'rent' },
    { id: 'living', name: 'living', amount: { value: 8500, source: 'user' }, frequency: 'monthly', start: 1, category: 'living' },
  ];
  b.risks = src.risks;
  return { ...scn, baseline: { ...scn.baseline, savings: { value: 180000, source: 'user' } }, options: [b] };
}

const PICKS: Record<string, string> = { J2: 'hunt', KS4: 'treat_full', KS1: 'pay_half' };

function playBad(scn: Scenario, overlay: BadLuckOverlay = BAD_LUCK_JOB): { r: RunResult; decisions: Decision[] } {
  const decisions: Decision[] = [];
  for (let i = 0; i < 20; i++) {
    const r = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, decisions, badLuck: overlay });
    if (r.complete) return { r, decisions };
    const p = r.pending!;
    const optionId = PICKS[p.keyMomentId] ?? p.autoPicks[scn.style];
    decisions.push({ id: `d${i}`, worldId: p.worldId, keyMomentId: p.keyMomentId, occurrence: p.occurrence, t: p.t, pick: { kind: 'option', optionId } });
  }
  throw new Error('too many pauses');
}

describe('T9 stress test', () => {
  it('layoff at t = 6, no salary for t = 6..11, search +15 h/week, Unemployed item, re-employed at ×0.90', () => {
    const { r } = playBad(t7World());
    const m = (t: number) => r.months[t - 1];
    expect(m(6).events.some((e) => e.id === 'layoff')).toBe(true);
    expect(m(5).gross).toBe(30000);
    for (let t = 6; t <= 11; t++) {
      expect(m(t).employed).toBe(false);
      expect(m(t).gross).toBe(0);
      expect(m(t).ledger.some((l) => l.cat === 'salary')).toBe(false);
      expect(m(t).searching).toBe(t >= 7); // search hours start the month after the layoff card (step 2 runs before step 5)
      expect(m(t).moodParts.some((p) => p.id === 'Unemployed')).toBe(true);
    }
    // free hours: 168 − sleep 56 − chores 14 − search 15 (no work, no commute while unemployed)
    expect(m(7).freeHours).toBeCloseTo(83, 9);
    expect(m(12).employed).toBe(true);
    expect(m(12).gross).toBeCloseTo(27000, 6);
    expect(m(12).moodParts.some((p) => p.id === 'Unemployed')).toBe(false);
  });

  it('no severance inside the probation window, N+1 after it', () => {
    const inProbation = playBad(t7World(6)).r;
    expect(inProbation.months[5].ledger.some((l) => l.cat === 'severance')).toBe(false);
    const after = playBad(t7World(3)).r;
    // tenure at t = 6 is 5 months → N = 0.5 → (0.5 + 1) × ¥30,000
    expect(after.months[5].ledger.find((l) => l.cat === 'severance')!.amount).toBeCloseTo(45000, 6);
  });

  it('the health scare and family need arrive as key moments the player answers', () => {
    const { r } = playBad(t7World());
    const ids = r.applied.filter((a) => a.fromPlayer).map((a) => `${a.keyMomentId}@${a.t}`);
    expect(ids).toEqual(expect.arrayContaining(['J2@6', 'KS4@9', 'KS1@18']));
    expect(r.months[8].ledger.find((l) => l.id === 'risk:health')!.amount).toBeCloseTo(-30000, 6);
    expect(r.months[17].ledger.find((l) => l.id === 'km:KS1:pay_half')!.amount).toBeCloseTo(-25000, 6);
    // only the scheduled setbacks happen: no random luck in either direction
    expect(r.summary!.riskCounts).toEqual({ layoff: 1, health: 1, family_need: 1 });
  });

  it('is deterministic and leaves normal mode untouched', () => {
    const scn = t7World();
    const a = playBad(scn).r, b = playBad(scn).r;
    expect(Array.from(a.series.lnw)).toEqual(Array.from(b.series.lnw));
    const full = linYue();
    const n1 = simulateWorld(full, CONTENT, 1, { run: 5, mode: 'ensemble' });
    const n2 = simulateWorld(full, CONTENT, 1, { run: 5, mode: 'ensemble', badLuck: undefined });
    expect(n1.summary).toEqual(n2.summary);
  });

  it('verdict per 6.8', () => {
    const { r } = playBad(t7World());
    const rep = badLuckReport(r);
    expect(rep.debtMonths).toBe(0);
    expect(rep.verdict).toBe('survives');
    expect(rep.minRunway).toBeLessThan(15);

    // Same world with little savings goes into debt.
    const poor = t7World();
    poor.baseline = { ...poor.baseline, savings: { value: 5000, source: 'user' } };
    const rp = badLuckReport(playBad(poor).r);
    expect(rp.debtMonths).toBeGreaterThan(0);
    expect(['bruised', 'breaks']).toContain(rp.verdict);
  });

  it('verdict thresholds on synthetic months', () => {
    const base = playBad(t7World()).r;
    const withDebt = (months: number, depth: number): RunResult => ({
      ...base,
      months: base.months.map((m, i) => (i < months ? { ...m, cash: -depth, outflow: 10000 } : m)),
    });
    expect(badLuckReport(withDebt(2, 5000)).verdict).toBe('bruised');
    expect(badLuckReport(withDebt(3, 5000)).verdict).toBe('bruised');
    expect(badLuckReport(withDebt(4, 5000)).verdict).toBe('breaks');
    expect(badLuckReport(withDebt(1, 70000)).verdict).toBe('breaks'); // > 6 × outflow
  });
});
