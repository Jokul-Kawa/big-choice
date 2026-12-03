// Common-sense checks (manual D51): what a player sees month by month must match the situation —
// no pay, work hours or commute while resting; work without pay while building one's own thing;
// no year-end bonus for a year spent elsewhere; rent until a bought home is moved into.
import { describe, expect, it } from 'vitest';
import { buildCustomScenario, type CustomScenarioInput } from './custom.ts';
import { CUSTOM_TEMPLATE_BY_ID, type CustomTemplate } from './customTemplates.ts';
import { buildHousingScenario } from './housing.ts';
import { CONTENT } from '../index.ts';
import { STUDY_POOL_LINES } from '../diary.ts';
import { FLEX_SI, MOVE_IN_MONTHS } from '../locale-cn.ts';
import { simulateWorld, type MonthRecord } from '../../engine/sim.ts';
import { deterministicWorld, linYue } from '../../engine/__tests__/fixtures.ts';
import { buildStory } from '../../ui/play/story.ts';
import type { Scenario } from '../../engine/types.ts';

const input = (t: CustomTemplate, over: Partial<CustomScenarioInput> = {}): CustomScenarioInput => ({
  id: `cs-${t.id}`, title: t.question, sentence: '', templateId: t.id, ageBand: t.profile?.ageBand ?? '26-29', cityTier: t.profile?.cityTier ?? 2,
  savings: '50to200k', style: 'balanced', session: 'normal', hasPartner: t.profile?.hasPartner, horizonYears: t.horizonYears, masterSeed: 4242,
  startCalendarMonth: 3, now: '2026-11-26T00:00:00.000Z', worlds: t.worlds.map((spec) => ({ spec, user: {} })), ...over,
});
const sum = (m: MonthRecord, cat: string, id?: string) => m.ledger.filter((l) => l.cat === cat && (id === undefined || l.id === id)).reduce((s, l) => s + l.amount, 0);
const play = (scn: Scenario, wi: number, run: number) => simulateWorld(scn, CONTENT, wi, { run, mode: 'path', record: true, autoMissing: true });
const STUDY_LINES = new Set<string>(STUDY_POOL_LINES);

describe('裸辞休息: the gap pays nothing and looks like a gap', () => {
  const scn = buildCustomScenario(input(CUSTOM_TEMPLATE_BY_ID.gap));
  const w = scn.options[1];

  it('rest months are "resting", not studying; GAP1 waits until a year after the income can start', () => {
    expect(w.employment!.outKind).toBe('rest');
    expect(w.checkinMonths).toEqual({ C4: 7, GAP1: 21 });
  });

  for (const run of [0, 7, 42]) {
    it(`run ${run}: until the new job, no pay, no work hours, no commute; 社保 paid as 灵活就业 only then`, () => {
      const r = play(scn, 1, run);
      const first = r.months.findIndex((m) => m.employed);
      expect(first).toBeGreaterThanOrEqual(6); // 6 months of rest, then a search of at least 1 month
      const story = buildStory(r.months, r.applied, 1, false);
      for (const m of r.months.slice(0, first)) {
        expect(m.gross).toBe(0);
        expect(m.takeHome).toBe(0);
        expect(sum(m, 'salary') + sum(m, 'bonus')).toBe(0);
        expect(m.workHours).toBe(0);
        expect(m.commuteHours).toBe(0);
        expect(sum(m, 'commute')).toBe(0);
        expect(m.flags).not.toContain('studying');
        if (!m.searching && !m.flags.includes('unemployed')) expect(m.flags).toContain('resting');
        expect(-sum(m, 'living', 'x0')).toBeGreaterThanOrEqual(FLEX_SI[2].min);
        const line = story[m.t - 1];
        if (line) expect(STUDY_LINES.has(line.text), line.text).toBe(false);
      }
      for (const m of r.months.slice(first)) expect(sum(m, 'living', 'x0')).toBe(0); // stops with the first job
      // The first year-end bonus only counts months in the new job during the bonus year.
      const bonusAt = r.months.findIndex((m, i) => i >= first && sum(m, 'bonus') > 0);
      if (bonusAt >= 0) {
        const m = r.months[bonusAt];
        const monthsInYear = Math.max(0, m.t - m.calMonth - (first + 1) + 1); // job month index t = first + 1
        expect(sum(m, 'bonus')).toBeLessThanOrEqual(sum(m, 'salary') * 2 * (monthsInYear / 12) + 1);
      }
    });
  }

  it('the 社保 line can be switched off', () => {
    const t = CUSTOM_TEMPLATE_BY_ID.gap;
    const off = buildCustomScenario({ ...input(t), worlds: t.worlds.map((spec, i) => ({ spec, user: i === 1 ? { extrasOff: [0] } : {} })) });
    expect(off.options[1].expenses.some((e) => e.id === 'x0')).toBe(false);
  });
});

describe('创业: the start-up phase is work without pay', () => {
  const scn = buildCustomScenario(input(CUSTOM_TEMPLATE_BY_ID.startup));
  it('months 1–6: no salary but 60 h/week, a commute and the "building" state; then a 开始有收入 card, not 入职', () => {
    const r = play(scn, 1, 7);
    for (const m of r.months.slice(0, 6)) {
      expect(sum(m, 'salary')).toBe(0);
      expect(m.workHours).toBe(60);
      expect(m.commuteHours).toBeGreaterThan(0);
      expect(m.flags).toContain('building');
      expect(m.flags).not.toContain('studying');
    }
    expect(r.months[6].employed).toBe(true);
    expect(r.months[6].events.map((e) => e.title)).toContain('开始有收入');
    expect(r.months.flatMap((m) => m.events.map((e) => e.title))).not.toContain('入职');
    expect(scn.options[1].checkinMonths).toEqual({ C3: 7, C5: 18 });
  });
});

describe('other templates', () => {
  it('买车: no public-transport money on top of the car costs', () => {
    const scn = buildCustomScenario(input(CUSTOM_TEMPLATE_BY_ID.car));
    expect(scn.options[1].employment!.commuteCostMonthly.value).toBe(0);
    const r = play(scn, 1, 3);
    expect(r.months.every((m) => sum(m, 'commute') === 0)).toBe(true);
  });

  it('回老家: a new job, so the first year-end bonus is only for the months worked there', () => {
    const scn = buildCustomScenario(input(CUSTOM_TEMPLATE_BY_ID.hometown));
    expect(scn.options[1].employment!.tenureMonths).toBe(0);
    const det: Scenario = { ...scn, options: [deterministicWorld(scn.options[1])] };
    const r = play(det, 0, 0);
    const feb = r.months.find((m) => m.calMonth === 2)!; // t = 12; the job started in March (t = 1): 10 of 12 months
    const e = det.options[0].employment!;
    expect(sum(feb, 'bonus')).toBeCloseTo(feb.ledger.find((l) => l.cat === 'salary')!.amount * (e.monthsPerYear.value - 12) * (10 / 12), 2);
    expect(r.months[0].flags).toContain('new_job');
  });
});

describe('year-end bonus belongs to the year it is for (engine)', () => {
  const base = linYue();
  const det = (wi: number, startCalendarMonth: number): Scenario => ({ ...base, startCalendarMonth, options: [deterministicWorld(base.options[wi])] });
  it('a January hire gets no bonus that February; the stayer gets the full one', () => {
    const stay = play(det(0, 1), 0, 0), hire = play(det(1, 1), 0, 0);
    const mpyStay = base.options[0].employment!.monthsPerYear.value, mpyHire = base.options[1].employment!.monthsPerYear.value;
    expect(sum(stay.months[1], 'bonus')).toBeCloseTo(sum(stay.months[1], 'salary') * (mpyStay - 12), 2);
    expect(sum(hire.months[1], 'bonus')).toBe(0);
    expect(sum(hire.months[13], 'bonus')).toBeCloseTo(sum(hire.months[13], 'salary') * (mpyHire - 12), 2);
  });
  it('a September hire gets 4/12 of a bonus the next February', () => {
    const r = play(det(1, 9), 0, 0);
    const feb = r.months[5];
    expect(feb.calMonth).toBe(2);
    expect(sum(feb, 'bonus')).toBeCloseTo(sum(feb, 'salary') * (base.options[1].employment!.monthsPerYear.value - 12) * (4 / 12), 2);
  });
});

describe('买房: the old rent goes on until moving in', () => {
  const scn = buildHousingScenario({ id: 'h', title: '', sentence: '', city: '成都', savings: '600kto1m', couple: true, style: 'balanced', session: 'normal',
    masterSeed: 20261119, startCalendarMonth: 3, now: '2026-11-26T00:00:00Z' });
  it(`rent for ${MOVE_IN_MONTHS} months after buying, then only owner costs`, () => {
    const r = play(scn, 1, 0);
    for (let t = 1; t <= MOVE_IN_MONTHS; t++) expect(sum(r.months[t - 1], 'rent', 'rent_before_move')).toBeLessThan(0);
    for (const m of r.months.slice(MOVE_IN_MONTHS)) expect(sum(m, 'rent', 'rent_before_move')).toBe(0);
    const rent = play(scn, 0, 0);
    expect(-sum(r.months[0], 'rent')).toBeCloseTo(-sum(rent.months[0], 'rent'), 2); // the same flat's rent as the renting world
  });
});
