// Player-editable effect blocks for "✏️ My own way" and planned events (manual 6.18, 6.21).
// A SimpleBlock is one line the player can see and edit with a slider. Its limits mirror the
// engine's custom limits (engine/blocks.ts clampCustom), which still clamps the final effects.
// The plain-language line is written here from the numbers, never by the AI (8.2 translator rules).
import type { EffectBlock, EmotionTag, Scenario, StateFlag, TimeKind } from '../engine/types.ts';
import { clampCustom, type StateView } from '../engine/blocks.ts';
import { simulateWorld } from '../engine/sim.ts';
import type { Content } from '../engine/types.ts';
import { yen } from './format.ts';

export type SimpleKind = 'salary' | 'cash' | 'expense' | 'income' | 'hours' | 'mood' | 'feeling' | 'risk' | 'flag' | 'job';
export interface SimpleBlock {
  kind: SimpleKind;
  /** salary: multiplier · cash: ¥ one-off (− = cost) · expense: ¥/month (+ = more spending) · income: ¥/month
   *  hours: h/week · mood: shock · feeling: score · risk: factor · job: search months · flag: unused */
  value: number;
  months?: number; // 1–24; job: rest months before searching (0–12)
  timeKind?: TimeKind;
  tag?: EmotionTag;
  name?: string;
  riskId?: string;
  flag?: StateFlag;
  successProb?: number; // income
  salaryMult?: number; // job: new salary vs the old one
  src: 'user' | 'ai_assumed';
}

/** What limits depend on: cash and current monthly take-home (¥5,000 if 0, as in 6.18). */
export type LimitView = Pick<StateView, 'cash' | 'takeHome'>;
export const takeHomeOf = (v: LimitView): number => (v.takeHome > 0 ? v.takeHome : 5000);

export interface Range { min: number; max: number; step: number }
const r = (min: number, max: number, step: number): Range => ({ min, max, step });

/** Custom limits (6.18) as slider ranges. */
export function limitsFor(kind: SimpleKind, v: LimitView): Range {
  const th = takeHomeOf(v);
  switch (kind) {
    case 'salary': return r(0.3, 1.15, 0.01);
    case 'cash': return r(-(Math.max(v.cash, 0) + 6 * th), 3 * th, 100);
    case 'expense': return r(-th, th, 50);
    case 'income': return r(0, 0.5 * th, 50);
    case 'hours': return r(-20, 20, 1);
    case 'mood': return r(-3, 3, 1);
    case 'feeling': return r(-4, 4, 1);
    case 'risk': return r(0.7, 1.5, 0.05);
    case 'job': return r(1, 12, 1);
    case 'flag': return r(0, 0, 1);
  }
}
export const MONTHS_RANGE = r(1, 24, 1);
export const REST_RANGE = r(0, 12, 1);
export const JOB_MULT_RANGE = r(0.3, 1.15, 0.05);
export const PROB_MAX = 0.6;
export const CUSTOM_FLAGS: StateFlag[] = ['living_with_parents', 'side_project', 'studying'];
/** Risks a player-written option may make likelier or rarer (the job pack marks these influenceable). */
export const RISK_LABEL: Record<string, string> = { layoff: '被裁员', promotion: '升职', headhunter: '猎头来电', health: '健康出问题' };
export const TIME_LABEL: Record<TimeKind, string> = { work: '工作', commute: '通勤', chore: '家务', learning: '学习', care: '照顾家人', search: '找工作', other: '其他事' };
export const FLAG_LABEL: Record<string, string> = { living_with_parents: '住在父母家', side_project: '做副业', studying: '在读书' };
export const TAG_LABEL: Record<EmotionTag, string> = {
  commute: '通勤', workload: '工作量', learning: '学东西', pride_status: '面子', comfort_space: '住得舒服', security: '安全感',
  family_proximity: '离家人近', team_people: '同事', unemployment: '没工作', other: '其他',
};
export const KIND_LABEL: Record<SimpleKind, string> = {
  salary: '工资变化', cash: '一次性花钱/进账', expense: '每月开销', income: '每月新收入', hours: '每周时间',
  mood: '心情起伏', feeling: '持续的感受', risk: '某件事的机会', flag: '生活状态', job: '离职再找工作',
};
/** Kinds offered by "+ 加一条" in the manual editor (6.18 step 6, plus job and flag for plans). */
export const MANUAL_KINDS: SimpleKind[] = ['salary', 'cash', 'expense', 'income', 'hours', 'mood', 'job', 'flag'];

const clampTo = (x: number, g: Range) => Math.min(g.max, Math.max(g.min, x));
const roundTo = (x: number, step: number) => Math.round(x / step) * step;

/** A fresh line for the manual editor. */
export function newBlock(kind: SimpleKind, v: LimitView): SimpleBlock {
  const th = takeHomeOf(v);
  const base = { kind, src: 'user' as const, months: 12 };
  switch (kind) {
    case 'salary': return { ...base, value: 0.9 };
    case 'cash': return { ...base, value: -roundTo(th, 100), months: undefined };
    case 'expense': return { ...base, value: roundTo(0.2 * th, 50) };
    case 'income': return { ...base, value: roundTo(0.2 * th, 50), successProb: 0.5 };
    case 'hours': return { ...base, value: 5, timeKind: 'other' };
    case 'mood': return { ...base, value: 1, months: undefined };
    case 'feeling': return { ...base, value: 1, tag: 'other', name: '自己的选择' };
    case 'risk': return { ...base, value: 0.9, riskId: 'layoff' };
    case 'flag': return { ...base, value: 0, flag: 'side_project' };
    case 'job': return { ...base, value: 3, months: 0, salaryMult: 1 };
  }
}

export interface ClampNoteCn { index: number; text: string }

/**
 * Pulls every value into the custom limits. Returns the clamped lines plus one Chinese note per
 * change; lines that can't be custom at all (unknown risk, pack-only flag) are dropped with a note.
 */
export function clampSimple(blocks: SimpleBlock[], v: LimitView): { blocks: SimpleBlock[]; notes: ClampNoteCn[] } {
  const out: SimpleBlock[] = [];
  const notes: ClampNoteCn[] = [];
  const th = takeHomeOf(v);
  const cashLo = -(Math.max(v.cash, 0) + 6 * th);
  const cashHi = 3 * th;
  let salaryProd = 1, cashPosSum = 0, cashNegSum = 0, expenseSum = 0, incomeSum = 0, hoursSum = 0, moodSum = 0, emoSum = 0;
  const riskProd = new Map<string, number>();

  blocks.forEach((b0, index) => {
    const b = { ...b0 };
    const g = limitsFor(b.kind, v);
    const note = (text: string) => notes.push({ index, text });
    if (out.length >= 12) { note('单次自定义最多 12 条效果，多余的已去掉'); return; }
    if (b.kind === 'risk' && !(b.riskId && b.riskId in RISK_LABEL)) { note(`“${b.riskId ?? '?'}”这件事的机会不能自己改，已去掉`); return; }
    if (b.kind === 'flag' && !(b.flag && CUSTOM_FLAGS.includes(b.flag))) { note(`状态“${b.flag ?? '?'}”不能自己设，已去掉`); return; }
    if (b.kind !== 'flag') {
      const raw = Number.isFinite(b.value) ? b.value : 0;
      let effRange = g;
      if (b.kind === 'salary') {
        const lo = Math.max(0.3, 0.3 / salaryProd), hi = Math.min(1.15, 1.15 / salaryProd);
        effRange = r(Math.min(lo, hi), Math.max(lo, hi), g.step);
      } else if (b.kind === 'cash') {
        effRange = r(Math.min(0, cashLo - cashNegSum), Math.max(0, cashHi - cashPosSum), g.step);
      } else if (b.kind === 'expense') {
        effRange = r(Math.min(0, -th - expenseSum), Math.max(0, th - expenseSum), g.step);
      } else if (b.kind === 'income') {
        effRange = r(0, Math.max(0, 0.5 * th - incomeSum), g.step);
      } else if (b.kind === 'hours') {
        effRange = r(Math.min(0, -20 - hoursSum), Math.max(0, 20 - hoursSum), g.step);
      } else if (b.kind === 'mood') {
        effRange = r(Math.min(0, -3 - moodSum), Math.max(0, 3 - moodSum), g.step);
      } else if (b.kind === 'feeling') {
        effRange = r(Math.min(0, -4 - emoSum), Math.max(0, 4 - emoSum), g.step);
      } else if (b.kind === 'risk' && b.riskId) {
        const cur = riskProd.get(b.riskId) ?? 1;
        const lo = Math.max(0.7, 0.7 / cur), hi = Math.min(1.5, 1.5 / cur);
        effRange = r(Math.min(lo, hi), Math.max(lo, hi), g.step);
      }
      const c = clampTo(raw, effRange);
      if (Math.abs(c - b.value) > 1e-9) note(`${KIND_LABEL[b.kind]}超出上限，从 ${fmtValue(b.kind, b.value)} 调到 ${fmtValue(b.kind, c)}`);
      b.value = c;
      if (b.kind === 'salary') salaryProd *= c;
      else if (b.kind === 'cash') { if (c >= 0) cashPosSum += c; else cashNegSum += c; }
      else if (b.kind === 'expense') expenseSum += c;
      else if (b.kind === 'income') incomeSum += c;
      else if (b.kind === 'hours') hoursSum += c;
      else if (b.kind === 'mood') moodSum += c;
      else if (b.kind === 'feeling') emoSum += c;
      else if (b.kind === 'risk' && b.riskId) riskProd.set(b.riskId, (riskProd.get(b.riskId) ?? 1) * c);
    }
    if (b.kind === 'job') {
      const rest = clampTo(Math.round(Number.isFinite(b.months ?? 0) ? (b.months ?? 0) : 0), REST_RANGE);
      if (rest !== (b.months ?? 0)) note(`休息时间调到 ${rest} 个月`);
      b.months = rest;
      const m = clampTo(Number.isFinite(b.salaryMult ?? 1) ? (b.salaryMult ?? 1) : 1, JOB_MULT_RANGE);
      if (Math.abs(m - (b.salaryMult ?? 1)) > 1e-9) note(`新工资调到原来的 ×${m.toFixed(2)}`);
      b.salaryMult = m;
      b.value = Math.round(b.value);
    } else if (b.kind !== 'cash' && b.kind !== 'mood') {
      const m0 = b.months ?? 24;
      const m = clampTo(Math.round(Number.isFinite(m0) ? m0 : 12), MONTHS_RANGE);
      if (m !== m0) note(`持续时间调到 ${m} 个月（自己加的效果最长 24 个月）`);
      b.months = m;
    }
    if (b.kind === 'income') {
      const p = b.successProb ?? PROB_MAX;
      const pc = clampTo(Number.isFinite(p) ? p : PROB_MAX, r(0, PROB_MAX, 0.05));
      if (pc !== p) note(`成功率调到 ${Math.round(pc * 100)}%（最高 60%）`);
      b.successProb = pc;
    }
    out.push(b);
  });
  return { blocks: out, notes };
}

/** Engine blocks for the simulation. Values are passed as fixed numbers (no ranges). */
export function toEffects(blocks: SimpleBlock[]): EffectBlock[] {
  return blocks.map((b): EffectBlock => {
    const n = (value: number) => ({ value, source: b.src });
    switch (b.kind) {
      case 'salary': return { kind: 'salary', multiplier: n(b.value), months: b.months };
      case 'cash': return { kind: 'cash', amount: n(b.value), category: 'one_off' };
      case 'expense': return { kind: 'expense', monthlyDelta: n(b.value), months: b.months, category: 'living' };
      case 'income': return { kind: 'income', monthlyAmount: n(b.value), months: b.months, successProb: b.successProb ?? PROB_MAX };
      case 'hours': return { kind: 'hours', timeKind: b.timeKind ?? 'other', deltaPerWeek: n(b.value), months: b.months };
      case 'mood': return { kind: 'moodShock', value: b.value };
      case 'feeling': return { kind: 'emotionItem', tag: b.tag ?? 'other', name: b.name || '自己的选择', score: n(b.value), months: b.months };
      case 'risk': return { kind: 'riskScale', riskId: b.riskId ?? '', factor: b.value, months: b.months };
      case 'flag': return { kind: 'flag', flag: b.flag ?? 'side_project', on: true, months: b.months };
      case 'job': return { kind: 'job', action: 'search', months: n(b.value), startDelay: b.months ?? 0, salaryMultiplier: n(b.salaryMult ?? 1) };
    }
  });
}

function fmtValue(kind: SimpleKind, x: number): string {
  switch (kind) {
    case 'salary': case 'risk': return `×${x.toFixed(2)}`;
    case 'cash': case 'expense': case 'income': return yen(x);
    case 'hours': return `${x} 小时`;
    case 'job': return `${x} 个月`;
    default: return `${x > 0 ? '+' : ''}${x}`;
  }
}

/** One plain Chinese line per block, written from the numbers (manual 6.18 step 4). */
export function describe(b: SimpleBlock): string {
  const dur = b.months ? `，持续 ${b.months} 个月` : '';
  switch (b.kind) {
    case 'salary': return `工资变成原来的 ${Math.round(b.value * 100)}%${dur}`;
    case 'cash': return b.value < 0 ? `一次性花掉 ${yen(-b.value)}` : `一次性进账 ${yen(b.value)}`;
    case 'expense': return b.value >= 0 ? `每月多花 ${yen(b.value)}${dur}` : `每月少花 ${yen(-b.value)}${dur}`;
    case 'income': return `每月多一份 ${yen(b.value)} 的收入（成功率 ${Math.round((b.successProb ?? PROB_MAX) * 100)}%）${dur}`;
    case 'hours': return `每周${TIME_LABEL[b.timeKind ?? 'other']}${b.value >= 0 ? '多' : '少'} ${Math.abs(b.value)} 小时${dur}`;
    case 'mood': return `心情${b.value >= 0 ? '好' : '差'}一阵子（${b.value > 0 ? '+' : ''}${b.value}）`;
    case 'feeling': return `「${b.name || '自己的选择'}」让你${b.value >= 0 ? '开心' : '难受'}（${b.value > 0 ? '+' : ''}${b.value}）${dur}`;
    case 'risk': return `${RISK_LABEL[b.riskId ?? ''] ?? b.riskId}的机会 ×${b.value.toFixed(2)}${dur}`;
    case 'flag': return `进入「${FLAG_LABEL[b.flag ?? ''] ?? b.flag}」状态${dur}`;
    case 'job': return `离开现在的工作，${b.months ? `先休 ${b.months} 个月，` : ''}再找 ${b.value} 个月工作，新工资约是原来的 ${Math.round((b.salaryMult ?? 1) * 100)}%`;
  }
}

/** StateView for limits and previews when only cash and take-home are known (planned events). */
export const viewFromLimits = (v: LimitView): StateView => ({ runway: 6, freeHours: 40, moodStat: 50, workAndCommuteHours: 50, employed: v.takeHome > 0, ...v });

/** Final check by the engine's own clamp. Returns effects, notes and rejections (should all be empty after clampSimple). */
export function engineClamp(blocks: SimpleBlock[], v: StateView): ReturnType<typeof clampCustom> {
  return clampCustom(toEffects(blocks), v, new Set(Object.keys(RISK_LABEL)));
}

// ---------- planned events (6.21) ----------

/**
 * Reads the month from a planned-event text, if it says one: "第18个月", "第2年", "明年", "两年后", "半年后".
 * Month 1 is the first month after the decision. Returns undefined when the text names no time.
 */
export function parsePlanMonth(text: string): number | undefined {
  const num = (s: string): number => {
    const d = Number(s);
    if (Number.isFinite(d)) return d;
    const map: Record<string, number> = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
    if (s === '十') return 10;
    if (s.startsWith('十')) return 10 + (map[s[1]] ?? 0);
    if (s.endsWith('十')) return (map[s[0]] ?? 0) * 10;
    if (s.length === 3 && s[1] === '十') return (map[s[0]] ?? 0) * 10 + (map[s[2]] ?? 0);
    return map[s] ?? NaN;
  };
  const valid = (v: number): number | undefined => (Number.isFinite(v) && v >= 1 ? Math.round(v) : undefined);
  const N = '(\\d+|[一两二三四五六七八九十]{1,3})';
  let m = text.match(new RegExp(`第\\s*${N}\\s*个?月`));
  if (m) return valid(num(m[1]));
  m = text.match(new RegExp(`${N}\\s*个月(后|以后|之后)`));
  if (m) return valid(num(m[1]) + 1);
  m = text.match(new RegExp(`第\\s*${N}\\s*年`));
  if (m) return valid((num(m[1]) - 1) * 12 + 1);
  m = text.match(new RegExp(`${N}\\s*年(后|以后|之后)`));
  if (m) return valid(num(m[1]) * 12 + 1);
  if (/半年(后|以后|之后)/.test(text)) return 7;
  if (/明年/.test(text)) return 13;
  if (/后年/.test(text)) return 25;
  return undefined;
}

/** Quick templates (6.21): no AI needed. All values are assumptions until researched (Q21). */
export interface PlanTemplate { id: string; label: string; text: string; blocks: (v: LimitView) => SimpleBlock[] }
const u = (b: Omit<SimpleBlock, 'src'>): SimpleBlock => ({ ...b, src: 'user' });
export const PLAN_TEMPLATES: PlanTemplate[] = [
  { id: 'baby', label: '👶 要孩子', text: '要孩子', blocks: () => [
    u({ kind: 'cash', value: -20000 }), u({ kind: 'expense', value: 3000, months: 24 }),
    u({ kind: 'hours', value: 15, timeKind: 'care', months: 24 }), u({ kind: 'mood', value: 2 })] },
  { id: 'car', label: '🚗 买车', text: '买车', blocks: () => [
    u({ kind: 'cash', value: -120000 }), u({ kind: 'expense', value: 1500, months: 24 }), u({ kind: 'mood', value: 1 })] },
  { id: 'wedding', label: '💍 结婚', text: '结婚', blocks: () => [u({ kind: 'cash', value: -80000 }), u({ kind: 'mood', value: 3 })] },
  { id: 'study', label: '🎓 读书深造', text: '辞职去读书', blocks: () => [
    u({ kind: 'job', value: 3, months: 12, salaryMult: 1.1 }), u({ kind: 'cash', value: -60000 }),
    u({ kind: 'flag', value: 0, flag: 'studying', months: 12 }), u({ kind: 'hours', value: 20, timeKind: 'learning', months: 12 })] },
  { id: 'contract', label: '📄 合同到期', text: '合同到期', blocks: () => [u({ kind: 'job', value: 3, months: 0, salaryMult: 1 })] },
];

/**
 * Cash and take-home a world will have at `month` on its typical run (players' choices auto-picked),
 * used only to set slider limits for planned events. Returns the tighter of several worlds.
 */
export function limitViewAt(scn: Scenario, content: Content, worldIdx: number[], month: number, runs: number[]): LimitView {
  let cash = Infinity, takeHome = Infinity;
  for (const wi of worldIdx) {
    const res = simulateWorld({ ...scn, plannedEvents: [] }, content, wi, { run: runs[wi] ?? 0, mode: 'path', record: true, autoMissing: true });
    const rec = res.months[Math.max(0, Math.min(month, res.months.length) - 1)];
    cash = Math.min(cash, month <= 0 || !rec ? res.series.cash[0] : rec.cash);
    takeHome = Math.min(takeHome, rec ? rec.takeHome : 0);
  }
  return { cash: Number.isFinite(cash) ? cash : 0, takeHome: Number.isFinite(takeHome) ? takeHome : 0 };
}
