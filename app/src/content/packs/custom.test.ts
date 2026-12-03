import { describe, expect, it } from 'vitest';
import { buildCustomScenario, CUSTOM_KEY_MOMENTS, grossFromNet, type CustomScenarioInput, type CustomUserValues } from './custom.ts';
import { CUSTOM_BLANK, CUSTOM_TEMPLATES, matchCustomTemplate, type CustomTemplate } from './customTemplates.ts';
import { typicalTakeHome } from './housing.ts';
import { CONTENT } from '../index.ts';
import { runEnsemble } from '../../engine/ensemble.ts';
import { simulateWorld } from '../../engine/sim.ts';
import { BAD_LUCK } from '../badluck.ts';
import { realness } from '../../lib/guesses.ts';
import type { Num, Scenario } from '../../engine/types.ts';

const input = (t: CustomTemplate, users: CustomUserValues[] = [], over: Partial<CustomScenarioInput> = {}): CustomScenarioInput => ({
  id: `test-${t.id}`, title: t.question || t.title, sentence: '', templateId: t.id,
  ageBand: t.profile?.ageBand ?? '26-29', cityTier: t.profile?.cityTier ?? 2, savings: '50to200k', style: 'balanced', session: 'normal',
  hasPartner: t.profile?.hasPartner, horizonYears: t.horizonYears, masterSeed: 4242, startCalendarMonth: 3, now: '2026-11-19T00:00:00.000Z',
  worlds: t.worlds.map((spec, i) => ({ spec, user: users[i] ?? {} })),
  ...over,
});

function allNums(scn: Scenario): Num[] {
  const out: Num[] = [scn.baseline.savings];
  for (const w of scn.options) {
    const e = w.employment!;
    out.push(e.grossMonthly, e.workHoursPerWeek, e.commuteMinutesOneWay, e.raisePctPerYear, e.monthsPerYear);
    for (const c of [...w.incomes, ...w.expenses]) out.push(c.amount);
    for (const ti of w.timeItems) out.push(ti.hoursPerWeek);
    for (const r of w.risks) out.push(r.probPerYear);
  }
  return out;
}

describe('custom pack: scenario builder', () => {
  for (const t of [CUSTOM_BLANK, ...CUSTOM_TEMPLATES]) {
    it(`template "${t.id}" builds a valid scenario`, () => {
      const scn = buildCustomScenario(input(t));
      expect(scn.pack).toBe('custom');
      expect(scn.options.length).toBe(t.worlds.length);
      expect(scn.horizonMonths).toBe(t.horizonYears * 12);
      for (const n of allNums(scn)) {
        expect(Number.isFinite(n.value)).toBe(true);
        if (n.min !== undefined) expect(n.min).toBeLessThanOrEqual(n.value);
        if (n.max !== undefined) expect(n.max).toBeGreaterThanOrEqual(n.value);
      }
      for (const w of scn.options) {
        for (const id of w.keyMoments) expect(CONTENT.keyMoments[id], id).toBeTruthy();
        for (const r of w.risks) if (r.keyMoment) expect(CONTENT.keyMoments[r.keyMoment], r.keyMoment).toBeTruthy();
        for (const [km, m] of Object.entries(w.checkinMonths ?? {})) { expect(w.keyMoments).toContain(km); expect(m).toBeLessThanOrEqual(scn.horizonMonths); }
      }
      // Nothing the player typed, so nothing is 'user' except the savings tap.
      expect(realness(scn).mine).toBe(1);
    });

    it(`template "${t.id}": ensemble finishes and is deterministic`, () => {
      const scn = buildCustomScenario(input(t));
      const a = runEnsemble(scn, CONTENT);
      const b = runEnsemble(scn, CONTENT);
      expect(a.worlds.length).toBe(scn.options.length);
      for (let wi = 0; wi < a.worlds.length; wi++) {
        expect(a.worlds[wi].typicalRun).toBe(b.worlds[wi].typicalRun);
        expect(a.worlds[wi].endingShares).toEqual(b.worlds[wi].endingShares);
        expect(a.worlds[wi].summaries.map((s) => s.endLnw)).toEqual(b.worlds[wi].summaries.map((s) => s.endLnw));
      }
    });
  }

  it('values the player typed carry source user and a quote', () => {
    const user: CustomUserValues = { income: 8000, incomeKind: 'gross', hours: 40, commute: 20, housing: 1500, living: 2000, oneOff: -30000, stability: 'stable', feeling: 'happy' };
    const scn = buildCustomScenario(input(CUSTOM_BLANK, [user]));
    const w = scn.options[0];
    const e = w.employment!;
    for (const n of [e.grossMonthly, e.workHoursPerWeek, e.commuteMinutesOneWay, w.expenses.find((x) => x.id === 'rent')!.amount, w.expenses.find((x) => x.id === 'living')!.amount,
      w.expenses.find((x) => x.id === 'oneoff')!.amount, w.risks.find((r) => r.id === 'layoff')!.probPerYear, w.emotions.find((x) => x.id === 'a:feeling')!.score]) {
      expect(n.source).toBe('user');
      expect(n.quote).toMatch(/^自定义：/);
    }
    expect(e.grossMonthly.value).toBe(8000);
    expect(w.expenses.find((x) => x.id === 'oneoff')!.amount.value).toBe(30000);
    expect(e.grossMonthly.quote).toBe('自定义：月收入8000元（税前）');
    // The other option keeps typical values.
    expect(scn.options[1].employment!.grossMonthly.source).toBe('typical_table');
  });

  it('a take-home figure becomes the matching gross', () => {
    const g = grossFromNet(8000);
    expect(Math.abs(typicalTakeHome(g, 1500) - 8000)).toBeLessThan(2);
    const scn = buildCustomScenario(input(CUSTOM_BLANK, [{ income: 8000, incomeKind: 'net' }]));
    expect(scn.options[0].employment!.grossMonthly.value).toBe(g);
    expect(scn.options[0].employment!.grossMonthly.source).toBe('user');
  });

  it('income that starts later: no pay before the check-in, pay after it', () => {
    const scn = buildCustomScenario(input(CUSTOM_BLANK, [{ income: 10000, startAfter: 5 }]));
    const w = scn.options[0];
    expect(w.employment!.startsOut).toBe(true);
    // "干满一年了" one year after the income starts (D51), not at month 12.
    expect(w.checkinMonths).toEqual({ C3: 6, KS3: 17 });
    const r = simulateWorld(scn, CONTENT, 0, { run: 3, mode: 'path', record: true, autoMissing: true });
    const salary = (t: number) => r.months[t - 1].ledger.filter((l) => l.cat === 'salary').reduce((s, l) => s + l.amount, 0);
    for (let t = 1; t <= 5; t++) expect(salary(t)).toBe(0);
    expect(salary(6)).toBeGreaterThan(0);
  });

  it('a gap-year option (search after the break) opens C4 and pauses there in path mode', () => {
    const t = CUSTOM_TEMPLATES.find((x) => x.id === 'gap')!;
    const scn = buildCustomScenario(input(t));
    expect(scn.options[1].keyMoments).toContain('C4');
    const r = simulateWorld(scn, CONTENT, 1, { run: 0, mode: 'path', record: true });
    expect(r.pending?.keyMomentId).toBe('C4');
    expect(r.pending?.t).toBe(7);
  });

  it('unstable income uses the C1 card and income swings; key moments have plain hints', () => {
    const t = CUSTOM_TEMPLATES.find((x) => x.id === 'startup')!;
    const w = buildCustomScenario(input(t)).options[1];
    expect(w.risks.find((r) => r.id === 'layoff')!.keyMoment).toBe('C1');
    expect(w.risks.some((r) => r.id === 'income_swing')).toBe(true);
    expect(w.risks.some((r) => r.id === 'headhunter')).toBe(false);
    for (const km of Object.values(CUSTOM_KEY_MOMENTS)) for (const o of km.options) expect(o.hint).toBeTruthy();
  });

  it('bad-luck mode runs every template to the end', () => {
    for (const t of CUSTOM_TEMPLATES) {
      const scn = buildCustomScenario(input(t));
      for (let wi = 0; wi < scn.options.length; wi++) {
        const r = simulateWorld(scn, CONTENT, wi, { run: 1, mode: 'path', record: true, autoMissing: true, badLuck: BAD_LUCK.custom });
        expect(r.complete).toBe(true);
      }
    }
  });

  it('routes obviously-custom sentences to the matching template', () => {
    expect(matchCustomTemplate('想回老家，工资低但离父母近')?.id).toBe('hometown');
    expect(matchCustomTemplate('要不要辞职创业')?.id).toBe('startup');
    expect(matchCustomTemplate('留在国企还是去创业公司')).toBeUndefined();
    expect(matchCustomTemplate('想裸辞休息半年')?.id).toBe('gap');
    expect(matchCustomTemplate('出国读研还是直接工作')?.id).toBe('abroad');
    expect(matchCustomTemplate('今年要不要生孩子')?.id).toBe('baby');
    expect(matchCustomTemplate('要不要转行做设计')?.id).toBe('reskill');
    expect(matchCustomTemplate('要不要跳去大厂')).toBeUndefined();
    expect(matchCustomTemplate('下班后要不要搞个副业')?.id).toBe('sidejob');
    expect(matchCustomTemplate('要不要买车')?.id).toBe('car');
  });
});

describe('custom pack: default values are not gloomier than real life (2026-11-20)', () => {
  const T = (id: string) => CUSTOM_TEMPLATES.find((t) => t.id === id)!;
  const redShare = (scn: Scenario, wi: number) => runEnsemble(scn, CONTENT).worlds[wi].endingShares['in_the_red'] ?? 0;

  it('a 22–25-year-old in a tier-1 city with a typical job and the age-typical savings rarely ends in debt', () => {
    // 2026-11-19 playtest: 81% dipped into debt, because the default rent was a one-bedroom alone.
    const scn = buildCustomScenario(input(T('hometown'), [], { ageBand: '22-25', cityTier: 1, savings: 'skip' }));
    expect(redShare(scn, 0)).toBeLessThan(0.15);
  });

  it('出国读研 with family support ends in debt in only a few futures (tier 2, age-typical savings)', () => {
    const scn = buildCustomScenario(input(T('abroad'), [], { cityTier: 2, savings: 'skip' }));
    expect(redShare(scn, 1)).toBeLessThan(0.1);
  });

  it('with savings of 5–20万, buying a car mostly does not end in debt (tier 2, age 30–34)', () => {
    const scn = buildCustomScenario(input(T('car'), [], { ageBand: '30-34', cityTier: 2 }));
    expect(redShare(scn, 1)).toBeLessThan(0.15);
  });
});
