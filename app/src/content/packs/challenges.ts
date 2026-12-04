// Curated 1-tap "命运盲盒 · 趣味挑战" scenarios + 120-combo random life blindbox generator.
// Reuses the real pack builders and carries the challenge id inside `scn.id` (`chal:<id>:<uid>`)
// so Play and Results can display live progress, the challenge goal, and persistent clear trophies.
import type { AgeBand, Scenario } from '../../engine/types.ts';
import type { MonthRecord, RunResult } from '../../engine/sim.ts';
import { FAMILY_SUPPORT, type FamilySupport, type SavingsBand, type Tier } from '../locale-cn.ts';
import { buildCustomScenario } from './custom.ts';
import { buildHousingScenario } from './housing.ts';
import { buildStudyScenario } from './study.ts';
import { CUSTOM_TEMPLATE_BY_ID, type CustomWorldSpec } from './customTemplates.ts';
import { uuid, yenShort } from '../../lib/format.ts';

export interface ChallengeEval {
  passed: boolean;
  label: string;
  detail: string;
}

export interface LifeChallenge {
  id: string;
  icon: string;
  badge: string;
  title: string;
  tagline: string;
  goalText: string;
  build: (seed?: number) => Scenario;
  /** Live in-play progress line derived from the months lived so far. */
  liveProgress: (paths: RunResult[], clocks: number[]) => string;
  evaluate: (paths: RunResult[]) => ChallengeEval;
}

const randSeed = () => (Math.random() * 2 ** 31) >>> 0;
const nowIso = () => new Date().toISOString();
const curMonth = () => new Date().getMonth() + 1;
const chalId = (id: string) => `chal:${id}:${uuid().slice(0, 8)}`;

const okSummary = (paths: RunResult[]) => paths.map((p) => p.summary).filter((s): s is NonNullable<typeof s> => !!s);

/** Helper reading each world's lived records up to its current clock. */
function livedOf(paths: RunResult[], clocks: number[]): MonthRecord[][] {
  return paths.map((p, i) => p.months.slice(0, Math.min(clocks[i] ?? 0, p.months.length)));
}

function moneyProgress(paths: RunResult[], clocks: number[], target: number): string {
  const lived = livedOf(paths, clocks);
  if (lived.every((m) => m.length === 0)) return '点播放，开始这场挑战';
  const latest = lived.map((m, i) => (m.length ? m[m.length - 1].liquidationNetWorth : paths[i].series.lnw[0]));
  const best = Math.max(...latest);
  const anyClean = lived.some((m) => m.every((r) => r.cash >= 0));
  const debtTag = anyClean ? '✅ 还有路线没欠债' : '⚠️ 所有路线都欠过债';
  return `${debtTag} · 最高净资产 ${yenShort(best)} / 目标 ${yenShort(target)}`;
}

export const LIFE_CHALLENGES: LifeChallenge[] = [
  {
    id: 'crisis35',
    icon: '🔥',
    badge: '三路突围',
    title: '35岁职场突围战',
    tagline: '有伴侣有压力，卷高薪、进稳岗还是转身做自媒体？',
    goalText: '5 年内不欠债，至少 1 条路净资产满 30 万且心情平稳',
    build: (seed = randSeed()) => buildCustomScenario({
      id: chalId('crisis35'),
      title: '🔥 35岁职场突围战',
      sentence: '35岁：继续卷高薪、降薪进稳岗，还是转型做自媒体？',
      templateId: 'blank',
      ageBand: '30-34',
      cityTier: 1,
      savings: '200to500k',
      style: 'balanced',
      session: 'normal',
      hasPartner: true,
      horizonYears: 5,
      masterSeed: seed,
      startCalendarMonth: curMonth(),
      now: nowIso(),
      worlds: [
        { spec: { name: '硬扛高薪岗', tier: 1, income: 30000, hours: 58, commute: 50, stability: 'normal', feeling: 'stressed', notes: { income: '一线资深岗高薪，但工时与波动并存' } }, user: {} },
        { spec: { name: '降薪进稳岗', tier: 1, income: 18500, hours: 40, commute: 30, stability: 'stable', feeling: 'neutral', newJob: true, notes: { stability: '节奏规律、极少裁员，收入涨得慢' } }, user: {} },
        { spec: { name: '转型自媒体', tier: 1, oneOff: -25000, startAfter: 3, startKind: 'start', outKind: 'build', income: 24000, hours: 46, commute: 0, stability: 'unstable', feeling: 'happy', notes: { stability: '居家 0 通勤，收入大起大落' } }, user: {} },
      ],
    }),
    liveProgress: (paths, clocks) => moneyProgress(paths, clocks, 300_000),
    evaluate: (paths) => {
      const ss = okSummary(paths);
      const win = ss.some((s) => !s.anyDebt && s.endLnw >= 300_000 && s.meanMood >= 45);
      return win
        ? { passed: true, label: '🏆 突围成功', detail: '在高压几年里既守住了存款，也没把身心熬垮。' }
        : { passed: false, label: '💪 差一点突围', detail: '可以试试用「锦囊」或换个关键选择再来一次！' };
    },
  },
  {
    id: 'dali',
    icon: '🏝️',
    badge: '灵魂拷问',
    title: '逃离大厂去大理',
    tagline: '一线卷到快熬不住了：继续拼、去大理开小馆，还是搬去新一线？',
    goalText: '5 年内不欠债、不累垮，且至少 1 条路整体过得开心',
    build: (seed = randSeed()) => buildCustomScenario({
      id: chalId('dali'),
      title: '🏝️ 逃离大厂去大理',
      sentence: '留在一线大厂、去大理开小馆，还是搬去新一线稳着过？',
      templateId: 'blank',
      ageBand: '26-29',
      cityTier: 1,
      savings: '200to500k',
      style: 'balanced',
      session: 'normal',
      hasPartner: false,
      horizonYears: 5,
      masterSeed: seed,
      startCalendarMonth: curMonth(),
      now: nowIso(),
      worlds: [
        { spec: { name: '留一线大厂', tier: 1, income: 28000, hours: 58, commute: 55, stability: 'normal', feeling: 'stressed' }, user: {} },
        { spec: { name: '大理开小馆', tier: 4, oneOff: -120000, startAfter: 4, startKind: 'start', outKind: 'build', income: 15000, hours: 52, commute: 10, housing: 1800, stability: 'unstable', feeling: 'happy' }, user: {} },
        { spec: { name: '去新一线生活', tier: 2, oneOff: -8000, newJob: true, income: 17500, hours: 42, commute: 25, stability: 'normal', feeling: 'happy' }, user: {} },
      ],
    }),
    liveProgress: (paths, clocks) => {
      const lived = livedOf(paths, clocks);
      if (lived.every((m) => m.length === 0)) return '点播放，找一条不把自己熬垮的路';
      const okWorlds = lived.filter((m) => m.length > 0 && m.every((r) => r.cash >= 0 && !r.flags.includes('burnout'))).length;
      const bestMood = Math.max(...lived.map((m) => (m.length ? m.reduce((s, r) => s + r.stats.mood, 0) / m.length : 0)));
      return `${okWorlds > 0 ? `✅ ${okWorlds} 条路没欠债没累垮` : '⚠️ 全都欠过债或累垮了'} · 最高平均心情 ${Math.round(bestMood)} 分（目标 52）`;
    },
    evaluate: (paths) => {
      const ss = okSummary(paths);
      const win = ss.some((s) => !s.anyDebt && s.burnoutMonths === 0 && s.meanMood >= 52);
      return win
        ? { passed: true, label: '🏆 找到旷野', detail: '既没为钱发愁，又真正保住了生活的松弛感。' }
        : { passed: false, label: '💪 还在找平衡', detail: '快节奏和慢生活各有代价，换个选法再试一局！' };
    },
  },
  {
    id: 'grad3',
    icon: '🎓',
    badge: '经典三岔口',
    title: '大四命运三岔口',
    tagline: '考研、考公还是直接工作？7 年后谁最先站稳脚跟？',
    goalText: '7 年后至少 1 条路不欠债且净资产满 18 万',
    build: (seed = randSeed()) => buildStudyScenario({
      id: chalId('grad3'),
      title: '🎓 大四命运三岔口',
      sentence: '大四了，考研、考公还是直接工作？',
      stage: 'senior',
      family: Object.keys(FAMILY_SUPPORT)[1] as FamilySupport,
      cityTier: 2,
      style: 'balanced',
      session: 'normal',
      masterSeed: seed,
      startCalendarMonth: 9,
      worlds: [{ id: 'a', name: '考研', kind: 'postgrad' }, { id: 'b', name: '考公', kind: 'civil' }, { id: 'c', name: '直接工作', kind: 'work' }],
      now: nowIso(),
    }),
    liveProgress: (paths, clocks) => moneyProgress(paths, clocks, 180_000),
    evaluate: (paths) => {
      const ss = okSummary(paths);
      const win = ss.some((s) => !s.anyDebt && s.endLnw >= 180_000);
      return win
        ? { passed: true, label: '🏆 稳稳上岸', detail: '7 年长跑下来，你走出了一条手头宽裕、节奏也稳当的路。' }
        : { passed: false, label: '💪 再拼一把', detail: '备考与起步期资金紧张，换个备考策略再试一次！' };
    },
  },
  {
    id: 'sixwallets',
    icon: '🏠',
    badge: '10年硬核',
    title: '掏空钱包上车吗？',
    tagline: '新一线夫妻攒齐 80 万：咬牙买房还是租好房留现金？',
    goalText: '10 年不欠债，且至少 1 条路净资产突破 160 万',
    build: (seed = randSeed()) => buildHousingScenario({
      id: chalId('sixwallets'),
      title: '🏠 掏空钱包上车吗？',
      sentence: '成都租房还是买房，攒了80万',
      city: '成都',
      savings: '600kto1m',
      couple: true,
      style: 'balanced',
      session: 'normal',
      masterSeed: seed,
      startCalendarMonth: curMonth(),
      now: nowIso(),
    }),
    liveProgress: (paths, clocks) => moneyProgress(paths, clocks, 1_600_000),
    evaluate: (paths) => {
      const ss = okSummary(paths);
      const win = ss.some((s) => !s.anyDebt && s.endLnw >= 1_600_000);
      return win
        ? { passed: true, label: '🏆 穿越周期', detail: '10 年楼市起伏里，你稳稳守住了家底！' }
        : { passed: false, label: '💪 周期考验', detail: '试试结局页「换个假设」，看看哪种房价行情会翻盘。' };
    },
  },
  {
    id: 'fire_baby',
    icon: '👶',
    badge: '10年人生观',
    title: '要娃还是提前退休？',
    tagline: '有伴侣有积蓄：现在迎接新生命，还是狠心攒钱奔向自由？',
    goalText: '10 年内不欠债，且至少 1 条路净资产满 100 万',
    build: (seed = randSeed()) => {
      const babyW = CUSTOM_TEMPLATE_BY_ID.baby.worlds[1];
      const fireW = CUSTOM_TEMPLATE_BY_ID.fire.worlds[1];
      return buildCustomScenario({
        id: chalId('fire_baby'),
        title: '👶 要娃还是提前退休？',
        sentence: '现在要孩子，还是狠心攒钱争取提前退休？',
        templateId: 'baby',
        ageBand: '30-34',
        cityTier: 2,
        savings: '200to500k',
        style: 'balanced',
        session: 'normal',
        hasPartner: true,
        horizonYears: 10,
        masterSeed: seed,
        startCalendarMonth: curMonth(),
        now: nowIso(),
        worlds: [{ spec: babyW, user: {} }, { spec: fireW, user: {} }],
      });
    },
    liveProgress: (paths, clocks) => moneyProgress(paths, clocks, 1_000_000),
    evaluate: (paths) => {
      const ss = okSummary(paths);
      const win = ss.some((s) => !s.anyDebt && s.endLnw >= 1_000_000);
      return win
        ? { passed: true, label: '🏆 十年圆梦', detail: '十年光阴与取舍之后，你稳稳攒下了百万家底。' }
        : { passed: false, label: '💪 温暖与账本', detail: '两种人生的幸福不在同一张账单上，换个策略再玩一局！' };
    },
  },
  {
    id: 'abroad_bet',
    icon: '✈️',
    badge: '海归博弈',
    title: '留学镀金值不值？',
    tagline: '手握 30 万积蓄：出国读一年、留一线先赚钱，还是回老家稳着过？',
    goalText: '5 年内不欠债，且至少 1 条路净资产满 35 万',
    build: (seed = randSeed()) => buildCustomScenario({
      id: chalId('abroad_bet'),
      title: '✈️ 留学镀金值不值？',
      sentence: '手握 30 万，出国读一年硕士、留一线直接赚钱，还是回老家稳着过？',
      templateId: 'blank',
      ageBand: '22-25',
      cityTier: 1,
      savings: '200to500k',
      style: 'balanced',
      session: 'normal',
      hasPartner: false,
      horizonYears: 5,
      masterSeed: seed,
      startCalendarMonth: curMonth(),
      now: nowIso(),
      worlds: [
        { spec: { name: '出国读一年', tier: 1, oneOff: -240000, startAfter: 12, startKind: 'search', outKind: 'study', income: 26000, hours: 48, commute: 30, stability: 'normal', feeling: 'happy', focus: 'abroad_go', notes: { oneOff: '一年学费加海外生活费约 24 万', income: '回一线后起薪略高，但要先扛一年空窗' } }, user: {} },
        { spec: { name: '留一线先赚钱', tier: 1, income: 18000, hours: 52, commute: 45, stability: 'normal', feeling: 'neutral', notes: { income: '省下学费直接攒工作经验和存款' } }, user: {} },
        { spec: { name: '回老家稳着过', tier: 4, oneOff: -6000, housing: 0, commute: 15, income: 9500, hours: 40, newJob: true, stability: 'stable', feeling: 'happy', focus: 'hometown_back', notes: { housing: '住家里省下房租，节奏规律轻松' } }, user: {} },
      ],
    }),
    liveProgress: (paths, clocks) => moneyProgress(paths, clocks, 350_000),
    evaluate: (paths) => {
      const ss = okSummary(paths);
      const win = ss.some((s) => !s.anyDebt && s.endLnw >= 350_000);
      return win
        ? { passed: true, label: '🏆 漂亮回本', detail: '算清了学费和时间的这笔账，5 年后手头依然有底气。' }
        : { passed: false, label: '💪 账还没算平', detail: '前期花一大笔最怕手头断钱，试试「锦囊」或换个节奏再来一局！' };
    },
  },
];

// ---------- 120-Combo Random Blindbox Challenge (10 identities × 12 dramatic life dilemmas) ----------

const RAND_ROLES: Array<{ age: AgeBand; tier: Tier; savings: SavingsBand; partner: boolean; tag: string }> = [
  { age: '22-25', tier: 1, savings: 'lt50k', partner: false, tag: '一线应届新人' },
  { age: '22-25', tier: 2, savings: '50to200k', partner: false, tag: '新一线轻装青年' },
  { age: '26-29', tier: 1, savings: '50to200k', partner: true, tag: '北上广深小情侣' },
  { age: '26-29', tier: 2, savings: '200to500k', partner: false, tag: '新一线独居青年' },
  { age: '26-29', tier: 1, savings: '200to500k', partner: false, tag: '一线高薪单身族' },
  { age: '30-34', tier: 2, savings: '200to500k', partner: true, tag: '而立双人小家' },
  { age: '30-34', tier: 1, savings: 'gt500k', partner: true, tag: '一线中产家庭' },
  { age: '30-34', tier: 3, savings: '200to500k', partner: false, tag: '省会实力攒钱人' },
  { age: '35-39', tier: 2, savings: 'gt500k', partner: true, tag: '资深中坚家庭' },
  { age: '35-39', tier: 4, savings: '200to500k', partner: true, tag: '小城安稳家庭' },
];

const RAND_PAIRS: Array<{ title: string; worlds: CustomWorldSpec[]; horizon: 3 | 5 | 10; requirePartner?: boolean }> = [
  {
    title: '🎲 拼大厂 vs 居家自媒体 vs 回小城',
    horizon: 5,
    worlds: [
      { name: '拼一线大厂', tier: 1, incomeFactor: 1.35, hours: 58, commute: 55, feeling: 'stressed' },
      { name: '居家自媒体', oneOff: -12000, startAfter: 3, startKind: 'start', outKind: 'build', commute: 0, hours: 44, stability: 'unstable', feeling: 'happy' },
      { name: '回小城安居', tier: 4, housing: 0, commute: 15, newJob: true, stability: 'stable', feeling: 'happy', focus: 'hometown_back' },
    ],
  },
  {
    title: '🎲 出国读研 vs 裸辞环游 vs 稳步升职',
    horizon: 5,
    worlds: [
      { name: '稳步升职', hours: 48, stability: 'normal', feeling: 'neutral' },
      { name: '出国读一年', oneOff: -240000, startAfter: 12, startKind: 'search', outKind: 'study', incomeFactor: 1.35, feeling: 'happy', focus: 'abroad_go' },
      { name: '裸辞歇半年', oneOff: -18000, startAfter: 6, startKind: 'search', outKind: 'rest', feeling: 'happy', focus: 'gap_rest' },
    ],
  },
  {
    title: '🎲 辞职开小店 vs 下班副业 vs 进体制内',
    horizon: 5,
    worlds: [
      { name: '进体制求稳', incomeFactor: 0.8, hours: 40, stability: 'stable', newJob: true, feeling: 'neutral', jobKind: 'civil' },
      { name: '下班搞副业', hours: 54, incomeFactor: 1.18, feeling: 'stressed', focus: 'sidejob_yes' },
      { name: '辞职开小店', oneOff: -100000, startAfter: 5, startKind: 'start', outKind: 'build', incomeFactor: 1.25, hours: 60, stability: 'unstable', feeling: 'happy' },
    ],
  },
  {
    title: '🎲 大理开民宿 vs 远程游民 vs 留大城卷',
    horizon: 5,
    worlds: [
      { name: '留大城冲刺', tier: 1, incomeFactor: 1.28, hours: 56, commute: 50, feeling: 'stressed' },
      { name: '远程数字游民', tier: 3, commute: 0, hours: 42, incomeFactor: 0.95, stability: 'normal', feeling: 'happy' },
      { name: '大理开民宿', tier: 4, oneOff: -150000, startAfter: 4, startKind: 'start', outKind: 'build', housing: 1600, stability: 'unstable', feeling: 'happy' },
    ],
  },
  {
    title: '🎲 读博深造 vs 进研究所 vs 进大厂捞金',
    horizon: 5,
    worlds: [
      { name: '读博深造', oneOff: -15000, startAfter: 36, startKind: 'search', outKind: 'study', incomeFactor: 1.48, feeling: 'neutral' },
      { name: '进研究所', hours: 42, incomeFactor: 0.9, stability: 'stable', feeling: 'neutral', jobKind: 'civil' },
      { name: '进大厂捞金', tier: 1, hours: 58, incomeFactor: 1.4, feeling: 'stressed' },
    ],
  },
  {
    title: '🎲 异地奔赴 vs 各自冲刺 vs 双双回老家',
    horizon: 5,
    requirePartner: true,
    worlds: [
      { name: '各自冲刺', incomeFactor: 1.12, hours: 50, feeling: 'stressed', focus: 'relocate_apart' },
      { name: '奔赴对方城市', oneOff: -8000, startAfter: 2, startKind: 'search', outKind: 'rest', incomeFactor: 0.92, newJob: true, feeling: 'happy', focus: 'relocate_move' },
      { name: '双双回老家', tier: 4, oneOff: -6000, housing: 0, commute: 15, newJob: true, stability: 'stable', feeling: 'happy', focus: 'hometown_back' },
    ],
  },
  {
    title: '🎲 转行学 AI vs 深耕本行 vs 考编求安稳',
    horizon: 5,
    worlds: [
      { name: '深耕本行', hours: 46, stability: 'normal', feeling: 'neutral' },
      { name: '脱产转行AI', oneOff: -25000, startAfter: 4, startKind: 'search', outKind: 'study', incomeFactor: 1.25, raisePct: 0.09, feeling: 'happy' },
      { name: '考编求安稳', oneOff: -8000, startAfter: 6, startKind: 'start', outKind: 'study', incomeFactor: 0.78, hours: 40, stability: 'stable', feeling: 'neutral', jobKind: 'civil' },
    ],
  },
  {
    title: '🎲 省钱攒大钱 vs 买车享受 vs 换近大房',
    horizon: 5,
    worlds: [
      { name: '省钱狠攒本金', living: 2100, feeling: 'neutral', focus: 'fire_save' },
      { name: '买电车通勤', oneOff: -45000, commute: 25, commuteCost: 0, feeling: 'happy', focus: 'car_buy' },
      { name: '租公司旁大房', housing: 4800, commute: 10, feeling: 'happy', focus: 'fire_enjoy' },
    ],
  },
  {
    title: '🎲 合伙做独立开发 vs 接外企双休岗 vs 躺平歇半年',
    horizon: 3,
    worlds: [
      { name: '外企双休岗', hours: 40, incomeFactor: 1.15, stability: 'normal', feeling: 'happy' },
      { name: '做独立开发', oneOff: -20000, startAfter: 4, startKind: 'start', outKind: 'build', commute: 0, hours: 50, incomeFactor: 1.3, stability: 'unstable', feeling: 'happy' },
      { name: '先躺平歇半年', oneOff: -15000, startAfter: 6, startKind: 'search', outKind: 'rest', hours: 44, feeling: 'happy', focus: 'gap_rest' },
    ],
  },
  {
    title: '🎲 接手家里小店 vs 留一线打拼 vs 搬去新一线',
    horizon: 5,
    worlds: [
      { name: '留一线打拼', tier: 1, incomeFactor: 1.25, hours: 54, feeling: 'stressed' },
      { name: '回老家接小店', tier: 4, housing: 0, commute: 10, incomeFactor: 1.1, hours: 52, stability: 'unstable', feeling: 'happy' },
      { name: '搬去新一线', tier: 2, oneOff: -10000, newJob: true, hours: 45, feeling: 'happy' },
    ],
  },
  {
    title: '🎲 全职备考二战 vs 边上班边考 vs 彻底转战职场',
    horizon: 5,
    worlds: [
      { name: '彻底进职场', hours: 48, incomeFactor: 1.05, feeling: 'neutral' },
      { name: '全职脱产二战', oneOff: -12000, startAfter: 10, startKind: 'search', outKind: 'study', incomeFactor: 1.22, feeling: 'stressed' },
      { name: '边上班边备考', hours: 58, incomeFactor: 1.0, feeling: 'stressed' },
    ],
  },
  {
    title: '🎲 赴港/新发展 vs 留深圳拼 vs 回成都慢生活',
    horizon: 5,
    worlds: [
      { name: '赴海外高薪岗', tier: 1, oneOff: -35000, incomeFactor: 1.48, housing: 7500, hours: 52, newJob: true, feeling: 'happy' },
      { name: '留深圳继续卷', tier: 1, incomeFactor: 1.22, hours: 56, commute: 45, feeling: 'stressed' },
      { name: '回成都慢生活', tier: 2, oneOff: -8000, incomeFactor: 0.88, hours: 42, commute: 25, newJob: true, feeling: 'happy' },
    ],
  },
];

const LAST_RAND_KEY = 'bigchoice.rand.lastPair.v1';

function pickNonRepeatingPairIndex(seed: number): number {
  let idx = Math.abs(seed >>> 4) % RAND_PAIRS.length;
  try {
    const prev = Number(globalThis.sessionStorage?.getItem(LAST_RAND_KEY));
    if (Number.isInteger(prev) && prev === idx) idx = (idx + 1) % RAND_PAIRS.length;
    globalThis.sessionStorage?.setItem(LAST_RAND_KEY, String(idx));
  } catch { /* ignore */ }
  return idx;
}

export const RANDOM_CHALLENGE: LifeChallenge = {
  id: 'random',
  icon: '🎲',
  badge: '120种剧本',
  title: '今日随机人生盲盒',
  tagline: '10 种身份背景 × 12 组人生岔路，每次抽都不重样！',
  goalText: '不欠债，且跑出一条让自己开心体面的人生',
  build: (seed = randSeed()) => {
    const pair = RAND_PAIRS[pickNonRepeatingPairIndex(seed)];
    const rolePool = pair.requirePartner ? RAND_ROLES.filter((r) => r.partner) : RAND_ROLES;
    const role = rolePool[Math.abs((seed >>> 1) + 7) % rolePool.length];
    return buildCustomScenario({
      id: chalId('random'),
      title: `${pair.title}（${role.tag}）`,
      sentence: pair.title,
      templateId: 'blank',
      ageBand: role.age,
      cityTier: role.tier,
      savings: role.savings,
      style: 'balanced',
      session: 'normal',
      hasPartner: role.partner,
      horizonYears: pair.horizon,
      masterSeed: seed,
      startCalendarMonth: curMonth(),
      now: nowIso(),
      worlds: pair.worlds.map((spec) => ({ spec, user: {} })),
    });
  },
  liveProgress: (paths, clocks) => {
    const lived = livedOf(paths, clocks);
    if (lived.every((m) => m.length === 0)) return '点播放，开启今日盲盒人生！';
    const clean = lived.filter((m) => m.length > 0 && m.every((r) => r.cash >= 0)).length;
    const bestMood = Math.max(...lived.map((m) => (m.length ? m.reduce((s, r) => s + r.stats.mood, 0) / m.length : 0)));
    return `${clean > 0 ? `✅ ${clean} 条路暂未欠债` : '⚠️ 所有路线都欠过债'} · 最高平均心情 ${Math.round(bestMood)} 分（目标 48）`;
  },
  evaluate: (paths) => {
    const ss = okSummary(paths);
    const win = ss.some((s) => !s.anyDebt && s.meanMood >= 48);
    return win
      ? { passed: true, label: '🏆 盲盒通关', detail: '随机拿到的人生剧本，你一样打出了好牌！' }
      : { passed: false, label: '💪 下局翻盘', detail: '人生盲盒充满意外，再抽一局看看不一样的开局！' };
  },
};

export const ALL_CHALLENGES: LifeChallenge[] = [...LIFE_CHALLENGES, RANDOM_CHALLENGE];
export const RANDOM_COMBO_COUNT = RAND_ROLES.length * RAND_PAIRS.length;

/** Returns the active LifeChallenge if this scenario was launched from a challenge card. */
export function challengeOfScenario(scn: Scenario | undefined): LifeChallenge | undefined {
  if (!scn?.id.startsWith('chal:')) return undefined;
  const id = scn.id.split(':')[1];
  return ALL_CHALLENGES.find((c) => c.id === id);
}

// ---------- Persistent Cleared Challenge Trophies ----------

const CLEARED_KEY = 'bigchoice.challenges.cleared.v1';

export type ClearedMap = Record<string, number>; // challengeId -> clear count

export function loadClearedChallenges(): ClearedMap {
  try {
    const raw = globalThis.localStorage?.getItem(CLEARED_KEY);
    if (!raw) return {};
    const j = JSON.parse(raw) as unknown;
    if (!j || typeof j !== 'object' || Array.isArray(j)) return {};
    const out: ClearedMap = {};
    for (const [k, v] of Object.entries(j as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
    }
    return out;
  } catch {
    return {};
  }
}

export function recordClearedChallenge(id: string): ClearedMap {
  const cur = loadClearedChallenges();
  const next = { ...cur, [id]: (cur[id] ?? 0) + 1 };
  try { globalThis.localStorage?.setItem(CLEARED_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}
