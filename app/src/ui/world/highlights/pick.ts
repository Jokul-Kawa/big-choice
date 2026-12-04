// Highlight scenes (2026-11-24 drafts, app/scene-drafts): which short cut-away a world plays in a month, with
// the real numbers of that month. Pure TS, no three.js and no DOM, so it can be unit-tested and lives in the
// main bundle; the drawing is in scenes.ts (lazy chunk).
//
// Every number in the params comes from the engine's month records, the pending key moment, or the scenario's
// own inputs (e.g. the loan term). When a number isn't available, the param is left out and the scene drops
// the element it drives.
//
// Per-year cap (HIGHLIGHT_CAP = 3 per world per year of the run, year-end included) is decided online, month by
// month, from the months already lived: a month's choice never depends on later months, so rewinding, replaying
// or deciding a key moment never changes the scenes before it. Rules (see planHighlights):
//  - the year-end recap always keeps its slot (when that 12-month mark is inside the horizon);
//  - tier A (heavy scenes, scenes tied to a key moment the player paused at, exam results, getting the keys)
//    may use every other slot;
//  - tier C (the rest) gets at most one slot a year and only while a slot stays free for a tier-A scene.
import type { MonthRecord, PendingKeyMoment } from '../../../engine/sim.ts';
import type { EffectBlock, Num, World } from '../../../engine/types.ts';
import { CONTENT } from '../../../content/index.ts';

export type SceneId = 'bonus' | 'promo' | 'overtime' | 'layoff' | 'move' | 'keys' | 'pricedrop' | 'exam' | 'hometown' | 'sidejob' | 'health' | 'trip' | 'newyear' | 'startup' | 'abroad' | 'baby';

export interface SceneParams {
  /** Red envelopes = amount; jar level = months of spending in the bank (engine runway); hop height = mood. */
  bonus: { amount: number; kind: 'bonus' | 'scholarship' | 'raise'; runwayMonths: number; mood: number };
  /** Floors climbed = raise in percent (1 floor = 1%). */
  promo: { raisePct: number };
  /** Clock speed and coffee cups = weekly work hours. */
  overtime: { workHours: number };
  /** Lit street lamps = months the savings last (engine runway); rain and walking pace = mood. */
  layoff: { runwayMonths: number; mood: number };
  /** New home size vs old = rent ratio; boxes = moving cost. */
  move: { rentBefore?: number; rentAfter: number; movingCost?: number; fromOwned: boolean };
  /** Stepping stones = loan years; caption = down payment and monthly payment. */
  keys: { price: number; downPayment: number; monthlyPayment?: number; years: number };
  /**
   * Bars = the home's value month by month (since buying when `sinceBuy`, else the last 24 months; at most 24 bars);
   * sink depth = drop; caption = paper loss. `atLeast` = only the engine's 15% threshold is known.
   */
  pricedrop: { dropPct: number; bookLoss?: number; history: number[]; sinceBuy: boolean; atLeast?: boolean };
  /** Gold lamps = pass chance of this stage out of 100 (engine probability); own lamp = this result. */
  exam: { stage: string; passed: boolean; passOutOf100: number };
  /** Lanterns = money the family put in (help only). */
  hometown: { kind: 'need' | 'help' | 'home' | 'parents'; amount?: number };
  /** Stall lights = extra hours a week; customers = monthly income. */
  sidejob: { monthlyIncome: number; hoursPerWeek?: number };
  /** Calendar pages = months the treatment lasts; window brightness = mood; caption = cost. */
  health: { cost: number; months?: number; mood: number; short: boolean };
  trip: { cost: number };
  /** Firework count = months that went all right (mood word 平平静静 or better, mood > −1.5); size = savings change; lanterns = the year ends at 春节. */
  newyear: { year: number; saved: number; goodMonths: number; spring: boolean; /** this year's 12 months in order: went all right (mood > GOOD_MOOD)? */ good?: boolean[]; /** their calendar months (1–12) */ cal?: number[] };
  /** Storefront opening / ribbon-cutting: monthlyIncome drives customer count and caption. */
  startup: { monthlyIncome: number; reopen?: boolean };
  /** Airport takeoff for studying abroad or relocating to a new city. */
  abroad: { kind: 'abroad' | 'relocate'; tuition?: number };
  /** Welcoming a baby in the sunlit garden: cost = one-off birth/prep spend when known. */
  baby: { cost?: number };
}

export type Tier = 'A' | 'C' | 'Y';
type Variant = { [K in SceneId]: { scene: K; params: SceneParams[K] } }[SceneId];
export type Highlight = Variant & {
  /** Month the scene belongs to. */
  t: number;
  title: string;
  tier: Tier;
  heavy: boolean;
  priority: number;
  /** Tied to a key moment the player paused at in month t. */
  linked: boolean;
  /** Played before the key-moment card (from the pending key moment, while the clock is at t − 1). */
  preCard: boolean;
};

export interface SceneMeta { group: '好事' | '转折' | '难关' | '节点'; title: string; dur: number; heavy?: boolean }
/** Scene facts shared by the picker and the player (durations in seconds at speed 1). */
export const SCENE_META: Record<SceneId, SceneMeta> = {
  bonus: { group: '好事', title: '年终奖到手', dur: 7 },
  promo: { group: '好事', title: '升职加薪', dur: 7 },
  overtime: { group: '转折', title: '加班季', dur: 7 },
  layoff: { group: '难关', title: '被裁员', dur: 8, heavy: true },
  move: { group: '转折', title: '搬家', dur: 7 },
  keys: { group: '转折', title: '拿到钥匙', dur: 8 },
  pricedrop: { group: '难关', title: '房价跌了', dur: 7, heavy: true },
  exam: { group: '节点', title: '出成绩', dur: 8 },
  hometown: { group: '节点', title: '回老家', dur: 8 },
  sidejob: { group: '好事', title: '副业开张', dur: 8 },
  health: { group: '难关', title: '生病住院', dur: 8, heavy: true },
  trip: { group: '好事', title: '毕业旅行', dur: 7 },
  newyear: { group: '节点', title: '年终回顾', dur: 8 },
  startup: { group: '好事', title: '开张大吉', dur: 7 },
  abroad: { group: '转折', title: '出国启程', dur: 7 },
  baby: { group: '节点', title: '迎来新成员', dur: 7 },
};
/** Short version (a cold, a follow-up visit). */
export const SHORT_DUR = 4;
export const HIGHLIGHT_CAP = 3;
/** A month "went all right": the UI's mood word is 平平静静 or better (content/copy.ts moodWord). */
export const GOOD_MOOD = -1.5;

export const sceneDuration = (h: Highlight): number => (h.scene === 'health' && h.params.short ? SHORT_DUR : SCENE_META[h.scene].dur);

// ---------- helpers ----------

const sumCat = (r: MonthRecord, cat: string) => r.ledger.reduce((s, l) => (l.cat === cat ? s + l.amount : s), 0);
const sumId = (r: MonthRecord, pred: (id: string) => boolean, cat?: string) =>
  r.ledger.reduce((s, l) => (pred(l.id) && (!cat || l.cat === cat) ? s + l.amount : s), 0);
const moodOfStat = (stat: number) => stat / 5 - 10; // stats.mood = (mood + 10) × 5 (sim.ts step 14)
const fixed = (n: Num | undefined) => (n && n.min === undefined && n.max === undefined ? n.value : undefined);
const hoursOf = (blocks: EffectBlock[] | undefined): number | undefined => {
  for (const b of blocks ?? []) if (b.kind === 'hours') return fixed(b.deltaPerWeek);
  return undefined;
};
const optionEffects = (kmId: string, optionId: string) => CONTENT.keyMoments[kmId]?.options.find((o) => o.id === optionId)?.effects;

/** Key moments whose scene shows what triggered them, so it plays before the card. */
const PRE_CARD: Record<string, SceneId> = {
  J2: 'layoff', H5: 'layoff', C1: 'layoff',
  KS4: 'health',
  H1: 'pricedrop',
  S1: 'exam', S2: 'exam', S3: 'exam',
  KS1: 'hometown', S8: 'hometown', H8: 'hometown',
  H3: 'bonus',
};
const LAYOFF_TITLE: Record<string, string> = { J2: '被裁员', H5: '背着房贷失业了', C1: '收入断了', layoff: '被裁员', probation_fail: '试用期没过', 'bad:layoff': '被裁员' };

/** Side-job income sources: ledger ids of incomes started by these options or risks. */
const SIDE_SOURCES: Array<{ prefix: string; hours: () => number | undefined }> = [
  { prefix: 'km:J8:take', hours: () => hoursOf(optionEffects('J8', 'take')) },
  { prefix: 'km:J8:try_light', hours: () => hoursOf(optionEffects('J8', 'try_light')) },
  { prefix: 'km:J5:planb', hours: () => hoursOf(optionEffects('J5', 'planb')) },
];

function make<K extends SceneId>(scene: K, params: SceneParams[K], t: number, o: { title?: string; linked?: boolean; preCard?: boolean; tierA?: boolean; priority: number; heavy?: boolean }): Highlight {
  const heavy = o.heavy ?? !!SCENE_META[scene].heavy;
  const linked = !!o.linked;
  return {
    scene, params, t, title: o.title ?? SCENE_META[scene].title, heavy, linked, preCard: !!o.preCard,
    tier: heavy || linked || o.tierA ? 'A' : 'C', priority: o.priority + (linked ? 100 : 0),
  } as Highlight;
}

// ---------- per-scene readers (record mode) ----------

function layoffFrom(rec: MonthRecord, id: string, t: number, linked: boolean): Highlight {
  return make('layoff', { runwayMonths: rec.runway, mood: rec.mood }, t, { title: LAYOFF_TITLE[id] ?? '被裁员', linked, priority: 90 });
}

function healthFrom(rec: MonthRecord, world: World, cost: number, t: number, linked: boolean, short: boolean, title: string): Highlight {
  const months = short ? undefined : world.risks.find((r) => r.catalogId === 'health')?.durationMonths;
  return make('health', { cost, months, mood: rec.mood, short }, t, { title, linked, priority: short ? 15 : 85, heavy: !short });
}

/** The home's value in every owned month of the current purchase up to month `upTo`, thinned to at most 24 bars (first and last kept). */
function sinceBuy(months: MonthRecord[], upTo: number): number[] {
  const vals: number[] = [];
  for (let i = upTo; i >= 1; i--) { const h = months[i - 1]?.housing; if (!h?.owns || !h.homeValue) break; vals.unshift(h.homeValue); }
  if (vals.length <= 24) return vals;
  return Array.from({ length: 24 }, (_, k) => vals[Math.round((k * (vals.length - 1)) / 23)]);
}
const recent = (months: MonthRecord[], upTo: number) => months.slice(Math.max(0, upTo - 24), upTo).map((m) => m.housing?.homeValue ?? 0).filter((v) => v > 0);

function priceDropFrom(months: MonthRecord[], t: number, linked: boolean): Highlight | null {
  const rec = months[t - 1], prev = months[t - 2];
  if (linked) {
    // H1: drop since purchase. If the home was sold this month (homeValue 0), use last month's value.
    const h = rec.housing?.owns ? rec.housing : prev?.housing;
    if (!h || !h.purchasePrice || !h.homeValue) return null;
    const drop = 1 - h.homeValue / h.purchasePrice;
    const history = sinceBuy(months, rec.housing?.owns ? t : t - 1);
    return make('pricedrop', { dropPct: drop, bookLoss: h.purchasePrice - h.homeValue, history, sinceBuy: true }, t, { title: '房价跌了', linked, priority: 88 });
  }
  if (!rec.housing?.owns || !prev?.housing?.owns || !prev.housing.homeValue) return null;
  const drop = 1 - rec.housing.homeValue / prev.housing.homeValue;
  if (drop <= 0) return null;
  return make('pricedrop', { dropPct: drop, bookLoss: prev.housing.homeValue - rec.housing.homeValue, history: recent(months, t), sinceBuy: false }, t, { title: '房价跌了', priority: 80 });
}

function bonusFrom(rec: MonthRecord, t: number, linked: boolean): Highlight | null {
  const amount = sumCat(rec, 'bonus');
  if (amount <= 0) return null;
  return make('bonus', { amount, kind: 'bonus', runwayMonths: rec.runway, mood: rec.mood }, t, { title: '年终奖到手', linked, priority: 40 });
}

function examFrom(rec: MonthRecord, t: number, linked: boolean): Highlight | null {
  const ev = rec.events.find((e) => e.id.startsWith('exam:') && e.prob !== undefined);
  if (!ev) return null;
  const passed = ev.kind === 'boost';
  const stage = ev.title.replace(/（.*$/, '').replace(/(通过|没过)$/, '');
  return make('exam', { stage, passed, passOutOf100: Math.round(ev.prob! * 100) }, t, { title: `出成绩 · ${stage}`, linked, tierA: true, priority: 82, heavy: false });
}

function moveFrom(months: MonthRecord[], t: number, linked: boolean): Highlight | null {
  const rec = months[t - 1], prev = months[t - 2];
  const moving = -sumCat(rec, 'moving');
  if (!rec.housing || rec.housing.owns || moving <= 0 || sumCat(rec, 'home_price') !== 0) return null;
  const fromOwned = !!prev?.housing?.owns;
  const rentBefore = prev?.housing && !fromOwned ? prev.housing.rent : undefined;
  return make('move', { rentBefore: rentBefore || undefined, rentAfter: rec.housing.rent, movingCost: moving, fromOwned }, t,
    { title: fromOwned ? '卖了房，搬去租房' : '搬家', linked, priority: 38 });
}

function keysFrom(months: MonthRecord[], world: World, t: number, linked: boolean): Highlight | null {
  const rec = months[t - 1];
  const ev = rec.events.find((e) => e.id === 'bought');
  if (!ev || !world.housing) return null;
  const price = -sumCat(rec, 'home_price');
  const downPayment = price - sumCat(rec, 'loan_draw');
  const next = months[t]?.housing;
  return make('keys', { price, downPayment, monthlyPayment: next?.owns && next.payment > 0 ? next.payment : undefined, years: Math.round(world.housing.termMonths / 12) }, t,
    { title: '拿到钥匙', linked, tierA: true, priority: 84 });
}

function promoFrom(months: MonthRecord[], t: number, linked: boolean, title = '升职加薪'): Highlight | null {
  const rec = months[t - 1], prev = months[t - 2];
  const now = sumCat(rec, 'salary'), before = prev ? sumCat(prev, 'salary') : 0;
  if (now <= 0 || before <= 0) return null;
  const pct = (now / before - 1) * 100;
  if (pct < 0.5) return null;
  return make('promo', { raisePct: pct }, t, { title, linked, priority: 45 });
}

function sideJobFrom(months: MonthRecord[], world: World, t: number): Highlight | null {
  const rec = months[t - 1], prev = months[t - 2];
  const income = (r: MonthRecord | undefined, pred: (id: string) => boolean) => (r ? sumId(r, pred, 'other_income') : 0);
  for (const s of SIDE_SOURCES) {
    const pred = (id: string) => id.startsWith(s.prefix);
    const now = income(rec, pred);
    if (now > 0 && income(prev, pred) <= 0) return make('sidejob', { monthlyIncome: now, hoursPerWeek: s.hours() }, t, { priority: 35 });
  }
  // Study pack: a part-time job (risk 'part_time', income starts the same month).
  if (rec.events.some((e) => e.id === 'part_time')) {
    const now = income(rec, (id) => id.startsWith('risk:part_time'));
    const risk = world.risks.find((r) => r.id === 'part_time');
    if (now > 0) return make('sidejob', { monthlyIncome: now, hoursPerWeek: hoursOf(risk?.effects) }, t, { title: '找了份兼职', priority: 35 });
  }
  // Custom pack ("下班搞副业" template): the side-job income item's first month.
  for (const inc of world.incomes) {
    if (!/副业|兼职/.test(inc.name) || inc.frequency !== 'monthly') continue;
    const pred = (id: string) => id === inc.id;
    const now = income(rec, pred);
    if (now > 0 && income(prev, pred) <= 0) {
      const ti = world.timeItems.find((x) => /副业|兼职/.test(x.name));
      return make('sidejob', { monthlyIncome: now, hoursPerWeek: fixed(ti?.hoursPerWeek) }, t, { priority: 35 });
    }
  }
  return null;
}

/** Engine card amount, or the ledger lines of a chain (chain:<catalogId>:<rule>). */
const chainCash = (rec: MonthRecord, key: string) => sumId(rec, (id) => id.startsWith(key));

// ---------- the month's scene ----------

/** The scene tied to a key moment decided (or auto-picked after a pause) in month t, from the month record. */
function linkedFrom(world: World, months: MonthRecord[], t: number): Highlight | null {
  const rec = months[t - 1];
  const km = rec.keyMoment;
  if (!km || km.capped) return null;
  const id = km.id, opt = km.optionId;
  switch (PRE_CARD[id]) {
    case 'layoff': return layoffFrom(rec, id, t, true);
    case 'health': {
      const ev = rec.events.find((e) => e.id === 'health' || e.id === 'bad:health');
      return ev?.amount ? healthFrom(rec, world, ev.amount, t, true, false, '生病住院') : null;
    }
    case 'pricedrop': return priceDropFrom(months, t, true);
    case 'exam': return examFrom(rec, t, true);
    case 'hometown': {
      const ev = rec.events.find((e) => e.id === 'family_need' || e.id === 'bad:family_need');
      if (id === 'KS1') return make('hometown', { kind: 'need', amount: ev?.amount }, t, { title: '家里用钱', linked: true, priority: 70 });
      if (id === 'S8') return make('hometown', { kind: 'home' }, t, { title: '家里让回老家', linked: true, priority: 70 });
      return make('hometown', { kind: 'parents' }, t, { title: '爸妈要出钱', linked: true, priority: 70 });
    }
    case 'bonus': return bonusFrom(rec, t, true);
  }
  // Outcome scenes: the choice itself is the big moment (played after the card).
  if (id === 'J3' && (opt === 'accept' || opt === 'smaller')) return promoFrom(months, t, true);
  if (id === 'J4' && opt === 'jump') return promoFrom(months, t, true, '跳槽涨薪');
  if (id === 'J4' && opt === 'negotiate') return promoFrom(months, t, true, '谈下了涨薪');
  if (id === 'J6' && opt === 'together') return make('abroad', { kind: 'relocate' }, t, { title: '换城启程', linked: true, priority: 72 });
  if (id === 'C5' && opt === 'expand') return make('startup', { monthlyIncome: sumCat(rec, 'salary') }, t, { title: '扩大开张', linked: true, priority: 76 });
  if (id === 'H2' || id === 'H8' || id === 'H9R') return keysFrom(months, world, t, true) ?? moveFrom(months, t, true);
  return null;
}

/**
 * The highlight of month `t` (not the year-end recap), or null. With `pending` for month t (the world is
 * waiting at t − 1), the scene comes from the pending key moment and plays before its card.
 */
export function pickHighlight(world: World, months: MonthRecord[], t: number, ctx: { pending?: PendingKeyMoment } = {}): Highlight | null {
  const p = ctx.pending;
  if (p && p.t === t && months.length < t) return fromPending(world, months, p);
  const rec = months[t - 1];
  if (!rec) return null;
  const linked = linkedFrom(world, months, t);
  if (linked) return linked;

  const c: Highlight[] = [];
  const add = (h: Highlight | null) => { if (h) c.push(h); };
  const has = (id: string) => rec.events.find((e) => e.id === id);
  for (const id of ['layoff', 'probation_fail', 'bad:layoff']) if (has(id)) add(layoffFrom(rec, id, t, false));
  const health = has('health') ?? has('bad:health');
  if (health?.amount) add(healthFrom(rec, world, health.amount, t, false, false, '生病住院'));
  if (has('followup')) { const cost = -chainCash(rec, 'chain:health:followup'); if (cost > 0) add(healthFrom(rec, world, cost, t, false, true, '复查治疗')); }
  if (has('market_shock')) add(priceDropFrom(months, t, false));
  add(examFrom(rec, t, false));
  add(keysFrom(months, world, t, false));
  // Storefront opening / reopening in startup template.
  const startEv = has('job_start');
  if (startEv && (startEv.title === '开始有收入' || startEv.title === '重新开张')) {
    add(make('startup', { monthlyIncome: sumCat(rec, 'salary'), reopen: startEv.title === '重新开张' }, t, {
      title: startEv.title === '重新开张' ? '重新开张' : '开张大吉', tierA: true, priority: 78,
    }));
  }
  // Studying abroad takeoff at month 1.
  if (t === 1 && (world.traits.includes('abroad') || /出国|留学|海外/.test(world.name))) {
    const tuition = -sumCat(rec, 'one_off');
    add(make('abroad', { kind: 'abroad', tuition: tuition > 0 ? tuition : undefined }, t, { title: '出国启程', tierA: true, priority: 80 }));
  }
  // Welcoming a baby (custom.baby birth/prep expense or planned baby event).
  const babyExp = world.expenses.find((e) => e.frequency === 'once' && /生孩子|生育|育儿准备|宝宝出生/.test(e.name));
  const babyLine = babyExp ? rec.ledger.find((l) => l.id === babyExp.id && l.amount < 0) : undefined;
  const babyEv = rec.events.find((e) => e.id.startsWith('plan:') && /生孩子|要孩子|宝宝|生娃|二胎/.test(e.title));
  if (babyLine || babyEv) {
    const cost = babyLine ? -babyLine.amount : (babyEv?.amount ? Math.abs(babyEv.amount) : undefined);
    add(make('baby', { cost: cost && cost > 0 ? cost : undefined }, t, { title: '迎来新成员', tierA: true, priority: 84 }));
  }
  add(moveFrom(months, t, false));
  if (bonusIsNews(months, t)) add(bonusFrom(rec, t, false));
  const sch = has('scholarship');
  if (sch?.amount) add(make('bonus', { amount: sch.amount, kind: 'scholarship', runwayMonths: rec.runway, mood: rec.mood }, t, { title: '拿到奖学金', priority: 42 }));
  if (has('income_jump')) {
    const prev = months[t - 2];
    const d = sumCat(rec, 'salary') - (prev ? sumCat(prev, 'salary') : 0);
    if (d > 0) add(make('bonus', { amount: d, kind: 'raise', runwayMonths: rec.runway, mood: rec.mood }, t, { title: '收入大涨', priority: 42 }));
  }
  // A pay jump outside the yearly raise month (e.g. a 'salary' block from a planned event); promotions come
  // through key moments, and the ordinary yearly raise stays a diary line.
  const promo = rec.calMonth !== world.employment?.raiseMonth ? promoFrom(months, t, false) : null;
  if (promo && promo.scene === 'promo' && promo.params.raisePct >= 5) add({ ...promo, title: '涨薪' });
  add(sideJobFrom(months, world, t));
  const fam = has('family_need') ?? has('bad:family_need');
  if (fam) add(make('hometown', { kind: 'need', amount: fam.amount }, t, { title: '家里用钱', priority: 33 }));
  if (has('family_help')) { const amt = chainCash(rec, 'chain:layoff:family_help'); add(make('hometown', { kind: 'help', amount: amt > 0 ? amt : undefined }, t, { title: '家人援手', priority: 33 })); }
  const trip = has('grad_trip');
  if (trip?.amount) add(make('trip', { cost: trip.amount }, t, { priority: 30 }));
  if (has('overtime') || longHours(months, t)) add(make('overtime', { workHours: rec.workHours }, t, { priority: 25 }));
  if (!c.length) return null;
  c.sort((a, b) => b.priority - a.priority);
  return c[0];
}

/**
 * The year-end bonus is a scene when it is worth at least a month of this month's spending, and then only the
 * first time or when it is at least 20% above the last one (a routine bonus stays a diary line).
 */
function bonusIsNews(months: MonthRecord[], t: number): boolean {
  const now = sumCat(months[t - 1], 'bonus');
  if (now <= 0 || now < months[t - 1].outflow) return false;
  for (let i = t - 1; i >= Math.max(1, t - 24); i--) {
    const b = sumCat(months[i - 1], 'bonus');
    if (b > 0) return now >= 1.2 * b;
  }
  return true;
}

/** Third month in a row above 55 hours a week (the draft's "每周工时连续几个月高于 55 小时"). */
function longHours(months: MonthRecord[], t: number): boolean {
  const at = (i: number) => (months[i - 1]?.employed ? months[i - 1].workHours : 0);
  return at(t) > 55 && at(t - 1) > 55 && at(t - 2) > 55 && !(at(t - 3) > 55);
}

/** Scene from a pending key moment (the month record doesn't exist yet): what the player sees on screen is month t − 1. */
function fromPending(world: World, months: MonthRecord[], p: PendingKeyMoment): Highlight | null {
  const scene = PRE_CARD[p.keyMomentId];
  if (!scene) return null;
  const t = p.t, v = p.view, mood = moodOfStat(v.moodStat), prev = months[t - 2];
  const o = { linked: true, preCard: true };
  switch (scene) {
    case 'layoff': return make('layoff', { runwayMonths: v.runway, mood }, t, { ...o, title: LAYOFF_TITLE[p.keyMomentId], priority: 90 });
    case 'health': {
      const months_ = world.risks.find((r) => r.catalogId === 'health')?.durationMonths;
      return p.eventAmount > 0 ? make('health', { cost: p.eventAmount, months: months_, mood, short: false }, t, { ...o, title: '生病住院', priority: 85 }) : null;
    }
    case 'pricedrop': {
      const h = prev?.housing;
      if (!h?.owns || !h.purchasePrice) return null;
      const drop = 1 - h.homeValue / h.purchasePrice;
      const history = sinceBuy(months, t - 1);
      // A market shock this month can cross the 15% line after last month's record: then only the threshold is known.
      return drop >= 0.15
        ? make('pricedrop', { dropPct: drop, bookLoss: h.purchasePrice - h.homeValue, history, sinceBuy: true }, t, { ...o, title: '房价跌了', priority: 88 })
        : make('pricedrop', { dropPct: 0.15, history, sinceBuy: true, atLeast: true }, t, { ...o, title: '房价跌了', priority: 88 });
    }
    case 'exam': {
      const r = p.roll;
      if (!r) return null;
      return make('exam', { stage: r.name, passed: r.passed, passOutOf100: Math.round(r.prob * 100) }, t, { ...o, title: `出成绩 · ${r.name}`, priority: 82 });
    }
    case 'hometown': {
      if (p.keyMomentId === 'KS1') return make('hometown', { kind: 'need', amount: p.eventAmount > 0 ? p.eventAmount : undefined }, t, { ...o, title: '家里用钱', priority: 70 });
      if (p.keyMomentId === 'S8') return make('hometown', { kind: 'home' }, t, { ...o, title: '家里让回老家', priority: 70 });
      return make('hometown', { kind: 'parents' }, t, { ...o, title: '爸妈要出钱', priority: 70 });
    }
    case 'bonus':
      return p.eventAmount > 0 ? make('bonus', { amount: p.eventAmount, kind: 'bonus', runwayMonths: v.runway, mood }, t, { ...o, title: '年终奖到手', priority: 40 }) : null;
    default: return null;
  }
}

/** Year-end recap at month t = 12·k. */
export function yearEndHighlight(months: MonthRecord[], t: number, initialCash: number): Highlight | null {
  if (t < 12 || t % 12 !== 0 || months.length < t) return null;
  const year = t / 12;
  const slice = months.slice(t - 12, t);
  const startCash = year === 1 ? initialCash : months[t - 13].cash;
  const rec = months[t - 1];
  const spring = rec.calMonth === 1 || rec.calMonth === 2;
  return {
    scene: 'newyear', params: { year, saved: rec.cash - startCash, goodMonths: slice.filter((m) => m.mood > GOOD_MOOD).length, spring, good: slice.map((m) => m.mood > GOOD_MOOD), cal: slice.map((m) => m.calMonth) },
    t, title: spring ? `春节 · 第 ${year} 年回顾` : `第 ${year} 年回顾`, tier: 'Y', heavy: false, priority: 0, linked: false, preCard: false,
  };
}

/**
 * Every highlight this world shows from month 1 up to the months it has lived (plus the pending key moment's
 * scene, played before its card), after the per-year cap. Deterministic: depends only on the records.
 */
export function planHighlights(world: World, months: MonthRecord[], opts: { horizon: number; initialCash: number; pending?: PendingKeyMoment }): Highlight[] {
  const out: Highlight[] = [];
  const used = new Map<number, { all: number; c: number }>();
  const admit = (h: Highlight | null) => {
    if (!h) return;
    const y = Math.floor((h.t - 1) / 12);
    const u = used.get(y) ?? { all: 0, c: 0 };
    const yearEndInside = (y + 1) * 12 <= opts.horizon;
    const budget = HIGHLIGHT_CAP - (yearEndInside && h.tier !== 'Y' ? 1 : 0);
    const ok = h.tier === 'Y' ? u.all < HIGHLIGHT_CAP
      : h.tier === 'A' ? u.all < budget
      : u.c === 0 && u.all + 1 < budget;
    if (!ok) return;
    u.all++; if (h.tier === 'C') u.c++;
    used.set(y, u);
    out.push(h);
  };
  for (let t = 1; t <= months.length; t++) {
    admit(pickHighlight(world, months, t));
    admit(yearEndHighlight(months, t, opts.initialCash));
  }
  const p = opts.pending;
  if (p && p.t === months.length + 1) admit(pickHighlight(world, months, p.t, { pending: p }));
  return out;
}

/** Clock value at which a highlight plays: a pre-card scene while the world waits at t − 1, the others once month t is shown. */
export const playsAt = (h: Highlight): number => (h.preCard ? h.t - 1 : h.t);
export const highlightKey = (h: Highlight): string => `${h.t}:${h.scene}:${h.preCard ? 'pre' : h.tier === 'Y' ? 'year' : 'm'}`;
