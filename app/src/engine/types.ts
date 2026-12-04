// Engine data model (manual 6.2) covering job, study, housing and custom packs.

export type Source = 'user' | 'ai_assumed' | 'typical_table' | 'template' | 'derived' | 'research_default';
export interface Num {
  value: number;
  min?: number;
  max?: number; // range → triangular(min, value, max), sampled once per run
  source: Source;
  note?: string;
  quote?: string; // the player's words supporting a 'user' value
}

export type Style = 'cautious' | 'balanced' | 'bold';
export const STYLES: readonly Style[] = ['cautious', 'balanced', 'bold'];
export type PackId = 'job' | 'study' | 'housing' | 'custom';
export type Session = 'quick' | 'normal';
export type AgeBand = '18-21' | '22-25' | '26-29' | '30-34' | '35-39' | '40-45';
export type StateFlag = 'burnout' | 'living_with_parents' | 'side_project' | 'studying';
export type TimeKind = 'work' | 'commute' | 'chore' | 'learning' | 'care' | 'search' | 'other';
export type EmotionTag =
  | 'commute' | 'workload' | 'learning' | 'pride_status' | 'comfort_space' | 'security'
  | 'family_proximity' | 'team_people' | 'unemployment' | 'other';
export type LedgerCategory =
  | 'salary' | 'bonus' | 'other_income' | 'si_hf' | 'iit' | 'rent' | 'living' | 'commute'
  | 'housing_costs' | 'one_off' | 'event' | 'cash_yield' | 'debt_interest' | 'severance' | 'tuition'
  // housing pack (Phase 3). Buying records the price and the loan draw separately, so equity
  // flows stay exact in the debrief waterfall (manual 6.14).
  | 'home_price' | 'loan_draw' | 'mortgage_interest' | 'mortgage_principal' | 'home_sale' | 'transaction'
  | 'renovation' | 'moving';

export interface Scenario {
  id: string; // UUID, permanent
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  title: string;
  sentence: string;
  pack: PackId;
  packVersion: string;
  locale: 'cn';
  localeVersion: string;
  currency: 'CNY';
  startCalendarMonth: number; // 1..12
  horizonMonths: number;
  masterSeed: number;
  runs: number;
  style: Style;
  session: Session;
  profile: { ageBand: AgeBand; cityTier: 1 | 2 | 3 | 4; hasPartner?: boolean };
  baseline: {
    savings: Num;
    sleepHoursPerWeek: number;
    choreHoursPerWeek: number;
    moodBaseline: number;
    cashYield: Num; // annual
    debtRate: number; // annual
  };
  weights: { money: number; time: number; risk: number; emotion: number };
  plannedEvents: PlannedEvent[];
  options: World[];
  /** AI option enrichment the player applied (manual 8.1 option enricher, D54). Optional and additive, so saves
   * without it need no migration. Its values and events are already written into `options`/`baseline`; the engine
   * reads only those, never this record. */
  ai?: AiEnrichmentRecord;
}

/** Where an AI diary line may appear (the month's state, `any` = always). */
export type AiLineWhen = 'working' | 'resting' | 'searching' | 'studying' | 'building' | 'any';
export interface AiEnrichmentRecord {
  appliedAt: string;
  /** Exact state before the enrichment, so 撤销 restores it (player edits made since are re-applied). */
  original: { options: World[]; savings: Num };
  /** AI estimates written over guessed values (source 'ai_assumed'). */
  values: { worldIndex: number | null; key: string; label: string; before: Num; after: Num; reason: string }[];
  /** AI events added to `options[worldIndex].risks` under `riskId`. */
  events: { worldIndex: number; riskId: string; title: string; story: string }[];
  /** Extra diary lines (text only, no digits). */
  lines: { worldIndex: number; text: string; when: AiLineWhen }[];
}

export interface Employment {
  grossMonthly: Num;
  monthsPerYear: Num; // e.g. 15 → 3 bonus months
  bonusMonth: number; // calendar month
  raisePctPerYear: Num; // fraction, e.g. 0.03
  raiseMonth: number; // calendar month
  workHoursPerWeek: Num;
  commuteMinutesOneWay: Num;
  workDaysPerWeek: number;
  commuteCostMonthly: Num;
  tenureMonths: number; // tenure in this job at t = 0 (0 for a new job)
  /** Study pack: not in work at t = 0 (studying or preparing for an exam). A 'job' start/search block brings them in. */
  startsOut?: boolean;
  /** What the person does while not yet in work at t = 0 (startsOut): 'study' (default; studying or preparing for an exam),
   * 'rest' (a gap: no work, no commute) or 'build' (working on their own thing without pay: work hours and commute count, no salary). */
  outKind?: 'study' | 'rest' | 'build';
  /** Initial job kind at t = 0 (e.g. 'civil' for 体制内/公务员 so civil-service copy and risk filters apply from month 1). */
  jobKind?: 'private' | 'civil' | 'contract';
  probationMonths: number; // remaining probation at t = 0
  siRates: { pension: number; medical: number; unemployment: number; housingFund: number };
  employerHousingFundRate: number;
  contributionBaseFloor?: number;
  contributionBaseCap?: number;
  specialDeductionsMonthly: number;
  bonusTaxMode: 'separate' | 'combined';
}

export interface CashItem {
  id: string;
  name: string;
  amount: Num; // positive number; direction given by list (incomes / expenses)
  frequency: 'monthly' | 'once';
  start: number; // month; 0 = applied at t = 0
  end?: number;
  growthPctPerYear?: Num;
  category: LedgerCategory;
  planned?: boolean; // neutral colour (e.g. a down payment)
  discretionary?: boolean; // eligible for belt-tightening
  whileOut?: boolean; // only until the first job (studying, preparing, resting, first job hunt): a family allowance, or 社保 paid as 灵活就业
}

export interface TimeItem { id: string; name: string; hoursPerWeek: Num; kind: TimeKind; start: number; end?: number }

export interface EmotionItem {
  id: string;
  name: string;
  tag: EmotionTag;
  score: Num; // −10..+10 initial effect
  residual: number; // ρ
  halfLifeMonths: number;
  start: number;
  end?: number;
  activeWhile?: 'employed' | 'unemployed';
}

export interface ChainRule {
  id: string;
  title: string;
  delayMonths: number;
  prob: number;
  condition: 'always' | 'runway_lt_3' | 'runway_lt_1' | 'still_unemployed';
  effects: EffectBlock[];
}

export interface Risk {
  id: string;
  catalogId: string; // shared stream across worlds for the same catalogId (CRN)
  name: string;
  probPerYear: Num;
  windowMonths?: [number, number]; // probability stated over this window instead of per year
  duringProbationOnly?: boolean;
  requiresEmployed?: boolean;
  /** Only rolls when the player's profile has a partner (e.g. partner_move never fires for a single person). */
  requiresPartner?: boolean;
  fromMonth?: number;
  maxOccurrences?: number;
  cooldownMonths?: number;
  durationMonths?: number; // while active the risk can't fire again
  amount?: Num; // drawn per occurrence; referenced by cash blocks with eventFactor
  effects: EffectBlock[];
  chains?: ChainRule[];
  keyMoment?: string;
  keyMomentIfAmountGte?: number;
  /** Housing: opens this key moment instead when the world owns a home with a loan (e.g. layoff → H5). */
  keyMomentIfMortgaged?: string;
  /** Housing: the risk only rolls while the world owns ('own') or rents ('rent'). */
  requiresHousing?: 'own' | 'rent';
  severity: { lossMonthsOfTakeHome?: number; lossCash?: number }; // for the exposure term
  card: { title: string; kind: 'risk' | 'boost' | 'neutral' };
  major?: boolean; // counts as a major setback for endings
  influenceable?: boolean; // custom options may scale it
  /** Only rolls while this flag is on (e.g. 'studying' for events during a master's programme). */
  requiresFlag?: StateFlag;
  /** Skip this risk when the player currently holds one of these job kinds (e.g. 'civil' may not take paid side work). */
  skipJobKinds?: Array<'private' | 'civil' | 'contract'>;
  baseRate: { kind: 'cited' | 'assumption'; label: string };
}

export type EffectBlock =
  | { kind: 'salary'; multiplier: Num; months?: number }
  | { kind: 'cash'; amount?: Num; eventFactor?: number; category?: LedgerCategory }
  | {
      kind: 'expense'; monthlyDelta: Num; months?: number; startDelay?: number; category: LedgerCategory;
      /** monthlyDelta is a multiple of this world expense item's base amount (e.g. ofItem 'rent', −1 = no rent). */
      ofItem?: string;
    }
  | { kind: 'income'; monthlyAmount: Num; months?: number; startDelay?: number; successProb?: number }
  | { kind: 'hours'; timeKind: TimeKind; deltaPerWeek: Num; months?: number; startDelay?: number }
  | { kind: 'moodShock'; value: number }
  | { kind: 'emotionItem'; tag: EmotionTag; name: string; score: Num; months?: number; residual?: number; halfLifeMonths?: number }
  | { kind: 'riskScale'; riskId: string; factor: number; months?: number }
  | { kind: 'flag'; flag: StateFlag; on: boolean; months?: number; startDelay?: number }
  | {
      kind: 'job';
      /** 'start' = take up a job (now, or after startDelay months) without a search; 'leave' = stop work to study or prepare (no "unemployed" feeling). */
      action: 'unemployed' | 'search' | 'new_job' | 'start' | 'leave';
      salaryMultiplier?: Num; // vs the salary before losing / changing the job, or vs salaryRef
      /** Base the new salary on this world salary reference (World.salaryRefs), e.g. 'bachelor', 'civil'. */
      salaryRef?: string;
      workHoursPerWeek?: Num; // the new job's hours (default: unchanged)
      jobKind?: string; // e.g. 'civil', 'contract', 'private' (endings)
      months?: Num; // search length
      startDelay?: number; // months of rest before searching
      /** Card title when the job starts (default '入职' for 'start', '找到新工作' after a search), e.g. '开始有收入' for one's own business. */
      startCard?: string;
      searchHoursPerWeek?: number;
      probationMonths?: number;
      newTraits?: string[];
      commuteMinutesOneWay?: Num;
      /** Clear active riskScale modifiers targeting these risk ids (e.g. leaving a civil job clears its 0.15× layoff shield). */
      clearRiskScale?: string[];
    }
  | { kind: 'severance' }
  | { kind: 'commute'; deltaMinutesOneWay?: Num; multiplier?: number }
  | { kind: 'chance'; prob: number; then: EffectBlock[]; else?: EffectBlock[] }
  /** Exam tracks (study pack, engine/exams.ts): sit again next cycle, give up, take a place without passing (调剂), or extend the programme. */
  | { kind: 'exam'; track: string; action: 'retake' | 'withdraw' | 'admit' | 'extend'; probMult?: number; months?: number }
  /** Schedules a key moment `delay` months from now (e.g. graduation job hunt after a programme). */
  | { kind: 'keyMoment'; id: string; delay: number }
  /** Scales a world salary reference for the rest of the run (e.g. a lower-tier programme). */
  | { kind: 'salaryRef'; ref: string; multiplier: number }
  /** Marks the run for endings and the readout (e.g. 'dropped_out'). */
  | { kind: 'tag'; tag: string }

  // ----- housing pack (manual 6.4.4, 7.6); applied by engine/housing.ts -----
  /** Prepay mortgage principal from cash (highest-rate loan first). Amount = amount + eventFactor·event + balanceFactor·balance, capped by cash. */
  | { kind: 'prepay'; amount?: Num; eventFactor?: number; balanceFactor?: number; mode: 'reduce_payment' | 'shorten_term' }
  /** Sell the home at market value less selling costs, pay off the loans, rent a comparable flat. */
  | { kind: 'sellHome' }
  /** Buy a comparable home at today's market price with the scenario's down payment and loan mix; if cash is short, move unless noMoveOnFail. */
  | { kind: 'buyHome'; noMoveOnFail?: boolean; onSuccess?: EffectBlock[] }
  /** Move to another rented flat: new rent = market rent × rentFactor; one-off moving cost. */
  | { kind: 'move'; rentFactor?: Num; oneOffCost?: Num }
  /** Market-wide price shock on the home price index (both worlds share it). */
  | { kind: 'marketShock'; pct: Num }
  /** Rent out one room: income = share × market rent of the whole flat. Owners only. */
  | { kind: 'rentOutRoom'; share: number; months?: number };

export interface Condition {
  runwayLt?: number;
  runwayGte?: number;
  freeHoursLt?: number;
  freeHoursGte?: number;
  moodStatLt?: number;
  moodStatGte?: number;
  /** Housing: cash covers the down payment plus purchase costs of a comparable home. */
  canBuy?: boolean;
}
export interface AutoRule { when?: Condition; pick: string }
export interface ChoiceOption {
  id: string;
  label: string;
  /** One plain line saying what the option actually does, matching its effect blocks (shown on the card). */
  hint?: string;
  effects: EffectBlock[];
  riskLevel: 'low' | 'mid' | 'high';
  tags?: string[]; // e.g. 'promotion_accepted', 'declined_offer', 'job_change', 'left_high_pressure'
  /** Offered only while in work ('employed') or only while not in work ('not_employed'); default always (D58). */
  onlyIf?: 'employed' | 'not_employed';
  /** Exam key moments: offered only when triggered by this exam stage (e.g. 'interview' for 调剂). */
  onlyStage?: string;
}

export type KeyMomentTrigger =
  | { kind: 'risk'; riskId: string }
  | { kind: 'checkin'; month: number } // World.checkinMonths may move it per world
  | { kind: 'exam' } // opened by a failed exam stage (ExamStage.failKeyMoment)
  | { kind: 'scheduled' } // opened by a 'keyMoment' effect block
  | { kind: 'age'; age: number }
  | { kind: 'condition'; cond: 'burnout_on' }
  /** Year-end bonus month (employed, bonus > 0), from month `fromMonth`; eventAmount = gross bonus. */
  | { kind: 'bonus'; fromMonth: number }
  /** Housing state triggers (engine/housing.ts): a ≥15% drop since purchase, or a big January LPR move. */
  | { kind: 'housing'; event: 'price_drop' | 'rate_move' };

export interface KeyMomentDef {
  id: string;
  pack: PackId | 'shared';
  title: string;
  story: string;
  icon: string;
  trigger: KeyMomentTrigger;
  requires?: Array<'has_partner' | 'employed' | 'owns_home' | 'renting' | 'has_loan'>;
  options: ChoiceOption[];
  auto: Record<Style, AutoRule[]>;
  allowCustom: boolean;
  priority: number;
  heavy?: boolean;
  /** Wording for particular worlds or situations (D58, text only; the engine ignores it). First match wins. */
  variants?: KmVariant[];
}

/**
 * When a piece of text applies (D58). Every listed field must match; a missing field matches anything.
 * kinds: world kinds such as 'study.civil', 'housing.buy', 'custom.abroad.1' (content/situation.ts worldKind);
 * states: what the person is doing that month (content/situation.ts LifeState); jobKinds: 'civil', 'contract', 'private';
 * stages: the exam stage of the roll that opened a key moment ('written', 'interview'); causes: the risk that opened it; fromMonth / toMonth: month range.
 */
export interface TextWhen {
  packs?: PackId[];
  kinds?: string[];
  states?: string[];
  jobKinds?: string[];
  stages?: string[];
  /** The risk that opened a key moment (e.g. 'probation_fail'). */
  causes?: string[];
  fromMonth?: number;
  toMonth?: number;
}

/** Replacement wording for a key moment (title, story, option labels and hints) under a condition. */
export interface KmVariant {
  when: TextWhen;
  title?: string;
  story?: string;
  options?: Record<string, { label?: string; hint?: string }>;
}

export interface World {
  id: string;
  name: string;
  color: string;
  traits: string[];
  employment?: Employment;
  incomes: CashItem[];
  expenses: CashItem[];
  timeItems: TimeItem[];
  emotions: EmotionItem[];
  risks: Risk[];
  keyMoments: string[]; // check-in / age / condition key moments for this world
  /** First month the person can start work (e.g. bachelor graduation); earlier searches and starts wait. */
  availableFrom?: number;
  /** Per-world month for check-in key moments (overrides trigger.month). */
  checkinMonths?: Record<string, number>;
  /** Named salary levels key-moment options can refer to (job blocks with salaryRef), sampled once per run. */
  salaryRefs?: Record<string, Num>;
  /** Exam tracks (study pack). */
  exams?: ExamTrack[];
  housing?: HousingConfig; // housing pack only
}

/** One stage of an exam attempt (e.g. 初试, 复试). `offset` = months after the attempt's first result month. */
export interface ExamStage {
  id: string;
  name: string; // card title, e.g. '考研初试'
  offset: number;
  passProb: Num;
  onPass?: EffectBlock[];
  onFail?: EffectBlock[];
  failKeyMoment?: string;
}
export interface ExamTrack {
  id: string;
  kind: 'postgrad' | 'civil_service';
  firstMonth: number; // month t of the first attempt's first result
  retakeGap: number; // months between attempts
  maxAttempts: number;
  stages: ExamStage[];
  onPass: EffectBlock[]; // applied when the last stage is passed (or on 'admit')
  prepBlocks: EffectBlock[]; // applied when the player chooses to sit again
  /** Applied when retake hits maxAttempts or runs past the horizon, so the person enters the job market instead of stalling. */
  onGiveUp?: EffectBlock[];
  baseRate: { kind: 'cited' | 'to_verify' | 'assumption'; label: string };
}


// ---------- Housing (manual 6.4.4–6.4.5, 7.6) ----------

export type RepayMethod = 'equal_payment' | 'equal_principal';
export interface LprStep { delta: number; prob: number }

/** Housing market and loan terms of a world. Both worlds of the housing pack carry the same market. */
export interface HousingConfig {
  mode: 'rent' | 'own'; // at the start; 'own' buys in month 1
  price: Num; // comparable home's price at t = 0 (CNY)
  areaSqm: number;
  appreciation: Num; // annual, drawn once per run (shared by both worlds)
  marketRent: Num; // monthly rent of a comparable flat at t = 0
  rentGrowth: Num; // per lease renewal, drawn each year (shared stream)
  downPaymentPct: Num;
  providentMax: Num; // 公积金 loan cap (household); 0 = no 公积金 loan (fixed, no range)
  providentRate: number; // annual
  lpr5y: number; // LPR 5y+ at t = 0
  commercialSpreadBp: number;
  lprSteps: LprStep[]; // January Δ distribution (pp as fractions)
  lprBounds: [number, number];
  termMonths: number;
  method: RepayMethod;
  deedTaxPct: number;
  buyAgentPct: number;
  sellingCostPct: number; // agent + taxes when selling; also the liquidation haircut
  renovation: Num; // one-off when buying
  movingCost: Num;
  /** Months after buying before moving in (过户, loan, light renovation): rent is still paid on the old place. Default 0. */
  moveInMonths?: number;
  propertyFeePerSqm: Num; // CNY/㎡/month (fixed, no range)
  maintenancePctPerYear: number; // of home value
  /** Monthly rent IIT special deduction while renting (switches to ¥1,000 while holding a mortgage). */
  rentDeductionMonthly?: number;
  /** First-home commercial-loan interest subsidy (CN 2026 policy), credited monthly while eligible. */
  subsidy?: { pp: number; months: number; maxLoan: number; maxPrice: number; maxAreaSqm: number; lastPurchaseT: number };
}

export interface PlannedEvent {
  id: string;
  text: string;
  worlds: string[] | 'all';
  month: number;
  effects: EffectBlock[];
  source: 'user' | 'ai_assumed';
}

export type DecisionPick =
  | { kind: 'option'; optionId: string }
  | { kind: 'auto'; optionId: string }
  | { kind: 'custom'; text: string; effects: EffectBlock[]; summary: string[] };

export interface Decision {
  id: string;
  worldId: string;
  keyMomentId: string;
  occurrence: number; // 1-based occurrence of this key moment in this world
  t: number;
  note?: string;
  pick: DecisionPick;
}

export interface Content {
  keyMoments: Record<string, KeyMomentDef>;
  locale: LocaleParams;
}

export interface LocaleParams {
  version: string;
  basicDeductionMonthly: number;
  weeksPerMonth: number;
  freeTimeStressThreshold: number;
  shockHalfLife: number;
  housingFundYield: number;
  unemployedEmotion: { score: number; residual: number; halfLifeMonths: number };
  defaultSearchHours: number;
  pauseCap: Record<Session, number>;
  pauseSpacing: number;
}
