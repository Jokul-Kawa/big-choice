// Per-world story for the sand table: a diary line per month (or null), and yearly recaps.
import type { AppliedDecision, MonthRecord } from '../../engine/sim.ts';
import { CONTENT } from '../../content/index.ts';
import { diaryLine, type DiaryLine, type ExtraLine } from '../../content/diary.ts';
import { kmText, situationForKeyMoment, situations, type Situation, type WorldCtx } from '../../content/situation.ts';
import { yenShort } from '../../lib/format.ts';

/** The option's label as the card showed it (`sit`: the situation at the key moment, D58). */
export function optionLabel(keyMomentId: string, optionId: string, sit?: Situation): string {
  if (optionId === 'custom') return '自己的办法';
  const km = CONTENT.keyMoments[keyMomentId];
  return km ? kmText(km, sit).label(optionId) : optionId;
}

/** `newJobWorlds`: worlds after the first are new jobs (job and study packs); custom options are not, so no "新工作第一天" lines.
 * `extra`: this world's AI diary lines (D54, lib/enrichment.ts aiLinesFor).
 * `ctx`: the world's pack and kind (content/situation.ts worldCtx), so each line fits the world (D58). */
export function buildStory(months: MonthRecord[], applied: AppliedDecision[], wi: number, newJobWorlds = true, extra?: readonly ExtraLine[], ctx?: WorldCtx): Array<DiaryLine | null> {
  const recent: string[] = [];
  const sits = ctx ? situations(months, ctx) : undefined;
  return months.map((rec, i) => {
    const choice = applied.find((a) => a.fromPlayer && a.t === rec.t);
    const bonus = rec.ledger.filter((l) => l.cat === 'bonus').reduce((s, l) => s + l.amount, 0);
    const kmSit = choice && ctx ? situationForKeyMoment(months, ctx, rec.t, { employed: i > 0 ? months[i - 1].employed : rec.employed }) : undefined;
    const opts = {
      salt: wi,
      isNewJob: newJobWorlds && wi > 0, // job pack: world A is "stay", the others are new jobs
      choiceLabel: choice ? optionLabel(choice.keyMomentId, choice.optionId, kmSit) : undefined,
      bonus: bonus > 0 ? yenShort(bonus) : undefined,
      extra,
      sit: sits?.[i],
    };
    // Try a few wordings so the same line doesn't repeat within the last few entries.
    let line = diaryLine(rec, i > 0 ? months[i - 1] : null, opts);
    for (let v = 1; line && recent.includes(line.text) && v < 4; v++) line = diaryLine(rec, i > 0 ? months[i - 1] : null, { ...opts, variant: v });
    if (line && recent.includes(line.text) && !line.notable) line = null;
    if (line) { recent.push(line.text); if (recent.length > 4) recent.shift(); }
    return line;
  });
}

export interface YearRecap {
  year: number; saved: number; overtimeHours: number; commuteHours: number; bestMonth: number; worstMonth: number; events: number;
  /** D58: months in work (or building one's own thing), learning hours and average free hours, so a study year reads as one. */
  workMonths: number; studyHours: number; freeAvg: number;
}

/** Recap of year `year` (1-based) from the month records; null until that year is complete. */
export function yearRecap(months: MonthRecord[], initialCash: number, year: number): YearRecap | null {
  const slice = months.slice((year - 1) * 12, year * 12);
  if (slice.length < 12) return null;
  const startCash = year === 1 ? initialCash : months[(year - 1) * 12 - 1].cash;
  let best = slice[0], worst = slice[0];
  for (const m of slice) { if (m.mood > best.mood) best = m; if (m.mood < worst.mood) worst = m; }
  return {
    year,
    saved: slice[11].cash - startCash,
    overtimeHours: slice.reduce((s, m) => s + Math.max(0, m.workHours - 40) * 4.33, 0),
    commuteHours: slice.reduce((s, m) => s + m.commuteHours * 4.33, 0),
    bestMonth: best.calMonth,
    worstMonth: worst.calMonth,
    events: slice.reduce((s, m) => s + m.events.length, 0),
    workMonths: slice.filter((m) => m.employed || m.workHours > 0).length,
    studyHours: slice.reduce((s, m) => s + (m.employed ? 0 : m.studyHours) * 4.33, 0),
    freeAvg: slice.reduce((s, m) => s + m.freeHours, 0) / 12,
  };
}
