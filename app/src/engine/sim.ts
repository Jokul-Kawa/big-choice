// One world, one run, month by month (manual 6.3). Used for both ensemble runs (automatic
// choices, compact output) and the player path (player decisions, full records, may stop
// at a pending key moment).
import type {
  ChainRule, ChoiceOption, Content, Decision, EffectBlock, EmotionTag, KeyMomentDef, LedgerCategory, Num, Risk,
  Scenario, Session, StateFlag, Style, TimeKind, World,
} from './types.ts';
import { STYLES } from './types.ts';
import { hashKey, runSeed, uniform, uniformKey } from './rng.ts';
import { clamp, meanNum, monthlyHazard, triangular } from './math.ts';
import { bonusTaxSeparate, cumulativeTax, payrollDeductions } from './tax.ts';
import { autoPick, clampCustom, previewTags, TAG_DEFAULTS, type PreviewTags, type StateView } from './blocks.ts';
import { evaluateEnding, type EndingInput } from './endings.ts';
import type { BadLuckOverlay, Setback } from './badluck.ts';
import { examAction, initExams, rollExams, type ExamHost, type ExamRoll } from './exams.ts';
import { HousingRt, type HousingRecord } from './housing.ts';

// ---------- Output types ----------

export interface LedgerLine { cat: LedgerCategory; id: string; amount: number }
export interface EventCard { id: string; title: string; kind: 'risk' | 'boost' | 'neutral' | 'milestone' | 'warn'; amount?: number; prob?: number }

export interface MonthRecord {
  t: number;
  calMonth: number;
  cash: number;
  debt: number;
  housingFund: number;
  netWorth: number;
  liquidationNetWorth: number;
  gross: number;
  takeHome: number;
  outflow: number;
  ledger: LedgerLine[];
  freeHours: number;
  workHours: number;
  commuteHours: number;
  /** Hours per week spent learning (classes, exam prep, courses). Record only, for text (D58). */
  studyHours: number;
  mood: number;
  moodParts: { id: string; value: number }[];
  runway: number;
  exposure: number;
  stats: { wealth: number; time: number; mood: number; security: number };
  employed: boolean;
  searching: boolean;
  flags: string[];
  events: EventCard[];
  keyMoment?: { id: string; occurrence: number; optionId: string; kind: Decision['pick']['kind']; capped: boolean };
  housing?: HousingRecord; // housing pack only
}

export interface OptionPreview { id: string; label: string; hint?: string; riskLevel: string; tags: PreviewTags }
export interface PendingKeyMoment {
  worldId: string;
  keyMomentId: string;
  occurrence: number;
  t: number;
  eventAmount: number;
  options: OptionPreview[];
  autoPicks: Record<Style, string>;
  view: StateView;
  /** Exam key moments: the pass/fail roll that opened it (probability shown on the card). */
  roll?: ExamRoll;
  /** Risk-linked key moments: the risk that opened it (e.g. 'probation_fail' for J2), for the card's wording (D58). */
  cause?: string;
}

export interface AppliedDecision {
  keyMomentId: string;
  occurrence: number;
  t: number;
  kind: Decision['pick']['kind'];
  optionId: string; // 'custom' for player-written options
  capped: boolean;
  fromPlayer: boolean; // false = automatic in an ensemble run or capped
  styleMatches: Style[]; // styles whose automatic rule picks the same option here
  note?: string;
}

export interface RunSeries {
  lnw: Float64Array; cash: Float64Array; free: Float64Array; mood: Float64Array;
  wealth: Float64Array; time: Float64Array; moodStat: Float64Array; security: Float64Array;
}

export interface RunSummary {
  endWealth: number;
  meanTime: number;
  meanMood: number;
  meanSecurity: number; // without the crisis penalty
  crisis: boolean;
  endLnw: number;
  lnw0: number;
  minRunway: number;
  anyRunwayLt3: boolean;
  anyDebt: boolean;
  burnoutMonths: number;
  eventCount: number;
  riskCounts: Record<string, number>;
  keyMomentCounts: Record<string, number>;
  endingId: string;
}

export interface RunResult {
  worldId: string;
  run: number;
  complete: boolean; // false when stopped at a pending key moment
  months: MonthRecord[]; // only in record mode
  series: RunSeries;
  summary?: RunSummary; // only when complete
  pending?: PendingKeyMoment;
  applied: AppliedDecision[];
}

export interface SimOptions {
  run: number;
  mode: 'ensemble' | 'path';
  decisions?: Decision[];
  record?: boolean;
  session?: Session;
  /** Ensemble style override (defaults to scenario.style). */
  style?: Style;
  /** Force automatic picks for these key-moment occurrences (luck-vs-choices analysis). */
  forceAuto?: Set<string>;
  /** Path mode: key moments without a decision are picked automatically instead of pausing. */
  autoMissing?: boolean;
  /** Bad-luck mode (6.8): risks fire only as scheduled by the overlay; no random rolls. */
  badLuck?: BadLuckOverlay;
  /** Precompiled world data reused across ensemble runs (internal optimisation). */
  compiled?: CompiledWorld;
  /** Lock the Wealth scale when comparing an edited scenario against a baseline (e.g. preview delta). */
  wealthScaleOverride?: number;
}

// ---------- Precompiled world data (shared across all 500 ensemble runs) ----------

interface CompiledNum { n: Num; ranged: boolean; lo: number; hi: number; hash: number }
interface CompiledRisk {
  def: Risk;
  p: CompiledNum;
  len: number;
  fixedPm: number;
  fixedP12: number;
  stream: number;
  amountStream: number;
  hasSeverity: boolean;
}
interface CompiledItem<T> { def: T; amt: CompiledNum; g?: CompiledNum }
interface CompiledEmo {
  id: string; name: string; tag: EmotionTag;
  score: CompiledNum; rho: number; h: number; decay: number;
  from: number; to: number; activeWhile?: 'employed' | 'unemployed';
}
export interface CompiledWorld {
  S: number;
  dM: number;
  hfM: number;
  shockDecay: number;
  age0: number;
  savings: CompiledNum;
  cashYield: CompiledNum;
  emp?: {
    gross: CompiledNum; mpy: CompiledNum; raise: CompiledNum; work: CompiledNum;
    commute: CompiledNum; commuteCost: CompiledNum;
  };
  salaryRefs: Array<[string, CompiledNum]>;
  expenses: Array<CompiledItem<World['expenses'][number]>>;
  incomes: Array<CompiledItem<World['incomes'][number]>>;
  timeItems: Array<{ def: World['timeItems'][number]; h: CompiledNum }>;
  emos: CompiledEmo[];
  risks: CompiledRisk[];
  kmDefs: KeyMomentDef[];
  influenceable: Set<string>;
  hasPlannedEvents: boolean;
  plannedForWorld: Scenario['plannedEvents'];
}

function cNum(n: Num, key: string): CompiledNum {
  const ranged = n.min !== undefined || n.max !== undefined;
  return { n, ranged, lo: n.min ?? n.value, hi: n.max ?? n.value, hash: ranged ? hashKey(key) : 0 };
}

function drawCompiled(c: CompiledNum, seed: number): number {
  if (!c.ranged) return c.n.value;
  return triangular(uniform(seed, c.hash, 0), c.lo, c.n.value, c.hi);
}

/** Pre-hashes stream keys and caches per-scenario constants once before running a 500-run ensemble. */
export function compileWorld(scn: Scenario, content: Content, worldIndex: number): CompiledWorld {
  const w = scn.options[worldIndex];
  const L = content.locale;
  const emp = w.employment;
  const emos: CompiledEmo[] = w.emotions.map((e) => {
    const h = Math.max(0.01, e.halfLifeMonths);
    return {
      id: e.id, name: e.name, tag: e.tag, score: cNum(e.score, `param:emo.${e.id}`),
      rho: e.residual, h, decay: Math.pow(0.5, 1 / h), from: e.start, to: e.end ?? BIG, activeWhile: e.activeWhile,
    };
  });
  if (emp) {
    const u = L.unemployedEmotion;
    const h = Math.max(0.01, u.halfLifeMonths);
    emos.push({
      id: 'state:unemployed', name: 'Unemployed', tag: 'unemployment',
      score: { n: { value: u.score, source: 'research_default' }, ranged: false, lo: u.score, hi: u.score, hash: 0 },
      rho: u.residual, h, decay: Math.pow(0.5, 1 / h), from: 0, to: BIG, activeWhile: 'unemployed',
    });
  }
  const risks: CompiledRisk[] = w.risks.map((r) => {
    const p = cNum(r.probPerYear, `param:risk.${r.id}.p`);
    const len = r.windowMonths ? Math.max(1, r.windowMonths[1] - r.windowMonths[0] + 1) : 12;
    const fixedPm = p.ranged ? 0 : monthlyHazard(r.probPerYear.value, len);
    const fixedP12 = p.ranged ? 0 : 1 - Math.pow(1 - fixedPm, 12);
    const hasSeverity = ((r.severity.lossMonthsOfTakeHome ?? 0) > 0) || ((r.severity.lossCash ?? 0) > 0);
    return {
      def: r, p, len, fixedPm, fixedP12,
      stream: hashKey(`roll:${r.catalogId}`),
      amountStream: r.amount ? hashKey(`amount:${r.catalogId}`) : 0,
      hasSeverity,
    };
  });
  const influenceable = new Set<string>();
  for (const r of w.risks) if (r.influenceable) { influenceable.add(r.id); influenceable.add(r.catalogId); }
  const kmDefs = w.keyMoments.map((id) => {
    const d = content.keyMoments[id];
    if (!d) throw new Error(`Unknown key moment ${id}`);
    return d;
  });
  const plannedForWorld = scn.plannedEvents.filter((pe) => pe.worlds === 'all' || pe.worlds.includes(w.id));
  return {
    S: wealthScale(scn),
    dM: Math.pow(1 + scn.baseline.debtRate, 1 / 12) - 1,
    hfM: Math.pow(1 + L.housingFundYield, 1 / 12) - 1,
    shockDecay: Math.pow(0.5, 1 / Math.max(0.01, L.shockHalfLife)),
    age0: startAge(scn.profile.ageBand),
    savings: cNum(scn.baseline.savings, 'param:baseline.savings'),
    cashYield: cNum(scn.baseline.cashYield, 'param:baseline.cashYield'),
    emp: emp
      ? {
          gross: cNum(emp.grossMonthly, 'param:emp.gross'),
          mpy: cNum(emp.monthsPerYear, 'param:emp.mpy'),
          raise: cNum(emp.raisePctPerYear, 'param:emp.raise'),
          work: cNum(emp.workHoursPerWeek, 'param:emp.work'),
          commute: cNum(emp.commuteMinutesOneWay, 'param:emp.commute'),
          commuteCost: cNum(emp.commuteCostMonthly, 'param:emp.commuteCost'),
        }
      : undefined,
    salaryRefs: Object.entries(w.salaryRefs ?? {}).map(([k, v]) => [k, cNum(v, `param:ref.${k}`)]),
    expenses: w.expenses.map((e) => ({
      def: e, amt: cNum(e.amount, `param:exp.${e.id}`),
      g: e.growthPctPerYear ? cNum(e.growthPctPerYear, `param:exp.${e.id}.g`) : undefined,
    })),
    incomes: w.incomes.map((e) => ({
      def: e, amt: cNum(e.amount, `param:inc.${e.id}`),
      g: e.growthPctPerYear ? cNum(e.growthPctPerYear, `param:inc.${e.id}.g`) : undefined,
    })),
    timeItems: w.timeItems.map((ti) => ({ def: ti, h: cNum(ti.hoursPerWeek, `param:time.${ti.id}`) })),
    emos,
    risks,
    kmDefs,
    influenceable,
    hasPlannedEvents: plannedForWorld.length > 0,
    plannedForWorld,
  };
}

// ---------- Internal state ----------

interface Mod {
  kind: 'salaryMult' | 'expense' | 'income' | 'hours' | 'riskScale' | 'flag';
  from: number; to: number;
  value: number; key?: string; timeKind?: TimeKind; category?: LedgerCategory; id: string;
}
interface EmoRt {
  id: string; name: string; tag: EmotionTag; s: number; rho: number; h: number; decay: number;
  t0: number; from: number; to: number; activeWhile?: 'employed' | 'unemployed';
  wasActive: boolean; lastAge: number; curDecay: number;
}
interface Shock { v: number; t: number; cur: number; lastT: number; id: string }
interface RiskRt {
  def: Risk; pm: number; p12: number; p12Scaled: number; stream: number; amountStream: number;
  hasSeverity: boolean; occ: number; activeUntil: number; cooldownUntil: number; scale: number;
}
interface ScheduledChain { due: number; rule: ChainRule; streamKey: string; eventAmount: number }
interface KmTrigger { km: KeyMomentDef; eventAmount: number; srcRisk?: string; forced?: boolean; roll?: ExamRoll; src?: string }
interface EventCtx { srcKey: string; occ: number; eventAmount: number }

const BIG = 1e9;
const EMPTY_F64 = new Float64Array(0);

export function baselineOutflow(scn: Scenario): number {
  let total = 0;
  for (const w of scn.options) {
    let s = 0;
    for (const e of w.expenses) if (e.frequency === 'monthly' && e.start <= 1 && (e.end ?? BIG) >= 1) s += meanNum(e.amount);
    if (w.employment) s += meanNum(w.employment.commuteCostMonthly);
    total += s;
  }
  return Math.max(1, total / Math.max(1, scn.options.length));
}

/**
 * Scale for the Wealth stat (changed from v1.0 6.10, which used 12 × monthly outflow and saturated
 * for anyone who saves). Gaining one year of gross pay per year of horizon ≈ tanh(1) → Wealth 88.
 * The same scale is used for every world of a scenario, so worlds stay comparable.
 */
export function wealthScale(scn: Scenario): number {
  let gross = 0, k = 0;
  for (const w of scn.options) if (w.employment) { gross += meanNum(w.employment.grossMonthly); k++; }
  const ref = Math.max(k ? gross / k : 0, baselineOutflow(scn));
  return Math.max(1, Math.max(1, scn.horizonMonths) * ref);
}

export function startAge(band: Scenario['profile']['ageBand']): number {
  const [a, b] = band.split('-').map(Number);
  return (a + b) / 2;
}

const decisionKey = (kmId: string, occ: number) => `${kmId}#${occ}`;

export function simulateWorld(scn: Scenario, content: Content, worldIndex: number, opts: SimOptions): RunResult {
  const w: World = scn.options[worldIndex];
  const L = content.locale;
  const H = Math.max(1, Math.round(scn.horizonMonths));
  const seed = runSeed(scn.masterSeed, opts.run);
  const isPath = opts.mode === 'path';
  const rec = !!opts.record;
  const needAllSeries = rec || isPath;
  const session: Session = opts.session ?? scn.session;
  const ensembleStyle: Style = opts.style ?? scn.style;
  const cw = opts.compiled ?? compileWorld(scn, content, worldIndex);

  let decisions: Map<string, Decision> | undefined;
  if (isPath && opts.decisions?.length) {
    decisions = new Map<string, Decision>();
    for (const d of opts.decisions) if (d.worldId === w.id) decisions.set(decisionKey(d.keyMomentId, d.occurrence), d);
  }

  const P = (n: Num, key: string) =>
    n.min === undefined && n.max === undefined ? n.value : triangular(uniformKey(seed, `param:${key}`, 0), n.min ?? n.value, n.value, n.max ?? n.value);
  const S = opts.wealthScaleOverride ?? cw.S;

  // ----- per-run parameters -----
  const emp = w.employment;
  const empRt = emp && cw.emp
    ? {
        salary: drawCompiled(cw.emp.gross, seed),
        startSalary: 0,
        mpy: drawCompiled(cw.emp.mpy, seed),
        raise: drawCompiled(cw.emp.raise, seed),
        workH: drawCompiled(cw.emp.work, seed),
        commuteMin: drawCompiled(cw.emp.commute, seed),
        commuteCost: drawCompiled(cw.emp.commuteCost, seed),
        jobStart: 1 - emp.tenureMonths,
        probationEnd: emp.probationMonths,
        status: (emp.startsOut ? 'out' : 'employed') as 'employed' | 'unemployed' | 'out',
        preLossSalary: 0,
        startCard: '',
        nextProbation: 2,
        nextWorkH: -1,
        jobKind: emp.jobKind ?? '',
        hadJob: !emp.startsOut,
        searchStart: -1,
        searchEnd: -1,
        searchHours: L.defaultSearchHours,
        searchMult: 1,
        lastTakeHome: 0,
      }
    : null;
  if (empRt) { empRt.startSalary = empRt.salary; empRt.preLossSalary = empRt.salary; }
  const salaryRefs: Record<string, number> = {};
  for (let i = 0; i < cw.salaryRefs.length; i++) {
    const [k, cn] = cw.salaryRefs[i];
    salaryRefs[k] = drawCompiled(cn, seed);
  }
  const traits = new Set(w.traits);

  const expenses = cw.expenses.map((e) => {
    const amt = drawCompiled(e.amt, seed);
    const g = e.g ? drawCompiled(e.g, seed) : 0;
    return { def: e.def, amt, g, curAmt: amt, lastYr: 0 };
  });
  const incomes = cw.incomes.map((e) => {
    const amt = drawCompiled(e.amt, seed);
    const g = e.g ? drawCompiled(e.g, seed) : 0;
    return { def: e.def, amt, g, curAmt: amt, lastYr: 0 };
  });
  const timeItems = cw.timeItems.map((ti) => ({ def: ti.def, h: drawCompiled(ti.h, seed) }));
  const emos: EmoRt[] = cw.emos.map((e) => ({
    id: e.id, name: e.name, tag: e.tag, s: drawCompiled(e.score, seed),
    rho: e.rho, h: e.h, decay: e.decay, t0: e.from, from: e.from, to: e.to,
    activeWhile: e.activeWhile, wasActive: false, lastAge: -1, curDecay: 1,
  }));

  const risks: RiskRt[] = cw.risks.map((cr) => {
    let pm = cr.fixedPm;
    let p12 = cr.fixedP12;
    if (cr.p.ranged) {
      pm = monthlyHazard(drawCompiled(cr.p, seed), cr.len);
      p12 = 1 - Math.pow(1 - pm, 12);
    }
    return {
      def: cr.def, pm, p12, p12Scaled: p12, stream: cr.stream, amountStream: cr.amountStream,
      hasSeverity: cr.hasSeverity, occ: 0, activeUntil: 0, cooldownUntil: 0, scale: 1,
    };
  });

  const mods: Mod[] = [];
  let riskScaleModCount = 0;
  let riskScaleDirty = false;
  const shocks: Shock[] = [];
  const chains: ScheduledChain[] = [];
  let pendingConditions: Map<number, KmTrigger[]> | undefined;
  // Bad-luck overlay: setbacks by month and catalogId; a forced job loss fixes the re-employment month.
  const bad = opts.badLuck ? new Map(opts.badLuck.setbacks.map((sb) => [`${sb.t}:${sb.catalogId}`, sb])) : undefined;
  let badJob: { t: number; end: number; mult: number } | undefined;
  const kmOcc = new Map<string, number>();
  const applied: AppliedDecision[] = [];
  const months: MonthRecord[] = [];
  const series: RunSeries = {
    lnw: new Float64Array(H + 1),
    cash: new Float64Array(H + 1),
    free: new Float64Array(H + 1),
    mood: new Float64Array(H + 1),
    wealth: needAllSeries ? new Float64Array(H + 1) : EMPTY_F64,
    time: needAllSeries ? new Float64Array(H + 1) : EMPTY_F64,
    moodStat: needAllSeries ? new Float64Array(H + 1) : EMPTY_F64,
    security: needAllSeries ? new Float64Array(H + 1) : EMPTY_F64,
  };

  // ----- running state -----
  let cash = drawCompiled(cw.savings, seed);
  let hf = 0;
  const cashYield = drawCompiled(cw.cashYield, seed);
  const yM = Math.pow(1 + cashYield, 1 / 12) - 1;
  const dM = cw.dM;
  const hfM = cw.hfM;
  const shockDecay = cw.shockDecay;
  let cumTaxable = 0;
  let cumTax = 0;
  let runway = 12;
  let freeHours = 40;
  let moodStat = 50;
  let lastWorkCommute = 0;
  // 3-slot circular window for trailing average outflow (zero array allocation / shift)
  let o0 = 0, o1 = 0, o2 = 0, oCount = 0, oPos = 0;
  let burnout = false;
  let lowMoodRun = 0;
  let okMoodRun = 0;
  let pauses = 0;
  let lastPause = -BIG;
  let nextMilestone = 100000;
  let tightening = false;

  // scalar accumulators for summary (saves allocating 4 series arrays + 2 extra passes in ensemble mode)
  const half = Math.floor(H / 2);
  let sumT = 0, sumM = 0, sumS = 0;
  let minSecurity = BIG, minMoodStat = BIG;
  let firstHalfL = 0, lastYearL = 0;
  let endWealth = 50, endMoodStat = 50, endSecurity = 50;

  // ending trackers
  const tr = {
    majorSetbacks: 0, runwayLt1Months: 0, work55Months: 0, employedMonths: 0, workHoursSum: 0,
    tags: new Map<string, number>(), customCount: 0, playerDecisions: 0, autoDecisions: 0,
    burnoutMonths: 0, crisis: false, minRunway: BIG, anyRunwayLt3: false, anyDebt: false, eventCount: 0,
    riskCounts: {} as Record<string, number>,
  };
  const addTag = (tag: string) => tr.tags.set(tag, (tr.tags.get(tag) ?? 0) + 1);

  // per-month scratch (reset each month)
  let ledger: LedgerLine[] = [];
  let events: EventCard[] = [];
  let oneOffCash = 0;
  let t = 0;
  let monthKm: MonthRecord['keyMoment'];

  const employed = () => !!empRt && empRt.status === 'employed';
  const flagOn = (f: StateFlag) => {
    if (f === 'burnout') return burnout;
    // Latest active flag modifier wins so on: false genuinely turns a flag off.
    for (let i = mods.length - 1; i >= 0; i--) {
      const m = mods[i];
      if (m.kind === 'flag' && m.key === f && m.from <= t && t <= m.to) return m.value > 0;
    }
    return false;
  };
  const recomputeRiskScales = () => {
    for (let i = 0; i < risks.length; i++) {
      const rr = risks[i];
      let f = 1;
      if (riskScaleModCount > 0) {
        const r = rr.def;
        for (let j = 0; j < mods.length; j++) {
          const m = mods[j];
          if (m.kind === 'riskScale' && m.from <= t && t <= m.to && (m.key === r.id || m.key === r.catalogId)) f *= m.value;
        }
      }
      if (burnout) {
        if (rr.def.catalogId === 'health') f *= 1.5;
        if (rr.def.catalogId === 'promotion') f *= 0.5;
      }
      if (f !== rr.scale) {
        rr.scale = f;
        rr.p12Scaled = f === 1 ? rr.p12 : 1 - Math.pow(1 - Math.min(1, rr.pm * f), 12);
      }
    }
    riskScaleDirty = false;
  };
  /** Working on one's own thing before it pays (outKind 'build', e.g. a start-up phase): hours and commute count, no salary. */
  const building = () => !!empRt && empRt.status === 'out' && emp?.outKind === 'build' && !empRt.hadJob;
  const atWork = () => employed() || building();
  const commuteHours = () => (empRt && atWork() ? (2 * empRt.commuteMin * (emp?.workDaysPerWeek ?? 5)) / 60 : 0);
  /** Share of the year-end bonus: months in this job during the year the bonus is for (the last calendar year when it is
   * paid in the first half of the year, else the current one). A new hire gets nothing for a year they were not there. */
  const bonusShare = (calMonth: number) => {
    if (!empRt) return 0;
    const yearEnd = emp!.bonusMonth <= 6 ? t - calMonth : t + (12 - calMonth);
    const ms = Math.min(yearEnd, t) - Math.max(empRt.jobStart, yearEnd - 11) + 1;
    return clamp(ms / 12, 0, 1);
  };
  const avgOutflow = () => (oCount === 0 ? 0 : (o0 + o1 + o2) / oCount);
  const view = (): StateView => {
    const liveCash = cash + oneOffCash;
    const liveRunway = oCount === 0
      ? (liveCash > 0 ? liveCash / baselineOutflow(scn) : 0)
      : (oneOffCash !== 0 ? Math.max(0, liveCash) / Math.max(avgOutflow(), 1) : runway);
    return {
      runway: liveRunway, freeHours, moodStat, cash: liveCash,
      takeHome: empRt ? empRt.lastTakeHome : 0,
      workAndCommuteHours: lastWorkCommute,
      employed: employed(),
      jobKind: employed() ? empRt?.jobKind ?? '' : '',
      ...(housing ? housing.view() : {}),
    };
  };
  const pushLedger = (cat: LedgerCategory, id: string, amount: number) => { if (rec && amount !== 0) ledger.push({ cat, id, amount }); };
  const countCard = (id: string, title: string, kind: EventCard['kind'], amount?: number, prob?: number) => {
    tr.eventCount++;
    if (rec) events.push({ id, title, kind, amount, prob });
  };
  const draw = (key: string, idx: number) => uniformKey(seed, key, idx);
  const sampleAt = (n: Num, key: string, idx: number) =>
    n.min === undefined && n.max === undefined ? n.value : triangular(draw(key, idx), n.min ?? n.value, n.value, n.max ?? n.value);

  /** Takes up the job prepared by a search or a 'start' block (step 2, or at once for a start without delay). */
  function startJob() {
    if (!empRt) return;
    empRt.status = 'employed';
    empRt.hadJob = true;
    empRt.salary = empRt.preLossSalary * empRt.searchMult;
    empRt.jobStart = t;
    empRt.probationEnd = empRt.nextProbation > 0 ? t + empRt.nextProbation - 1 : t - 1;
    if (empRt.nextWorkH >= 0) empRt.workH = empRt.nextWorkH;
    empRt.searchStart = -1; empRt.searchEnd = -1;
    countCard(empRt.startCard ? 'job_start' : 'reemployed', empRt.startCard || '找到新工作', 'boost');
    empRt.startCard = ''; empRt.nextProbation = 2; empRt.nextWorkH = -1;
  }

  // ----- effect blocks -----
  function applyBlocks(blocks: EffectBlock[], ctx: EventCtx, path = 'b') {
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const k = `${ctx.srcKey}:${path}${i}`;
      const until = (m?: number) => (m === undefined ? BIG : t + Math.max(1, Math.round(m)) - 1);
      switch (b.kind) {
        case 'salary': {
          const m = sampleAt(b.multiplier, k, ctx.occ);
          if (b.months === undefined) { if (empRt) empRt.salary *= m; }
          else mods.push({ kind: 'salaryMult', from: t, to: until(b.months), value: m, id: k });
          break;
        }
        case 'cash': {
          const amt = (b.amount ? sampleAt(b.amount, k, ctx.occ) : 0) + (b.eventFactor ?? 0) * ctx.eventAmount;
          oneOffCash += amt;
          pushLedger(b.category ?? 'event', ctx.srcKey, amt);
          break;
        }
        case 'expense': {
          const from = t + (b.startDelay ?? 0);
          let scale = 1;
          if (b.ofItem) {
            const item = expenses.find((e) => e.def.id === b.ofItem);
            scale = item ? item.amt : 0;
          }
          mods.push({
            kind: 'expense', from, to: b.months === undefined ? BIG : from + Math.max(1, Math.round(b.months)) - 1,
            value: sampleAt(b.monthlyDelta, k, ctx.occ) * scale, category: b.category, id: k,
          });
          break;
        }
        case 'income': {
          const ok = b.successProb === undefined || draw(`${k}:success`, ctx.occ) < b.successProb;
          if (ok) {
            const from = t + (b.startDelay ?? 0);
            mods.push({
              kind: 'income', from, to: b.months === undefined ? BIG : from + Math.max(1, Math.round(b.months)) - 1,
              value: sampleAt(b.monthlyAmount, k, ctx.occ), id: k,
            });
          }
          break;
        }
        case 'hours': {
          const from = t + (b.startDelay ?? 0);
          mods.push({
            kind: 'hours', from, to: b.months === undefined ? BIG : from + Math.max(1, Math.round(b.months)) - 1,
            value: sampleAt(b.deltaPerWeek, k, ctx.occ), timeKind: b.timeKind, id: k,
          });
          break;
        }
        case 'moodShock':
          shocks.push({ v: b.value, t, cur: b.value, lastT: t, id: k });
          break;
        case 'emotionItem': {
          const d = TAG_DEFAULTS[b.tag];
          const h = Math.max(0.01, b.halfLifeMonths ?? d.halfLifeMonths);
          emos.push({
            id: k, name: b.name, tag: b.tag, s: sampleAt(b.score, k, ctx.occ),
            rho: b.residual ?? d.residual, h, decay: Math.pow(0.5, 1 / h),
            t0: t, from: t, to: until(b.months), wasActive: false, lastAge: -1, curDecay: 1,
          });
          break;
        }
        case 'riskScale':
          mods.push({ kind: 'riskScale', from: t, to: until(b.months), value: b.factor, key: b.riskId, id: k });
          riskScaleModCount++;
          riskScaleDirty = true;
          break;
        case 'flag': {
          const from = t + (b.startDelay ?? 0);
          if (b.flag === 'burnout' && !b.on && from <= t) {
            if (burnout) { burnout = false; riskScaleDirty = true; }
            lowMoodRun = 0;
          }
          mods.push({
            kind: 'flag', from, to: b.months === undefined ? BIG : from + Math.max(1, Math.round(b.months)) - 1,
            value: b.on ? 1 : 0, key: b.flag, id: k,
          });
          break;
        }
        case 'exam':
          examAction(exams, b, t, examHost);
          break;
        case 'keyMoment': {
          const km = content.keyMoments[b.id];
          if (!km) throw new Error(`Unknown key moment ${b.id}`);
          const due = t + Math.max(1, Math.round(b.delay));
          if (!pendingConditions) pendingConditions = new Map();
          const list = pendingConditions.get(due) ?? [];
          // Player-scheduled follow-ups (e.g. C3/C4 "再等 3 个月", S9 graduation) bypass pauseSpacing so they aren't silently dropped.
          list.push({ km, eventAmount: 0, src: ctx.srcKey, forced: true });
          pendingConditions.set(due, list);
          break;
        }
        case 'salaryRef':
          if (b.ref in salaryRefs) salaryRefs[b.ref] *= b.multiplier;
          break;
        case 'tag':
          addTag(b.tag);
          break;
        case 'severance': {
          if (!empRt || !employed()) break;
          if (t <= empRt.probationEnd) break; // none within probation
          const tenure = t - empRt.jobStart;
          const years = Math.floor(tenure / 12);
          const rem = tenure % 12;
          const n = years + (rem >= 6 ? 1 : rem > 0 ? 0.5 : 0);
          const amt = (n + 1) * empRt.salary; // N+1; legal cap not modelled (to verify)
          oneOffCash += amt;
          pushLedger('severance', ctx.srcKey, amt);
          break;
        }
        case 'job': {
          if (!empRt) break;
          const clearCivilShield = () => {
            for (const m of mods) {
              if (m.kind === 'riskScale' && m.key === 'layoff' && m.value < 1 && m.to >= t) {
                m.to = t - 1;
                riskScaleDirty = true;
              }
            }
          };
          if (b.clearRiskScale?.length) {
            for (const m of mods) {
              if (m.kind === 'riskScale' && m.key && b.clearRiskScale.includes(m.key) && m.to >= t) {
                m.to = t - 1;
                riskScaleDirty = true;
              }
            }
          }
          if (b.action === 'unemployed') {
            if (employed()) {
              empRt.preLossSalary = empRt.salary;
              empRt.status = 'unemployed';
              empRt.searchStart = -1;
              empRt.searchEnd = -1;
              if (empRt.jobKind === 'civil' || empRt.jobKind === 'contract') {
                empRt.jobKind = '';
                clearCivilShield();
              }
            }
          } else if (b.action === 'search') {
            const wasOut = empRt.status === 'out';
            if (employed() || wasOut) empRt.preLossSalary = empRt.salary;
            if (employed() && (empRt.jobKind === 'civil' || empRt.jobKind === 'contract') && b.jobKind !== 'civil' && b.jobKind !== 'contract') {
              empRt.jobKind = '';
              clearCivilShield();
            }
            // Not available for work before availableFrom (e.g. still in school): the search waits, still 'out'.
            const searchFrom = Math.max(t + (b.startDelay ?? 0), w.availableFrom ?? 0);
            if (employed() || (wasOut && searchFrom <= t)) empRt.status = 'unemployed';
            if (b.salaryRef && b.salaryRef in salaryRefs) empRt.preLossSalary = salaryRefs[b.salaryRef];
            empRt.startCard = b.startCard ?? ''; empRt.nextProbation = b.probationMonths ?? 2;
            empRt.nextWorkH = b.workHoursPerWeek ? sampleAt(b.workHoursPerWeek, `${k}:hours`, ctx.occ) : -1;
            if (b.jobKind !== undefined) empRt.jobKind = b.jobKind;
            const len = b.months ? Math.max(1, Math.round(sampleAt(b.months, k, ctx.occ))) : 4;
            empRt.searchStart = searchFrom;
            empRt.searchEnd = empRt.searchStart + len;
            empRt.searchHours = b.searchHoursPerWeek ?? L.defaultSearchHours;
            empRt.searchMult = b.salaryMultiplier ? sampleAt(b.salaryMultiplier, `${k}:mult`, ctx.occ) : 1;
          } else if (b.action === 'start') {
            const base = b.salaryRef && b.salaryRef in salaryRefs ? salaryRefs[b.salaryRef] : empRt.salary;
            empRt.preLossSalary = base;
            empRt.searchMult = b.salaryMultiplier ? sampleAt(b.salaryMultiplier, k, ctx.occ) : 1;
            empRt.nextProbation = b.probationMonths ?? 0;
            empRt.nextWorkH = b.workHoursPerWeek ? sampleAt(b.workHoursPerWeek, `${k}:hours`, ctx.occ) : -1;
            empRt.startCard = b.startCard ?? '入职';
            if (b.jobKind !== undefined) empRt.jobKind = b.jobKind;
            if (employed()) {
              if ((empRt.jobKind === 'civil' || empRt.jobKind === 'contract') && b.jobKind !== 'civil' && b.jobKind !== 'contract') {
                empRt.jobKind = '';
                clearCivilShield();
              }
              empRt.status = 'out'; // leaving the current job for this one
            }
            empRt.searchStart = -1;
            empRt.searchEnd = Math.max(t + Math.max(0, b.startDelay ?? 0), w.availableFrom ?? 0);
            if (empRt.searchEnd <= t) startJob();
          } else if (b.action === 'leave') {
            if (employed()) {
              empRt.preLossSalary = empRt.salary;
              if (empRt.jobKind === 'civil' || empRt.jobKind === 'contract') {
                empRt.jobKind = '';
                clearCivilShield();
              }
            }
            empRt.status = 'out'; empRt.searchStart = -1; empRt.searchEnd = -1;
          } else if (b.action === 'new_job') {
            const base = b.salaryRef && b.salaryRef in salaryRefs ? salaryRefs[b.salaryRef] : empRt.salary;
            empRt.status = 'employed';
            empRt.hadJob = true;
            empRt.searchStart = -1;
            empRt.searchEnd = -1;
            empRt.salary = base * (b.salaryMultiplier ? sampleAt(b.salaryMultiplier, k, ctx.occ) : 1);
            empRt.jobStart = t;
            const probM = b.probationMonths ?? 0;
            empRt.probationEnd = probM > 0 ? t + probM - 1 : t - 1;
            if (b.workHoursPerWeek) empRt.workH = sampleAt(b.workHoursPerWeek, `${k}:hours`, ctx.occ);
            if (b.commuteMinutesOneWay) empRt.commuteMin = sampleAt(b.commuteMinutesOneWay, `${k}:commute`, ctx.occ);
            if (b.jobKind !== undefined) empRt.jobKind = b.jobKind;
            for (const nt of b.newTraits ?? []) traits.add(nt);
          }
          break;
        }
        case 'commute':
          if (empRt) {
            const d = b.deltaMinutesOneWay ? sampleAt(b.deltaMinutesOneWay, k, ctx.occ) : 0;
            empRt.commuteMin = Math.max(0, empRt.commuteMin * (b.multiplier ?? 1) + d);
          }
          break;
        case 'chance': {
          const hit = draw(`${k}:chance`, ctx.occ) < b.prob;
          if (hit) applyBlocks(b.then, ctx, `${path}${i}t`);
          else if (b.else) applyBlocks(b.else, ctx, `${path}${i}e`);
          break;
        }
        default:
          housing?.applyBlock(b, t, k, ctx.occ, ctx.eventAmount); // housing blocks (engine/housing.ts)
      }
    }
  }

  // ----- key moments -----
  /** Options that only make sense in work, out of work, or for a specific exam stage (D58). */
  const optionShown = (o: ChoiceOption, stageId?: string) =>
    (!o.onlyIf || (o.onlyIf === 'employed') === employed()) && (!o.onlyStage || !stageId || o.onlyStage === stageId);
  function requirementsMet(km: KeyMomentDef): boolean {
    const reqs = km.requires;
    if (!reqs) return true;
    for (let i = 0; i < reqs.length; i++) {
      const r = reqs[i];
      if (r === 'has_partner' && !scn.profile.hasPartner) return false;
      if (r === 'employed' && !employed()) return false;
      if (r === 'owns_home' && !housing?.owns) return false;
      if (r === 'renting' && (!housing || housing.owns)) return false;
      if (r === 'has_loan' && !housing?.hasLoan()) return false;
    }
    return true;
  }

  /** Returns a pending key moment to stop at, or undefined to continue. */
  function resolveKeyMoments(list: KmTrigger[]): PendingKeyMoment | undefined {
    if (list.length > 1) list.sort((a, b) => b.km.priority - a.km.priority);
    for (let ti = 0; ti < list.length; ti++) {
      const trg = list[ti];
      const km = trg.km;
      if (!requirementsMet(km)) continue;
      const stageId = trg.roll?.stageId;
      const occ = (kmOcc.get(km.id) ?? 0) + 1;
      kmOcc.set(km.id, occ);
      const v = view();

      // Fast path for ensemble runs: pick once for ensembleStyle, skip 3-style breakdown and AppliedDecision allocation.
      if (!isPath && !opts.forceAuto) {
        const optionId = autoPick(km, ensembleStyle, v, stageId);
        const opt = km.options.find((o) => o.id === optionId);
        if (!opt) throw new Error(`Key moment ${km.id}: unknown option ${optionId}`);
        applyBlocks(opt.effects, { srcKey: `km:${km.id}:${optionId}`, occ, eventAmount: trg.eventAmount });
        for (const tag of opt.tags ?? []) addTag(tag);
        continue;
      }

      const picks = {} as Record<Style, string>;
      for (const s of STYLES) picks[s] = autoPick(km, s, v, stageId);
      const dk = decisionKey(km.id, occ);
      let optionId: string;
      let kind: Decision['pick']['kind'] = 'auto';
      let fromPlayer = false;
      let capped = false;
      let custom: EffectBlock[] | undefined;
      let note: string | undefined;

      if (!isPath || opts.forceAuto?.has(dk)) {
        optionId = picks[ensembleStyle];
      } else {
        const d = decisions?.get(dk);
        if (d) {
          pauses++; lastPause = t; fromPlayer = true; kind = d.pick.kind; note = d.note;
          if (d.pick.kind === 'custom') { optionId = 'custom'; custom = d.pick.effects; }
          else {
            const pickId = d.pick.optionId;
            const savedOpt = km.options.find((o) => o.id === pickId);
            optionId = savedOpt && optionShown(savedOpt, stageId) ? pickId : picks[scn.style];
          }
        } else {
          const cap = L.pauseCap[session];
          const spaced = trg.forced || t - lastPause >= L.pauseSpacing; // overlay setbacks & scheduled waits always get their pause
          const reserveForImportant = cap - pauses === 1 && km.priority < 7;
          if (!opts.autoMissing && pauses < cap && spaced && !reserveForImportant) {
            return {
              worldId: w.id, keyMomentId: km.id, occurrence: occ, t, eventAmount: trg.eventAmount,
              options: km.options.filter((o) => optionShown(o, stageId)).map((o) => ({ id: o.id, label: o.label, hint: o.hint, riskLevel: o.riskLevel, tags: previewTags(o.effects, v, trg.eventAmount) })),
              autoPicks: picks, view: v, roll: trg.roll, cause: trg.srcRisk,
            };
          }
          optionId = picks[scn.style];
          capped = !opts.autoMissing;
        }
      }

      const ctxKey = `km:${km.id}:${optionId}`;
      if (custom) {
        // Re-enforce §6.18 limits at execution time so tampered/imported saves cannot bypass custom caps.
        const safeBlocks = clampCustom(custom, v, cw.influenceable).blocks;
        applyBlocks(safeBlocks, { srcKey: `custom:${km.id}`, occ, eventAmount: trg.eventAmount });
        tr.customCount++;
      } else {
        const opt = km.options.find((o) => o.id === optionId);
        if (!opt) throw new Error(`Key moment ${km.id}: unknown option ${optionId}`);
        applyBlocks(opt.effects, { srcKey: ctxKey, occ, eventAmount: trg.eventAmount });
        for (const tag of opt.tags ?? []) addTag(tag);
      }
      if (fromPlayer) { tr.playerDecisions++; if (kind === 'auto') tr.autoDecisions++; }
      const styleMatches = custom ? [] : STYLES.filter((s) => picks[s] === optionId);
      applied.push({ keyMomentId: km.id, occurrence: occ, t, kind, optionId, capped, fromPlayer, styleMatches, note });
      if (rec && (!monthKm || (!capped && monthKm.capped))) {
        monthKm = { id: km.id, occurrence: occ, optionId, kind, capped };
      }
    }
    return undefined;
  }

  // ----- housing (pack 3): all state in engine/housing.ts; hooks marked "housing" below -----
  const housing = w.housing ? new HousingRt(w.housing, {
    param: P,
    draw,
    sampleAt,
    cash: () => cash + oneOffCash,
    oneOff: (cat, id, amount) => { oneOffCash += amount; pushLedger(cat, id, amount); },
    ledger: pushLedger,
    card: (id, title, kind, amount) => countCard(id, title, kind, amount),
    addIncome: (id, from, to, value) => { mods.push({ kind: 'income', from, to, value, id }); },
    cancelIncome: (prefix) => {
      for (const m of mods) if (m.kind === 'income' && m.id.startsWith(prefix) && m.to >= t) m.to = t - 1;
    },
    cancelEmotion: (prefix) => {
      for (const e of emos) if (e.id.startsWith(prefix) && e.to >= t) e.to = t - 1;
    },
    addTag,
    applyBlocks: (blocks, srcKey, occ) => applyBlocks(blocks, { srcKey, occ, eventAmount: 0 }),
    avgOutflow,
  }) : null;

  // ----- t = 0 -----
  for (const e of expenses) if (e.def.frequency === 'once' && e.def.start === 0) { cash -= e.amt; }
  for (const e of incomes) if (e.def.frequency === 'once' && e.def.start === 0) { cash += e.amt; }
  if (cw.hasPlannedEvents) {
    for (const pe of cw.plannedForWorld) {
      if (pe.month === 0) { applyBlocks(pe.effects, { srcKey: `plan:${pe.id}`, occ: 1, eventAmount: 0 }); cash += oneOffCash; oneOffCash = 0; }
    }
  }
  const lnw0 = cash + hf + (housing ? housing.liquidationValue() - housing.loanBalance() : 0);
  series.lnw[0] = lnw0; series.cash[0] = cash;
  if (needAllSeries) series.wealth[0] = 50;
  const age0 = cw.age0;
  const kmDefs = cw.kmDefs;

  // ----- exam tracks (study pack, engine/exams.ts) -----
  const examTriggers: KmTrigger[] = [];
  const examHost: ExamHost = {
    seed, horizon: H, rec,
    applyBlocks: (blocks, srcKey, occ) => applyBlocks(blocks, { srcKey, occ, eventAmount: 0 }),
    card: (title, kind, prob) => countCard(rec ? `exam:${title}` : 'exam', title, kind, undefined, prob),
    addTag,
    openKeyMoment: (kmId, roll) => {
      const km = content.keyMoments[kmId];
      if (!km) throw new Error(`Unknown key moment ${kmId}`);
      examTriggers.push({ km, eventAmount: 0, roll });
    },
    cancelSource: (prefix) => {
      for (const m of mods) {
        if (m.id.startsWith(prefix) && m.to >= t) {
          m.to = t - 1;
          if (m.kind === 'riskScale') riskScaleDirty = true;
        }
      }
      for (const e of emos) if (e.id.startsWith(prefix) && e.to >= t) e.to = t - 1;
      if (pendingConditions) {
        for (const [due, list] of pendingConditions) {
          if (due > t) pendingConditions.set(due, list.filter((x) => !x.src?.startsWith(prefix)));
        }
      }
    },
    extendSource: (prefix, extra) => {
      for (const m of mods) if (m.id.startsWith(prefix) && m.to >= t && m.to < BIG) m.to += extra;
      for (const e of emos) if (e.id.startsWith(prefix) && e.to >= t && e.to < BIG) e.to += extra;
      if (pendingConditions) {
        const moved: Array<[number, KmTrigger]> = [];
        for (const [due, list] of pendingConditions) {
          if (due <= t) continue;
          pendingConditions.set(due, list.filter((x) => { if (x.src?.startsWith(prefix)) { moved.push([due + extra, x]); return false; } return true; }));
        }
        for (const [due, x] of moved) { const l = pendingConditions.get(due) ?? []; l.push(x); pendingConditions.set(due, l); }
      }
    },
  };
  const exams = w.exams?.length ? initExams(w.exams, P) : [];

  // ----- monthly loop -----
  let kmTriggers: KmTrigger[] = [];
  for (t = 1; t <= H; t++) {
    if (rec) { ledger = []; events = []; }
    oneOffCash = 0; monthKm = undefined;
    // drop expired modifiers so later months don't re-scan them
    if (mods.length) {
      let keep = 0;
      for (let i = 0; i < mods.length; i++) {
        const m = mods[i];
        if (m.to >= t) mods[keep++] = m;
        else if (m.kind === 'riskScale') { riskScaleModCount--; riskScaleDirty = true; }
      }
      mods.length = keep;
    }
    if (riskScaleDirty) recomputeRiskScales();

    // 1 calendar
    const calMonth = ((scn.startCalendarMonth - 1 + t - 1) % 12) + 1;
    if (calMonth === 1 && t > 1) { cumTaxable = 0; cumTax = 0; }
    housing?.startMonth(t, calMonth); // housing: LPR repricing, rent renewal, month-1 purchase

    // 2 activate / expire
    if (empRt && empRt.status === 'out' && empRt.searchStart >= 0 && t >= empRt.searchStart) empRt.status = 'unemployed';
    // re-employment after a search (probation 2 months, assumption) or a scheduled job start
    if (empRt && !employed() && empRt.searchEnd > 0 && t >= empRt.searchEnd) startJob();
    const isSearching = !!empRt && !employed() && empRt.searchStart >= 0 && t >= empRt.searchStart;

    // 3 planned events
    if (cw.hasPlannedEvents) {
      for (let i = 0; i < cw.plannedForWorld.length; i++) {
        const pe = cw.plannedForWorld[i];
        if (pe.month === t) {
          applyBlocks(pe.effects, { srcKey: `plan:${pe.id}`, occ: 1, eventAmount: 0 });
          countCard(`plan:${pe.id}`, pe.text, 'neutral');
        }
      }
      if (riskScaleDirty) recomputeRiskScales();
    }

    // 4 risk rolls + due chains
    kmTriggers.length = 0;
    const pc = pendingConditions?.get(t);
    if (pc) for (let i = 0; i < pc.length; i++) kmTriggers.push(pc[i]);
    for (let i = 0; i < risks.length; i++) {
      const rr = risks[i];
      const r = rr.def;
      const forced: Setback | undefined = bad?.get(`${t}:${r.catalogId}`);
      if (bad && (!forced || (r.requiresEmployed && !employed()))) continue;
      if (!forced && (t <= rr.activeUntil || t < rr.cooldownUntil)) continue;
      if (!forced && r.maxOccurrences !== undefined && rr.occ >= r.maxOccurrences) continue;
      if (!forced && r.fromMonth !== undefined && t < r.fromMonth) continue;
      if (!forced && r.windowMonths && (t < r.windowMonths[0] || t > r.windowMonths[1])) continue;
      if (!forced && r.requiresEmployed && !employed()) continue;
      if (!forced && r.requiresPartner && !scn.profile.hasPartner) continue;
      if (!forced && r.skipJobKinds && employed() && empRt && (r.skipJobKinds as string[]).includes(empRt.jobKind || 'private')) continue;
      if (!forced && r.requiresFlag && !flagOn(r.requiresFlag)) continue;
      if (!forced && r.duringProbationOnly && !(employed() && empRt && t <= empRt.probationEnd)) continue;
      if (!forced && r.requiresHousing && !housing?.matches(r.requiresHousing)) continue;
      if (!forced && uniform(seed, rr.stream, t) >= rr.pm * rr.scale) continue;
      rr.occ++;
      rr.activeUntil = t + (r.durationMonths ?? 0) - 1;
      rr.cooldownUntil = rr.activeUntil + 1 + (r.cooldownMonths ?? 0);
      tr.riskCounts[r.id] = (tr.riskCounts[r.id] ?? 0) + 1;
      if (r.major) tr.majorSetbacks++;
      let amount = 0;
      if (forced?.amount !== undefined) amount = forced.amount;
      else if (r.amount) {
        const a = r.amount;
        amount = a.min === undefined && a.max === undefined
          ? a.value
          : triangular(uniform(seed, rr.amountStream, rr.occ), a.min ?? a.value, a.value, a.max ?? a.value);
      }
      if (forced?.jobLossMonths) badJob = { t, end: t + forced.jobLossMonths, mult: forced.reemployMultiplier ?? 1 };
      applyBlocks(r.effects, { srcKey: `risk:${r.catalogId}`, occ: rr.occ, eventAmount: amount });
      countCard(r.id, r.card.title, r.card.kind, amount || undefined);
      if (r.chains) {
        for (let ci = 0; ci < r.chains.length; ci++) {
          const c = r.chains[ci];
          chains.push({ due: t + c.delayMonths, rule: c, streamKey: `chain:${r.catalogId}:${c.id}`, eventAmount: amount });
        }
      }
      if (r.keyMoment && (r.keyMomentIfAmountGte === undefined || amount >= r.keyMomentIfAmountGte)) {
        const kmId = r.keyMomentIfMortgaged && housing?.hasLoan() ? r.keyMomentIfMortgaged : r.keyMoment;
        const km = content.keyMoments[kmId];
        if (!km) throw new Error(`Unknown key moment ${kmId}`);
        kmTriggers.push({ km, eventAmount: amount, srcRisk: r.id, forced: !!forced });
      }
    }
    if (bad) for (const sb of bad.values()) {
      if (sb.t !== t || !sb.effects || risks.some((rr) => rr.def.catalogId === sb.catalogId)) continue;
      applyBlocks(sb.effects, { srcKey: `bad:${sb.catalogId}`, occ: 1, eventAmount: sb.amount ?? 0 });
      countCard(`bad:${sb.catalogId}`, sb.label, 'risk', sb.amount);
    }
    for (let i = chains.length - 1; i >= 0; i--) {
      const c = chains[i];
      if (c.due !== t) continue;
      chains.splice(i, 1);
      const cond = c.rule.condition;
      const ok = cond === 'always' || (cond === 'runway_lt_3' && runway < 3) || (cond === 'runway_lt_1' && runway < 1) || (cond === 'still_unemployed' && !employed());
      if (!ok || uniform(seed, hashKey(c.streamKey), t) >= c.rule.prob) continue;
      applyBlocks(c.rule.effects, { srcKey: c.streamKey, occ: t, eventAmount: c.eventAmount });
      countCard(c.rule.id, c.rule.title, 'neutral');
    }
    if (exams.length) {
      rollExams(exams, t, examHost);
      for (let i = 0; i < examTriggers.length; i++) kmTriggers.push(examTriggers[i]);
      examTriggers.length = 0;
    }
    if (riskScaleDirty) recomputeRiskScales();

    // 5 key moments (check-ins, age, conditions, risk-linked)
    for (let i = 0; i < kmDefs.length; i++) {
      const km = kmDefs[i];
      const tg = km.trigger;
      if (tg.kind === 'checkin' && (w.checkinMonths?.[km.id] ?? tg.month) === t) kmTriggers.push({ km, eventAmount: 0 });
      else if (tg.kind === 'age') {
        const prev = age0 + (t - 2) / 12;
        const now = age0 + (t - 1) / 12;
        if (age0 < tg.age && prev < tg.age && now >= tg.age) kmTriggers.push({ km, eventAmount: 0 });
      } else if (tg.kind === 'bonus' && t >= tg.fromMonth && empRt && employed() && emp && calMonth === emp.bonusMonth && empRt.mpy > 12) {
        const share = bonusShare(calMonth);
        if (share > 0) {
          const salNow = calMonth === emp.raiseMonth && t > 1 && t - empRt.jobStart >= 6 ? empRt.salary * (1 + empRt.raise) : empRt.salary;
          kmTriggers.push({ km, eventAmount: salNow * (empRt.mpy - 12) * share });
        }
      } else if (tg.kind === 'housing' && housing?.triggered(tg.event)) kmTriggers.push({ km, eventAmount: 0 });
    }
    if (kmTriggers.length) {
      const pending = resolveKeyMoments(kmTriggers);
      if (pending) return { worldId: w.id, run: opts.run, complete: false, months, series, pending, applied };
      if (riskScaleDirty) recomputeRiskScales();
    }
    if (badJob?.t === t && empRt && !employed()) {
      // Bad luck decides how long the job loss lasts and what the next job pays; the choice still sets rest vs search.
      if (empRt.searchStart < 0) { empRt.searchStart = t; empRt.searchHours = L.defaultSearchHours; }
      empRt.searchEnd = badJob.end;
      empRt.searchMult = badJob.mult;
    }

    // 6–7 income and payroll
    let gross = 0, takeHome = 0;
    const empNow = employed();
    if (empRt && empNow) {
      if (emp && calMonth === emp.raiseMonth && t > 1 && t - empRt.jobStart >= 6) empRt.salary *= 1 + empRt.raise;
      let salary = empRt.salary;
      for (let i = 0; i < mods.length; i++) {
        const m = mods[i];
        if (m.kind === 'salaryMult' && m.from <= t && t <= m.to) salary *= m.value;
      }
      const d = payrollDeductions(salary, emp!.siRates, emp!.employerHousingFundRate, emp!.contributionBaseFloor, emp!.contributionBaseCap);
      const specDed = housing ? housing.taxDeduction(emp!.specialDeductionsMonthly) : emp!.specialDeductionsMonthly;
      cumTaxable += salary - d.si - d.hfEmployee - L.basicDeductionMonthly - specDed;
      let bonus = 0;
      if (calMonth === emp!.bonusMonth && empRt.mpy > 12) {
        bonus = empRt.salary * (empRt.mpy - 12) * bonusShare(calMonth);
        if (emp!.bonusTaxMode === 'combined') cumTaxable += bonus;
      }
      const newCumTax = cumulativeTax(cumTaxable);
      const iit = Math.max(0, newCumTax - cumTax);
      // Cumulative withheld tax only increases with actual withholding (prevents double taxation after a low-pay month).
      cumTax += iit;
      const bonusTax = emp!.bonusTaxMode === 'separate' ? bonusTaxSeparate(bonus) : 0;
      gross = salary + bonus;
      takeHome = salary - d.si - d.hfEmployee - iit;
      hf += d.hfEmployee + d.hfEmployer;
      if (rec) {
        pushLedger('salary', 'salary', salary);
        pushLedger('si_hf', 'si_hf', -(d.si + d.hfEmployee));
        pushLedger('iit', 'iit', -iit);
        if (bonus > 0) { pushLedger('bonus', 'bonus', bonus); pushLedger('iit', 'bonus_tax', -bonusTax); }
      }
      empRt.lastTakeHome = takeHome;
      takeHome += bonus - bonusTax;
    }
    let otherIncome = 0;
    const isOutNeverWorked = !!empRt && !empNow && !empRt.hadJob;
    for (let i = 0; i < incomes.length; i++) {
      const e = incomes[i];
      const d = e.def;
      const on = d.frequency === 'monthly' ? d.start <= t && t <= (d.end ?? BIG) : d.start === t;
      if (!on || (d.whileOut && !isOutNeverWorked)) continue;
      let amt = e.amt;
      if (e.g !== 0) {
        const yr = Math.floor((t - Math.max(d.start, 1)) / 12);
        if (yr !== e.lastYr) {
          e.curAmt = yr === e.lastYr + 1 ? e.curAmt * (1 + e.g) : e.amt * Math.pow(1 + e.g, yr);
          e.lastYr = yr;
        }
        amt = e.curAmt;
      }
      otherIncome += amt;
      if (rec) pushLedger(d.category, d.id, amt);
    }
    for (let i = 0; i < mods.length; i++) {
      const m = mods[i];
      if (m.kind === 'income' && m.from <= t && t <= m.to) {
        otherIncome += m.value;
        if (rec) pushLedger('other_income', m.id, m.value);
      }
    }

    // 8 expenses
    let outflow = 0;
    tightening = !!empRt && !empNow && runway < 3;
    for (let i = 0; i < expenses.length; i++) {
      const e = expenses[i];
      const d = e.def;
      const on = d.frequency === 'monthly' ? d.start <= t && t <= (d.end ?? BIG) : d.start === t;
      if (!on || (d.whileOut && !isOutNeverWorked)) continue;
      let amt = e.amt;
      if (e.g !== 0) {
        const yr = Math.floor((t - Math.max(d.start, 1)) / 12);
        if (yr !== e.lastYr) {
          e.curAmt = yr === e.lastYr + 1 ? e.curAmt * (1 + e.g) : e.amt * Math.pow(1 + e.g, yr);
          e.lastYr = yr;
        }
        amt = e.curAmt;
      }
      if (tightening && d.discretionary) amt *= 0.85;
      if (d.frequency === 'monthly') outflow += amt; else oneOffCash -= amt;
      if (rec) pushLedger(d.category, d.id, -amt);
    }
    const workNow = empNow || building();
    if (empRt && workNow) {
      outflow += empRt.commuteCost;
      if (rec) pushLedger('commute', 'commute', -empRt.commuteCost);
    }
    for (let i = 0; i < mods.length; i++) {
      const m = mods[i];
      if (m.kind === 'expense' && m.value > 0 && m.from <= t && t <= m.to) {
        outflow += m.value;
        if (rec) pushLedger(m.category ?? 'event', m.id, -m.value);
      }
    }
    if (housing) {
      outflow += housing.expenses(); // housing: rent, or property fee + maintenance
    }
    for (let i = 0; i < mods.length; i++) {
      const m = mods[i];
      if (m.kind === 'expense' && m.value < 0 && m.from <= t && t <= m.to) {
        // Negative expense modifiers are discounts/waivers and cannot push monthly outflow below 0;
        // clamp before pushing to the ledger so sum(ledger) === Δcash holds exactly.
        const delta = -Math.min(-m.value, Math.max(0, outflow));
        if (delta === 0) continue;
        outflow += delta;
        if (rec) pushLedger(m.category ?? 'event', m.id, -delta);
      }
    }
    if (housing) {
      const availForPrepay = cash + oneOffCash + takeHome + otherIncome - Math.max(0, outflow);
      outflow += housing.payLoans(t, availForPrepay); // 9 loans (+ prepayments as one-offs)
    }
    if (outflow < 0) outflow = 0;

    // 11 cash
    const yieldAmt = cash > 0 ? cash * yM : 0;
    const debtInt = cash < 0 ? -cash * dM : 0;
    if (rec) {
      pushLedger('cash_yield', 'cash_yield', yieldAmt);
      pushLedger('debt_interest', 'debt_interest', -debtInt);
    }
    cash = cash + yieldAmt - debtInt + takeHome + otherIncome - outflow + oneOffCash;
    hf *= 1 + hfM;
    housing?.stepAssets(); // 10 assets

    // 12 time
    let work = 0, other = 0, learn = 0;
    if (empRt && workNow) work = empRt.workH;
    for (let i = 0; i < mods.length; i++) {
      const m = mods[i];
      if (m.kind !== 'hours' || m.from > t || t > m.to) continue;
      if (m.timeKind === 'work') { if (empNow) work += m.value; } else other += m.value;
      if (m.timeKind === 'learning') learn += m.value;
    }
    if (work < 0) work = 0;
    for (let i = 0; i < timeItems.length; i++) {
      const ti = timeItems[i];
      if (ti.def.start <= t && t <= (ti.def.end ?? BIG)) {
        other += ti.h;
        if (ti.def.kind === 'learning') learn += ti.h;
      }
    }
    if (other < 0) other = 0;
    // Preserve step-2 timing for layoff month while stopping search hours immediately if a job started in steps 3–5.
    const searchingNow = isSearching && !empNow && !!empRt && empRt.searchStart >= 0;
    const search = searchingNow && empRt ? empRt.searchHours : 0;
    const commute = commuteHours();
    const rawFree = 168 - scn.baseline.sleepHoursPerWeek - scn.baseline.choreHoursPerWeek - work - commute - other - search;
    freeHours = rawFree > 0 ? rawFree : 0;
    if (workNow) lastWorkCommute = work + commute;

    // runway (needed by mood)
    if (oPos === 0) o0 = outflow; else if (oPos === 1) o1 = outflow; else o2 = outflow;
    oPos = oPos === 2 ? 0 : oPos + 1;
    if (oCount < 3) oCount++;
    const avgOut = (o0 + o1 + o2) / oCount;
    runway = (cash > 0 ? cash : 0) / (avgOut > 1 ? avgOut : 1);

    // 13 emotion
    let mood = scn.baseline.moodBaseline;
    const parts: { id: string; value: number }[] | null = rec ? [] : null;
    for (let i = 0; i < emos.length; i++) {
      const e = emos[i];
      let active = e.from <= t && t <= e.to;
      if (active && e.activeWhile === 'employed') active = empNow;
      if (active && e.activeWhile === 'unemployed') active = !!empRt && empRt.status === 'unemployed';
      if (active && !e.wasActive && e.activeWhile) { e.t0 = t; e.lastAge = -1; } // state items restart adaptation
      e.wasActive = active;
      if (!active) continue;
      const tStart = e.t0 > 1 ? e.t0 : 1;
      const age = t > tStart ? t - tStart : 0;
      if (age !== e.lastAge) {
        if (age === 0) e.curDecay = 1;
        else if (age === e.lastAge + 1) e.curDecay *= e.decay;
        else e.curDecay = Math.pow(0.5, age / e.h);
        e.lastAge = age;
      }
      const val = e.s * (e.rho + (1 - e.rho) * e.curDecay);
      mood += val;
      if (parts) parts.push({ id: e.name, value: val });
    }
    for (let i = shocks.length - 1; i >= 0; i--) {
      const s = shocks[i];
      if (s.lastT < t) {
        const dt = t - s.lastT;
        s.cur *= dt === 1 ? shockDecay : Math.pow(shockDecay, dt);
        s.lastT = t;
      }
      const val = s.cur;
      if (val > -0.05 && val < 0.05) { shocks.splice(i, 1); continue; }
      mood += val;
      if (parts) parts.push({ id: '近期事件', value: val });
    }
    const fTime = freeHours < L.freeTimeStressThreshold ? Math.max(-4, -0.2 * (L.freeTimeStressThreshold - freeHours)) : 0;
    // Study pack (manual 7.5, Q13): while studying / preparing, and in the first 12 months of work,
    // shortfalls are "borrowed from family" at 0%: half the money stress, and no crisis / tightrope counting.
    const familyNet = scn.pack === 'study' && !!empRt && (empRt.status === 'out' || (!!emp?.startsOut && tr.employedMonths < 12));
    const fMoney = (-2 * clamp((3 - runway) / 3, 0, 1) - (cash < 0 ? 1 : 0)) * (familyNet ? 0.5 : 1);
    mood += fTime + fMoney;
    if (parts) { if (fTime) parts.push({ id: 'F_time', value: fTime }); if (fMoney) parts.push({ id: 'F_money', value: fMoney }); }
    mood = clamp(mood, -10, 10);

    // 14 derived
    const homeLiq = housing ? housing.liquidationValue() - housing.loanBalance() : 0;
    const lnw = cash + hf + homeLiq; // liquidation net worth (6.4.6)
    let exposure = 0;
    const th = empRt ? empRt.lastTakeHome : 0;
    const sixOut = avgOut * 6 > 1 ? avgOut * 6 : 1;
    for (let i = 0; i < risks.length; i++) {
      const rr = risks[i];
      const r = rr.def;
      if (!rr.hasSeverity || t <= rr.activeUntil) continue;
      if (r.maxOccurrences !== undefined && rr.occ >= r.maxOccurrences) continue;
      if (r.requiresEmployed && !empNow) continue;
      if (r.requiresPartner && !scn.profile.hasPartner) continue;
      if (r.requiresHousing && !housing?.matches(r.requiresHousing)) continue;
      if (r.requiresFlag && !flagOn(r.requiresFlag)) continue;
      if (r.duringProbationOnly && !(empNow && empRt && t <= empRt.probationEnd)) continue;
      if (r.windowMonths && (t > r.windowMonths[1] || t + 11 < r.windowMonths[0])) continue;
      if (r.fromMonth !== undefined && t + 11 < r.fromMonth) continue;
      if (r.skipJobKinds && empNow && empRt && (r.skipJobKinds as string[]).includes(empRt.jobKind || 'private')) continue;
      const loss = (r.severity.lossMonthsOfTakeHome ?? 0) * th + (r.severity.lossCash ?? 0);
      if (loss <= 0) continue;
      const ratio = loss / sixOut;
      exposure += rr.p12Scaled * (ratio < 1 ? ratio : 1);
    }
    if (exposure > 1) exposure = 1;
    const wStat = clamp(50 + 50 * Math.tanh((lnw - lnw0) / S), 0, 100);
    const tStat = clamp(freeHours * 2, 0, 100);
    const mStat = clamp((mood + 10) * 5, 0, 100);
    const sStat = clamp((Math.min(runway, 12) / 12) * 70 + (1 - exposure) * 30, 0, 100);
    moodStat = mStat;

    // 15 checks
    if (mood <= -5) { lowMoodRun++; okMoodRun = 0; } else if (mood > -3) { okMoodRun++; lowMoodRun = 0; } else { lowMoodRun = 0; okMoodRun = 0; }
    if (!burnout && lowMoodRun >= 3) {
      burnout = true;
      riskScaleDirty = true;
      countCard('burnout', '倦怠', 'warn');
      for (let i = 0; i < kmDefs.length; i++) {
        const km = kmDefs[i];
        if (km.trigger.kind === 'condition' && km.trigger.cond === 'burnout_on') {
          if (!pendingConditions) pendingConditions = new Map();
          const list = pendingConditions.get(t + 1) ?? [];
          list.push({ km, eventAmount: 0 });
          pendingConditions.set(t + 1, list);
        }
      }
    } else if (burnout && okMoodRun >= 2) {
      burnout = false;
      riskScaleDirty = true;
    }
    if (burnout) tr.burnoutMonths++;
    if (cash < 0 && !familyNet) { tr.crisis = true; tr.anyDebt = true; }
    if (runway < 3 && !familyNet) tr.anyRunwayLt3 = true;
    if (runway < 1 && !familyNet) tr.runwayLt1Months++;
    if (runway < tr.minRunway) tr.minRunway = runway;
    if (empNow) { tr.employedMonths++; tr.workHoursSum += work; if (work >= 55) tr.work55Months++; }
    housing?.track(takeHome + otherIncome);
    if (Number.isFinite(lnw) && lnw - lnw0 >= nextMilestone) {
      let guard = 0;
      while (lnw - lnw0 >= nextMilestone && guard++ < 20) {
        countCard(`milestone:${nextMilestone}`, `净资产 +¥${nextMilestone / 10000}万`, 'milestone');
        nextMilestone += 100000;
      }
      if (lnw - lnw0 >= nextMilestone) nextMilestone = Math.floor((lnw - lnw0) / 100000 + 1) * 100000;
    }

    // 16 record & running summary stats
    series.lnw[t] = lnw; series.cash[t] = cash; series.free[t] = freeHours; series.mood[t] = mood;
    if (needAllSeries) {
      series.wealth[t] = wStat; series.time[t] = tStat; series.moodStat[t] = mStat; series.security[t] = sStat;
    }
    sumT += tStat; sumM += mStat; sumS += sStat;
    if (sStat < minSecurity) minSecurity = sStat;
    if (mStat < minMoodStat) minMoodStat = mStat;
    const meanL = (wStat + tStat + mStat + sStat) * 0.25;
    if (t <= half) firstHalfL += meanL;
    if (t > H - 12) lastYearL += meanL;
    if (t === H) { endWealth = wStat; endMoodStat = mStat; endSecurity = sStat; }

    if (rec) {
      const flags: string[] = [];
      if (burnout) flags.push('burnout');
      if (empRt && empRt.status === 'unemployed') flags.push('unemployed');
      // Not in work yet: studying (default), resting (a gap) or building one's own thing (no pay yet).
      if (empRt && empRt.status === 'out') {
        const k = emp?.outKind ?? 'study';
        if (k === 'study') { if (!flagOn('studying')) flags.push('studying'); } else flags.push(building() ? 'building' : 'resting');
      }
      if (t === 1 && empNow && emp && emp.tenureMonths === 0 && !emp.startsOut) flags.push('new_job');
      if (tightening) flags.push('belt_tightening');
      if (rawFree < 0) flags.push('overcommitted');
      for (const f of ['living_with_parents', 'side_project', 'studying'] as StateFlag[]) if (flagOn(f)) flags.push(f);
      if (housing) flags.push(housing.owns ? 'owns_home' : 'renting');
      // Text-only flags (D58): which exam stage is next, a passed exam, a degree in progress, the kind of job held.
      for (const x of exams) {
        if (x.active) flags.push(`exam:${x.def.kind}:${x.def.stages[x.stage]?.id ?? ''}`);
        else if (x.passed) flags.push(`exam_passed:${x.def.kind}`);
      }
      if (flagOn('studying')) flags.push('enrolled');
      if (empNow && empRt?.jobKind) flags.push(`job:${empRt.jobKind}`);
      months.push({
        t, calMonth, cash, debt: Math.max(-cash, 0), housingFund: hf,
        netWorth: housing ? cash + hf + housing.homeValue() - housing.loanBalance() : lnw, liquidationNetWorth: lnw,
        gross, takeHome, outflow, ledger, freeHours, workHours: work, commuteHours: commute, studyHours: Math.max(0, learn), mood, moodParts: parts!,
        runway, exposure, stats: { wealth: wStat, time: tStat, mood: mStat, security: sStat }, employed: empNow, searching: searchingNow, flags, events, keyMoment: monthKm,
        housing: housing?.record(),
      });
    }
  }

  // ----- summary and ending -----
  const input: EndingInput = {
    pack: scn.pack,
    isPath,
    endCash: cash,
    endWealth,
    meanTime: sumT / H,
    meanMood: sumM / H,
    meanSecurity: sumS / H,
    minSecurity,
    majorSetbacks: tr.majorSetbacks,
    runwayLt1Months: tr.runwayLt1Months,
    firstHalfMeanL: firstHalfL / Math.max(half, 1),
    lastYearMeanL: lastYearL / Math.min(12, H),
    work55Share: tr.work55Months / H,
    meanWorkHours: tr.employedMonths ? tr.workHoursSum / tr.employedMonths : 0,
    tags: tr.tags,
    traits,
    startSalary: empRt?.startSalary ?? 0,
    endSalary: empRt?.salary ?? 0,
    endMoodStat,
    minMoodStat,
    customCount: tr.customCount,
    playerDecisions: tr.playerDecisions,
    autoDecisions: tr.autoDecisions,
    jobKind: empRt?.jobKind ?? '',
    employedAtEnd: employed(),
    endSecurity,
    housing: housing?.endingStats(),
  };
  const summary: RunSummary = {
    endWealth,
    meanTime: sumT / H,
    meanMood: sumM / H,
    meanSecurity: sumS / H,
    crisis: tr.crisis,
    endLnw: series.lnw[H],
    lnw0,
    minRunway: tr.minRunway,
    anyRunwayLt3: tr.anyRunwayLt3,
    anyDebt: tr.anyDebt,
    burnoutMonths: tr.burnoutMonths,
    eventCount: tr.eventCount,
    riskCounts: tr.riskCounts,
    keyMomentCounts: Object.fromEntries(kmOcc),
    endingId: evaluateEnding(input),
  };
  return { worldId: w.id, run: opts.run, complete: true, months, series, summary, applied };
}

export { decisionKey, meanNum };
