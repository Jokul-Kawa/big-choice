// Regression tests covering engine bug fixes and security limits (audit batch 1).
import { describe, expect, it } from 'vitest';
import type { Content, EffectBlock, KeyMomentDef, Scenario } from '../types.ts';
import { autoPick, clampCustom, MAX_CUSTOM_BLOCKS, type StateView } from '../blocks.ts';
import { monthsToRepay, newLoan, equalPrincipalPayment } from '../loans.ts';
import { triangular, monthlyHazard, percentileSorted } from '../math.ts';
import { simulateWorld } from '../sim.ts';
import { previewWorldDelta } from '../ensemble.ts';
import { CONTENT as ALL_CONTENT } from '../../content/index.ts';
import { buildHousingScenario } from '../../content/packs/housing.ts';
import { buildCustomScenario } from '../../content/packs/custom.ts';
import { CUSTOM_TEMPLATE_BY_ID } from '../../content/packs/customTemplates.ts';
import { CHARACTER_IDS } from '../../ui/world/characters.ts';
import { worldVisual } from '../../ui/world/visuals.ts';
import { deterministicWorld, linYue } from './fixtures.ts';
import { xiaoZhou } from './study.fixtures.ts';

const CONTENT: Content = ALL_CONTENT;
const chenZhou = () => buildHousingScenario({
  id: 'reg-chen-zhou', title: '成都租房还是买房', sentence: '成都租房还是买房', city: '成都', savings: '600kto1m',
  couple: true, style: 'balanced', session: 'normal', masterSeed: 20261119, startCalendarMonth: 3, now: '2026-11-19T00:00:00Z',
});

describe('engine regressions', () => {
  it('cumulative IIT does not double-tax after a low-pay month', () => {
    const base = linYue();
    const w = deterministicWorld(base.options[0]);
    w.employment = { ...w.employment!, grossMonthly: { value: 20000, source: 'user' }, monthsPerYear: { value: 12, source: 'user' }, raisePctPerYear: { value: 0, source: 'user' } };
    // Month 2: temporary 0.1× salary drop (taxable goes negative), then recovers in month 3.
    const scn: Scenario = {
      ...base,
      startCalendarMonth: 1,
      horizonMonths: 12,
      plannedEvents: [{ id: 'dip', text: '降薪一个月', worlds: 'all', month: 2, effects: [{ kind: 'salary', multiplier: { value: 0.1, source: 'user' }, months: 1 }], source: 'user' }],
      options: [w],
    };
    const r = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    // Total IIT across the year must equal annual cumulative tax on total annual taxable income (never over-withheld).
    const totalIit = r.months.reduce((s, m) => s - m.ledger.filter((l) => l.cat === 'iit').reduce((a, l) => a + l.amount, 0), 0);
    const rNormal = simulateWorld({ ...scn, plannedEvents: [] }, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    const normalIit = rNormal.months.reduce((s, m) => s - m.ledger.filter((l) => l.cat === 'iit').reduce((a, l) => a + l.amount, 0), 0);
    expect(totalIit).toBeLessThan(normalIit);
  });

  it('autoPick respects ChoiceOption.onlyIf and never picks hidden options', () => {
    const km: KeyMomentDef = {
      id: 'TEST_ONLYIF', pack: 'shared', title: 'test', story: '', icon: '',
      trigger: { kind: 'checkin', month: 1 }, allowCustom: false, priority: 5,
      options: [
        { id: 'emp_only', label: '停工', riskLevel: 'low', onlyIf: 'employed', effects: [] },
        { id: 'always_ok', label: '硬撑', riskLevel: 'high', effects: [] },
      ],
      auto: {
        cautious: [{ pick: 'emp_only' }],
        balanced: [{ pick: 'emp_only' }],
        bold: [{ pick: 'emp_only' }],
      },
    };
    const unemployedView: StateView = { runway: 6, freeHours: 40, moodStat: 50, cash: 50000, takeHome: 10000, workAndCommuteHours: 40, employed: false };
    expect(autoPick(km, 'cautious', unemployedView)).toBe('always_ok');
    expect(autoPick(km, 'balanced', unemployedView)).toBe('always_ok');
    expect(autoPick(km, 'bold', unemployedView)).toBe('always_ok');
  });

  it('clampCustom blocks stacked blocks, ofItem exploits, NaN poisoning, and pack-only job actions', () => {
    const view: StateView = { runway: 6, freeHours: 30, moodStat: 50, cash: 50000, takeHome: 10000, workAndCommuteHours: 50, employed: true };
    const infl = new Set(['layoff']);

    // 1. Stacked cash blocks cannot exceed 3× takeHome in total.
    const stackedCash: EffectBlock[] = Array.from({ length: 10 }, () => ({ kind: 'cash', amount: { value: 30000, source: 'ai_assumed' } }));
    const resCash = clampCustom(stackedCash, view, infl);
    expect(resCash.blocks.length).toBeLessThanOrEqual(MAX_CUSTOM_BLOCKS);
    const totalCash = resCash.blocks.reduce((s, b) => s + (b.kind === 'cash' ? b.amount!.value : 0), 0);
    expect(totalCash).toBeLessThanOrEqual(30000 + 1e-6);

    // 2. Stacked salary multipliers cannot multiply past 1.15.
    const stackedSal: EffectBlock[] = Array.from({ length: 6 }, () => ({ kind: 'salary', multiplier: { value: 1.15, source: 'ai_assumed' }, months: 12 }));
    const resSal = clampCustom(stackedSal, view, infl);
    const totalMult = resSal.blocks.reduce((p, b) => p * (b.kind === 'salary' ? b.multiplier.value : 1), 1);
    expect(totalMult).toBeLessThanOrEqual(1.15 + 1e-6);

    // 3. expense.ofItem & job new_job are rejected.
    const exploits = clampCustom([
      { kind: 'expense', ofItem: 'rent', monthlyDelta: { value: -5000, source: 'ai_assumed' }, category: 'rent' },
      { kind: 'job', action: 'new_job', jobKind: 'civil', salaryMultiplier: { value: 1.15, source: 'ai_assumed' } },
    ], view, infl);
    expect(exploits.blocks.length).toBe(0);
    expect(exploits.rejected.length).toBe(2);

    // 4. emotionItem halfLifeMonths = 0 or NaN never leaks NaN.
    const nanBlocks = clampCustom([
      { kind: 'emotionItem', tag: 'other', name: 'x', score: { value: Number.NaN, source: 'ai_assumed' }, halfLifeMonths: 0, residual: Number.POSITIVE_INFINITY },
    ], view, infl);
    const eb = nanBlocks.blocks[0] as Extract<EffectBlock, { kind: 'emotionItem' }>;
    expect(Number.isFinite(eb.score.value)).toBe(true);
    expect(eb.halfLifeMonths).toBeGreaterThanOrEqual(1);
    expect(eb.residual).toBeLessThanOrEqual(1);
  });

  it('loan & math edge cases never produce NaN or Infinity', () => {
    expect(Number.isFinite(monthsToRepay(1_000_000, 0.05, 100))).toBe(true);
    expect(monthsToRepay(0, 0.05, 5000)).toBe(0);
    expect(equalPrincipalPayment(1_000_000, 0.05, 0, 1)).toBe(0);
    expect(newLoan('x', 'commercial', 'equal_payment', 100_000, 0.04, 0).level).toBe(0);
    expect(Number.isFinite(triangular(0.5, 10, 5, 20))).toBe(true);
    expect(Number.isFinite(monthlyHazard(0.5, 0))).toBe(true);
    expect(percentileSorted([1, 2, 3], 150)).toBe(3);
  });

  it('selling a home stops room-rental income immediately', () => {
    const base = chenZhou();
    const w = deterministicWorld(base.options[1]);
    const scn: Scenario = {
      ...base,
      horizonMonths: 24,
      baseline: { ...base.baseline, savings: { value: 2_000_000, source: 'user' } },
      plannedEvents: [
        { id: 'r1', text: '出租次卧', worlds: 'all', month: 3, effects: [{ kind: 'rentOutRoom', share: 0.4, months: 24 }], source: 'user' },
        { id: 's1', text: '卖房', worlds: 'all', month: 6, effects: [{ kind: 'sellHome' }], source: 'user' },
      ],
      options: [w],
    };
    const r = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    // Month 4 & 5 receive room rent; after selling at month 6, month 7+ receives none.
    const roomIncome = (t: number) => r.months[t - 1].ledger.filter((l) => l.id.startsWith('housing:room:')).reduce((s, l) => s + l.amount, 0);
    expect(roomIncome(4)).toBeGreaterThan(0);
    expect(roomIncome(5)).toBeGreaterThan(0);
    expect(roomIncome(7)).toBe(0);
    expect(roomIncome(12)).toBe(0);
  });

  it('prepaying with year-end bonus sees the bonus arriving in step 6 of the same month', () => {
    const base = chenZhou();
    const w = deterministicWorld(base.options[1]);
    w.employment = { ...w.employment!, bonusMonth: 12, monthsPerYear: { value: 15, source: 'user' } };
    const km: KeyMomentDef = {
      id: 'TEST_BONUS_PREPAY', pack: 'housing', title: 'bonus', story: '', icon: '',
      trigger: { kind: 'bonus', fromMonth: 6 }, allowCustom: false, priority: 9,
      options: [{ id: 'p', label: 'p', riskLevel: 'low', effects: [{ kind: 'prepay', eventFactor: 1, mode: 'reduce_payment' }] }],
      auto: { cautious: [{ pick: 'p' }], balanced: [{ pick: 'p' }], bold: [{ pick: 'p' }] },
    };
    const content: Content = { ...CONTENT, keyMoments: { ...CONTENT.keyMoments, TEST_BONUS_PREPAY: km } };
    w.keyMoments = ['TEST_BONUS_PREPAY'];
    const scn: Scenario = { ...base, startCalendarMonth: 1, horizonMonths: 14, baseline: { ...base.baseline, savings: { value: 900_000, source: 'user' } }, options: [w] };
    const r = simulateWorld(scn, content, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    const m12 = r.months[11];
    const prepaid = m12.ledger.filter((l) => l.id.startsWith('prepay:')).reduce((s, l) => s - l.amount, 0);
    expect(prepaid).toBeGreaterThan(0);
  });

  it('exam give-up after maxAttempts enters the job market instead of stalling out of work forever', () => {
    const base = xiaoZhou();
    const w = deterministicWorld(base.options[0]);
    // Force exam passProb to 0 so every attempt fails.
    w.exams = w.exams!.map((ex) => ({ ...ex, stages: ex.stages.map((st) => ({ ...st, passProb: { value: 0, source: 'user' as const } })) }));
    const scn: Scenario = { ...base, style: 'bold', options: [w] };
    const r = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    expect(r.months.slice(-24).some((m) => m.employed)).toBe(true);
  });

  it('previewWorldDelta locks Wealth scale to base so higher salary raises Wealth', () => {
    const base = linYue();
    const edited: Scenario = {
      ...base,
      options: base.options.map((w, i) =>
        i === 0 ? { ...w, employment: { ...w.employment!, grossMonthly: { value: w.employment!.grossMonthly.value * 1.5, source: 'user' } } } : w),
    };
    const res = previewWorldDelta(base, edited, CONTENT, 0, 50);
    expect(res.delta.wealth).toBeGreaterThan(5);
  });

  it('skipJobKinds blocks paid side-job risk for civil servants', () => {
    const base = xiaoZhou();
    // Force civil exam pass + 100% side_income rate, verify civil servant never gets J8.
    const w = deterministicWorld(base.options[1]);
    w.exams = w.exams!.map((ex) => ({ ...ex, stages: ex.stages.map((st) => ({ ...st, passProb: { value: 1, source: 'user' as const } })) }));
    w.risks = base.options[1].risks.filter((r) => r.id === 'side_income').map((r) => ({ ...r, probPerYear: { value: 0.99, source: 'user' as const } }));
    const scn: Scenario = { ...base, horizonMonths: 48, options: [w] };
    const r = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    const firedWhileCivil = r.months.some((m) => m.employed && m.events.some((e) => e.id === 'side_income'));
    expect(firedWhileCivil).toBe(false);
  });

  it('upgraded options & startup C5 check-in & 12 characters + study visual prop are wired cleanly', () => {
    expect(CONTENT.keyMoments.KS2.options.find((o) => o.id === 'push')!.effects.length).toBeGreaterThan(0);
    expect(CONTENT.keyMoments.J7.options.some((o) => o.id === 'move_near')).toBe(true);
    expect(CONTENT.keyMoments.J8.options.some((o) => o.id === 'try_light')).toBe(true);
    expect(CONTENT.keyMoments.H1.options.some((o) => o.id === 'prepay_calm')).toBe(true);
    expect(CONTENT.keyMoments.S7.options.some((o) => o.id === 'switch_job' && o.onlyIf === 'employed')).toBe(true);

    const startupTpl = CUSTOM_TEMPLATE_BY_ID.startup;
    const startupScn = buildCustomScenario({
      id: 'reg-startup', title: '创业', sentence: '创业', templateId: 'startup', ageBand: '26-29', cityTier: 2,
      savings: '50to200k', style: 'balanced', session: 'normal', horizonYears: 5, masterSeed: 1, startCalendarMonth: 3, now: '2026-12-01T00:00:00Z',
      worlds: startupTpl.worlds.map((spec) => ({ spec, user: {} })),
    });
    expect(startupScn.options[1].keyMoments).toContain('C5');
    expect(startupScn.options[1].keyMoments).not.toContain('KS3');

    expect(CHARACTER_IDS.length).toBe(12);
    const studyScn = xiaoZhou();
    const vis = worldVisual(studyScn.options[0], null, 15000);
    expect(vis.prop).toBe('books');
    expect(vis.buildingKind).toBe('study');
  });
});
