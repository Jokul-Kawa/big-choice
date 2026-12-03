// Quick start (D59): the player's own tap answers are remembered on this device and pre-filled next game.
// Only answers the player actually tapped are stored; a default the player never touched stays a guess.
// Storage can be missing or blocked (private window), so every read and write is wrapped and the game
// works the same without it.
import type { AgeBand, Session, Style } from '../../engine/types.ts';
import { FAMILY_SUPPORT, HOUSING_CITIES, HOUSING_SAVINGS_BANDS, SAVINGS_BANDS, type FamilySupport, type HousingSavingsBand, type SavingsBand, type Tier } from '../../content/locale-cn.ts';
import { STAGE_LABEL, type StudyStage } from '../../content/packs/study.ts';
import { STYLE_LABEL } from '../../content/copy.ts';
import { isCharacterId, type CharacterId } from '../world/characters.ts';

export interface Answers {
  ageBand?: AgeBand;
  savings?: SavingsBand | 'skip';
  cityTier?: Tier;
  hasPartner?: boolean;
  style?: Style;
  session?: Session;
  stage?: StudyStage;
  family?: FamilySupport;
  housingCity?: string;
  housingSavings?: HousingSavingsBand | 'skip';
  couple?: boolean;
  character?: CharacterId;
}
export type AnswerKey = keyof Answers;

export const ANSWERS_KEY = 'rs.setup.answers.v1';
export const AGES: AgeBand[] = ['18-21', '22-25', '26-29', '30-34', '35-39', '40-45'];

/** Defaults used when the player hasn't answered (shown as "?" guesses, never stored as the player's). */
export const GUESS = { ageBand: '26-29' as AgeBand, style: 'balanced' as Style, stage: 'junior' as StudyStage, family: 'some' as FamilySupport, cityTier: 2 as Tier };

const oneOf = <T>(v: unknown, ok: readonly T[]): T | undefined => (ok.includes(v as T) ? (v as T) : undefined);

/** Keeps only valid values, so an old or hand-edited entry can never break a setup screen. */
export function cleanAnswers(raw: unknown): Answers {
  if (!raw || typeof raw !== 'object') return {};
  const j = raw as Record<string, unknown>;
  const a: Answers = {
    ageBand: oneOf(j.ageBand, AGES),
    savings: oneOf(j.savings, [...Object.keys(SAVINGS_BANDS), 'skip'] as Array<SavingsBand | 'skip'>),
    cityTier: oneOf(j.cityTier, [1, 2, 3, 4] as Tier[]),
    hasPartner: typeof j.hasPartner === 'boolean' ? j.hasPartner : undefined,
    style: oneOf(j.style, Object.keys(STYLE_LABEL) as Style[]),
    session: oneOf(j.session, ['quick', 'normal'] as Session[]),
    stage: oneOf(j.stage, Object.keys(STAGE_LABEL) as StudyStage[]),
    family: oneOf(j.family, Object.keys(FAMILY_SUPPORT) as FamilySupport[]),
    housingCity: oneOf(j.housingCity, HOUSING_CITIES.map((c) => c.name)),
    housingSavings: oneOf(j.housingSavings, [...Object.keys(HOUSING_SAVINGS_BANDS), 'skip'] as Array<HousingSavingsBand | 'skip'>),
    couple: typeof j.couple === 'boolean' ? j.couple : undefined,
    character: isCharacterId(j.character) ? j.character : undefined,
  };
  for (const k of Object.keys(a) as AnswerKey[]) if (a[k] === undefined) delete a[k];
  return a;
}

export function loadAnswers(): Answers {
  try {
    const raw = globalThis.localStorage?.getItem(ANSWERS_KEY);
    return raw ? cleanAnswers(JSON.parse(raw)) : {};
  } catch { return {}; }
}

/** Merges the given answers into the stored ones (undefined values are ignored). */
export function saveAnswers(p: Answers): void {
  const clean = cleanAnswers(p);
  if (!Object.keys(clean).length) return;
  try { globalThis.localStorage?.setItem(ANSWERS_KEY, JSON.stringify({ ...loadAnswers(), ...clean })); } catch { /* storage blocked: remember nothing */ }
}

export function forgetAnswers(): void {
  try { globalThis.localStorage?.removeItem(ANSWERS_KEY); } catch { /* nothing stored */ }
}

/** Where a tap answer currently comes from: the player tapped it (now or last game), or it is a guess. */
export interface Picks { tapped: AnswerKey[]; remembered: AnswerKey[] }
export const NO_PICKS: Picks = { tapped: [], remembered: [] };

/** The draft patch that marks `k` as tapped now (it is no longer "上次的"). */
export function tap(p: Picks, k: AnswerKey): Picks {
  return { tapped: p.tapped.includes(k) ? p.tapped : [...p.tapped, k], remembered: p.remembered.filter((x) => x !== k) };
}

/** A tap question's state for its tag: the player's (tapped now / last game) or a "?" guess (value null). */
export function pickState(value: unknown, k: AnswerKey, p: Picks): 'guess' | 'remembered' | 'mine' {
  if (value === null || value === undefined) return 'guess';
  return p.remembered.includes(k) ? 'remembered' : 'mine';
}

/** Stores the values of the keys the player tapped in this draft. */
export function rememberTapped(p: Picks, values: Answers): void {
  const out: Answers = {};
  for (const k of p.tapped) (out as Record<string, unknown>)[k] = values[k];
  saveAnswers(out);
}
