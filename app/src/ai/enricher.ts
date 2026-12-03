// Option enricher, 选项细化 (manual 8.1, D54). One AI call per scenario. The AI sees the sentence, the
// pack/template, the option names, a coarse profile and the list of GUESSED values with their allowed
// ranges; it proposes (1) estimates for those guesses that fit each option, (2) up to 3 option-specific
// events per world and (3) up to 8 diary lines per world. Code validates every item: bad items are
// dropped and counted, values are clamped into the typical range, event blocks go through the same
// limits as player-written options, and text loses digits and advice. Nothing here touches results:
// applying is lib/enrichment.ts (applyEnrichment), and the engine then simulates as usual.
import type { AiLineWhen, Num, Scenario } from '../engine/types.ts';
import type { MainInput } from '../content/copy.ts';
import { allGuessRefs, getGuess, type GuessRef } from '../lib/guesses.ts';
import { clampSimple, engineClamp, viewFromLimits, type LimitView, type SimpleBlock } from '../lib/customBlocks.ts';
import { asArr, asNum, asObj, asStr } from './json.ts';
import { AiValidationError, completeJson } from './client.ts';
import { BANNED, CATALOGUE, parseBlocks } from './translator.ts';
import type { AiSettings } from './settings.ts';

// ---------- limits (the contract; docs/ai-interface.md lists them) ----------

export const ENRICH_LIMITS = {
  /** Fields without a typical range may move at most this share of the typical value either way. */
  noRangeShare: 0.3,
  eventsPerWorld: 3,
  eventProbMin: 0.01,
  eventProbMax: 0.25,
  eventTitleChars: 10,
  eventStoryChars: 40,
  /** An AI event fires at most this often in one run, at least a year apart. */
  eventMaxOccurrences: 2,
  eventCooldownMonths: 12,
  linesPerWorld: 8,
  lineChars: 24,
  reasonChars: 30,
} as const;

export const LINE_WHEN: readonly AiLineWhen[] = ['working', 'resting', 'searching', 'studying', 'building', 'any'];
const LETTERS = ['A', 'B', 'C', 'D'];
export const worldLetter = (wi: number) => LETTERS[wi] ?? String(wi + 1);

// ---------- input ----------

/** One guessed value the AI may estimate. Values sent to the AI are in display units (value × scale). */
export interface EnrichGuess {
  /** Unique within the call: "<world letter>.<key>" or "all.<key>" for shared values. */
  id: string;
  ref: GuessRef;
  input: MainInput;
  current: Num;
  /** Allowed raw range: the typical range, or ±30% when the field has none. */
  min: number;
  max: number;
}
export interface EnrichContext {
  scn: Scenario;
  guesses: EnrichGuess[];
  /** Per world: cash and take-home that bound event blocks (same as a planned event, 6.18). */
  views: LimitView[];
}

const lowHigh = (n: Num): [number, number] => {
  if (n.min !== undefined && n.max !== undefined) return [Math.min(n.min, n.max), Math.max(n.min, n.max)];
  const d = Math.abs(n.value) * ENRICH_LIMITS.noRangeShare;
  return [n.value - d, n.value + d];
};

/** Collects the guessed values (never one the player typed: source 'user'). */
export function buildEnrichContext(scn: Scenario, views: LimitView[]): EnrichContext {
  const guesses: EnrichGuess[] = [];
  for (const ref of allGuessRefs(scn)) {
    const current = getGuess(scn, ref);
    if (!current || current.source === 'user') continue;
    const [min, max] = lowHigh(current);
    if (!(max > min)) continue; // a 0 with no range has nothing to estimate
    guesses.push({ id: `${ref.worldIndex === null ? 'all' : worldLetter(ref.worldIndex)}.${ref.input.key}`, ref, input: ref.input, current, min, max });
  }
  return { scn, guesses, views };
}

const templateOf = (scn: Scenario): string => (scn.pack === 'custom' ? scn.packVersion.split(':').slice(1).join(':') || 'builder' : scn.pack);
const disp = (g: EnrichGuess, x: number) => {
  const v = x * (g.input.scale ?? 1);
  return +v.toFixed(g.input.scale || !Number.isInteger(v) ? 1 : 0);
};

/**
 * The user message: the sentence plus coarse, non-identifying facts (8.6). No amount the player typed,
 * no notes, no lines to yourself, no names. Guessed values are typical-table values, not the player's.
 */
export function enrichUserMessage(ctx: EnrichContext): string {
  const { scn } = ctx;
  const payload = {
    sentence: scn.sentence,
    pack: scn.pack,
    template: templateOf(scn),
    worlds: scn.options.map((w, wi) => ({ world: worldLetter(wi), name: w.name.split(' ')[0] })),
    profile: { ageBand: scn.profile.ageBand, cityTier: scn.profile.cityTier, partner: !!scn.profile.hasPartner },
    years: Math.round(scn.horizonMonths / 12),
    guesses: ctx.guesses.map((g) => ({
      world: g.ref.worldIndex === null ? 'all' : worldLetter(g.ref.worldIndex), ref: g.input.key, label: g.input.label, unit: g.input.unit,
      typical: disp(g, g.current.value), min: disp(g, g.min), max: disp(g, g.max),
    })),
  };
  return JSON.stringify(payload);
}

export function enricherSystemPrompt(today: string): string {
  const L = ENRICH_LIMITS;
  return [
    `你是「人生沙盘」的选项细化助手。今天是 ${today}。玩家在比较几个选项，每个选项是一个世界（A、B、C）。结果由玩家设备上的模拟算出，你不给结果、不评价哪个好。只输出一个 JSON 对象。`,
    '你做三件事，让每个世界更贴近它这个具体的选项、彼此更不一样：',
    `1. values：只改 guesses 里列出的猜测值（world + ref 必须照抄），给出更贴近这个选项和这个人的估计；单位与 unit 相同，必须在 min–max 之间；reason 一句不超过 ${L.reasonChars} 字的中文理由，不写数字。没把握就不写。`,
    `2. events：每个世界最多 ${L.eventsPerWorld} 件这个选项特有、可能发生的事（如考公：遴选机会；创业：大客户跑了）。title 不超过 ${L.eventTitleChars} 字，story 不超过 ${L.eventStoryChars} 字，都不写数字；kind 是 risk（坏事）或 boost（好事）；probPerYear 是每年发生的概率，${L.eventProbMin}–${L.eventProbMax}；blocks 是发生时的效果，用下面的积木。`,
    `3. lines：每个世界最多 ${L.linesPerWorld} 句生活日记，每句不超过 ${L.lineChars} 字，不写数字，轻松但不嘲讽；when 只能是 ${LINE_WHEN.join(' / ')}（上班 / 休息 / 找工作 / 读书备考 / 自己创业起步 / 任何时候）。`,
    '禁止：给建议或评价哪个选项更好（不许出现"你应该""建议你选""最好的选择"）；编造玩家说过的话；写出结果数字。',
    CATALOGUE,
    '输出格式：{"values":[{"world":"B","ref":"gross","value":10500,"reason":"大厂同岗位一般高一些"}],"events":[{"world":"B","title":"项目被砍","story":"业务调整，组里的项目停了","kind":"risk","probPerYear":0.1,"blocks":[{"kind":"mood","value":-2}]}],"lines":[{"world":"A","text":"工位上的绿萝又长高了","when":"working"}]}',
  ].join('\n');
}

// ---------- output ----------

export interface ValueProposal {
  id: string;
  guess: EnrichGuess;
  /** Raw value after the clamp. */
  value: number;
  /** The AI's number was outside the allowed range and was pulled in. */
  clamped: boolean;
  reason: string;
}
export interface EventProposal {
  id: string;
  worldIndex: number;
  title: string;
  story: string;
  kind: 'risk' | 'boost';
  probPerYear: number;
  blocks: SimpleBlock[];
  /** Clamped engine blocks (customBlocks.clampSimple, then the engine's clampCustom). */
  effects: ReturnType<typeof engineClamp>['blocks'];
  notes: string[];
}
export interface LineProposal { id: string; worldIndex: number; text: string; when: AiLineWhen }
export interface Enrichment {
  values: ValueProposal[];
  events: EventProposal[];
  lines: LineProposal[];
  /** Items that failed validation, with the reason (shown as a count). */
  dropped: { what: string; why: string }[];
}

const DIGITS = /[0-9０-９]/g;
const HAS_DIGIT = /[0-9０-９]/;
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
/** Rounds a value inside [min, max] to a step that suits its unit, staying inside the range. */
function tidy(g: EnrichGuess, x: number): number {
  const step = g.input.scale ? 0.001 : g.input.unit.startsWith('¥') ? (Math.abs(g.current.value) >= 1000 ? 100 : 10) : 1;
  const fix = (y: number) => +y.toFixed(6);
  let y = fix(Math.round(x / step) * step);
  if (y > g.max) y = fix(Math.floor(g.max / step) * step);
  if (y < g.min) y = fix(Math.ceil(g.min / step) * step);
  return y >= g.min && y <= g.max ? y : x; // a range narrower than one step: keep the exact value
}
const worldIndexOf = (v: unknown, n: number): number | undefined => {
  const s = asStr(v)?.trim().toUpperCase();
  const i = s ? LETTERS.indexOf(s) : -1;
  return i >= 0 && i < n ? i : undefined;
};

/** Validates the model's JSON against the context. Throws only if no part has the right shape (so the client retries). */
export function parseEnrichment(j: Record<string, unknown>, ctx: EnrichContext): Enrichment {
  if (!Array.isArray(j.values) && !Array.isArray(j.events) && !Array.isArray(j.lines)) throw new AiValidationError('需要 values / events / lines 数组');
  const L = ENRICH_LIMITS;
  const n = ctx.scn.options.length;
  const dropped: Enrichment['dropped'] = [];
  const drop = (x: unknown, why: string) => dropped.push({ what: JSON.stringify(x)?.slice(0, 60) ?? '', why });

  // values
  const values: ValueProposal[] = [];
  const seen = new Set<string>();
  for (const x of asArr(j.values)) {
    const o = asObj(x);
    const ref = asStr(o?.ref)?.trim();
    const wRaw = asStr(o?.world)?.trim();
    const g = ctx.guesses.find((c) => c.input.key === ref && (c.ref.worldIndex === null || worldIndexOf(wRaw, n) === c.ref.worldIndex));
    const v = asNum(o?.value);
    if (!g) { drop(x, '不是列表里的猜测值（或是你自己填的）'); continue; }
    if (v === undefined) { drop(x, '数值无效'); continue; }
    if (seen.has(g.id)) { drop(x, '重复'); continue; }
    seen.add(g.id);
    const raw = v / (g.input.scale ?? 1);
    const value = tidy(g, Math.min(g.max, Math.max(g.min, raw)));
    if (Math.abs(value - g.current.value) < 1e-9) { drop(x, '和现在一样'); continue; }
    let reason = clean(asStr(o?.reason) ?? '').slice(0, L.reasonChars);
    if (BANNED.test(reason) || HAS_DIGIT.test(reason)) reason = '';
    values.push({ id: `v:${g.id}`, guess: g, value, clamped: raw < g.min || raw > g.max, reason });
  }

  // events
  const events: EventProposal[] = [];
  const perWorld = new Array<number>(n).fill(0);
  for (const x of asArr(j.events)) {
    const o = asObj(x);
    const wi = worldIndexOf(o?.world, n);
    if (wi === undefined) { drop(x, '世界不对'); continue; }
    if (perWorld[wi] >= L.eventsPerWorld) { drop(x, `每个世界最多 ${L.eventsPerWorld} 件事`); continue; }
    const title = clean((asStr(o?.title) ?? '').replace(DIGITS, '')).slice(0, L.eventTitleChars);
    const story = clean((asStr(o?.story) ?? '').replace(DIGITS, '')).slice(0, L.eventStoryChars);
    if (!title) { drop(x, '没有标题'); continue; }
    if (BANNED.test(title) || BANNED.test(story)) { drop(x, '含有建议的话'); continue; }
    const p = asNum(o?.probPerYear);
    if (p === undefined || !(p > 0)) { drop(x, '概率无效'); continue; }
    const probPerYear = Math.min(L.eventProbMax, Math.max(L.eventProbMin, p));
    const { blocks: parsed } = parseBlocks(o?.blocks);
    const view = ctx.views[wi] ?? { cash: 0, takeHome: 0 };
    const cl = clampSimple(parsed, view);
    const eng = engineClamp(cl.blocks, viewFromLimits(view));
    if (eng.blocks.length === 0) { drop(x, '没有能用的效果积木'); continue; }
    const kind = o?.kind === 'boost' ? 'boost' : 'risk';
    perWorld[wi]++;
    events.push({ id: `e:${worldLetter(wi)}:${perWorld[wi]}`, worldIndex: wi, title, story, kind, probPerYear, blocks: cl.blocks, effects: eng.blocks,
      notes: [...(p > L.eventProbMax ? [`概率从每年 ${Math.round(p * 100)}% 调到 ${Math.round(probPerYear * 100)}%`] : []), ...cl.notes.map((c) => c.text)] });
  }

  // lines
  const lines: LineProposal[] = [];
  const linesPer = new Array<number>(n).fill(0);
  for (const x of asArr(j.lines)) {
    const o = asObj(x);
    const wi = worldIndexOf(o?.world, n);
    if (wi === undefined) { drop(x, '世界不对'); continue; }
    if (linesPer[wi] >= L.linesPerWorld) { drop(x, `每个世界最多 ${L.linesPerWorld} 句`); continue; }
    const raw = asStr(o?.text) ?? '';
    if (BANNED.test(raw)) { drop(x, '含有建议的话'); continue; }
    const text = clean(raw.replace(DIGITS, ''));
    if (!text) { drop(x, '空的'); continue; }
    if ([...text].length > L.lineChars) { drop(x, `超过 ${L.lineChars} 个字`); continue; }
    const when = LINE_WHEN.includes(o?.when as AiLineWhen) ? (o!.when as AiLineWhen) : 'any';
    linesPer[wi]++;
    lines.push({ id: `l:${worldLetter(wi)}:${linesPer[wi]}`, worldIndex: wi, text, when });
  }
  return { values, events, lines, dropped };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Whole-call deadline: the enricher writes far more than a translator, so it gets 4× the setting (60–600 s). */
export const enrichTimeoutSec = (s: AiSettings) => Math.min(600, Math.max(60, s.timeoutSec * 4));

export function aiEnrich(s: AiSettings, ctx: EnrichContext, signal?: AbortSignal): Promise<Enrichment> {
  const n = ctx.scn.options.length;
  return completeJson(s, {
    system: enricherSystemPrompt(today()),
    user: enrichUserMessage(ctx),
    maxTokens: 600 + 700 * n,
    temperature: 0.3, // a little variety in the lines; the result is stored, so play stays deterministic
    timeoutSec: enrichTimeoutSec(s),
    validate: (j) => parseEnrichment(j, ctx),
  }, signal);
}
