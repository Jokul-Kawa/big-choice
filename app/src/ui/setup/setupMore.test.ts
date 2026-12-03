import { describe, expect, it } from 'vitest';
import { studyScenarioFromDraft, useStudySetup } from './studySetupStore.ts';
import { housingScenarioFromDraft, useHousingSetup } from './housingSetupStore.ts';

describe('study / housing setup: 更多情况', () => {
  it('study: a stated family allowance replaces the band estimate (also when the band is 靠自己)', () => {
    useStudySetup.getState().begin('大三，考研还是直接工作');
    const base = { ...useStudySetup.getState(), family: 'none' as const, style: 'balanced' as const, stage: 'junior' as const };
    expect(studyScenarioFromDraft(base).options[0].incomes.some((x) => x.id === 'allowance')).toBe(false);
    const scn = studyScenarioFromDraft({ ...base, allowance: 1500 });
    for (const w of scn.options) {
      const a = w.incomes.find((x) => x.id === 'allowance')!;
      expect(a.amount).toMatchObject({ value: 1500, source: 'user' });
      expect(a.whileOut).toBe(true);
    }
  });

  it('housing: own salary and partner take-home become the player\'s values in both worlds', () => {
    useHousingSetup.getState().begin('成都租房还是买房');
    const scn = housingScenarioFromDraft({ ...useHousingSetup.getState(), savings: '600kto1m', style: 'balanced', gross: 15000, partnerNet: 9000 });
    for (const w of scn.options) {
      expect(w.employment!.grossMonthly).toMatchObject({ value: 15000, source: 'user' });
      expect(w.incomes.find((x) => x.id === 'partner')!.amount).toMatchObject({ value: 9000, source: 'user' });
    }
  });
});
