// Manual 6.16, T1–T7: mortgages, hazards, payroll. Expected values to ±¥0.01.
import { describe, expect, it } from 'vitest';
import { balanceAfter, equalPayment, equalPaymentSchedule, equalPrincipalPayment, equalPrincipalTotalInterest } from '../loans.ts';
import { monthlyHazard } from '../math.ts';
import { uniform, hashKey, runSeed } from '../rng.ts';
import { bonusTaxSeparate, cumulativeTax } from '../tax.ts';
import { simulateWorld } from '../sim.ts';
import { CONTENT, deterministicWorld, linYue } from './fixtures.ts';

const near = (a: number, b: number, eps = 0.01) => expect(Math.abs(a - b)).toBeLessThanOrEqual(eps);

describe('T1 equal-payment mortgage', () => {
  it('payment, first month split, balance after 12, total interest', () => {
    near(equalPayment(1_000_000, 0.035, 360), 4490.45);
    const rows = equalPaymentSchedule(1_000_000, 0.035, 360);
    near(rows[0].interest, 2916.67);
    near(rows[0].principal, 1573.78);
    near(rows[11].balance, 980808.72);
    near(rows.reduce((s, r) => s + r.interest, 0), 616560.88, 0.05);
  });
});

describe('T2 公积金 cross-check', () => {
  it('¥1,000,000 at 2.6% over 30 years', () => {
    near(equalPayment(1_000_000, 0.026, 360), 4003.40);
    near(equalPaymentSchedule(1_000_000, 0.026, 360).reduce((s, r) => s + r.interest, 0), 441222.96, 0.05);
  });
});

describe('T3 equal principal', () => {
  it('first, second, last payment and total interest', () => {
    near(equalPrincipalPayment(1_000_000, 0.035, 360, 1), 5694.44);
    near(equalPrincipalPayment(1_000_000, 0.035, 360, 2), 5686.34);
    near(equalPrincipalPayment(1_000_000, 0.035, 360, 360), 2785.88);
    near(equalPrincipalTotalInterest(1_000_000, 0.035, 360), 526458.33);
  });
});

describe('T4 combined loan', () => {
  it('persona P2 and the variant', () => {
    near(equalPayment(1_000_000, 0.026, 360) + equalPayment(760_000, 0.035, 360), 7416.14);
    near(equalPayment(1_400_000, 0.035, 360), 6286.63);
    near(equalPayment(2_400_000, 0.035, 360), 10777.07);
  });
});

describe('T5 LPR repricing', () => {
  it('new payment on the remaining balance at 3.75%', () => {
    const b = balanceAfter(1_000_000, 0.035, 360, 12);
    near(equalPayment(b, 0.0375, 348), 4627.37);
  });
});

describe('T6 hazard conversion', () => {
  it('monthly hazards', () => {
    expect(monthlyHazard(0.12)).toBeCloseTo(0.010596, 6);
    expect(monthlyHazard(0.05)).toBeCloseTo(0.004265, 6);
    expect(monthlyHazard(0.25)).toBeCloseTo(0.023688, 6);
    expect(monthlyHazard(0.08, 6)).toBeCloseTo(0.013801, 6);
  });
  it('100,000 simulated years at 12%/yr hit 12% ± 0.3 pp', () => {
    const pm = monthlyHazard(0.12);
    const stream = hashKey('roll:test');
    let hits = 0;
    for (let y = 0; y < 100_000; y++) {
      const seed = runSeed(7, y);
      let hit = false;
      for (let m = 1; m <= 12 && !hit; m++) hit = uniform(seed, stream, m) < pm;
      if (hit) hits++;
    }
    expect(Math.abs(hits / 100_000 - 0.12)).toBeLessThan(0.003);
  });
});

describe('T7 job-change month (persona P1, World B, t = 3)', () => {
  it('IIT sequence from cumulative withholding', () => {
    const monthly = 30000 - 5250 - 5000 - 1500;
    const tax = [1, 2, 3].map((k) => cumulativeTax(monthly * k));
    near(tax[0], 547.5); near(tax[1] - tax[0], 582.5); near(tax[2] - tax[1], 1825);
    near(bonusTaxSeparate(36000), 1080); // 36,000/12 = 3,000 → 3%
  });

  it('take-home, cash, free hours and mood in the engine', () => {
    const scn = linYue();
    const b = deterministicWorld(scn.options[1]);
    b.employment = { ...b.employment!, monthsPerYear: { value: 12, source: 'user' }, commuteCostMonthly: { value: 600, source: 'user' } };
    b.expenses = [
      { id: 'rent', name: 'rent', amount: { value: 3800, source: 'user' }, frequency: 'monthly', start: 1, category: 'rent' },
      { id: 'living', name: 'living', amount: { value: 8500, source: 'user' }, frequency: 'monthly', start: 1, category: 'living' },
    ];
    b.emotions = [
      { id: 'commute', name: 'commute', tag: 'commute', score: { value: -3, source: 'user' }, residual: 0.7, halfLifeMonths: 12, start: 1 },
      { id: 'learning', name: 'learning', tag: 'learning', score: { value: 3, source: 'user' }, residual: 0.3, halfLifeMonths: 4, start: 1 },
    ];
    const s = { ...scn, baseline: { ...scn.baseline, savings: { value: 180000, source: 'user' as const } }, options: [b] };
    const r = simulateWorld(s, CONTENT, 0, { run: 0, mode: 'path', record: true });
    const [m1, m2, m3] = r.months;
    near(-m1.ledger.find((l) => l.id === 'iit')!.amount, 547.5);
    near(-m2.ledger.find((l) => l.id === 'iit')!.amount, 582.5);
    near(-m3.ledger.find((l) => l.id === 'iit')!.amount, 1825);
    near(m3.takeHome, 22925);
    const yieldM = m2.cash * (Math.pow(1.015, 1 / 12) - 1);
    near(m3.cash, m2.cash + 22925 - 12900 + yieldM);
    near(180000 * (Math.pow(1.015, 1 / 12) - 1), 223.47);
    near(m3.housingFund - m2.housingFund * Math.pow(1.015, 1 / 12), 4200 * Math.pow(1.015, 1 / 12));
    expect(m3.freeHours).toBeCloseTo(28, 6);
    expect(m3.mood).toBeCloseTo(-0.517, 3);
    expect(m3.stats.time).toBeCloseTo(56, 6);
  });
});
