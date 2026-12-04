// Pack 4: 自定义决定 (manual 7.7, 7.8). The player names 2–3 options and sets a few plain values per option;
// the templates in customTemplates.ts are pre-filled versions. Key moments are plain data; the scenario
// builder is at the bottom. Each option is one Employment (the main income) plus cash, time and emotion
// items, so no engine change is needed:
// - "no income for N months" = Employment.startsOut + a check-in key moment at N + 1 (C3 start / C4 search);
//   outKind says what those months are (rest / study: no work hours or commute; build: one's own thing, hours count),
// - stability = layoff hazard (+ income swings and the C1 "income stopped" card when unstable),
// - feeling = one lasting emotion item.
import type { AgeBand, CashItem, EmotionItem, KeyMomentDef, Num, Risk, Scenario, Session, Style, TimeItem, World } from '../../engine/types.ts';
import {
  BIRTH_COST, CHILD_CARE_HOURS, CHILD_COST, CHILD_DEDUCTION, COMMUTE_MIN, FEELING, FLEX_SI, LIVING, SAVINGS_BANDS, SAVINGS_BY_AGE,
  SI_DEFAULT, STABILITY, TRAIT_DEFAULTS, typicalRent, typicalSalary, type Feeling, type Ranged, type SavingsBand, type Stability, type Tier,
} from '../locale-cn.ts';
import { emotionDefaults, jobRisks } from './job.ts';
import { typicalTakeHome } from './housing.ts';
import type { CustomField, CustomWorldSpec, OutKind, WorldFocus } from './customTemplates.ts';

export const CUSTOM_PACK_VERSION = 'custom-0.1';
const n = (value: number, min?: number, max?: number): Num => ({ value, min, max, source: 'template' });
const assumption = (label: string) => ({ kind: 'assumption' as const, label });

// ---------- Key moments ----------

export const CUSTOM_KEY_MOMENTS: Record<string, KeyMomentDef> = {
  C1: {
    id: 'C1', pack: 'custom', title: '收入断了', icon: 'box', heavy: true, priority: 10,
    story: '收入突然断了：生意周转不开，或者手头彻底没了单子。', trigger: { kind: 'risk', riskId: 'layoff' }, allowCustom: true,
    options: [
      { id: 'back_to_work', label: '回去上班', hint: '开始找份普通工作：一般 3 个月左右（2–6 个月），工资按同龄人常见水平算', riskLevel: 'low', tags: ['job_change'],
        effects: [{ kind: 'job', action: 'search', salaryRef: 'fallback', months: n(3, 2, 6), salaryMultiplier: n(1, 0.85, 1.1) }, { kind: 'moodShock', value: -1 }] },
      { id: 'retry', label: '歇3个月再来一次', hint: '3个月没收入，然后重新开始，收入约为之前的50%–110%', riskLevel: 'high',
        effects: [{ kind: 'job', action: 'start', startDelay: 3, salaryMultiplier: n(0.8, 0.5, 1.1), startCard: '重新开张' }, { kind: 'moodShock', value: -1 }] },
      { id: 'odd_jobs', label: '先接点零活', hint: '1 个月内能有进账，但只有普通上班工资的 60%–80%', riskLevel: 'mid',
        effects: [{ kind: 'job', action: 'search', salaryRef: 'fallback', months: n(1), salaryMultiplier: n(0.7, 0.6, 0.8) },
          { kind: 'emotionItem', tag: 'other', name: '打零工将就', score: n(-1.5), residual: 0.5, halfLifeMonths: 6 }] },
    ],
    auto: {
      cautious: [{ pick: 'back_to_work' }],
      balanced: [{ when: { runwayGte: 9 }, pick: 'retry' }, { pick: 'back_to_work' }],
      bold: [{ when: { runwayGte: 6 }, pick: 'retry' }, { pick: 'odd_jobs' }],
    },
  },
  C3: {
    id: 'C3', pack: 'custom', title: '该开始赚钱了', icon: 'calendar', priority: 8,
    story: '按计划，没收入的起步期总算熬过去了。', trigger: { kind: 'checkin', month: 7 }, allowCustom: true,
    options: [
      { id: 'go', label: '按计划开始', hint: '从这个月起按预期开始进账', riskLevel: 'mid', effects: [{ kind: 'job', action: 'start', startCard: '开始有收入' }] },
      { id: 'wait', label: '再等3个月', hint: '再晚3个月才有收入，这期间照样花钱；心情好一点', riskLevel: 'high',
        effects: [{ kind: 'keyMoment', id: 'C3', delay: 3 }, { kind: 'moodShock', value: 1 }] },
      { id: 'smaller', label: '先少赚点也行', hint: '马上开始，但收入只有计划的50%–90%', riskLevel: 'low',
        effects: [{ kind: 'job', action: 'start', salaryMultiplier: n(0.7, 0.5, 0.9), startCard: '开始有收入' }] },
    ],
    // Background futures follow the plan, so "x of 100" describes the option as written.
    auto: { cautious: [{ pick: 'go' }], balanced: [{ pick: 'go' }], bold: [{ pick: 'go' }] },
    variants: [{ when: { kinds: ['custom.startup.1'] }, title: '该开张了', story: '前期准备做得差不多了，该开张赚钱了。' }],
  },
  C4: {
    id: 'C4', pack: 'custom', title: '该找工作了', icon: 'calendar', priority: 8,
    story: '按计划，休息或读书的日子结束了，要开始找工作。', trigger: { kind: 'checkin', month: 7 }, allowCustom: true,
    options: [
      { id: 'search', label: '开始找工作', hint: '一般 3 个月左右能找到（1–6 个月），薪资大概在预期月薪的 85%–105%', riskLevel: 'mid',
        effects: [{ kind: 'job', action: 'search', months: n(3, 1, 6), salaryMultiplier: n(0.95, 0.85, 1.05) }] },
      { id: 'wait', label: '再歇3个月', hint: '再晚3个月才开始找，这期间照样花钱；心情好一点', riskLevel: 'high',
        effects: [{ kind: 'keyMoment', id: 'C4', delay: 3 }, { kind: 'moodShock', value: 1 }] },
      { id: 'quick', label: '降点要求快点上岗', hint: '1 个月内就能上班，但薪资只有预期月薪的 75%–90%', riskLevel: 'low',
        effects: [{ kind: 'job', action: 'search', months: n(1), salaryMultiplier: n(0.85, 0.75, 0.9) },
          { kind: 'emotionItem', tag: 'other', name: '降薪将就', score: n(-1), residual: 0.5, halfLifeMonths: 6 }] },
    ],
    auto: { cautious: [{ pick: 'search' }], balanced: [{ pick: 'search' }], bold: [{ pick: 'search' }] },
    // D58: one story per situation instead of "休息或读书的日子结束了".
    variants: [
      { when: { kinds: ['custom.abroad.1'] }, story: '一年读完了，该回国找工作了。', options: { wait: { label: '再等3个月' } } },
      { when: { kinds: ['custom.reskill.1'] }, story: '课学完了，该开始找工作了。', options: { wait: { label: '再等3个月' } } },
      { when: { kinds: ['custom.relocate.1'] }, story: '搬到对方城市安顿好了，该开始找新工作了。', options: { wait: { label: '再缓3个月适应' } } },
      { when: { states: ['resting'] }, story: '按计划，休息的日子结束了，该开始找工作了。' },
      { when: { states: ['studying'] }, story: '按计划，学习的日子结束了，该开始找工作了。', options: { wait: { label: '再等3个月' } } },
      { when: { states: ['building'] }, story: '按计划，该开始找工作了。' },
    ],
  },
  C5: {
    id: 'C5', pack: 'custom', title: '自己干满一年了，接下来呢？', icon: 'calendar', priority: 7,
    story: '自己干满一年了。账本、口碑和精力都摆在眼前，接下来一年你想怎么走？', trigger: { kind: 'checkin', month: 12 }, requires: ['employed'], allowCustom: true,
    options: [
      { id: 'stay', label: '稳步经营', hint: '投入和收入照旧，继续把现有业务做稳', riskLevel: 'low', effects: [] },
      { id: 'expand', label: '加码推广冲一把', hint: '花 ¥2 万做推广、未来半年每周多忙 6 小时；过半机会收入涨 25%，没冲起来钱就打水漂', riskLevel: 'high',
        effects: [{ kind: 'cash', amount: n(-20000), category: 'one_off' }, { kind: 'hours', timeKind: 'work', deltaPerWeek: n(6), months: 6 },
          { kind: 'chance', prob: 0.55, then: [{ kind: 'salary', multiplier: n(1.25) }, { kind: 'moodShock', value: 2 }], else: [{ kind: 'moodShock', value: -1 }] }] },
      { id: 'lean', label: '放慢节奏保现金', hint: '每周少忙 6 小时、未来一年每月少花 ¥800，收入约少 10%，轻松一点', riskLevel: 'mid',
        effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(-6) }, { kind: 'expense', monthlyDelta: n(-800), months: 12, category: 'living' },
          { kind: 'salary', multiplier: n(0.9) }, { kind: 'moodShock', value: 1 }] },
    ],
    auto: {
      cautious: [{ pick: 'stay' }],
      balanced: [{ when: { moodStatLt: 35 }, pick: 'lean' }, { pick: 'stay' }],
      bold: [{ when: { runwayGte: 6 }, pick: 'expand' }, { pick: 'stay' }],
    },
  },

  // ---------- Domain key moments: 要不要现在生孩子 ----------
  B1: {
    id: 'B1', pack: 'custom', title: '宝宝出生了，头一年谁来带？', icon: 'family', priority: 9,
    story: '新生命平安落地！产房外全家欢喜，紧接着最现实的问题摆在眼前：头一年怎么分工带娃？', trigger: { kind: 'checkin', month: 10 }, allowCustom: true,
    options: [
      { id: 'nanny', label: '请月嫂/育儿嫂分担', hint: '前12个月每月多花¥5500，每周少带娃10小时，睡得着、夫妻心态更稳', riskLevel: 'high',
        effects: [{ kind: 'expense', monthlyDelta: n(5500), months: 12, category: 'living' }, { kind: 'hours', timeKind: 'care', deltaPerWeek: n(-10), months: 12 },
          { kind: 'emotionItem', tag: 'workload', name: '有人帮手睡好觉', score: n(2), residual: 0.5, halfLifeMonths: 6, months: 12 }] },
      { id: 'parents', label: '请双方父母来搭把手', hint: '几乎不额外花钱，每周少带娃8小时；同住磨合偶尔有点观念小摩擦', riskLevel: 'low',
        effects: [{ kind: 'hours', timeKind: 'care', deltaPerWeek: n(-8), months: 12 },
          { kind: 'emotionItem', tag: 'family_proximity', name: '两代育儿磨合', score: n(-0.8), residual: 0.5, halfLifeMonths: 6, months: 12 }] },
      { id: 'solo', label: '小两口自己咬牙扛', hint: '省下所有保姆费，但头一年每周带娃再加6小时，睡眠和体力考验极大', riskLevel: 'mid',
        effects: [{ kind: 'hours', timeKind: 'care', deltaPerWeek: n(6), months: 12 }, { kind: 'moodShock', value: -2 },
          { kind: 'riskScale', riskId: 'health', factor: 1.5, months: 12 }] },
    ],
    auto: {
      cautious: [{ pick: 'parents' }],
      balanced: [{ when: { runwayGte: 9 }, pick: 'nanny' }, { pick: 'parents' }],
      bold: [{ when: { runwayGte: 6 }, pick: 'nanny' }, { pick: 'parents' }],
    },
  },
  B2: {
    id: 'B2', pack: 'custom', title: '带娃和精力撞车了', icon: 'battery', priority: 8,
    story: '娃会跑会闹了，晚上折腾完白天还要顾工作，精力明显见底。接下来一年怎么平衡？', trigger: { kind: 'checkin', month: 22 }, allowCustom: true,
    options: [
      { id: 'nursery', label: '送家附近托育班', hint: '未来14个月每月多花¥2600，每周少带娃10小时，终于能喘口气', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(2600), months: 14, category: 'living' }, { kind: 'hours', timeKind: 'care', deltaPerWeek: n(-10), months: 14 },
          { kind: 'moodShock', value: 2 }] },
      { id: 'slow_pace', label: '主动放慢工作节奏', hint: '未来两年每周少工作 6 小时、收入约少 8%，有更多精力陪娃、不再焦虑', riskLevel: 'low',
        effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(-6), months: 24 }, { kind: 'salary', multiplier: n(0.92), months: 24 },
          { kind: 'emotionItem', tag: 'family_proximity', name: '踏实陪娃', score: n(1.8), residual: 0.6, halfLifeMonths: 8, months: 24 }] },
      { id: 'grit', label: '咬牙硬扛靠周末补觉', hint: '不多花钱也不降薪，但未来一年会很累，身体出状况的风险变高', riskLevel: 'high',
        effects: [{ kind: 'moodShock', value: -2 }, { kind: 'riskScale', riskId: 'health', factor: 1.6, months: 12 }] },
    ],
    auto: {
      cautious: [{ pick: 'slow_pace' }],
      balanced: [{ when: { runwayGte: 6 }, pick: 'nursery' }, { pick: 'slow_pace' }],
      bold: [{ when: { runwayGte: 4 }, pick: 'nursery' }, { pick: 'grit' }],
    },
  },
  B3: {
    id: 'B3', pack: 'custom', title: '满3岁了：选哪种幼儿园？', icon: 'calendar', priority: 8,
    story: '转眼娃到了入园年纪。公办普惠园性价比高，私立双语园环境漂亮但学费不菲。', trigger: { kind: 'checkin', month: 36 }, allowCustom: true,
    options: [
      { id: 'public', label: '上公办/普惠园', hint: '开销按原计划走，省下的钱留给家庭做储备', riskLevel: 'low', effects: [{ kind: 'moodShock', value: 1 }] },
      { id: 'interest', label: '公办园 + 报兴趣班', hint: '未来两年每月多花¥900、每周多接送3小时，既省钱又满足成长期待', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(900), months: 24, category: 'living' }, { kind: 'hours', timeKind: 'care', deltaPerWeek: n(3), months: 24 },
          { kind: 'emotionItem', tag: 'pride_status', name: '用心培养', score: n(1.2), residual: 0.6, halfLifeMonths: 10, months: 24 }] },
      { id: 'private', label: '上私立双语园', hint: '未来两年每月多花¥2600，接送方便、环境舒心，钱包压力变大', riskLevel: 'high',
        effects: [{ kind: 'expense', monthlyDelta: n(2600), months: 24, category: 'living' },
          { kind: 'emotionItem', tag: 'comfort_space', name: '省心的好幼儿园', score: n(2), residual: 0.6, halfLifeMonths: 10, months: 24 }] },
    ],
    auto: {
      cautious: [{ pick: 'public' }],
      balanced: [{ when: { runwayGte: 8 }, pick: 'interest' }, { pick: 'public' }],
      bold: [{ when: { runwayGte: 10 }, pick: 'private' }, { pick: 'interest' }],
    },
  },
  B4: {
    id: 'B4', pack: 'custom', title: '娃半夜发烧要跑医院', icon: 'health', priority: 9,
    story: '凌晨两点娃烧到39度，哭得让人揪心。天一亮还得安排看病和请假。', trigger: { kind: 'risk', riskId: 'child_sick' }, allowCustom: true,
    options: [
      { id: 'leave', label: '夫妻轮流请假照看', hint: '花¥1500看病、这个月少干10小时陪护，虽然累但自己看着最放心', riskLevel: 'low',
        effects: [{ kind: 'cash', amount: n(-1500), category: 'event' }, { kind: 'hours', timeKind: 'work', deltaPerWeek: n(-3), months: 1 }, { kind: 'moodShock', value: -1 }] },
      { id: 'private_clinic', label: '去私立儿科少排队', hint: '花 ¥3800 少排队少折腾，不耽误白天上班', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-3800), category: 'event' }] },
      { id: 'family_help', label: '请老人连夜来搭把手', hint: '花¥1200看病、老人帮着照应白天，欠一份人情有点心疼父母', riskLevel: 'low',
        effects: [{ kind: 'cash', amount: n(-1200), category: 'event' }, { kind: 'emotionItem', tag: 'family_proximity', name: '心疼老人奔波', score: n(-0.8), months: 6 }] },
    ],
    auto: {
      cautious: [{ pick: 'leave' }],
      balanced: [{ when: { runwayGte: 6 }, pick: 'private_clinic' }, { pick: 'leave' }],
      bold: [{ when: { runwayGte: 4 }, pick: 'private_clinic' }, { pick: 'leave' }],
    },
  },
  B0: {
    id: 'B0', pack: 'custom', title: '家里催生，朋友圈都在晒娃', icon: 'family', priority: 8,
    story: '过节回家又被长辈关心"什么时候要孩子"，朋友圈里同龄人也在晒百日照。你们打算怎么回应？', trigger: { kind: 'checkin', month: 18 }, allowCustom: true,
    options: [
      { id: 'hold_wait', label: '按自己节奏来，先把家底攒厚', hint: '预算与生活不变，偶尔有点催生压力，但自由度拉满', riskLevel: 'low',
        effects: [{ kind: 'emotionItem', tag: 'family_proximity', name: '催生念叨', score: n(-0.6), residual: 0.4, halfLifeMonths: 6, months: 12 }] },
      { id: 'prepare_fund', label: '专门攒一笔育儿基金', hint: '未来两年每月多存 ¥1000 当育儿备用（稍微省点日常开销），心里更有底气', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(-1000), months: 24, category: 'living' },
          { kind: 'emotionItem', tag: 'security', name: '有备无患', score: n(1.2), residual: 0.6, halfLifeMonths: 8, months: 24 }] },
      { id: 'travel_enjoy', label: '趁二人世界先痛快玩一趟', hint: '花¥1.4万去趟向往已久的长途旅行，把自由时光过尽兴', riskLevel: 'high',
        effects: [{ kind: 'cash', amount: n(-14000), category: 'one_off' },
          { kind: 'emotionItem', tag: 'comfort_space', name: '二人世界的美好', score: n(2.5), residual: 0.5, halfLifeMonths: 8, months: 18 }] },
    ],
    auto: {
      cautious: [{ pick: 'prepare_fund' }],
      balanced: [{ pick: 'hold_wait' }],
      bold: [{ when: { runwayGte: 8 }, pick: 'travel_enjoy' }, { pick: 'hold_wait' }],
    },
  },
  B0B: {
    id: 'B0B', pack: 'custom', title: '等了三年，现在想法变了吗？', icon: 'calendar', priority: 8,
    story: '距离当初决定"再等等"已经过去三年，存款和状态都有了变化。接下来的两年打算怎么走？', trigger: { kind: 'checkin', month: 36 }, allowCustom: true,
    options: [
      { id: 'keep_free', label: '还是享受当下，继续二人世界', hint: '继续轻装上阵，手头宽裕，时间也全归自己', riskLevel: 'low',
        effects: [{ kind: 'emotionItem', tag: 'comfort_space', name: '自在笃定', score: n(1.5), residual: 0.7, halfLifeMonths: 12, months: 24 }] },
      { id: 'upgrade_home', label: '把省下的钱拿来改善生活', hint: '花¥2万升级居家与旅行体验，把两人的小日子过精致', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-20000), category: 'one_off' }, { kind: 'moodShock', value: 3 }] },
      { id: 'have_baby_now', label: '条件成熟了，现在开始要娃！', hint: '10个月后迎来宝宝：生产准备花¥1万、之后每月多花¥2000养娃、每周带娃15小时，喜悦与忙碌并存', riskLevel: 'high',
        effects: [{ kind: 'cash', amount: n(-10000), category: 'one_off' }, { kind: 'expense', monthlyDelta: n(2000), startDelay: 10, category: 'living' },
          { kind: 'hours', timeKind: 'care', deltaPerWeek: n(15), startDelay: 10 },
          { kind: 'emotionItem', tag: 'family_proximity', name: '水到渠成迎新生命', score: n(3), residual: 0.65, halfLifeMonths: 12 }] },
    ],
    auto: {
      cautious: [{ pick: 'keep_free' }],
      balanced: [{ pick: 'keep_free' }],
      bold: [{ when: { runwayGte: 10 }, pick: 'upgrade_home' }, { pick: 'keep_free' }],
    },
  },

  // ---------- Domain key moments: 买车 vs 不买车 ----------
  CAR1: {
    id: 'CAR1', pack: 'custom', title: '有车满一年：养车账单出来了', icon: 'calendar', priority: 8,
    story: '保险续保短信弹出来，加上一年停车费和充电/油费，养车账本清清楚楚摆在眼前。', trigger: { kind: 'checkin', month: 12 }, allowCustom: true,
    options: [
      { id: 'keep', label: '照常开，方便就是值', hint: '养车开销不变，继续享受随时出发的松弛感', riskLevel: 'mid', effects: [] },
      { id: 'frugal_car', label: '换便宜车位 + 精简车险', hint: '每月养车省¥450，但去取车单程多走5分钟', riskLevel: 'low',
        effects: [{ kind: 'expense', monthlyDelta: n(-450), category: 'living' }, { kind: 'commute', deltaMinutesOneWay: n(5) }] },
      { id: 'roadtrip', label: '把车用回本：周末常去自驾', hint: '每月多花¥500油电与过路费，周末玩得超开心', riskLevel: 'high',
        effects: [{ kind: 'expense', monthlyDelta: n(500), months: 24, category: 'living' },
          { kind: 'emotionItem', tag: 'comfort_space', name: '周末自驾自由', score: n(2.2), residual: 0.6, halfLifeMonths: 10, months: 24 }] },
    ],
    auto: {
      cautious: [{ pick: 'frugal_car' }],
      balanced: [{ pick: 'keep' }],
      bold: [{ when: { runwayGte: 6 }, pick: 'roadtrip' }, { pick: 'keep' }],
    },
  },
  CAR2: {
    id: 'CAR2', pack: 'custom', title: '雨天蹭了车，还得换轮胎', icon: 'storm', priority: 8,
    story: '晚高峰下雨视线差，地库转弯蹭到柱子，车门凹了一块还要换两条胎。', trigger: { kind: 'risk', riskId: 'car_incident' }, allowCustom: true,
    options: [
      { id: 'insure', label: '直接4S店走保险省心修', hint: '自付加上次年保费上浮约花¥3500，省时省心', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-3500), category: 'event' }, { kind: 'moodShock', value: -1 }] },
      { id: 'repair_self', label: '找靠谱修理厂自己盯', hint: '花¥2000省一笔钱，但周末要折腾半天、有点心烦', riskLevel: 'low',
        effects: [{ kind: 'cash', amount: n(-2000), category: 'event' }, { kind: 'hours', timeKind: 'other', deltaPerWeek: n(4), months: 1 }, { kind: 'moodShock', value: -2 }] },
    ],
    auto: {
      cautious: [{ pick: 'repair_self' }],
      balanced: [{ pick: 'insure' }],
      bold: [{ pick: 'insure' }],
    },
  },
  CAR3: {
    id: 'CAR3', pack: 'custom', title: '车开了三年：继续开还是换策略？', icon: 'calendar', priority: 7,
    story: '三年车贷快还清了，车子刚好过了最值钱的头三年。接下来两年怎么安排？', trigger: { kind: 'checkin', month: 36 }, allowCustom: true,
    options: [
      { id: 'keep', label: '还完贷款继续开，越开越香', hint: '维持现状，没有月供后每个月手头宽裕一大截', riskLevel: 'low', effects: [{ kind: 'moodShock', value: 2 }] },
      { id: 'maintain', label: '做次大保养，顺便给车升个级', hint: '一次花 ¥8000 焕然一新，开起来更顺手', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-8000), category: 'one_off' }, { kind: 'emotionItem', tag: 'comfort_space', name: '爱车焕新', score: n(1.5), months: 18 }] },
      { id: 'sell_car', label: '觉得用车不多，干脆卖车回血', hint: '二手车卖出拿回¥6万现金、每月少花¥1100养车费，但单程通勤多15分钟', riskLevel: 'high',
        effects: [{ kind: 'cash', amount: n(60000), category: 'other_income' }, { kind: 'expense', monthlyDelta: n(-1100), category: 'living' },
          { kind: 'commute', deltaMinutesOneWay: n(15) }, { kind: 'moodShock', value: -1 }] },
    ],
    auto: {
      cautious: [{ when: { runwayLt: 3 }, pick: 'sell_car' }, { pick: 'keep' }],
      balanced: [{ pick: 'keep' }],
      bold: [{ when: { runwayGte: 8 }, pick: 'maintain' }, { pick: 'keep' }],
    },
  },
  CAR0: {
    id: 'CAR0', pack: 'custom', title: '没车满一年：省下的钱怎么花？', icon: 'calendar', priority: 8,
    story: '一年没背车贷也没交停车费，银行卡数字涨得挺快；不过碰上下雨天和拎重物，还是会念叨一下。', trigger: { kind: 'checkin', month: 12 }, allowCustom: true,
    options: [
      { id: 'keep_public', label: '继续坐地铁公交，把钱全攒下', hint: '不多花一分钱，存款攒得最快', riskLevel: 'low', effects: [] },
      { id: 'taxi_free', label: '干脆实现「打车自由」', hint: '每月多拿 ¥650 出来随便打车，单程通勤省 10 分钟、舒服不少', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(650), category: 'living' }, { kind: 'commute', deltaMinutesOneWay: n(-10) },
          { kind: 'emotionItem', tag: 'comfort_space', name: '打车自由', score: n(1.8), residual: 0.6, halfLifeMonths: 10 }] },
      { id: 'weekend_rent', label: '节假日租车自驾玩', hint: '每月摊下来多花¥350租车出游，不用养车也能看风景', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(350), months: 24, category: 'living' }, { kind: 'moodShock', value: 2 }] },
    ],
    auto: {
      cautious: [{ pick: 'keep_public' }],
      balanced: [{ pick: 'taxi_free' }],
      bold: [{ pick: 'weekend_rent' }],
    },
  },
  CAR0B: {
    id: 'CAR0B', pack: 'custom', title: '大雨天打不到车：要不要改变主意？', icon: 'storm', priority: 7,
    story: '暴雨天排队打车40分钟，看着手机里攒下来的一笔钱，突然有点动摇：要不要干脆买辆车？', trigger: { kind: 'checkin', month: 30 }, allowCustom: true,
    options: [
      { id: 'stay_no_car', label: '冷静！一年也就下几场大雨', hint: '继续不买车，把这笔大钱稳稳留在账上', riskLevel: 'low', effects: [{ kind: 'moodShock', value: 1 }] },
      { id: 'buy_ev_now', label: '不等了，提一辆性价比电车', hint: '一次付¥9万提车、之后每月养车多花¥900，单程通勤少12分钟、出门爽快', riskLevel: 'high',
        effects: [{ kind: 'cash', amount: n(-90000), category: 'one_off' }, { kind: 'expense', monthlyDelta: n(900), category: 'living' },
          { kind: 'commute', deltaMinutesOneWay: n(-12) }, { kind: 'emotionItem', tag: 'comfort_space', name: '终于提车了', score: n(2.2), residual: 0.5, halfLifeMonths: 10 }] },
    ],
    auto: {
      cautious: [{ pick: 'stay_no_car' }],
      balanced: [{ pick: 'stay_no_car' }],
      bold: [{ when: { runwayGte: 12 }, pick: 'buy_ev_now' }, { pick: 'stay_no_car' }],
    },
  },

  // ---------- Domain key moments: 省钱早退休 vs 享受当下 ----------
  F1: {
    id: 'F1', pack: 'custom', title: '省钱满一年：消费诱惑找上门', icon: 'coin', priority: 8,
    story: '自己做饭、克制购物坚持了一整年，账上确实多了一大块；可大促和朋友约旅游看着也真眼馋。', trigger: { kind: 'checkin', month: 12 }, allowCustom: true,
    options: [
      { id: 'stay_frugal', label: '继续咬牙省，一分不多花', hint: '存款继续狂奔，但心里偶尔有点憋屈', riskLevel: 'low',
        effects: [{ kind: 'emotionItem', tag: 'security', name: '自律的底气', score: n(0.8), months: 12 }, { kind: 'moodShock', value: -1 }] },
      { id: 'reward_once', label: '给自己设一笔年度快乐基金', hint: '拿出¥8000吃顿好的/短途游，情绪满血回来更容易长期坚持', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-8000), category: 'one_off' }, { kind: 'emotionItem', tag: 'comfort_space', name: '张弛有度', score: n(2), residual: 0.5, halfLifeMonths: 8, months: 18 }] },
      { id: 'tighten_more', label: '再省一省，能存多少存多少', hint: '未来一年每月再省 ¥600 生活费，但日常更紧巴', riskLevel: 'high',
        effects: [{ kind: 'expense', monthlyDelta: n(-600), months: 12, category: 'living' }, { kind: 'emotionItem', tag: 'comfort_space', name: '过度克制', score: n(-1.5), months: 12 }] },
    ],
    auto: {
      cautious: [{ pick: 'stay_frugal' }],
      balanced: [{ when: { moodStatLt: 45 }, pick: 'reward_once' }, { pick: 'stay_frugal' }],
      bold: [{ pick: 'reward_once' }],
    },
  },
  F2: {
    id: 'F2', pack: 'custom', title: '攒到一笔大钱了，怎么打理？', icon: 'percent', priority: 8,
    story: '账上攒下了一笔不小的本金。全放活期怕贬值，全买股票基金又怕大起大落。', trigger: { kind: 'checkin', month: 30 }, allowCustom: true,
    options: [
      { id: 'safe_deposit', label: '稳稳放定存和国债', hint: '稳健保本不操心，睡得最踏实', riskLevel: 'low',
        effects: [{ kind: 'emotionItem', tag: 'security', name: '本金稳妥', score: n(1), months: 24 }] },
      { id: 'index_dca', label: '拿一部分定投指数基金', hint: '六成机会行情不错多赚 ¥3.5 万，四成可能遇上大跌亏 ¥1.8 万', riskLevel: 'high',
        effects: [{ kind: 'chance', prob: 0.6, then: [{ kind: 'cash', amount: n(35000), category: 'other_income' }, { kind: 'moodShock', value: 2 }],
          else: [{ kind: 'cash', amount: n(-18000), category: 'one_off' }, { kind: 'moodShock', value: -2 }] }] },
      { id: 'upgrade_life', label: '拿出一小块升级日常品质', hint: '花¥1.5万换好床垫/家电，每天回家都更舒服', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-15000), category: 'one_off' }, { kind: 'emotionItem', tag: 'comfort_space', name: '品质升级', score: n(1.8), residual: 0.6, halfLifeMonths: 12 }] },
    ],
    auto: {
      cautious: [{ pick: 'safe_deposit' }],
      balanced: [{ pick: 'safe_deposit' }],
      bold: [{ when: { runwayGte: 12 }, pick: 'index_dca' }, { pick: 'safe_deposit' }],
    },
  },
  F3: {
    id: 'F3', pack: 'custom', title: '理财行情大跌，账面亏了不少', icon: 'chart-down', priority: 8,
    story: '行情连着跌了好一阵，你手里的理财和基金缩水了一大截，新闻里一片唱衰。', trigger: { kind: 'risk', riskId: 'market_dip' }, allowCustom: true,
    options: [
      { id: 'hold_calm', label: '拿稳不动，等周期回来', hint: '先稳住别慌，不在低点割肉', riskLevel: 'mid', effects: [{ kind: 'moodShock', value: -1 }] },
      { id: 'add_dip', label: '趁便宜逆势加仓一笔', hint: '再拿 ¥2 万抄底：大概六七成机会反弹净赚 ¥1.2 万，三成多可能继续跌、亏掉 ¥1 万', riskLevel: 'high',
        effects: [{ kind: 'chance', prob: 0.65, then: [{ kind: 'cash', amount: n(12000), category: 'other_income' }, { kind: 'moodShock', value: 2 }],
          else: [{ kind: 'cash', amount: n(-10000), category: 'one_off' }, { kind: 'moodShock', value: -2 }] }] },
      { id: 'cut_safe', label: '止损避险，全换成稳妥存款', hint: '立刻认亏 ¥8000 换个彻底安心', riskLevel: 'low',
        effects: [{ kind: 'cash', amount: n(-8000), category: 'one_off' }, { kind: 'emotionItem', tag: 'security', name: '落袋心安', score: n(1), months: 12 }] },
    ],
    auto: {
      cautious: [{ pick: 'hold_calm' }],
      balanced: [{ pick: 'hold_calm' }],
      bold: [{ when: { runwayGte: 10 }, pick: 'add_dip' }, { pick: 'hold_calm' }],
    },
  },
  F4: {
    id: 'F4', pack: 'custom', title: '狠攒快五年了：离自由更近一步', icon: 'calendar', priority: 7,
    story: '狠省了五年，你的家底已经厚到让人羡慕。接下来五年打算怎么过？', trigger: { kind: 'checkin', month: 54 }, allowCustom: true,
    options: [
      { id: 'keep_plan', label: '继续按原计划冲自由目标', hint: '支出节奏不变，存款复利继续加速', riskLevel: 'low', effects: [{ kind: 'moodShock', value: 2 }] },
      { id: 'coast_mode', label: '家底够厚了，换份轻松工作半躺平', hint: '每周少干 8 小时、收入约少 15%，提前享受大把属于自己的时间', riskLevel: 'mid',
        effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(-8) }, { kind: 'salary', multiplier: n(0.85) },
          { kind: 'emotionItem', tag: 'comfort_space', name: '半自由的松弛', score: n(3), residual: 0.75, halfLifeMonths: 18 }] },
      { id: 'raise_budget', label: '适度调高生活费，对现在更好一点', hint: '每月多留 ¥1200 改善生活，日子过得舒坦点', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(1200), category: 'living' }, { kind: 'moodShock', value: 2 }] },
    ],
    auto: {
      cautious: [{ pick: 'keep_plan' }],
      balanced: [{ pick: 'keep_plan' }],
      bold: [{ when: { runwayGte: 24 }, pick: 'coast_mode' }, { pick: 'raise_budget' }],
    },
  },
  F0: {
    id: 'F0', pack: 'custom', title: '享受当下满一年：看看余额怎么选？', icon: 'calendar', priority: 8,
    story: '这一年吃好喝好玩得挺尽兴，朋友圈点赞无数；年底一看账单，存款确实没怎么涨。', trigger: { kind: 'checkin', month: 12 }, allowCustom: true,
    options: [
      { id: 'keep_enjoy', label: '人生苦短，继续开心花', hint: '维持现状，开心最重要', riskLevel: 'mid', effects: [{ kind: 'moodShock', value: 1 }] },
      { id: 'auto_save', label: '发薪日先自动存¥1200死期', hint: '每月少花 ¥1200 存起来，花钱克制一点，但手里更有底气', riskLevel: 'low',
        effects: [{ kind: 'expense', monthlyDelta: n(-1200), category: 'living' }, { kind: 'emotionItem', tag: 'security', name: '悄悄有底气', score: n(1), months: 24 }] },
      { id: 'big_trip', label: '再去一趟梦想长途旅行', hint: '花¥1.8万圆一个旅行梦，留下超棒回忆', riskLevel: 'high',
        effects: [{ kind: 'cash', amount: n(-18000), category: 'one_off' }, { kind: 'emotionItem', tag: 'comfort_space', name: '梦想旅程', score: n(2.8), residual: 0.5, halfLifeMonths: 10, months: 18 }] },
    ],
    auto: {
      cautious: [{ pick: 'auto_save' }],
      balanced: [{ pick: 'keep_enjoy' }],
      bold: [{ when: { runwayGte: 8 }, pick: 'big_trip' }, { pick: 'keep_enjoy' }],
    },
  },
  F0B: {
    id: 'F0B', pack: 'custom', title: '畅快活了几年：要不要补存一笔？', icon: 'calendar', priority: 7,
    story: '几年下来体验很丰富，但身边开始有人聊提前攒养老金。后半程打算调整消费习惯吗？', trigger: { kind: 'checkin', month: 54 }, allowCustom: true,
    options: [
      { id: 'keep_style', label: '照旧，过好每一天最重要', hint: '消费习惯不变，继续保持好心情', riskLevel: 'mid', effects: [] },
      { id: 'trim_spend', label: '砍掉一半闲散开销，多攒点应急钱', hint: '每月省下 ¥1500 存进应急金，心里踏实不少', riskLevel: 'low',
        effects: [{ kind: 'expense', monthlyDelta: n(-1500), category: 'living' }, { kind: 'emotionItem', tag: 'security', name: '手里有余粮', score: n(1.5), months: 24 }] },
    ],
    auto: { cautious: [{ pick: 'trim_spend' }], balanced: [{ pick: 'keep_style' }], bold: [{ pick: 'keep_style' }] },
  },

  // ---------- Domain key moments: 异地奔赴 vs 各自打拼 ----------
  R1: {
    id: 'R1', pack: 'custom', title: '异地满一年：感情和机票都在拉扯', icon: 'map', priority: 8,
    story: '攒了一沓高铁票和登机牌。视频里总说"下次见面好好吃顿饭"，可真正能待在一起的时间太少。', trigger: { kind: 'checkin', month: 12 }, allowCustom: true,
    options: [
      { id: 'keep_apart', label: '咬牙继续各拼各的', hint: '先顾事业和收入，异地思念会继续消耗一点情绪', riskLevel: 'mid', effects: [{ kind: 'moodShock', value: -1 }] },
      { id: 'visit_more', label: '增加见面频率保感情', hint: '未来一年半每月多花 ¥1000 路费多见几面，感情升温、心情明显回暖', riskLevel: 'low',
        effects: [{ kind: 'expense', monthlyDelta: n(1000), months: 18, category: 'event' },
          { kind: 'emotionItem', tag: 'family_proximity', name: '常相见的甜', score: n(2.2), residual: 0.5, halfLifeMonths: 8, months: 18 }] },
      { id: 'go_now', label: '不熬了，辞职奔赴对方城市', hint: '搬家花¥8000、找约2个月工作（工资约为现在的90%），结束异地收获团聚', riskLevel: 'high', tags: ['moved_city', 'job_change'],
        effects: [{ kind: 'cash', amount: n(-8000), category: 'moving' }, { kind: 'job', action: 'search', months: n(2, 1, 4), salaryMultiplier: n(0.9, 0.8, 1.0) },
          { kind: 'emotionItem', tag: 'family_proximity', name: '终于同城团聚', score: n(3.2), residual: 0.75, halfLifeMonths: 12 }] },
    ],
    auto: {
      cautious: [{ pick: 'visit_more' }],
      balanced: [{ pick: 'keep_apart' }],
      bold: [{ when: { runwayGte: 6 }, pick: 'visit_more' }, { pick: 'keep_apart' }],
    },
  },
  R1B: {
    id: 'R1B', pack: 'custom', title: '异地进入第三年：该定个期限了', icon: 'calendar', priority: 8,
    story: '异地两年多，身边的朋友都成双成对。你们认真坐下来聊：还要继续分开吗？', trigger: { kind: 'checkin', month: 30 }, allowCustom: true,
    options: [
      { id: 'stay_apart', label: '各自事业正关键，再扛两年', hint: '保住现在的好岗位和高薪，但长期分居越来越熬人', riskLevel: 'mid',
        effects: [{ kind: 'emotionItem', tag: 'family_proximity', name: '漫长异地疲惫', score: n(-1.5), months: 24 }] },
      { id: 'partner_comes', label: '商量好让另一半搬过来', hint: '安顿新家花¥1.2万，之后同住分摊房租每月省¥1200、心情大好', riskLevel: 'low',
        effects: [{ kind: 'cash', amount: n(-12000), category: 'moving' }, { kind: 'income', monthlyAmount: n(1200) },
          { kind: 'emotionItem', tag: 'family_proximity', name: '终于团聚在一起', score: n(3), residual: 0.75, halfLifeMonths: 12 }] },
    ],
    auto: { cautious: [{ pick: 'stay_apart' }], balanced: [{ pick: 'stay_apart' }], bold: [{ pick: 'partner_comes' }] },
  },
  R2: {
    id: 'R2', pack: 'custom', title: '搬来同城满一年：融入得怎么样？', icon: 'home', priority: 8,
    story: '每天能一起吃晚饭的感觉确实踏实，不过新城市的社交圈和事业起步都需要慢慢磨合。', trigger: { kind: 'checkin', month: 18 }, allowCustom: true,
    options: [
      { id: 'keep_pace', label: '平平淡淡过好小日子', hint: '节奏与支出照旧，感情稳稳升温', riskLevel: 'low', effects: [{ kind: 'moodShock', value: 1 }] },
      { id: 'settle_in', label: '把小家好好布置升级一下', hint: '花 ¥1 万添置些顺手的家具小物，小家更有归属感', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-10000), category: 'one_off' }, { kind: 'emotionItem', tag: 'comfort_space', name: '温馨二人小家', score: n(2), residual: 0.65, halfLifeMonths: 12 }] },
      { id: 'career_push', label: '在新城市也拼一把事业', hint: '未来一年每周多花5小时拓展人脉与技能，涨薪和升职机会大幅提高', riskLevel: 'high',
        effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(5), months: 12 }, { kind: 'riskScale', riskId: 'promotion', factor: 2, months: 18 },
          { kind: 'chance', prob: 0.5, then: [{ kind: 'salary', multiplier: n(1.12) }, { kind: 'moodShock', value: 2 }] }] },
    ],
    auto: { cautious: [{ pick: 'keep_pace' }], balanced: [{ pick: 'keep_pace' }], bold: [{ when: { freeHoursGte: 20 }, pick: 'career_push' }, { pick: 'settle_in' }] },
  },
  R2B: {
    id: 'R2B', pack: 'custom', title: '同城扎根三年：下一步怎么规划？', icon: 'calendar', priority: 7,
    story: '一起在新城市稳稳走了三年，两人的积蓄和默契都比刚来时强了不少。', trigger: { kind: 'checkin', month: 36 }, allowCustom: true,
    options: [
      { id: 'save_together', label: '一起定个共同攒钱目标', hint: '每月合力省下¥1000开支，为买房或未来攒底气', riskLevel: 'low',
        effects: [{ kind: 'expense', monthlyDelta: n(-1000), months: 24, category: 'living' }, { kind: 'emotionItem', tag: 'security', name: '共同奔赴未来', score: n(1.5), months: 24 }] },
      { id: 'enjoy_together', label: '安排一次海外或长途深度游', hint: '一次花 ¥1.5 万一起看世界，幸福感满满', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-15000), category: 'one_off' }, { kind: 'moodShock', value: 3 }] },
    ],
    auto: { cautious: [{ pick: 'save_together' }], balanced: [{ pick: 'save_together' }], bold: [{ pick: 'enjoy_together' }] },
  },

  // ---------- Domain key moments: 下班搞副业 vs 好好休息 ----------
  SJ1: {
    id: 'SJ1', pack: 'custom', title: '副业跑起来了：加码还是稳着干？', icon: 'coin', priority: 8,
    story: '下班折腾副业半年多，开始有了稳定入账，但周末几乎没怎么好好歇过。', trigger: { kind: 'checkin', month: 9 }, allowCustom: true,
    options: [
      { id: 'keep_side', label: '保持现状，细水长流', hint: '时间与副业收入不变，不冒额外风险', riskLevel: 'low', effects: [] },
      { id: 'scale_side', label: '花点钱升级工具，把副业做大', hint: '花¥6000、未来一年每周再多忙3小时；六成机会副业每月再多赚¥1800', riskLevel: 'high',
        effects: [{ kind: 'cash', amount: n(-6000), category: 'one_off' }, { kind: 'hours', timeKind: 'work', deltaPerWeek: n(3), months: 12 },
          { kind: 'income', monthlyAmount: n(1800, 1200, 2600), months: 24, successProb: 0.6 }] },
      { id: 'ease_side', label: '少接点活，别把身体熬垮', hint: '未来一年每周少干 4 小时副业、每月少赚 ¥600，睡眠和心情明显回暖', riskLevel: 'mid',
        effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(-4), months: 12 }, { kind: 'expense', monthlyDelta: n(600), months: 12, category: 'event' }, { kind: 'moodShock', value: 2 }] },
    ],
    auto: {
      cautious: [{ when: { moodStatLt: 40 }, pick: 'ease_side' }, { pick: 'keep_side' }],
      balanced: [{ pick: 'keep_side' }],
      bold: [{ when: { freeHoursGte: 18 }, pick: 'scale_side' }, { pick: 'keep_side' }],
    },
  },
  SJ2: {
    id: 'SJ2', pack: 'custom', title: '副业干满两年了：主业副业怎么排？', icon: 'calendar', priority: 7,
    story: '两条线并行满两年，技能和人脉都长了一截，但也明显感觉到双线作战的天花板。', trigger: { kind: 'checkin', month: 24 }, allowCustom: true,
    options: [
      { id: 'keep_dual', label: '继续双线稳稳攒钱', hint: '维持现状，两份收入一起进账', riskLevel: 'mid', effects: [] },
      { id: 'outsource_part', label: '把杂活外包一部分，只抓核心', hint: '每周省出4小时精力，每月少留¥500利润，干得更轻松', riskLevel: 'low',
        effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(-4), months: 12 }, { kind: 'expense', monthlyDelta: n(500), months: 12, category: 'event' }, { kind: 'moodShock', value: 1 }] },
      { id: 'push_main', label: '拿副业攒下的本事找主业谈涨薪', hint: '过半机会主业涨薪 10%，副业照常轻松做着', riskLevel: 'high',
        effects: [{ kind: 'chance', prob: 0.55, then: [{ kind: 'salary', multiplier: n(1.1) }, { kind: 'moodShock', value: 2 }], else: [{ kind: 'moodShock', value: -1 }] }] },
    ],
    auto: { cautious: [{ pick: 'outsource_part' }], balanced: [{ pick: 'keep_dual' }], bold: [{ pick: 'push_main' }] },
  },
  SJ0: {
    id: 'SJ0', pack: 'custom', title: '下班彻底休息满一年：羡慕搞副业的人吗？', icon: 'calendar', priority: 8,
    story: '这一年下班就健身、看剧、早睡，精神状态比身边熬夜做副业的同事好一大截；偶尔看到别人晒副业账单也有点动心。', trigger: { kind: 'checkin', month: 12 }, allowCustom: true,
    options: [
      { id: 'keep_rest', label: '健康和松弛无价，继续好好休息', hint: '不内耗、不熬夜，心情稳稳在线', riskLevel: 'low',
        effects: [{ kind: 'emotionItem', tag: 'comfort_space', name: '下班真自由', score: n(1.5), months: 12 }] },
      { id: 'upskill_main', label: '用一部分空闲给主业充个电', hint: '一年内每周学4小时、花¥3000，主业升职机会变高且约涨薪5%', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-3000), category: 'one_off' }, { kind: 'hours', timeKind: 'learning', deltaPerWeek: n(4), months: 12 },
          { kind: 'salary', multiplier: n(1.05) }, { kind: 'riskScale', riskId: 'promotion', factor: 1.5, months: 18 }] },
      { id: 'try_light', label: '我也轻度试水一个小副业', hint: '未来一年每周花 5 小时试水，过半机会 3 个月后每月多赚 ¥1500', riskLevel: 'high',
        effects: [{ kind: 'hours', timeKind: 'other', deltaPerWeek: n(5), months: 12 }, { kind: 'income', monthlyAmount: n(1500, 900, 2200), startDelay: 3, months: 12, successProb: 0.55 }] },
    ],
    auto: { cautious: [{ pick: 'keep_rest' }], balanced: [{ pick: 'keep_rest' }], bold: [{ pick: 'upskill_main' }] },
  },
  SJ0B: {
    id: 'SJ0B', pack: 'custom', title: '第二年下班时间怎么安排？', icon: 'calendar', priority: 7,
    story: '规律作息让你精力满满，接下来一年下班后想怎么安排？', trigger: { kind: 'checkin', month: 24 }, allowCustom: true,
    options: [
      { id: 'enjoy_hobby', label: '培养一个热爱的小爱好', hint: '每月花 ¥400 运动或玩点爱好，心情一直美美的', riskLevel: 'low',
        effects: [{ kind: 'expense', monthlyDelta: n(400), months: 12, category: 'living' }, { kind: 'moodShock', value: 2 }] },
      { id: 'save_quiet', label: '清心寡欲，少花钱多存钱', hint: '每月省 ¥500 闲散开销，稳步攒存款', riskLevel: 'low',
        effects: [{ kind: 'expense', monthlyDelta: n(-500), months: 12, category: 'living' }] },
    ],
    auto: { cautious: [{ pick: 'save_quiet' }], balanced: [{ pick: 'enjoy_hobby' }], bold: [{ pick: 'enjoy_hobby' }] },
  },

  // ---------- Domain key moments: 回老家 vs 留在大城市 ----------
  HT1: {
    id: 'HT1', pack: 'custom', title: '回老家满一年：安逸还是有点闷？', icon: 'home', priority: 8,
    story: '每天回家都能吃上热饭、不用交房租，可刷到一线老同学的动态，心里偶尔也会闪过一丝不甘。', trigger: { kind: 'checkin', month: 12 }, allowCustom: true,
    options: [
      { id: 'enjoy_slow', label: '拥抱慢生活，把小城日子过滋润', hint: '节奏照旧，安心享受离家近的松弛感', riskLevel: 'low',
        effects: [{ kind: 'emotionItem', tag: 'family_proximity', name: '踏实扎根', score: n(1.5), months: 18 }] },
      { id: 'local_side', label: '在本地捣鼓点小门路增收', hint: '花 ¥8000、未来一年每周多忙 6 小时；过半机会 3 个月后每月多赚 ¥2000', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-8000), category: 'one_off' }, { kind: 'hours', timeKind: 'other', deltaPerWeek: n(6), months: 12 },
          { kind: 'income', monthlyAmount: n(2000, 1200, 3200), startDelay: 3, months: 24, successProb: 0.55 }] },
      { id: 'back_tier1', label: '待不住了，杀回大城市拼一把', hint: '搬家花¥8000、找约3个月工作，收入约涨35%，但重新开始交房租（每月约¥3000）', riskLevel: 'high', tags: ['moved_city', 'job_change'],
        effects: [{ kind: 'cash', amount: n(-8000), category: 'moving' }, { kind: 'expense', monthlyDelta: n(3000), category: 'rent' },
          { kind: 'commute', deltaMinutesOneWay: n(25) }, { kind: 'job', action: 'search', months: n(3, 1, 5), salaryMultiplier: n(1.35, 1.2, 1.55) }] },
    ],
    auto: { cautious: [{ pick: 'enjoy_slow' }], balanced: [{ pick: 'enjoy_slow' }], bold: [{ when: { runwayGte: 6 }, pick: 'local_side' }, { pick: 'enjoy_slow' }] },
  },
  HT2: {
    id: 'HT2', pack: 'custom', title: '小城生活两年多：要不要独立住？', icon: 'house', priority: 7,
    story: '在老家攒下了一笔钱。一直住家里虽然零房租，但总觉得少了点自己的独立空间。', trigger: { kind: 'checkin', month: 30 }, allowCustom: true,
    options: [
      { id: 'stay_home', label: '继续住家里，省钱最香', hint: '零房租继续快速攒钱，偶尔有点碎碎念', riskLevel: 'low', effects: [] },
      { id: 'rent_own', label: '在本地租套舒服的小一居', hint: '每月多花¥1200房租，换回彻底的独立空间，心情大好', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(1200), category: 'rent' }, { kind: 'emotionItem', tag: 'comfort_space', name: '独立小窝', score: n(2.2), residual: 0.7, halfLifeMonths: 12 }] },
    ],
    auto: { cautious: [{ pick: 'stay_home' }], balanced: [{ pick: 'stay_home' }], bold: [{ pick: 'rent_own' }] },
  },
  HT0: {
    id: 'HT0', pack: 'custom', title: '留在大城市满一年：房租又涨了', icon: 'building', priority: 8,
    story: '一年拼下来能力见长，但续租时房东又涨了点价，爸妈在电话里问你"累不累，不行就回来"。', trigger: { kind: 'checkin', month: 12 }, allowCustom: true,
    options: [
      { id: 'stay_push', label: '继续留下来冲机会', hint: '保持现状，用大城市平台换成长与高薪', riskLevel: 'mid', effects: [] },
      { id: 'move_far', label: '搬去远一点省房租', hint: '搬家花¥2500、每月房租省¥800，但单程通勤多15分钟', riskLevel: 'low',
        effects: [{ kind: 'cash', amount: n(-2500), category: 'moving' }, { kind: 'expense', monthlyDelta: n(-800), category: 'rent' },
          { kind: 'commute', deltaMinutesOneWay: n(15) }] },
      { id: 'go_home_now', label: '太累了，收拾行李回老家', hint: '搬家花 ¥5000，不用交房租、通勤少一大半、离家人更近，但工资约为现在的 68%', riskLevel: 'high', tags: ['moved_city'],
        effects: [{ kind: 'cash', amount: n(-5000), category: 'moving' }, { kind: 'expense', ofItem: 'rent', monthlyDelta: n(-1), category: 'rent' },
          { kind: 'commute', multiplier: 0.4 }, { kind: 'salary', multiplier: n(0.68) },
          { kind: 'emotionItem', tag: 'family_proximity', name: '回到家人身边', score: n(2.5), residual: 0.75, halfLifeMonths: 12 }] },
    ],
    auto: { cautious: [{ pick: 'stay_push' }], balanced: [{ pick: 'stay_push' }], bold: [{ pick: 'stay_push' }] },
  },
  HT0B: {
    id: 'HT0B', pack: 'custom', title: '大城市又拼了两年：想安家还是继续冲？', icon: 'calendar', priority: 7,
    story: '在大城市站稳脚跟了，存款比当初厚了不少，但每天的高节奏也在提醒你要想清楚未来。', trigger: { kind: 'checkin', month: 30 }, allowCustom: true,
    options: [
      { id: 'push_career', label: '趁年轻再冲一波高薪', hint: '未来一年每周多忙5小时，升职机会翻倍', riskLevel: 'high',
        effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(5), months: 12 }, { kind: 'riskScale', riskId: 'promotion', factor: 2, months: 18 }] },
      { id: 'upgrade_rent', label: '换套近点的好房子犒劳自己', hint: '每月多花¥900房租，单程通勤少15分钟，每天多睡半小时', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(900), category: 'rent' }, { kind: 'commute', deltaMinutesOneWay: n(-15) }, { kind: 'moodShock', value: 2 }] },
      { id: 'steady_city', label: '维持节奏，专心攒钱观望', hint: '一切照旧，踏踏实实攒存款', riskLevel: 'low', effects: [] },
    ],
    auto: { cautious: [{ pick: 'steady_city' }], balanced: [{ pick: 'steady_city' }], bold: [{ when: { freeHoursGte: 18 }, pick: 'push_career' }, { pick: 'upgrade_rent' }] },
  },

  // ---------- Domain key moments: 出国读研 & 裸辞复工 ----------
  AB1: {
    id: 'AB1', pack: 'custom', title: '海外读书过半：怎么规划毕业前这半年？', icon: 'book', priority: 8,
    story: '转眼学期过半，论文和求职季同时逼近。同班同学有的在投国内校招，有的在冲海外实习，也有人趁假期环游。', trigger: { kind: 'checkin', month: 6 }, allowCustom: true,
    options: [
      { id: 'campus_rec', label: '提早准备国内校招简历', hint: '接下来半年每周多投入6小时准备校招，回国起薪约 +8%', riskLevel: 'low',
        effects: [{ kind: 'hours', timeKind: 'learning', deltaPerWeek: n(6), months: 6 }, { kind: 'salary', multiplier: n(1.08) }] },
      { id: 'overseas_intern', label: '冲一段海外实践/实习经历', hint: '多花¥1.8万当地开销、每周多忙10小时；六成机会履历含金量大涨、起薪 +15%', riskLevel: 'high',
        effects: [{ kind: 'cash', amount: n(-18000), category: 'one_off' }, { kind: 'hours', timeKind: 'other', deltaPerWeek: n(10), months: 6 },
          { kind: 'chance', prob: 0.6, then: [{ kind: 'salary', multiplier: n(1.15) }, { kind: 'moodShock', value: 2 }], else: [{ kind: 'moodShock', value: -1 }] }] },
      { id: 'enjoy_abroad', label: '按部就班读书 + 周边深度游', hint: '花¥1.2万趁假期多看世界，心情和眼界都很满足', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-12000), category: 'one_off' }, { kind: 'emotionItem', tag: 'learning', name: '看世界的收获', score: n(2.5), residual: 0.5, halfLifeMonths: 8, months: 12 }] },
    ],
    auto: {
      cautious: [{ pick: 'campus_rec' }],
      balanced: [{ pick: 'campus_rec' }],
      bold: [{ when: { runwayGte: 8 }, pick: 'overseas_intern' }, { pick: 'enjoy_abroad' }],
    },
  },
  GAP1: {
    id: 'GAP1', pack: 'custom', title: '复工满一年：当初那次裸辞值吗？', icon: 'calendar', priority: 7,
    story: '从长假回到正常节奏已经一整年。看看恢复的精力和账户余额，接下来怎么安排？', trigger: { kind: 'checkin', month: 22 }, requires: ['employed'], allowCustom: true,
    options: [
      { id: 'keep_pace', label: '守住松弛节奏，不再透支自己', hint: '照旧过，工作和生活分得清清楚楚', riskLevel: 'low',
        effects: [{ kind: 'emotionItem', tag: 'comfort_space', name: '学会松弛', score: n(1.5), months: 18 }] },
      { id: 'catch_up', label: '把休息花掉的积蓄补回来', hint: '接下来一年每月省 ¥800 闲散开销，每周多忙 4 小时冲业绩，升职机会变高', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(-800), months: 12, category: 'living' }, { kind: 'hours', timeKind: 'work', deltaPerWeek: n(4), months: 12 },
          { kind: 'riskScale', riskId: 'promotion', factor: 1.5, months: 12 }] },
      { id: 'next_fund', label: '悄悄攒下一笔「随时能休」基金', hint: '每月专存¥1000自由基金，手有余粮心里特别有底', riskLevel: 'low',
        effects: [{ kind: 'expense', monthlyDelta: n(-1000), months: 12, category: 'living' }, { kind: 'emotionItem', tag: 'security', name: '随时能歇的底气', score: n(1.5), months: 18 }] },
    ],
    auto: { cautious: [{ pick: 'next_fund' }], balanced: [{ pick: 'keep_pace' }], bold: [{ pick: 'catch_up' }] },
  },
};

// ---------- Scenario builder ----------

/** What the player typed or tapped for one option (everything else comes from the template or the table). */
export type CustomUserValues = Partial<Record<CustomField, number>> & { stability?: Stability; feeling?: Feeling; incomeKind?: 'gross' | 'net'; startKind?: 'start' | 'search';
  /** What the months without income are (rest / study / build). */
  outKind?: OutKind;
  /** Indexes of template extras the player switched off. */
  extrasOff?: number[] };

export interface CustomScenarioInput {
  id: string;
  title: string;
  sentence: string;
  templateId: string;
  ageBand: AgeBand;
  cityTier: Tier;
  savings: SavingsBand | 'skip';
  style: Style;
  session: Session;
  hasPartner?: boolean;
  horizonYears: number;
  masterSeed: number;
  startCalendarMonth: number;
  now: string;
  worlds: Array<{ spec: CustomWorldSpec; user: CustomUserValues }>;
}

export const FIELD_LABEL: Record<CustomField, string> = {
  income: '月收入', hours: '每周工作', commute: '单程通勤', housing: '每月房租/房贷', living: '每月生活费', oneOff: '前期一次性收支', startAfter: '几个月后才有收入',
};
const FIELD_UNIT: Record<CustomField, string> = { income: '元', hours: '小时', commute: '分钟', housing: '元', living: '元', oneOff: '元', startAfter: '个月' };
const SPECIAL_DEDUCTION = 1500; // same default as the job pack

const tt = (r: Ranged, factor = 1): Num => ({ value: Math.round(r.value * factor), min: Math.round(r.min * factor), max: Math.round(r.max * factor), source: 'typical_table', note: `${r.status}: ${r.note}` });

/** Monthly gross that gives this take-home (五险一金 at the default rates, yearly average IIT). */
export function grossFromNet(net: number): number {
  if (net <= 0) return 0;
  let lo = net, hi = net * 2.5;
  while (typicalTakeHome(hi, SPECIAL_DEDUCTION) < net && hi < net * 10) hi *= 2;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (typicalTakeHome(mid, SPECIAL_DEDUCTION) < net) lo = mid; else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

/** Resolves one plain field: the player's value, else the template's, else the typical table. */
function field(f: CustomField, spec: CustomWorldSpec, user: CustomUserValues, typical: () => Num): Num {
  const u = user[f];
  if (u !== undefined) return { value: u, source: 'user', quote: `自定义：${FIELD_LABEL[f]}${u}${FIELD_UNIT[f]}` };
  const s = spec[f];
  if (s !== undefined) return { value: s, source: 'template', note: spec.notes?.[f] ?? '模板默认' };
  return typical();
}

function extraNum(amount: number | undefined, ref: string | undefined, tier: Tier): Num {
  if (ref === 'flexSI') return tt(FLEX_SI[tier]);
  if (ref === 'childCost') return tt(CHILD_COST[tier]);
  if (ref === 'birthCost') return tt(BIRTH_COST);
  if (ref === 'childCare') return tt(CHILD_CARE_HOURS);
  return { value: amount ?? 0, source: 'template' };
}

function buildWorld(inp: CustomScenarioInput, spec: CustomWorldSpec, user: CustomUserValues, i: number): World {
  const id = String.fromCharCode(97 + i);
  const tier = spec.tier ?? inp.cityTier;
  const H = inp.horizonYears * 12;
  const stability: Stability = user.stability ?? spec.stability ?? 'normal';
  const st = STABILITY[stability];
  const feeling: Feeling = user.feeling ?? spec.feeling ?? 'neutral';
  const trait = st.trait;
  const d = TRAIT_DEFAULTS[trait];
  const salaryRow = typicalSalary(tier, inp.ageBand);

  // Income (gross; a take-home figure is converted). Unstable incomes are drawn from a wide range in every future.
  let income: Num;
  if (user.income !== undefined) {
    const net = user.incomeKind === 'net';
    const gross = net ? grossFromNet(user.income) : user.income;
    income = { value: gross, source: 'user', quote: `自定义：月收入${user.income}元（${net ? '到手' : '税前'}）`, note: net ? `到手 ¥${user.income} ≈ 税前 ¥${gross}（按默认五险一金和个税推算）` : undefined };
  } else if (spec.income !== undefined || spec.incomeFactor !== undefined) {
    const v = spec.income ?? Math.round((salaryRow.value * (spec.incomeFactor ?? 1)) / 100) * 100;
    income = { value: v, min: Math.round(v * st.spread[0]), max: Math.round(v * st.spread[1]), source: 'template', note: spec.notes?.income ?? '模板默认' };
  } else {
    income = tt(salaryRow);
  }
  if (stability === 'unstable' && income.value > 0) {
    income = { ...income, min: Math.round(income.value * st.spread[0]), max: Math.round(income.value * st.spread[1]), note: `${income.note ? income.note + '；' : ''}收入不稳定：每种未来在30%–250%之间抽` };
  }
  const hours = field('hours', spec, user, () => ({ value: d.hours[1], min: d.hours[0], max: d.hours[2], source: 'typical_table', note: `${d.status}: ${d.note}` }));
  const commute = field('commute', spec, user, () => tt(COMMUTE_MIN[tier]));
  const housing = field('housing', spec, user, () => tt(typicalRent(tier, inp.ageBand, inp.hasPartner)));
  const living = field('living', spec, user, () => tt(LIVING[tier]));
  const oneOff = field('oneOff', spec, user, () => ({ value: 0, source: 'template', note: '没有一次性花费' }));
  const startAfter = Math.max(0, Math.round(field('startAfter', spec, user, () => ({ value: 0, source: 'template' })).value));
  const noIncome = income.value <= 0;
  const startsLater = !noIncome && startAfter > 0 && startAfter < H;
  const homeFrom = spec.homeCostsFrom ?? 1;
  const startKind = user.startKind ?? spec.startKind ?? 'start';
  // A world with no income at all keeps its unpaid hours as a time item, so its months out are 'rest'.
  const outKind: OutKind = noIncome ? 'rest' : user.outKind ?? spec.outKind ?? (startKind === 'start' ? 'build' : 'rest');

  const expenses: CashItem[] = [
    { id: 'rent', name: '住房', amount: housing, frequency: 'monthly', start: homeFrom, growthPctPerYear: n(0, -0.03, 0.03), category: 'rent' },
    { id: 'living', name: '生活费', amount: living, frequency: 'monthly', start: homeFrom, growthPctPerYear: n(0.01), category: 'living', discretionary: true },
  ];
  const incomes: CashItem[] = [];
  if (oneOff.value < 0) expenses.push({ id: 'oneoff', name: '一次性花费', amount: { ...oneOff, value: -oneOff.value }, frequency: 'once', start: 1, category: 'one_off', planned: true });
  if (oneOff.value > 0) incomes.push({ id: 'oneoff', name: '一次性收入', amount: oneOff, frequency: 'once', start: 1, category: 'one_off' });
  const timeItems: TimeItem[] = [];
  const emotions: EmotionItem[] = emotionDefaults({ id, traits: [], isNewJob: !!spec.newJob }, noIncome ? 0 : hours.value, noIncome ? 0 : commute.value);
  // Unpaid hours (e.g. a world with no income that still works or cares).
  if (noIncome && hours.value > 0) timeItems.push({ id: 'unpaid', name: '投入的时间', hoursPerWeek: hours, kind: 'other', start: 1 });
  const fl = FEELING[feeling];
  if (fl.score !== 0) {
    emotions.push({ id: `${id}:feeling`, name: `感觉${fl.label}`, tag: 'other',
      score: user.feeling ? { value: fl.score, source: 'user', quote: `自定义：感觉${fl.label}` } : { value: fl.score, source: 'template', note: spec.notes?.feeling ?? fl.note },
      residual: fl.residual, halfLifeMonths: fl.halfLifeMonths, start: 1 });
  }
  let children = 0;
  (spec.extras ?? []).forEach((x, k) => {
    if (user.extrasOff?.includes(k)) return;
    const xid = `x${k}`;
    // Adapt end-of-horizon car resale value when the player changes horizonYears (3y / 5y / 10y).
    const isCarResale = inp.templateId === 'car' && x.once && x.kind === 'income' && x.from === 60;
    const from = isCarResale ? H : (x.from ?? 1);
    if (from > H) return;
    const note = x.note;
    if (x.kind === 'cost' || x.kind === 'income') {
      const base = extraNum(x.amount, x.ref, tier);
      const resaleFactor = isCarResale ? (H <= 36 ? 1.375 : H >= 120 ? 0.375 : 1) : 1;
      const f = (x.share ?? 1) * resaleFactor;
      const r = (v: number | undefined) => (v === undefined ? undefined : Math.round(v * f));
      const amount: Num = { value: r(base.value)!, min: r(base.min), max: r(base.max), source: 'template', note };
      const item: CashItem = { id: xid, name: x.name, amount, frequency: x.once ? 'once' : 'monthly', start: from, end: x.to, category: x.kind === 'cost' ? (x.once ? 'one_off' : 'living') : 'other_income' };
      // Paid only while not in work; a world that is in work from month 1 has no such months.
      if (x.whileOut) { if (!startsLater && !noIncome) return; item.whileOut = true; }
      if (x.ref === 'childCost') children++;
      (x.kind === 'cost' ? expenses : incomes).push(item);
    } else if (x.kind === 'time') {
      timeItems.push({ id: xid, name: x.name, hoursPerWeek: { ...extraNum(x.hours, x.ref, tier), source: 'template', note }, kind: x.timeKind ?? 'other', start: from, end: x.to });
    } else {
      emotions.push({ id: `${id}:${xid}`, name: x.name, tag: x.tag ?? 'other', score: { value: x.score ?? 0, source: 'template', note },
        residual: x.residual ?? 0.5, halfLifeMonths: x.halfLifeMonths ?? 6, start: from, end: x.to });
    }
  });

  // Risks: tailored per domain focus so life decisions (baby / car / saving / relocate / sidejob) stay on-theme
  // instead of flooding the player with job-hopping cards, while preserving realistic background risks.
  const focus: WorldFocus | undefined = spec.focus;
  const skipRisks = new Set<string>(['relocate']);
  if (stability === 'unstable') { skipRisks.add('promotion'); skipRisks.add('headhunter'); skipRisks.add('side_income'); }
  if (focus === 'baby_yes' || focus === 'baby_wait') { skipRisks.add('headhunter'); skipRisks.add('side_income'); skipRisks.add('partner_move'); skipRisks.add('promotion'); }
  else if (focus === 'car_buy' || focus === 'car_no') { skipRisks.add('headhunter'); skipRisks.add('side_income'); skipRisks.add('promotion'); }
  else if (focus === 'fire_save' || focus === 'fire_enjoy') { skipRisks.add('headhunter'); skipRisks.add('side_income'); }
  else if (focus === 'relocate_apart' || focus === 'relocate_move') { skipRisks.add('partner_move'); skipRisks.add('side_income'); }
  else if (focus === 'sidejob_yes' || focus === 'sidejob_no') { skipRisks.add('side_income'); skipRisks.add('headhunter'); }
  else if (focus === 'hometown_back') { skipRisks.add('headhunter'); }

  const lossNum: Num = { value: st.loss[1], min: st.loss[0], max: st.loss[2], source: user.stability ? 'user' : 'template', note: `${st.label}：${st.note}`,
    quote: user.stability ? `自定义：收入${st.label}` : undefined };
  const risks: Risk[] = jobRisks([trait], false, 0)
    .filter((r) => !skipRisks.has(r.id))
    .map((r) => {
      if (r.id === 'overtime' && stability === 'unstable') {
        return { ...r, name: '旺季赶工', card: { title: '旺季赶工', kind: 'risk' as const } };
      }
      if (r.id !== 'layoff') return r;
      const base = { ...r, probPerYear: lossNum, baseRate: assumption(`约 ${Math.round(st.loss[1] * 100)}%（按「${st.label}」估算）`) };
      if (stability !== 'unstable') return base;
      return { ...base, name: '收入断了', keyMoment: 'C1', card: { title: '收入断了', kind: 'risk' as const }, chains: [],
        effects: [{ kind: 'job' as const, action: 'unemployed' as const }, { kind: 'moodShock' as const, value: -4 }] };
    });
  if (st.swing > 0) {
    risks.push({ id: 'income_swing', catalogId: 'income_swing', name: '收入下滑', probPerYear: n(st.swing), requiresEmployed: true, cooldownMonths: 6, durationMonths: 4,
      effects: [{ kind: 'salary', multiplier: n(0.6, 0.4, 0.8), months: 4 }, { kind: 'moodShock', value: -2 }], severity: { lossMonthsOfTakeHome: 1.6 },
      card: { title: '收入下滑', kind: 'risk' }, baseRate: assumption(`约 ${Math.round(st.swing * 100)}%（估算）`) });
    risks.push({ id: 'income_jump', catalogId: 'income_jump', name: '收入大涨', probPerYear: n(0.12), requiresEmployed: true, fromMonth: 6, cooldownMonths: 12,
      effects: [{ kind: 'salary', multiplier: n(1.25, 1.1, 1.6) }, { kind: 'moodShock', value: 3 }], severity: {},
      card: { title: '收入大涨', kind: 'boost' }, baseRate: assumption('约 12%（估算）') });
  }
  if (focus === 'baby_yes') {
    risks.push({ id: 'child_sick', catalogId: 'child_sick', name: '娃半夜发烧', probPerYear: n(0.32), fromMonth: 11, maxOccurrences: 2, cooldownMonths: 12,
      effects: [], keyMoment: 'B4', severity: { lossCash: 2500 }, card: { title: '娃生病跑医院', kind: 'risk' }, baseRate: assumption('约 32%（婴幼儿常见突发，估算）') });
  } else if (focus === 'car_buy') {
    risks.push({ id: 'car_incident', catalogId: 'car_incident', name: '车子刮蹭维修', probPerYear: n(0.24), fromMonth: 4, maxOccurrences: 2, cooldownMonths: 12,
      effects: [], keyMoment: 'CAR2', severity: { lossCash: 3000 }, card: { title: '车子刮蹭维修', kind: 'risk' }, baseRate: assumption('约 24%（估算）') });
  } else if (focus === 'fire_save') {
    risks.push({ id: 'market_dip', catalogId: 'market_dip', name: '理财基金大跌', probPerYear: n(0.2), fromMonth: 18, maxOccurrences: 2, cooldownMonths: 18,
      effects: [], keyMoment: 'F3', severity: { lossCash: 8000 }, card: { title: '理财基金大跌', kind: 'risk' }, baseRate: assumption('约 20%（估算）') });
  }

  const checkinMonths: Record<string, number> = {};
  const keyMoments: string[] = ['KS2'];
  const addCheckin = (kmId: string, month: number) => {
    if (month <= H) {
      keyMoments.push(kmId);
      checkinMonths[kmId] = month;
    }
  };
  const focusCheckins: Partial<Record<WorldFocus, Array<[string, number]>>> = {
    baby_yes: [['B1', 10], ['B2', 22], ['B3', 36]],
    baby_wait: [['B0', 18], ['B0B', 36]],
    car_buy: [['CAR1', 12], ['CAR3', 36]],
    car_no: [['CAR0', 12], ['CAR0B', 30]],
    fire_save: [['F1', 12], ['F2', 30], ['F4', 54]],
    fire_enjoy: [['F0', 12], ['F2', 30], ['F0B', 54]],
    relocate_apart: [['R1', 12], ['R1B', 30]],
    relocate_move: [['R2', 18], ['R2B', 36]],
    sidejob_yes: [['SJ1', 9], ['SJ2', 24]],
    sidejob_no: [['SJ0', 12], ['SJ0B', 24]],
    hometown_back: [['HT1', 12], ['HT2', 30]],
    hometown_stay: [['HT0', 12], ['HT0B', 30]],
  };
  const customCheckins = focus ? focusCheckins[focus] : undefined;
  const keepJ5 = !(focus === 'baby_yes' || focus === 'baby_wait' || focus === 'car_buy' || focus === 'car_no');
  if (keepJ5) keyMoments.push('J5');

  if (customCheckins) {
    for (const [kmId, month] of customCheckins) addCheckin(kmId, month);
    if (startsLater) {
      const km = startKind === 'search' ? 'C4' : 'C3';
      addCheckin(km, startAfter + 1);
    }
  } else {
    if (focus === 'abroad_go') addCheckin('AB1', 6);
    const yearlyKm = focus === 'gap_rest' ? 'GAP1' : stability === 'unstable' ? 'C5' : 'KS3';
    keyMoments.push(yearlyKm);
    if (startsLater) {
      const km = startKind === 'search' ? 'C4' : 'C3';
      keyMoments.push(km);
      checkinMonths[km] = startAfter + 1;
      // Yearly check-in one year after income starts (a search takes about 3 months), not at month 12.
      const y1 = startAfter + 12 + (startKind === 'search' ? 3 : 0);
      if (y1 <= H) checkinMonths[yearlyKm] = y1; else keyMoments.splice(keyMoments.indexOf(yearlyKm), 1);
    }
  }
  return {
    id, name: spec.name, color: id, traits: [trait, 'custom'],
    employment: {
      grossMonthly: income,
      // A typed income is taken as all there is (12 months). A job paid at the typical or template rate gets the
      // usual year-end bonus months like the job pack; an unstable income (own business) has none.
      monthsPerYear: user.income !== undefined || stability === 'unstable'
        ? { value: 12, source: 'template', note: '自定义：月收入按一年12个月算' }
        : { value: d.mpy[1], min: d.mpy[0], max: d.mpy[2], source: 'typical_table', note: `${d.status}: 含年终奖（${d.note}）` },
      bonusMonth: 2,
      raisePctPerYear: spec.raisePct !== undefined ? { value: spec.raisePct, source: 'template', note: spec.notes?.raisePct ?? '模板默认' }
        : { value: d.raise[1], min: d.raise[0], max: d.raise[2], source: 'typical_table', note: `${d.status}: ${d.note}` },
      raiseMonth: 4,
      workHoursPerWeek: hours,
      commuteMinutesOneWay: commute,
      workDaysPerWeek: 5,
      commuteCostMonthly: spec.commuteCost !== undefined && user.commute === undefined
        ? { value: spec.commuteCost, source: 'template', note: spec.notes?.commute ?? '模板默认' }
        : { value: Math.round(commute.value * 12), source: 'derived' },
      tenureMonths: startsLater || noIncome || spec.newJob ? 0 : 12,
      startsOut: noIncome || startsLater,
      outKind,
      jobKind: spec.jobKind,
      probationMonths: 0,
      siRates: SI_DEFAULT,
      employerHousingFundRate: SI_DEFAULT.housingFund,
      specialDeductionsMonthly: SPECIAL_DEDUCTION + children * CHILD_DEDUCTION.value,
      bonusTaxMode: 'separate',
    },
    incomes, expenses, timeItems, emotions, risks, keyMoments, checkinMonths,
    salaryRefs: { fallback: tt(salaryRow) },
  };
}

export function buildCustomScenario(inp: CustomScenarioInput): Scenario {
  const savings: Num = inp.savings === 'skip'
    ? tt(SAVINGS_BY_AGE[inp.ageBand])
    : { ...SAVINGS_BANDS[inp.savings], source: 'user', note: `你选的：${SAVINGS_BANDS[inp.savings].label}` };
  return {
    id: inp.id, schemaVersion: 1, createdAt: inp.now, updatedAt: inp.now,
    title: inp.title, sentence: inp.sentence, pack: 'custom', packVersion: `${CUSTOM_PACK_VERSION}:${inp.templateId}`,
    locale: 'cn', localeVersion: 'cn-2026.11', currency: 'CNY',
    startCalendarMonth: inp.startCalendarMonth, horizonMonths: inp.horizonYears * 12, masterSeed: inp.masterSeed, runs: 500,
    style: inp.style, session: inp.session,
    profile: { ageBand: inp.ageBand, cityTier: inp.cityTier, hasPartner: inp.hasPartner },
    baseline: {
      savings, sleepHoursPerWeek: 56, choreHoursPerWeek: 14, moodBaseline: 0,
      cashYield: { value: 0.015, source: 'research_default', note: '活期/稳健理财年化估算' }, debtRate: 0.18,
    },
    weights: { money: 0.25, time: 0.25, risk: 0.25, emotion: 0.25 },
    plannedEvents: [],
    options: inp.worlds.slice(0, 3).map((w, i) => buildWorld(inp, w.spec, w.user, i)),
  };
}
