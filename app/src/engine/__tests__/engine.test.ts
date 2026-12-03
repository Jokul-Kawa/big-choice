// Manual 6.16 T8 (invariants) and T11–T16 (key moments, player path, limits, rarity, pause cap).
import { describe, expect, it } from 'vitest';
import type { Content, EffectBlock, KeyMomentDef, Scenario } from '../types.ts';
import { simulateWorld } from '../sim.ts';
import { analyzePath, runEnsemble, scoreOf, compareWorlds } from '../ensemble.ts';
import { clampCustom, type StateView } from '../blocks.ts';
import { rarityOf } from '../endings.ts';
import { CONTENT, deterministicWorld, linYue, playPath } from './fixtures.ts';

function checkInvariants(scn: Scenario, wi: number, run: number) {
  const r = simulateWorld(scn, CONTENT, wi, { run, mode: 'path', record: true, autoMissing: true });
  expect(r.complete).toBe(true);
  let prev = r.series.cash[0];
  for (const m of r.months) {
    const sum = m.ledger.reduce((s, l) => s + l.amount, 0);
    expect(Math.abs(sum - (m.cash - prev))).toBeLessThan(1e-6);
    expect(m.netWorth).toBeCloseTo(m.cash + m.housingFund, 6);
    expect(m.freeHours).toBeGreaterThanOrEqual(0);
    expect(m.mood).toBeGreaterThanOrEqual(-10);
    expect(m.mood).toBeLessThanOrEqual(10);
    for (const v of Object.values(m.stats)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
    prev = m.cash;
  }
  return r;
}

describe('T8 invariants', () => {
  it('ledger sums to Δcash, identities and ranges hold (40 runs × 2 worlds)', () => {
    const scn = linYue();
    for (let run = 0; run < 40; run++) for (let wi = 0; wi < 2; wi++) checkInvariants(scn, wi, run);
  });
  it('same seed + scenario gives identical output', () => {
    const scn = linYue();
    const a = simulateWorld(scn, CONTENT, 1, { run: 3, mode: 'ensemble' });
    const b = simulateWorld(scn, CONTENT, 1, { run: 3, mode: 'ensemble' });
    expect(Array.from(a.series.lnw)).toEqual(Array.from(b.series.lnw));
    expect(a.summary).toEqual(b.summary);
  });
  it('with no randomness every run is identical', () => {
    const base = linYue();
    const scn = { ...base, baseline: { ...base.baseline, savings: { value: 150000, source: 'user' as const } }, options: base.options.map(deterministicWorld) };
    const r0 = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'ensemble' });
    for (let i = 1; i < 10; i++) expect(Array.from(simulateWorld(scn, CONTENT, 0, { run: i, mode: 'ensemble' }).series.lnw)).toEqual(Array.from(r0.series.lnw));
  });
  it('identical worlds give zero regret and zero score difference (CRN)', () => {
    const base = linYue();
    const scn = { ...base, runs: 100, options: [base.options[0], { ...base.options[0], id: 'a2' }] };
    const ens = runEnsemble(scn, CONTENT);
    const cmp = compareWorlds(ens, scn.weights);
    expect(cmp.scores[0].regret).toBe(0);
    expect(cmp.scores[0].median).toBeCloseTo(cmp.scores[1].median, 9);
  });
});

describe('T11 auto parity', () => {
  it('choosing the automatic option at every key moment reproduces the ensemble run', () => {
    const scn = linYue();
    for (const run of [0, 7, 21, 42]) {
      for (let wi = 0; wi < 2; wi++) {
        const { result } = playPath(scn, wi, run);
        const ens = simulateWorld(scn, CONTENT, wi, { run, mode: 'ensemble' });
        expect(Array.from(result.series.lnw)).toEqual(Array.from(ens.series.lnw));
        expect(result.summary!.endingId === ens.summary!.endingId || ['unconventional', 'thrice_declined', 'restless', 'autopilot'].includes(result.summary!.endingId)).toBe(true);
      }
    }
  });
});

describe('T12 branch isolation', () => {
  it('a different choice leaves earlier months and unrelated luck unchanged', () => {
    const scn = linYue();
    // find a run where World B hits the layoff key moment
    let found = false;
    for (let run = 0; run < 300 && !found; run++) {
      const first = simulateWorld(scn, CONTENT, 1, { run, mode: 'path', record: true });
      if (first.complete || first.pending!.keyMomentId !== 'J2') continue;
      found = true;
      const p = first.pending!;
      const mk = (optionId: string) => playPath(scn, 1, run, (q) => q.keyMomentId === 'J2' && q.occurrence === p.occurrence ? { kind: 'option', optionId } : { kind: 'option', optionId: q.autoPicks.balanced }).result;
      const a = mk('rest');
      const b = mk('lower');
      for (let i = 0; i < p.t - 1; i++) expect(a.months[i]).toEqual(b.months[i]);
      const unrelated = (r: typeof a) => r.months.flatMap((m) => m.events.filter((e) => e.id === 'minor_illness' || e.id === 'family_need').map((e) => `${m.t}:${e.id}:${e.amount}`));
      expect(unrelated(a)).toEqual(unrelated(b));
      expect(a.summary!.endLnw).not.toBe(b.summary!.endLnw);
    }
    expect(found).toBe(true);
  });
});

describe('T13 luck + choices identity', () => {
  it('luck + choices = player score − ensemble median', () => {
    const scn = linYue({ runs: 200 });
    const ens = runEnsemble(scn, CONTENT);
    const { result } = playPath(scn, 1, ens.worlds[1].typicalRun, (p) => ({ kind: 'option', optionId: p.autoPicks.bold }));
    for (const w of [scn.weights, { money: 0.6, time: 0.1, risk: 0.2, emotion: 0.1 }]) {
      const a = analyzePath(scn, CONTENT, ens, 1, result, w);
      expect(a.luck + a.choices).toBeCloseTo(a.scorePlayer - a.medianScore, 9);
      expect(a.scoreAuto).toBeCloseTo(scoreOf(ens.worlds[1].summaries[result.run], w), 9);
    }
  });
});

describe('T14 block limits', () => {
  const view: StateView = { runway: 8, freeHours: 30, moodStat: 50, cash: 100000, takeHome: 20000, workAndCommuteHours: 55, employed: true };
  it('salary ×10 is clamped to ×1.15 with a note', () => {
    const r = clampCustom([{ kind: 'salary', multiplier: { value: 10, source: 'ai_assumed' } }], view, new Set());
    expect((r.blocks[0] as Extract<EffectBlock, { kind: 'salary' }>).multiplier.value).toBe(1.15);
    expect(r.notes.length).toBe(1);
  });
  it('pack-only blocks and non-influenceable risks are rejected', () => {
    const r = clampCustom([{ kind: 'severance' }, { kind: 'riskScale', riskId: 'family_need', factor: 0.1 }], view, new Set(['layoff']));
    expect(r.blocks.length).toBe(0);
    expect(r.rejected.length).toBe(2);
  });
  it('random custom options within limits never break invariants', () => {
    const scn = linYue();
    let seed = 12345;
    const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
    const pickBlock = (): EffectBlock => {
      const k = Math.floor(rnd() * 6);
      const v = (lo: number, hi: number) => ({ value: lo + rnd() * (hi - lo), source: 'ai_assumed' as const });
      if (k === 0) return { kind: 'salary', multiplier: v(0, 3), months: 1 + Math.floor(rnd() * 30) };
      if (k === 1) return { kind: 'cash', amount: v(-1e6, 1e6) };
      if (k === 2) return { kind: 'expense', monthlyDelta: v(-1e5, 1e5), category: 'event', months: 6 };
      if (k === 3) return { kind: 'hours', timeKind: 'other', deltaPerWeek: v(-80, 80), months: 12 };
      if (k === 4) return { kind: 'moodShock', value: -10 + rnd() * 20 };
      return { kind: 'job', action: 'search', months: v(0, 30), salaryMultiplier: v(0, 3) };
    };
    for (let trial = 0; trial < 60; trial++) {
      const run = trial % 20;
      const { result } = playPath(scn, trial % 2, run, (p) => {
        const raw = Array.from({ length: 1 + Math.floor(rnd() * 3) }, pickBlock);
        const c = clampCustom(raw, p.view, new Set(['layoff', 'promotion', 'headhunter', 'health']));
        return { kind: 'custom', text: 'test', effects: c.blocks, summary: [] };
      });
      let prev = result.series.cash[0];
      for (const m of result.months) {
        expect(Math.abs(m.ledger.reduce((s, l) => s + l.amount, 0) - (m.cash - prev))).toBeLessThan(1e-6);
        expect(m.freeHours).toBeGreaterThanOrEqual(0);
        prev = m.cash;
      }
    }
  });
});

describe('T15 rarity sanity', () => {
  it('no randomness → one ending with share 100% (Common)', () => {
    const base = linYue();
    const scn = { ...base, runs: 50, baseline: { ...base.baseline, savings: { value: 150000, source: 'user' as const } }, options: base.options.map(deterministicWorld) };
    const ens = runEnsemble(scn, CONTENT);
    for (const w of ens.worlds) {
      const ids = Object.keys(w.endingShares);
      expect(ids.length).toBe(1);
      expect(w.endingShares[ids[0]]).toBeCloseTo(1, 9);
      expect(rarityOf(ids[0], 1)).toBe('common');
    }
  });
});

describe('T16 pause cap', () => {
  const mkKm = (id: string, month: number, priority: number): KeyMomentDef => ({
    id, pack: 'shared', title: id, story: '', icon: '', trigger: { kind: 'checkin', month }, allowCustom: false, priority,
    options: [{ id: 'x', label: 'x', riskLevel: 'low', effects: [] }, { id: 'y', label: 'y', riskLevel: 'high', effects: [{ kind: 'moodShock', value: 1 }] }],
    auto: { cautious: [{ pick: 'x' }], balanced: [{ pick: 'x' }], bold: [{ pick: 'y' }] },
  });
  const setup = (session: 'normal' | 'quick', priorities: number[]) => {
    const base = linYue();
    const kms = priorities.map((p, i) => mkKm(`T${i}`, 1 + i * 4, p));
    const content: Content = { ...CONTENT, keyMoments: { ...CONTENT.keyMoments, ...Object.fromEntries(kms.map((k) => [k.id, k])) } };
    const w = { ...deterministicWorld(base.options[0]), keyMoments: kms.map((k) => k.id) };
    const scn = { ...base, session, options: [w] };
    return playPath(scn, 0, 0, () => ({ kind: 'option', optionId: 'y' }), content);
  };
  it('9 key moments → at most 6 pauses, the rest auto and capped', () => {
    const { result, decisions } = setup('normal', Array(9).fill(9));
    expect(decisions.length).toBe(6);
    expect(result.applied.filter((a) => a.capped).length).toBe(3);
  });
  it('quick sessions pause at most 3 times and keep the last pause for important moments', () => {
    const { decisions } = setup('quick', [9, 3, 3, 9, 3, 9]);
    expect(decisions.map((d) => d.keyMomentId)).toEqual(['T0', 'T1', 'T3']);
  });
});
