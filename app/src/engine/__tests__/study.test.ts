// Pack 2 (考研 / 考公 / 直接工作): exam tracks, study phase, 3 worlds (manual 7.5). Tests T17–T21.
import { describe, expect, it } from 'vitest';
import { simulateWorld, type RunResult } from '../sim.ts';
import { analyzePath, runEnsemble } from '../ensemble.ts';
import { ENDING_BY_ID } from '../endings.ts';
import { CONTENT } from '../../content/index.ts';
import { studyTimeline } from '../../content/packs/study.ts';
import { playPath } from './fixtures.ts';
import { xiaoZhou } from './study.fixtures.ts';

const examCards = (r: RunResult) => r.months.flatMap((m) => m.events.filter((e) => e.prob !== undefined).map((e) => `${m.t}:${e.title}`));

describe('T17 study pack: determinism and invariants', () => {
  it('same seed gives identical output; ledger sums to Δcash in all 3 worlds', () => {
    const scn = xiaoZhou();
    for (let wi = 0; wi < 3; wi++) {
      const a = simulateWorld(scn, CONTENT, wi, { run: 5, mode: 'ensemble' });
      const b = simulateWorld(scn, CONTENT, wi, { run: 5, mode: 'ensemble' });
      expect(Array.from(a.series.lnw)).toEqual(Array.from(b.series.lnw));
      expect(a.summary).toEqual(b.summary);
      for (let run = 0; run < 30; run++) {
        const r = simulateWorld(scn, CONTENT, wi, { run, mode: 'path', record: true, autoMissing: true });
        expect(r.complete).toBe(true);
        let prev = r.series.cash[0];
        for (const m of r.months) {
          expect(Math.abs(m.ledger.reduce((s, l) => s + l.amount, 0) - (m.cash - prev))).toBeLessThan(1e-6);
          expect(m.freeHours).toBeGreaterThanOrEqual(0);
          prev = m.cash;
        }
      }
    }
  });
  it('auto parity: playing the automatic option everywhere reproduces the ensemble run', () => {
    const scn = xiaoZhou({ style: 'bold' });
    for (const run of [0, 3, 11, 40]) for (let wi = 0; wi < 3; wi++) {
      const { result } = playPath(scn, wi, run, undefined, CONTENT);
      expect(Array.from(result.series.lnw)).toEqual(Array.from(simulateWorld(scn, CONTENT, wi, { run, mode: 'ensemble' }).series.lnw));
    }
  });
  it('students start out of work; the work-now world starts a job after graduation', () => {
    const scn = xiaoZhou();
    const { gradT } = studyTimeline('junior', 11);
    const r = simulateWorld(scn, CONTENT, 2, { run: 1, mode: 'path', record: true, autoMissing: true });
    expect(r.months[0].employed).toBe(false);
    expect(r.months[0].flags).toContain('studying');
    expect(r.months[0].flags).not.toContain('unemployed');
    expect(r.months.slice(gradT + 8).some((m) => m.employed)).toBe(true);
  });
});

describe('T18 timeline', () => {
  it('大三 in November: exam in December next year, graduation the June after', () => {
    expect(studyTimeline('junior', 11)).toEqual({ gradT: 20, examDec: 14 });
    expect(studyTimeline('senior', 11)).toEqual({ gradT: 8, examDec: 2 });
    expect(studyTimeline('senior', 3)).toEqual({ gradT: 4, examDec: 10 }); // too late for this year's exam
    expect(studyTimeline('graduated', 11).gradT).toBe(0);
  });
});

describe('T19 branch isolation at exam key moments', () => {
  it('choosing differently after a failed exam leaves earlier months and unrelated luck unchanged', () => {
    const scn = xiaoZhou();
    let found = 0;
    // The first pending key moment of each exam world is usually the failed exam.
    for (const [wi, km, x, y] of [[0, 'S1', 'retake', 'work'], [1, 'S2', 'retry', 'contract']] as const) {
      for (let run = 0; run < 200; run++) {
        const r = simulateWorld(scn, CONTENT, wi, { run, mode: 'path', record: true });
        if (r.complete || r.pending!.keyMomentId !== km) continue;
        const p = r.pending!;
        expect(p.roll).toBeDefined();
        expect(p.roll!.passed).toBe(false);
        const mk = (id: string) => playPath(scn, wi, run, (q) => (q.keyMomentId === km && q.occurrence === p.occurrence ? { kind: 'option', optionId: id } : { kind: 'option', optionId: q.autoPicks.cautious }), CONTENT).result;
        const a = mk(x), b = mk(y);
        for (let i = 0; i < p.t - 1; i++) expect(a.months[i]).toEqual(b.months[i]);
        const unrelated = (res: RunResult) => res.months.flatMap((m) => m.events.filter((e) => ['minor_illness', 'family_need', 'health'].includes(e.id)).map((e) => `${m.t}:${e.id}:${e.amount}`));
        expect(unrelated(a)).toEqual(unrelated(b));
        expect(a.summary!.endLnw).not.toBe(b.summary!.endLnw);
        found++;
        break;
      }
    }
    expect(found).toBe(2);
  });
});

describe('T20 stated probabilities match observed frequencies', () => {
  it('first-attempt pass rates over 2,000 runs are within 3 standard errors of the stated chance', () => {
    const scn = xiaoZhou();
    for (const [wi, trackIdx] of [[0, 0], [1, 0]] as const) {
      const track = scn.options[wi].exams![trackIdx];
      const stage = track.stages[0];
      // fix the probability so every run uses the same stated chance
      const fixed = { ...scn, options: scn.options.map((w, i) => (i !== wi ? w : { ...w, exams: [{ ...track, stages: track.stages.map((s, k) => (k === 0 ? { ...s, passProb: { value: stage.passProb.value, source: 'template' as const } } : s)) }] })) };
      const N = 2000;
      let pass = 0, statedSum = 0, n = 0;
      for (let run = 0; run < N; run++) {
        const r = simulateWorld(fixed, CONTENT, wi, { run, mode: 'path', record: true, autoMissing: true });
        const m = r.months[track.firstMonth - 1];
        const c = m.events.find((e) => e.prob !== undefined);
        expect(c).toBeDefined();
        statedSum += c!.prob!; n++;
        if (c!.kind === 'boost') pass++;
      }
      const p = statedSum / n;
      expect(p).toBeCloseTo(stage.passProb.value, 9);
      const se = Math.sqrt((p * (1 - p)) / N);
      expect(Math.abs(pass / N - p)).toBeLessThan(3 * se);
    }
  });
  it('exam cards always state the chance', () => {
    const scn = xiaoZhou();
    const r = simulateWorld(scn, CONTENT, 0, { run: 2, mode: 'path', record: true, autoMissing: true });
    for (const c of examCards(r)) expect(c).toMatch(/通过机会约\d+%/);
  });
});

describe('T21 study ensemble (printed for review) and performance', () => {
  it('500 runs × 3 worlds × 84 months within the perf bound; endings use the study pack', () => {
    const scn = xiaoZhou({ style: 'balanced' });
    runEnsemble({ ...scn, runs: 20 }, CONTENT);
    let ms = Infinity, ens = runEnsemble(scn, CONTENT);
    for (let k = 0; k < 3; k++) { const t0 = performance.now(); ens = runEnsemble(scn, CONTENT); ms = Math.min(ms, performance.now() - t0); }
    console.log(`[perf] study 500 × 3 × 84: ${ms.toFixed(0)} ms (target ≤300 ms)`);
    expect(ms).toBeLessThan(300);
    for (const [i, w] of ens.worlds.entries()) {
      const endings = Object.entries(w.endingShares).sort((a, b) => b[1] - a[1]).map(([id, s]) => `${ENDING_BY_ID[id].zh} ${(s * 100).toFixed(0)}%`).join(', ');
      console.log(`[study] ${scn.options[i].name}: P50 net worth at 7y ¥${Math.round(w.bands.lnw.p50[84]).toLocaleString()} (P10 ¥${Math.round(w.bands.lnw.p10[84]).toLocaleString()}) P(debt) ${(w.pDebt * 100).toFixed(0)}%\n         endings: ${endings}`);
    }
    const all = new Set(ens.worlds.flatMap((w) => Object.keys(w.endingShares)));
    expect([...all].some((id) => ENDING_BY_ID[id].pack === 'study')).toBe(true);
    const path = playPath(scn, 0, ens.worlds[0].typicalRun, undefined, CONTENT).result;
    const a = analyzePath(scn, CONTENT, ens, 0, path, scn.weights);
    expect(a.luck + a.choices).toBeCloseTo(a.scorePlayer - a.medianScore, 9);
  });
});
