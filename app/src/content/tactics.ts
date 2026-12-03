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
    name: '短途放假充电',
    tagline: '感觉要熬不住了？立刻停一停，花钱买回血',
    effectsText: '花 ¥3,500 · 心情立刻大回升 · 打破耗尽状态',
    effects: [
      { kind: 'cash', amount: u(-3500), category: 'event' },
      { kind: 'moodShock', value: 3.2 },
      { kind: 'emotionItem', tag: 'comfort_space', name: '短途放假充电', score: u(1.8), months: 3, residual: 0.25, halfLifeMonths: 2 },
      { kind: 'flag', flag: 'burnout', on: false, months: 2 },
    ],
  },
  {
    id: 'save_sprint',
    icon: '✂️',
    name: '狠心省钱季',
    tagline: '现金流告急时勒紧裤腰带，拉长存款安全垫',
    effectsText: '未来 6 个月生活费降 25% · 心情略降',
    effects: [
      { kind: 'expense', monthlyDelta: u(-0.25), ofItem: 'living', months: 6, category: 'living' },
      { kind: 'emotionItem', tag: 'comfort_space', name: '狠心省钱季', score: u(-1.0), months: 6, residual: 0, halfLifeMonths: 3 },
    ],
  },
  {
    id: 'upskill',
    icon: '📚',
    name: '突击考证充电',
    tagline: '咬牙投入学费和业余时间，换一份长期涨薪底气',
    effectsText: '花 ¥4,000 · 连学 3 个月（每周 +6h）· 工资长期 +6%',
    blocked: (w) => (!w.employment ? '当前世界没有工资收入项' : null),
    effects: [
      { kind: 'cash', amount: u(-4000), category: 'tuition' },
      { kind: 'hours', timeKind: 'learning', deltaPerWeek: u(6), months: 3 },
      { kind: 'salary', multiplier: u(1.06) },
      { kind: 'emotionItem', tag: 'learning', name: '充电提升自己', score: u(1.2), months: 4, residual: 0.2, halfLifeMonths: 3 },
    ],
  },
  {
    id: 'gig_boost',
    icon: '🤝',
    name: '接私活赚外快',
    tagline: '靠业余时间换一笔应急现金，顶过紧巴的几个月',
    effectsText: '未来 4 个月每月多赚 ¥2,200 · 每周多忙 5h',
    blocked: (w, flags) => (flags?.includes('job:civil') || /公务员|体制内/.test(w.name) ? '体制内公务员按规定不宜接商业私活' : null),
    effects: [
      { kind: 'income', monthlyAmount: u(2200), months: 4 },
      { kind: 'hours', timeKind: 'work', deltaPerWeek: u(5), months: 4 },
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
