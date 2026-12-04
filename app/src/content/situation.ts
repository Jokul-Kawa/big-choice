// What a world is and what its person is doing in a given month, for choosing text (D58).
// Every line on screen (diary, key-moment wording, status, event titles, summaries) is picked for the world it
// shows in: the pack, the world's kind (考研 / 考公 / 直接工作, 租房 / 买房, a custom template's option…) and
// the month's state (working, preparing for 考研, studying abroad, resting…). The state comes from the engine's
// month record only (flags and hours), so text never disagrees with the numbers.
// Data (labels, variants) is plain; the functions here only read it.
import type { EventCard, MonthRecord } from '../engine/sim.ts';
import type { KeyMomentDef, PackId, Scenario, TextWhen } from '../engine/types.ts';

export type LifeState =
  | 'working' | 'searching' | 'resting' | 'building'
  | 'undergrad' // still at university (bachelor), no exam prep
  | 'prep_postgrad' | 'sitting_postgrad' | 'wait_postgrad' | 'retest_postgrad' // 考研: preparing, exam month (Dec), waiting for scores (Jan), 复试
  | 'prep_civil' | 'wait_civil' | 'interview_civil' // 考公: preparing, waiting for the written result (Dec), 面试
  | 'admitted' // passed 考研, waiting to enrol
  | 'onboarding' // passed 考公, 体检/政审/公示 before starting
  | 'enrolled' // in grad school
  | 'studying' // other study without pay (custom: abroad, a course)
  | 'waiting'; // study pack: between things (e.g. a job that starts in two months)

/** States in which the person is a student or exam candidate (no job, not resting or searching). */
export const STUDY_STATES: readonly LifeState[] = ['undergrad', 'prep_postgrad', 'sitting_postgrad', 'wait_postgrad', 'retest_postgrad',
  'prep_civil', 'wait_civil', 'interview_civil', 'admitted', 'onboarding', 'enrolled', 'studying', 'waiting'];
/** Preparing for or sitting an exam (考研 / 考公). */
export const PREP_STATES: readonly LifeState[] = ['prep_postgrad', 'sitting_postgrad', 'wait_postgrad', 'retest_postgrad', 'prep_civil', 'wait_civil', 'interview_civil'];
/** Every state without a job. */
export const OUT_STATES: readonly LifeState[] = [...STUDY_STATES, 'searching', 'resting', 'building'];

export interface WorldCtx {
  pack: PackId;
  /** e.g. 'job.stay', 'study.civil', 'housing.buy', 'custom.abroad.1' */
  kind: string;
  traits: string[];
  /** Last month of bachelor classes (study pack), 0 if none. */
  classesEnd: number;
}

export interface Situation {
  pack: PackId;
  kind: string;
  state: LifeState;
  /** Kind of job held this month: 'civil', 'contract', 'private' or '' (the world's own job). */
  jobKind: string;
  t: number;
  /** Has had a job before this month (for "找到工作了" vs "找到新工作"). */
  hadJob: boolean;
  /** Exam stage of the roll that opened a key moment ('written' / 'interview'). */
  stage?: string;
  /** The risk that opened a key moment (e.g. 'probation_fail'). */
  cause?: string;
}

/** The custom template id of a scenario ('blank' for the builder without a template). */
export const templateOf = (scn: Pick<Scenario, 'packVersion'>) => scn.packVersion.split(':')[1] ?? 'blank';

export function worldKind(scn: Pick<Scenario, 'pack' | 'packVersion' | 'options'>, wi: number): string {
  const w = scn.options[wi];
  switch (scn.pack) {
    case 'job': return wi === 0 ? 'job.stay' : 'job.new';
    case 'study': return w.traits.includes('exam_postgrad') ? 'study.postgrad' : w.traits.includes('exam_civil') ? 'study.civil' : 'study.work';
    case 'housing': return w.traits.includes('buyer') ? 'housing.buy' : 'housing.rent';
    default: return `custom.${templateOf(scn)}.${wi}`;
  }
}

export function worldCtx(scn: Pick<Scenario, 'pack' | 'packVersion' | 'options'>, wi: number): WorldCtx {
  const w = scn.options[wi];
  const classes = w.timeItems.find((x) => x.id === 'classes');
  return { pack: scn.pack, kind: worldKind(scn, wi), traits: w.traits, classesEnd: classes ? classes.end ?? 0 : 0 };
}

/** What came before a month: a job, a degree started (so a passed exam no longer means "waiting to start"). */
export interface StateMemory { hadJob: boolean; enrolledBefore: boolean }

/** What the person is doing in month `rec`. */
export function stateOf(rec: MonthRecord, ctx: WorldCtx, mem: StateMemory = { hadJob: false, enrolledBefore: false }): LifeState {
  if (rec.employed) return 'working';
  if (rec.searching) return 'searching';
  if (rec.flags.includes('building')) return 'building';
  // Out of a job that ended (layoff, quitting, a long break) and not yet searching: a break, not study.
  if (rec.flags.includes('resting') || rec.flags.includes('unemployed')) return 'resting';
  if (rec.flags.includes('enrolled')) return 'enrolled';
  const ex = rec.flags.find((f) => f.startsWith('exam:'));
  if (ex) {
    const [, kind, stage] = ex.split(':');
    if (kind === 'postgrad') {
      if (stage === 'interview') return 'retest_postgrad';
      // 初试 in late December, scores in February (the result month shows its own card).
      return rec.calMonth === 12 ? 'sitting_postgrad' : rec.calMonth === 1 ? 'wait_postgrad' : 'prep_postgrad';
    }
    if (stage === 'interview') return 'interview_civil';
    return rec.calMonth === 12 ? 'wait_civil' : 'prep_civil'; // 国考笔试 late Nov / early Dec, result in January
  }
  if (rec.flags.includes('exam_passed:postgrad') && !mem.enrolledBefore) return 'admitted';
  if (rec.flags.includes('exam_passed:civil_service') && !mem.hadJob) return 'onboarding';
  if (rec.t <= ctx.classesEnd) return 'undergrad';
  return ctx.pack === 'study' ? 'waiting' : 'studying';
}

export function situationAt(rec: MonthRecord, ctx: WorldCtx, mem: StateMemory, stage?: string): Situation {
  const job = rec.employed ? rec.flags.find((f) => f.startsWith('job:')) : undefined;
  return { pack: ctx.pack, kind: ctx.kind, state: stateOf(rec, ctx, mem), jobKind: job ? job.slice(4) : '', t: rec.t, hadJob: mem.hadJob, stage };
}

/** One situation per month record, in order. */
export function situations(months: readonly MonthRecord[], ctx: WorldCtx): Situation[] {
  const mem: StateMemory = { hadJob: false, enrolledBefore: false };
  return months.map((m) => {
    const s = situationAt(m, ctx, { ...mem });
    if (m.employed) mem.hadJob = true;
    if (m.flags.includes('enrolled')) mem.enrolledBefore = true;
    return s;
  });
}

/**
 * The situation at a key moment in month `t`: the month before (what is on screen), with the engine's view at the
 * moment itself (in work or not, and the kind of job). Month 1 (no record yet) uses the world's start.
 */
export function situationForKeyMoment(months: readonly MonthRecord[], ctx: WorldCtx, t: number, view: { employed: boolean; jobKind?: string }, stage?: string, cause?: string): Situation {
  const employed = view.employed;
  const prev = months.slice(0, Math.max(0, t - 1));
  const sits = situations(prev, ctx);
  const last = sits[sits.length - 1];
  const hadJob = prev.some((m) => m.employed);
  const base: Situation = last ?? { pack: ctx.pack, kind: ctx.kind, state: employed ? 'working' : ctx.pack === 'study' ? 'waiting' : 'studying', jobKind: '', t, hadJob };
  let state = base.state;
  if (employed) state = 'working';
  else if (state === 'working') state = 'searching'; // just lost the job this month
  return { ...base, t, state, hadJob, stage, cause, jobKind: view.jobKind || base.jobKind };
}

/** The situation of month `t` (1-based) of world `wi`, for text shown after the fact (results). */
export function monthSituation(scn: Pick<Scenario, 'pack' | 'packVersion' | 'options'>, wi: number, months: readonly MonthRecord[], t: number): Situation | undefined {
  return t > 0 ? situations(months.slice(0, t), worldCtx(scn, wi))[t - 1] : undefined;
}

/** A key moment's wording as its card showed it in month `t` (reconstructed from the month record; results/replay). */
export function kmTextAt(km: KeyMomentDef, scn: Pick<Scenario, 'pack' | 'packVersion' | 'options'>, wi: number, months: readonly MonthRecord[], t: number): KmText {
  const prev = t > 1 ? months[t - 2] : undefined;
  const curr = t > 0 ? months[t - 1] : undefined;
  const employed = prev ? prev.employed : !scn.options[wi]?.employment?.startsOut;
  const jobFlag = (prev ?? curr)?.flags.find((f) => f.startsWith('job:'));
  const jobKind = jobFlag ? jobFlag.slice(4) : '';
  const cause = curr?.events.find((e) => e.id === 'probation_fail' || e.id === 'layoff')?.id;
  const stage = curr?.events.some((e) => e.title.includes('复试') || e.title.includes('面试')) ? 'interview' : undefined;
  return kmText(km, situationForKeyMoment(months, worldCtx(scn, wi), t, { employed, jobKind }, stage, cause));
}

const kindMatches = (list: readonly string[], kind: string) => list.some((k) => (k.endsWith('*') ? kind.startsWith(k.slice(0, -1)) : k === kind));

/** Does `when` hold in situation `s`? A missing field matches anything. */
export function matches(when: TextWhen, s: Situation): boolean {
  if (when.packs && !when.packs.includes(s.pack)) return false;
  if (when.kinds && !kindMatches(when.kinds, s.kind)) return false;
  if (when.states && !when.states.includes(s.state)) return false;
  if (when.jobKinds && !when.jobKinds.includes(s.jobKind)) return false;
  if (when.stages && (!s.stage || !when.stages.includes(s.stage))) return false;
  if (when.causes && (!s.cause || !when.causes.includes(s.cause))) return false;
  if (when.fromMonth !== undefined && s.t < when.fromMonth) return false;
  if (when.toMonth !== undefined && s.t > when.toMonth) return false;
  return true;
}

// ---------- Key-moment wording ----------

export interface KmText { title: string; story: string; label: (optionId: string) => string; hint: (optionId: string) => string | undefined }

/** Title, story, option labels and hints of key moment `km` as they read in situation `s` (first matching variant per field). */
export function kmText(km: KeyMomentDef, s: Situation | undefined): KmText {
  let title: string | undefined, story: string | undefined;
  const labels: Record<string, string> = {}, hints: Record<string, string> = {};
  for (const v of s ? km.variants ?? [] : []) {
    if (!matches(v.when, s!)) continue;
    title ??= v.title;
    story ??= v.story;
    for (const [id, o] of Object.entries(v.options ?? {})) {
      if (o.label !== undefined && labels[id] === undefined) labels[id] = o.label;
      if (o.hint !== undefined && hints[id] === undefined) hints[id] = o.hint;
    }
  }
  const opt = (id: string) => km.options.find((o) => o.id === id);
  return {
    title: title ?? km.title,
    story: story ?? km.story,
    label: (id) => (id === 'custom' ? '自己的办法' : labels[id] ?? opt(id)?.label ?? id),
    hint: (id) => hints[id] ?? opt(id)?.hint,
  };
}

// ---------- Event titles ----------

/** Event card titles that read differently in some situations (`id` = the card id, e.g. a risk id). */
export const EVENT_TITLE_VARIANTS: { id: string; when: TextWhen; title: string }[] = [
  { id: 'headhunter', when: { jobKinds: ['civil', 'contract'] }, title: '有企业来挖人' },
  { id: 'layoff', when: { jobKinds: ['civil'] }, title: '岗位调整' },
  { id: 'layoff', when: { jobKinds: ['contract'] }, title: '编外岗位缩减' },
  { id: 'layoff', when: { kinds: ['custom.startup.1'] }, title: '生意停了' },
  { id: 'promotion', when: { jobKinds: ['civil', 'contract'] }, title: '有提拔机会' },
  { id: 'side_income', when: { states: [...OUT_STATES] }, title: '兼职机会' },
  { id: 'reemployed', when: { kinds: ['study.civil'], jobKinds: ['civil'] }, title: '正式报到上班' },
  { id: 'job_start', when: { kinds: ['study.civil'], jobKinds: ['civil'] }, title: '正式报到上班' },
  { id: 'job_start', when: { jobKinds: ['contract'] }, title: '开始做编外' },
  { id: 'reemployed', when: { jobKinds: ['contract'] }, title: '开始做编外' },
  { id: 'reemployed', when: { packs: ['study'] }, title: '找到工作了' },
  { id: 'reemployed', when: { kinds: ['custom.abroad.1', 'custom.reskill.1', 'custom.gap.1'] }, title: '找到工作了' },
];

/** The title of event card `ev` as it reads in situation `s`. `reemployed` cards read "找到工作了" for a first job. */
export function eventTitle(ev: Pick<EventCard, 'id' | 'title'>, s: Situation | undefined): string {
  if (!s) return ev.title;
  for (const v of EVENT_TITLE_VARIANTS) {
    if (v.id !== ev.id || !matches(v.when, s)) continue;
    if (v.id === 'reemployed' && v.title === '找到工作了' && s.hadJob) continue;
    return v.title;
  }
  return ev.title;
}

// ---------- Status and hour summaries ----------

/** Short status under the world's name. */
export const STATE_LABEL: Record<LifeState, string> = {
  working: '在职', searching: '找工作中', resting: '休息中·没收入', building: '起步中·还没收入',
  undergrad: '在读本科', prep_postgrad: '考研备考中', sitting_postgrad: '考研·上考场', wait_postgrad: '考研·等出分', retest_postgrad: '考研·准备复试',
  prep_civil: '考公备考中', wait_civil: '考公·等成绩', interview_civil: '考公·准备面试', admitted: '已上岸·等开学', onboarding: '已上岸·等报到',
  enrolled: '读研中', studying: '学习中·没收入', waiting: '空窗过渡中',
};
export const STATE_LABEL_VARIANTS: { when: TextWhen; label: string }[] = [
  { when: { kinds: ['custom.abroad.1'], states: ['studying'] }, label: '海外留学中' },
  { when: { kinds: ['custom.reskill.1'], states: ['studying'] }, label: '脱产学习中' },
  { when: { kinds: ['custom.startup.1'], states: ['working'] }, label: '自己创业中' },
];
export function stateLabel(s: Situation): string {
  return STATE_LABEL_VARIANTS.find((v) => matches(v.when, s))?.label ?? STATE_LABEL[s.state];
}

/** The time tile's small line for month `rec`: work and commute while working, study hours while studying. */
export function timeTileLine(rec: MonthRecord): string {
  if (rec.workHours > 0 || rec.commuteHours > 0) return `工作 ${Math.round(rec.workHours)} · 通勤 ${Math.round(rec.commuteHours)} 小时`;
  if (rec.studyHours > 0) return `学习 ${Math.round(rec.studyHours)} 小时`;
  return rec.searching ? '在找工作' : '这个月没上班';
}

export type YearHours =
  | { kind: 'work'; work: number; commute: number; monthsOut: number }
  | { kind: 'study'; study: number }
  | { kind: 'out'; free: number };

/** What a stretch of months (e.g. the past year) was mostly spent on, with weekly averages over those months only. */
export function yearHours(months: readonly MonthRecord[]): YearHours {
  const atWork = months.filter((m) => m.employed || m.workHours > 0);
  const studying = months.filter((m) => !m.employed && m.workHours === 0 && m.studyHours > 0);
  const avg = (ms: readonly MonthRecord[], f: (m: MonthRecord) => number) => (ms.length ? ms.reduce((s, m) => s + f(m), 0) / ms.length : 0);
  if (atWork.length && atWork.length * 2 >= months.length) {
    return { kind: 'work', work: avg(atWork, (m) => m.workHours), commute: avg(atWork, (m) => m.commuteHours), monthsOut: months.length - atWork.length };
  }
  if (studying.length >= atWork.length && studying.length) return { kind: 'study', study: avg(studying, (m) => m.studyHours) };
  return { kind: 'out', free: avg(months, (m) => m.freeHours) };
}
