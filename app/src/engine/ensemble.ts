// Monte Carlo ensemble, typical-run selection, scoring, regret (manual 6.9, 6.12),
// and the player path with luck vs choices and the choice-style readout (6.20).
import type { Content, Decision, Scenario, Style } from './types.ts';
import { STYLES } from './types.ts';
import { median, percentileSorted } from './math.ts';
import { decisionKey, compileWorld, simulateWorld, wealthScale, type AppliedDecision, type RunResult, type RunSummary } from './sim.ts';
import { rarityOf, type EndingRarity } from './endings.ts';

export type Weights = Scenario['weights'];
/** How weekly free time maps to the 0–100 time score: linear (default, manual 6.10) or diminishing returns (Q20). */
export type TimeCurve = 'linear' | 'diminishing';

export function scoreOf(s: RunSummary, w: Weights, timeCurve: TimeCurve = 'linear'): number {
  const sec = s.meanSecurity - (s.crisis ? 20 : 0);
  const time = timeCurve === 'diminishing' ? 100 * (1 - Math.exp(-(s.meanTime / 2) / 25)) : s.meanTime;
  return w.money * s.endWealth + w.time * time + w.risk * sec + w.emotion * s.meanMood;
}

export interface Bands { p10: Float64Array; p25: Float64Array; p50: Float64Array; p75: Float64Array; p90: Float64Array }
export interface WorldEnsemble {
  worldId: string;
  summaries: RunSummary[];
  bands: { lnw: Bands; cash: Bands; free: Bands; mood: Bands };
  typicalRun: number;
  hardRun: number;
  endingShares: Record<string, number>;
  riskShares: Record<string, number>;
  keyMomentShares: Record<string, number>;
  pRunwayLt3: number;
  pDebt: number;
  pBurnout: number;
}
export interface Ensemble { runs: number; style: Style; worlds: WorldEnsemble[] }

function bandsOf(series: Float64Array[], H: number): Bands {
  const n = series.length;
  const mk = () => new Float64Array(H + 1);
  const b: Bands = { p10: mk(), p25: mk(), p50: mk(), p75: mk(), p90: mk() };
  const col = new Float64Array(n);
  for (let t = 0; t <= H; t++) {
    for (let i = 0; i < n; i++) col[i] = series[i][t];
    col.sort();
    b.p10[t] = percentileSorted(col, 10); b.p25[t] = percentileSorted(col, 25); b.p50[t] = percentileSorted(col, 50);
    b.p75[t] = percentileSorted(col, 75); b.p90[t] = percentileSorted(col, 90);
  }
  return b;
}

/** Run i closest to the median on four measures, scaled by IQR (6.9). */
export function selectTypical(summaries: RunSummary[]): number {
  const keys: Array<(s: RunSummary) => number> = [(s) => s.endLnw, (s) => s.meanMood, (s) => s.meanTime, (s) => s.minRunway];
  const stats = keys.map((k) => {
    const v = Float64Array.from(summaries.map(k)).sort();
    const med = percentileSorted(v, 50);
    const iqr = Math.max(percentileSorted(v, 75) - percentileSorted(v, 25), Math.abs(med) * 0.01, 1);
    return { med, iqr };
  });
  const evMed = median(summaries.map((s) => s.eventCount));
  let best = 0, bestD = Infinity, bestEv = Infinity;
  summaries.forEach((s, i) => {
    let d = 0;
    keys.forEach((k, j) => { const z = (k(s) - stats[j].med) / stats[j].iqr; d += z * z; });
    const ev = Math.abs(s.eventCount - evMed);
    if (d < bestD - 1e-12 || (Math.abs(d - bestD) <= 1e-12 && ev < bestEv)) { best = i; bestD = d; bestEv = ev; }
  });
  return best;
}

export function runEnsemble(scn: Scenario, content: Content, style: Style = scn.style, runs = scn.runs): Ensemble {
  const nRuns = Math.max(1, Math.round(runs));
  const H = Math.max(1, Math.round(scn.horizonMonths));
  const worlds: WorldEnsemble[] = scn.options.map((w, wi) => {
    const compiled = compileWorld(scn, content, wi);
    const results: RunResult[] = new Array(nRuns);
    for (let i = 0; i < nRuns; i++) results[i] = simulateWorld(scn, content, wi, { run: i, mode: 'ensemble', style, compiled });
    const summaries = results.map((r) => r.summary!);
    const share = (f: (s: RunSummary) => boolean) => summaries.filter(f).length / nRuns;
    const count = (pick: (s: RunSummary) => Record<string, number>) => {
      const raw: Record<string, number> = {};
      for (const s of summaries) for (const k of Object.keys(pick(s))) raw[k] = (raw[k] ?? 0) + 1;
      const out: Record<string, number> = {};
      for (const k of Object.keys(raw)) out[k] = raw[k] / nRuns;
      return out;
    };
    const endingRaw: Record<string, number> = {};
    for (const s of summaries) endingRaw[s.endingId] = (endingRaw[s.endingId] ?? 0) + 1;
    const endingShares: Record<string, number> = {};
    for (const k of Object.keys(endingRaw)) endingShares[k] = endingRaw[k] / nRuns;
    const endSorted = summaries.map((s, i) => ({ v: s.endLnw, i })).sort((a, b) => a.v - b.v);
    const p10Value = percentileSorted(Float64Array.from(endSorted.map((x) => x.v)), 10);
    let hardRun = endSorted[0].i, hardD = Infinity;
    for (const x of endSorted) { const d = Math.abs(x.v - p10Value); if (d < hardD) { hardD = d; hardRun = x.i; } }
    return {
      worldId: w.id,
      summaries,
      bands: {
        lnw: bandsOf(results.map((r) => r.series.lnw), H),
        cash: bandsOf(results.map((r) => r.series.cash), H),
        free: bandsOf(results.map((r) => r.series.free), H),
        mood: bandsOf(results.map((r) => r.series.mood), H),
      },
      typicalRun: selectTypical(summaries),
      hardRun,
      endingShares,
      riskShares: count((s) => s.riskCounts),
      keyMomentShares: count((s) => s.keyMomentCounts),
      pRunwayLt3: share((s) => s.anyRunwayLt3),
      pDebt: share((s) => s.anyDebt),
      pBurnout: share((s) => s.burnoutMonths > 0),
    };
  });
  return { runs: nRuns, style, worlds };
}

// ---------- Comparison across worlds ----------

export interface WorldScore { worldId: string; median: number; p10: number; p90: number; regret: number }
export interface Comparison { scores: WorldScore[]; tooClose: boolean; beats: number[][] /* beats[a][b] = share where a > b */ }

export function compareWorlds(ens: Ensemble, w: Weights, tieBand = 3, regretMargin = 2, timeCurve: TimeCurve = 'linear'): Comparison {
  const scores = ens.worlds.map((we) => we.summaries.map((s) => scoreOf(s, w, timeCurve)));
  const n = ens.runs;
  const res: WorldScore[] = ens.worlds.map((we, o) => {
    const sorted = Float64Array.from(scores[o]).sort();
    let regret = 0;
    for (let i = 0; i < n; i++) {
      let best = -Infinity;
      for (let o2 = 0; o2 < scores.length; o2++) if (o2 !== o) best = Math.max(best, scores[o2][i]);
      if (scores[o][i] < best - regretMargin) regret++;
    }
    return { worldId: we.worldId, median: percentileSorted(sorted, 50), p10: percentileSorted(sorted, 10), p90: percentileSorted(sorted, 90), regret: regret / n };
  });
  const meds = res.map((r) => r.median).sort((a, b) => b - a);
  const beats = scores.map((a) => scores.map((b) => { let k = 0; for (let i = 0; i < n; i++) if (a[i] > b[i]) k++; return k / n; }));
  return { scores: res, tooClose: meds.length > 1 && meds[0] - meds[1] < tieBand, beats };
}

// ---------- Player path ----------

export interface PathAnalysis {
  worldId: string;
  scorePlayer: number;
  scoreAuto: number;
  medianScore: number;
  luck: number;
  choices: number;
  betterThan: number; // share of ensemble runs with a lower score
  endingId: string;
  endingShare: number;
  rarity: EndingRarity;
  styleReadout: StyleReadout;
}
export interface StyleReadout { decisions: number; matches: Record<Style, number>; best: Style[]; custom: number }

export function simulatePath(scn: Scenario, content: Content, worldIndex: number, run: number, decisions: Decision[]): RunResult {
  return simulateWorld(scn, content, worldIndex, { run, mode: 'path', decisions, record: true });
}

export function styleReadout(applied: AppliedDecision[]): StyleReadout {
  const mine = applied.filter((a) => a.fromPlayer && a.kind !== 'auto');
  const matches = { cautious: 0, balanced: 0, bold: 0 } as Record<Style, number>;
  let custom = 0;
  for (const a of mine) { if (a.kind === 'custom') custom++; for (const s of a.styleMatches) matches[s]++; }
  const top = Math.max(...STYLES.map((s) => matches[s]));
  return { decisions: mine.length, matches, best: top > 0 ? STYLES.filter((s) => matches[s] === top) : [], custom };
}

/** Luck vs choices for a completed player path (6.20). */
export function analyzePath(scn: Scenario, content: Content, ens: Ensemble, worldIndex: number, path: RunResult, w: Weights, timeCurve: TimeCurve = 'linear'): PathAnalysis {
  if (!path.complete || !path.summary) throw new Error('Path is not complete');
  const we = ens.worlds[worldIndex];
  const autoRun = we.summaries[path.run] ?? simulateWorld(scn, content, worldIndex, { run: path.run, mode: 'ensemble', style: ens.style }).summary!;
  const sp = scoreOf(path.summary, w, timeCurve);
  const sa = scoreOf(autoRun, w, timeCurve);
  const all = we.summaries.map((s) => scoreOf(s, w, timeCurve));
  const med = median(all);
  const share = we.endingShares[path.summary.endingId] ?? 0;
  return {
    worldId: we.worldId,
    scorePlayer: sp,
    scoreAuto: sa,
    medianScore: med,
    luck: sa - med,
    choices: sp - sa,
    betterThan: all.filter((x) => x < sp).length / all.length,
    endingId: path.summary.endingId,
    endingShare: share,
    rarity: rarityOf(path.summary.endingId, share),
    styleReadout: styleReadout(path.applied),
  };
}

/** Effect of one decision on its own: the same path with that decision set to automatic (6.20). */
export function decisionEffect(
  scn: Scenario, content: Content, worldIndex: number, path: RunResult, decisions: Decision[],
  keyMomentId: string, occurrence: number, w: Weights, style?: Style,
): number {
  const alt = simulateWorld(scn, content, worldIndex, {
    run: path.run, mode: 'path', decisions, style: style ?? scn.style, autoMissing: true, forceAuto: new Set([decisionKey(keyMomentId, occurrence)]),
  });
  if (!alt.complete || !path.summary || !alt.summary) return NaN;
  return scoreOf(path.summary, w) - scoreOf(alt.summary, w);
}

/** Median 4-stat delta of one world between `base` and `edited`, locking Wealth scale to `base`. */
export function previewWorldDelta(base: Scenario, edited: Scenario, content: Content, wi: number, runs = 200) {
  const nRuns = Math.max(1, Math.round(runs));
  const lockedScale = wealthScale(base);
  const p50 = (scn: Scenario) => {
    const compiled = compileWorld(scn, content, wi);
    const wArr = new Float64Array(nRuns);
    const tArr = new Float64Array(nRuns);
    const mArr = new Float64Array(nRuns);
    const sArr = new Float64Array(nRuns);
    for (let i = 0; i < nRuns; i++) {
      const s = simulateWorld(scn, content, wi, { run: i, mode: 'ensemble', compiled, wealthScaleOverride: lockedScale }).summary!;
      wArr[i] = s.endWealth; tArr[i] = s.meanTime; mArr[i] = s.meanMood; sArr[i] = s.meanSecurity;
    }
    return { wealth: median(wArr), time: median(tArr), mood: median(mArr), security: median(sArr) };
  };
  const a = p50(base);
  const b = p50(edited);
  return { delta: { wealth: b.wealth - a.wealth, time: b.time - a.time, mood: b.mood - a.mood, security: b.security - a.security } };
}
