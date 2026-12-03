// Player-facing copy that isn't in the engine: ending lines, gauge names, source chips,
// the job pack's main inputs (realness meter, manual 6.22). Plain data.

export const ENDING_COPY: Record<string, { icon: string; line: string }> = {
  in_the_red: { icon: '🧾', line: '账单比工资先到。' },
  unconventional: { icon: '🧭', line: '地图上没有的路，你走出来了。' },
  thrice_declined: { icon: '🙅', line: '机会敲了三次门，你都礼貌地说了不。' },
  restless: { icon: '🎒', line: '行李箱比衣柜用得勤。' },
  autopilot: { icon: '🤖', line: '方向盘交给了命运，它开得还行。' },
  career_rocket: { icon: '🚀', line: '工牌上的头衔换得比手机还快。' },
  big_company_cog: { icon: '⚙️', line: '你是大机器里很重要的一颗螺丝。' },
  came_back_home: { icon: '🏡', line: '绕了一圈，心情回来了。' },
  storm_survivor: { icon: '⛈️', line: '风雨都来过，你还站着。' },
  tightrope: { icon: '🎪', line: '每个月底都在走钢丝，好在没掉下去。' },
  comeback: { icon: '🌅', line: '前半程很难，后半程很甜。' },
  hair_alert: { icon: '💇', line: '工位上的绿萝都比你先下班。' },
  running_on_empty: { icon: '🪫', line: '钱包鼓了，电量见底。' },
  early_freedom: { icon: '🏝️', line: '离"想干嘛就干嘛"又近了一步。' },
  lying_flat: { icon: '🛋️', line: '钱不多，但时间都是自己的。' },
  small_joys: { icon: '☕', line: '普通的日子，挺好。' },
  steady: { icon: '⛵', line: '没有大起大落，稳稳当当。' },
  treading_water: { icon: '🌊', line: '日子在走，一切照旧。' },
  // housing pack
  bought_at_peak: { icon: '🏔️', line: '你在山顶站了岗，风景很好，就是有点冷。' },
  mortgage_slave: { icon: '⛓️', line: '工资卡只是房贷的中转站。' },
  finally_bought: { icon: '🔑', line: '租了好些年，钥匙终于是自己的了。' },
  cashed_out: { icon: '🏃', line: '上了车又下了车，至少知道车上啥样。' },
  home_confident: { icon: '🏠', line: '房本在抽屉里，心里有底。' },
  free_renter: { icon: '🎈', line: '房东换了几个，自由一直是你的。' },
  // study pack
  iron_rice_bowl: { icon: '🍚', line: '编制到手，稳如泰山。' },
  second_try: { icon: '🔁', line: '一战没上岸，二战把岸搬了过来。' },
  made_it_in: { icon: '🎓', line: '录取通知书到了，熬的夜没白熬。' },
  eternal_candidate: { icon: '📚', line: '考场比老家还熟。' },
  early_bird: { icon: '🐦', line: '同学还在备考，你已经领了好几年工资。' },
};

/** Fallback for an ending without copy (e.g. a pack added later). */
export const ENDING_COPY_FALLBACK = { icon: '✨', line: '' };

/**
 * Why a run got its ending, in plain words: the rule of engine/endings.ts (manual 6.13) restated
 * for players. Thresholds are described, not quoted as stat numbers.
 */
export const ENDING_WHY: Record<string, string> = {
  in_the_red: '到最后还欠着钱：存款花光了，变成了负数。',
  unconventional: '你至少两次用了自己想的办法，走出了一条没人设计过的路。',
  thrice_declined: '你拒绝了三次升职、跳槽或工作邀请。',
  restless: '换工作、换城市加起来三次以上。',
  autopilot: '每个关键时刻都交给了自动选择。',
  career_rocket: '升职两次或成功跳槽，工资涨到了开始时的1.6倍以上。',
  big_company_cog: '在大公司，平均每周工作50小时以上，一直没升职，但钱攒得不少。',
  came_back_home: '离开了高压的工作，心情从最低点明显回升。',
  iron_rice_bowl: '考上了公务员，到最后工作稳定，抗风险很强。',
  second_try: '第一次没考上，再考一次上岸了。',
  made_it_in: '第一次就考上研究生，并且读完了。',
  eternal_candidate: '考了三次以上都没考上。',
  early_bird: '直接工作，到最后一直有工作，钱也攒得不错。',
  bought_at_peak: '买了房，但房价跌到了买入价的85%以下。',
  mortgage_slave: '房贷压得很重的月份有两年以上，心情也一直偏低。',
  finally_bought: '先租房，后来买了房，最后住进了自己的房子。',
  cashed_out: '买过房，后来卖掉了，最后手里没有房。',
  home_confident: '有自己的房子，存款也经得起意外，钱够用。',
  free_renter: '一直租房、没被迫搬家，空闲多，钱也没少攒。',
  storm_survivor: '遇到了三次以上大的坏事（裁员、生病、家里用钱等），最后还有存款。',
  tightrope: '至少有3个月，存款连1个月都撑不住。',
  comeback: '前半段过得不好，最后一年明显好了起来。',
  hair_alert: '一半以上的月份每周工作55小时以上。',
  running_on_empty: '钱攒得多，但心情或空闲长期偏低。',
  early_freedom: '钱攒得很多，心情也不差。',
  lying_flat: '空闲很多、心情不错，钱攒得不多。',
  small_joys: '空闲和心情都不错，钱也在慢慢变多。',
  steady: '钱、空闲、心情、抗风险都还可以，从来没掉到危险线下。',
  treading_water: '没有哪一样特别突出，也没出大问题。',
};

export const STAT_LABEL = { wealth: '钱', time: '时间', mood: '心情', security: '抗风险' } as const;

/**
 * The four areas as the player sees them everywhere (play tiles, results, charts). One icon and one
 * colour token per area (--c-money / --c-time / --c-mood / --c-safe in index.css), plain-words meaning.
 * `security` was shown as "安全" until 2026-11-19; players didn't know what it meant (it is how long the
 * savings would last without income, plus how exposed the world is to bad events in the next year).
 */
export const STAT_META = {
  wealth: { icon: '💰', label: '钱', css: 'money', explain: '存款和净资产。分数 50 = 和决定那天一样多，越高说明攒得越多。' },
  time: { icon: '⏰', label: '时间', css: 'time', explain: '每周扣掉工作或学习、通勤、睡觉、家务后还剩的空闲小时。50 小时/周 = 满分。' },
  mood: { icon: '😊', label: '心情', css: 'mood', explain: '这个月过得开心还是累：通勤、加班、钱紧、新鲜感、大事件都会影响它。' },
  security: { icon: '🛡️', label: '抗风险', css: 'safe', explain: '万一突然没了收入，存款能撑几个月（撑 12 个月以上最稳），再算上未来一年遇到裁员、生病这类坏事的可能。越高越不怕意外。' },
} as const;
export type StatKey = keyof typeof STAT_META;

/** Mood (−10..+10) in plain words. */
export function moodWord(mood: number): string {
  return mood >= 4 ? '很开心' : mood >= 1.5 ? '挺不错' : mood > -1.5 ? '平平静静' : mood > -4 ? '有点累' : '很疲惫';
}
/** Mood (−10..+10) as one face, on the same bands as moodWord (phone world tabs, D60). */
export function moodEmoji(mood: number): string {
  return mood >= 4 ? '😄' : mood >= 1.5 ? '🙂' : mood > -1.5 ? '😐' : mood > -4 ? '😟' : '😫';
}
export const DANGER = { wealth: 25, time: 30, mood: 25, security: 30 } as const;

/** Plain Chinese labels for built-in mood-part ids emitted by the engine (shared by StatTiles & AnalysisDrawer). */
export const MOOD_PART_LABEL: Record<string, string> = {
  F_time: '太忙、空闲太少',
  F_money: '存款告急',
  Unemployed: '暂时没工作',
  近期事件: '最近发生的事',
};
export const moodPartLabel = (id: string): string => MOOD_PART_LABEL[id] ?? id;

export const SOURCE_LABEL: Record<string, string> = {
  user: '你说的', ai_assumed: 'AI猜的', typical_table: '典型值', template: '模板默认', derived: '推算', research_default: '研究默认',
};

export const STYLE_LABEL = { cautious: '稳妥', balanced: '平衡', bold: '敢闯' } as const;
export const STYLE_RULE_HINT = {
  cautious: '优先保住存款和稳定',
  balanced: '取中间、看情况',
  bold: '愿意为更大的收益冒险',
} as const;

/** Main inputs of the job pack with impact weights (manual 6.22). `object` = where the "?" tag sits. */
export type GuessObject = 'coins' | 'office' | 'route' | 'house';
export interface MainInput { key: string; label: string; unit: string; weight: 1 | 2 | 3; object: GuessObject; perWorld: boolean; scale?: number }
export const JOB_MAIN_INPUTS: MainInput[] = [
  { key: 'savings', label: '现在的存款', unit: '¥', weight: 3, object: 'coins', perWorld: false },
  { key: 'gross', label: '月薪(税前)', unit: '¥/月', weight: 3, object: 'office', perWorld: true },
  { key: 'hours', label: '每周工时', unit: '小时/周', weight: 3, object: 'office', perWorld: true },
  { key: 'commute', label: '单程通勤', unit: '分钟', weight: 3, object: 'route', perWorld: true },
  { key: 'rent', label: '房租', unit: '¥/月', weight: 2, object: 'house', perWorld: true },
  { key: 'living', label: '生活费', unit: '¥/月', weight: 2, object: 'house', perWorld: true },
  { key: 'mpy', label: '一年几薪', unit: '个月', weight: 2, object: 'office', perWorld: true },
  { key: 'raise', label: '每年涨薪', unit: '%', weight: 2, object: 'office', perWorld: true, scale: 100 },
  { key: 'layoff', label: '每年被裁概率', unit: '%/年', weight: 2, object: 'office', perWorld: true, scale: 100 },
];

/** Main inputs of the study pack (manual 7.5). Exam chances are per attempt; pay is the job you'd get after this path. */
export const STUDY_MAIN_INPUTS: MainInput[] = [
  { key: 'savings', label: '现在的存款', unit: '¥', weight: 2, object: 'coins', perWorld: false },
  { key: 'pass1', label: '第一关通过机会（笔试）', unit: '%', weight: 3, object: 'office', perWorld: true, scale: 100 },
  { key: 'pass2', label: '第二关通过机会（面试）', unit: '%', weight: 3, object: 'office', perWorld: true, scale: 100 },
  { key: 'grad', label: '毕业起薪', unit: '¥/月', weight: 3, object: 'office', perWorld: true },
  { key: 'civilPay', label: '公务员月薪', unit: '¥/月', weight: 2, object: 'office', perWorld: true },
  { key: 'allowance', label: '家里每月给', unit: '¥/月', weight: 3, object: 'coins', perWorld: true },
  { key: 'rent', label: '房租', unit: '¥/月', weight: 2, object: 'house', perWorld: true },
  { key: 'living', label: '生活费', unit: '¥/月', weight: 2, object: 'house', perWorld: true },
  { key: 'layoff', label: '每年被裁概率', unit: '%/年', weight: 1, object: 'office', perWorld: true, scale: 100 },
];

/** Main inputs of the custom pack (manual 7.8): the plain values of the builder, per option. */
export const CUSTOM_MAIN_INPUTS: MainInput[] = [
  { key: 'savings', label: '现在的存款', unit: '¥', weight: 3, object: 'coins', perWorld: false },
  { key: 'gross', label: '月收入(税前)', unit: '¥/月', weight: 3, object: 'office', perWorld: true },
  { key: 'hours', label: '每周工作', unit: '小时/周', weight: 2, object: 'office', perWorld: true },
  { key: 'commute', label: '单程通勤', unit: '分钟', weight: 2, object: 'route', perWorld: true },
  { key: 'rent', label: '每月住房', unit: '¥/月', weight: 2, object: 'house', perWorld: true },
  { key: 'living', label: '每月生活费', unit: '¥/月', weight: 2, object: 'house', perWorld: true },
  { key: 'layoff', label: '每年收入断掉的概率', unit: '%/年', weight: 2, object: 'office', perWorld: true, scale: 100 },
];

export const HELP_LINE = '需要聊聊？全国心理援助热线 12356（请以官方信息为准）';

/** Main inputs of the housing pack (manual 7.6). All are shared by both worlds (one household, one market). */
export const HOUSING_MAIN_INPUTS: MainInput[] = [
  { key: 'savings', label: '家里的存款', unit: '¥', weight: 3, object: 'coins', perWorld: false },
  { key: 'price', label: '房子总价', unit: '¥', weight: 3, object: 'house', perWorld: false },
  { key: 'dp', label: '首付比例', unit: '%', weight: 3, object: 'house', perWorld: false, scale: 100 },
  { key: 'marketRent', label: '同样房子的月租', unit: '¥/月', weight: 3, object: 'house', perWorld: false },
  { key: 'gross', label: '你的月薪(税前)', unit: '¥/月', weight: 3, object: 'office', perWorld: false },
  { key: 'partner', label: '另一半到手收入', unit: '¥/月', weight: 3, object: 'office', perWorld: false },
  { key: 'providentMax', label: '公积金能贷多少', unit: '¥', weight: 3, object: 'house', perWorld: false },
  { key: 'renovation', label: '装修花费', unit: '¥', weight: 2, object: 'house', perWorld: false },
  { key: 'appreciation', label: '每年房价涨跌', unit: '%/年', weight: 2, object: 'house', perWorld: false, scale: 100 },
  { key: 'living', label: '生活费', unit: '¥/月', weight: 2, object: 'coins', perWorld: false },
  { key: 'rentGrowth', label: '每年房租涨跌', unit: '%/年', weight: 1, object: 'house', perWorld: false, scale: 100 },
  { key: 'propertyFee', label: '物业费', unit: '¥/㎡/月', weight: 1, object: 'house', perWorld: false },
];
