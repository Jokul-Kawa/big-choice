// D58: every piece of text a world shows must fit that world and that month. The owner's playtest found 考研
// lines in the 考公 world ("背单词背到abandon"), a key-moment hint listing both cases ("还在考试/读书的：…；
// 已经在工作的：…") and "平均每周工作 0 小时，通勤 0 小时" for a world studying full time.
//
// These tests play every pack and custom template the way the play screen does (pause at each key moment, take
// the style's pick, replay), plus more futures with automatic picks, and collect what the player would read
// each month: diary lines, event titles, the status, the time tile, the key-moment title / story / options and the
// check-in summary. Then they check per-kind and per-state forbidden words.
import { describe, expect, it } from 'vitest';
import { CONTENT } from './index.ts';
import { buildStory } from '../ui/play/story.ts';
import { simulateWorld, type MonthRecord, type PendingKeyMoment } from '../engine/sim.ts';
import { runEnsemble } from '../engine/ensemble.ts';
import type { Decision, Scenario, Style } from '../engine/types.ts';
import { sampleScenario } from '../ui/setup/sample.ts';
import { buildStudyScenario, STUDY_DEFAULT_WORLDS, type StudyStage } from './packs/study.ts';
import { buildHousingScenario } from './packs/housing.ts';
import { buildCustomScenario } from './packs/custom.ts';
import { CUSTOM_TEMPLATES } from './packs/customTemplates.ts';
import {
  eventTitle, kmText, OUT_STATES, situationForKeyMoment, situations, stateLabel, timeTileLine, worldCtx, yearHours,
  type LifeState, type Situation,
} from './situation.ts';

interface Shown { text: string; where: string; t: number; state: LifeState; kind: string; jobKind: string; flags: string[] }

// ---------- scenarios ----------

const study = (stage: StudyStage, style: Style, start = 11): Scenario => buildStudyScenario({
  id: `copy-study-${stage}`, title: '考研还是考公还是直接工作？', sentence: '', stage, family: 'some', cityTier: 2, style, session: 'normal',
  masterSeed: 20261127, startCalendarMonth: start, now: '2026-11-27T00:00:00Z', worlds: STUDY_DEFAULT_WORLDS,
});
const housing = (style: Style): Scenario => buildHousingScenario({ id: 'copy-housing', title: '租房还是买房', sentence: '', city: '成都', savings: '600kto1m',
  couple: true, style, session: 'normal', masterSeed: 20261127, startCalendarMonth: 3, now: '2026-11-27T00:00:00Z' });
const custom = (id: string, style: Style): Scenario => {
  const t = CUSTOM_TEMPLATES.find((x) => x.id === id)!;
  return buildCustomScenario({ id: `copy-${id}`, title: t.question, sentence: '', templateId: id, ageBand: t.profile?.ageBand ?? '26-29', cityTier: t.profile?.cityTier ?? 2,
    savings: '50to200k', style, session: 'normal', hasPartner: t.profile?.hasPartner, horizonYears: t.horizonYears, masterSeed: 20261127, startCalendarMonth: 3,
    now: '2026-11-27T00:00:00Z', worlds: t.worlds.map((spec) => ({ spec, user: {} })) });
};
const job = (style: Style): Scenario => ({ ...sampleScenario(), style });

const STYLES: Style[] = ['cautious', 'balanced', 'bold'];
const SCENARIOS: { name: string; make: (s: Style) => Scenario }[] = [
  { name: 'job', make: job },
  { name: 'study 大三', make: (s) => study('junior', s) },
  { name: 'study 大四', make: (s) => study('senior', s, 3) },
  { name: 'study 已毕业', make: (s) => study('graduated', s, 7) },
  { name: 'housing', make: housing },
  ...CUSTOM_TEMPLATES.map((t) => ({ name: `custom ${t.id}`, make: (s: Style) => custom(t.id, s) })),
];

// ---------- collecting what is shown ----------

/** Text of a key-moment card as the play screen shows it (KeyMomentCard.tsx). */
function cardTexts(scn: Scenario, wi: number, months: MonthRecord[], p: PendingKeyMoment, out: Shown[], kmSeen: Set<string>) {
  const ctx = worldCtx(scn, wi);
  const sit = situationForKeyMoment(months, ctx, p.t, p.view, p.roll?.stageId, p.cause);
  const txt = kmText(CONTENT.keyMoments[p.keyMomentId], sit);
  kmSeen.add(p.keyMomentId);
  const flags = months[p.t - 2]?.flags ?? [];
  const add = (text: string | undefined, where: string) => text && out.push({ text, where: `${p.keyMomentId}.${where}`, t: p.t, state: sit.state, kind: sit.kind, jobKind: sit.jobKind, flags });
  add(txt.title, 'title');
  add(txt.story, 'story');
  for (const o of p.options) { add(txt.label(o.id), `${o.id}.label`); add(txt.hint(o.id), `${o.id}.hint`); }
  if (CONTENT.keyMoments[p.keyMomentId].trigger.kind === 'checkin' && months.length) {
    const h = yearHours(months.slice(-12));
    add(h.kind === 'work' ? `平均每周工作 ${Math.round(h.work)} 小时，通勤 ${Math.round(h.commute)} 小时` : h.kind === 'study' ? `平均每周学习 ${Math.round(h.study)} 小时` : `这一年大多没上班`, 'year');
  }
}

/** Month-by-month text of a finished path: diary, events, status, time tile. */
function monthTexts(scn: Scenario, wi: number, months: MonthRecord[], applied: Parameters<typeof buildStory>[1], out: Shown[]) {
  const ctx = worldCtx(scn, wi);
  const sits = situations(months, ctx);
  const story = buildStory(months, applied, wi, scn.pack !== 'custom', undefined, ctx);
  months.forEach((m, i) => {
    const s: Situation = sits[i];
    const add = (text: string, where: string) => out.push({ text, where, t: m.t, state: s.state, kind: s.kind, jobKind: s.jobKind, flags: m.flags });
    if (story[i]) add(story[i]!.text, 'diary');
    for (const e of m.events) add(eventTitle(e, s), `event:${e.id}`);
    if (!m.searching) add(stateLabel(s), 'status');
    add(timeTileLine(m), 'tile');
  });
}

/** Plays a world like the UI: pause at each key moment, take the style's pick, replay. */
function playLikeUi(scn: Scenario, wi: number, run: number, out: Shown[], kmSeen: Set<string>) {
  const decisions: Decision[] = [];
  for (let k = 0; k < 40; k++) {
    const r = simulateWorld(scn, CONTENT, wi, { run, mode: 'path', record: true, decisions });
    if (!r.pending) { monthTexts(scn, wi, r.months, r.applied, out); return r; }
    const p = r.pending;
    cardTexts(scn, wi, r.months, p, out, kmSeen);
    expect(p.options.map((o) => o.id), `${p.keyMomentId}: the style's pick must be on the card`).toContain(p.autoPicks[scn.style]);
    decisions.push({ id: `d${k}`, worldId: scn.options[wi].id, keyMomentId: p.keyMomentId, occurrence: p.occurrence, t: p.t, pick: { kind: 'option', optionId: p.autoPicks[scn.style] } });
  }
  throw new Error('too many pauses');
}

const cache = new Map<string, { scn: Scenario; shown: Shown[][] }>();
function collect(name: string, make: (s: Style) => Scenario) {
  if (cache.has(name)) return cache.get(name)!;
  const base = make('balanced');
  const shown: Shown[][] = base.options.map(() => []);
  for (const style of STYLES) {
    const scn = make(style);
    for (let wi = 0; wi < scn.options.length; wi++) {
      const kmSeen = new Set<string>();
      for (const run of [0, 1, 2, 3, 4, 5, 6, 7]) playLikeUi(scn, wi, run, shown[wi], kmSeen);
      for (let run = 8; run < 40; run++) {
        const r = simulateWorld(scn, CONTENT, wi, { run, mode: 'path', record: true, autoMissing: true });
        monthTexts(scn, wi, r.months, r.applied, shown[wi]);
      }
    }
  }
  const out = { scn: base, shown };
  cache.set(name, out);
  return out;
}

// ---------- word lists ----------

/** Words that only belong to 考研 (preparing for it, the exam, grad school). */
const POSTGRAD_ONLY = ['考研', '背单词', 'abandon', '复试', '调剂', '研友', '专业课', '拟录取', '读研', '导师', '开学', '硕士服', '组会', '文献'];
/** Words that only belong to 考公 (the exam, the job). */
const CIVIL_ONLY = ['考公', '公考', '行测', '申论', '粉笔', '岗位表', '进面', '政审', '公示', '结构化', '编制', '编外', '体制', '报到'];
/** Words about a job that make no sense in a month without one. */
const WORK_ONLY = ['加班', '通勤路上', '工位', '周报', '同事', '老板', '打卡', '工牌', '早高峰', '年终奖', '下班', '领导', '入职'];
/** Words about studying that make no sense in a month at work. */
const STUDY_ONLY = ['背单词', '真题', '备考', '行测', '申论', '复试', '导师', '课表', '组会', '文献', '自习室', '刷题', '倒计时'];

const hits = (s: Shown, words: readonly string[]) => words.filter((w) => s.text.includes(w));
function expectNone(list: Shown[], words: readonly string[], why: string) {
  const bad = list.filter((s) => hits(s, words).length).map((s) => `${s.where} t${s.t} [${s.state}${s.jobKind ? '/' + s.jobKind : ''}] ${s.text}  ← ${hits(s, words).join('、')}`);
  expect([...new Set(bad)], why).toEqual([]);
}
const monthly = (l: Shown[]) => l.filter((s) => s.where === 'diary' || s.where.startsWith('event:') || s.where === 'status' || s.where === 'tile');

// ---------- tests ----------

describe('D58 copy fits the world: study pack (考研 / 考公 / 直接工作)', () => {
  for (const name of ['study 大三', 'study 大四', 'study 已毕业']) {
    describe(name, () => {
      const kindOf = (wi: number) => worldCtx(collect(name, SCENARIOS.find((s) => s.name === name)!.make).scn, wi).kind;
      it('the 考公 world never shows 考研 words, and the 考研 world never shows 考公 words', () => {
        const { shown } = collect(name, SCENARIOS.find((s) => s.name === name)!.make);
        for (let wi = 0; wi < shown.length; wi++) {
          if (kindOf(wi) === 'study.civil') expectNone(shown[wi], POSTGRAD_ONLY, '考公 world shows a 考研 word');
          if (kindOf(wi) === 'study.postgrad') expectNone(shown[wi], CIVIL_ONLY, '考研 world shows a 考公 word');
          if (kindOf(wi) === 'study.work') { expectNone(shown[wi], POSTGRAD_ONLY, '直接工作 world shows a 考研 word'); expectNone(shown[wi], CIVIL_ONLY.filter((w) => w !== '报到'), '直接工作 world shows a 考公 word'); }
        }
      });
      it('months spent studying show no work words; months at work show no study words', () => {
        const { shown } = collect(name, SCENARIOS.find((s) => s.name === name)!.make);
        for (const list of shown) {
          expectNone(monthly(list).filter((s) => (OUT_STATES as readonly string[]).includes(s.state) && s.state !== 'building'), WORK_ONLY, 'work words in a month without a job');
          expectNone(monthly(list).filter((s) => s.state === 'working'), STUDY_ONLY, 'study words in a month at work');
        }
      });
      it('a civil-service job is not talked about like a company job', () => {
        const { shown } = collect(name, SCENARIOS.find((s) => s.name === name)!.make);
        for (const list of shown) expectNone(list.filter((s) => s.jobKind === 'civil'), ['老板', '猎头', '周报', '工位', '跳槽'], 'company words in a 公务员 job');
      });
    });
  }
});

describe('D58 copy fits the world: every pack and template', () => {
  for (const { name, make } of SCENARIOS) {
    it(`${name}: no work words in months without a job, no study words at work`, () => {
      const { shown } = collect(name, make);
      for (const list of shown) {
        expectNone(monthly(list).filter((s) => (OUT_STATES as readonly string[]).includes(s.state) && s.state !== 'building'), WORK_ONLY, 'work words in a month without a job');
        expectNone(monthly(list).filter((s) => s.state === 'working'), STUDY_ONLY, 'study words in a month at work');
      }
    });
    it(`${name}: no hint lists two situations at once, no unfilled placeholders`, () => {
      const { shown } = collect(name, make);
      for (const list of shown) {
        const bad = list.filter((s) => /的：[^；]*；[^：]*的：/.test(s.text) || /还在考试\/读书|\{t\}/.test(s.text)).map((s) => `${s.where}: ${s.text}`);
        expect([...new Set(bad)]).toEqual([]);
      }
    });
    it(`${name}: the time summaries talk about study hours while studying, not "工作 0 小时"`, () => {
      const { shown } = collect(name, make);
      for (const list of shown) {
        const bad = list.filter((s) => /工作 0 [·小]|每周工作 0 小时/.test(s.text)).map((s) => `${s.where} t${s.t} [${s.state}]: ${s.text}`);
        expect([...new Set(bad)]).toEqual([]);
      }
    });
  }

  it('housing: a renting month never mentions a mortgage, an owning month never mentions a landlord', () => {
    const { shown } = collect('housing', housing);
    for (const list of shown) {
      expectNone(monthly(list).filter((s) => s.flags.includes('renting')), ['房贷', '月供', '房本', '业主群'], 'mortgage words while renting');
      // (The month a renter buys after 房东要卖房 shows that card while already owning: it is what made them buy.)
      expectNone(monthly(list).filter((s) => s.flags.includes('owns_home') && !s.text.startsWith('房东要卖房')), ['房东', '续租', '租约'], 'landlord words while owning');
    }
  });

  it('templates: study abroad and a course have their own study lines; the car world drives; home is not the big city', () => {
    const abroad = collect('custom abroad', SCENARIOS.find((s) => s.name === 'custom abroad')!.make).shown[1];
    expectNone(monthly(abroad).filter((s) => s.state === 'studying'), ['食堂', '室友', '考研', '真题', '背单词', '倒计时', '占座'], '出国读研 study months');
    const reskill = collect('custom reskill', SCENARIOS.find((s) => s.name === 'custom reskill')!.make).shown[1];
    expectNone(monthly(reskill).filter((s) => s.state === 'studying'), ['食堂', '室友', '考研', '真题', '背单词', '倒计时', '导师'], '转行 study months');
    const car = collect('custom car', SCENARIOS.find((s) => s.name === 'custom car')!.make).shown[1];
    expectNone(car, ['地铁', '挤成'], '买车 world');
    const home = collect('custom hometown', SCENARIOS.find((s) => s.name === 'custom hometown')!.make).shown[1];
    expectNone(monthly(home), ['地铁', '早高峰', '抢票'], '回老家 world');
    const startup = collect('custom startup', SCENARIOS.find((s) => s.name === 'custom startup')!.make).shown[1];
    expectNone(startup, ['猎头', '升职', '年终奖'], '创业 world');
  });
});

describe('D58 key-moment cards say only what applies', () => {
  it('这是我想要的吗？ shows one wording for "换条路": quitting the exam while preparing, changing jobs while working', () => {
    for (const name of ['study 大三', 'study 大四', 'study 已毕业']) {
      const { shown } = collect(name, SCENARIOS.find((s) => s.name === name)!.make);
      const hints = shown.flat().filter((s) => s.where === 'S7.switch.hint');
      expect(hints.length).toBeGreaterThan(0);
      for (const h of hints) {
        if (h.state === 'working') expect(h.text, h.text).not.toMatch(/不考|退学|放弃/);
        else expect(h.text, `${h.state}: ${h.text}`).not.toMatch(/换到另一家|辞职/);
      }
      // The check-in summary of a year spent preparing talks about study hours.
      for (const y of shown.flat().filter((s) => s.where === 'S7.year' && s.state.startsWith('prep_'))) expect(y.text).not.toMatch(/工作 0|通勤 0/);
    }
  });
  it('健康警报 offers 停工休养 only to someone with a job', () => {
    const sit = (state: LifeState): Situation => ({ pack: 'study', kind: 'study.civil', state, jobKind: '', t: 5, hadJob: false });
    const km = CONTENT.keyMoments.KS4;
    expect(km.options.find((o) => o.id === 'long_break')!.onlyIf).toBe('employed');
    expect(km.options.find((o) => o.id === 'rest_out')!.onlyIf).toBe('not_employed');
    expect(kmText(km, sit('prep_civil')).hint('treat_full')).not.toMatch(/少干/);
    expect(kmText(km, sit('working')).hint('treat_full')).toMatch(/少干/);
  });
  it('the pending card in a world without a job hides work-only options', () => {
    const base = study('graduated', 'balanced', 7);
    const w = base.options.findIndex((x) => x.traits.includes('exam_civil'));
    // Boost health risk in month 2 with bill ≥ 20k so KS4 is guaranteed to open while the player is not in work.
    const scn: Scenario = {
      ...base,
      options: base.options.map((opt, idx) =>
        idx !== w ? opt : {
          ...opt,
          risks: opt.risks.map((rk) => rk.id !== 'health' ? rk : { ...rk, probPerYear: { value: 1, source: 'template' }, amount: { value: 30000, source: 'template' } }),
        }),
    };
    const r = simulateWorld(scn, CONTENT, w, { run: 0, mode: 'path', record: true, decisions: [] });
    expect(r.pending?.keyMomentId).toBe('KS4');
    expect(r.pending?.view.employed).toBe(false);
    expect(r.pending!.options.map((o) => o.id)).not.toContain('long_break');
    expect(r.pending!.options.map((o) => o.id)).toContain('rest_out');
  });
});

describe('D58 the plays cover the key moments of the 100 futures', () => {
  // Run i of the ensemble and path run i share their luck (common random numbers), so the key moments the
  // background futures meet in runs 0–39 are the ones the collection above has read.
  for (const name of ['study 大三', 'custom startup', 'job']) {
    it(name, () => {
      const { make } = SCENARIOS.find((s) => s.name === name)!;
      const scn = make('balanced');
      const ens = runEnsemble(scn, CONTENT, 'balanced', 40);
      for (let wi = 0; wi < scn.options.length; wi++) {
        const seen = new Set<string>();
        for (let run = 0; run < 40; run++) for (const a of simulateWorld(scn, CONTENT, wi, { run, mode: 'path', record: true, autoMissing: true }).applied) seen.add(a.keyMomentId);
        for (const [id, share] of Object.entries(ens.worlds[wi].keyMomentShares)) if (share > 0) expect(seen, `${name} world ${wi}: ${id}`).toContain(id);
      }
    });
  }
});
