// Pack 4: 自定义决定 (manual 7.7, 7.8). The player names 2–3 options and sets a few plain values per option;
// the templates in customTemplates.ts are pre-filled versions. Key moments are plain data; the scenario
// builder is at the bottom. Each option is one Employment (the main income) plus cash, time and emotion
// items, so no engine change is needed:
// - "no income for N months" = Employment.startsOut + a check-in key moment at N + 1 (C3 start / C4 search);
//   outKind says what those months are (rest / study: no work hours or commute; build: one's own thing, hours count),
// - stability = layoff hazard (+ income swings and the C1 "income stopped" card when unstable),
// - feeling = one lasting emotion item.
import type { AgeBand, CashItem, EmotionItem, KeyMomentDef, Num, Risk, Scenario, Session, Style, TimeItem, World } from '../../engine/types.ts';
import {
  BIRTH_COST, CHILD_CARE_HOURS, CHILD_COST, CHILD_DEDUCTION, COMMUTE_MIN, FEELING, FLEX_SI, LIVING, SAVINGS_BANDS, SAVINGS_BY_AGE,
  SI_DEFAULT, STABILITY, TRAIT_DEFAULTS, typicalRent, typicalSalary, type Feeling, type Ranged, type SavingsBand, type Stability, type Tier,
} from '../locale-cn.ts';
import { emotionDefaults, jobRisks } from './job.ts';
import { typicalTakeHome } from './housing.ts';
import type { CustomField, CustomWorldSpec, OutKind } from './customTemplates.ts';

export const CUSTOM_PACK_VERSION = 'custom-0.1';
const n = (value: number, min?: number, max?: number): Num => ({ value, min, max, source: 'template' });
const assumption = (label: string) => ({ kind: 'assumption' as const, label });

// ---------- Key moments ----------

export const CUSTOM_KEY_MOMENTS: Record<string, KeyMomentDef> = {
  C1: {
    id: 'C1', pack: 'custom', title: '收入断了', icon: 'box', heavy: true, priority: 10,
    story: '这条路的收入突然停了：生意做不下去，或者活儿没了。', trigger: { kind: 'risk', riskId: 'layoff' }, allowCustom: true,
    options: [
      { id: 'back_to_work', label: '回去上班', hint: '开始找一份普通工作：一般3个月左右（2–6个月），工资按你这个年龄的典型水平', riskLevel: 'low', tags: ['job_change'],
        effects: [{ kind: 'job', action: 'search', salaryRef: 'fallback', months: n(3, 2, 6), salaryMultiplier: n(1, 0.85, 1.1) }, { kind: 'moodShock', value: -1 }] },
      { id: 'retry', label: '歇3个月再来一次', hint: '3个月没收入，然后重新开始，收入约为之前的50%–110%', riskLevel: 'high',
        effects: [{ kind: 'job', action: 'start', startDelay: 3, salaryMultiplier: n(0.8, 0.5, 1.1), startCard: '重新开张' }, { kind: 'moodShock', value: -1 }] },
      { id: 'odd_jobs', label: '先接点零活', hint: '1个月内有收入，但只有典型工资的60%–80%', riskLevel: 'mid',
        effects: [{ kind: 'job', action: 'search', salaryRef: 'fallback', months: n(1), salaryMultiplier: n(0.7, 0.6, 0.8) },
          { kind: 'emotionItem', tag: 'other', name: '将就', score: n(-1.5), residual: 0.5, halfLifeMonths: 6 }] },
    ],
    auto: {
      cautious: [{ pick: 'back_to_work' }],
      balanced: [{ when: { runwayGte: 9 }, pick: 'retry' }, { pick: 'back_to_work' }],
      bold: [{ when: { runwayGte: 6 }, pick: 'retry' }, { pick: 'odd_jobs' }],
    },
  },
  C3: {
    id: 'C3', pack: 'custom', title: '该开始赚钱了', icon: 'calendar', priority: 8,
    story: '按计划，没有收入的日子到头了。', trigger: { kind: 'checkin', month: 7 }, allowCustom: true,
    options: [
      { id: 'go', label: '按计划开始', hint: '从这个月起开始有收入，按这条路设定的月收入算', riskLevel: 'mid', effects: [{ kind: 'job', action: 'start', startCard: '开始有收入' }] },
      { id: 'wait', label: '再等3个月', hint: '再晚3个月才有收入，这期间照样花钱；心情好一点', riskLevel: 'high',
        effects: [{ kind: 'keyMoment', id: 'C3', delay: 3 }, { kind: 'moodShock', value: 1 }] },
      { id: 'smaller', label: '先少赚点也行', hint: '马上开始，但收入只有计划的50%–90%', riskLevel: 'low',
        effects: [{ kind: 'job', action: 'start', salaryMultiplier: n(0.7, 0.5, 0.9), startCard: '开始有收入' }] },
    ],
    // Background futures follow the plan, so "x of 100" describes the option as written.
    auto: { cautious: [{ pick: 'go' }], balanced: [{ pick: 'go' }], bold: [{ pick: 'go' }] },
    variants: [{ when: { kinds: ['custom.startup.1'] }, title: '该开张了', story: '前期准备做得差不多了，该开张赚钱了。' }],
  },
  C4: {
    id: 'C4', pack: 'custom', title: '该找工作了', icon: 'calendar', priority: 8,
    story: '按计划，休息或读书的日子结束了，要开始找工作。', trigger: { kind: 'checkin', month: 7 }, allowCustom: true,
    options: [
      { id: 'search', label: '开始找工作', hint: '一般3个月左右找到（1–6个月），工资约为这条路月收入的85%–105%', riskLevel: 'mid',
        effects: [{ kind: 'job', action: 'search', months: n(3, 1, 6), salaryMultiplier: n(0.95, 0.85, 1.05) }] },
      { id: 'wait', label: '再歇3个月', hint: '再晚3个月才开始找，这期间照样花钱；心情好一点', riskLevel: 'high',
        effects: [{ kind: 'keyMoment', id: 'C4', delay: 3 }, { kind: 'moodShock', value: 1 }] },
      { id: 'quick', label: '降点要求快点上岗', hint: '1个月内上岗，工资只有这条路月收入的75%–90%', riskLevel: 'low',
        effects: [{ kind: 'job', action: 'search', months: n(1), salaryMultiplier: n(0.85, 0.75, 0.9) },
          { kind: 'emotionItem', tag: 'other', name: '将就', score: n(-1), residual: 0.5, halfLifeMonths: 6 }] },
    ],
    auto: { cautious: [{ pick: 'search' }], balanced: [{ pick: 'search' }], bold: [{ pick: 'search' }] },
    // D58: one story per situation instead of "休息或读书的日子结束了".
    variants: [
      { when: { kinds: ['custom.abroad.1'] }, story: '一年读完了，该回国找工作了。', options: { wait: { label: '再等3个月' } } },
      { when: { kinds: ['custom.reskill.1'] }, story: '课学完了，该开始找工作了。', options: { wait: { label: '再等3个月' } } },
      { when: { states: ['resting'] }, story: '按计划，休息的日子结束了，该开始找工作了。' },
      { when: { states: ['studying'] }, story: '按计划，学习的日子结束了，该开始找工作了。', options: { wait: { label: '再等3个月' } } },
      { when: { states: ['building'] }, story: '按计划，该开始找工作了。' },
    ],
  },
  C5: {
    id: 'C5', pack: 'custom', title: '自己干满一年了，接下来呢？', icon: 'calendar', priority: 7,
    story: '自己干满一年了。账本、口碑和精力都摆在眼前，接下来一年你想怎么走？', trigger: { kind: 'checkin', month: 12 }, requires: ['employed'], allowCustom: true,
    options: [
      { id: 'stay', label: '稳步经营', hint: '投入和收入照旧，继续把现有业务做稳', riskLevel: 'low', effects: [] },
      { id: 'expand', label: '加码推广冲一把', hint: '花¥2万做推广、未来半年每周多忙6小时；五成半机会收入涨25%，没冲起来就白花这笔钱', riskLevel: 'high',
        effects: [{ kind: 'cash', amount: n(-20000), category: 'one_off' }, { kind: 'hours', timeKind: 'work', deltaPerWeek: n(6), months: 6 },
          { kind: 'chance', prob: 0.55, then: [{ kind: 'salary', multiplier: n(1.25) }, { kind: 'moodShock', value: 2 }], else: [{ kind: 'moodShock', value: -1 }] }] },
      { id: 'lean', label: '收缩节奏保现金', hint: '每周少忙6小时、未来一年每月少花¥800，收入约少10%，轻松一点', riskLevel: 'mid',
        effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(-6) }, { kind: 'expense', monthlyDelta: n(-800), months: 12, category: 'living' },
          { kind: 'salary', multiplier: n(0.9) }, { kind: 'moodShock', value: 1 }] },
    ],
    auto: {
      cautious: [{ pick: 'stay' }],
      balanced: [{ when: { moodStatLt: 35 }, pick: 'lean' }, { pick: 'stay' }],
      bold: [{ when: { runwayGte: 6 }, pick: 'expand' }, { pick: 'stay' }],
    },
  },
};

// ---------- Scenario builder ----------

/** What the player typed or tapped for one option (everything else comes from the template or the table). */
export type CustomUserValues = Partial<Record<CustomField, number>> & { stability?: Stability; feeling?: Feeling; incomeKind?: 'gross' | 'net'; startKind?: 'start' | 'search';
  /** What the months without income are (rest / study / build). */
  outKind?: OutKind;
  /** Indexes of template extras the player switched off. */
  extrasOff?: number[] };

export interface CustomScenarioInput {
  id: string;
  title: string;
  sentence: string;
  templateId: string;
  ageBand: AgeBand;
  cityTier: Tier;
  savings: SavingsBand | 'skip';
  style: Style;
  session: Session;
  hasPartner?: boolean;
  horizonYears: number;
  masterSeed: number;
  startCalendarMonth: number;
  now: string;
  worlds: Array<{ spec: CustomWorldSpec; user: CustomUserValues }>;
}

export const FIELD_LABEL: Record<CustomField, string> = {
  income: '月收入', hours: '每周工作', commute: '单程通勤', housing: '每月住房', living: '每月生活费', oneOff: '一开始一次性', startAfter: '几个月后才有收入',
};
const FIELD_UNIT: Record<CustomField, string> = { income: '元', hours: '小时', commute: '分钟', housing: '元', living: '元', oneOff: '元', startAfter: '个月' };
const SPECIAL_DEDUCTION = 1500; // same default as the job pack

const tt = (r: Ranged, factor = 1): Num => ({ value: Math.round(r.value * factor), min: Math.round(r.min * factor), max: Math.round(r.max * factor), source: 'typical_table', note: `${r.status}: ${r.note}` });

/** Monthly gross that gives this take-home (五险一金 at the default rates, yearly average IIT). */
export function grossFromNet(net: number): number {
  if (net <= 0) return 0;
  let lo = net, hi = net * 2.5;
  while (typicalTakeHome(hi, SPECIAL_DEDUCTION) < net && hi < net * 10) hi *= 2;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (typicalTakeHome(mid, SPECIAL_DEDUCTION) < net) lo = mid; else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

/** Resolves one plain field: the player's value, else the template's, else the typical table. */
function field(f: CustomField, spec: CustomWorldSpec, user: CustomUserValues, typical: () => Num): Num {
  const u = user[f];
  if (u !== undefined) return { value: u, source: 'user', quote: `自定义：${FIELD_LABEL[f]}${u}${FIELD_UNIT[f]}` };
  const s = spec[f];
  if (s !== undefined) return { value: s, source: 'template', note: spec.notes?.[f] ?? '模板默认' };
  return typical();
}

function extraNum(amount: number | undefined, ref: string | undefined, tier: Tier): Num {
  if (ref === 'flexSI') return tt(FLEX_SI[tier]);
  if (ref === 'childCost') return tt(CHILD_COST[tier]);
  if (ref === 'birthCost') return tt(BIRTH_COST);
  if (ref === 'childCare') return tt(CHILD_CARE_HOURS);
  return { value: amount ?? 0, source: 'template' };
}

function buildWorld(inp: CustomScenarioInput, spec: CustomWorldSpec, user: CustomUserValues, i: number): World {
  const id = String.fromCharCode(97 + i);
  const tier = spec.tier ?? inp.cityTier;
  const H = inp.horizonYears * 12;
  const stability: Stability = user.stability ?? spec.stability ?? 'normal';
  const st = STABILITY[stability];
  const feeling: Feeling = user.feeling ?? spec.feeling ?? 'neutral';
  const trait = st.trait;
  const d = TRAIT_DEFAULTS[trait];
  const salaryRow = typicalSalary(tier, inp.ageBand);

  // Income (gross; a take-home figure is converted). Unstable incomes are drawn from a wide range in every future.
  let income: Num;
  if (user.income !== undefined) {
    const net = user.incomeKind === 'net';
    const gross = net ? grossFromNet(user.income) : user.income;
    income = { value: gross, source: 'user', quote: `自定义：月收入${user.income}元（${net ? '到手' : '税前'}）`, note: net ? `到手 ¥${user.income} ≈ 税前 ¥${gross}（按默认五险一金和个税推算）` : undefined };
  } else if (spec.income !== undefined || spec.incomeFactor !== undefined) {
    const v = spec.income ?? Math.round((salaryRow.value * (spec.incomeFactor ?? 1)) / 100) * 100;
    income = { value: v, min: Math.round(v * st.spread[0]), max: Math.round(v * st.spread[1]), source: 'template', note: spec.notes?.income ?? '模板默认' };
  } else {
    income = tt(salaryRow);
  }
  if (stability === 'unstable' && income.value > 0) {
    income = { ...income, min: Math.round(income.value * st.spread[0]), max: Math.round(income.value * st.spread[1]), note: `${income.note ? income.note + '；' : ''}收入不稳定：每种未来在30%–250%之间抽` };
  }
  const hours = field('hours', spec, user, () => ({ value: d.hours[1], min: d.hours[0], max: d.hours[2], source: 'typical_table', note: `${d.status}: ${d.note}` }));
  const commute = field('commute', spec, user, () => tt(COMMUTE_MIN[tier]));
  const housing = field('housing', spec, user, () => tt(typicalRent(tier, inp.ageBand, inp.hasPartner)));
  const living = field('living', spec, user, () => tt(LIVING[tier]));
  const oneOff = field('oneOff', spec, user, () => ({ value: 0, source: 'template', note: '没有一次性花费' }));
  const startAfter = Math.max(0, Math.round(field('startAfter', spec, user, () => ({ value: 0, source: 'template' })).value));
  const noIncome = income.value <= 0;
  const startsLater = !noIncome && startAfter > 0 && startAfter < H;
  const homeFrom = spec.homeCostsFrom ?? 1;
  const startKind = user.startKind ?? spec.startKind ?? 'start';
  // A world with no income at all keeps its unpaid hours as a time item, so its months out are 'rest'.
  const outKind: OutKind = noIncome ? 'rest' : user.outKind ?? spec.outKind ?? (startKind === 'start' ? 'build' : 'rest');

  const expenses: CashItem[] = [
    { id: 'rent', name: '住房', amount: housing, frequency: 'monthly', start: homeFrom, growthPctPerYear: n(0, -0.03, 0.03), category: 'rent' },
    { id: 'living', name: '生活费', amount: living, frequency: 'monthly', start: homeFrom, growthPctPerYear: n(0.01), category: 'living', discretionary: true },
  ];
  const incomes: CashItem[] = [];
  if (oneOff.value < 0) expenses.push({ id: 'oneoff', name: '一次性花费', amount: { ...oneOff, value: -oneOff.value }, frequency: 'once', start: 1, category: 'one_off', planned: true });
  if (oneOff.value > 0) incomes.push({ id: 'oneoff', name: '一次性收入', amount: oneOff, frequency: 'once', start: 1, category: 'one_off' });
  const timeItems: TimeItem[] = [];
  const emotions: EmotionItem[] = emotionDefaults({ id, traits: [], isNewJob: !!spec.newJob }, noIncome ? 0 : hours.value, noIncome ? 0 : commute.value);
  // Unpaid hours (e.g. a world with no income that still works or cares).
  if (noIncome && hours.value > 0) timeItems.push({ id: 'unpaid', name: '投入的时间', hoursPerWeek: hours, kind: 'other', start: 1 });
  const fl = FEELING[feeling];
  if (fl.score !== 0) {
    emotions.push({ id: `${id}:feeling`, name: `感觉${fl.label}`, tag: 'other',
      score: user.feeling ? { value: fl.score, source: 'user', quote: `自定义：感觉${fl.label}` } : { value: fl.score, source: 'template', note: spec.notes?.feeling ?? fl.note },
      residual: fl.residual, halfLifeMonths: fl.halfLifeMonths, start: 1 });
  }
  let children = 0;
  (spec.extras ?? []).forEach((x, k) => {
    if (user.extrasOff?.includes(k)) return;
    const xid = `x${k}`;
    // Adapt end-of-horizon car resale value when the player changes horizonYears (3y / 5y / 10y).
    const isCarResale = inp.templateId === 'car' && x.once && x.kind === 'income' && x.from === 60;
    const from = isCarResale ? H : (x.from ?? 1);
    if (from > H) return;
    const note = x.note;
    if (x.kind === 'cost' || x.kind === 'income') {
      const base = extraNum(x.amount, x.ref, tier);
      const resaleFactor = isCarResale ? (H <= 36 ? 1.375 : H >= 120 ? 0.375 : 1) : 1;
      const f = (x.share ?? 1) * resaleFactor;
      const r = (v: number | undefined) => (v === undefined ? undefined : Math.round(v * f));
      const amount: Num = { value: r(base.value)!, min: r(base.min), max: r(base.max), source: 'template', note };
      const item: CashItem = { id: xid, name: x.name, amount, frequency: x.once ? 'once' : 'monthly', start: from, end: x.to, category: x.kind === 'cost' ? (x.once ? 'one_off' : 'living') : 'other_income' };
      // Paid only while not in work; a world that is in work from month 1 has no such months.
      if (x.whileOut) { if (!startsLater && !noIncome) return; item.whileOut = true; }
      if (x.ref === 'childCost') children++;
      (x.kind === 'cost' ? expenses : incomes).push(item);
    } else if (x.kind === 'time') {
      timeItems.push({ id: xid, name: x.name, hoursPerWeek: { ...extraNum(x.hours, x.ref, tier), source: 'template', note }, kind: x.timeKind ?? 'other', start: from, end: x.to });
    } else {
      emotions.push({ id: `${id}:${xid}`, name: x.name, tag: x.tag ?? 'other', score: { value: x.score ?? 0, source: 'template', note },
        residual: x.residual ?? 0.5, halfLifeMonths: x.halfLifeMonths ?? 6, start: from, end: x.to });
    }
  });

  // Risks: the shared job catalogue with the layoff rate set by stability.
  const lossNum: Num = { value: st.loss[1], min: st.loss[0], max: st.loss[2], source: user.stability ? 'user' : 'template', note: `${st.label}：${st.note}`,
    quote: user.stability ? `自定义：收入${st.label}` : undefined };
  const risks: Risk[] = jobRisks([trait], false, 0)
    .filter((r) => r.id !== 'relocate' && !(stability === 'unstable' && (r.id === 'promotion' || r.id === 'headhunter')))
    .map((r) => {
      if (r.id !== 'layoff') return r;
      const base = { ...r, probPerYear: lossNum, baseRate: assumption(`${Math.round(st.loss[1] * 100)}%/年 (假设，按「${st.label}」)`) };
      if (stability !== 'unstable') return base;
      return { ...base, name: '收入断了', keyMoment: 'C1', card: { title: '收入断了', kind: 'risk' as const }, chains: [],
        effects: [{ kind: 'job' as const, action: 'unemployed' as const }, { kind: 'moodShock' as const, value: -4 }] };
    });
  if (st.swing > 0) {
    risks.push({ id: 'income_swing', catalogId: 'income_swing', name: '收入下滑', probPerYear: n(st.swing), requiresEmployed: true, cooldownMonths: 6, durationMonths: 4,
      effects: [{ kind: 'salary', multiplier: n(0.6, 0.4, 0.8), months: 4 }, { kind: 'moodShock', value: -2 }], severity: { lossMonthsOfTakeHome: 1.6 },
      card: { title: '收入下滑', kind: 'risk' }, baseRate: assumption(`${Math.round(st.swing * 100)}%/年 (假设)`) });
    risks.push({ id: 'income_jump', catalogId: 'income_jump', name: '收入大涨', probPerYear: n(0.12), requiresEmployed: true, fromMonth: 6, cooldownMonths: 12,
      effects: [{ kind: 'salary', multiplier: n(1.25, 1.1, 1.6) }, { kind: 'moodShock', value: 3 }], severity: {},
      card: { title: '收入大涨', kind: 'boost' }, baseRate: assumption('12%/年 (假设)') });
  }

  const yearlyKm = stability === 'unstable' ? 'C5' : 'KS3';
  const keyMoments = ['KS2', yearlyKm, 'J5'];
  const checkinMonths: Record<string, number> = {};
  if (startsLater) {
    const km = startKind === 'search' ? 'C4' : 'C3';
    keyMoments.push(km);
    checkinMonths[km] = startAfter + 1;
    // "干满一年了" one year after the income starts (a search takes about 3 months), not at month 12.
    const y1 = startAfter + 12 + (startKind === 'search' ? 3 : 0);
    if (y1 <= H) checkinMonths[yearlyKm] = y1; else keyMoments.splice(keyMoments.indexOf(yearlyKm), 1);
  }
  return {
    id, name: spec.name, color: id, traits: [trait, 'custom'],
    employment: {
      grossMonthly: income,
      // A typed income is taken as all there is (12 months). A job paid at the typical or template rate gets the
      // usual year-end bonus months like the job pack; an unstable income (own business) has none.
      monthsPerYear: user.income !== undefined || stability === 'unstable'
        ? { value: 12, source: 'template', note: '自定义：月收入按一年12个月算' }
        : { value: d.mpy[1], min: d.mpy[0], max: d.mpy[2], source: 'typical_table', note: `${d.status}: 含年终奖（${d.note}）` },
      bonusMonth: 2,
      raisePctPerYear: spec.raisePct !== undefined ? { value: spec.raisePct, source: 'template', note: spec.notes?.raisePct ?? '模板默认' }
        : { value: d.raise[1], min: d.raise[0], max: d.raise[2], source: 'typical_table', note: `${d.status}: ${d.note}` },
      raiseMonth: 4,
      workHoursPerWeek: hours,
      commuteMinutesOneWay: commute,
      workDaysPerWeek: 5,
      commuteCostMonthly: spec.commuteCost !== undefined && user.commute === undefined
        ? { value: spec.commuteCost, source: 'template', note: spec.notes?.commute ?? '模板默认' }
        : { value: Math.round(commute.value * 12), source: 'derived' },
      tenureMonths: startsLater || noIncome || spec.newJob ? 0 : 12,
      startsOut: noIncome || startsLater,
      outKind,
      probationMonths: 0,
      siRates: SI_DEFAULT,
      employerHousingFundRate: SI_DEFAULT.housingFund,
      specialDeductionsMonthly: SPECIAL_DEDUCTION + children * CHILD_DEDUCTION.value,
      bonusTaxMode: 'separate',
    },
    incomes, expenses, timeItems, emotions, risks, keyMoments, checkinMonths,
    salaryRefs: { fallback: tt(salaryRow) },
  };
}

export function buildCustomScenario(inp: CustomScenarioInput): Scenario {
  const savings: Num = inp.savings === 'skip'
    ? tt(SAVINGS_BY_AGE[inp.ageBand])
    : { ...SAVINGS_BANDS[inp.savings], source: 'user', note: `你选的：${SAVINGS_BANDS[inp.savings].label}` };
  return {
    id: inp.id, schemaVersion: 1, createdAt: inp.now, updatedAt: inp.now,
    title: inp.title, sentence: inp.sentence, pack: 'custom', packVersion: `${CUSTOM_PACK_VERSION}:${inp.templateId}`,
    locale: 'cn', localeVersion: 'cn-2026.11', currency: 'CNY',
    startCalendarMonth: inp.startCalendarMonth, horizonMonths: inp.horizonYears * 12, masterSeed: inp.masterSeed, runs: 500,
    style: inp.style, session: inp.session,
    profile: { ageBand: inp.ageBand, cityTier: inp.cityTier, hasPartner: inp.hasPartner },
    baseline: {
      savings, sleepHoursPerWeek: 56, choreHoursPerWeek: 14, moodBaseline: 0,
      cashYield: { value: 0.015, source: 'research_default', note: '现金理财年化估算（待核实）' }, debtRate: 0.18,
    },
    weights: { money: 0.25, time: 0.25, risk: 0.25, emotion: 0.25 },
    plannedEvents: [],
    options: inp.worlds.slice(0, 3).map((w, i) => buildWorld(inp, w.spec, w.user, i)),
  };
}
