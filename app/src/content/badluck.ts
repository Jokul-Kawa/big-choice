// Bad-luck overlays per pack (manual 6.8). Plain data so they can move to an editable data file (16.3).
// A setback fires the world's risk with the same catalogId, or applies its own `effects` when the world has no such risk.
import type { BadLuckOverlay } from '../engine/badluck.ts';
import type { PackId } from '../engine/types.ts';

export const BAD_LUCK_JOB: BadLuckOverlay = {
  id: 'job-bad-year', pack: 'job', version: '1',
  setbacks: [
    { t: 6, catalogId: 'layoff', jobLossMonths: 6, reemployMultiplier: 0.9, label: '第6个月 被裁员：半年后才找到新工作，工资只有原来的九成' },
    { t: 9, catalogId: 'health', amount: 30000, label: '第9个月 突发大病：看病治疗花掉 ¥30,000' },
    { t: 18, catalogId: 'family_need', amount: 50000, label: '第18个月 家里急用钱：需要凑 ¥50,000' },
  ],
};

/** Study pack: exam/study & early-career pressure test. */
export const BAD_LUCK_STUDY: BadLuckOverlay = {
  id: 'study-bad-year', pack: 'study', version: '1',
  setbacks: [
    { t: 10, catalogId: 'health', amount: 25000, label: '第10个月 突发大病：看病治疗花掉 ¥25,000' },
    { t: 22, catalogId: 'family_need', amount: 40000, label: '第22个月 家里急用钱：需要凑 ¥40,000' },
    { t: 36, catalogId: 'layoff', jobLossMonths: 5, reemployMultiplier: 0.9, label: '第36个月 遭遇裁员：5个月后才找到新工作，薪资打九折（还在读书或备考的路线不受影响）' },
  ],
};

/** Housing pack: market drop + mortgage layoff + family shock. */
export const BAD_LUCK_HOUSING: BadLuckOverlay = {
  id: 'housing-bad-year', pack: 'housing', version: '1',
  setbacks: [
    { t: 12, catalogId: 'market_shock', label: '第12个月 房价突然跌了 8%' },
    { t: 18, catalogId: 'layoff', jobLossMonths: 6, reemployMultiplier: 0.9, label: '第18个月 被裁员：半年后才找到新工作，房贷或房租还得照样交' },
    { t: 30, catalogId: 'family_need', amount: 50000, label: '第30个月 家里急用钱：需要凑 ¥50,000' },
  ],
};

/** Custom pack: the same three setbacks in neutral words (the income may be a business, not a job). */
export const BAD_LUCK_CUSTOM: BadLuckOverlay = {
  id: 'custom-bad-year', pack: 'custom', version: '1',
  setbacks: [
    { t: 6, catalogId: 'layoff', jobLossMonths: 6, reemployMultiplier: 0.9, label: '第6个月 收入中断：半年后才重新有进账，只剩原来的九成（正处空窗期的路线不受影响）' },
    { t: 9, catalogId: 'health', amount: 30000, label: '第9个月 突发大病：看病治疗花掉 ¥30,000' },
    { t: 18, catalogId: 'family_need', amount: 50000, label: '第18个月 家里急用钱：需要凑 ¥50,000' },
  ],
};

export const BAD_LUCK: Partial<Record<PackId, BadLuckOverlay>> = {
  job: BAD_LUCK_JOB,
  study: BAD_LUCK_STUDY,
  housing: BAD_LUCK_HOUSING,
  custom: BAD_LUCK_CUSTOM,
};

export const BAD_LUCK_VERDICT = {
  survives: { zh: '扛住了', line: '倒霉事一件没少，存款一天没见底。' },
  bruised: { zh: '有惊无险', line: '手头欠了几个月账，好在很快缓了过来。' },
  breaks: { zh: '撑不住', line: '连环意外会把这条路压垮，真要走这条路，最好提前攒好应急钱。' },
} as const;

/** Badge id per pack, e.g. "survived_bad_luck:job" (manual 6.8, 6.13.3). */
export const badLuckBadgeId = (pack: PackId) => `survived_bad_luck:${pack}`;
