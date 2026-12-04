// Pack 1: Job change (manual 7.3, 7.4). Pure data except the scenario builder at the bottom.
// All probabilities and effect sizes are assumptions (shown as such on card backs).
import type { KeyMomentDef, Num, Risk, Scenario, Style, World, AgeBand, Session, EmotionItem, CashItem, TimeItem } from '../../engine/types.ts';
import {
  CHILD_CARE_HOURS, CHILD_COST, CHILD_DEDUCTION, COMMUTE_MIN, LIVING, OWNED_HOME_COST, RENT_ONE_BEDROOM, SAVINGS_BANDS, SAVINGS_BY_AGE, SI_DEFAULT, TRAIT_DEFAULTS, typicalRent, typicalSalary,
  type Ranged, type SavingsBand, type Tier,
} from '../locale-cn.ts';
import { OUT_STATES, PREP_STATES } from '../situation.ts';

export const JOB_PACK_VERSION = 'job-0.1';

const n = (value: number, min?: number, max?: number): Num => ({ value, min, max, source: 'template' });
const searchStd = { months: n(4, 2, 9), salaryMultiplier: n(0.95, 0.85, 1.05) };

// ---------- Key moments ----------

export const JOB_KEY_MOMENTS: Record<string, KeyMomentDef> = {
  KS1: {
    id: 'KS1', pack: 'shared', title: '家里急用钱', icon: 'family', heavy: true, priority: 8,
    story: '家里突然需要一笔钱。', trigger: { kind: 'risk', riskId: 'family_need' }, allowCustom: true,
    options: [
      { id: 'pay_full', label: '全部承担', hint: '整笔都出，存款少一大块；心里踏实', riskLevel: 'high', effects: [{ kind: 'cash', eventFactor: -1 }, { kind: 'moodShock', value: 1 }] },
      { id: 'pay_half', label: '出一半', hint: '出一半，剩下的家里想办法；心里有点过意不去', riskLevel: 'mid', effects: [{ kind: 'cash', eventFactor: -0.5 }, { kind: 'moodShock', value: -1 }] },
      { id: 'cant', label: '现在实在拿不出', hint: '存款不动，但心情明显变差，内疚会持续一两年', riskLevel: 'low',
        effects: [{ kind: 'moodShock', value: -3 }, { kind: 'emotionItem', tag: 'other', name: '内疚', score: n(-2), residual: 0.5, halfLifeMonths: 6, months: 24 }] },
    ],
    auto: {
      cautious: [{ when: { runwayLt: 6 }, pick: 'pay_half' }, { pick: 'pay_full' }],
      balanced: [{ when: { runwayGte: 4 }, pick: 'pay_full' }, { pick: 'pay_half' }],
      bold: [{ when: { runwayGte: 3 }, pick: 'pay_full' }, { pick: 'pay_half' }],
    },
    // D58: a student or exam candidate has no pay; the study pack books a shortfall as owed to family at 0% (Q13).
    variants: [
      { when: { packs: ['study'], states: [...PREP_STATES] }, story: '家里突然需要一笔钱。你还在备考，没有收入，但也想帮一把。',
        options: { pay_full: { hint: '整笔都出：先动自己的存款，不够的先欠着（不计利息）；心里踏实' }, cant: { hint: '还在备考，实在拿不出；心情明显变差，内疚会持续一两年' } } },
      { when: { packs: ['study'], states: ['undergrad', 'enrolled', 'admitted'] }, story: '家里突然需要一笔钱。你还在读书，没有收入，但也想帮一把。',
        options: { pay_full: { hint: '整笔都出：先动自己的存款，不够的先欠着（不计利息）；心里踏实' }, cant: { hint: '还在读书，实在拿不出；心情明显变差，内疚会持续一两年' } } },
      { when: { packs: ['study'], states: ['onboarding', 'waiting', 'searching'] }, story: '家里突然需要一笔钱。你还没开始上班，但也想帮一把。',
        options: { pay_full: { hint: '整笔都出：先动自己的存款，不够的先欠着（不计利息）；心里踏实' }, cant: { hint: '还没开始上班，实在拿不出；心情明显变差，内疚会持续一两年' } } },
      { when: { states: ['resting', 'searching', 'building', 'studying'] }, options: { cant: { hint: '现在没有收入，实在拿不出；心情明显变差，内疚会持续一两年' } } },
    ],
  },
  KS2: {
    id: 'KS2', pack: 'shared', title: '快熬不动了', icon: 'battery', heavy: true, priority: 8,
    story: '连续几个月提不起劲，身体在报警。', trigger: { kind: 'condition', cond: 'burnout_on' }, requires: ['employed'], allowCustom: true,
    options: [
      { id: 'time_off', label: '休两周假', hint: '下个月每周少干20小时，心情回升；之后半年升职机会略降', riskLevel: 'low',
        effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(-20), months: 1 }, { kind: 'moodShock', value: 3 }, { kind: 'riskScale', riskId: 'promotion', factor: 0.9, months: 6 }] },
      { id: 'push', label: '咬牙硬扛', hint: '工作照旧，但身体在透支：接下来半年突发大病的风险几乎翻倍，心情也会更差', riskLevel: 'mid',
        effects: [{ kind: 'riskScale', riskId: 'health', factor: 1.8, months: 6 }, { kind: 'moodShock', value: -1 }] },
      { id: 'quit', label: '辞职休整', hint: '下个月离职找工作：一般4个月左右找到（2–9个月），工资约为现在的85%–105%', riskLevel: 'high', tags: ['left_high_pressure', 'job_change'],
        effects: [{ kind: 'job', action: 'search', startDelay: 1, ...searchStd }, { kind: 'moodShock', value: 2 }] },
    ],
    auto: {
      cautious: [{ pick: 'time_off' }],
      balanced: [{ pick: 'time_off' }],
      bold: [{ when: { runwayGte: 9 }, pick: 'quit' }, { pick: 'push' }],
    },
    variants: [
      { when: { kinds: ['custom.startup.1'] }, options: { time_off: { hint: '下个月每周少干20小时，心情回升' },
        quit: { label: '停下来，去找份工作', hint: '下个月停掉生意去找工作：一般4个月左右找到（2–9个月），收入约为现在的85%–105%' } } },
      { when: { jobKinds: ['civil'] }, options: { quit: { hint: '下个月辞职（编制就没了）去找工作：一般4个月左右找到（2–9个月），工资约为现在的85%–105%' } } },
    ],
  },
  KS3: {
    id: 'KS3', pack: 'shared', title: '干满一年了，接下来呢？', icon: 'calendar', priority: 7,
    story: '在这儿干满一年了。看看这一年过得怎么样，接下来一年你想怎么过？', trigger: { kind: 'checkin', month: 12 }, requires: ['employed'], allowCustom: true,
    options: [
      { id: 'stay', label: '照旧', hint: '工作和收入都不变', riskLevel: 'low', effects: [] },
      { id: 'change', label: '少干点', hint: '每周少干5小时，工资少3%；接下来一年升职机会略降', riskLevel: 'mid',
        effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(-5) }, { kind: 'salary', multiplier: n(0.97) }, { kind: 'riskScale', riskId: 'promotion', factor: 0.8, months: 12 }] },
      { id: 'look', label: '边干边看机会', hint: '接下来一年猎头找上你的机会翻到 3 倍；前 3 个月每周多花 3 小时投简历', riskLevel: 'high',
        effects: [{ kind: 'riskScale', riskId: 'headhunter', factor: 3, months: 12 }, { kind: 'hours', timeKind: 'other', deltaPerWeek: n(3), months: 3 }] },
    ],
    auto: {
      cautious: [{ pick: 'stay' }],
      balanced: [{ when: { moodStatLt: 35 }, pick: 'change' }, { pick: 'stay' }],
      bold: [{ when: { moodStatLt: 45 }, pick: 'look' }, { pick: 'stay' }],
    },
    variants: [
      // One's own business: no salary, no promotion, no headhunters (the unstable world has none of those risks).
      { when: { kinds: ['custom.startup.1'] }, title: '自己干满一年了，接下来呢？', story: '自己干满一年了。看看这一年过得怎么样，接下来一年你想怎么过？',
        options: { stay: { hint: '投入和收入都不变' }, change: { hint: '每周少干5小时，收入少3%' },
          look: { label: '边干边看别的机会', hint: '接下来 3 个月每周花 3 小时看看外面的路子（自己单干，全靠主动找机会）' } } },
      { when: { jobKinds: ['civil'] }, title: '在单位干满一年了，接下来呢？', story: '在单位干满一年了，节奏慢慢摸熟。接下来一年你想怎么安排？',
        options: { stay: { hint: '节奏和待遇都不变，稳稳当当过' }, change: { label: '少加班多顾家', hint: '每周少忙5小时、绩效略少3%，日子轻松一点' },
          look: { label: '看看外面的企业机会', hint: '未来一年有企业来挖你的机会翻到 3 倍；前 3 个月每周多花 3 小时准备' } } },
    ],
  },
  KS4: {
    id: 'KS4', pack: 'shared', title: '身体亮红灯', icon: 'health', heavy: true, priority: 9,
    story: '体检结果不太好，需要治疗。', trigger: { kind: 'risk', riskId: 'health' }, allowCustom: true,
    options: [
      { id: 'treat_full', label: '好好治疗', hint: '治疗费全付，接下来2个月每周少干10小时去治疗', riskLevel: 'low', effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(-10), months: 2 }] },
      { id: 'minimum', label: '先简单处理', hint: '治疗费省一半，但未来一年再出健康问题的风险翻倍', riskLevel: 'high',
        effects: [{ kind: 'cash', eventFactor: 0.5 }, { kind: 'riskScale', riskId: 'health', factor: 2, months: 12 }] },
      { id: 'long_break', label: '停下来休养', hint: '停职休养 3 个月，之后重返职场薪资持平；心情明显回升', riskLevel: 'mid', onlyIf: 'employed',
        effects: [{ kind: 'job', action: 'search', months: n(3), salaryMultiplier: n(1), searchHoursPerWeek: 0 }, { kind: 'moodShock', value: 2 }] },
      // D58: without a job there is no job to stop; "停工休养" used to start a job search for a student.
      { id: 'rest_out', label: '先停下来养病', hint: '治疗费全付；手头的事先放一放，心情回升一些', riskLevel: 'mid', onlyIf: 'not_employed',
        effects: [{ kind: 'moodShock', value: 2 }] },
    ],
    auto: { cautious: [{ pick: 'treat_full' }], balanced: [{ pick: 'treat_full' }], bold: [{ pick: 'treat_full' }] },
    variants: [{ when: { states: [...OUT_STATES] }, options: { treat_full: { hint: '治疗费全付，按医生说的好好治' } } }],
  },
  J2: {
    id: 'J2', pack: 'job', title: '被裁员', icon: 'box', heavy: true, priority: 10,
    story: '公司"优化"了一批人，你在名单上。', trigger: { kind: 'risk', riskId: 'layoff' }, allowCustom: true,
    options: [
      { id: 'rest', label: '先休息3个月', hint: '先歇3个月再找，心情好一点；找工作一般要4个月左右（2–9个月）', riskLevel: 'high',
        effects: [{ kind: 'moodShock', value: 2 }, { kind: 'job', action: 'search', startDelay: 3, ...searchStd }] },
      { id: 'hunt', label: '马上找工作', hint: '马上开始找：一般 4 个月左右找到，工资约为原来的 85%–105%；心里有点低落', riskLevel: 'mid',
        effects: [{ kind: 'moodShock', value: -1 }, { kind: 'job', action: 'search', ...searchStd }] },
      { id: 'lower', label: '先找个低薪工作过渡', hint: '1个月内上岗，但工资只有原来的70%–90%，会有点憋屈', riskLevel: 'low', tags: ['left_high_pressure'],
        effects: [{ kind: 'job', action: 'search', months: n(1), salaryMultiplier: n(0.8, 0.7, 0.9) },
          { kind: 'emotionItem', tag: 'other', name: '降薪将就', score: n(-2), residual: 0.5, halfLifeMonths: 6 }] },
    ],
    auto: {
      cautious: [{ when: { runwayLt: 6 }, pick: 'lower' }, { pick: 'hunt' }],
      balanced: [{ when: { runwayGte: 9 }, pick: 'rest' }, { pick: 'hunt' }],
      bold: [{ when: { runwayGte: 6 }, pick: 'rest' }, { pick: 'hunt' }],
    },
    variants: [
      { when: { causes: ['probation_fail'] }, title: '试用期没过', story: '试用期还没过完，人事约你谈话：没能转正。' },
      { when: { jobKinds: ['civil'] }, title: '岗位被撤', story: '机构调整，你的岗位被撤了。' },
      { when: { jobKinds: ['contract'] }, title: '编外岗位缩减', story: '编外岗位缩减，你在名单上。' },
    ],
  },
  J3: {
    id: 'J3', pack: 'job', title: '升职机会', icon: 'arrow-up', priority: 7,
    story: '老板找你谈话：想让你带团队。', trigger: { kind: 'risk', riskId: 'promotion' }, requires: ['employed'], allowCustom: true,
    options: [
      { id: 'accept', label: '接下', hint: '工资 +15%，每周多干5小时；带团队有压力', riskLevel: 'high', tags: ['promotion_accepted'],
        effects: [{ kind: 'salary', multiplier: n(1.15) }, { kind: 'hours', timeKind: 'work', deltaPerWeek: n(5) }, { kind: 'moodShock', value: 3 },
          { kind: 'emotionItem', tag: 'workload', name: '管理压力', score: n(-1) }] },
      { id: 'decline', label: '婉拒', hint: '一切照旧，有点可惜；两年内再被提拔的机会减半', riskLevel: 'low', tags: ['declined_offer'],
        effects: [{ kind: 'moodShock', value: -1 }, { kind: 'riskScale', riskId: 'promotion', factor: 0.5, months: 24 }] },
      { id: 'smaller', label: '先带个小团队', hint: '工资 +8%，每周多干2小时', riskLevel: 'mid', tags: ['promotion_accepted'],
        effects: [{ kind: 'salary', multiplier: n(1.08) }, { kind: 'hours', timeKind: 'work', deltaPerWeek: n(2) }, { kind: 'moodShock', value: 1 }] },
    ],
    auto: {
      cautious: [{ when: { freeHoursGte: 20 }, pick: 'accept' }, { pick: 'smaller' }],
      balanced: [{ when: { freeHoursGte: 15 }, pick: 'accept' }, { pick: 'smaller' }],
      bold: [{ pick: 'accept' }],
    },
    variants: [
      { when: { jobKinds: ['civil', 'contract'] }, title: '有提拔机会', story: '领导找你谈话：想让你多挑点担子。',
        options: { accept: { hint: '工资 +15%，每周多干5小时；担子重了有压力' }, smaller: { label: '先挑个轻点的担子' } } },
    ],
  },
  J4: {
    id: 'J4', pack: 'job', title: '猎头来电', icon: 'phone', priority: 6,
    story: '一个猎头打来电话，说有个不错的机会。', trigger: { kind: 'risk', riskId: 'headhunter' }, requires: ['employed'], allowCustom: true,
    options: [
      { id: 'jump', label: '跳！', hint: '换到新公司，工资约 +10%–35%，有6个月试用期', riskLevel: 'high', tags: ['jump', 'job_change'],
        effects: [{ kind: 'job', action: 'new_job', salaryMultiplier: n(1.2, 1.1, 1.35), probationMonths: 6, jobKind: 'private', clearRiskScale: ['layoff'] },
          { kind: 'emotionItem', tag: 'learning', name: '新环境', score: n(2) }] },
      { id: 'negotiate', label: '拿去谈涨薪', hint: '过半机会能涨薪 10%；没谈成心情低落一阵，半年内升职机会减半', riskLevel: 'mid',
        effects: [{ kind: 'chance', prob: 0.55, then: [{ kind: 'salary', multiplier: n(1.1) }, { kind: 'moodShock', value: 1 }],
          else: [{ kind: 'moodShock', value: -1 }, { kind: 'riskScale', riskId: 'promotion', factor: 0.5, months: 6 }] }] },
      { id: 'ignore', label: '不理', hint: '什么都不变', riskLevel: 'low', tags: ['declined_offer'], effects: [] },
    ],
    auto: { cautious: [{ pick: 'ignore' }], balanced: [{ pick: 'negotiate' }], bold: [{ pick: 'jump' }] },
    variants: [
      { when: { jobKinds: ['civil', 'contract'] }, title: '有企业来挖人', story: '以前的同学拉你去企业，开的工资不低。',
        options: { jump: { label: '辞职去企业', hint: '离开体制去企业：工资约 +10%–35%，有6个月试用期' },
          negotiate: { label: '找领导聊聊', hint: '过半机会换个更好的岗位、待遇涨约 10%；没成心情低落一阵，半年内提拔机会减半' } } },
    ],
  },
  J5: {
    id: 'J5', pack: 'job', title: '35岁关口', icon: 'hourglass', priority: 5,
    story: '35岁了。身边开始有人聊"中年危机"。', trigger: { kind: 'age', age: 35 }, requires: ['employed'], allowCustom: true,
    options: [
      { id: 'keep', label: '照常', hint: '什么都不变', riskLevel: 'mid', effects: [] },
      { id: 'upskill', label: '充电学习', hint: '接下来一年每周学 6 小时、花 ¥2 万；以后被裁的风险降低 30%，未来两年升职机会提高约 35%，心里更有底', riskLevel: 'low',
        effects: [{ kind: 'hours', timeKind: 'learning', deltaPerWeek: n(6), months: 12 }, { kind: 'cash', amount: n(-20000), category: 'one_off' },
          { kind: 'riskScale', riskId: 'layoff', factor: 0.7 }, { kind: 'riskScale', riskId: 'promotion', factor: 1.35, months: 24 },
          { kind: 'emotionItem', tag: 'learning', name: '充电底气', score: n(1.5), residual: 0.4, halfLifeMonths: 6, months: 18 }] },
      { id: 'planb', label: '搞个副业', hint: '两年里每周多干8小时副业；一半机会半年后每月多赚约¥1000–8000', riskLevel: 'high',
        effects: [{ kind: 'hours', timeKind: 'other', deltaPerWeek: n(8), months: 24 },
          { kind: 'income', monthlyAmount: n(3000, 1000, 8000), startDelay: 6, successProb: 0.5, months: 18 }] },
    ],
    auto: { cautious: [{ pick: 'upskill' }], balanced: [{ pick: 'upskill' }], bold: [{ pick: 'planb' }] },
    variants: [
      { when: { kinds: ['custom.startup.1'] }, options: { upskill: { hint: '接下来一年每周学 6 小时、花 ¥2 万；以后断收入的风险降低 30%' }, planb: { label: '再开一条财路' } } },
    ],
  },
  J6: {
    id: 'J6', pack: 'job', title: '另一半去外地', icon: 'map', priority: 8,
    story: '另一半拿到了外地的好工作机会。', trigger: { kind: 'risk', riskId: 'partner_move' }, requires: ['has_partner'], allowCustom: true,
    options: [
      { id: 'together', label: '一起走', hint: '一起搬走，约2个月后找到新工作，工资约为现在的90%', riskLevel: 'high', tags: ['moved_city', 'job_change'],
        effects: [{ kind: 'job', action: 'search', months: n(2), salaryMultiplier: n(0.9) },
          { kind: 'emotionItem', tag: 'family_proximity', name: '在一起', score: n(2) }] },
      { id: 'distance', label: '异地', hint: '每月多花约 ¥2000 来回跑，两地分居心里难免失落', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(2000), category: 'event' },
          { kind: 'emotionItem', tag: 'family_proximity', name: '异地', score: n(-3), residual: 0.6 }] },
      { id: 'declines', label: '劝TA留下', hint: 'TA 留下了，但心里多少有点遗憾，低落一阵', riskLevel: 'low', effects: [{ kind: 'moodShock', value: -2 }] },
    ],
    auto: { cautious: [{ pick: 'declines' }], balanced: [{ pick: 'together' }], bold: [{ pick: 'together' }] },
  },
  J7: {
    id: 'J7', pack: 'job', title: '公司搬迁', icon: 'building', priority: 6,
    story: '公司要搬到城市另一头。', trigger: { kind: 'risk', riskId: 'relocate' }, requires: ['employed'], allowCustom: true,
    options: [
      { id: 'follow', label: '不搬家，忍受远通勤', hint: '单程通勤多30分钟', riskLevel: 'low', effects: [{ kind: 'commute', deltaMinutesOneWay: n(30) }] },
      { id: 'move_near', label: '搬去公司附近租房', hint: '搬家花¥3500、每月房租多¥500，但单程通勤反倒少15分钟，省出精力', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(-3500), category: 'moving' }, { kind: 'expense', monthlyDelta: n(500), category: 'rent' },
          { kind: 'commute', deltaMinutesOneWay: n(-15) }, { kind: 'moodShock', value: 1 }] },
      { id: 'remote', label: '争取每周2天远程', hint: '四成机会谈成，通勤时间少40%；谈不成就单程多30分钟', riskLevel: 'mid',
        effects: [{ kind: 'chance', prob: 0.4, then: [{ kind: 'commute', multiplier: 0.6 }], else: [{ kind: 'commute', deltaMinutesOneWay: n(30) }] }] },
      { id: 'leave', label: '走人', hint: '拿补偿金离开，然后找工作（一般4个月左右）', riskLevel: 'high', tags: ['job_change'],
        effects: [{ kind: 'severance' }, { kind: 'job', action: 'search', ...searchStd }] },
    ],
    auto: { cautious: [{ pick: 'follow' }], balanced: [{ pick: 'remote' }], bold: [{ pick: 'leave' }] },
  },
  J8: {
    id: 'J8', pack: 'job', title: '副业机会', icon: 'coin', priority: 3,
    story: '朋友拉你一起做点副业。', trigger: { kind: 'risk', riskId: 'side_income' }, allowCustom: true,
    options: [
      { id: 'take', label: '全力投入', hint: '两年里每周多花8小时；六成机会3个月后每月多赚约¥1000–6000', riskLevel: 'high',
        effects: [{ kind: 'hours', timeKind: 'other', deltaPerWeek: n(8), months: 24 },
          { kind: 'income', monthlyAmount: n(3000, 1000, 6000), startDelay: 3, successProb: 0.6, months: 21 }] },
      { id: 'try_light', label: '先轻度试水', hint: '一年里每周只花 4 小时；过半机会 3 个月后每月多赚 ¥800–2500，不容易累垮', riskLevel: 'mid',
        effects: [{ kind: 'hours', timeKind: 'other', deltaPerWeek: n(4), months: 12 },
          { kind: 'income', monthlyAmount: n(1500, 800, 2500), startDelay: 3, successProb: 0.55, months: 9 }] },
      { id: 'skip', label: '算了', hint: '什么都不变', riskLevel: 'low', effects: [] },
    ],
    auto: { cautious: [{ pick: 'skip' }], balanced: [{ when: { freeHoursGte: 25 }, pick: 'try_light' }, { pick: 'skip' }], bold: [{ pick: 'take' }] },
    variants: [{ when: { states: [...OUT_STATES] }, title: '兼职机会', story: '朋友拉你一起做点兼职。' }],
  },
};

// ---------- Risks (event catalog, manual 7.2) ----------

const assumption = (label: string) => ({ kind: 'assumption' as const, label });

export function jobRisks(traits: string[], isNewJob: boolean, probationMonths: number): Risk[] {
  const trait = traits.find((t) => t in TRAIT_DEFAULTS) ?? 'other';
  const d = TRAIT_DEFAULTS[trait];
  const risks: Risk[] = [
    { id: 'layoff', catalogId: 'layoff', name: '裁员', probPerYear: { value: d.layoff[1], min: d.layoff[0], max: d.layoff[2], source: 'typical_table', note: d.note }, requiresEmployed: true,
      cooldownMonths: 6, effects: [{ kind: 'severance' }, { kind: 'job', action: 'unemployed' }, { kind: 'moodShock', value: -4 }],
      keyMoment: 'J2', major: true, severity: { lossMonthsOfTakeHome: 3 }, card: { title: '裁员', kind: 'risk' },
      chains: [{ id: 'family_help', title: '家人援手', delayMonths: 2, prob: 0.3, condition: 'runway_lt_1',
        effects: [{ kind: 'cash', amount: n(30000) }, { kind: 'moodShock', value: -1 }] }],
      influenceable: true, baseRate: assumption(`约 ${Math.round(d.layoff[1] * 100)}%（估算）`) },
    { id: 'promotion', catalogId: 'promotion', name: '升职', probPerYear: n(isNewJob ? 0.1 : 0.08), requiresEmployed: true, fromMonth: 12,
      maxOccurrences: 3, cooldownMonths: 12, effects: [], keyMoment: 'J3', severity: {}, card: { title: '升职机会', kind: 'boost' },
      influenceable: true, baseRate: assumption('约 8–10%（估算）') },
    { id: 'headhunter', catalogId: 'headhunter', name: '猎头', probPerYear: n(0.1), requiresEmployed: true, cooldownMonths: 6,
      effects: [], keyMoment: 'J4', severity: {}, card: { title: '猎头来电', kind: 'boost' }, influenceable: true, baseRate: assumption('约 10%（估算）') },
    { id: 'health', catalogId: 'health', name: '身体亮红灯', probPerYear: n(0.04), amount: n(15000, 5000, 40000), durationMonths: 2,
      effects: [{ kind: 'cash', eventFactor: -1 }, { kind: 'hours', timeKind: 'other', deltaPerWeek: n(5), months: 2 }, { kind: 'moodShock', value: -3 }],
      keyMoment: 'KS4', keyMomentIfAmountGte: 20000, severity: { lossCash: 18000 }, card: { title: '身体亮红灯', kind: 'risk' },
      chains: [{ id: 'followup', title: '复查治疗', delayMonths: 2, prob: 0.3, condition: 'always', effects: [{ kind: 'cash', amount: n(-5000) }] }],
      influenceable: true, baseRate: assumption('约 4%（估算）') },
    { id: 'family_need', catalogId: 'family_need', name: '家里急用钱', probPerYear: n(0.06), amount: n(30000, 10000, 80000),
      effects: [], keyMoment: 'KS1', major: true, severity: { lossCash: 35000 }, card: { title: '家里急用钱', kind: 'risk' }, baseRate: assumption('约 6%（估算）') },
    { id: 'minor_illness', catalogId: 'minor_illness', name: '小病', probPerYear: n(0.3), amount: n(1500, 1000, 3000),
      effects: [{ kind: 'cash', eventFactor: -1 }, { kind: 'moodShock', value: -1 }], severity: { lossCash: 1800 },
      card: { title: '感冒发烧', kind: 'risk' }, baseRate: assumption('约 30%（估算）') },
    { id: 'side_income', catalogId: 'side_income', name: '副业机会', probPerYear: n(0.08), cooldownMonths: 24, skipJobKinds: ['civil'], effects: [], keyMoment: 'J8',
      severity: {}, card: { title: '副业机会', kind: 'boost' }, baseRate: assumption('约 8%（公务员不涉及，估算）') },
    { id: 'partner_move', catalogId: 'partner_move', name: '另一半调动', probPerYear: n(0.06), requiresPartner: true, maxOccurrences: 1, effects: [], keyMoment: 'J6',
      severity: {}, card: { title: '另一半去外地', kind: 'neutral' }, baseRate: assumption('约 6%（估算）') },
  ];
  if (trait === 'big_company' || trait === 'startup') {
    risks.push({ id: 'overtime', catalogId: 'overtime', name: '加班季', probPerYear: n(0.25), durationMonths: 2, requiresEmployed: true,
      effects: [{ kind: 'hours', timeKind: 'work', deltaPerWeek: n(10), months: 2 }, { kind: 'moodShock', value: -1 }], severity: {},
      card: { title: '加班季', kind: 'risk' }, baseRate: assumption('约 25%（估算）') });
  }
  if (!isNewJob) {
    risks.push({ id: 'relocate', catalogId: 'relocate', name: '公司搬迁', probPerYear: n(0.04), maxOccurrences: 1, requiresEmployed: true,
      effects: [{ kind: 'moodShock', value: -1 }], keyMoment: 'J7', severity: {}, card: { title: '公司搬迁', kind: 'neutral' }, baseRate: assumption('约 4%（估算）') });
  }
  if (isNewJob && probationMonths > 0) {
    risks.push({ id: 'probation_fail', catalogId: 'probation_fail', name: '试用期未通过', probPerYear: n(0.08),
      windowMonths: [1, probationMonths], duringProbationOnly: true, effects: [{ kind: 'job', action: 'unemployed' }, { kind: 'moodShock', value: -4 }],
      keyMoment: 'J2', major: true, severity: { lossMonthsOfTakeHome: 3 }, card: { title: '试用期未通过', kind: 'risk' },
      baseRate: assumption('试用期内约 8%（估算）') });
  }
  return risks;
}

// ---------- Scenario builder ----------

export interface JobWorldInput {
  id: string;
  name: string;
  traits: string[];
  isNewJob: boolean;
  grossMonthly?: Num; // stated by the player (source 'user' with quote) or omitted → typical table
  workHoursPerWeek?: Num;
  commuteMinutesOneWay?: Num;
  probationMonths?: number;
  monthsPerYear?: Num; // e.g. 12 + 年终奖 months stated in the setup
}

/** Optional household facts from the setup's "更多情况" (shared by all worlds; the job doesn't change them). */
export interface JobHousehold {
  housing?: { kind: 'rent' | 'parents' | 'mortgage' | 'owned'; monthly?: Num };
  children?: number; // 0, 1 or 2
  obligationsMonthly?: Num; // 给家里 / 还贷款
}
export interface JobScenarioInput {
  id: string;
  title: string;
  sentence: string;
  ageBand: AgeBand;
  cityTier: 1 | 2 | 3 | 4;
  savings: SavingsBand | 'skip';
  style: Style;
  session: Session;
  hasPartner?: boolean;
  masterSeed: number;
  startCalendarMonth: number;
  worlds: JobWorldInput[];
  household?: JobHousehold;
  now: string; // ISO timestamp
}

const tt = (value: number, min?: number, max?: number, note?: string): Num => ({ value, min, max, source: 'typical_table', note });
const fromRow = (r: Ranged, factor = 1): Num => tt(Math.round(r.value * factor), Math.round(r.min * factor), Math.round(r.max * factor), `${r.status}: ${r.note}`);

export function emotionDefaults(w: Pick<JobWorldInput, 'id' | 'traits' | 'isNewJob'>, hours: number, commuteMin: number): EmotionItem[] {
  const items: EmotionItem[] = [];
  if (commuteMin >= 40) items.push({ id: `${w.id}:commute`, name: '通勤', tag: 'commute', score: { value: -Math.min(5, (commuteMin - 30) / 20), source: 'template' },
    residual: 0.7, halfLifeMonths: 12, start: 1, activeWhile: 'employed' });
  if (hours >= 50) items.push({ id: `${w.id}:workload`, name: '加班太累', tag: 'workload', score: { value: -Math.min(5, (hours - 45) / 5), source: 'template' },
    residual: 0.6, halfLifeMonths: 6, start: 1, activeWhile: 'employed' });
  if (w.isNewJob) items.push({ id: `${w.id}:learning`, name: '新鲜感', tag: 'learning', score: { value: 2, source: 'template' }, residual: 0.3, halfLifeMonths: 4, start: 1 });
  if (w.traits.includes('big_company')) items.push({ id: `${w.id}:pride`, name: '大厂光环', tag: 'pride_status', score: { value: 2, source: 'template' },
    residual: 0.2, halfLifeMonths: 3, start: 1, activeWhile: 'employed' });
  return items;
}

const HOUSING_NAME = { rent: '房租', parents: '房租（和父母住）', mortgage: '房贷月供', owned: '物业和维修' } as const;

/** Rent (or what replaces it), living costs, children and fixed obligations. Same for every world. */
function householdExpenses(tier: Tier, inp: JobScenarioInput): CashItem[] {
  const h = inp.household;
  const kind = h?.housing?.kind ?? 'rent';
  const stated = h?.housing?.monthly;
  const housingAmount: Num = kind === 'parents' ? { value: stated?.value ?? 0, source: 'user', quote: '更多情况：和父母住' }
    : stated ?? (kind === 'owned' ? fromRow(OWNED_HOME_COST[tier]) : kind === 'mortgage' ? { ...fromRow(RENT_ONE_BEDROOM[tier], 1.5), note: 'assumption: 月供没填，按同城一居室房租×1.5估' } : fromRow(typicalRent(tier, inp.ageBand, inp.hasPartner)));
  const out: CashItem[] = [
    { id: 'rent', name: HOUSING_NAME[kind], amount: housingAmount, frequency: 'monthly', start: 1,
      growthPctPerYear: kind === 'rent' ? tt(0, -0.03, 0.03) : tt(0), category: kind === 'rent' || kind === 'parents' ? 'rent' : 'housing_costs' },
    { id: 'living', name: '生活费', amount: fromRow(LIVING[tier]),
      frequency: 'monthly', start: 1, growthPctPerYear: tt(0.01), category: 'living', discretionary: true },
  ];
  const kids = h?.children ?? 0;
  if (kids > 0) {
    // Second child costs 80% of the first (assumption); with a partner the player pays half (assumption).
    const factor = (kids === 1 ? 1 : 1.8) * (inp.hasPartner ? 0.5 : 1);
    const row = fromRow(CHILD_COST[tier], factor);
    out.push({ id: 'children', name: '孩子', amount: { ...row, note: `${kids}个孩子（你说的）${inp.hasPartner ? '，和另一半各出一半' : ''}；${row.note}` },
      frequency: 'monthly', start: 1, growthPctPerYear: tt(0.02), category: 'living' });
  }
  if (h?.obligationsMonthly && h.obligationsMonthly.value > 0) out.push({ id: 'obligations', name: '每月固定要给的钱', amount: h.obligationsMonthly, frequency: 'monthly', start: 1, category: 'living' });
  return out;
}

function householdTime(inp: JobScenarioInput): TimeItem[] {
  const kids = inp.household?.children ?? 0;
  if (!kids) return [];
  const f = kids === 1 ? 1 : 1.6;
  return [{ id: 'childcare', name: '带孩子', kind: 'care', start: 1, hoursPerWeek: fromRow(CHILD_CARE_HOURS, f) }];
}

export function buildJobScenario(inp: JobScenarioInput): Scenario {
  const tier = inp.cityTier as Tier;
  const salaryRow = typicalSalary(tier, inp.ageBand);
  const savings: Num = inp.savings === 'skip'
    ? fromRow(SAVINGS_BY_AGE[inp.ageBand])
    : { ...SAVINGS_BANDS[inp.savings], source: 'user', note: `你选的：${SAVINGS_BANDS[inp.savings].label}` };
  const worlds: World[] = inp.worlds.map((w, i) => {
    const trait = w.traits.find((t) => t in TRAIT_DEFAULTS) ?? 'other';
    const d = TRAIT_DEFAULTS[trait];
    const gross = w.grossMonthly ?? fromRow(salaryRow, d.salaryFactor);
    const hours = w.workHoursPerWeek ?? tt(d.hours[1], d.hours[0], d.hours[2], d.note);
    const commute = w.commuteMinutesOneWay ?? fromRow(COMMUTE_MIN[tier]);
    const probation = w.probationMonths ?? (w.isNewJob ? d.probationMonths : 0);
    return {
      id: w.id,
      name: w.name,
      color: i === 0 ? 'a' : i === 1 ? 'b' : 'c',
      traits: w.traits,
      employment: {
        grossMonthly: gross,
        monthsPerYear: w.monthsPerYear ?? tt(d.mpy[1], d.mpy[0], d.mpy[2], d.note),
        bonusMonth: 2,
        raisePctPerYear: tt(d.raise[1], d.raise[0], d.raise[2], d.note),
        raiseMonth: 4,
        workHoursPerWeek: hours,
        commuteMinutesOneWay: commute,
        workDaysPerWeek: 5,
        commuteCostMonthly: tt(Math.round(commute.value * 12)),
        tenureMonths: w.isNewJob ? 0 : 24,
        probationMonths: probation,
        siRates: SI_DEFAULT,
        employerHousingFundRate: SI_DEFAULT.housingFund,
        specialDeductionsMonthly: 1500 + (inp.household?.children ?? 0) * CHILD_DEDUCTION.value,
        bonusTaxMode: 'separate',
      },
      incomes: [],
      expenses: householdExpenses(tier, inp),
      timeItems: householdTime(inp),
      emotions: emotionDefaults(w, hours.value, commute.value),
      risks: jobRisks(w.traits, w.isNewJob, probation),
      keyMoments: ['KS2', 'KS3', 'J5'],
    };
  });
  return {
    id: inp.id, schemaVersion: 1, createdAt: inp.now, updatedAt: inp.now,
    title: inp.title, sentence: inp.sentence, pack: 'job', packVersion: JOB_PACK_VERSION,
    locale: 'cn', localeVersion: 'cn-2026.11', currency: 'CNY',
    startCalendarMonth: inp.startCalendarMonth, horizonMonths: 60, masterSeed: inp.masterSeed, runs: 500,
    style: inp.style, session: inp.session,
    profile: { ageBand: inp.ageBand, cityTier: tier, hasPartner: inp.hasPartner },
    baseline: {
      savings,
      sleepHoursPerWeek: 56, choreHoursPerWeek: 14, moodBaseline: 0,
      cashYield: { value: 0.015, source: 'research_default', note: '活期/稳健理财年化估算' }, debtRate: 0.18,
    },
    weights: { money: 0.25, time: 0.25, risk: 0.25, emotion: 0.25 },
    plannedEvents: [],
    options: worlds,
  };
}
