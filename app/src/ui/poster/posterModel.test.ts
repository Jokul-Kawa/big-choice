// Poster data (manual 5.3 S7): numbers come from the engine; hide-amounts removes every ¥ figure; no sentence by default.
import { describe, expect, it } from 'vitest';
import { analyzePath, runEnsemble } from '../../engine/ensemble.ts';
import { CONTENT, linYue, playPath } from '../../engine/__tests__/fixtures.ts';
import { buildPoster, DEFAULT_POSTER, pctChange, posterTexts } from './posterModel.ts';

const scn = { ...linYue(), runs: 120 };
const ens = runEnsemble(scn, CONTENT);
const wi = 1;
const { result } = playPath(scn, wi, ens.worlds[wi].typicalRun);
const a = analyzePath(scn, CONTENT, ens, wi, result, scn.weights);

describe('poster model', () => {
  it('hide amounts (default) leaves no absolute ¥ figure on the poster', () => {
    const m = buildPoster(scn, ens, wi, result, a, DEFAULT_POSTER);
    const all = posterTexts(m).join('\n');
    expect(all).not.toMatch(/¥|万|元/);
    expect(m.sentence).toBeUndefined();
    expect(all).not.toContain(scn.sentence);
  });

  it('with amounts shown the net worth is the engine value; the sentence is opt-in', () => {
    const m = buildPoster(scn, ens, wi, result, a, { ...DEFAULT_POSTER, hideAmounts: false, showSentence: true });
    expect(m.stats[0].value).toContain('¥');
    expect(m.sentence).toBe(scn.sentence);
  });

  it('uses the engine numbers: ending, share, percentile, luck and choices, life map', () => {
    const m = buildPoster(scn, ens, wi, result, a, DEFAULT_POSTER);
    expect(m.endingId).toBe(result.summary!.endingId);
    expect(m.betterLine).toContain(`${Math.round(a.betterThan * 100)}/100`);
    expect(m.luck).toBe(a.luck);
    expect(m.choices).toBe(a.choices);
    expect(m.moodBands).toHaveLength(scn.horizonMonths);
    if (a.rarity !== 'hidden' && a.endingShare > 0) expect(m.futuresLine).toContain(String(Math.round(a.endingShare * 100)));
    const free = result.months.reduce((s, r) => s + r.freeHours, 0) / result.months.length;
    expect(m.stats[1].value).toBe(`${Math.round(free)}小时`);
  });

  it('pctChange handles zero, near-zero, negative, and huge ratios without leaking exact figures', () => {
    expect(pctChange(500000, 0)).toBe('从零起步');
    expect(pctChange(-5000, 0)).toBe('转为负债');
    expect(pctChange(50000, -10000)).toBe('转正');
    expect(pctChange(500000, 200)).toBe('大幅增长');
    expect(pctChange(5000000, 10000)).toBe('×99+');
    expect(pctChange(450000, 100000)).toBe('×4.5');
    expect(pctChange(120000, 100000)).toBe('+20%');
    for (const s of [pctChange(500000, 0), pctChange(500000, 200), pctChange(50000, -10000)]) {
      expect(s).not.toMatch(/¥|万|元|50000/);
    }
  });
});
