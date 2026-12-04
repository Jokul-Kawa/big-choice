// Life-diary lines (manual 9.4): one short, funny line for what a month looked like in one world.
// Every line is chosen from the engine's numbers for that month, never invented outcomes.
// Plain data + one pure picker so the text can move to a data file later (manual 16.3).
// D58: lines fit the world they show in. A month's situation (content/situation.ts: pack, world kind, state)
// picks the pool: 考研 lines only while preparing for 考研, 考公 lines only for 考公, work lines only in work,
// and template worlds (出国读研, 买车, 生孩子…) have their own lines where the shared ones would read wrong.
import type { MonthRecord } from '../engine/sim.ts';
import type { AiLineWhen, TextWhen } from '../engine/types.ts';
import { eventTitle, matches, OUT_STATES, STUDY_STATES, type LifeState, type Situation } from './situation.ts';

export type DiaryTone = 'good' | 'bad' | 'warn' | 'plain' | 'choice';
/** `ai`: an extra line written by the AI option enricher (D54), shown with a small mark. */
export interface DiaryLine { text: string; tone: DiaryTone; notable: boolean; ai?: boolean }
export interface ExtraLine { text: string; when: AiLineWhen }

/** Shared pools. Work pools (overtime, commute, springFestival…) only appear in months in work. */
export const DIARY = {
  firstDayNew: ['新工作第一天，工牌照片拍得像证件照翻车现场。', '第一天上班，连厕所在哪都要问。', '新同事都很热情，名字一个没记住。'],
  firstDayRent: ['续租合同签好了。另一个你今天去签了购房合同。', '房东说：房租先不涨。松了口气。', '继续租，存款还在，心里还算踏实。'],
  firstDayBuy: ['签了字，按了手印，背上了房贷。', '拿到钥匙那一刻，手有点抖。', '过户办完了，先量尺寸琢磨装修，房租还得再交几个月。'],
  firstDayOut: ['新的生活开始了，闹钟先关掉。', '第一天不用早起，有点不习惯。', '日历翻开新的一页，先给自己列个计划。'],
  firstDayBuild: ['第一天当老板，先把桌子椅子搬进来。', '营业执照还没下来，事情已经一大堆了。', '自己干的第一天，没人催，也没人发工资。'],
  firstDayStay: ['又是普通的周一。另一个你今天出发了。', '老地方，老工位，老同事。', '决定留下的第一天，咖啡还是那个味道。'],
  risk: ['{t}，生活总爱搞突然袭击。', '{t}……先深呼吸。', '{t}，这个月真不太顺。'],
  boost: ['{t}！今晚加个鸡腿。', '{t}，好事来敲门了。', '{t}，嘴角压不住了。'],
  milestone: ['{t}，存款终于有点样子了。', '{t}！截图留念。', '{t}。打工人的小确幸。', '{t}，离自由又近了一小步。', '{t}，奖励自己一杯奶茶。'],
  warn: ['电量只剩 1%，需要充电。', '身体在报警：该歇歇了。', '早上起不来，晚上睡不着。'],
  neutral: ['{t}。', '{t}，日子又添了点插曲。'],
  choice: ['决定了：{t}。', '就这么定了：{t}。'],
  bonus: ['年终奖到账 {t}！先截图发给自己。', '年终奖 {t} 到账，钱包鼓起来了。'],
  searching: ['投了 20 份简历，收到 1 个已读。', '面试官说：回去等通知。', '在家煮面，研究招聘软件。'],
  resting: ['休整中，睡到自然醒。', '没上班的日子，时间变得好长。', '这个月没有工资，花的都是存款。'],
  building: ['还没开始赚钱，先把东西做出来。', '这个月又是只出不进，咬咬牙。', '一周干了六天，工资还是零。', '和客户聊了一下午，单子还没落地。'],
  springFestival: ['过年回家，被问了三次工资。', '年夜饭吃撑了，红包发空了。'],
  nationalDay: ['国庆出门，全国人民都在景区。', '国庆七天，躺平五天。'],
  overtime: ['又加班到十点，发量 -1。', '周报写到怀疑人生。', '工位上的绿萝都比你先下班。', '外卖又是那家黄焖鸡。'],
  commute: ['通勤路上读完了一本书（其实是刷手机）。', '地铁上站着睡着了。', '早高峰被挤成了一张照片。'],
  low: ['周日晚上就开始焦虑周一。', '最近有点累，什么都不想做。', '深夜刷手机到两点。'],
  high: ['下班看到晚霞，觉得值了。', '这个月心情不错，看什么都顺眼。', '和朋友吃了顿火锅，快乐 +1。'],
  freeTime: ['周末去爬山了。', '学了一首吉他曲（只会前奏）。', '终于有时间自己做饭了。'],
  spending: ['这个月花得比赚得多，钱包在哭。', '看了眼余额，默默关掉了购物车。'],
} as const;
export type DiaryPool = keyof typeof DIARY;

/** Months without a job that are spent studying or preparing: one pool per state (content/situation.ts). */
export const DIARY_STUDY: Record<Exclude<LifeState, 'working' | 'searching' | 'resting' | 'building'>, readonly string[]> = {
  undergrad: ['期末周，图书馆一座难求。', '去宣讲会领了一堆周边。', '简历改到第5版，还是觉得不够好。', '和室友一起刷面经，互相模拟面试。', '毕业论文改到第三稿，指导老师回了个"嗯"。'],
  prep_postgrad: ['图书馆占座失败，去了自习室。', '背单词背到"abandon"又睡着了。', '政治选择题错得很有规律。', '专业课笔记写满了一本。', '研友说今天早点走，结果一起学到了闭馆。', '英语作文模板背得滚瓜烂熟。'],
  sitting_postgrad: ['考研初试，最后一门交卷时腿都软了。', '考前一晚，把准考证检查了三遍。'],
  wait_postgrad: ['考完了，等出分的日子比备考还难熬。', '每天刷一遍考研群，看别人估分。', '考完先睡了三天，然后开始焦虑。'],
  retest_postgrad: ['准备复试，对着镜子练英文自我介绍。', '给想报的老师发邮件，写了又删，删了又写。', '复试的专业课又翻了一遍，比初试还紧张。'],
  prep_civil: ['行测资料分析算到眼花。', '申论写了一篇，字数刚好卡线。', '粉笔刷题，正确率又掉了两个点。', '岗位表翻了一晚上，"专业不限"的岗位挤满了人。', '每天早上听一段时政新闻。', '图形推理看得眼睛都花了。'],
  wait_civil: ['笔试考完了，等成绩的日子度日如年。', '估分估了三遍，每次都不一样。'],
  interview_civil: ['进面了！对着墙练结构化面试。', '买了身正装，对着镜子练答题。', '和面试搭子互相出题，答到口干舌燥。'],
  admitted: ['上岸了，终于睡了个好觉。', '拿到拟录取通知，先截图发家族群。', '等开学的日子，先把作息调回来。', '提前翻了翻研究生要读的书，看了两页又放下了。'],
  onboarding: ['体检、政审，一项一项过。', '公示期，每天刷一遍名单。', '等报到的日子，先把作息调回来。'],
  enrolled: ['组会前一晚，PPT 做到两点。', '导师说"再改改"，这是第五版了。', '数据又跑崩了，从头再来。', '食堂的麻辣烫吃到第37次。', '看文献看到怀疑人生。', '和师兄师姐聊了聊，又燃起来了。'],
  studying: ['这个月在埋头进修，还没进账。', '笔记记了一大本。', '学累了，出门走了一圈。', '啃下了一个一直卡壳的难点，有点得意。'],
  waiting: ['空窗过渡的日子，作息都有点乱了。', '这段时间不上学也不上班，有点不习惯。', '在家等消息，手机不敢静音。'],
};

/** First-day lines while studying or preparing (month 1). */
export const DIARY_FIRST_STUDY: Partial<Record<LifeState, readonly string[]>> = {
  undergrad: ['决定了毕业就工作，先去学校就业网站转了一圈。', '先把简历的初稿写出来了。', '给自己定了个计划：先找实习，再准备秋招。'],
  prep_postgrad: ['书桌上贴了张考研倒计时。', '买齐了考研资料，堆起来比人还高。', '定了个复习计划，字写得很工整。'],
  prep_civil: ['打印了一份岗位表，用荧光笔圈了三个。', '下了个刷题软件，先做了一套行测。', '书桌上贴了张考公倒计时。'],
  studying: ['新的学习计划，字写得很工整。', '买了几本书，先把目录看了一遍。', '第一天，先把要学的东西列了个清单。'],
};

/**
 * Lines that replace a pool for some worlds or situations. `pool` is a DIARY key, 'study' (the month's study pool)
 * or 'firstStudy' (month 1 while studying). First match wins; otherwise the shared pool is used.
 */
export const DIARY_VARIANTS: { pool: DiaryPool | 'study' | 'firstStudy'; when: TextWhen; lines: readonly string[] }[] = [
  // Not in work: no "打工人".
  { pool: 'milestone', when: { states: [...OUT_STATES] }, lines: ['{t}，存款终于有点样子了。', '{t}！截图留念。', '{t}，奖励自己一杯奶茶。'] },
  // 出国读研 and 转行 (custom templates): their own study months.
  { pool: 'study', when: { kinds: ['custom.abroad.1'] }, lines: ['第一次用英文做汇报，手一直在抖。', '小组作业，组员来自四个国家。', '作业赶完，天已经亮了。', '跟家里视频，先算一下时差。', '自己做饭，厨艺突飞猛进。', '周末坐火车去了隔壁城市。'] },
  { pool: 'firstStudy', when: { kinds: ['custom.abroad.1'] }, lines: ['落地了，先办电话卡和银行卡。', '宿舍很小，窗外的天很蓝。', '第一顿饭，在超市研究了半小时调料。'] },
  { pool: 'study', when: { kinds: ['custom.reskill.1'] }, lines: ['课上讲的东西，晚上回来再练一遍。', '作业卡住了，在网上搜半天终于找到解法。', '同班同学有比我小的，也有比我大的。', '做了第一个小作品，自己看了好几遍。'] },
  { pool: 'firstStudy', when: { kinds: ['custom.reskill.1'] }, lines: ['报的课今天开课，换了个新笔记本。', '第一节课，坐在了第一排。'] },
  // Template worlds whose first day isn't "staying" or "a new job".
  { pool: 'firstDayStay', when: { kinds: ['custom.abroad.0'] }, lines: ['上班的日子照常过。另一个你在收拾去留学的行李。', '老地方，熟悉的早高峰。'] },
  { pool: 'firstDayStay', when: { kinds: ['custom.baby.0'] }, lines: ['日子照旧。另一个你在准备迎接一个小家伙。', '先不急，把手头的事情理一理。'] },
  { pool: 'firstDayStay', when: { kinds: ['custom.baby.1'] }, lines: ['决定要孩子了，先去做了个体检。', '和另一半一起列了张备孕和待产清单。'] },
  { pool: 'firstDayStay', when: { kinds: ['custom.sidejob.0'] }, lines: ['下班就是下班，今晚早点睡。', '决定好好休息，先把周末留给自己。'] },
  { pool: 'firstDayStay', when: { kinds: ['custom.sidejob.1'] }, lines: ['下班后打开电脑，副业第一天。', '副业的准备清单列了一长串。'] },
  { pool: 'firstDayStay', when: { kinds: ['custom.car.0'] }, lines: ['继续坐地铁，打车软件又更新了。', '不买车，先把钱留在卡里。'] },
  { pool: 'firstDayStay', when: { kinds: ['custom.car.1'] }, lines: ['提车了！在车里坐了半小时舍不得下来。', '第一次自己开车上班，导航提醒了八遍"前方拥堵"。'] },
  { pool: 'firstDayNew', when: { kinds: ['custom.hometown.1'] }, lines: ['回到老家，妈妈做了一桌子菜。', '老家的新单位，第一天就遇到了中学同学。', '下班走回家只要一刻钟。'] },
  // Civil service and 编外 jobs: no 周报 or 工位 culture jokes.
  { pool: 'overtime', when: { jobKinds: ['civil', 'contract'] }, lines: ['材料改到第五稿，领导说再看看。', '迎检前一周，办公室的灯亮到很晚。', '周末又轮到值班。'] },
  { pool: 'springFestival', when: { jobKinds: ['civil', 'contract'] }, lines: ['过年回家，被问了三次"单位怎么样"。', '年夜饭吃撑了，红包发空了。'] },
  // One's own business.
  { pool: 'overtime', when: { kinds: ['custom.startup.1'] }, lines: ['又忙到半夜。老板是自己，跟谁请假呢？', '一个人当三个人用。', '客户深夜发来消息，秒回。'] },
  { pool: 'springFestival', when: { kinds: ['custom.startup.1'] }, lines: ['过年回家，被问了三次"生意怎么样"。', '年夜饭吃到一半，接了个客户电话。'] },
  // Driving instead of the subway.
  { pool: 'commute', when: { kinds: ['custom.car.1'] }, lines: ['早高峰堵在高架上，听完了一整张专辑。', '找车位转了三圈。', '路上又堵了，车里成了第二个家。'] },
  // Back in the hometown.
  { pool: 'springFestival', when: { kinds: ['custom.hometown.1'] }, lines: ['过年不用挤火车了，走路就到家。', '年夜饭就在自己家，红包发空了。'] },
  { pool: 'high', when: { kinds: ['custom.hometown.1'] }, lines: ['周末和爸妈去赶集。', '下班回家，饭已经做好了。', '和老同学吃了顿烧烤，快乐 +1。'] },
  { pool: 'freeTime', when: { kinds: ['custom.hometown.1'] }, lines: ['周末和老同学去钓鱼。', '傍晚去河边散步，人不多。'] },
  // A baby (born in month 10 of the 生孩子 template).
  { pool: 'high', when: { kinds: ['custom.baby.1'], fromMonth: 10 }, lines: ['孩子第一次冲你笑，累也值了。', '周末推着婴儿车去公园晒太阳。'] },
  { pool: 'low', when: { kinds: ['custom.baby.1'], fromMonth: 10 }, lines: ['夜里醒了三次，白天靠咖啡续命。', '孩子生病了，一家人都没睡好。'] },
  { pool: 'freeTime', when: { kinds: ['custom.baby.1'], fromMonth: 10 }, lines: ['周末一家人去公园。', '学会了单手冲奶粉。'] },
  { pool: 'springFestival', when: { kinds: ['custom.baby.1'], fromMonth: 10 }, lines: ['第一次带孩子回家过年，行李一半是尿不湿。', '年夜饭吃到一半，孩子哭了。'] },
  // A side job after work.
  { pool: 'high', when: { kinds: ['custom.sidejob.1'], fromMonth: 3 }, lines: ['副业这个月又有进账，心里踏实。', '收到客户夸你做得专业，开心了一整天。'] },
  { pool: 'low', when: { kinds: ['custom.sidejob.1'] }, lines: ['下班还要干活，有点撑不住。', '最近有点累，什么都不想做。'] },
];

/** Every study-month line (for tests and checks). */
export const STUDY_POOL_LINES: readonly string[] = [
  ...Object.values(DIARY_STUDY).flat(), ...Object.values(DIARY_FIRST_STUDY).flat(),
  ...DIARY_VARIANTS.filter((v) => v.pool === 'study' || v.pool === 'firstStudy').flatMap((v) => v.lines),
];

const variantFor = (pool: DiaryVariantPool, sit: Situation | undefined) => (sit ? DIARY_VARIANTS.find((v) => v.pool === pool && matches(v.when, sit))?.lines : undefined);
type DiaryVariantPool = (typeof DIARY_VARIANTS)[number]['pool'];
/** The pool to draw from in this situation. */
export function poolFor(pool: DiaryPool, sit: Situation | undefined): readonly string[] {
  return variantFor(pool, sit) ?? DIARY[pool];
}
function studyPool(sit: Situation | undefined, first: boolean): readonly string[] {
  const state = sit && (STUDY_STATES as readonly string[]).includes(sit.state) ? (sit.state as keyof typeof DIARY_STUDY) : 'studying';
  if (first) return variantFor('firstStudy', sit) ?? DIARY_FIRST_STUDY[state] ?? DIARY_STUDY[state];
  return variantFor('study', sit) ?? DIARY_STUDY[state];
}

// Integer hash so neighbouring months (and the 3-month flavour rhythm) don't land on the same variant.
const pick = (arr: readonly string[], t: number, salt: number) => arr[(Math.imul(t * 31 + salt * 97 + 7, 2654435761) >>> 0) % arr.length];
const fill = (s: string, t: string) => s.replace('{t}', t);
/** Drops a multi-word trailing English gloss (e.g. '升职机会 Promotion offer' → '升职机会'), keeping single words like '学 Python' or '+¥10万'. */
export const shortTitle = (title: string) => title.replace(/\s+[A-Z][A-Za-z']*(?:\s+[A-Za-z][A-Za-z'-]*)+$/, '');
const short = shortTitle;

/** The month's state for AI lines: what the person is doing that month. */
export function lineWhen(rec: MonthRecord): AiLineWhen {
  if (rec.employed) return 'working';
  if (rec.searching) return 'searching';
  if (rec.flags.includes('studying')) return 'studying';
  if (rec.flags.includes('building')) return 'building';
  return 'resting';
}

/**
 * The diary line for month `rec` of one world, or null for a quiet month.
 * `notable` months slow the playback down so the line can be read.
 * `extra`: AI lines (D54). They only fill some months that would otherwise be quiet or repetitive, never an
 * event, choice, bonus or first-day line, and they carry no numbers. Without them nothing changes.
 * `sit`: the month's situation (D58); without it the shared pools are used.
 */
export function diaryLine(rec: MonthRecord, prev: MonthRecord | null, opts: { salt: number; isNewJob: boolean; choiceLabel?: string; bonus?: string; variant?: number; extra?: readonly ExtraLine[]; sit?: Situation }): DiaryLine | null {
  const salt = opts.salt + 5 * (opts.variant ?? 0);
  const t = rec.t;
  const sit = opts.sit;
  const P = (pool: DiaryPool) => poolFor(pool, sit);
  const aiLine = (): DiaryLine | null => {
    if (!opts.extra?.length) return null;
    const state = lineWhen(rec);
    const pool = opts.extra.filter((l) => l.when === 'any' || l.when === state).map((l) => l.text);
    return pool.length ? { text: pick(pool, t, salt + 11), tone: 'plain', notable: false, ai: true } : null;
  };
  const phase = (t + opts.salt) % 12;
  if (opts.choiceLabel) return { text: fill(pick(DIARY.choice, t, salt), short(opts.choiceLabel)), tone: 'choice', notable: true };
  const ev = rec.events.find((e) => e.kind !== 'milestone') ?? rec.events[0];
  if (ev) {
    const tone: DiaryTone = ev.kind === 'risk' ? 'bad' : ev.kind === 'boost' || ev.kind === 'milestone' ? 'good' : ev.kind === 'warn' ? 'warn' : 'plain';
    return { text: fill(pick(P(ev.kind), t, salt), short(eventTitle(ev, sit))), tone, notable: true };
  }
  const studying = rec.flags.includes('studying');
  const building = rec.flags.includes('building');
  if (t === 1) {
    const home = rec.flags.includes('owns_home') ? P('firstDayBuy') : rec.flags.includes('renting') ? P('firstDayRent') : null; // housing pack
    const out = !rec.employed ? (rec.searching ? P('searching') : building ? P('firstDayBuild') : P('firstDayOut')) : null; // no income yet
    const isNew = opts.isNewJob || rec.flags.includes('new_job');
    return { text: pick(studying ? studyPool(sit, true) : home ?? out ?? (isNew ? P('firstDayNew') : P('firstDayStay')), t, salt), tone: 'plain', notable: true };
  }
  if (opts.bonus) return { text: fill(pick(P('bonus'), t, salt), opts.bonus), tone: 'good', notable: true };
  if (!rec.employed && studying && !rec.searching) return (t + opts.salt) % 2 === 0 ? { text: pick(studyPool(sit, false), t, salt), tone: 'plain', notable: false } : phase % 4 === 1 ? aiLine() : null;
  if (!rec.employed && building && !rec.searching) return (t + opts.salt) % 2 === 0 ? { text: pick(P('building'), t, salt), tone: 'plain', notable: false } : phase % 4 === 1 ? aiLine() : null;
  if (!rec.employed) return (phase % 3 === 1 ? aiLine() : null) ?? { text: pick(rec.searching ? P('searching') : P('resting'), t, salt), tone: rec.searching ? 'warn' : 'plain', notable: false };
  if (rec.calMonth === 2 && t > 1) return { text: pick(P('springFestival'), t, salt), tone: 'plain', notable: false };
  if (rec.calMonth === 10 && rec.freeHours >= 25) return { text: pick(P('nationalDay'), t, salt), tone: 'good', notable: false };
  // Flavour lines every few months, staggered between worlds so they don't talk at once.
  if ((t + opts.salt) % 3 !== 0) return phase % 6 === 1 ? aiLine() : null;
  if (rec.mood <= -3) return { text: pick(P('low'), t, salt), tone: 'bad', notable: false };
  if (rec.workHours >= 55) return { text: pick(P('overtime'), t, salt), tone: 'warn', notable: false };
  if (prev && rec.cash < prev.cash - 2000) return { text: pick(P('spending'), t, salt), tone: 'warn', notable: false };
  if (rec.commuteHours >= 12) return { text: pick(P('commute'), t, salt), tone: 'plain', notable: false };
  if (rec.mood >= 3) return { text: pick(P('high'), t, salt), tone: 'good', notable: false };
  if (rec.freeHours >= 38) return { text: pick(P('freeTime'), t, salt), tone: 'good', notable: false };
  return aiLine();
}
