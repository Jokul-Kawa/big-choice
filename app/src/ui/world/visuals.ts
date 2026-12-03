// What a world looks like this month, as plain numbers derived ONLY from engine output (manual 9.2).
// Shared by the 3D world (world3d/) so every visual has one documented source; see the table in World3D.tsx.
import { clamp } from '../../engine/math.ts';
import type { World } from '../../engine/types.ts';
import type { MonthRecord } from '../../engine/sim.ts';
import { officeSpot } from './geometry.ts';
import { moodFace, type Face } from './characters.ts';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Weather = 'sun' | 'cloud' | 'rain' | 'storm';
export type BuildingKind = 'default' | 'big_company' | 'state_job' | 'startup' | 'study';
export type HomeProp = 'none' | 'suitcase' | 'books';
export type SceneryKind = 'metro' | 'city' | 'hometown' | 'abroad';

export interface WorldVisual {
  /** 0 = dusk, 1 = full day. Free hours/week: 40+ → 1, 5 → 0. */
  day: number;
  season: Season;
  weather: Weather;
  face: Face;
  mood: number;
  employed: boolean;
  /** Not at work: stands at home with a context-appropriate prop (books while studying, suitcase while unemployed/searching). */
  atHome: boolean;
  prop: HomeProp;
  burnout: boolean;
  /** Little storm cloud over the head: burnout, or ≥ 55 work h/week. */
  stressCloud: boolean;
  /** Coins in the pile (0–28), log scale of cash; red while cash < 0. */
  coins: number;
  inDebt: boolean;
  /** Office windows lit after hours: 1 per 5 work h/week above 40. */
  litWindows: number;
  /** Office height (floors) from company type. */
  floors: number;
  /** Architectural style of the destination landmark from world traits / exam track. */
  buildingKind: BuildingKind;
  /** City landscape flavour derived from city tier & world type (tier-1 metro, hometown hills/bridge, abroad red-brick bus). */
  scenery: SceneryKind;
  /** Companion partner stands near the house when the player's profile has a partner. */
  hasPartner: boolean;
  /** Owns their home this month (housing pack): upgrades house yard with warm homeowner touches. */
  ownsHome: boolean;
  commuteMin: number;
  /** Office position on the island in (u, v) ∈ [0, 1]², farther for a longer commute. */
  office: { u: number; v: number };
  /** Plant by the door: one stage per year since the decision (0–5). */
  plantStage: number;
  milestone: boolean;
  /** Positive boost event this month (promotion, big bonus, exam pass, etc.). */
  boost: boolean;
  /** Months since the decision (0 = decision day). */
  t: number;
}

export function coinCount(cash: number): number {
  return cash <= 0 ? 0 : clamp(Math.round((Math.log10(Math.max(cash, 1)) - 3) * 6), 0, 28);
}

export function officeFloors(world: World): number {
  const t = world.traits;
  return t.includes('big_company') ? 6 : t.includes('state_job') ? 4 : t.includes('startup') ? 3 : 4;
}

export function buildingKindOf(world: World, rec: MonthRecord | null): BuildingKind {
  const t = world.traits;
  const studying = !!rec?.flags.includes('studying') || (!rec && !!world.exams?.length);
  if (studying || (world.exams?.length && !(rec ? rec.employed : false))) return 'study';
  if (t.includes('big_company')) return 'big_company';
  if (t.includes('state_job')) return 'state_job';
  if (t.includes('startup')) return 'startup';
  return 'default';
}

export function sceneryKindOf(world: World, cityTier?: number): SceneryKind {
  if (/出国|留学|海外|英国|香港|澳洲|美国|新加坡/.test(world.name) || world.expenses.some((e) => /海外/.test(e.name))) return 'abroad';
  if (/回老家|老家|县城|小城|家乡/.test(world.name) || cityTier === 4) return 'hometown';
  if (cityTier === 1) return 'metro';
  return 'city';
}

export function worldVisual(world: World, rec: MonthRecord | null, initialCash: number, profile?: { cityTier?: number; hasPartner?: boolean }): WorldVisual {
  const { commuteMin, ou, ov } = officeSpot(world);
  const employed = rec ? rec.employed : !(world.employment?.startsOut);
  const free = rec ? rec.freeHours : 40;
  const mood = rec ? rec.mood : 0;
  const cash = rec ? rec.cash : initialCash;
  const work = rec ? rec.workHours : world.employment?.workHoursPerWeek.value ?? 40;
  const burnout = !!rec?.flags.includes('burnout');
  const cal = rec?.calMonth ?? 1;
  const season: Season = cal >= 3 && cal <= 5 ? 'spring' : cal >= 6 && cal <= 8 ? 'summer' : cal >= 9 && cal <= 11 ? 'autumn' : 'winter';
  const weather: Weather = mood < -5 ? 'storm' : mood < -2 || burnout ? 'rain' : mood <= 2 ? 'cloud' : 'sun';
  const floors = officeFloors(world);
  const t = rec?.t ?? 0;
  const atHome = !(rec ? rec.employed && !rec.searching : employed);
  const isStudying = !!rec?.flags.includes('studying')
    || (!employed && !rec?.searching && (!!world.exams?.length || world.employment?.outKind === 'study'));
  const prop: HomeProp = !atHome ? 'none' : isStudying ? 'books' : 'suitcase';
  return {
    day: clamp((free - 5) / 35, 0, 1),
    season, weather, mood, face: moodFace(mood), employed,
    atHome, prop,
    burnout,
    stressCloud: burnout || work >= 55,
    coins: coinCount(cash),
    inDebt: cash < 0,
    litWindows: employed ? clamp(Math.round((work - 40) / 5), 0, floors * 6) : 0,
    floors,
    buildingKind: buildingKindOf(world, rec),
    scenery: sceneryKindOf(world, profile?.cityTier),
    hasPartner: !!profile?.hasPartner,
    ownsHome: !!rec?.housing?.owns,
    commuteMin, office: { u: ou, v: ov },
    plantStage: clamp(Math.floor(t / 12), 0, 5),
    milestone: !!rec?.events.some((e) => e.kind === 'milestone'),
    boost: !!rec?.events.some((e) => e.kind === 'boost'),
    t,
  };
}

/** Accent colours of worlds A / B / C (brighter than the UI tokens so they read in 3D light). */
export const WORLD_ACCENT: Record<string, string> = { a: '#1FA08F', b: '#E0702E', c: '#7A6CE0' };
export const accentOf = (world: World, wi: number) => WORLD_ACCENT[world.color] ?? Object.values(WORLD_ACCENT)[wi % 3];
