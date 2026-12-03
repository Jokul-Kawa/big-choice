// Highlight scenes: trigger mapping (pickHighlight) and the per-year cap (planHighlights) on real pack scenarios.
import { describe, expect, it } from 'vitest';
import type { Decision, Scenario } from '../../../engine/types.ts';
import { simulateWorld, type MonthRecord, type RunResult } from '../../../engine/sim.ts';
import { CONTENT } from '../../../content/index.ts';
import { FAMILY_SUPPORT, type FamilySupport } from '../../../content/locale-cn.ts';
import { buildHousingScenario } from '../../../content/packs/housing.ts';
import { buildStudyScenario } from '../../../content/packs/study.ts';
import { linYue } from '../../../engine/__tests__/fixtures.ts';
import { GOOD_MOOD, HIGHLIGHT_CAP, pickHighlight, planHighlights, playsAt, yearEndHighlight, type Highlight } from './pick.ts';

const housing = (): Scenario => buildHousingScenario({ id: 'hl-housing', title: '成都租房还是买房', sentence: '成都租房还是买房', city: '成都', savings: '600kto1m',
  couple: true, style: 'balanced', session: 'normal', masterSeed: 20261119, startCalendarMonth: 3, now: '2026-11-19T00:00:00Z' });
const study = (): Scenario => buildStudyScenario({ id: 'hl-study', title: '考研考公还是工作', sentence: '考研考公还是工作', stage: 'senior',
  family: Object.keys(FAMILY_SUPPORT)[1] as FamilySupport, cityTier: 2, style: 'balanced', session: 'normal', masterSeed: 20261120, startCalendarMonth: 9,
  worlds: [{ id: 'a', name: '考研', kind: 'postgrad' }, { id: 'b', name: '考公', kind: 'civil' }, { id: 'c', name: '工作', kind: 'work' }], now: '2026-11-19T00:00:00Z' });

/** Plays a world to the end, answering every key moment with the style's own pick (the player paused at each). */
function play(scn: Scenario, wi: number, run: number): { result: RunResult; decisions: Decision[]; stops: RunResult[] } {
  const decisions: Decision[] = [];
  const stops: RunResult[] = [];
  for (let g = 0; g < 60; g++) {
    const r = simulateWorld(scn, CONTENT, wi, { run, mode: 'path', decisions, record: true });
    if (r.complete) return { result: r, decisions, stops };
    stops.push(r);
    const p = r.pending!;
    decisions.push({ id: `d${g}`, worldId: p.worldId, keyMomentId: p.keyMomentId, occurrence: p.occurrence, t: p.t, pick: { kind: 'option', optionId: p.autoPicks[scn.style] } });
  }
  throw new Error('too many pauses');
}
const planOf = (scn: Scenario, wi: number, r: RunResult) => planHighlights(scn.options[wi], r.months, { horizon: scn.horizonMonths, initialCash: r.series.cash[0], pending: r.pending });
const sig = (h: Highlight) => `${h.t}:${h.scene}:${h.tier}:${h.preCard}`;
const sumCat = (m: MonthRecord, cat: string) => m.ledger.filter((l) => l.cat === cat).reduce((s, l) => s + l.amount, 0);

describe('pickHighlight: each pack gives the expected scenes on a known scenario', () => {
  it('job pack (Lin Yue, run 0): layoff before its card with the real runway, year-end every 12 months', () => {
    const scn = linYue();
    const { result, stops } = play(scn, 1, 0);
    const plan = planOf(scn, 1, result);
    expect(plan.map((h) => `${h.t}:${h.scene}`)).toEqual(['6:layoff', '12:newyear', '24:newyear', '26:bonus', '36:newyear', '37:overtime', '44:promo', '48:newyear', '50:sidejob', '60:newyear']);
    // Layoff at month 6: before the decision it comes from the pending key moment (shown before the card) …
    const atLayoff = stops.find((s) => s.pending!.keyMomentId === 'J2')!;
    const pre = pickHighlight(scn.options[1], atLayoff.months, 6, { pending: atLayoff.pending });
    expect(pre).toMatchObject({ scene: 'layoff', t: 6, preCard: true, linked: true, heavy: true, tier: 'A' });
    expect(pre!.scene === 'layoff' && pre!.params.runwayMonths).toBe(atLayoff.pending!.view.runway);
    // … and after it from the month record, with the same scene.
    const post = pickHighlight(scn.options[1], result.months, 6)!;
    expect(post.scene).toBe('layoff');
    expect(post.scene === 'layoff' && post.params.runwayMonths).toBe(result.months[5].runway);
    // Bonus = the gross bonus in the ledger; promotion = the real salary change.
    const bonus = plan.find((h) => h.scene === 'bonus')!;
    expect(bonus.scene === 'bonus' && bonus.params.amount).toBe(sumCat(result.months[bonus.t - 1], 'bonus'));
    const promo = plan.find((h) => h.scene === 'promo')!;
    const m = result.months;
    expect(promo.scene === 'promo' && promo.params.raisePct).toBeCloseTo((sumCat(m[promo.t - 1], 'salary') / sumCat(m[promo.t - 2], 'salary') - 1) * 100, 9);
    const side = plan.find((h) => h.scene === 'sidejob')!;
    const sideIncome = m[side.t - 1].ledger.filter((l) => l.cat === 'other_income' && /^km:(J8:(take|try_light)|J5:planb)/.test(l.id)).reduce((s, l) => s + l.amount, 0);
    const sideHours = m[side.t - 1].ledger.some((l) => l.id.startsWith('km:J8:try_light')) ? 4 : 8;
    expect(side.scene === 'sidejob' && side.params).toEqual({ monthlyIncome: sideIncome, hoursPerWeek: sideHours });
    const ot = plan.find((h) => h.scene === 'overtime')!;
    expect(ot.scene === 'overtime' && ot.params.workHours).toBe(m[ot.t - 1].workHours);
  });

  it('study pack: exam results with the engine pass chance, a failed stage plays before its card', () => {
    const scn = study();
    const post = play(scn, 0, 0);
    const exams = planOf(scn, 0, post.result).filter((h) => h.scene === 'exam');
    expect(exams.map((h) => h.t)).toEqual([6, 8]);
    for (const h of exams) {
      const card = post.result.months[h.t - 1].events.find((e) => e.id.startsWith('exam:'))!;
      expect(h.scene === 'exam' && h.params).toEqual({ stage: expect.stringMatching(/^考研/), passed: card.kind === 'boost', passOutOf100: Math.round(card.prob! * 100) });
    }
    // 考公 world, run 0: the interview (面试) fails in month 7 and opens S3.
    const civ = play(scn, 1, 0);
    const stop = civ.stops.find((s) => s.pending!.keyMomentId === 'S3')!;
    const pre = pickHighlight(scn.options[1], stop.months, stop.pending!.t, { pending: stop.pending });
    expect(pre).toMatchObject({ scene: 'exam', preCard: true, params: { passed: false, passOutOf100: Math.round(stop.pending!.roll!.prob * 100) } });
    // Direct-work world: the graduation trip.
    const work = planOf(scn, 2, play(scn, 2, 1).result);
    expect(work.find((h) => h.scene === 'trip')).toMatchObject({ t: 10 });
  });

  it('housing pack: the buy world gets its keys in month 1 with down payment, first payment and loan years', () => {
    const scn = housing();
    const { result } = play(scn, 1, 0);
    const keys = planOf(scn, 1, result).find((h) => h.scene === 'keys')!;
    expect(keys.t).toBe(1);
    const m1 = result.months[0];
    expect(keys.scene === 'keys' && keys.params).toEqual({
      price: -sumCat(m1, 'home_price'), downPayment: -sumCat(m1, 'home_price') - sumCat(m1, 'loan_draw'),
      monthlyPayment: result.months[1].housing!.payment, years: scn.options[1].housing!.termMonths / 12,
    });
    // Run 0 of the buy world also has a price drop (H1, before its card) and the rent world a move (H2).
    const plan1 = planOf(scn, 1, result);
    expect(plan1.find((h) => h.scene === 'pricedrop')).toMatchObject({ t: 79, linked: true, heavy: true });
    const rent = planOf(scn, 0, play(scn, 0, 0).result);
    expect(rent.filter((h) => h.scene === 'move').map((h) => h.t)).toEqual([51, 113]);
  });

  it('a quiet month gives nothing; the year-end recap only at 12-month marks', () => {
    const scn = linYue();
    const { result } = play(scn, 0, 1);
    expect(pickHighlight(scn.options[0], result.months, 3)).toBeNull();
    expect(yearEndHighlight(result.months, 11, 0)).toBeNull();
    const ye = yearEndHighlight(result.months, 24, result.series.cash[0])!;
    expect(ye.scene === 'newyear' && ye.params.saved).toBe(result.months[23].cash - result.months[11].cash);
    expect(ye.scene === 'newyear' && ye.params.goodMonths).toBe(result.months.slice(12, 24).filter((m) => m.mood > GOOD_MOOD).length);
  });
});

describe('planHighlights: per-year cap', () => {
  const cases: Array<[string, () => Scenario]> = [['job', linYue], ['study', study], ['housing', housing]];
  for (const [name, mk] of cases) {
    it(`${name}: ≤ ${HIGHLIGHT_CAP} a year with the year-end, at most one minor scene, deterministic and prefix-stable`, () => {
      const scn = mk();
      for (let run = 0; run < 12; run++) {
        for (let wi = 0; wi < scn.options.length; wi++) {
          const { result } = play(scn, wi, run);
          const plan = planOf(scn, wi, result);
          const years = new Map<number, Highlight[]>();
          for (const h of plan) years.set(Math.floor((h.t - 1) / 12), [...(years.get(Math.floor((h.t - 1) / 12)) ?? []), h]);
          for (let y = 0; y < scn.horizonMonths / 12; y++) {
            const hs = years.get(y) ?? [];
            expect(hs.length).toBeLessThanOrEqual(HIGHLIGHT_CAP);
            expect(hs.filter((h) => h.tier === 'Y').map((h) => h.t)).toEqual([(y + 1) * 12]); // the year-end always keeps its slot
            expect(hs.filter((h) => h.tier === 'C').length).toBeLessThanOrEqual(1);
          }
          // Same records → same plan; and a shorter history is a prefix of it (rewind / replay never changes earlier scenes).
          expect(planOf(scn, wi, result).map(sig)).toEqual(plan.map(sig));
          for (const k of [7, 25, 50]) {
            const part = planHighlights(scn.options[wi], result.months.slice(0, k), { horizon: scn.horizonMonths, initialCash: result.series.cash[0] });
            expect(part.map(sig)).toEqual(plan.filter((h) => h.t <= k).map(sig));
          }
        }
      }
    });
  }

  it('a scene shown before a key-moment card is the same scene once the month is recorded, and earlier scenes never change', () => {
    const scn = linYue();
    let checked = 0;
    for (let run = 0; run < 20; run++) {
      const { result, stops } = play(scn, 1, run);
      const full = planOf(scn, 1, result);
      for (const s of stops) {
        const at = planOf(scn, 1, s);
        const pre = at.filter((h) => h.preCard);
        expect(at.filter((h) => !h.preCard).map(sig)).toEqual(full.filter((h) => h.t < s.pending!.t).map(sig));
        for (const h of pre) {
          expect(playsAt(h)).toBe(s.pending!.t - 1);
          const rec = full.find((x) => x.t === h.t && x.tier !== 'Y');
          expect(rec?.scene).toBe(h.scene);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(3);
  });
});
