// Per-run endings (manual 6.13). First match wins:
// In the Red → hidden (player path only) → pack endings → shared endings → Treading Water.
// Thresholds are assumptions, to be tuned in playtests (Q7).
import type { PackId } from './types.ts';
import type { HousingEndingStats } from './housing.ts';

export interface EndingInput {
  pack: PackId;
  isPath: boolean;
  endCash: number;
  endWealth: number;
  meanTime: number;
  meanMood: number;
  meanSecurity: number;
  minSecurity: number;
  majorSetbacks: number;
  runwayLt1Months: number;
  firstHalfMeanL: number;
  lastYearMeanL: number;
  work55Share: number;
  meanWorkHours: number;
  tags: Map<string, number>;
  traits: Set<string>;
  startSalary: number;
  endSalary: number;
  endMoodStat: number;
  minMoodStat: number;
  customCount: number;
  playerDecisions: number;
  autoDecisions: number;
  jobKind: string; // study pack: 'civil' | 'contract' | 'private' | '' (job taken through a key moment)
  employedAtEnd: boolean;
  endSecurity: number;
  housing?: HousingEndingStats; // housing pack only
}

export type EndingRarity = 'common' | 'rare' | 'legendary' | 'hidden';
export interface EndingDef { id: string; zh: string; en: string; group: 'severe' | 'hidden' | 'pack' | 'shared' | 'fallback'; pack?: PackId; rule: (e: EndingInput) => boolean }

const tag = (e: EndingInput, t: string) => e.tags.get(t) ?? 0;

export const ENDINGS: EndingDef[] = [
  { id: 'in_the_red', zh: '负债人生', en: 'In the Red', group: 'severe', rule: (e) => e.endCash < 0 },
  // hidden (player path only)
  { id: 'unconventional', zh: '野路子', en: 'Unconventional Path', group: 'hidden', rule: (e) => e.customCount >= 2 },
  { id: 'thrice_declined', zh: '三顾不就', en: 'Thrice Declined', group: 'hidden', rule: (e) => tag(e, 'declined_offer') >= 3 },
  { id: 'restless', zh: '说走就走', en: 'Restless', group: 'hidden', rule: (e) => tag(e, 'job_change') + tag(e, 'moved_city') >= 3 },
  { id: 'autopilot', zh: '全托管', en: 'Autopilot', group: 'hidden', rule: (e) => e.playerDecisions >= 2 && e.autoDecisions === e.playerDecisions },
  // job pack
  { id: 'career_rocket', zh: '职场火箭', en: 'Career Rocket', group: 'pack', pack: 'job',
    rule: (e) => e.employedAtEnd && (tag(e, 'promotion_accepted') >= 2 || tag(e, 'jump') >= 1) && e.startSalary > 0 && e.endSalary >= 1.6 * e.startSalary },
  { id: 'big_company_cog', zh: '大厂螺丝钉', en: 'Big-Company Cog', group: 'pack', pack: 'job',
    rule: (e) => e.traits.has('big_company') && e.meanWorkHours >= 50 && tag(e, 'promotion_accepted') === 0 && e.endWealth >= 55 },
  { id: 'came_back_home', zh: '回头是岸', en: 'Came Back Home', group: 'pack', pack: 'job',
    rule: (e) => tag(e, 'left_high_pressure') >= 1 && e.endMoodStat >= e.minMoodStat + 15 },
  // study pack (manual 7.5; thresholds are assumptions)
  { id: 'iron_rice_bowl', zh: '铁饭碗', en: 'Iron Rice Bowl', group: 'pack', pack: 'study',
    rule: (e) => e.jobKind === 'civil' && e.employedAtEnd && e.endSecurity >= 60 },
  { id: 'second_try', zh: '二战勇士', en: 'Second-Try Warrior', group: 'pack', pack: 'study', rule: (e) => tag(e, 'exam_pass_retry') >= 1 },
  { id: 'made_it_in', zh: '考研上岸', en: 'Made It In', group: 'pack', pack: 'study',
    rule: (e) => tag(e, 'postgrad_pass_first') >= 1 && tag(e, 'dropped_out') === 0 },
  { id: 'eternal_candidate', zh: '职业考生', en: 'Professional Exam-Taker', group: 'pack', pack: 'study', rule: (e) => tag(e, 'exam_fail') >= 3 && tag(e, 'exam_pass') === 0 },
  { id: 'early_bird', zh: '早鸟打工人', en: 'Early-Bird Worker', group: 'pack', pack: 'study',
    rule: (e) => e.traits.has('work_now') && e.employedAtEnd && e.endWealth >= 64 },
  // housing pack (manual 7.6); most specific first
  { id: 'bought_at_peak', zh: '高位站岗', en: 'Bought at the Peak', group: 'pack', pack: 'housing',
    rule: (e) => !!e.housing?.everOwned && e.housing.valueRatio <= 0.85 },
  { id: 'mortgage_slave', zh: '房奴', en: 'Mortgage Slave', group: 'pack', pack: 'housing',
    rule: (e) => (e.housing?.heavyMonths ?? 0) >= 24 && e.meanMood <= 45 },
  { id: 'finally_bought', zh: '终于上车', en: 'Finally On Board', group: 'pack', pack: 'housing',
    rule: (e) => !!e.housing?.boughtLater && e.housing.ownsAtEnd },
  { id: 'cashed_out', zh: '卖房离场', en: 'Cashed Out', group: 'pack', pack: 'housing',
    rule: (e) => (e.housing?.sold ?? 0) >= 1 && !e.housing?.ownsAtEnd },
  { id: 'home_confident', zh: '有房有底气', en: 'Home and Confident', group: 'pack', pack: 'housing',
    rule: (e) => !!e.housing?.ownsAtEnd && e.meanSecurity >= 60 && e.endWealth >= 55 },
  { id: 'free_renter', zh: '租房自由', en: 'Free Renter', group: 'pack', pack: 'housing',
    rule: (e) => !!e.housing && !e.housing.everOwned && tag(e, 'forced_move') === 0 && e.meanTime >= 55 && e.endWealth >= 50 },
  // shared
  { id: 'storm_survivor', zh: '风暴幸存者', en: 'Storm Survivor', group: 'shared', rule: (e) => e.majorSetbacks >= 3 && e.endCash > 0 },
  { id: 'tightrope', zh: '走钢丝', en: 'Tightrope Walker', group: 'shared', rule: (e) => e.runwayLt1Months >= 3 },
  { id: 'comeback', zh: '逆风翻盘', en: 'Comeback', group: 'shared', rule: (e) => e.firstHalfMeanL <= 40 && e.lastYearMeanL >= 60 },
  { id: 'hair_alert', zh: '发量告急', en: 'Hair Alert', group: 'shared', rule: (e) => e.work55Share >= 0.5 },
  { id: 'running_on_empty', zh: '精力透支', en: 'Running on Empty', group: 'shared', rule: (e) => e.endWealth >= 65 && (e.meanMood <= 40 || e.meanTime <= 30) },
  { id: 'early_freedom', zh: '财务自由预备役', en: 'Early Freedom', group: 'shared', rule: (e) => e.endWealth >= 80 && e.meanMood >= 45 },
  { id: 'lying_flat', zh: '躺平大师', en: 'Master of Lying Flat', group: 'shared', rule: (e) => e.meanTime >= 70 && e.meanMood >= 50 && e.endWealth < 55 },
  { id: 'small_joys', zh: '小确幸', en: 'Small Joys', group: 'shared', rule: (e) => e.meanTime >= 55 && e.meanMood >= 55 && e.endWealth >= 45 && e.endWealth <= 80 },
  { id: 'steady', zh: '稳稳的幸福', en: 'Steady and Content', group: 'shared',
    rule: (e) => e.endWealth >= 50 && e.meanTime >= 45 && e.meanMood >= 45 && e.meanSecurity >= 50 && e.minSecurity >= 30 },
  { id: 'treading_water', zh: '平平淡淡', en: 'Treading Water', group: 'fallback', rule: () => true },
];

export const ENDING_BY_ID: Record<string, EndingDef> = Object.fromEntries(ENDINGS.map((d) => [d.id, d]));

export function evaluateEnding(e: EndingInput): string {
  for (const d of ENDINGS) {
    if (d.group === 'hidden' && !e.isPath) continue;
    if (d.group === 'pack' && d.pack !== e.pack) continue;
    if (d.rule(e)) return d.id;
  }
  return 'treading_water';
}

/** Rarity from the share of ensemble runs with this ending (6.13.2). */
export function rarityOf(endingId: string, share: number): EndingRarity {
  if (ENDING_BY_ID[endingId]?.group === 'hidden') return 'hidden';
  if (share >= 0.3) return 'common';
  if (share >= 0.05) return 'rare';
  return 'legendary';
}
