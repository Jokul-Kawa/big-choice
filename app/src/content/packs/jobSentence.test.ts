import { describe, expect, it } from 'vitest';
import { readJobSentence } from './jobSentence.ts';

describe('readJobSentence: which job is which', () => {
  it.each([
    ['要不要从国企跳去上海的创业公司，工资多40%，每周60小时', 'state_job', 'startup', 1],
    ['要不要跳去大厂，工资多25%但通勤90分钟', undefined, 'big_company', undefined],
    ['在大厂干了3年，想去考公务员', 'big_company', 'state_job', undefined],
    ['杭州，现在在创业公司，有个国企offer', 'startup', 'state_job', 2],
    ['去创业公司还是留在银行', 'state_job', 'startup', undefined],
  ])('%s', (s, a, b, tier) => {
    const r = readJobSentence(s);
    expect(r.traitsA).toBe(a);
    expect(r.traitsB).toBe(b);
    expect(r.cityTier).toBe(tier);
  });
  it('keeps only stated numbers, each with its quote', () => {
    const r = readJobSentence('要不要从国企跳去上海的创业公司，工资多40%，每周60小时');
    expect(r.b.grossRatio).toEqual({ ratio: 1.4, quote: '工资多40%' });
    expect(r.b.workHoursPerWeek?.value).toBe(60);
    expect(r.a.grossMonthly).toBeUndefined();
  });
  it('handles current-job assignment, take-home conversion, pay cuts, and non-pay percentages', () => {
    const r1 = readJobSentence('现在月薪2万，996，通勤2小时，想去国企');
    expect(r1.a.grossMonthly?.value).toBe(20000);
    expect(r1.a.workHoursPerWeek?.value).toBe(72);
    expect(r1.a.commuteMinutesOneWay?.value).toBe(120);
    expect(r1.b.grossMonthly).toBeUndefined();
    expect(r1.traitsB).toBe('state_job');

    const r2 = readJobSentence('通勤多50%，加班多30%，降薪两成');
    expect(r2.b.grossRatio?.ratio).toBeCloseTo(0.8, 9);

    const r3 = readJobSentence('从字节跳去腾讯，新工作到手1.5万');
    expect(r3.traitsA).toBe('big_company');
    expect(r3.traitsB).toBe('big_company');
    expect(r3.b.grossMonthly?.source).toBe('derived');
    expect(r3.b.grossMonthly!.value).toBeGreaterThan(15000);
  });
});
