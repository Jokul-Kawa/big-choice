// Pack 2: 考研 / 考公 / 直接工作 (manual 7.5). Pure data except the scenario builder at the bottom.
// Probabilities and effect sizes are assumptions unless the locale table says otherwise (shown on card backs).
// Exam tracks live on the worlds (built below); key-moment options refer to them by id ('postgrad', 'civil')
// and to salary levels by name ('bachelor', 'grad', 'civil'), so the options stay plain data.
import type { EffectBlock, EmotionItem, ExamTrack, KeyMomentDef, Num, Risk, Scenario, Session, Style, TimeItem, World } from '../../engine/types.ts';
import {
  CIVIL_PAY, COMMUTE_MIN, EXAM_PASS, FAMILY_SUPPORT, FRESH_GRAD_PAY, GRAD_SCHOOL, LIVING, MASTER_PREMIUM, PREP_COST,
  RENT_DEDUCTION, RENT_SHARED_ROOM, SAVINGS_BY_AGE, SI_DEFAULT, STUDENT_LIVING, TRAIT_DEFAULTS,
  type FamilySupport, type Ranged, type Tier,
} from '../locale-cn.ts';
import { jobRisks } from './job.ts';

export const STUDY_PACK_VERSION = 'study-0.1';
export const STUDY_HORIZON = 84;

const n = (value: number, min?: number, max?: number): Num => ({ value, min, max, source: 'template' });
const toWork = (months: Num = n(3, 1, 6)): Extract<EffectBlock, { kind: 'job' }> => ({ kind: 'job', action: 'search', salaryRef: 'bachelor', months, salaryMultiplier: n(0.95, 0.85, 1.05), jobKind: 'private', workHoursPerWeek: n(48, 44, 55) });

// ---------- Key moments ----------

export const STUDY_KEY_MOMENTS: Record<string, KeyMomentDef> = {
  S1: {
    id: 'S1', pack: 'study', title: '考研没上岸', icon: 'book', heavy: true, priority: 10,
    story: '查分那天手一直在抖。差一点，但差一点也是没过。', trigger: { kind: 'exam' }, allowCustom: true,
    options: [
      { id: 'retake', label: '再考一次', hint: '再备考一年：每周学 35 小时左右、再花一笔报班钱，没有收入；下次考上的机会高一成（最多考 3 次，满 3 次自动改去找工作）', riskLevel: 'high', tags: ['retake'],
        effects: [{ kind: 'exam', track: 'postgrad', action: 'retake', probMult: 1.1 }] },
      { id: 'adjust', label: '调剂', hint: '四成机会调剂成功（学校差一点，毕业工资约少10%）；没成就去找工作', riskLevel: 'mid', tags: ['adjust'], onlyStage: 'interview',
        effects: [{ kind: 'chance', prob: 0.4,
          then: [{ kind: 'exam', track: 'postgrad', action: 'admit' }, { kind: 'salaryRef', ref: 'grad', multiplier: 0.9 }],
          else: [toWork()] }] },
      { id: 'work', label: '去工作', hint: '开始找工作：一般3个月左右（1–6个月），本科起薪', riskLevel: 'low', tags: ['to_work'], effects: [toWork()] },
    ],
    auto: { cautious: [{ pick: 'work' }], balanced: [{ pick: 'adjust' }], bold: [{ when: { runwayGte: 2 }, pick: 'retake' }, { pick: 'adjust' }] },
    // D58: the same card opens after a failed 复试, where there is no 查分.
    variants: [{ when: { stages: ['interview'] }, title: '复试没过', story: '复试结束，拟录取名单上没有你的名字。差一点。' }],
  },
  S2: {
    id: 'S2', pack: 'study', title: '笔试没进面', icon: 'paper', heavy: true, priority: 10,
    story: '岗位表上那一行，竞争比写得清清楚楚。这次没进面。', trigger: { kind: 'exam' }, allowCustom: true,
    options: [
      { id: 'retry', label: '明年再考', hint: '再备考一年：每周学 30 小时左右、再报个班，没有收入；下次进面机会高一成（最多考 3 次）', riskLevel: 'high', tags: ['retake'],
        effects: [{ kind: 'exam', track: 'civil', action: 'retake', probMult: 1.1 }] },
      { id: 'private', label: '去企业', hint: '开始找工作：一般3个月左右，本科起薪，没有编制', riskLevel: 'mid', tags: ['to_work'], effects: [toWork()] },
      { id: 'contract', label: '先去做编外', hint: '2个月后上岗（合同制，不占编制），工资约为公务员的70%–90%，不太会被裁', riskLevel: 'low', tags: ['contract'],
        effects: [{ kind: 'job', action: 'start', startDelay: 2, salaryRef: 'civil', salaryMultiplier: n(0.8, 0.7, 0.9), jobKind: 'contract', workHoursPerWeek: n(44, 40, 48) },
          { kind: 'riskScale', riskId: 'layoff', factor: 0.4 }] },
    ],
    auto: { cautious: [{ pick: 'contract' }], balanced: [{ pick: 'private' }], bold: [{ when: { runwayGte: 2 }, pick: 'retry' }, { pick: 'private' }] },
  },
  S3: {
    id: 'S3', pack: 'study', title: '面试没过', icon: 'chair', heavy: true, priority: 9,
    story: '进了面试，坐在考生席上，最后差了零点几分。', trigger: { kind: 'exam' }, allowCustom: true,
    options: [], // filled from S2 below (same options, manual 7.5)
    auto: { cautious: [], balanced: [], bold: [] },
  },
  S4: {
    id: 'S4', pack: 'study', title: '实习邀请', icon: 'badge', priority: 5,
    story: '师兄内推了一个实习，导师没明说反对。', trigger: { kind: 'risk', riskId: 'internship' }, allowCustom: true,
    options: [
      { id: 'take', label: '去实习', hint: '接下来 3 个月每周多忙 20 小时，每月有 ¥3000 实习工资，毕业起薪约 +5%', riskLevel: 'mid', tags: ['internship'],
        effects: [{ kind: 'hours', timeKind: 'other', deltaPerWeek: n(20), months: 3 }, { kind: 'income', monthlyAmount: n(3000, 2000, 4500), months: 3 },
          { kind: 'salaryRef', ref: 'grad', multiplier: 1.05 }, { kind: 'moodShock', value: 1 }] },
      { id: 'focus', label: '专心读书', hint: '什么都不变', riskLevel: 'low', effects: [] },
    ],
    auto: { cautious: [{ when: { freeHoursGte: 20 }, pick: 'take' }, { pick: 'focus' }], balanced: [{ pick: 'take' }], bold: [{ pick: 'take' }] },
  },
  S5: {
    id: 'S5', pack: 'study', title: '毕业论文亮红灯', icon: 'storm', heavy: true, priority: 6,
    story: '导师的消息只有一句："来我办公室一趟。"', trigger: { kind: 'risk', riskId: 'thesis_trouble' }, allowCustom: true,
    options: [
      { id: 'switch', label: '换导师', hint: '心情先低落一阵；有三成可能因此延毕半年', riskLevel: 'mid',
        effects: [{ kind: 'moodShock', value: -2 }, { kind: 'chance', prob: 0.3, then: [{ kind: 'exam', track: 'postgrad', action: 'extend', months: 6 }] }] },
      { id: 'push', label: '硬扛', hint: '按时毕业，但接下来一年压力很大', riskLevel: 'low',
        effects: [{ kind: 'emotionItem', tag: 'workload', name: '论文压力', score: n(-3), residual: 0.4, halfLifeMonths: 4, months: 12 }] },
      { id: 'delay', label: '延毕半年', hint: '多读半年（多交半年学费、晚半年工作），心情松一口气', riskLevel: 'high',
        effects: [{ kind: 'exam', track: 'postgrad', action: 'extend', months: 6 }, { kind: 'moodShock', value: 1 }] },
    ],
    auto: { cautious: [{ pick: 'push' }], balanced: [{ pick: 'switch' }], bold: [{ pick: 'switch' }] },
  },
  S6: {
    id: 'S6', pack: 'study', title: '读研中途收到转正邀请', icon: 'mail', priority: 5,
    story: '实习公司说：别读了，现在就来，给你转正。', trigger: { kind: 'risk', riskId: 'offer_mid_degree' }, allowCustom: true,
    options: [
      { id: 'leave', label: '退学去上班', hint: '马上入职，工资约为本科起薪的100%–125%，但没有硕士学历', riskLevel: 'high', tags: ['job_change'],
        effects: [{ kind: 'exam', track: 'postgrad', action: 'withdraw' },
          { kind: 'job', action: 'start', salaryRef: 'bachelor', salaryMultiplier: n(1.1, 1.0, 1.25), probationMonths: 3, jobKind: 'private', workHoursPerWeek: n(50, 44, 58) }] },
      { id: 'decline', label: '婉拒', hint: '什么都不变，继续读', riskLevel: 'low', tags: ['declined_offer'], effects: [] },
      { id: 'defer', label: '约定毕业再去', hint: '一半机会能把岗位留到毕业，毕业起薪 +5%', riskLevel: 'mid',
        effects: [{ kind: 'chance', prob: 0.5, then: [{ kind: 'salaryRef', ref: 'grad', multiplier: 1.05 }], else: [{ kind: 'moodShock', value: -1 }] }] },
    ],
    auto: { cautious: [{ pick: 'decline' }], balanced: [{ pick: 'defer' }], bold: [{ pick: 'leave' }] },
  },
  S7: {
    id: 'S7', pack: 'study', title: '这是我想要的吗？', icon: 'compass', priority: 7,
    story: '两年过去了。同学群里有人上岸、有人升职、有人在换城市。你呢？', trigger: { kind: 'checkin', month: 24 }, allowCustom: true,
    options: [
      { id: 'keep', label: '继续', hint: '什么都不变', riskLevel: 'low', effects: [] },
      { id: 'switch', label: '换条路', hint: '去找一份企业的工作：约2个月找到（1–4个月），工资按本科起薪算', riskLevel: 'high', tags: ['switched_track', 'job_change'], onlyIf: 'not_employed',
        effects: [{ kind: 'exam', track: 'postgrad', action: 'withdraw' }, { kind: 'exam', track: 'civil', action: 'withdraw' },
          { ...toWork(n(2, 1, 4)), clearRiskScale: ['layoff'] }] },
      { id: 'switch_job', label: '换份工作', hint: '换到另一家企业：约2个月找到（1–4个月），工资按当前水平上下浮动（90%–115%）', riskLevel: 'high', tags: ['switched_track', 'job_change'], onlyIf: 'employed',
        effects: [{ kind: 'job', action: 'search', months: n(2, 1, 4), salaryMultiplier: n(1.02, 0.9, 1.15), jobKind: 'private', workHoursPerWeek: n(48, 44, 55), clearRiskScale: ['layoff'] }] },
      { id: 'side', label: '给自己加个小目标', hint: '接下来一年每周多学5小时（考个证、学门技能），工作以后工资约 +3%', riskLevel: 'mid',
        effects: [{ kind: 'hours', timeKind: 'learning', deltaPerWeek: n(5), months: 12 }, { kind: 'salary', multiplier: n(1.03) },
          { kind: 'salaryRef', ref: 'bachelor', multiplier: 1.03 }, { kind: 'salaryRef', ref: 'grad', multiplier: 1.03 }, { kind: 'salaryRef', ref: 'civil', multiplier: 1.03 },
          { kind: 'emotionItem', tag: 'learning', name: '小目标', score: n(1), months: 12 }] },
    ],
    auto: {
      cautious: [{ pick: 'keep' }],
      balanced: [{ when: { moodStatGte: 40 }, pick: 'keep' }, { pick: 'side' }],
      bold: [{ when: { moodStatLt: 40 }, pick: 'switch_job' }, { when: { moodStatLt: 40 }, pick: 'switch' }, { pick: 'side' }],
    },
    // D58: the card used to list both cases ("还在考试/读书的：…；已经在工作的：…"); now it says the one that applies.
    variants: [
      { when: { states: ['working'], jobKinds: ['civil'] }, options: { switch_job: { label: '离开体制', hint: '辞职去企业：约2个月找到工作（1–4个月），工资按当前水平上下浮动（90%–115%）' } } },
      { when: { states: ['prep_postgrad', 'sitting_postgrad', 'wait_postgrad', 'retest_postgrad'] }, options: { switch: { label: '不考研了', hint: '不考了，去找工作：约2个月找到（1–4个月），本科起薪' } } },
      { when: { states: ['prep_civil', 'wait_civil', 'interview_civil'] }, options: { switch: { label: '不考公了', hint: '不考了，去企业找工作：约2个月找到（1–4个月），本科起薪' } } },
      { when: { states: ['enrolled'] }, options: { switch: { label: '退学去工作', hint: '退学去找工作：约2个月找到（1–4个月），没有硕士学历，按本科起薪' } } },
      { when: { states: ['admitted'] }, options: { switch: { label: '不读研了', hint: '放弃入学，去找工作：约2个月找到（1–4个月），本科起薪' } } },
      { when: { states: ['onboarding'] }, options: { switch: { label: '不去报到了', hint: '放弃这个岗位，去企业找工作：约2个月找到（1–4个月），本科起薪' } } },
      { when: { states: ['searching', 'waiting', 'undergrad'] }, options: { switch: { label: '换个方向找', hint: '换个方向找工作：约2个月找到（1–4个月），本科起薪' } } },
      { when: { states: ['working'] }, options: { side: { hint: '接下来一年每周多学5小时（考证/学技能），以后工资约 +3%' } } },
      { when: { states: ['prep_postgrad', 'prep_civil', 'retest_postgrad', 'interview_civil'] }, options: { side: { hint: '接下来一年每周再多学5小时（考个证），工作以后工资约 +3%' } } },
    ],
  },
  S8: {
    id: 'S8', pack: 'study', title: '家里让回老家', icon: 'home', priority: 4,
    story: '妈妈在电话里说："回来吧，考个编，离家近。"', trigger: { kind: 'risk', riskId: 'family_home' }, requires: ['employed'], allowCustom: true,
    options: [
      { id: 'go_home', label: '回老家', hint: '回家住、不交房租，工资约为现在的80%，离家人近', riskLevel: 'high', tags: ['moved_city'],
        effects: [{ kind: 'expense', ofItem: 'rent', monthlyDelta: n(-1), category: 'rent' }, { kind: 'salary', multiplier: n(0.8) },
          { kind: 'emotionItem', tag: 'family_proximity', name: '离家人更近', score: n(2) }] },
      { id: 'stay', label: '留下', hint: '什么都不变，心里有点愧疚', riskLevel: 'mid', effects: [{ kind: 'moodShock', value: -1 }] },
      { id: 'visit', label: '多回家看看', hint: '每月多花约¥600路费', riskLevel: 'low', effects: [{ kind: 'expense', monthlyDelta: n(600), category: 'event' }] },
    ],
    auto: { cautious: [{ pick: 'visit' }], balanced: [{ pick: 'visit' }], bold: [{ pick: 'stay' }] },
    variants: [{ when: { jobKinds: ['civil'] }, story: '妈妈在电话里说："能不能调回老家？离家近。"',
      options: { go_home: { hint: '想办法调回老家：回家住、不交房租，工资约为现在的80%，离家人近' } } }],
  },
  S9: {
    id: 'S9', pack: 'study', title: '毕业求职季', icon: 'briefcase', priority: 8,
    story: '学士服还了，简历改到第8版。', trigger: { kind: 'checkin', month: 0 }, allowCustom: true,
    options: [
      { id: 'first', label: '先找个班上', hint: '1–2 个月内上班，工资略低（约为应届平均起薪的 85%–100%）', riskLevel: 'low',
        effects: [{ kind: 'job', action: 'search', salaryRef: 'grad', months: n(1, 1, 2), salaryMultiplier: n(0.92, 0.85, 1.0), jobKind: 'private' }] },
      { id: 'gap', label: '先歇一下', hint: '先玩2个月再找，心情好一点；找工作一般3个月左右', riskLevel: 'mid',
        effects: [{ kind: 'moodShock', value: 2 }, { kind: 'job', action: 'search', salaryRef: 'grad', startDelay: 2, months: n(3, 2, 6), salaryMultiplier: n(1), jobKind: 'private' }] },
      { id: 'hold', label: '慢慢挑', hint: '多找几个月（2–7 个月），工资可能高一些（约为平均起薪的 95%–120%）', riskLevel: 'high',
        effects: [{ kind: 'job', action: 'search', salaryRef: 'grad', months: n(4, 2, 7), salaryMultiplier: n(1.08, 0.95, 1.2), jobKind: 'private' }] },
    ],
    auto: { cautious: [{ pick: 'first' }], balanced: [{ when: { runwayGte: 6 }, pick: 'hold' }, { pick: 'first' }], bold: [{ pick: 'hold' }] },
    variants: [{ when: { kinds: ['study.postgrad'] }, story: '硕士服还了，简历改到第8版。' }],
  },
};
STUDY_KEY_MOMENTS.S3.options = STUDY_KEY_MOMENTS.S2.options;
STUDY_KEY_MOMENTS.S3.auto = STUDY_KEY_MOMENTS.S2.auto;

// ---------- Risks ----------

const assumption = (label: string) => ({ kind: 'assumption' as const, label });

export function studyRisks(gradT: number, includePostgradRisks = true): Risk[] {
  // Don't ask full-time undergraduates living on family allowance to cover ¥30k–80k family bills; start after graduation (Q56).
  const risks: Risk[] = jobRisks(['other'], true, 0)
    .filter((r) => r.id !== 'partner_move')
    .map((r) => (r.id === 'family_need' ? { ...r, fromMonth: Math.max(1, gradT + 1), amount: n(18000, 6000, 45000) } : r));
  if (includePostgradRisks) {
    risks.push(
      { id: 'internship', catalogId: 'internship', name: '实习邀请', probPerYear: n(0.25), requiresFlag: 'studying', cooldownMonths: 9, effects: [], keyMoment: 'S4',
        severity: {}, card: { title: '实习邀请', kind: 'boost' }, baseRate: assumption('读研期间约 25%（估算）') },
      { id: 'thesis_trouble', catalogId: 'thesis_trouble', name: '毕业论文亮红灯', probPerYear: n(0.1), requiresFlag: 'studying', maxOccurrences: 1, effects: [{ kind: 'moodShock', value: -2 }],
        keyMoment: 'S5', severity: {}, card: { title: '毕业论文亮红灯', kind: 'risk' }, baseRate: assumption('读研期间约 10%（估算）') },
      { id: 'offer_mid_degree', catalogId: 'offer_mid_degree', name: '读研中途转正邀请', probPerYear: n(0.08), requiresFlag: 'studying', maxOccurrences: 1, effects: [],
        keyMoment: 'S6', severity: {}, card: { title: '读研中途收到转正邀请', kind: 'boost' }, baseRate: assumption('读研期间约 8%（估算）') },
      { id: 'scholarship', catalogId: 'scholarship', name: '奖学金', probPerYear: n(0.2), requiresFlag: 'studying', cooldownMonths: 10, amount: n(7000, 5000, 10000),
        effects: [{ kind: 'cash', eventFactor: 1 }, { kind: 'moodShock', value: 2 }], severity: {}, card: { title: '拿到奖学金', kind: 'boost' }, baseRate: assumption('读研期间约 20%（估算）') },
      { id: 'part_time', catalogId: 'part_time', name: '兼职', probPerYear: n(0.2), requiresFlag: 'studying', cooldownMonths: 6, durationMonths: 3,
        effects: [{ kind: 'income', monthlyAmount: n(1500, 1000, 2000), months: 3 }, { kind: 'hours', timeKind: 'other', deltaPerWeek: n(8), months: 3 }], severity: {},
        card: { title: '找了份兼职', kind: 'boost' }, baseRate: assumption('读研期间约 20%（估算）') },
    );
  }
  risks.push(
    { id: 'family_home', catalogId: 'family_home', name: '家里让回老家', probPerYear: n(0.08), requiresEmployed: true, maxOccurrences: 1, effects: [],
      keyMoment: 'S8', severity: {}, card: { title: '家里让回老家', kind: 'neutral' }, baseRate: assumption('约 8%（估算）') },
  );
  if (gradT >= 1) {
    risks.push({ id: 'grad_trip', catalogId: 'grad_trip', name: '毕业旅行', probPerYear: n(0.5), windowMonths: [Math.max(1, gradT - 1), gradT], maxOccurrences: 1,
      amount: n(3000, 1500, 5000), effects: [{ kind: 'cash', eventFactor: -1 }, { kind: 'moodShock', value: 2 }], severity: {},
      card: { title: '毕业旅行', kind: 'neutral' }, baseRate: assumption('毕业前后约 50%（估算）') });
  }
  return risks;
}

// ---------- Scenario builder ----------

export type StudyStage = 'junior' | 'senior' | 'graduated';
export const STAGE_LABEL: Record<StudyStage, string> = { junior: '大三', senior: '大四', graduated: '已毕业' };
export const STUDY_KIND_LABEL = { postgrad: '考研', civil: '考公', work: '直接工作' } as const;

export interface StudyWorldInput { id: string; name: string; kind: 'postgrad' | 'civil' | 'work' }
export interface StudyScenarioInput {
  id: string;
  title: string;
  sentence: string;
  stage: StudyStage;
  family: FamilySupport;
  cityTier: 1 | 2 | 3 | 4;
  style: Style;
  session: Session;
  masterSeed: number;
  startCalendarMonth: number;
  worlds: StudyWorldInput[];
  now: string;
}

const tt = (r: Ranged, factor = 1): Num => ({ value: Math.round(r.value * factor * 100) / 100, min: Math.round(r.min * factor * 100) / 100, max: Math.round(r.max * factor * 100) / 100, source: 'typical_table', note: `${r.status}: ${r.note}` });
const calOf = (start: number, t: number) => ((start - 1 + t - 1) % 12) + 1;
function firstMonth(start: number, cal: number, from: number): number {
  for (let t = from; t < from + 12; t++) if (calOf(start, t) === cal) return t;
  return from;
}

/** Key months for a stage: bachelor graduation (June) and the December exam month of the first attempt. */
export function studyTimeline(stage: StudyStage, startCalendarMonth: number): { gradT: number; examDec: number } {
  if (stage === 'graduated') return { gradT: 0, examDec: firstMonth(startCalendarMonth, 12, 4) };
  let gradT = firstMonth(startCalendarMonth, 6, 1);
  if (stage === 'junior') gradT += 12;
  let examDec = gradT - 6; // the December before graduation (应届)
  while (examDec < 2) examDec += 12; // too late for this year's exam: sit next year as a graduate
  return { gradT, examDec };
}

export function buildStudyScenario(inp: StudyScenarioInput): Scenario {
  const tier = inp.cityTier as Tier;
  const H = STUDY_HORIZON;
  const { gradT, examDec } = studyTimeline(inp.stage, inp.startCalendarMonth);
  const fresh = tt(FRESH_GRAD_PAY[tier]);
  const master: Num = { ...tt(FRESH_GRAD_PAY[tier], MASTER_PREMIUM.value), source: 'derived', note: '按本科起薪加硕士学历加成推算' };
  const civil = tt(CIVIL_PAY[tier]);
  const living = tt(LIVING[tier]);
  const studentLiving = STUDENT_LIVING[tier];
  const rent = tt(RENT_SHARED_ROOM[tier]); // fresh graduates usually share a flat
  const allowance = Math.round(FAMILY_SUPPORT[inp.family].factor * STUDENT_LIVING[tier].value / 100) * 100;
  const studyMonths = GRAD_SCHOOL.months.value;
  const d = TRAIT_DEFAULTS.other;

  const worlds: World[] = inp.worlds.map((wi, i) => {
    const isPost = wi.kind === 'postgrad', isCivil = wi.kind === 'civil';
    const studentUntil = Math.max(0, gradT);
    const expenses: World['expenses'] = [
      { id: 'living', name: '生活费', amount: living, frequency: 'monthly', start: studentUntil + 1, growthPctPerYear: n(0.01), category: 'living', discretionary: true },
      { id: 'rent', name: '房租', amount: rent, frequency: 'monthly', start: studentUntil + 1, growthPctPerYear: n(0, -0.03, 0.03), category: 'rent' },
    ];
    if (studentUntil >= 1) expenses.push({ id: 'student_living', name: '学生生活费', amount: tt(studentLiving), frequency: 'monthly', start: 1, end: studentUntil, category: 'living', discretionary: true });
    const incomes: World['incomes'] = [];
    // Family allowance while studying or preparing (not while working); the band is the player's own answer.
    if (allowance > 0) incomes.push({ id: 'allowance', name: '家里给的生活费', amount: { value: allowance, source: 'user', note: `你选的：${FAMILY_SUPPORT[inp.family].label}` },
      frequency: 'monthly', start: 1, category: 'other_income', whileOut: true });
    const timeItems: TimeItem[] = [];
    if (studentUntil >= 1) timeItems.push({ id: 'classes', name: '上课', hoursPerWeek: n(15, 8, 22), kind: 'learning', start: 1, end: studentUntil });
    const emotions: EmotionItem[] = [];
    const exams: ExamTrack[] = [];
    const prepEnd = isPost ? examDec : examDec - 1;
    if (isPost || isCivil) {
      const prepCost = tt(isPost ? PREP_COST.postgrad : PREP_COST.civil);
      expenses.push({ id: 'prep', name: '报班和资料', amount: prepCost, frequency: 'once', start: 1, category: 'tuition' });
      timeItems.push({ id: 'prep', name: '备考', hoursPerWeek: n(isPost ? 30 : 25, 15, 45), kind: 'learning', start: 1, end: Math.max(1, prepEnd) });
      emotions.push({ id: `${wi.id}:prep`, name: '备考压力', tag: 'workload', score: n(-2), residual: 0.6, halfLifeMonths: 6, start: 1, end: Math.max(1, prepEnd + 2) });
      const prepBlocks: EffectBlock[] = [
        { kind: 'cash', amount: { ...prepCost, value: -prepCost.value, min: -(prepCost.max ?? prepCost.value), max: -(prepCost.min ?? prepCost.value) }, category: 'tuition' },
        { kind: 'hours', timeKind: 'learning', deltaPerWeek: n(isPost ? 35 : 30, 20, 45) },
        { kind: 'emotionItem', tag: 'workload', name: '再战压力', score: n(-2.5), residual: 0.6, halfLifeMonths: 6 },
        { kind: 'moodShock', value: -1 },
      ];
      if (isPost) {
        const enrolDelay = 5; // April result → September enrolment
        const tuition = GRAD_SCHOOL.tuitionPerYear.value / 12;
        exams.push({
          id: 'postgrad', kind: 'postgrad', firstMonth: examDec + 2, retakeGap: 12, maxAttempts: 3, prepBlocks,
          baseRate: { kind: 'assumption', label: `初试约 ${Math.round(EXAM_PASS.postgradWritten.value * 100)}%，复试约 ${Math.round(EXAM_PASS.postgradInterview.value * 100)}%，均为估算` },
          stages: [
            { id: 'written', name: '考研初试', offset: 0, passProb: tt(EXAM_PASS.postgradWritten), failKeyMoment: 'S1', onPass: [{ kind: 'moodShock', value: 2 }], onFail: [{ kind: 'moodShock', value: -4 }] },
            { id: 'interview', name: '考研复试', offset: 2, passProb: tt(EXAM_PASS.postgradInterview), failKeyMoment: 'S1', onFail: [{ kind: 'moodShock', value: -4 }] },
          ],
          onPass: [
            { kind: 'moodShock', value: 5 },
            { kind: 'tag', tag: 'enrolled' },
            { kind: 'flag', flag: 'studying', on: true, startDelay: enrolDelay, months: studyMonths },
            { kind: 'expense', monthlyDelta: n(Math.round(tuition)), startDelay: enrolDelay, months: studyMonths, category: 'tuition' },
            { kind: 'income', monthlyAmount: tt(GRAD_SCHOOL.stipendMonthly), startDelay: enrolDelay, months: studyMonths },
            { kind: 'expense', ofItem: 'rent', monthlyDelta: n(-0.9), startDelay: enrolDelay, months: studyMonths, category: 'rent' }, // dorm instead of a flat
            { kind: 'expense', ofItem: 'living', monthlyDelta: n(-(1 - studentLiving.value / living.value)), startDelay: enrolDelay, months: studyMonths, category: 'living' },
            { kind: 'hours', timeKind: 'learning', deltaPerWeek: n(40, 30, 50), startDelay: enrolDelay, months: studyMonths },
            { kind: 'emotionItem', tag: 'learning', name: '读研新鲜感', score: n(2), months: 12 },
            { kind: 'keyMoment', id: 'S9', delay: enrolDelay + studyMonths },
          ],
        });
      } else {
        exams.push({
          id: 'civil', kind: 'civil_service', firstMonth: examDec + 1, retakeGap: 12, maxAttempts: 3, prepBlocks,
          baseRate: { kind: 'assumption', label: `进面约 ${Math.round(EXAM_PASS.civilWritten.value * 100)}%，面试约 ${Math.round(EXAM_PASS.civilInterview.value * 100)}%，均为估算` },
          stages: [
            { id: 'written', name: '公考笔试', offset: 0, passProb: tt(EXAM_PASS.civilWritten), failKeyMoment: 'S2', onPass: [{ kind: 'moodShock', value: 3 }], onFail: [{ kind: 'moodShock', value: -3 }] },
            { id: 'interview', name: '公考面试', offset: 2, passProb: tt(EXAM_PASS.civilInterview), failKeyMoment: 'S3', onFail: [{ kind: 'moodShock', value: -4 }] },
          ],
          onPass: [
            { kind: 'moodShock', value: 6 },
            { kind: 'job', action: 'start', startDelay: Math.max(4, gradT + 1 - (examDec + 3)), salaryRef: 'civil', probationMonths: 12, jobKind: 'civil', workHoursPerWeek: n(42, 40, 48) },
            { kind: 'riskScale', riskId: 'layoff', factor: 0.15 },
            { kind: 'emotionItem', tag: 'security', name: '上岸了', score: n(2), residual: 0.5, halfLifeMonths: 12 },
          ],
        });
      }
    }
    const keyMoments = ['KS2', 'S7'];
    const checkinMonths: Record<string, number> = {};
    if (wi.kind === 'work') { keyMoments.push('S9'); checkinMonths.S9 = Math.max(1, gradT); }
    return {
      id: wi.id, name: wi.name, color: ['a', 'b', 'c'][i] ?? 'a',
      traits: wi.kind === 'work' ? ['work_now'] : isCivil ? ['state_job', 'exam_civil'] : ['exam_postgrad'],
      employment: {
        grossMonthly: isPost ? master : isCivil ? civil : fresh,
        monthsPerYear: n(d.mpy[1], d.mpy[0], d.mpy[2]),
        bonusMonth: 2,
        raisePctPerYear: n(d.raise[1], d.raise[0], d.raise[2]),
        raiseMonth: 4,
        workHoursPerWeek: { value: d.hours[1], min: d.hours[0], max: d.hours[2], source: 'typical_table', note: d.note },
        commuteMinutesOneWay: tt(COMMUTE_MIN[tier]),
        workDaysPerWeek: 5,
        commuteCostMonthly: n(Math.round(COMMUTE_MIN[tier].value * 12)),
        tenureMonths: 0,
        probationMonths: 0,
        startsOut: true,
        siRates: SI_DEFAULT,
        employerHousingFundRate: SI_DEFAULT.housingFund,
        specialDeductionsMonthly: RENT_DEDUCTION[tier],
        bonusTaxMode: 'separate',
      },
      incomes, expenses, timeItems, emotions,
      risks: studyRisks(gradT, isPost),
      keyMoments,
      checkinMonths,
      availableFrom: gradT >= 1 ? gradT + 1 : 0,
      salaryRefs: { bachelor: fresh, grad: isPost ? master : fresh, civil: { ...civil, note: civil.note } },
      exams,
    };
  });
  return {
    id: inp.id, schemaVersion: 1, createdAt: inp.now, updatedAt: inp.now,
    title: inp.title, sentence: inp.sentence, pack: 'study', packVersion: STUDY_PACK_VERSION,
    locale: 'cn', localeVersion: 'cn-2026.11', currency: 'CNY',
    startCalendarMonth: inp.startCalendarMonth, horizonMonths: H, masterSeed: inp.masterSeed, runs: 500,
    style: inp.style, session: inp.session,
    profile: { ageBand: inp.stage === 'graduated' ? '22-25' : '18-21', cityTier: tier },
    baseline: {
      savings: { ...tt(SAVINGS_BY_AGE[inp.stage === 'graduated' ? '22-25' : '18-21']) },
      sleepHoursPerWeek: 56, choreHoursPerWeek: 10, moodBaseline: 0,
      cashYield: { value: 0.015, source: 'research_default', note: '活期/稳健理财年化估算' },
      debtRate: 0, // manual Q13: student shortfalls are "borrowed from family" at 0%
    },
    weights: { money: 0.25, time: 0.25, risk: 0.25, emotion: 0.25 },
    plannedEvents: [],
    options: worlds,
  };
}

export const STUDY_DEFAULT_WORLDS: StudyWorldInput[] = [
  { id: 'a', name: '考研', kind: 'postgrad' },
  { id: 'b', name: '考公', kind: 'civil' },
  { id: 'c', name: '直接工作', kind: 'work' },
];
