// D59 quick start: every setup can start with no taps, defaults stay guesses, and remembered answers are the
// player's own only when the player tapped them in an earlier game.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useSetup } from './setupStore.ts';
import { scenarioFromDraft } from './sample.ts';
import { studyScenarioFromDraft, useStudySetup } from './studySetupStore.ts';
import { housingScenarioFromDraft, useHousingSetup } from './housingSetupStore.ts';
import { customScenarioFromDraft, useCustomSetup } from './customSetupStore.ts';
import { ANSWERS_KEY, cleanAnswers, loadAnswers, rememberTapped, saveAnswers, tap, NO_PICKS } from './answers.ts';
import { CUSTOM_BLANK, CUSTOM_TEMPLATES } from '../../content/packs/customTemplates.ts';
import { runEnsemble } from '../../engine/ensemble.ts';
import { CONTENT } from '../../content/index.ts';
import { realness } from '../../lib/guesses.ts';
import { useCharacter, DEFAULT_CHARACTER } from '../world/characters.ts';
import type { Scenario } from '../../engine/types.ts';

class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}
const g = globalThis as unknown as { localStorage?: unknown };
beforeEach(() => { g.localStorage = new MemStorage(); useCustomSetup.getState().close(); useCharacter.getState().pick(DEFAULT_CHARACTER); });
afterEach(() => { delete g.localStorage; });

/** A scenario is playable: the background futures run and every world ends with finite money. */
function playable(scn: Scenario) {
  const ens = runEnsemble({ ...scn, runs: 20 }, CONTENT);
  expect(ens.worlds.length).toBe(scn.options.length);
  for (const w of ens.worlds) expect(Number.isFinite(w.typicalRun)).toBe(true);
}

describe('D59 quick start: a fresh player starts with guesses only', () => {
  it('job: no tap answer is set, the scenario uses the defaults and nothing counts as the player\'s', () => {
    useSetup.getState().begin('');
    const d = useSetup.getState();
    expect([d.ageBand, d.savings, d.style]).toEqual([null, null, null]);
    expect(d.picks).toEqual(NO_PICKS);
    const scn = scenarioFromDraft(d);
    expect(scn.profile.ageBand).toBe('26-29');
    expect(scn.style).toBe('balanced');
    expect(scn.baseline.savings.source).toBe('typical_table');
    expect(realness(scn).mine).toBe(0);
    playable(scn);
  });

  it('study: the default family support is a guess (derived), not the player\'s allowance', () => {
    useStudySetup.getState().begin('');
    const d = useStudySetup.getState();
    expect([d.stage, d.family, d.style]).toEqual([null, null, null]);
    const scn = studyScenarioFromDraft(d);
    for (const w of scn.options) {
      const a = w.incomes.find((x) => x.id === 'allowance');
      expect(a?.amount.source).toBe('derived');
    }
    expect(realness(scn).mine).toBe(0);
    playable(scn);
    // Tapping the same band makes it the player's answer.
    expect(studyScenarioFromDraft({ ...d, family: 'some' }).options[0].incomes.find((x) => x.id === 'allowance')?.amount.source).toBe('user');
  });

  it('housing: savings, price and style default to guesses', () => {
    useHousingSetup.getState().begin('');
    const d = useHousingSetup.getState();
    expect([d.savings, d.priceFactor, d.style]).toEqual([null, null, null]);
    const scn = housingScenarioFromDraft(d);
    expect(scn.baseline.savings.source).not.toBe('user');
    expect(scn.options[1].housing!.price.source).not.toBe('user');
    expect(realness(scn).mine).toBe(0);
    playable(scn);
  });

  it('custom: every template and the blank builder build a playable scenario with no answers', () => {
    for (const t of [CUSTOM_BLANK, ...CUSTOM_TEMPLATES]) {
      useCustomSetup.getState().close();
      useCustomSetup.getState().begin(t.id);
      const d = useCustomSetup.getState();
      expect([d.ageBand, d.savings, d.style]).toEqual([null, null, null]);
      const scn = customScenarioFromDraft(d, 7);
      expect(scn.profile.ageBand).toBe(t.profile?.ageBand ?? '26-29'); // the template's age is the guess (出国读研 22–25)
      expect(scn.baseline.savings.source).not.toBe('user');
      expect(realness(scn).mine).toBe(0);
      playable(scn);
    }
  });
});

describe('D59 quick start: remembered answers', () => {
  it('only tapped answers are stored; untouched guesses are not', () => {
    useSetup.getState().begin('');
    let d = useSetup.getState();
    d.patch({ savings: '200to500k', picks: tap(d.picks, 'savings') });
    d = useSetup.getState();
    rememberTapped(d.picks, { ageBand: d.ageBand ?? undefined, savings: d.savings ?? undefined, style: d.style ?? undefined, session: d.session, cityTier: d.cityTier });
    expect(loadAnswers()).toEqual({ savings: '200to500k' });
  });

  it('next game: remembered answers pre-fill, are marked as last game\'s and count as the player\'s', () => {
    saveAnswers({ ageBand: '30-34', savings: '200to500k', style: 'bold', cityTier: 1, hasPartner: true, character: 'yuanyuan' });
    useSetup.getState().begin('');
    const d = useSetup.getState();
    expect([d.ageBand, d.savings, d.style, d.cityTier, d.hasPartner]).toEqual(['30-34', '200to500k', 'bold', 1, true]);
    expect(d.picks.remembered).toEqual(expect.arrayContaining(['ageBand', 'savings', 'style', 'cityTier', 'hasPartner']));
    expect(d.picks.tapped).toEqual([]);
    expect(useCharacter.getState().id).toBe('yuanyuan');
    const scn = scenarioFromDraft(d);
    expect(scn.baseline.savings).toMatchObject({ source: 'user', value: 320000 });
    expect(scn.profile).toMatchObject({ ageBand: '30-34', cityTier: 1, hasPartner: true });
    expect(scn.style).toBe('bold');
    // Tapping a remembered answer again makes it "tapped now", no longer "上次的".
    const p = tap(d.picks, 'style');
    expect(p.remembered).not.toContain('style');
    expect(p.tapped).toContain('style');
  });

  it('the sentence wins over a remembered answer (city in the job sentence, stage in the study sentence)', () => {
    saveAnswers({ cityTier: 4, stage: 'graduated' });
    useSetup.getState().begin('在北京，要不要跳去大厂');
    expect(useSetup.getState().cityTier).toBe(1);
    expect(useSetup.getState().picks.remembered).not.toContain('cityTier');
    useStudySetup.getState().begin('大三，考研还是直接工作');
    expect(useStudySetup.getState().stage).toBe('junior');
    expect(useStudySetup.getState().picks.remembered).not.toContain('stage');
  });

  it('housing and study keep their own answers; custom shares the job answers but a template\'s city wins', () => {
    saveAnswers({ housingCity: '杭州', housingSavings: '1to2m', family: 'yes', ageBand: '35-39', cityTier: 3 });
    useHousingSetup.getState().begin('');
    expect(useHousingSetup.getState()).toMatchObject({ city: '杭州', savings: '1to2m' });
    expect(housingScenarioFromDraft(useHousingSetup.getState()).baseline.savings.source).toBe('user');
    useStudySetup.getState().begin('');
    expect(useStudySetup.getState().family).toBe('yes');
    useCustomSetup.getState().begin('hometown');
    expect(useCustomSetup.getState()).toMatchObject({ ageBand: '35-39', cityTier: 1 }); // 回老家 starts in a big city
    useCustomSetup.getState().close();
    useCustomSetup.getState().begin('blank');
    expect(useCustomSetup.getState().cityTier).toBe(3);
  });

  it('bad stored data and blocked storage are ignored', () => {
    (g.localStorage as MemStorage).setItem(ANSWERS_KEY, '{"ageBand":"99","savings":"lots","style":"bold","character":"nobody"');
    expect(loadAnswers()).toEqual({});
    expect(cleanAnswers({ ageBand: '99', style: 'bold', character: 'nobody', couple: 'yes' })).toEqual({ style: 'bold' });
    g.localStorage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => {} };
    expect(loadAnswers()).toEqual({});
    expect(() => saveAnswers({ style: 'bold' })).not.toThrow();
    useSetup.getState().begin('');
    expect(useSetup.getState().style).toBeNull();
  });
});
