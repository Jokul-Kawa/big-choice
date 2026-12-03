// Full thematic coherence & 3-round playthrough verification across EVERY pack, custom template,
// curated challenge, and 12-pair random blindbox in the game.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../index.ts';
import { simulateWorld, type RunResult } from '../../engine/sim.ts';
import type { Decision, Scenario, Style } from '../../engine/types.ts';
import { sampleScenario } from '../../ui/setup/sample.ts';
import { buildStudyScenario, STUDY_DEFAULT_WORLDS } from './study.ts';
import { buildHousingScenario } from './housing.ts';
import { buildCustomScenario } from './custom.ts';
import { CUSTOM_BLANK, CUSTOM_TEMPLATES } from './customTemplates.ts';
import { LIFE_CHALLENGES, RANDOM_CHALLENGE } from './challenges.ts';
import { kmText, situationForKeyMoment, worldCtx } from '../situation.ts';

interface RoundTrace {
  style: Style;
  run: number;
  kmIds: string[];
  kmTitles: string[];
  optionLabels: string[];
  eventIds: string[];
  eventTitles: string[];
  result: RunResult;
}

const ROUNDS: Array<{ style: Style; seed: number; run: number }> = [
  { style: 'cautious', seed: 1001, run: 0 },
  { style: 'balanced', seed: 2002, run: 3 },
  { style: 'bold', seed: 3003, run: 7 },
];

function playOneRound(scn: Scenario, wi: number, style: Style, run: number, pickIndexOverride?: Map<string, number>): RoundTrace {
  const s: Scenario = { ...scn, style };
  const w = s.options[wi];
  const ctx = worldCtx(s, wi);
  const decisions: Decision[] = [];
  const kmIds: string[] = [];
  const kmTitles: string[] = [];
  const optionLabels: string[] = [];

  for (let step = 0; step < 40; step++) {
    const r = simulateWorld(s, CONTENT, wi, { run, mode: 'path', record: true, decisions });
    if (!r.pending) {
      const eventIds: string[] = [];
      const eventTitles: string[] = [];
      for (const m of r.months) {
        for (const e of m.events) { eventIds.push(e.id); eventTitles.push(e.title); }
      }
      return { style, run, kmIds, kmTitles, optionLabels, eventIds, eventTitles, result: r };
    }
    const p = r.pending;
    const sit = situationForKeyMoment(r.months, ctx, p.t, p.view, p.roll?.stageId, p.cause);
    const txt = kmText(CONTENT.keyMoments[p.keyMomentId], sit);
    kmIds.push(p.keyMomentId);
    kmTitles.push(txt.title);
    for (const o of p.options) optionLabels.push(txt.label(o.id));
    const ov = pickIndexOverride?.get(p.keyMomentId);
    const chosenId = ov !== undefined && p.options[ov] ? p.options[ov].id : p.autoPicks[style];
    expect(p.options.map((o) => o.id), `${s.title} / ${w.name} / ${p.keyMomentId}`).toContain(chosenId);
    decisions.push({ id: `d${step}`, worldId: w.id, keyMomentId: p.keyMomentId, occurrence: p.occurrence, t: p.t, pick: { kind: 'option', optionId: chosenId } });
  }
  throw new Error(`Too many pauses in ${s.title} / ${w.name}`);
}

function makeCustom(id: string, seed: number): Scenario {
  const tpl = [...CUSTOM_TEMPLATES, CUSTOM_BLANK].find((x) => x.id === id)!;
  return buildCustomScenario({
    id: `coh-${id}-${seed}`, title: tpl.title, sentence: tpl.question, templateId: id,
    ageBand: tpl.profile?.ageBand ?? '26-29', cityTier: tpl.profile?.cityTier ?? 2,
    savings: '200to500k', style: 'balanced', session: 'normal', hasPartner: tpl.profile?.hasPartner,
    horizonYears: tpl.horizonYears, masterSeed: seed, startCalendarMonth: 3, now: '2026-12-03T00:00:00Z',
    worlds: tpl.worlds.map((spec) => ({ spec, user: {} })),
  });
}

function run3Rounds(makeScn: (seed: number) => Scenario): RoundTrace[][] {
  const sample = makeScn(ROUNDS[0].seed);
  const perWorld: RoundTrace[][] = sample.options.map(() => []);
  for (const rd of ROUNDS) {
    const scn = makeScn(rd.seed);
    for (let wi = 0; wi < scn.options.length; wi++) {
      const tr = playOneRound(scn, wi, rd.style, rd.run);
      expect(tr.result.complete).toBe(true);
      expect(tr.result.summary).toBeTruthy();
      expect(Number.isFinite(tr.result.summary!.endLnw)).toBe(true);
      expect(Number.isFinite(tr.result.summary!.meanMood)).toBe(true);
      // Single-person profiles must NEVER emit partner_move events or J6 cards
      if (!scn.profile.hasPartner) {
        expect(tr.kmIds, `${scn.title} W${wi} single profile got J6`).not.toContain('J6');
        expect(tr.eventIds, `${scn.title} W${wi} single profile got partner_move`).not.toContain('partner_move');
      }
      perWorld[wi].push(tr);
    }
  }
  return perWorld;
}

describe('3-round thematic coherence across all packs, templates, and challenges', () => {
  it('Pack 1–3 (job, study, housing) complete cleanly across 3 rounds per world', () => {
    run3Rounds((seed) => ({ ...sampleScenario(), masterSeed: seed }));
    run3Rounds((seed) => buildStudyScenario({
      id: `st-${seed}`, title: '考研/考公/工作', sentence: '', stage: 'junior', family: 'some', cityTier: 2,
      style: 'balanced', session: 'normal', masterSeed: seed, startCalendarMonth: 9, now: '2026-12-03T00:00:00Z', worlds: STUDY_DEFAULT_WORLDS,
    }));
    run3Rounds((seed) => buildHousingScenario({
      id: `hs-${seed}`, title: '租房vs买房', sentence: '', city: '成都', savings: '600kto1m', couple: true,
      style: 'balanced', session: 'normal', masterSeed: seed, startCalendarMonth: 3, now: '2026-12-03T00:00:00Z',
    }));
  });

  it('baby (要不要现在生孩子): parenting KMs only, zero job-hopping / headhunter / sidejob / partner-move noise', () => {
    const [waitRounds, yesRounds] = run3Rounds((seed) => makeCustom('baby', seed));
    const waitKms = waitRounds.flatMap((r) => r.kmIds);
    const yesKms = yesRounds.flatMap((r) => r.kmIds);
    expect(waitKms).toContain('B0');
    expect(yesKms).toContain('B1');
    expect(yesKms).toContain('B2');
    for (const bad of ['KS3', 'J4', 'J3', 'J8', 'J6', 'J5']) {
      expect(waitKms, `baby W0 must not trigger ${bad}`).not.toContain(bad);
      expect(yesKms, `baby W1 must not trigger ${bad}`).not.toContain(bad);
    }
  });

  it('car (买车 vs 不买车): car/mobility KMs only, zero workplace noise', () => {
    const [noCar, buyCar] = run3Rounds((seed) => makeCustom('car', seed));
    expect(noCar.flatMap((r) => r.kmIds)).toContain('CAR0');
    expect(buyCar.flatMap((r) => r.kmIds)).toContain('CAR1');
    for (const bad of ['KS3', 'J4', 'J3', 'J8', 'J5']) {
      expect(noCar.flatMap((r) => r.kmIds)).not.toContain(bad);
      expect(buyCar.flatMap((r) => r.kmIds)).not.toContain(bad);
    }
  });

  it('fire (省钱早退休 vs 享受当下): wealth/temptation/investing KMs, zero headhunter/sidejob noise', () => {
    const [enjoy, save] = run3Rounds((seed) => makeCustom('fire', seed));
    expect(enjoy.flatMap((r) => r.kmIds)).toContain('F0');
    expect(enjoy.flatMap((r) => r.kmIds)).toContain('F2');
    expect(save.flatMap((r) => r.kmIds)).toContain('F1');
    expect(save.flatMap((r) => r.kmIds)).toContain('F2');
    for (const bad of ['KS3', 'J4', 'J8']) {
      expect(enjoy.flatMap((r) => r.kmIds)).not.toContain(bad);
      expect(save.flatMap((r) => r.kmIds)).not.toContain(bad);
    }
  });

  it('relocate (异地奔赴 vs 各自打拼): relationship/city KMs, never triggers contradictory J6 另一半去外地', () => {
    const [apart, move] = run3Rounds((seed) => makeCustom('relocate', seed));
    expect(apart.flatMap((r) => r.kmIds)).toContain('R1');
    expect(move.flatMap((r) => r.kmIds)).toContain('C4');
    expect(move.flatMap((r) => r.kmIds)).toContain('R2');
    for (const bad of ['J6', 'KS3', 'J8']) {
      expect(apart.flatMap((r) => r.kmIds)).not.toContain(bad);
      expect(move.flatMap((r) => r.kmIds)).not.toContain(bad);
    }
  });

  it('sidejob (下班搞副业): sidejob scaling/rest KMs, never triggers duplicate J8 副业机会 or J4 猎头', () => {
    const [rest, side] = run3Rounds((seed) => makeCustom('sidejob', seed));
    expect(rest.flatMap((r) => r.kmIds)).toContain('SJ0');
    expect(side.flatMap((r) => r.kmIds)).toContain('SJ1');
    for (const bad of ['J8', 'J4', 'KS3']) {
      expect(rest.flatMap((r) => r.kmIds)).not.toContain(bad);
      expect(side.flatMap((r) => r.kmIds)).not.toContain(bad);
    }
  });

  it('system (进体制内 vs 留市场拼): civil-service world uses civil jobKind, zero sidejob or private headhunter copy', () => {
    const [, civil] = run3Rounds((seed) => makeCustom('system', seed));
    for (const r of civil) {
      expect(r.kmIds).not.toContain('J8');
      expect(r.eventIds).not.toContain('side_income');
      expect(r.kmTitles.join('|')).not.toContain('猎头');
      expect(r.kmTitles.join('|')).not.toContain('被裁员');
    }
  });

  it('hometown, abroad, gap, startup, freelance, reskill, blank all pass 3-round theme checks', () => {
    const [stay, home] = run3Rounds((seed) => makeCustom('hometown', seed));
    expect(stay.flatMap((r) => r.kmIds)).toContain('HT0');
    expect(home.flatMap((r) => r.kmIds)).toContain('HT1');
    expect(home.flatMap((r) => r.kmIds)).not.toContain('J4');

    const [, abroad] = run3Rounds((seed) => makeCustom('abroad', seed));
    expect(abroad.flatMap((r) => r.kmIds)).toContain('AB1');
    expect(abroad.flatMap((r) => r.kmIds)).toContain('C4');

    const [, gap] = run3Rounds((seed) => makeCustom('gap', seed));
    expect(gap.flatMap((r) => r.kmIds)).toContain('C4');
    expect(gap.flatMap((r) => r.kmIds)).toContain('GAP1');

    for (const id of ['startup', 'freelance'] as const) {
      const [, selfEmp] = run3Rounds((seed) => makeCustom(id, seed));
      expect(selfEmp.flatMap((r) => r.kmIds)).not.toContain('J8');
      expect(selfEmp.flatMap((r) => r.eventTitles)).not.toContain('加班季');
    }

    run3Rounds((seed) => makeCustom('reskill', seed));
    run3Rounds((seed) => makeCustom('blank', seed));
  });

  it('all 6 curated challenges and all 12 random blindbox pairs pass 3 rounds with zero theme contradictions', () => {
    for (const ch of LIFE_CHALLENGES) {
      const perWorld = run3Rounds((seed) => ch.build(seed));
      if (ch.id === 'fire_baby') {
        expect(perWorld[0].flatMap((r) => r.kmIds)).toContain('B1');
        expect(perWorld[0].flatMap((r) => r.kmIds)).not.toContain('J4');
        expect(perWorld[1].flatMap((r) => r.kmIds)).toContain('F1');
        expect(perWorld[1].flatMap((r) => r.kmIds)).not.toContain('J4');
      }
      if (ch.id === 'abroad_bet') {
        expect(perWorld[0].flatMap((r) => r.kmIds)).toContain('AB1');
        expect(perWorld[2].flatMap((r) => r.kmIds)).toContain('HT1');
      }
    }
    for (let pairIdx = 0; pairIdx < 12; pairIdx++) {
      const perWorld = run3Rounds((seed) => RANDOM_CHALLENGE.build((pairIdx << 4) + ((seed % 7) << 8) + 1));
      expect(perWorld.length).toBeGreaterThanOrEqual(2);
      if (pairIdx === 5) {
        // 异地奔赴 pair must always be paired with a partnered role and never fire J6
        const scn = RANDOM_CHALLENGE.build((pairIdx << 4) + 1);
        expect(scn.profile.hasPartner).toBe(true);
        expect(perWorld[0].flatMap((r) => r.kmIds)).not.toContain('J6');
        expect(perWorld[1].flatMap((r) => r.kmIds)).not.toContain('J6');
      }
    }
  });

  it('exhaustive branch test: clicking every individual option of every new domain key moment completes cleanly', () => {
    const cases: Array<{ tpl: string; wi: number; kmId: string }> = [
      { tpl: 'baby', wi: 0, kmId: 'B0' }, { tpl: 'baby', wi: 0, kmId: 'B0B' },
      { tpl: 'baby', wi: 1, kmId: 'B1' }, { tpl: 'baby', wi: 1, kmId: 'B2' }, { tpl: 'baby', wi: 1, kmId: 'B3' },
      { tpl: 'car', wi: 0, kmId: 'CAR0' }, { tpl: 'car', wi: 0, kmId: 'CAR0B' },
      { tpl: 'car', wi: 1, kmId: 'CAR1' }, { tpl: 'car', wi: 1, kmId: 'CAR3' },
      { tpl: 'fire', wi: 0, kmId: 'F0' }, { tpl: 'fire', wi: 0, kmId: 'F2' }, { tpl: 'fire', wi: 0, kmId: 'F0B' },
      { tpl: 'fire', wi: 1, kmId: 'F1' }, { tpl: 'fire', wi: 1, kmId: 'F2' }, { tpl: 'fire', wi: 1, kmId: 'F4' },
      { tpl: 'relocate', wi: 0, kmId: 'R1' }, { tpl: 'relocate', wi: 0, kmId: 'R1B' },
      { tpl: 'relocate', wi: 1, kmId: 'R2' }, { tpl: 'relocate', wi: 1, kmId: 'R2B' },
      { tpl: 'sidejob', wi: 0, kmId: 'SJ0' }, { tpl: 'sidejob', wi: 0, kmId: 'SJ0B' },
      { tpl: 'sidejob', wi: 1, kmId: 'SJ1' }, { tpl: 'sidejob', wi: 1, kmId: 'SJ2' },
      { tpl: 'hometown', wi: 0, kmId: 'HT0' }, { tpl: 'hometown', wi: 0, kmId: 'HT0B' },
      { tpl: 'hometown', wi: 1, kmId: 'HT1' }, { tpl: 'hometown', wi: 1, kmId: 'HT2' },
      { tpl: 'abroad', wi: 1, kmId: 'AB1' },
      { tpl: 'gap', wi: 1, kmId: 'GAP1' },
    ];
    for (const c of cases) {
      const km = CONTENT.keyMoments[c.kmId];
      expect(km, c.kmId).toBeTruthy();
      const scn = makeCustom(c.tpl, 9001);
      for (let oi = 0; oi < km.options.length; oi++) {
        const ov = new Map([[c.kmId, oi]]);
        const tr = playOneRound(scn, c.wi, 'balanced', 0, ov);
        expect(tr.result.complete, `${c.tpl} W${c.wi} ${c.kmId} opt#${oi}`).toBe(true);
        expect(Number.isFinite(tr.result.summary!.endLnw)).toBe(true);
      }
    }
  });
});
