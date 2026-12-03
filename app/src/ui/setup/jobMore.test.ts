import { describe, expect, it } from 'vitest';
import { scenarioFromDraft } from './sample.ts';
import { readJobSentence } from '../../content/packs/jobSentence.ts';
import type { SetupDraft } from './setupStore.ts';
import { runEnsemble } from '../../engine/ensemble.ts';
import { CONTENT } from '../../content/index.ts';

const draft = (p: Partial<SetupDraft> = {}): SetupDraft => ({
  sentence: '要不要跳去大厂，工资多25%', reading: readJobSentence('要不要跳去大厂，工资多25%'), ageBand: '30-34', savings: '50to200k', style: 'balanced',
  session: 'normal', cityTier: 2, hasPartner: true, housing: null, children: null, picks: { tapped: [], remembered: [] },
  worlds: [{ name: '留下', trait: 'other' }, { name: '去大厂', trait: 'big_company' }], ...p,
});

describe('job setup: 更多情况', () => {
  it('without extras the scenario is as before (rent + living, no children)', () => {
    const w = scenarioFromDraft(draft()).options[0];
    expect(w.expenses.map((x) => x.id)).toEqual(['rent', 'living']);
    expect(w.timeItems).toEqual([]);
    expect(w.expenses[0].amount.source).toBe('typical_table');
  });

  it('typed values become the player\'s own, with quotes; the ratio still applies when B is empty', () => {
    const scn = scenarioFromDraft(draft({
      worlds: [{ name: '留下', trait: 'other', gross: 20000, hours: 45, commute: 30, bonusMonths: 2 }, { name: '去大厂', trait: 'big_company', bonusMonths: 4 }],
      housing: 'mortgage', housingMonthly: 6000, children: 1, obligations: 1500,
    }));
    const [a, b] = scn.options;
    for (const n of [a.employment!.grossMonthly, a.employment!.workHoursPerWeek, a.employment!.commuteMinutesOneWay, a.employment!.monthsPerYear,
      a.expenses.find((x) => x.id === 'rent')!.amount, a.expenses.find((x) => x.id === 'obligations')!.amount]) {
      expect(n.source).toBe('user');
      expect(n.quote).toMatch(/^更多情况：/);
    }
    expect(a.employment!.monthsPerYear.value).toBe(14);
    expect(b.employment!.monthsPerYear.value).toBe(16);
    expect(b.employment!.grossMonthly.value).toBe(25000); // 20000 × 1.25 from the sentence
    expect(a.expenses.find((x) => x.id === 'rent')!.name).toBe('房贷月供');
    expect(a.expenses.some((x) => x.id === 'children')).toBe(true);
    expect(a.timeItems.find((x) => x.id === 'childcare')?.kind).toBe('care');
    expect(a.employment!.specialDeductionsMonthly).toBe(3500);
    const ens = runEnsemble({ ...scn, runs: 50 }, CONTENT);
    expect(ens.worlds.length).toBe(2);
  });

  it('living with parents: no rent', () => {
    const w = scenarioFromDraft(draft({ housing: 'parents' })).options[1];
    const rent = w.expenses.find((x) => x.id === 'rent')!;
    expect(rent.amount.value).toBe(0);
    expect(rent.amount.source).toBe('user');
  });
});
