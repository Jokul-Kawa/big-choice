// Performance target (manual 4.3): 500 runs × 3 worlds × 120 months. The ≤300 ms target is for a
// Web Worker on a mid-range device; here we record the time and fail only above a generous bound.
import { describe, expect, it } from 'vitest';
import { runEnsemble, compareWorlds } from '../ensemble.ts';
import { ENDING_BY_ID } from '../endings.ts';
import { CONTENT, linYue } from './fixtures.ts';

describe('performance and sanity report', () => {
  it('Phase 1 target: 500 runs × 2 worlds × 60 months', () => {
    const scn = linYue();
    runEnsemble({ ...scn, runs: 20 }, CONTENT);
    let ms = Infinity; // best of 3, so parallel test files don't make this flaky
    for (let k = 0; k < 3; k++) { const t0 = performance.now(); runEnsemble(scn, CONTENT); ms = Math.min(ms, performance.now() - t0); }
    console.log(`[perf] Phase 1 case 500 × 2 × 60: ${ms.toFixed(0)} ms (target ≤300 ms)`);
    expect(ms).toBeLessThan(300);
  });

  it('Phase 3 size (informational): 500 × 3 × 120', () => {
    const base = linYue();
    const scn = { ...base, horizonMonths: 120, options: [...base.options, { ...base.options[1], id: 'c', name: 'C' }] };
    runEnsemble({ ...scn, runs: 20 }, CONTENT); // warm-up
    const t0 = performance.now();
    runEnsemble(scn, CONTENT);
    const ms = performance.now() - t0;
    console.log(`[perf] Phase 3 size 500 × 3 × 120: ${ms.toFixed(0)} ms (target ≤300 ms by Phase 3)`);
    expect(ms).toBeLessThan(3000);
  });

  it('Lin Yue sample: endings and key numbers (printed for review)', () => {
    const scn = linYue();
    const ens = runEnsemble(scn, CONTENT);
    const cmp = compareWorlds(ens, scn.weights);
    for (const [i, w] of ens.worlds.entries()) {
      const endings = Object.entries(w.endingShares).sort((a, b) => b[1] - a[1])
        .map(([id, s]) => `${ENDING_BY_ID[id].zh} ${(s * 100).toFixed(0)}%`).join(', ');
      console.log(`[sample] ${scn.options[i].name}: P50 net worth at 5y ¥${Math.round(w.bands.lnw.p50[60]).toLocaleString()} ` +
        `(P10 ¥${Math.round(w.bands.lnw.p10[60]).toLocaleString()}, P90 ¥${Math.round(w.bands.lnw.p90[60]).toLocaleString()}); ` +
        `free h/wk P50 ${w.bands.free.p50[30].toFixed(0)}; P(runway<3) ${(w.pRunwayLt3 * 100).toFixed(0)}%; P(debt) ${(w.pDebt * 100).toFixed(0)}%; ` +
        `score P50 ${cmp.scores[i].median.toFixed(1)}; regret ${(cmp.scores[i].regret * 100).toFixed(0)}%\n         endings: ${endings}`);
    }
    console.log(`[sample] too close to call: ${cmp.tooClose}`);
    expect(ens.worlds.length).toBe(2);
  });
});
