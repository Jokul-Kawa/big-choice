// Applying AI option enrichment (manual 8.1 option enricher, D54). Pure functions, no DOM and no UI, so the
// same flow can run from the play screen (⚙ 调整 → 🤖 让 AI 细化选项) or later from a setup screen:
//   const ctx = await enrichContextFor(scn, CONTENT, runs);        // what the AI may touch
//   const proposal = await aiEnrich(settings, ctx, signal);         // ai/enricher.ts: validated + clamped
//   const next = applyEnrichment(scn, pickAccepted(proposal, ids)); // the player's ticks
//   await useGame.getState().applyScenario(next);                   // re-runs the futures, decisions kept
// The engine never reads the record (`scn.ai`); it reads only the values and risks written into the worlds,
// so a scenario simulates the same way every time.
import type { AiEnrichmentRecord, Content, Risk, Scenario } from '../engine/types.ts';
import { buildEnrichContext, ENRICH_LIMITS, type EnrichContext, type Enrichment } from '../ai/enricher.ts';
import { allGuessRefs, getGuess, setGuess, writeGuess } from './guesses.ts';
import { limitViewAt } from './customBlocks.ts';

export const AI_RISK_PREFIX = 'ai_event_';
/** Card titles of AI events start with this mark, so the player can tell them from authored events. */
export const AI_MARK = '🤖';

/** What the AI may touch: guessed values of the scenario as it was before any earlier enrichment. */
export function enrichContextFor(scn: Scenario, content: Content, runs: number[]): EnrichContext {
  const base = removeEnrichment(scn);
  const views = base.options.map((_, wi) => limitViewAt(base, content, [wi], 1, runs));
  return buildEnrichContext(base, views);
}

/** The proposals the player ticked. */
export function pickAccepted(e: Enrichment, ids: ReadonlySet<string>): Enrichment {
  return { values: e.values.filter((v) => ids.has(v.id)), events: e.events.filter((v) => ids.has(v.id)), lines: e.lines.filter((v) => ids.has(v.id)), dropped: [] };
}

const sameNum = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Returns a new scenario with the accepted proposals applied. A previous enrichment is undone first, so
 * applying twice never stacks. A value the player typed is never overwritten. Same input → same output.
 * `now` sets updatedAt / appliedAt (omit to keep updatedAt, as in tests).
 */
export function applyEnrichment(scn: Scenario, acc: Enrichment, now?: string): Scenario {
  const base = removeEnrichment(scn);
  const next: Scenario = structuredClone(base);
  const record: AiEnrichmentRecord = {
    appliedAt: now ?? base.updatedAt,
    original: { options: structuredClone(base.options), savings: structuredClone(base.baseline.savings) },
    values: [], events: [], lines: [],
  };
  for (const v of acc.values) {
    const ref = allGuessRefs(next).find((r) => r.input.key === v.guess.input.key && r.worldIndex === v.guess.ref.worldIndex);
    const cur = ref && getGuess(next, ref);
    if (!ref || !cur || cur.source === 'user') continue;
    const value = Math.min(v.guess.max, Math.max(v.guess.min, v.value)); // clamp again: proposals may be built by other code
    const keepRange = cur.min !== undefined && cur.max !== undefined && value >= Math.min(cur.min, cur.max) && value <= Math.max(cur.min, cur.max);
    const after = { value, ...(keepRange ? { min: cur.min, max: cur.max } : {}), source: 'ai_assumed' as const, note: v.reason ? `AI 估：${v.reason}` : 'AI 估' };
    writeGuess(next, ref, after, 'AI 估');
    record.values.push({ worldIndex: ref.worldIndex, key: ref.input.key, label: ref.input.label, before: structuredClone(cur), after, reason: v.reason });
  }
  const perWorld = new Map<number, number>();
  for (const e of acc.events) {
    const w = next.options[e.worldIndex];
    if (!w) continue;
    const k = (perWorld.get(e.worldIndex) ?? 0) + 1;
    if (k > ENRICH_LIMITS.eventsPerWorld) continue;
    perWorld.set(e.worldIndex, k);
    const id = `${AI_RISK_PREFIX}${k}`;
    const p = Math.min(ENRICH_LIMITS.eventProbMax, Math.max(ENRICH_LIMITS.eventProbMin, e.probPerYear));
    const risk: Risk = {
      id,
      catalogId: `ai:${w.id}:${k}`, // own random stream: adding it never shifts the luck of other events (CRN)
      name: e.title,
      probPerYear: { value: p, source: 'ai_assumed', note: e.story },
      maxOccurrences: ENRICH_LIMITS.eventMaxOccurrences,
      cooldownMonths: ENRICH_LIMITS.eventCooldownMonths,
      effects: structuredClone(e.effects),
      severity: {},
      card: { title: `${AI_MARK}${e.title}`, kind: e.kind },
      baseRate: { kind: 'assumption', label: `AI 估 每年约${Math.round(p * 100)}%` },
    };
    w.risks.push(risk);
    record.events.push({ worldIndex: e.worldIndex, riskId: id, title: e.title, story: e.story });
  }
  for (const l of acc.lines) if (next.options[l.worldIndex]) record.lines.push({ worldIndex: l.worldIndex, text: l.text, when: l.when });
  if (!record.values.length && !record.events.length && !record.lines.length) return base;
  next.ai = record;
  if (now) next.updatedAt = now;
  return next;
}

/**
 * Undoes the enrichment: the worlds and savings come back exactly as they were, and any value the player
 * typed after the enrichment is typed in again. Without an enrichment the scenario is returned unchanged.
 */
export function removeEnrichment(scn: Scenario, now?: string): Scenario {
  if (!scn.ai) return scn;
  const { ai, ...rest } = scn;
  let next: Scenario = { ...structuredClone(rest), options: structuredClone(ai.original.options), baseline: { ...structuredClone(rest.baseline), savings: structuredClone(ai.original.savings) } };
  for (const ref of allGuessRefs(scn)) {
    const cur = getGuess(scn, ref);
    const was = getGuess(next, ref);
    if (cur?.source === 'user' && !sameNum(cur, was)) next = setGuess(next, ref, cur.value, next.updatedAt);
  }
  if (now) next.updatedAt = now;
  return next;
}

/** AI diary lines of world `wi` (empty without an enrichment). */
export const aiLinesFor = (scn: Scenario | undefined, wi: number) => (scn?.ai?.lines ?? []).filter((l) => l.worldIndex === wi);

/** Counts for the menu and the review sheet. */
export const enrichmentCounts = (scn: Scenario | undefined) => ({ values: scn?.ai?.values.length ?? 0, events: scn?.ai?.events.length ?? 0, lines: scn?.ai?.lines.length ?? 0 });
