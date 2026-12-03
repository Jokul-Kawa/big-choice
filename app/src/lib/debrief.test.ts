import { describe, expect, it } from 'vitest';
import { sampleScenario } from '../ui/setup/sample.ts';
import { CONTENT } from '../content/index.ts';
import { ENDING_COPY, ENDING_WHY } from '../content/copy.ts';
import { ENDINGS, ENDING_BY_ID } from '../engine/endings.ts';
import { analyzePath, runEnsemble, scoreOf, simulatePath } from '../engine/ensemble.ts';
import { simulateWorld } from '../engine/sim.ts';
import type { Decision, Scenario } from '../engine/types.ts';
import { xiaoZhou } from '../engine/__tests__/study.fixtures.ts';
import { buildHousingScenario } from '../content/packs/housing.ts';
import { areaVerdict, choicesSentence, effectLines, heroSentence, pathWords, turningPoints, worldFacts } from './debrief.ts';

/** Plays world wi on run `run`, always picking option index `pick` (clamped). */
function play(scn: Scenario, wi: number, run: number, pick: number) {
  const decisions: Decision[] = [];
  let r = simulatePath(scn, CONTENT, wi, run, decisions);
  while (r.pending) {
    const p = r.pending;
    decisions.push({ id: `d${decisions.length}`, worldId: p.worldId, keyMomentId: p.keyMomentId, occurrence: p.occurrence, t: p.t,
      pick: { kind: 'option', optionId: p.options[Math.min(pick, p.options.length - 1)].id } });
    r = simulatePath(scn, CONTENT, wi, run, decisions);
  }
  return { r, decisions };
}

const scn = sampleScenario();
scn.runs = 120;
const ens = runEnsemble(scn, CONTENT);
const played = [0, 1].map((wi) => play(scn, wi, ens.worlds[wi].typicalRun, 0));

describe('debrief (results page analysis)', () => {
  it('every ending has copy and a plain-words reason', () => {
    for (const e of ENDINGS) {
      expect(ENDING_COPY[e.id], e.id).toBeDefined();
      expect(ENDING_WHY[e.id], e.id).toBeTruthy();
    }
  });

  it('worldFacts come straight from the run', () => {
    const { r } = played[1];
    const f = worldFacts(scn, r);
    const H = scn.horizonMonths;
    expect(f.lnw0).toBe(r.series.lnw[0]);
    expect(f.lnwEnd).toBe(r.series.lnw[H]);
    expect(f.free1).toBe(r.months[0].freeHours);
    expect(f.runwayEnd).toBe(r.months[H - 1].runway);
    expect(f.years).toBe(5);
  });

  it('hero sentences and verdicts name the real differences', () => {
    const facts = played.map((p) => worldFacts(scn, p.r));
    const richer = facts[1].lnwEnd > facts[0].lnwEnd ? 1 : 0;
    expect(heroSentence(facts, richer)).toContain('钱攒得更多');
    expect(heroSentence(facts, 1 - richer)).toMatch(/少一些|差不多|更多|更好/);
    expect(areaVerdict(facts, ['留下', '去大厂'], 'money')).toContain(richer ? '去大厂' : '留下');
    // the big company has longer hours and commute: less free time
    expect(areaVerdict(facts, ['留下', '去大厂'], 'time')).toContain('留下');
  });

  it('turning points: decisions with a re-simulated counterfactual, in time order, 1–6 items', () => {
    for (const [wi, { r, decisions }] of played.entries()) {
      const tps = turningPoints(scn, CONTENT, wi, r, decisions);
      expect(tps.length).toBeGreaterThan(0);
      expect(tps.length).toBeLessThanOrEqual(6);
      for (let i = 1; i < tps.length; i++) expect(tps[i].t).toBeGreaterThanOrEqual(tps[i - 1].t);
      const decs = tps.filter((x) => x.kind === 'decision');
      const distinct = new Set(r.applied.filter((a) => a.fromPlayer).map((a) => `${a.keyMomentId}:${a.optionId}`)).size;
      expect(decs.length).toBe(Math.min(6, distinct));
      // the counterfactual money effect is exactly the end net-worth difference of a real re-simulation
      const d = decs.find((x) => x.versus && x.effect.money !== undefined)!;
      expect(d).toBeDefined();
      const a = r.applied.find((x) => x.t === d.t && x.fromPlayer)!;
      const optId = CONTENT.keyMoments[a.keyMomentId].options.find((o) => o.label.split(' ')[0] === d.versus)!.id;
      const alt = simulateWorld(scn, CONTENT, wi, { run: r.run, mode: 'path', autoMissing: true,
        decisions: decisions.map((x) => (x.keyMomentId === a.keyMomentId && x.occurrence === a.occurrence ? { ...x, pick: { kind: 'option' as const, optionId: optId } } : x)) });
      expect(d.effect.money).toBeCloseTo(r.series.lnw[scn.horizonMonths] - alt.series.lnw[scn.horizonMonths], 6);
    }
  });

  it('a decision equal to the automatic pick is compared with another option, not with itself', () => {
    const { r, decisions } = played[0];
    const same = r.applied.find((a) => a.fromPlayer && a.styleMatches.includes(scn.style))!;
    expect(same).toBeDefined();
    const tp = turningPoints(scn, CONTENT, 0, r, decisions).find((x) => x.kind === 'decision' && x.t === same.t)!;
    expect(tp.versus).toBeDefined();
    expect(tp.versus).not.toBe(tp.picked);
  });

  it('effect lines are plain Chinese with real units', () => {
    const { r, decisions } = played[1];
    const lines = turningPoints(scn, CONTENT, 1, r, decisions).flatMap((tp) => effectLines(tp, 5, (id) => ENDING_BY_ID[id].zh));
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(l.text).not.toMatch(/[A-Za-z]/);
    expect(lines.some((l) => /¥/.test(l.text))).toBe(true);
  });

  it('works for the 3-world study pack and the housing pack', () => {
    const study = xiaoZhou();
    const housing = buildHousingScenario({ id: 'h', title: '成都租房还是买房', sentence: '成都租房还是买房', city: '成都', savings: '600kto1m',
      couple: true, style: 'balanced', session: 'normal', masterSeed: 20261119, startCalendarMonth: 3, now: '2026-11-19T00:00:00Z' });
    for (const s of [study, housing]) {
      s.runs = 60;
      const e = runEnsemble(s, CONTENT);
      for (const pick of [0, 1, 2]) {
        const ps = s.options.map((_, wi) => play(s, wi, e.worlds[wi].typicalRun, pick));
        const facts = ps.map((p) => worldFacts(s, p.r));
        ps.forEach((p, wi) => {
          expect(heroSentence(facts, wi)).toMatch(/。$/);
          expect(ENDING_COPY[p.r.summary!.endingId]).toBeDefined();
          const tps = turningPoints(s, CONTENT, wi, p.r, p.decisions);
          expect(tps.length).toBeLessThanOrEqual(6);
          for (const tp of tps) for (const l of effectLines(tp, 5, (id) => ENDING_BY_ID[id].zh)) expect(l.text).not.toMatch(/NaN|undefined/);
        });
        for (const ar of ['money', 'time', 'mood', 'safe'] as const) expect(areaVerdict(facts, s.options.map((w) => w.name), ar)).toMatch(/。$/);
      }
    }
  });

  it('pathWords: percentile and luck rank match the analysis; choices in real units', () => {
    const wi = 0;
    const { r } = played[wi];
    const a = analyzePath(scn, CONTENT, ens, wi, r, scn.weights);
    const scores = ens.worlds[wi].summaries.map((s) => scoreOf(s, scn.weights));
    const w = pathWords(scn, CONTENT, ens, wi, r, a, scores);
    expect(w.betterThan).toBe(Math.round(a.betterThan * 100));
    const auto = ens.worlds[wi].summaries[r.run];
    expect(w.choices.money).toBeCloseTo(r.summary!.endLnw - auto.endLnw, 6);
    expect(choicesSentence(w.choices, true)).toMatch(/你的选择/);
    expect(choicesSentence(w.choices, false)).toContain('自动选择');
  });
});
