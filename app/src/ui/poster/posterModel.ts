// Ending poster data (manual 5.3 S7, 9.6). Pure: every number comes from the engine (path, ensemble, analysis).
// "Hide amounts" (on by default) removes every absolute ¥ figure and shows changes and bands instead.
import type { Scenario } from '../../engine/types.ts';
import type { Ensemble, PathAnalysis } from '../../engine/ensemble.ts';
import type { RunResult } from '../../engine/sim.ts';
import { ENDING_BY_ID, type EndingRarity } from '../../engine/endings.ts';
import { percentileSorted } from '../../engine/math.ts';
import { ENDING_COPY } from '../../content/copy.ts';
import { yenShort } from '../../lib/format.ts';

export type PosterStyle = 'paper' | 'night' | 'pop';
export type PosterSize = '3:4' | '9:16';
export interface PosterOptions { style: PosterStyle; size: PosterSize; hideAmounts: boolean; showSentence: boolean; showLifeMap: boolean }
export const DEFAULT_POSTER: PosterOptions = { style: 'paper', size: '3:4', hideAmounts: true, showSentence: false, showLifeMap: true };

export const RARITY_ZH: Record<EndingRarity, string> = { common: '常见', rare: '稀有', legendary: '传说', hidden: '隐藏' };

/** One key number: the player's value, an optional second line, and the P10–P90 band of the 500 futures. */
export interface PosterStat { label: string; value: string; sub?: string; range: string }
export interface PosterModel {
  endingId: string;
  icon: string;
  titleZh: string;
  titleEn: string;
  line: string;
  rarity: EndingRarity;
  rarityText: string;
  worldName: string;
  worldIndex: number;
  years: number;
  futuresLine: string;
  betterLine: string;
  luck: number;
  choices: number;
  luckLine: string;
  stats: PosterStat[];
  moodBands: number[]; // per month 1..5 (life map)
  kmMonths: number[]; // indexes of months with a key moment
  endMood: number;
  employed: boolean;
  sentence?: string;
  footer: string;
}

const moodBand = (m: number) => (m > 4 ? 5 : m > 1 ? 4 : m >= -1 ? 3 : m >= -4 ? 2 : 1);
const moodWord = (m: number) => (m >= 3 ? '挺开心' : m >= 1 ? '还不错' : m > -1 ? '平平静静' : m > -3 ? '有点累' : '很疲惫');
const signed = (v: number, d = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`;
/** Change vs the start without amounts: "+35%" for modest changes, "×4.2" once it more than triples.
 *  When starting net worth is near zero or negative (e.g. a student starting at 0), returns qualitative wording
 *  instead of dividing by 1 (which would both overflow layout and leak the exact yuan figure). */
export function pctChange(v: number, base: number): string {
  if (!Number.isFinite(v) || !Number.isFinite(base)) return '—';
  if (base <= 0) {
    if (v > 0) return base < 0 ? '转正' : '从零起步';
    if (v < 0) return base < 0 ? (v > base ? '负债减少' : '负债增加') : '转为负债';
    return '基本持平';
  }
  if (base < 1000) {
    if (v <= 0) return '归零或负债';
    if (v / base >= 10) return '大幅增长';
    if (v / base >= 3) return `×${(v / base).toFixed(1)}`;
    const p = ((v - base) / base) * 100;
    return `${p >= 0 ? '+' : '−'}${Math.round(Math.abs(p))}%`;
  }
  const ratio = v / base;
  if (ratio >= 100) return '×99+';
  if (ratio >= 3) return `×${ratio.toFixed(ratio >= 10 ? 0 : 1)}`;
  const p = ((v - base) / base) * 100;
  return `${p >= 0 ? '+' : '−'}${Math.round(Math.abs(p))}%`;
}

export function buildPoster(scn: Scenario, ens: Ensemble, wi: number, path: RunResult, a: PathAnalysis, opt: PosterOptions, createdAt = new Date()): PosterModel {
  const s = path.summary!;
  const d = ENDING_BY_ID[a.endingId] ?? { zh: a.endingId, en: a.endingId };
  const c = ENDING_COPY[a.endingId] ?? { icon: '✨', line: '' };
  const we = ens.worlds[wi];
  const H = scn.horizonMonths;
  const years = Math.round(H / 12);
  const months = path.months;
  const sorted = (f: (x: (typeof we.summaries)[number]) => number) => Float64Array.from(we.summaries.map(f)).sort();
  const band = (v: Float64Array) => [percentileSorted(v, 10), percentileSorted(v, 90)];

  // 1. net worth (liquidation) at the horizon, and the P10–P90 band of the 500 futures
  const lnw0 = s.lnw0;
  const [n10, n90] = band(sorted((x) => x.endLnw));
  const netWorth: PosterStat = opt.hideAmounts
    ? { label: `${years}年后净资产（比起点）`, value: pctChange(s.endLnw, lnw0), range: `${pctChange(n10, lnw0)} ~ ${pctChange(n90, lnw0)}` }
    : { label: `${years}年后净资产`, value: yenShort(s.endLnw), range: `${yenShort(n10)} ~ ${yenShort(n90)}` };
  // 2. free hours per week (Time stat = free / 50 × 100)
  const free = months.length ? months.reduce((t, m) => t + m.freeHours, 0) / months.length : 0;
  const [f10, f90] = band(sorted((x) => x.meanTime / 2));
  // 3. mood (Mood stat = (mood + 10) × 5)
  const mood = months.length ? months.reduce((t, m) => t + m.mood, 0) / months.length : 0;
  const [m10, m90] = band(sorted((x) => x.meanMood / 5 - 10));
  const stats: PosterStat[] = [
    netWorth,
    { label: '每周空闲', value: `${Math.round(free)}小时`, range: `${Math.round(f10)} ~ ${Math.round(f90)} 小时` },
    { label: '平均心情', value: moodWord(mood), sub: `${signed(mood)} / 10`, range: `${signed(m10)} ~ ${signed(m90)}` },
  ];

  const per100 = Math.round(a.endingShare * 100);
  const futuresLine = a.rarity === 'hidden'
    ? '隐藏结局：只有你的选择能走到这里'
    : per100 === 0 ? '100种未来里一种都没有：是你的选择走出来的' : `100种未来里，有 ${per100} 种走到这个结局`;
  const last = months[months.length - 1];
  return {
    endingId: a.endingId,
    icon: c.icon,
    titleZh: d.zh,
    titleEn: d.en,
    line: c.line,
    rarity: a.rarity,
    rarityText: RARITY_ZH[a.rarity],
    worldName: scn.options[wi]?.name ?? `世界 ${wi + 1}`,
    worldIndex: wi,
    years,
    futuresLine,
    betterLine: `我的这条路比 ${Math.round(a.betterThan * 100)}/100 种未来过得好`,
    luck: a.luck,
    choices: a.choices,
    luckLine: `运气 ${signed(a.luck)} 分 · 选择 ${signed(a.choices)} 分`,
    stats,
    moodBands: months.map((m) => moodBand(m.mood)),
    kmMonths: months.map((m, i) => (m.keyMoment ? i : -1)).filter((i) => i >= 0),
    endMood: last?.mood ?? 0,
    employed: last?.employed ?? false,
    sentence: opt.showSentence && scn.sentence ? scn.sentence : undefined,
    footer: `人生沙盘 · 模拟推演，不是预测 · ${createdAt.getFullYear()}.${createdAt.getMonth() + 1}`,
  };
}

/** Every text that ends up on the poster (used by the hide-amounts scan, manual S7 acceptance). */
export function posterTexts(m: PosterModel): string[] {
  return [m.titleZh, m.titleEn, m.line, m.rarityText, m.worldName, m.futuresLine, m.betterLine, m.luckLine, m.footer,
    ...m.stats.flatMap((s) => [s.label, s.value, s.sub ?? '', s.range]), ...(m.sentence ? [m.sentence] : [])];
}
