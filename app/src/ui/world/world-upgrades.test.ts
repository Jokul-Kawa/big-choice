// Unit tests for 12-character roster + customizer, partner companion, scenery selection,
// Q20 diminishing time curve, and the 3 new 3D highlight triggers (startup, abroad, baby).
import { describe, expect, it } from 'vitest';
import { CHARACTERS, CHARACTER_IDS, partnerLookFor, resolveCharacter } from './characters.ts';
import { sceneryKindOf } from './visuals.ts';
import { pickHighlight, planHighlights } from './highlights/pick.ts';
import { buildCustomScenario } from '../../content/packs/custom.ts';
import { CUSTOM_TEMPLATES } from '../../content/packs/customTemplates.ts';
import { CONTENT } from '../../content/index.ts';
import { simulateWorld } from '../../engine/sim.ts';
import { compareWorlds, runEnsemble, scoreOf } from '../../engine/ensemble.ts';
import { linYue } from '../../engine/__tests__/fixtures.ts';
import type { Scenario } from '../../engine/types.ts';

function customScn(templateId: string, title: string): Scenario {
  const tpl = CUSTOM_TEMPLATES.find((t) => t.id === templateId)!;
  return buildCustomScenario({
    id: `u-${templateId}`,
    title,
    sentence: title,
    templateId,
    ageBand: '26-29',
    cityTier: 2,
    savings: '200to500k',
    style: 'balanced',
    session: 'normal',
    horizonYears: tpl.horizonYears,
    masterSeed: 20261201,
    startCalendarMonth: 3,
    now: '2026-12-01T00:00:00Z',
    worlds: tpl.worlds.map((spec) => ({ spec, user: {} })),
  });
}

describe('12 characters, customization & companion', () => {
  it('exposes 12 distinct characters and applies 3-step customization cleanly', () => {
    expect(CHARACTER_IDS).toHaveLength(12);
    expect(Object.keys(CHARACTERS)).toHaveLength(12);
    expect(new Set(CHARACTER_IDS).size).toBe(12);
    const customized = resolveCharacter('momo', { hair: '#C84B52', top: '#2E7D6B', accessory: 'headphones' });
    expect(customized.id).toBe('momo');
    expect(customized.hair).toBe('#C84B52');
    expect(customized.top).toBe('#2E7D6B');
    expect(customized.accessory).toBe('headphones');
  });

  it('picks a distinct partner character for every player character', () => {
    for (const id of CHARACTER_IDS) {
      const p = partnerLookFor(id);
      expect(p.id).not.toBe(id);
    }
  });
});

describe('differentiated city scenery selection', () => {
  it('maps abroad, hometown, tier-1 metro, and standard city worlds cleanly', () => {
    const abroad = customScn('abroad', '出国读研还是直接工作');
    expect(sceneryKindOf(abroad.options[1], abroad.profile.cityTier)).toBe('abroad');

    const hometown = customScn('hometown', '留在一线还是回老家');
    expect(sceneryKindOf(hometown.options[1], hometown.profile.cityTier)).toBe('hometown');

    const metroScn = linYue();
    expect(sceneryKindOf(metroScn.options[1], 1)).toBe('metro');
    expect(sceneryKindOf(metroScn.options[0], 2)).toBe('city');
  });
});

describe('new highlight scene triggers (startup, abroad, baby)', () => {
  it('triggers abroad highlight at month 1 with tuition amount', () => {
    const scn = customScn('abroad', '出国读研还是直接工作');
    const r = simulateWorld(scn, CONTENT, 1, { run: 0, mode: 'path', record: true, autoMissing: true });
    const h = pickHighlight(scn.options[1], r.months, 1);
    expect(h).not.toBeNull();
    expect(h!.scene).toBe('abroad');
    expect(h!.scene === 'abroad' && h!.params.kind).toBe('abroad');
    expect(h!.scene === 'abroad' && (h!.params.tuition ?? 0)).toBeGreaterThan(0);
  });

  it('triggers baby highlight at month 10 with birth prep cost', () => {
    const scn = customScn('baby', '要不要现在生孩子');
    const r = simulateWorld(scn, CONTENT, 1, { run: 0, mode: 'path', record: true, autoMissing: true });
    const plan = planHighlights(scn.options[1], r.months, { horizon: scn.horizonMonths, initialCash: r.series.cash[0] });
    const b = plan.find((x) => x.scene === 'baby');
    expect(b).toBeDefined();
    expect(b!.t).toBe(10);
    expect(b!.scene === 'baby' && (b!.params.cost ?? 0)).toBeGreaterThan(0);
  });

  it('triggers startup highlight when the shop starts earning', () => {
    const scn = customScn('startup', '辞职创业还是继续上班');
    const r = simulateWorld(scn, CONTENT, 1, { run: 0, mode: 'path', record: true, autoMissing: true });
    const plan = planHighlights(scn.options[1], r.months, { horizon: scn.horizonMonths, initialCash: r.series.cash[0] });
    const st = plan.find((x) => x.scene === 'startup');
    expect(st).toBeDefined();
  });
});

describe('Q20 diminishing free-time scoring curve', () => {
  it('preserves linear default and narrows high-pay vs high-free-time score gap under diminishing curve', () => {
    const scn = linYue();
    const ens = runEnsemble(scn, CONTENT, 'balanced', 80);
    const w = scn.weights;
    const sample = ens.worlds[1].summaries[0];
    expect(scoreOf(sample, w)).toBe(scoreOf(sample, w, 'linear'));

    const lin = compareWorlds(ens, w, 3, 2, 'linear');
    const dim = compareWorlds(ens, w, 3, 2, 'diminishing');
    // Under diminishing returns, the higher-paying busier job (world B) gains relative to stay (world A).
    const linDiff = lin.scores[1].median - lin.scores[0].median;
    const dimDiff = dim.scores[1].median - dim.scores[0].median;
    expect(dimDiff).toBeGreaterThan(linDiff);
  });
});
