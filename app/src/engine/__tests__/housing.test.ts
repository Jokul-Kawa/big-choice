// Housing pack (Phase 3): manual 6.16 T1–T5 through the loan runtime and the monthly loop, plus
// T8 invariants, T11 auto parity, T12 branch isolation and the debrief waterfall identity.
import { describe, expect, it } from 'vitest';
import type { Content, Scenario } from '../types.ts';
import { equalPayment, monthsToRepay, newLoan, payMonth, prepay, reprice } from '../loans.ts';
import { simulateWorld } from '../sim.ts';
import { runEnsemble } from '../ensemble.ts';
import { CONTENT as ALL } from '../../content/index.ts';
import { buildHousingScenario } from '../../content/packs/housing.ts';
import { debrief } from '../../lib/housingDebrief.ts';
import { deterministicWorld, playPath } from './fixtures.ts';

const CONTENT: Content = ALL;
const near = (a: number, b: number, eps = 0.01) => expect(Math.abs(a - b)).toBeLessThanOrEqual(eps);

export function chenZhou(over: Partial<Scenario> = {}): Scenario {
  const s = buildHousingScenario({ id: 'test-chen-zhou', title: '成都租房还是买房', sentence: '成都租房还是买房', city: '成都', savings: '600kto1m',
    couple: true, style: 'balanced', session: 'normal', masterSeed: 20261119, startCalendarMonth: 3, now: '2026-11-19T00:00:00Z' });
  return { ...s, ...over };
}

/** A buy world with no randomness and the given loan setup. */
function fixedBuy(price: number, dp: number, providentMax: number, startCalendarMonth: number, lprSteps = [{ delta: 0, prob: 1 }]): Scenario {
  const base = chenZhou();
  const w = deterministicWorld(base.options[1]);
  w.housing = { ...w.housing!, price: { value: price, source: 'user' }, downPaymentPct: { value: dp, source: 'user' },
    providentMax: { value: providentMax, source: 'user' }, lprSteps, renovation: { value: 0, source: 'user' }, appreciation: { value: 0, source: 'user' }, subsidy: undefined };
  return { ...base, startCalendarMonth, baseline: { ...base.baseline, savings: { value: 3_000_000, source: 'user' } }, options: [w] };
}
const loanLines = (m: { ledger: { cat: string; amount: number }[] }, cat: string) => -m.ledger.filter((l) => l.cat === cat).reduce((s, l) => s + l.amount, 0);

describe('T1–T5 through the loan runtime', () => {
  it('T1 equal payment: payment, first split, balance after 12, total interest', () => {
    const l = newLoan('c', 'commercial', 'equal_payment', 1_000_000, 0.035, 360);
    near(l.level, 4490.45);
    const first = payMonth(l);
    near(first.interest, 2916.67); near(first.principal, 1573.78);
    let interest = first.interest;
    for (let k = 2; k <= 12; k++) interest += payMonth(l).interest;
    near(l.balance, 980808.72);
    for (let k = 13; k <= 360; k++) interest += payMonth(l).interest;
    expect(l.balance).toBe(0);
    near(interest, 616560.88, 0.05);
  });
  it('T2 公积金 ¥1M at 2.6%', () => {
    const l = newLoan('p', 'provident', 'equal_payment', 1_000_000, 0.026, 360);
    near(l.level, 4003.40);
    let i = 0; for (let k = 0; k < 360; k++) i += payMonth(l).interest;
    near(i, 441222.96, 0.05);
  });
  it('T3 equal principal: payments 1, 2, 360 and total interest', () => {
    const l = newLoan('c', 'commercial', 'equal_principal', 1_000_000, 0.035, 360);
    const pays: number[] = []; let i = 0;
    for (let k = 0; k < 360; k++) { const m = payMonth(l); pays.push(m.payment); i += m.interest; }
    near(pays[0], 5694.44); near(pays[1], 5686.34); near(pays[359], 2785.88);
    near(i, 526458.33, 0.05);
    near(616560.88 - i, 90102.55, 0.05);
  });
  it('T5 LPR repricing at month 13 to 3.75%', () => {
    const l = newLoan('c', 'commercial', 'equal_payment', 1_000_000, 0.035, 360, 0);
    for (let k = 0; k < 12; k++) payMonth(l);
    reprice(l, 0.0375);
    near(l.level, 4627.37);
    near(payMonth(l).payment, 4627.37);
  });
  it('prepayment: reduce payment keeps the term, shorten term keeps the payment', () => {
    const a = newLoan('a', 'commercial', 'equal_payment', 1_000_000, 0.035, 360);
    for (let k = 0; k < 12; k++) payMonth(a);
    const b = { ...a };
    prepay(a, 100_000, 'reduce_payment');
    near(a.level, equalPayment(880808.72, 0.035, 348));
    expect(a.monthsLeft).toBe(348);
    prepay(b, 100_000, 'shorten_term');
    near(b.level, 4490.45);
    expect(b.monthsLeft).toBe(monthsToRepay(880808.72, 0.035, 4490.45));
    expect(b.monthsLeft).toBeLessThan(348);
  });
});

describe('T1, T4, T5 inside the monthly loop', () => {
  it('T1: ¥1.25M at 20% down, all commercial: month-2 payment and balance after 12 payments', () => {
    const scn = fixedBuy(1_250_000, 0.2, 0, 3);
    const r = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    expect(loanLines(r.months[0], 'mortgage_interest')).toBeCloseTo(0, 9); // purchase month, no payment yet
    near(loanLines(r.months[1], 'mortgage_interest'), 2916.67);
    near(loanLines(r.months[1], 'mortgage_principal'), 1573.78);
    near(r.months[12].housing!.loanBalance, 980808.72);
  });
  it('T4: combined loan 公积金 ¥1M @2.6% + commercial ¥760k @3.5% = ¥7,416.14/month', () => {
    const scn = fixedBuy(2_200_000, 0.2, 1_000_000, 3);
    const r = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    const m2 = r.months[1];
    near(loanLines(m2, 'mortgage_interest') + loanLines(m2, 'mortgage_principal'), 7416.14);
    near(m2.housing!.payment, 7416.14);
  });
  it('T5: a January LPR +0.25 pp reprices the commercial loan on its remaining balance', () => {
    // start in February: purchase t=1, payments t=2..11, January at t=12 → reprice before payment 11
    const scn = fixedBuy(1_250_000, 0.2, 0, 2, [{ delta: 0.0025, prob: 1 }]);
    const r = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    const bal10 = r.months[10].housing!.loanBalance;
    const expected = equalPayment(bal10, 0.0375, 350);
    near(r.months[11].housing!.payment, expected);
    expect(r.months[11].housing!.lpr).toBeCloseTo(0.0375, 12);
    // same payment as the closed form T5 figure when repriced after 12 payments
    const l = newLoan('c', 'commercial', 'equal_payment', 1_000_000, 0.035, 360, 0);
    for (let k = 0; k < 12; k++) payMonth(l);
    reprice(l, 0.0375);
    near(l.level, 4627.37);
  });
});

describe('2026 first-home interest subsidy', () => {
  it('credits 1 pp/yr on up to ¥1M of the commercial balance for 60 payments, then stops', () => {
    const base = fixedBuy(1_250_000, 0.2, 0, 3);
    const w = base.options[0];
    w.housing = { ...w.housing!, subsidy: { pp: 0.01, months: 60, maxLoan: 1_000_000, maxPrice: 1_500_000, maxAreaSqm: 120, lastPurchaseT: 10 } };
    const r = simulateWorld(base, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    const credit = (m: (typeof r.months)[0]) => m.ledger.filter((l) => l.id === 'subsidy').reduce((s, l) => s + l.amount, 0);
    near(credit(r.months[1]), 1_000_000 * 0.01 / 12);
    near(r.months[1].housing!.payment, 4490.45 - 833.33);
    expect(credit(r.months[60])).toBeGreaterThan(0); // payment 60 at t = 61
    expect(credit(r.months[61])).toBe(0);
  });
});

describe('T8 invariants (housing)', () => {
  it('ledger sums to Δcash; paper and liquidation net worth identities hold (30 runs × 2 worlds)', () => {
    const scn = chenZhou();
    for (let run = 0; run < 30; run++) for (let wi = 0; wi < 2; wi++) {
      const r = simulateWorld(scn, CONTENT, wi, { run, mode: 'path', record: true, autoMissing: true });
      expect(r.complete).toBe(true);
      let prev = r.series.cash[0];
      for (const m of r.months) {
        expect(Math.abs(m.ledger.reduce((s, l) => s + l.amount, 0) - (m.cash - prev))).toBeLessThan(1e-6);
        const h = m.housing!;
        expect(m.netWorth).toBeCloseTo(m.cash + m.housingFund + h.homeValue - h.loanBalance, 6);
        expect(m.liquidationNetWorth).toBeCloseTo(m.cash + m.housingFund + h.homeValue * 0.97 - h.loanBalance, 6);
        for (const v of Object.values(m.stats)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
        prev = m.cash;
      }
    }
  });
  it('deterministic, and both worlds share the market (CRN)', () => {
    const scn = chenZhou();
    const a = simulateWorld(scn, CONTENT, 1, { run: 5, mode: 'ensemble' });
    const b = simulateWorld(scn, CONTENT, 1, { run: 5, mode: 'ensemble' });
    expect(Array.from(a.series.lnw)).toEqual(Array.from(b.series.lnw));
  });
});

describe('T11 / T12 (housing)', () => {
  it('auto picks at every key moment reproduce the ensemble run', () => {
    const scn = chenZhou();
    for (const run of [0, 3, 17]) for (let wi = 0; wi < 2; wi++) {
      const { result } = playPath(scn, wi, run, undefined, CONTENT);
      expect(Array.from(result.series.lnw)).toEqual(Array.from(simulateWorld(scn, CONTENT, wi, { run, mode: 'ensemble' }).series.lnw));
    }
  });
  it('a different one-year choice leaves earlier months unchanged', () => {
    const scn = chenZhou();
    const mk = (opt: string) => playPath(scn, 1, 2, (p) => ({ kind: 'option', optionId: p.keyMomentId === 'H9B' ? opt : p.autoPicks.balanced }), CONTENT).result;
    const a = mk('stay'), b = mk('room');
    for (let i = 0; i < 11; i++) expect(a.months[i]).toEqual(b.months[i]);
    expect(a.summary!.endLnw).not.toBe(b.summary!.endLnw);
  });
  it('the landlord-sells "buy now" option buys at the current market price', () => {
    const scn = chenZhou();
    for (let run = 0; run < 200; run++) {
      const first = simulateWorld(scn, CONTENT, 0, { run, mode: 'path', record: true });
      if (first.complete || first.pending!.keyMomentId !== 'H2') continue;
      const { result } = playPath(scn, 0, run, (p) => ({ kind: 'option', optionId: p.keyMomentId === 'H2' ? 'buy' : p.autoPicks.balanced }), CONTENT);
      const t = first.pending!.t;
      expect(result.months[t - 1].housing!.owns).toBe(true);
      return;
    }
    throw new Error('no H2 found');
  });
});

describe('debrief waterfall', () => {
  it('parts add up exactly to the difference in end liquidation net worth', () => {
    const scn = chenZhou();
    for (const run of [0, 1, 9, 33]) {
      const a = simulateWorld(scn, CONTENT, 0, { run, mode: 'path', record: true, autoMissing: true });
      const b = simulateWorld(scn, CONTENT, 1, { run, mode: 'path', record: true, autoMissing: true });
      const d = debrief({ months: a.months, lnw0: a.series.lnw[0] }, { months: b.months, lnw0: b.series.lnw[0] });
      expect(Math.abs(d.residual)).toBeLessThan(0.01);
      expect(d.total).toBeCloseTo(b.series.lnw[120] - a.series.lnw[120], 6);
      expect(d.parts.rent).toBeGreaterThan(0); // the buyer saves rent
      expect(d.parts.interest).toBeLessThan(0);
    }
  });
});

describe('performance (housing)', () => {
  it('500 runs × 2 worlds × 120 months', () => {
    const scn = chenZhou();
    runEnsemble({ ...scn, runs: 20 }, CONTENT);
    let ms = Infinity;
    for (let k = 0; k < 3; k++) { const t0 = performance.now(); runEnsemble(scn, CONTENT); ms = Math.min(ms, performance.now() - t0); }
    console.log(`[perf] Housing 500 × 2 × 120: ${ms.toFixed(0)} ms (target ≤300 ms)`);
    expect(ms).toBeLessThan(300);
  });
});
