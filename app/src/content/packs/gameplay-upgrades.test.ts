import { describe, expect, it } from 'vitest';
import { CUSTOM_TEMPLATES, matchCustomTemplate } from './customTemplates.ts';
import { readCustomSentence } from './customSentence.ts';
import {
  ALL_CHALLENGES, challengeOfScenario, LIFE_CHALLENGES, loadClearedChallenges, RANDOM_CHALLENGE, RANDOM_COMBO_COUNT, recordClearedChallenge,
} from './challenges.ts';
import { buildTacticEvent, TACTICS, tacticsUsedIn } from '../tactics.ts';
import { CONTENT } from '../index.ts';
import { simulateWorld } from '../../engine/sim.ts';
import { buildStudyScenario } from './study.ts';
import { FAMILY_SUPPORT, type FamilySupport } from '../locale-cn.ts';

describe('12 custom templates & smart offline sentence understanding', () => {
  it('provides 12 ready-to-play custom templates and routes new archetypes cleanly', () => {
    expect(CUSTOM_TEMPLATES).toHaveLength(12);
    expect(matchCustomTemplate('要不要进体制内求稳')?.id).toBe('system');
    expect(matchCustomTemplate('异地恋要不要搬去另一半的城市')?.id).toBe('relocate');
    expect(matchCustomTemplate('辞职做自媒体还是继续上班')?.id).toBe('freelance');
    expect(matchCustomTemplate('要不要极简攒钱提前退休')?.id).toBe('fire');
  });

  it('infers differentiated parameters offline for free-form dilemmas without AI', () => {
    const r = readCustomSentence('辞职去大理开民宿还是留在杭州上班，月薪2万996？');
    expect(r.worlds[0].tier).toBe(4);
    expect(r.worlds[0].stability).toBe('unstable');
    expect(r.worlds[0].oneOff).toBe(-120000);
    expect(r.worlds[1].tier).toBe(2);
    expect(r.smartSummary).toContain('无需 AI');

    const p = readCustomSentence('去上海陪对象还是留在成都？');
    expect(p.hasPartner).toBe(true);
    expect(p.worlds[0].feeling).toBe('happy');
  });
});

describe('1-tap challenges & 120-combo random blindbox', () => {
  it('every curated challenge and random blindbox simulates cleanly, reports live progress and evaluates its goal', () => {
    // 6 curated challenges fill 3×2 on desktop and 2×3 on tablet without an empty slot.
    expect(LIFE_CHALLENGES).toHaveLength(6);
    expect(RANDOM_COMBO_COUNT).toBe(120);
    for (const c of ALL_CHALLENGES) {
      const scn = c.build(20261201);
      expect(challengeOfScenario(scn)?.id).toBe(c.id);
      const runs = scn.options.map((_, wi) => simulateWorld(scn, CONTENT, wi, { run: 0, mode: 'path', record: true, autoMissing: true }));
      expect(runs.every((r) => r.complete)).toBe(true);
      expect(c.liveProgress(runs, runs.map(() => 0)).length).toBeGreaterThan(0);
      const mid = c.liveProgress(runs, runs.map(() => 12));
      expect(mid.length).toBeGreaterThan(0);
      expect(mid).toMatch(/✅|⚠️/);
      const ev = c.evaluate(runs);
      expect(typeof ev.passed).toBe('boolean');
      expect(ev.label.length).toBeGreaterThan(0);
    }
    const r1 = RANDOM_CHALLENGE.build(111);
    const r2 = RANDOM_CHALLENGE.build(999);
    expect(r1.options.length).toBeGreaterThanOrEqual(2);
    expect(r2.options.length).toBeGreaterThanOrEqual(2);
  });

  it('persists cleared challenge trophies in localStorage', () => {
    const store = new Map<string, string>();
    const prev = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, v); },
        removeItem: (k: string) => { store.delete(k); },
      },
    });
    try {
      expect(loadClearedChallenges()).toEqual({});
      expect(recordClearedChallenge('crisis35')).toEqual({ crisis35: 1 });
      expect(recordClearedChallenge('crisis35')).toEqual({ crisis35: 2 });
      expect(recordClearedChallenge('random')).toEqual({ crisis35: 2, random: 1 });
      expect(loadClearedChallenges()).toEqual({ crisis35: 2, random: 1 });
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: prev });
    }
  });
});

describe('real-time tactical action cards (临时行动锦囊)', () => {
  it('injects native PlannedEvents with measurable impact and blocks civil servants from paid gigs', () => {
    const scn = ALL_CHALLENGES[0].build(42);
    const worldId = scn.options[0].id;
    const base = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });

    const recharge = TACTICS.find((t) => t.id === 'recharge')!;
    const ev = buildTacticEvent(recharge, worldId, 6);
    const withTac = { ...scn, plannedEvents: [...scn.plannedEvents, ev] };
    expect(tacticsUsedIn(withTac, worldId)).toHaveLength(1);
    const modded = simulateWorld(withTac, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    expect(modded.months[5].mood).toBeGreaterThan(base.months[5].mood);

    const study = buildStudyScenario({
      id: 'st-civil', title: '考公', sentence: '考公', stage: 'senior',
      family: Object.keys(FAMILY_SUPPORT)[1] as FamilySupport, cityTier: 2, style: 'balanced', session: 'normal',
      masterSeed: 1, startCalendarMonth: 9, worlds: [{ id: 'a', name: '考公', kind: 'civil' }, { id: 'b', name: '工作', kind: 'work' }], now: '2026-12-01T00:00:00Z',
    });
    const gig = TACTICS.find((t) => t.id === 'gig_boost')!;
    expect(gig.blocked?.(study.options[0], [])).toBeNull(); // student before civil job
    expect(gig.blocked?.(study.options[0], ['job:civil'])).toMatch(/公务员/);
  });
});
