// 人生纪念册 (manual §15.2, D55): the data for a printable keepsake of one finished decision. Pure: every number and
// line comes from the engine run, the existing poster model (stats, futures lines) and the results debrief
// (turning points), plus the player's own notes. Rendered by KeepsakePages.tsx (four A4 pages).
import type { Decision, Scenario } from '../../engine/types.ts';
import type { Ensemble } from '../../engine/ensemble.ts';
import { analyzePath } from '../../engine/ensemble.ts';
import type { RunResult } from '../../engine/sim.ts';
import type { BadLuckOverlay } from '../../engine/badluck.ts';
import { ENDING_BY_ID } from '../../engine/endings.ts';
import { CONTENT } from '../../content/index.ts';
import { ENDING_COPY, ENDING_COPY_FALLBACK, ENDING_WHY } from '../../content/copy.ts';
import { monthLabel } from '../../lib/format.ts';
import { turningPoints } from '../../lib/debrief.ts';
import { buildPoster, DEFAULT_POSTER, type PosterStat } from '../poster/posterModel.ts';

/** Page names (captions, file names, page headings). */
export const PAGE_TITLES = ['封面', '世界对比', '人生地图', '结局和你的话'];

export interface KeepsakeOptions { hideAmounts: boolean; showSentence: boolean }
export const DEFAULT_KEEPSAKE: KeepsakeOptions = { hideAmounts: true, showSentence: true };

export interface KsTurn { when: string; title: string; picked?: string; auto?: boolean; note?: string; level: 1 | 2 | 3; decision: boolean }
export interface KsNote { wi: number; when: string; moment: string; note: string }
export interface KsWorld {
  wi: number;
  name: string;
  endingId: string;
  icon: string;
  endingName: string;
  endingLine: string;
  why: string;
  rarityText: string;
  futuresLine: string;
  betterLine: string;
  luckLine: string;
  stats: PosterStat[];
  /** Mood band per month, 1 (很累) … 7 (开心), the life map's seven bands. */
  moodBands: number[];
  kmMonths: number[];
  turns: KsTurn[];
  badLuck: boolean;
}
export interface KeepsakeModel {
  title: string;
  sentence?: string;
  years: number;
  dateLabel: string;
  worlds: KsWorld[];
  notes: KsNote[];
  reflection?: string;
  footer: string;
}

/** The life map's seven mood bands (ui/results/LifeMap.tsx). */
export const moodBand7 = (mood: number) => (mood >= 3 ? 7 : mood >= 1.5 ? 6 : mood >= 0.5 ? 5 : mood > -0.5 ? 4 : mood > -1.5 ? 3 : mood > -3 ? 2 : 1);

export interface KsPath { run: number; decisions: Decision[]; result: RunResult; badLuck?: BadLuckOverlay }

export function buildKeepsake(scn: Scenario, ens: Ensemble, paths: KsPath[], weights: Scenario['weights'], opt: KeepsakeOptions, reflection = '', now = new Date()): KeepsakeModel {
  const years = Math.round(scn.horizonMonths / 12);
  const worlds: KsWorld[] = paths.map((p, wi) => {
    const a = analyzePath(scn, CONTENT, ens, wi, p.result, weights);
    const poster = buildPoster(scn, ens, wi, p.result, a, { ...DEFAULT_POSTER, hideAmounts: opt.hideAmounts }, now);
    const c = ENDING_COPY[a.endingId] ?? ENDING_COPY_FALLBACK;
    const turns = turningPoints(scn, CONTENT, wi, p.result, p.decisions, { badLuck: p.badLuck, max: 5 });
    return {
      wi, name: scn.options[wi].name, endingId: a.endingId, icon: c.icon, endingName: ENDING_BY_ID[a.endingId]?.zh ?? a.endingId,
      endingLine: c.line, why: ENDING_WHY[a.endingId] ?? '', rarityText: poster.rarityText,
      futuresLine: poster.futuresLine, betterLine: poster.betterLine, luckLine: poster.luckLine,
      // amounts in turning points are left out of the book; the stats above carry the numbers
      stats: poster.stats,
      moodBands: p.result.months.map((m) => moodBand7(m.mood)),
      kmMonths: poster.kmMonths,
      turns: turns.map((tp) => ({ when: monthLabel(tp.t, scn), title: tp.title, picked: tp.picked, auto: tp.auto, note: tp.note, level: tp.level, decision: tp.kind === 'decision' })),
      badLuck: !!p.badLuck,
    };
  });
  const notes: KsNote[] = paths.flatMap((p, wi) => p.decisions.filter((d) => d.note?.trim()).map((d) => ({
    wi, when: monthLabel(d.t, scn), moment: (CONTENT.keyMoments[d.keyMomentId]?.title ?? '').split(' ')[0], note: d.note!.trim(),
  })));
  return {
    title: scn.title,
    sentence: opt.showSentence && scn.sentence ? scn.sentence : undefined,
    years,
    dateLabel: `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`,
    worlds,
    notes,
    reflection: reflection.trim() || undefined,
    footer: '人生沙盘 · 仅供推演参考，不是预测',
  };
}

/** Every text printed in the book (for the hide-amounts check). */
export function keepsakeTexts(m: KeepsakeModel): string[] {
  return [m.title, m.sentence ?? '', m.dateLabel, m.footer, m.reflection ?? '', ...m.notes.flatMap((n) => [n.when, n.moment, n.note]),
    ...m.worlds.flatMap((w) => [w.name, w.endingName, w.endingLine, w.why, w.rarityText, w.futuresLine, w.betterLine, w.luckLine,
      ...w.stats.flatMap((s) => [s.label, s.value, s.sub ?? '', s.range]), ...w.turns.flatMap((t) => [t.when, t.title, t.picked ?? '', t.note ?? ''])])];
}
