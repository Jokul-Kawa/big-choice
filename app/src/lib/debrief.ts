// Results-page analysis (manual 5.3 S5): plain-words facts derived from engine output only.
// - worldFacts: decision day (t = 0) and first month vs the end, in real units
// - heroSentence / areaVerdict: one sentence per world / per area, compared across worlds
// - turningPoints: the moments that mattered most in a played path (decisions with a re-simulated
//   counterfactual, major events, big mood swings), in concrete units
// - pathWords: "better than N of 100 futures", luck and choices in words and real units
// Pure functions, no DOM. Every number comes from a RunResult / Ensemble; nothing is invented.
import type { Content, Decision, Scenario } from '../engine/types.ts';
import type { BadLuckOverlay } from '../engine/badluck.ts';
import { baselineOutflow, decisionKey, simulateWorld, type MonthRecord, type RunResult } from '../engine/sim.ts';
import type { Ensemble, PathAnalysis } from '../engine/ensemble.ts';
import { moodPartLabel, moodWord } from '../content/copy.ts';
import { kmTextAt } from '../content/situation.ts';
import { yenShort } from './format.ts';

// ---------- facts per world ----------

export interface WorldFacts {
  years: number;
  /** Liquidation net worth on decision day (t = 0) and at the horizon. */
  lnw0: number; lnwEnd: number;
  /** Free hours per week: first month, mean of the last 12 months, mean of all months. */
  free1: number; freeEnd: number; freeMean: number;
  /** Mood (−10..+10): first month, mean of the last 12 months, mean of all months. */
  mood1: number; moodEnd: number; moodMean: number;
  /** Months the savings would last without income: decision day (savings / typical monthly spending) and last month. */
  runway0: number; runwayEnd: number;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function worldFacts(scn: Scenario, r: RunResult): WorldFacts {
  const H = scn.horizonMonths;
  const m = r.months;
  if (m.length < 1) throw new Error('worldFacts needs a recorded path');
  const endIdx = Math.min(H, m.length);
  const last12 = m.slice(-12);
  return {
    years: Math.round(H / 12),
    lnw0: r.series.lnw[0], lnwEnd: r.series.lnw[endIdx],
    free1: m[0].freeHours, freeEnd: mean(last12.map((x) => x.freeHours)), freeMean: mean(m.map((x) => x.freeHours)),
    mood1: m[0].mood, moodEnd: mean(last12.map((x) => x.mood)), moodMean: mean(m.map((x) => x.mood)),
    runway0: Math.max(0, r.series.cash[0]) / baselineOutflow(scn), runwayEnd: m[m.length - 1].runway,
  };
}

export type Area = 'money' | 'time' | 'mood' | 'safe';
/** Smallest difference worth putting into words (assumptions, tuned in playtests). */
export const MEANINGFUL: Record<Area, (a: number, b: number) => boolean> = {
  money: (a, b) => Math.abs(a - b) >= Math.max(20000, 0.05 * Math.max(Math.abs(a), Math.abs(b))),
  time: (a, b) => Math.abs(a - b) >= 3,
  mood: (a, b) => Math.abs(a - b) >= 0.75,
  safe: (a, b) => Math.abs(a - b) >= 2 && !(a >= 36 && b >= 36),
};
const areaValue: Record<Area, (f: WorldFacts) => number> = {
  money: (f) => f.lnwEnd, time: (f) => f.freeMean, mood: (f) => f.moodMean, safe: (f) => f.runwayEnd,
};

export function runwayText(n: number): string {
  if (n >= 36) return '3年以上';
  if (n >= 10) return `${Math.round(n)}个月`;
  return `${Math.max(0, n).toFixed(1).replace(/\.0$/, '')}个月`;
}
export const hours = (h: number) => `${Math.round(h)}小时`;

/** Where world wi stands on one area: best / worst with a meaningful gap, or neither. */
function standing(all: WorldFacts[], wi: number, area: Area): 'best' | 'worst' | null {
  if (all.length < 2) return null;
  const v = all.map(areaValue[area]);
  const others = v.filter((_, i) => i !== wi);
  if (others.every((o) => v[wi] > o && MEANINGFUL[area](v[wi], o))) return 'best';
  if (others.every((o) => v[wi] < o && MEANINGFUL[area](v[wi], o))) return 'worst';
  return null;
}

/**
 * One plain sentence per world, e.g. "钱攒得最多（5年后净资产¥189万），但每周空闲只有29小时，心情大多有点累。"
 * Strengths are the areas where this world is clearly best, weaknesses where it is clearly worst.
 */
export function heroSentence(all: WorldFacts[], wi: number): string {
  const f = all[wi];
  const many = all.length > 2;
  const good: string[] = [], bad: string[] = [];
  const st = (a: Area) => standing(all, wi, a);
  if (st('money') === 'best') good.push(`钱攒得${many ? '最多' : '更多'}（${f.years}年后净资产 ${yenShort(f.lnwEnd)}）`);
  if (st('time') === 'best') good.push(`空闲${many ? '最多' : '更多'}（平均每周${hours(f.freeMean)}）`);
  if (st('mood') === 'best') good.push(`心情${many ? '最好' : '更好'}（大多${moodWord(f.moodMean)}）`);
  if (st('safe') === 'best') good.push(`抗风险${many ? '最强' : '更强'}（存款够花${runwayText(f.runwayEnd)}）`);
  if (st('money') === 'worst') bad.push(`钱攒得${many ? '最少' : '少一些'}（${f.years}年后净资产 ${yenShort(f.lnwEnd)}）`);
  if (st('time') === 'worst') bad.push(`每周空闲只有${hours(f.freeMean)}`);
  if (st('mood') === 'worst') bad.push(`心情大多${moodWord(f.moodMean)}`);
  if (st('safe') === 'worst') bad.push(`存款只够花${runwayText(f.runwayEnd)}`);
  if (good.length && bad.length) return `${good.join('，')}，但${bad.join('，')}。`;
  if (good.length) return `${good.join('，')}。`;
  if (bad.length) return `${bad.join('，')}。`;
  return `${many ? '各方面都在中间' : '和另一条路差不多'}：${f.years}年后净资产${yenShort(f.lnwEnd)}，平均每周空闲${hours(f.freeMean)}，心情大多${moodWord(f.moodMean)}。`;
}

/** One verdict line per area across worlds, e.g. "去大厂 5年后多攒 ¥33万". */
/** The world that is clearly ahead on one area (by the same measure as areaVerdict), or −1 when it's close. */
export function areaWinner(all: WorldFacts[], area: Area): number {
  if (all.length < 2) return -1;
  const order = all.map(areaValue[area]).map((x, i) => ({ x, i })).sort((a, b) => b.x - a.x);
  return MEANINGFUL[area](order[0].x, order[1].x) ? order[0].i : -1;
}

export function areaVerdict(all: WorldFacts[], names: string[], area: Area): string {
  if (all.length < 2) return '';
  const v = all.map(areaValue[area]);
  const order = v.map((x, i) => ({ x, i })).sort((a, b) => b.x - a.x);
  const [top, second] = order;
  if (!MEANINGFUL[area](top.x, second.x)) {
    return { money: '钱上差不多。', time: '空闲差不多。', mood: '心情差不多。', safe: '抗风险差不多。' }[area];
  }
  const n = names[top.i];
  const d = top.x - second.x;
  const vs = all.length > 2 ? `比第二名的${names[second.i]}` : '';
  switch (area) {
    case 'money': return `${n}${vs}多攒 ${yenShort(d)}。`;
    case 'time': return `${n}${vs}平均每周多 ${hours(d)}空闲。`;
    case 'mood': return `${n}心情更好（平均${moodWord(top.x)}，${names[second.i]}${moodWord(second.x)}）。`;
    case 'safe': return `${n}最后的存款更经得起意外（够花${runwayText(top.x)}，${names[second.i]}${runwayText(second.x)}）。`;
  }
}

// ---------- turning points ----------

export interface TurnEffect {
  /** Money in ¥: for decisions the difference in end net worth; for events the cash effect around that time. */
  money?: number;
  /** Free hours per week. */
  free?: number;
  /** Mood points (−10..+10 scale); `moodShort` = next 6 months, `moodLong` = from then to the end. */
  moodShort?: number;
  moodLong?: number;
  /** Months without a job that followed (events). */
  jobless?: number;
  /** Decisions only: the ending the other choice would have reached, if different. */
  altEnding?: string;
}
export interface TurningPoint {
  t: number;
  kind: 'decision' | 'risk' | 'boost' | 'warn' | 'swing';
  /** What happened, e.g. "家里用钱" or "心情明显变差". */
  title: string;
  /** Decisions: the option label the player picked (or "自己的办法"). */
  picked?: string;
  /** Decisions: what was let to the automatic style. */
  auto?: boolean;
  /** Decisions: the option the effect is compared with. */
  versus?: string;
  /** Decisions: other events in the same month. */
  also?: string[];
  /** Events: how many times an event with this title happened (the strongest one is shown). */
  times?: number;
  /** Swings: the main reason. */
  reason?: string;
  note?: string;
  effect: TurnEffect;
  /** Ranking weight (not shown). */
  weight: number;
  /** 1–3, for the "how much it mattered" dots; 3 = among the most important. */
  level: 1 | 2 | 3;
}

export interface TurnOptions { badLuck?: BadLuckOverlay; max?: number }

const ONE_OFF = new Set(['event', 'one_off', 'severance', 'home_price', 'loan_draw', 'renovation', 'transaction', 'home_sale', 'moving', 'tuition']);
/** "裁员" vs "被裁员": the same thing told twice. */
export const similar = (a: string, b: string) => !!a && !!b && (a.includes(b) || b.includes(a));

function meanRange(a: Float64Array, from: number, to: number): number {
  let s = 0, n = 0;
  for (let t = Math.max(1, from); t <= Math.min(a.length - 1, to); t++) { s += a[t]; n++; }
  return n ? s / n : 0;
}

/** Re-simulates the same run with one decision replaced (later decisions kept where they still occur). */
function resim(scn: Scenario, content: Content, wi: number, run: number, decisions: Decision[], o: TurnOptions, replace?: { kmId: string; occ: number; optionId: string }, forceAuto?: string): RunResult {
  const ds = replace
    ? decisions.map((d) => (d.keyMomentId === replace.kmId && d.occurrence === replace.occ ? { ...d, pick: { kind: 'option' as const, optionId: replace.optionId } } : d))
    : decisions;
  return simulateWorld(scn, content, wi, {
    run, mode: 'path', decisions: ds, autoMissing: true, badLuck: o.badLuck,
    forceAuto: forceAuto ? new Set([forceAuto]) : undefined,
  });
}

function diffEffect(H: number, t: number, mine: RunResult, alt: RunResult): TurnEffect {
  const a = mine.series, b = alt.series;
  return {
    money: a.lnw[H] - b.lnw[H],
    free: meanRange(a.free, t, H) - meanRange(b.free, t, H),
    moodShort: meanRange(a.mood, t, t + 5) - meanRange(b.mood, t, t + 5),
    moodLong: meanRange(a.mood, t, H) - meanRange(b.mood, t, H),
    altEnding: alt.summary && mine.summary && alt.summary.endingId !== mine.summary.endingId ? alt.summary.endingId : undefined,
  };
}

/** Size of an effect in one common unit for ranking (assumption): 3 months of spending ≈ 1 mood point ≈ 5 free hours/week. */
export function effectWeight(e: TurnEffect, monthlySpend: number): number {
  const mood = Math.max(Math.abs(e.moodShort ?? 0) * 0.6, Math.abs(e.moodLong ?? 0));
  return Math.abs(e.money ?? 0) / (3 * monthlySpend) + mood + Math.abs(e.free ?? 0) / 5 + (e.jobless ?? 0) / 3 + (e.altEnding ? 1 : 0);
}

/**
 * The moments that mattered most in one played path, in time order (manual 5.3 S5 "关键节点").
 * - The player's decisions: compared with the automatic choice (if different) or with the other option
 *   that would have changed the most, by re-simulating the same run.
 * - Risk and boost events: their one-off money, the jobless months that followed, the mood dip or lift.
 * - Big month-on-month mood swings not explained by the above.
 */
export function turningPoints(scn: Scenario, content: Content, wi: number, path: RunResult, decisions: Decision[], o: TurnOptions = {}): TurningPoint[] {
  const H = scn.horizonMonths;
  const m = path.months;
  if (!path.complete || m.length < H) return [];
  const spend = baselineOutflow(scn);
  const at = (t: number): MonthRecord | undefined => m[t - 1];
  const out: Omit<TurningPoint, 'level'>[] = [];
  const covered = new Set<number>();

  /** Months without a job starting at t, if the job was lost at t (including month 1 when starting employed). */
  const joblessFrom = (t: number): number => {
    const rec = at(t);
    const prevEmp = t > 1 ? !!at(t - 1)?.employed : !scn.options[wi]?.employment?.startsOut;
    if (!rec || !prevEmp || rec.employed) return 0;
    let k = 0;
    while (at(t + k) && !at(t + k)!.employed) k++;
    return k;
  };

  // 1. decisions the player made (fromPlayer: option, custom or "let it decide")
  for (const a of path.applied) {
    if (!a.fromPlayer) continue;
    const km = content.keyMoments[a.keyMomentId];
    if (!km) continue;
    const kt = kmTextAt(km, scn, wi, m, a.t);
    const labelOf = (optId: string) => (optId === 'custom' ? '自己的办法' : kt.label(optId));
    const empAtT = a.t > 1 ? !!at(a.t - 1)?.employed : !scn.options[wi]?.employment?.startsOut;
    const key = decisionKey(a.keyMomentId, a.occurrence);
    let best: { eff: TurnEffect; versus: string; w: number } | undefined;
    if (!a.styleMatches.includes(scn.style)) {
      const alt = resim(scn, content, wi, path.run, decisions, o, undefined, key);
      const altPick = alt.applied.find((x) => x.keyMomentId === a.keyMomentId && x.occurrence === a.occurrence);
      if (alt.complete && altPick) {
        const eff = diffEffect(H, a.t, path, alt);
        best = { eff, versus: labelOf(altPick.optionId), w: effectWeight(eff, spend) };
      }
    } else {
      for (const opt of km.options) {
        if (opt.id === a.optionId) continue;
        if (opt.onlyIf && (opt.onlyIf === 'employed') !== empAtT) continue;
        const alt = resim(scn, content, wi, path.run, decisions, o, { kmId: a.keyMomentId, occ: a.occurrence, optionId: opt.id });
        if (!alt.complete) continue;
        const eff = diffEffect(H, a.t, path, alt);
        const w = effectWeight(eff, spend);
        if (!best || w > best.w) best = { eff, versus: labelOf(opt.id), w };
      }
    }
    const eff = best?.eff ?? {};
    const k = joblessFrom(a.t);
    if (k) eff.jobless = k;
    // Other events in the same month are told alongside, without claiming they caused the key moment.
    const title = kt.title;
    const same = (at(a.t)?.events ?? []).filter((e) => e.kind !== 'milestone' && !similar(e.title, title)).map((e) => e.title);
    out.push({
      t: a.t, kind: 'decision', title, also: same.length ? same : undefined, picked: labelOf(a.optionId), auto: a.kind === 'auto',
      versus: best?.versus, note: a.note, effect: eff, weight: (best?.w ?? 0) + 0.5,
    });
    covered.add(a.t);
  }

  // 2. risk / boost / warning events (not milestones, not months already told as a decision)
  const deltas = m.slice(1).map((x, i) => x.cash - m[i].cash).sort((p, q) => p - q);
  const normal = deltas.length ? deltas[Math.floor(deltas.length / 2)] : 0;
  for (const rec of m) {
    const evs = rec.events.filter((e) => e.kind === 'risk' || e.kind === 'boost' || e.kind === 'warn');
    if (!evs.length || covered.has(rec.t)) continue;
    const t = rec.t;
    const prev = at(t - 1);
    const eff: TurnEffect = {};
    const k = joblessFrom(t);
    if (prev && k) {
      eff.jobless = k;
      const end = at(t + Math.min(k, 12) - 1) ?? rec;
      eff.money = end.cash - prev.cash - Math.min(k, 12) * normal;
    } else {
      const oneOff = rec.ledger.filter((l) => ONE_OFF.has(l.cat)).reduce((s, l) => s + l.amount, 0);
      if (Math.abs(oneOff) >= 1) eff.money = oneOff;
    }
    if (prev) {
      let peak = 0;
      for (let k = 0; k < 2; k++) { const x = at(t + k); if (x && Math.abs(x.mood - prev.mood) > Math.abs(peak)) peak = x.mood - prev.mood; }
      eff.moodShort = peak;
      const df = rec.freeHours - prev.freeHours;
      if (Math.abs(df) >= 3) eff.free = df;
    }
    const kind = evs.some((e) => e.kind === 'risk') ? 'risk' : evs.some((e) => e.kind === 'warn') ? 'warn' : 'boost';
    out.push({ t, kind, title: evs.map((e) => e.title).join('、'), effect: eff, weight: effectWeight(eff, spend) });
    covered.add(t);
  }

  // 3. big mood swings with no event or decision in that month or the one before
  const sumParts = (ps: { id: string; value: number }[]) => {
    const map = new Map<string, number>();
    for (const p of ps) map.set(p.id, (map.get(p.id) ?? 0) + p.value);
    return map;
  };
  for (let i = 1; i < m.length; i++) {
    const d = m[i].mood - m[i - 1].mood;
    const t = m[i].t;
    if (Math.abs(d) < 1.5 || covered.has(t) || covered.has(t - 1)) continue;
    const before = sumParts(m[i - 1].moodParts);
    const after = sumParts(m[i].moodParts);
    let reason = '', big = 0;
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      const dd = (after.get(id) ?? 0) - (before.get(id) ?? 0);
      if (Math.abs(dd) > Math.abs(big)) { big = dd; reason = moodPartLabel(id); }
    }
    const eff: TurnEffect = { moodShort: d };
    out.push({ t, kind: 'swing', title: d > 0 ? '心情明显变好' : '心情明显变差', reason, effect: eff, weight: effectWeight(eff, spend) });
    covered.add(t);
  }

  // recurring events with the same title (and repeated key moments answered the same way):
  // keep the strongest, count the rest
  const seen = new Map<string, Omit<TurningPoint, 'level'>>();
  const groupKey = (x: Omit<TurningPoint, 'level'>) => (x.kind === 'decision' ? `d:${x.title}:${x.picked}` : `e:${x.title}`);
  for (const x of out) {
    if (x.kind === 'swing') continue;
    const prev = seen.get(groupKey(x));
    if (!prev) { seen.set(groupKey(x), x); continue; }
    const keep = x.weight > prev.weight ? x : prev;
    keep.times = (prev.times ?? 1) + 1;
    seen.set(groupKey(x), keep);
  }
  const keepEv = new Set(seen.values());
  const merged = out.filter((x) => x.kind === 'swing' || keepEv.has(x));

  // pick: all decisions (by weight, up to max), then the strongest others; at least 3 when there are any
  const max = o.max ?? 6;
  const dec = merged.filter((x) => x.kind === 'decision').sort((p, q) => q.weight - p.weight).slice(0, max);
  const rest = merged.filter((x) => x.kind !== 'decision').sort((p, q) => q.weight - p.weight);
  const picked = [...dec];
  for (const x of rest) {
    if (picked.length >= max) break;
    if (picked.length >= 3 && x.weight < 0.8) break;
    picked.push(x);
  }
  const byWeight = [...picked].sort((p, q) => q.weight - p.weight);
  const top = new Set(byWeight.slice(0, 2));
  const mid = new Set(byWeight.slice(2, 4));
  return picked
    .map((x) => ({ ...x, level: (top.has(x) && x.weight >= 1 ? 3 : mid.has(x) || top.has(x) ? 2 : 1) as 1 | 2 | 3 }))
    .sort((p, q) => p.t - q.t || (p.kind === 'decision' ? 1 : -1));
}

/** Effect chips in plain words, e.g. ["💰 5年后净资产 +¥5.9万", "😊 接下来半年心情好一点"]. */
export function effectLines(tp: TurningPoint, years: number, endingName: (id: string) => string): { area: Area | 'ending' | 'job'; text: string; sign: number }[] {
  const e = tp.effect;
  const out: { area: Area | 'ending' | 'job'; text: string; sign: number }[] = [];
  const sgn = (v: number) => (v >= 0 ? '+' : '−');
  const moodAmt = (v: number) => (Math.abs(v) >= 2 ? '很多' : '一点');
  if (e.money !== undefined && Math.abs(e.money) >= 1000) {
    const label = tp.kind === 'decision' ? `${years}年后净资产` : '存款';
    out.push({ area: 'money', text: `${label} ${sgn(e.money)}${yenShort(Math.abs(e.money))}`, sign: Math.sign(e.money) });
  }
  if (e.jobless) out.push({ area: 'job', text: `之后 ${e.jobless} 个月没有工作`, sign: -1 });
  if (e.free !== undefined && Math.abs(e.free) >= 1) {
    const label = tp.kind === 'decision' ? '之后平均每周空闲' : '每周空闲';
    out.push({ area: 'time', text: `${label} ${sgn(e.free)}${Math.round(Math.abs(e.free))} 小时`, sign: Math.sign(e.free) });
  }
  const ms = e.moodShort ?? 0, ml = e.moodLong ?? 0;
  if (tp.kind === 'decision') {
    if (Math.abs(ms) >= 0.5) out.push({ area: 'mood', text: `接下来半年心情${ms > 0 ? '好' : '差'}${moodAmt(ms)}`, sign: Math.sign(ms) });
    if (Math.abs(ml) >= 0.5 && (Math.abs(ms) < 0.5 || Math.sign(ml) !== Math.sign(ms))) out.push({ area: 'mood', text: `之后几年心情${ml > 0 ? '好' : '差'}${moodAmt(ml)}`, sign: Math.sign(ml) });
  } else if (Math.abs(ms) >= 0.5) {
    out.push({ area: 'mood', text: `心情${ms > 0 ? '变好' : '变差'}${moodAmt(ms)}`, sign: Math.sign(ms) });
  }
  if (e.altEnding) out.push({ area: 'ending', text: `结局会变成「${endingName(e.altEnding)}」`, sign: 0 });
  return out;
}

// ---------- the player's path vs 100 futures ----------

export interface PathWords {
  betterThan: number; // 0..100
  luckWord: '运气不错' | '运气一般' | '运气不太好';
  /** How the same luck with all-automatic choices ranks among the 100 futures (0..100). */
  luckRank: number;
  /** Player path minus the same run with all-automatic choices, in real units. */
  choices: { money: number; free: number; mood: number; same: boolean };
}

/** Plain-words version of luck vs choices (6.20); the score itself stays in "更多分析". */
export function pathWords(scn: Scenario, content: Content, ens: Ensemble, wi: number, path: RunResult, a: PathAnalysis, scores: number[]): PathWords {
  const H = scn.horizonMonths;
  const luckRank = Math.round((100 * scores.filter((x) => x < a.scoreAuto).length) / Math.max(1, scores.length));
  const auto = simulateWorld(scn, content, wi, { run: path.run, mode: 'ensemble', style: ens.style });
  const money = path.series.lnw[H] - auto.series.lnw[H];
  const free = meanRange(path.series.free, 1, H) - meanRange(auto.series.free, 1, H);
  const mood = meanRange(path.series.mood, 1, H) - meanRange(auto.series.mood, 1, H);
  const same = Math.abs(money) < 1000 && Math.abs(free) < 1 && Math.abs(mood) < 0.3;
  return {
    betterThan: Math.min(100, Math.round(a.betterThan * 100)),
    luckWord: luckRank >= 65 ? '运气不错' : luckRank <= 35 ? '运气不太好' : '运气一般',
    luckRank,
    choices: { money, free, mood, same },
  };
}

/** "你的选择：比全交给自动选择多攒 ¥3.2万，每周空闲少 1 小时，心情好一点。" */
export function choicesSentence(c: PathWords['choices'], decided: boolean): string {
  if (!decided) return '这条路上你没有亲自做选择，全交给了自动选择。';
  if (c.same) return '你的选择和全交给自动选择的结果差不多。';
  const parts: string[] = [];
  if (Math.abs(c.money) >= 1000) parts.push(`${c.money > 0 ? '多攒' : '少攒'} ${yenShort(Math.abs(c.money))}`);
  if (Math.abs(c.free) >= 1) parts.push(`每周空闲${c.free > 0 ? '多' : '少'} ${Math.round(Math.abs(c.free))} 小时`);
  if (Math.abs(c.mood) >= 0.3) parts.push(`心情${c.mood > 0 ? '好' : '差'}${Math.abs(c.mood) >= 1.5 ? '很多' : '一点'}`);
  return parts.length ? `你的选择：比全交给自动选择${parts.join('，')}。` : '你的选择和全交给自动选择的结果差不多。';
}
