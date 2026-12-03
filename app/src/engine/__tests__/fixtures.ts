import type { Content, Decision, Scenario, World } from '../types.ts';
import { LOCALE_CN } from '../../content/locale-cn.ts';
import { JOB_KEY_MOMENTS, buildJobScenario } from '../../content/packs/job.ts';
import { simulateWorld, type RunResult } from '../sim.ts';

export const CONTENT: Content = { keyMoments: JOB_KEY_MOMENTS, locale: LOCALE_CN };

const u = (value: number, quote = '') => ({ value, source: 'user' as const, quote });

/** Persona P1 Lin Yue (manual 1.3), built through the real job-pack builder. */
export function linYue(overrides: Partial<Scenario> = {}): Scenario {
  const s = buildJobScenario({
    id: 'test-lin-yue', title: '要不要跳去大厂', sentence: '要不要跳去大厂，工资多25%但通勤90分钟',
    ageBand: '26-29', cityTier: 2, savings: '50to200k', style: 'balanced', session: 'normal',
    masterSeed: 20261118, startCalendarMonth: 1, now: '2026-11-18T00:00:00Z',
    worlds: [
      { id: 'a', name: '留下 Stay', traits: ['other'], isNewJob: false, grossMonthly: u(24000), workHoursPerWeek: u(45), commuteMinutesOneWay: u(25) },
      { id: 'b', name: '去大厂 Big company', traits: ['big_company'], isNewJob: true, grossMonthly: u(30000, '工资多25%'),
        workHoursPerWeek: u(55), commuteMinutesOneWay: u(90, '通勤90分钟'), probationMonths: 6 },
    ],
  });
  return { ...s, ...overrides };
}

/** World with no randomness at all (no risks, no ranges). */
export function deterministicWorld(base: World): World {
  const strip = <T extends object>(o: T): T => JSON.parse(JSON.stringify(o, (k, v) => (k === 'min' || k === 'max' ? undefined : v)));
  return { ...strip(base), risks: [], keyMoments: [] };
}

/** Plays a world's path, answering every key moment with `choose` (default: the scenario style's auto pick). */
export function playPath(
  scn: Scenario, wi: number, run: number,
  choose: (p: NonNullable<RunResult['pending']>) => Decision['pick'] = (p) => ({ kind: 'option', optionId: p.autoPicks[scn.style] }),
  content: Content = CONTENT,
): { result: RunResult; decisions: Decision[] } {
  const decisions: Decision[] = [];
  for (let guard = 0; guard < 50; guard++) {
    const r = simulateWorld(scn, content, wi, { run, mode: 'path', decisions, record: true });
    if (r.complete) return { result: r, decisions };
    const p = r.pending!;
    decisions.push({ id: `d${decisions.length}`, worldId: p.worldId, keyMomentId: p.keyMomentId, occurrence: p.occurrence, t: p.t, pick: choose(p) });
  }
  throw new Error('too many pauses');
}
