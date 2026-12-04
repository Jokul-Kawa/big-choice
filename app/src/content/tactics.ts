// Real-time tactical life-action cards ("🎒 临时行动锦囊") players can deploy during play.
// Each card injects a world-scoped PlannedEvent at month `clock + 1` — 100% native engine math,
// fully reflected in the ledger, mood, timeline, turning points and results.
import type { EffectBlock, Num, PlannedEvent, Scenario, World } from '../engine/types.ts';

export const TACTIC_LIMIT = 2;

const u = (value: number): Num => ({ value, source: 'user' });

export interface TacticCard {
  id: 'recharge' | 'save_sprint' | 'upskill' | 'gig_boost';
  icon: string;
  name: string;
  tagline: string;
  effectsText: string;
  /** Skip for worlds where this tactic doesn't make real-world sense (e.g. civil servants taking paid gigs). */
  blocked?: (w: World, flags?: string[]) => string | null;
  effects: EffectBlock[];
}

export const TACTICS: TacticCard[] = [
  {
    id: 'recharge',
    icon: '✈️',
    name: '短途散心回血',
    tagline: '感觉快熬不住了？赶紧停一停，花点钱给自己回回血',
    effectsText: '花 ¥3,500 · 心情明显回暖 · 摆脱精力透支',
    effects: [
      { kind: 'cash', amount: u(-3500), category: 'event' },
      { kind: 'moodShock', value: 3.2 },
      { kind: 'emotionItem', tag: 'comfort_space', name: '短途散心回血', score: u(1.8), months: 3, residual: 0.25, halfLifeMonths: 2 },
      { kind: 'flag', flag: 'burnout', on: false, months: 2 },
    ],
  },
  {
    id: 'save_sprint',
    icon: '✂️',
    name: '狠心省钱季',
    tagline: '手头紧的时候勒紧裤腰带，让存款多撑几个月',
    effectsText: '未来 6 个月生活费省 25% · 日子紧巴，心情低一点',
    effects: [
      { kind: 'expense', monthlyDelta: u(-0.25), ofItem: 'living', months: 6, category: 'living' },
      { kind: 'emotionItem', tag: 'comfort_space', name: '狠心省钱季', score: u(-1.0), months: 6, residual: 0, halfLifeMonths: 3 },
    ],
  },
  {
    id: 'upskill',
    icon: '📚',
    name: '突击考证提薪',
    tagline: '花钱花精力报班提升，换来长期涨薪的底气',
    effectsText: '花 ¥4,000 · 连学 3 个月（每周多学 6 小时）· 工资长期 +6%',
    blocked: (w) => (!w.employment || (w.employment.grossMonthly.value <= 0 && !w.salaryRefs) ? '这条路目前没有工资收入，暂时用不上' : null),
    effects: [
      { kind: 'cash', amount: u(-4000), category: 'tuition' },
      { kind: 'hours', timeKind: 'learning', deltaPerWeek: u(6), months: 3 },
      { kind: 'salary', multiplier: u(1.06) },
      { kind: 'salaryRef', ref: 'bachelor', multiplier: 1.06 },
      { kind: 'salaryRef', ref: 'grad', multiplier: 1.06 },
      { kind: 'salaryRef', ref: 'civil', multiplier: 1.06 },
      { kind: 'emotionItem', tag: 'learning', name: '报班进修提升', score: u(1.2), months: 4, residual: 0.2, halfLifeMonths: 3 },
    ],
  },
  {
    id: 'gig_boost',
    icon: '🤝',
    name: '接私活赚外快',
    tagline: '拿业余时间换一笔应急钱，顶过手头紧的几个月',
    effectsText: '未来 4 个月每月多赚 ¥2,200 · 每周多忙 5 小时 · 会累一点',
    blocked: (w, flags) => {
      const explicitNonCivil = flags?.some((f) => f === 'job:private' || f === 'job:contract' || f === 'unemployed');
      if (explicitNonCivil) return null;
      return flags?.includes('job:civil') || w.employment?.jobKind === 'civil' || (!w.employment?.startsOut && /公务员|体制内|进体制/.test(w.name))
        ? '按规定，公务员不能在外面接私活'
        : null;
    },
    effects: [
      { kind: 'income', monthlyAmount: u(2200), months: 4 },
      { kind: 'hours', timeKind: 'other', deltaPerWeek: u(5), months: 4 },
      { kind: 'emotionItem', tag: 'workload', name: '下班接私活', score: u(-0.9), months: 4, residual: 0, halfLifeMonths: 2 },
    ],
  },
];

export function tacticsUsedIn(scn: Scenario, worldId: string): PlannedEvent[] {
  return scn.plannedEvents.filter((e) => e.id.startsWith(`tac:${worldId}:`));
}

export function buildTacticEvent(tactic: TacticCard, worldId: string, month: number): PlannedEvent {
  return {
    id: `tac:${worldId}:${tactic.id}:${month}`,
    text: `${tactic.icon} ${tactic.name}`,
    worlds: [worldId],
    month,
    effects: tactic.effects,
    source: 'user',
  };
}
