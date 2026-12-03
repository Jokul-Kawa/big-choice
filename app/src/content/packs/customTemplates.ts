// Pack 4 templates (manual 7.8): ready-made versions of the custom decision builder. Plain data only.
// A field left out uses the typical-values table for the world's city tier and the player's age band.
// Notes are shown to the player next to the value, so they are in Chinese; "假设" marks our own guesses
// (sources and reasoning: research_notes/typical_values_cn.md §13).
import type { AgeBand, EmotionTag, TimeKind } from '../../engine/types.ts';
import type { Feeling, Stability, Tier } from '../locale-cn.ts';

export type OutKind = 'rest' | 'study' | 'build';

/** Domain focus that selects tailored key moments and suppresses off-theme workplace cards. */
export type WorldFocus =
  | 'baby_yes'
  | 'baby_wait'
  | 'car_buy'
  | 'car_no'
  | 'fire_save'
  | 'fire_enjoy'
  | 'relocate_apart'
  | 'relocate_move'
  | 'sidejob_yes'
  | 'sidejob_no'
  | 'hometown_back'
  | 'hometown_stay'
  | 'abroad_go'
  | 'gap_rest';

/** Values the player can set per option in the builder. */
export type CustomField = 'income' | 'hours' | 'commute' | 'housing' | 'living' | 'oneOff' | 'startAfter';

/** A template-only line on top of the plain values (a child's costs, costs abroad, a mixed feeling…). */
export interface CustomExtra {
  kind: 'cost' | 'income' | 'time' | 'feeling';
  name: string;
  /** cost / income: CNY per month, or once when `once` is set. */
  amount?: number;
  /** cost / time: take the value from a typical-table row for the world's tier instead of `amount` / `hours`. */
  ref?: 'childCost' | 'birthCost' | 'childCare' | 'flexSI';
  /** Only while not yet in work (the rest, study or start-up months and the job hunt after them), e.g. 社保 paid oneself. */
  whileOut?: boolean;
  once?: boolean;
  /** The player's share of a household cost (e.g. 0.5 when a partner pays half). */
  share?: number;
  hours?: number;
  timeKind?: TimeKind;
  tag?: EmotionTag;
  score?: number;
  residual?: number;
  halfLifeMonths?: number;
  /** First month (1-based, default 1) and last month (default: to the end). */
  from?: number;
  to?: number;
  note: string;
}

export interface CustomWorldSpec {
  name: string;
  /** Lives in another city tier (e.g. 回老家 = 4): typical salary, rent, living and commute follow it. */
  tier?: Tier;
  /** Monthly gross income once it starts (CNY), or a multiple of the typical salary. */
  income?: number;
  incomeFactor?: number;
  /** Months with no income first (study, rest, start-up phase). */
  startAfter?: number;
  /** When the income starts: it just starts ('start'), or a job search begins ('search'). */
  startKind?: 'start' | 'search';
  /** What the months without income are: resting, studying, or working on one's own thing (hours and commute count). */
  outKind?: OutKind;
  /** A new job from month 1 (no year-end bonus for last year, new-job diary lines), e.g. after moving home. */
  newJob?: boolean;
  /** Commute money per month (default: 12 yuan per minute one way, a public-transport proxy). */
  commuteCost?: number;
  hours?: number;
  commute?: number;
  housing?: number;
  living?: number;
  /** Cost (−) or gain (+) in month 1, CNY. */
  oneOff?: number;
  /** Housing and living costs at home start in this month (e.g. after a year abroad). */
  homeCostsFrom?: number;
  raisePct?: number;
  stability?: Stability;
  feeling?: Feeling;
  /** Optional life/domain focus for tailored key moments and risk filtering. */
  focus?: WorldFocus;
  /** Initial employment job kind (e.g. 'civil' for 体制内/公务员/研究所). */
  jobKind?: 'private' | 'civil' | 'contract';
  extras?: CustomExtra[];
  notes?: Partial<Record<CustomField | 'stability' | 'feeling' | 'raisePct', string>>;
}

export interface CustomTemplate {
  id: string;
  title: string;
  icon: string;
  blurb: string;
  /** Default decision sentence shown in the builder. */
  question: string;
  /** Regex source for home-sentence routing. */
  pattern: string;
  horizonYears: 3 | 5 | 10;
  profile?: { ageBand?: AgeBand; cityTier?: Tier; hasPartner?: boolean };
  worlds: CustomWorldSpec[];
}

/** The blank builder ("✏️ 自己定义一个决定"). */
export const CUSTOM_BLANK: CustomTemplate = {
  id: 'blank', title: '自己定义一个决定', icon: '✏️', blurb: '自己起名字、填数字', question: '', pattern: '', horizonYears: 5,
  worlds: [{ name: '选项一' }, { name: '选项二' }],
};

export const CUSTOM_TEMPLATES: CustomTemplate[] = [
  {
    id: 'hometown', title: '回老家 vs 留在大城市', icon: '🏡', blurb: '工资低一点，房租和通勤少很多', question: '回老家，还是留在大城市？',
    pattern: '回老家|回家乡|回县城|回小城|逃离北上广|留在大城市|离开大城市', horizonYears: 5, profile: { cityTier: 1 },
    worlds: [
      { name: '留在大城市', focus: 'hometown_stay' },
      {
        name: '回老家', tier: 4, housing: 0, commute: 15, oneOff: -5000, newJob: true, focus: 'hometown_back',
        notes: { housing: '假设：住父母家或自家房子，不交房租', commute: '假设：小城市单程通勤15分钟左右', oneOff: '假设：搬家和路费约5000元',
          income: '按三线及以下城市、你这个年龄的典型工资；假设先在老家找好工作再搬，新单位第一年的年终奖按干了几个月算' },
        extras: [
          { kind: 'feeling', name: '离家人近', tag: 'family_proximity', score: 2.5, residual: 0.8, halfLifeMonths: 12, note: '假设：常能见到家人，心里踏实' },
          { kind: 'feeling', name: '机会少有点闷', tag: 'other', score: -1, residual: 0.7, halfLifeMonths: 12, note: '假设：工作机会和新鲜事少一些' },
        ],
      },
    ],
  },
  {
    id: 'startup', title: '创业 vs 继续上班', icon: '🚀', blurb: '先投钱、先没收入，之后可能多赚也可能断粮', question: '辞职创业，还是继续上班？',
    pattern: '创业(?!公司)|开公司|自己干|自己做老板|做生意|开个店|开店', horizonYears: 5,
    worlds: [
      { name: '继续上班' },
      {
        name: '创业', oneOff: -100000, startAfter: 6, startKind: 'start', outKind: 'build', incomeFactor: 1.2, hours: 60, commute: 15, stability: 'unstable',
        notes: {
          oneOff: '假设：启动资金10万（小店或小团队常见几万到几十万）', startAfter: '假设：前6个月在忙但还没收入', income: '假设：做起来后月收入约为同龄上班族的1.2倍，每次推演差别很大；没有年终奖',
          hours: '假设：每周60小时，没收入的头几个月也一样忙', commute: '假设：离家近的小办公室', stability: '创业收入不稳定：可能断粮，也可能大涨',
        },
        extras: [
          { kind: 'cost', name: '自己交社保', ref: 'flexSI', whileOut: true, note: '假设：辞职后按灵活就业自己交养老和医疗，按城市最低档；开始有收入后算在收入里扣（待核实）' },
          { kind: 'feeling', name: '自己当老板', tag: 'pride_status', score: 2, residual: 0.5, halfLifeMonths: 6, note: '假设：自己说了算的成就感，会慢慢习惯' },
        ],
      },
    ],
  },
  {
    id: 'gap', title: '裸辞休息 vs 继续干', icon: '🌴', blurb: '先歇几个月不赚钱，再回去找工作', question: '裸辞休息一阵，还是继续干？',
    pattern: '裸辞|gap|间隔年|休息一年|休息半年|休息一阵|歇一阵|歇半年|躺平一年', horizonYears: 3,
    worlds: [
      { name: '继续干', hours: 50, feeling: 'stressed', notes: { hours: '假设：每周50小时', feeling: '假设：想裸辞，多半现在压力不小' } },
      {
        name: '裸辞休息', startAfter: 6, startKind: 'search', outKind: 'rest', oneOff: -10000, hours: 45, feeling: 'happy', focus: 'gap_rest',
        notes: {
          startAfter: '假设：先休息6个月，这段时间没有工资；之后开始找工作（一般要1–6个月，找到前也没有工资）', oneOff: '假设：休息期间出去走走，花1万左右',
          hours: '假设：下一份工作每周45小时；休息和找工作时不上班', feeling: '假设：休息让人放松，回去后也轻松一点',
          income: '按你这个年龄的典型工资；新工作的工资约为这个数的85%–105%。主动辞职领不到失业金，新单位第一年的年终奖按干了几个月算',
        },
        extras: [
          { kind: 'cost', name: '自己交社保', ref: 'flexSI', whileOut: true, note: '假设：不想断缴，按灵活就业自己交养老和医疗，按城市最低档，找到工作就停（不交可以关掉，待核实）' },
        ],
      },
    ],
  },
  {
    id: 'abroad', title: '出国读研 vs 直接工作', icon: '🎓', blurb: '一年学费加海外生活，回来工资高一些', question: '出国读研，还是直接工作？',
    pattern: '出国|留学|海外读研|去英国读|去香港读|去澳洲读|去美国读|去新加坡读', horizonYears: 5, profile: { ageBand: '22-25' },
    worlds: [
      { name: '直接工作' },
      {
        name: '出国读研', oneOff: -250000, startAfter: 12, startKind: 'search', outKind: 'study', homeCostsFrom: 13, incomeFactor: 1.3, focus: 'abroad_go',
        notes: {
          oneOff: '假设：一年制授课型硕士学费和申请约25万（英国、香港常见20万–40万）', startAfter: '假设：读一年，毕业后开始找工作',
          income: '假设：回国后起薪比本科高约三成（常见高一到四成，待核实）', housing: '回国后才开始交国内房租', living: '回国后的生活费',
        },
        extras: [
          { kind: 'income', name: '家里支持', amount: 350000, once: true, note: '假设：家里出学费和大部分海外生活费，约35万（家里不出就把这一项关掉）' },
          { kind: 'cost', name: '海外房租', amount: 6000, from: 1, to: 12, note: '假设：海外合租约6000元/月' },
          { kind: 'cost', name: '海外生活费', amount: 4000, from: 1, to: 12, note: '假设：海外吃饭交通约4000元/月' },
          { kind: 'time', name: '上课和作业', hours: 30, timeKind: 'learning', from: 1, to: 12, note: '假设：每周30小时' },
          { kind: 'feeling', name: '开眼界', tag: 'learning', score: 2, residual: 0.3, halfLifeMonths: 6, from: 1, to: 12, note: '假设：新环境的新鲜感' },
        ],
      },
    ],
  },
  {
    id: 'baby', title: '要不要现在生孩子', icon: '👶', blurb: '养娃开销、带娃时间，开心和累都有', question: '现在要孩子，还是再等等？',
    pattern: '生孩子|要孩子|要娃|生娃|要个孩子|要宝宝|生宝宝|二胎|备孕', horizonYears: 5, profile: { hasPartner: true },
    worlds: [
      { name: '再等等', focus: 'baby_wait' },
      {
        name: '现在要孩子', focus: 'baby_yes',
        extras: [
          { kind: 'cost', name: '生孩子和准备', ref: 'birthCost', once: true, share: 0.5, from: 10, note: '假设：第10个月出生，生产和准备约2万，你出一半' },
          { kind: 'cost', name: '养娃开销', ref: 'childCost', share: 0.5, from: 10, note: '假设：按城市算的每月养娃开销（奶粉、尿布、托育…），你和另一半各出一半' },
          { kind: 'time', name: '带娃', ref: 'childCare', timeKind: 'care', from: 10, note: '假设：你每周带娃约15小时' },
          { kind: 'feeling', name: '有了孩子', tag: 'family_proximity', score: 3, residual: 0.6, halfLifeMonths: 12, from: 10, note: '假设：做父母的幸福感，会部分习惯' },
          { kind: 'feeling', name: '带娃累、睡不够', tag: 'workload', score: -2, residual: 0.4, halfLifeMonths: 8, from: 10, to: 33, note: '假设：头两年最累' },
        ],
      },
    ],
  },
  {
    id: 'reskill', title: '转行学新技能', icon: '🛠️', blurb: '脱产学几个月，从低一点的工资重新起步', question: '转行学新技能，还是继续现在的工作？',
    pattern: '转行|换行业|换个行业|学编程|学技能|学门手艺|报个班', horizonYears: 5,
    worlds: [
      { name: '继续现在的工作' },
      {
        name: '转行', oneOff: -20000, startAfter: 4, startKind: 'search', outKind: 'study', incomeFactor: 0.85, raisePct: 0.08, feeling: 'happy',
        notes: {
          oneOff: '假设：课程和资料约2万', startAfter: '假设：脱产学4个月，再开始找工作', income: '假设：新行业起步工资约为现在的85%',
          raisePct: '假设：新行业涨得快，每年约8%', feeling: '假设：做自己更想做的事',
        },
        extras: [
          { kind: 'time', name: '学习', hours: 30, timeKind: 'learning', from: 1, to: 4, note: '假设：学习期间每周30小时' },
          { kind: 'cost', name: '自己交社保', ref: 'flexSI', whileOut: true, note: '假设：辞职学习期间按灵活就业自己交养老和医疗，按城市最低档，找到工作就停（待核实）' },
        ],
      },
    ],
  },
  {
    id: 'sidejob', title: '下班搞副业', icon: '💡', blurb: '多一份收入，少一些空闲', question: '下班后搞个副业，还是好好休息？',
    pattern: '副业|兼职|外快|接私活|斜杠', horizonYears: 3,
    worlds: [
      { name: '好好休息', focus: 'sidejob_no' },
      {
        name: '搞副业', oneOff: -3000, focus: 'sidejob_yes',
        notes: { oneOff: '假设：设备、课程或开店准备约3000元' },
        extras: [
          { kind: 'income', name: '副业收入（扣税后）', amount: 1800, from: 3, note: '假设：第3个月起每月多赚约2000元，按劳务报酬扣约200元个税，到手约1800元（多数人的副业收入不高，待核实）' },
          { kind: 'time', name: '做副业', hours: 10, timeKind: 'work', note: '假设：每周多花10小时' },
          { kind: 'feeling', name: '多一份收入的底气', tag: 'security', score: 1.5, residual: 0.6, halfLifeMonths: 12, from: 3, note: '假设：不只靠一份工资，心里踏实一点' },
          { kind: 'feeling', name: '下班还要干活', tag: 'workload', score: -1.5, residual: 0.7, halfLifeMonths: 12, note: '假设：休息少了，会有点累' },
        ],
      },
    ],
  },
  {
    id: 'car', title: '买车 vs 不买车', icon: '🚗', blurb: '一次花十几万，每月养车，出门方便', question: '买辆车，还是继续坐地铁打车？',
    pattern: '买车|买辆车|买个车|提车|买台车', horizonYears: 5,
    worlds: [
      { name: '不买车', focus: 'car_no' },
      {
        name: '买车', oneOff: -45000, commute: 30, commuteCost: 0, focus: 'car_buy',
        notes: {
          oneOff: '假设：12万左右的车（年轻人买得最多的价位），首付约3.5万，加购置税、首年保险约1万',
          commute: '假设：开车单程约30分钟（看路况，堵车时更久）；油费和停车算在下面的养车里，不再算地铁公交钱',
        },
        extras: [
          { kind: 'cost', name: '车贷', amount: 2500, from: 1, to: 36, note: '假设：贷款约8.5万，3年还清，年利率约4%，每月约2500元' },
          { kind: 'cost', name: '养车', amount: 1200, note: '假设：停车、保险、充电或加油、保养，约1200元/月（一线城市停车贵，常到2000元）' },
          { kind: 'income', name: '车还值的钱', amount: 48000, once: true, from: 60, note: '假设：开5年后车还值原价的4成左右，按最后一个月卖掉算' },
          { kind: 'feeling', name: '出门方便', tag: 'comfort_space', score: 1.5, residual: 0.4, halfLifeMonths: 6, note: '假设：刚买时很开心，之后慢慢习惯' },
        ],
      },
    ],
  },
  {
    id: 'system', title: '进体制内 vs 留市场拼', icon: '🏛️', blurb: '稳定早下班但薪资平缓，还是高薪但有波动', question: '考进体制内求稳，还是留在市场里拼？',
    pattern: '体制内|体制外|进体制|出体制|离开体制|事业编', horizonYears: 5,
    worlds: [
      { name: '留在市场拼', incomeFactor: 1.15, hours: 50, stability: 'normal', notes: { income: '假设：市场化岗位起薪比同龄典型值高约15%，但有裁员与波动风险', hours: '假设：每周约50小时' } },
      {
        name: '进体制内', incomeFactor: 0.78, hours: 40, commute: 25, stability: 'stable', raisePct: 0.03, newJob: true, jobKind: 'civil',
        notes: {
          income: '假设：到手薪资约为市场岗位的75%–80%，涨薪慢但极少降薪或裁员',
          hours: '假设：每周约40小时，准点下班居多',
          stability: '工作非常稳定，安全感高',
        },
        extras: [
          { kind: 'feeling', name: '安稳体面', tag: 'security', score: 2, residual: 0.7, halfLifeMonths: 12, note: '假设：少了很多裁员焦虑，心里踏实' },
          { kind: 'feeling', name: '上升天花板', tag: 'learning', score: -0.8, residual: 0.6, halfLifeMonths: 12, note: '假设：有时会觉得成长和收入空间有限' },
        ],
      },
    ],
  },
  {
    id: 'relocate', title: '异地奔赴 vs 各自打拼', icon: '💑', blurb: '换城市结束异地，收入先降一点但不用再奔波', question: '搬去另一半的城市，还是先各自打拼？',
    pattern: '异地恋|结束异地|搬去另一半|同城团聚|奔现同城', horizonYears: 5, profile: { hasPartner: true },
    worlds: [
      {
        name: '继续异地打拼', focus: 'relocate_apart',
        extras: [
          { kind: 'cost', name: '异地往返交通', amount: 1200, note: '假设：每月1–2次高铁/机票见面，约1200元/月' },
          { kind: 'feeling', name: '异地牵挂', tag: 'family_proximity', score: -1.8, residual: 0.8, halfLifeMonths: 12, note: '假设：见不到面时容易孤单和内耗' },
        ],
      },
      {
        name: '搬去对方城市', oneOff: -8000, startAfter: 2, startKind: 'search', outKind: 'rest', incomeFactor: 0.9, newJob: true, focus: 'relocate_move',
        notes: {
          oneOff: '假设：跨城搬家和安顿约8000元',
          startAfter: '假设：裸辞搬过去后先找约2个月工作',
          income: '假设：换城市重新起步，工资约为原来的90%，合租房租平摊',
        },
        extras: [
          { kind: 'income', name: '合住分摊房租', amount: 1200, from: 2, note: '假设：同住后房租平摊，相当于每月省下约1200元' },
          { kind: 'feeling', name: '终于在一起', tag: 'family_proximity', score: 3, residual: 0.75, halfLifeMonths: 12, note: '假设：每天能见面吃饭，情绪价值拉满' },
        ],
      },
    ],
  },
  {
    id: 'freelance', title: '做自媒体/自由职业 vs 上班', icon: '🎬', blurb: '在家0通勤时间自由，但前几个月收入不稳定', question: '辞职做自由职业/自媒体，还是继续上班？',
    pattern: '自媒体|自由职业|独立开发|数字游民|做博主|做UP主|接私单全职', horizonYears: 3,
    worlds: [
      { name: '继续上班' },
      {
        name: '自由职业 / 自媒体', oneOff: -15000, startAfter: 3, startKind: 'start', outKind: 'build', incomeFactor: 1.05, hours: 44, commute: 0, stability: 'unstable', feeling: 'happy',
        notes: {
          oneOff: '假设：相机、电脑或软件工具投入约1.5万',
          startAfter: '假设：前3个月起号/拓客阶段基本没有收入',
          income: '假设：跑通后均值与同龄工资接近，但不同未来分化极大（可能翻倍也可能断单）',
          commute: '在家办公，单程通勤0分钟',
          stability: '收入波动大，没有固定月薪和年终奖',
        },
        extras: [
          { kind: 'cost', name: '自己交社保', ref: 'flexSI', whileOut: true, note: '假设：起号期按灵活就业自缴社保，开始赚钱后从收入里算' },
          { kind: 'feeling', name: '时间自己说了算', tag: 'pride_status', score: 2.5, residual: 0.65, halfLifeMonths: 10, note: '假设：不用打卡坐班，自由度很高' },
        ],
      },
    ],
  },
  {
    id: 'fire', title: '省钱早退休 vs 享受当下', icon: '🌴', blurb: '狠心压缩消费攒大钱，还是正常花钱过好当下', question: '省钱攒本金争取早退休，还是正常消费享受生活？',
    pattern: 'FIRE|提前退休|早退休|极简攒钱|狠心攒钱|省钱攒|存钱养老|攒够退休', horizonYears: 10,
    worlds: [
      {
        name: '正常消费享受当下', feeling: 'happy', focus: 'fire_enjoy',
        notes: { feeling: '假设：想吃想玩不委屈自己，日常心情更松弛' },
        extras: [
          { kind: 'cost', name: '旅行与悦己消费', amount: 1800, note: '假设：每月多花约1800元用于旅行、聚餐、爱好和改善生活' },
        ],
      },
      {
        name: '狠心省钱早退休', living: 2200, feeling: 'neutral', focus: 'fire_save',
        notes: { living: '假设：自己做饭、克制非必要消费，每月生活费压到约2200元' },
        extras: [
          { kind: 'feeling', name: '看着存款暴涨的底气', tag: 'security', score: 2, residual: 0.75, halfLifeMonths: 18, note: '假设：手有余粮，对未来的焦虑明显变小' },
          { kind: 'feeling', name: '克制消费有点憋屈', tag: 'comfort_space', score: -1.4, residual: 0.55, halfLifeMonths: 12, note: '假设：拒绝一些聚会和消费诱惑，偶尔觉得紧巴' },
        ],
      },
    ],
  },
];

export const CUSTOM_TEMPLATE_BY_ID: Record<string, CustomTemplate> = Object.fromEntries([CUSTOM_BLANK, ...CUSTOM_TEMPLATES].map((t) => [t.id, t]));

/** The template whose pattern matches the sentence, if any (home routing). */
export function matchCustomTemplate(sentence: string): CustomTemplate | undefined {
  return CUSTOM_TEMPLATES.find((t) => new RegExp(t.pattern, 'i').test(sentence));
}
