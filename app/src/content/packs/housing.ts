// Pack 3: 租房 vs 买房 (manual 7.6). Pure data except the scenario builder at the bottom.
// All probabilities and effect sizes are assumptions (shown as such on card backs) unless a note
// in locale-cn.ts says otherwise.
import type { HousingConfig, KeyMomentDef, Num, Risk, Scenario, Session, Style, World } from '../../engine/types.ts';
import { cumulativeTax, payrollDeductions } from '../../engine/tax.ts';
import {
  COMMUTE_MIN, HOME_APPRECIATION, HOUSING_CITY_BY_NAME, HOUSING_CITY_FOR_TIER, HOUSING_DEFAULTS, HOUSING_SAVINGS_BANDS,
  LIVING, LPR_BOUNDS, LPR_STEPS, MOVE_IN_MONTHS, MOVING_COST, RENOVATION, RENT_DEDUCTION, RENT_GROWTH, SAVINGS_BY_AGE, SI_DEFAULT,
  TRAIT_DEFAULTS, TYPICAL_AREA_SQM, FIRST_HOME_SUBSIDY, PROPERTY_FEE_T1, typicalSalary, type HousingSavingsBand, type Ranged, type Tier,
} from '../locale-cn.ts';
import { jobRisks } from './job.ts';

export const HOUSING_PACK_VERSION = 'housing-0.1';
export const HOUSING_HORIZON = 120;

const n = (value: number, min?: number, max?: number): Num => ({ value, min, max, source: 'template' });
const searchStd = { months: n(4, 2, 9), salaryMultiplier: n(0.95, 0.85, 1.05) };
const assumption = (label: string) => ({ kind: 'assumption' as const, label });

// ---------- Key moments ----------

export const HOUSING_KEY_MOMENTS: Record<string, KeyMomentDef> = {
  H1: {
    id: 'H1', pack: 'housing', title: '房价跌了15%', icon: 'chart-down', heavy: true, priority: 9,
    story: '小区同户型挂牌价比你买的时候低了一大截。业主群里一片哀嚎。', trigger: { kind: 'housing', event: 'price_drop' }, requires: ['owns_home'], allowCustom: true,
    options: [
      { id: 'hold', label: '拿着不动', hint: '继续住、照常还贷；只要不卖，跌的就只是账面数字', riskLevel: 'mid', effects: [{ kind: 'moodShock', value: -2 }] },
      { id: 'prepay_calm', label: '提前还点贷稳心态', hint: '提前还掉约10%本金来降月供（手头至少留3个月开销），每月压力轻一点、心情稳一些', riskLevel: 'low',
        effects: [{ kind: 'prepay', balanceFactor: 0.1, mode: 'reduce_payment' }, { kind: 'moodShock', value: 1 }] },
      { id: 'sell', label: '卖了止损', hint: '按现价卖（扣3%税费），还清贷款，回去租房', riskLevel: 'high', tags: ['sold_home'],
        effects: [{ kind: 'sellHome' }, { kind: 'moodShock', value: -1 }] },
    ],
    auto: {
      cautious: [{ when: { runwayLt: 3 }, pick: 'sell' }, { when: { runwayGte: 9 }, pick: 'prepay_calm' }, { pick: 'hold' }],
      balanced: [{ pick: 'hold' }],
      bold: [{ pick: 'hold' }],
    },
  },
  H2: {
    id: 'H2', pack: 'housing', title: '房东要卖房', icon: 'box', heavy: true, priority: 8,
    story: '房东发来微信："不好意思，房子要卖了，下个月能搬吗？"', trigger: { kind: 'risk', riskId: 'landlord_sells' }, requires: ['renting'], allowCustom: true,
    options: [
      { id: 'find', label: '再找一套', hint: '搬家花几千块，新房租按市价走，一般比现在贵一点（降 3% 到涨 12%）', riskLevel: 'low', tags: ['forced_move'],
        effects: [{ kind: 'move', rentFactor: n(1.03, 0.97, 1.12) }] },
      { id: 'buy', label: '干脆买了', hint: '按现在的房价买一套：首付+税费+装修一次付清，装修期间再交3个月房租；钱不够就只能再租', riskLevel: 'high',
        effects: [{ kind: 'buyHome', onSuccess: [{ kind: 'tag', tag: 'bought_home' }, { kind: 'moodShock', value: 1 }] }] },
    ],
    auto: {
      cautious: [{ pick: 'find' }],
      balanced: [{ pick: 'find' }],
      bold: [{ when: { canBuy: true }, pick: 'buy' }, { pick: 'find' }],
    },
  },
  H3: {
    id: 'H3', pack: 'housing', title: '年终奖到手', icon: 'coin', priority: 3,
    story: '年终奖到账了。房贷计算器和购物车同时在向你招手。', trigger: { kind: 'bonus', fromMonth: 13 }, requires: ['employed', 'has_loan'], allowCustom: true,
    options: [
      { id: 'prepay', label: '提前还一部分', hint: '拿一半奖金提前还贷（先还利率高的），月供不变、还款期缩短；手头至少留3个月开销', riskLevel: 'low',
        effects: [{ kind: 'prepay', eventFactor: 0.5, mode: 'shorten_term' }, { kind: 'moodShock', value: 1 }] },
      { id: 'keep', label: '留着现金', hint: '钱放在存款里吃利息，以防万一', riskLevel: 'high', effects: [] },
      { id: 'treat', label: '犒劳一下自己', hint: '花掉三成奖金去旅行，开心一阵', riskLevel: 'mid',
        effects: [{ kind: 'cash', eventFactor: -0.3, category: 'one_off' }, { kind: 'moodShock', value: 3 }] },
    ],
    auto: {
      cautious: [{ when: { runwayGte: 6 }, pick: 'prepay' }, { pick: 'keep' }],
      balanced: [{ when: { runwayGte: 9 }, pick: 'prepay' }, { pick: 'keep' }],
      bold: [{ pick: 'keep' }],
    },
  },
  H5: {
    id: 'H5', pack: 'housing', title: '背着房贷失业了', icon: 'box', heavy: true, priority: 10,
    story: '公司裁员，你在名单上。可房贷每个月照样要还。', trigger: { kind: 'risk', riskId: 'layoff' }, allowCustom: true,
    options: [
      { id: 'cut', label: '省着花，马上找工作', hint: '每月少花约 ¥800，马上找工作：一般 4 个月左右能找到（2–9 个月）', riskLevel: 'mid',
        effects: [{ kind: 'expense', monthlyDelta: n(-800), months: 9, category: 'living' }, { kind: 'job', action: 'search', ...searchStd }, { kind: 'moodShock', value: -1 }] },
      { id: 'room', label: '租出去一间房', hint: '两年里每月多一笔房租收入（约整套房租的30%），但家里住进了陌生人', riskLevel: 'high',
        effects: [{ kind: 'rentOutRoom', share: 0.3, months: 24 }, { kind: 'job', action: 'search', ...searchStd },
          { kind: 'emotionItem', tag: 'comfort_space', name: '合租缺隐私', score: n(-1), months: 24 }] },
      { id: 'sell', label: '卖房', hint: '按现价卖掉（扣3%税费），还清贷款，回去租房，然后找工作', riskLevel: 'low', tags: ['sold_home'],
        effects: [{ kind: 'sellHome' }, { kind: 'job', action: 'search', ...searchStd }, { kind: 'moodShock', value: -2 }] },
    ],
    auto: {
      cautious: [{ pick: 'cut' }],
      balanced: [{ pick: 'cut' }],
      bold: [{ pick: 'room' }],
    },
  },
  H6: {
    id: 'H6', pack: 'housing', title: '房贷利率变了', icon: 'percent', priority: 2,
    story: '新年第一天收到银行短信：你的商贷利率随最新房贷基准利率（LPR）调整了。', trigger: { kind: 'housing', event: 'rate_move' }, requires: ['has_loan'], allowCustom: true,
    options: [
      { id: 'prepay', label: '提前还一点', hint: '提前还掉约 10% 的贷款（钱够且手头留足 3 个月开销），月供能少还点', riskLevel: 'low',
        effects: [{ kind: 'prepay', balanceFactor: 0.1, mode: 'reduce_payment' }] },
      { id: 'keep', label: '照常还', hint: '什么都不变', riskLevel: 'mid', effects: [] },
    ],
    auto: { cautious: [{ pick: 'keep' }], balanced: [{ pick: 'keep' }], bold: [{ pick: 'keep' }] },
  },
  H8: {
    id: 'H8', pack: 'housing', title: '爸妈要出钱，但有条件', icon: 'family', priority: 6,
    story: '爸妈说："我们出一部分首付，但你们得买在我们家附近。"', trigger: { kind: 'risk', riskId: 'parents_offer' }, requires: ['renting'], allowCustom: true,
    options: [
      { id: 'accept_buy', label: '接受，买房', hint: '拿到约¥10万–40万，买在爸妈家附近：单程通勤多20分钟；钱还不够就先存着', riskLevel: 'high',
        effects: [
          { kind: 'cash', amount: n(200000, 100000, 400000), category: 'other_income' },
          { kind: 'buyHome', noMoveOnFail: true, onSuccess: [{ kind: 'commute', deltaMinutesOneWay: n(20) }, { kind: 'tag', tag: 'bought_home' }] },
          { kind: 'emotionItem', tag: 'family_proximity', name: '欠父母人情', score: n(-1), residual: 0.6 },
        ] },
      { id: 'accept_save', label: '接受，先存着观望', hint: '钱先存着不急着买；但逢年过节难免被催买房，人情负担有点重', riskLevel: 'mid',
        effects: [{ kind: 'cash', amount: n(200000, 100000, 400000), category: 'other_income' },
          { kind: 'emotionItem', tag: 'family_proximity', name: '欠父母人情', score: n(-1), residual: 0.6 }] },
      { id: 'decline', label: '婉拒', hint: '自己的事自己扛，心里轻松', riskLevel: 'low', effects: [{ kind: 'moodShock', value: 1 }] },
    ],
    auto: { cautious: [{ pick: 'accept_save' }], balanced: [{ pick: 'accept_save' }], bold: [{ pick: 'decline' }] },
  },
  H9R: {
    id: 'H9R', pack: 'housing', title: '租满一年了', icon: 'calendar', priority: 7,
    story: '租约到期，房东问续不续。这一年的房租加起来，你算过吗？', trigger: { kind: 'checkin', month: 12 }, requires: ['renting'], allowCustom: true,
    options: [
      { id: 'stay', label: '续租', hint: '房租按市价调整，一切照旧', riskLevel: 'mid', effects: [] },
      { id: 'cheaper', label: '搬去便宜点的', hint: '房租约省15%，但单程通勤多15分钟，搬家花几千块', riskLevel: 'low',
        effects: [{ kind: 'move', rentFactor: n(0.85, 0.8, 0.9) }, { kind: 'commute', deltaMinutesOneWay: n(15) }, { kind: 'emotionItem', tag: 'comfort_space', name: '房子换小了', score: n(-1), months: 24 }] },
      { id: 'save', label: '开始攒首付', hint: '两年里每月少花¥1000，日子紧一点', riskLevel: 'high',
        effects: [{ kind: 'expense', monthlyDelta: n(-1000), months: 24, category: 'living' }, { kind: 'emotionItem', tag: 'other', name: '紧巴攒首付', score: n(-1), months: 24 }] },
    ],
    auto: { cautious: [{ pick: 'save' }], balanced: [{ pick: 'stay' }], bold: [{ pick: 'stay' }] },
  },
  H9B: {
    id: 'H9B', pack: 'housing', title: '在新家住了一阵', icon: 'house', priority: 7,
    story: '墙上有了第一道划痕，每个月的月供也成了习惯。接下来怎么住？', trigger: { kind: 'checkin', month: 12 }, requires: ['owns_home'], allowCustom: true,
    options: [
      { id: 'stay', label: '就这样过', hint: '什么都不变', riskLevel: 'mid', effects: [] },
      { id: 'room', label: '出租一间房', hint: '两年里每月多一笔房租（约整套房租的30%），但少点隐私', riskLevel: 'low',
        effects: [{ kind: 'rentOutRoom', share: 0.3, months: 24 }, { kind: 'emotionItem', tag: 'comfort_space', name: '合租缺隐私', score: n(-1), months: 24 }] },
      { id: 'improve', label: '再好好布置一下', hint: '花¥3万添置家具家电，住得更舒服', riskLevel: 'high',
        effects: [{ kind: 'cash', amount: n(-30000), category: 'renovation' }, { kind: 'emotionItem', tag: 'comfort_space', name: '温馨小家', score: n(2), months: 24 }] },
    ],
    auto: {
      cautious: [{ when: { runwayLt: 6 }, pick: 'room' }, { pick: 'stay' }],
      balanced: [{ pick: 'stay' }],
      bold: [{ when: { runwayGte: 6 }, pick: 'improve' }, { pick: 'stay' }],
    },
  },
};

// ---------- Risks (manual 7.2 E06–E11 plus small events) ----------

export function housingRisks(): Risk[] {
  const keep = new Set(['layoff', 'health', 'family_need', 'minor_illness']);
  const base = jobRisks(['other'], false, 0).filter((r) => keep.has(r.id)).map((r) => (r.id === 'layoff' ? { ...r, keyMomentIfMortgaged: 'H5' } : r));
  const housing: Risk[] = [
    { id: 'market_shock', catalogId: 'market_shock', name: '房价大跌', probPerYear: n(0.08), cooldownMonths: 6,
      effects: [{ kind: 'marketShock', pct: n(-0.08) }], severity: {}, card: { title: '房价大跌', kind: 'risk' },
      baseRate: assumption('约 8%，每次跌 8%（估算）') },
    { id: 'landlord_sells', catalogId: 'landlord_sells', name: '房东卖房', probPerYear: n(0.08), requiresHousing: 'rent', cooldownMonths: 12,
      effects: [{ kind: 'hours', timeKind: 'other', deltaPerWeek: n(10), months: 1 }, { kind: 'moodShock', value: -2 }], keyMoment: 'H2', major: true,
      severity: { lossCash: 8000 }, card: { title: '房东要卖房', kind: 'risk' }, baseRate: assumption('约 8%（估算）') },
    { id: 'major_repair', catalogId: 'major_repair', name: '大修', probPerYear: n(0.1), requiresHousing: 'own', fromMonth: 12, amount: n(20000, 5000, 50000),
      effects: [{ kind: 'cash', eventFactor: -1, category: 'housing_costs' }, { kind: 'moodShock', value: -1 }], severity: { lossCash: 25000 },
      card: { title: '水管爆了要大修', kind: 'risk' }, baseRate: assumption('约 10%（估算）') },
    { id: 'appliance', catalogId: 'appliance', name: '家电坏了', probPerYear: n(0.15), requiresHousing: 'own', amount: n(4000, 2000, 8000),
      effects: [{ kind: 'cash', eventFactor: -1, category: 'housing_costs' }], severity: { lossCash: 4500 },
      card: { title: '热水器罢工了', kind: 'risk' }, baseRate: assumption('约 15%（估算）') },
    { id: 'noise', catalogId: 'noise', name: '邻居装修', probPerYear: n(0.1), durationMonths: 2,
      effects: [{ kind: 'moodShock', value: -1 }], severity: {}, card: { title: '楼上在装修', kind: 'neutral' }, baseRate: assumption('约 10%（估算）') },
    { id: 'parents_offer', catalogId: 'parents_offer', name: '父母出钱', probPerYear: n(0.06), requiresHousing: 'rent', maxOccurrences: 1,
      effects: [], keyMoment: 'H8', severity: {}, card: { title: '爸妈要出钱', kind: 'boost' }, baseRate: assumption('约 6%（估算）') },
  ];
  return [...base, ...housing];
}

// ---------- Scenario builder ----------

export interface HousingScenarioInput {
  id: string;
  title: string;
  sentence: string;
  city: string; // a HOUSING_CITIES name
  savings: HousingSavingsBand | 'skip';
  price?: Num; // stated by the player; else the typical flat
  couple: boolean; // two earners paying together
  style: Style;
  session: Session;
  masterSeed: number;
  startCalendarMonth: number;
  now: string;
  names?: [string, string];
}

const tt = (value: number, min?: number, max?: number, note?: string): Num => ({ value, min, max, source: 'typical_table', note });
const fromRow = (r: Ranged, factor = 1): Num => tt(Math.round(r.value * factor), Math.round(r.min * factor), Math.round(r.max * factor), `${r.status}: ${r.note}`);
/** Rates and fractions: same as fromRow but without rounding to whole yuan. */
const fromRate = (r: Ranged): Num => tt(r.value, r.min, r.max, `${r.status}: ${r.note}`);
const p = (k: keyof typeof HOUSING_DEFAULTS) => HOUSING_DEFAULTS[k].value;

/** Typical price of a ~89㎡ flat in the city, rounded to ¥10k. */
export function typicalPrice(city: string): number {
  const c = HOUSING_CITY_BY_NAME[city] ?? HOUSING_CITY_BY_NAME[HOUSING_CITY_FOR_TIER[2]];
  return Math.round((c.pricePerSqm * TYPICAL_AREA_SQM) / 10000) * 10000;
}

/** Monthly take-home of one typical earner (derived with the payroll helpers, yearly average IIT). */
export function typicalTakeHome(gross: number, specialDeduction: number): number {
  const d = payrollDeductions(gross, SI_DEFAULT, SI_DEFAULT.housingFund);
  const taxable = Math.max(0, gross - d.si - d.hfEmployee - 5000 - specialDeduction);
  return gross - d.si - d.hfEmployee - cumulativeTax(taxable * 12) / 12;
}

/** Last month t (1-based) in which a purchase still gets the 2026 interest subsidy. */
export function subsidyLastT(createdAt: string, startCalendarMonth: number): number {
  const [y, m] = FIRST_HOME_SUBSIDY.lastPurchase.split('-').map(Number);
  const start = new Date(createdAt).getFullYear() * 12 + startCalendarMonth - 1;
  return y * 12 + m - 1 - start + 1;
}

export function housingConfig(city: string, price: Num, mode: 'rent' | 'own', lastSubsidyT = 0): HousingConfig {
  const c = HOUSING_CITY_BY_NAME[city] ?? HOUSING_CITY_BY_NAME[HOUSING_CITY_FOR_TIER[2]];
  const area = Math.max(30, Math.round(price.value / c.pricePerSqm));
  return {
    mode, price, areaSqm: area,
    appreciation: fromRate(HOME_APPRECIATION),
    marketRent: tt(Math.round(c.rentPerSqm * area / 100) * 100, undefined, undefined, `${area}㎡ × ¥${c.rentPerSqm}/㎡; ${c.note}`),
    rentGrowth: fromRate(RENT_GROWTH),
    downPaymentPct: { value: p('downPaymentPct'), source: 'template', note: HOUSING_DEFAULTS.downPaymentPct.note },
    providentMax: tt(c.providentMax, undefined, undefined, `${c.name}家庭公积金贷款上限（参考）`), providentRate: p('providentRate'), lpr5y: p('lpr5y'), commercialSpreadBp: p('commercialSpreadBp'),
    lprSteps: LPR_STEPS, lprBounds: LPR_BOUNDS, termMonths: p('termMonths'), method: 'equal_payment',
    deedTaxPct: area > 140 ? 0.015 : p('deedTaxPct'), buyAgentPct: p('buyAgentPct'), sellingCostPct: p('sellingCostPct'),
    renovation: fromRow(RENOVATION[c.tier]), movingCost: fromRow(MOVING_COST), moveInMonths: MOVE_IN_MONTHS,
    propertyFeePerSqm: tt(c.tier === 1 ? PROPERTY_FEE_T1 : p('propertyFeePerSqm'), undefined, undefined, HOUSING_DEFAULTS.propertyFeePerSqm.note), maintenancePctPerYear: p('maintenancePctPerYear'),
    rentDeductionMonthly: RENT_DEDUCTION[c.tier as Tier],
    subsidy: lastSubsidyT > 0 ? { pp: FIRST_HOME_SUBSIDY.pp, months: FIRST_HOME_SUBSIDY.months, maxLoan: FIRST_HOME_SUBSIDY.maxLoan,
      maxPrice: FIRST_HOME_SUBSIDY.maxPrice, maxAreaSqm: FIRST_HOME_SUBSIDY.maxAreaSqm, lastPurchaseT: lastSubsidyT } : undefined,
  };
}

export function buildHousingScenario(inp: HousingScenarioInput): Scenario {
  const c = HOUSING_CITY_BY_NAME[inp.city] ?? HOUSING_CITY_BY_NAME[HOUSING_CITY_FOR_TIER[2]];
  const tier = c.tier as Tier;
  const age = '30-34' as const;
  const salary = typicalSalary(tier, age);
  const d = TRAIT_DEFAULTS.other;
  const price: Num = inp.price ?? tt(typicalPrice(c.name), undefined, undefined, `${c.status}: ${TYPICAL_AREA_SQM}㎡ × ¥${c.pricePerSqm.toLocaleString()}/㎡`);
  const savings: Num = inp.savings === 'skip'
    ? fromRow(SAVINGS_BY_AGE[age], inp.couple ? 2 : 1)
    : { ...HOUSING_SAVINGS_BANDS[inp.savings], source: 'user', note: `你选的：${HOUSING_SAVINGS_BANDS[inp.savings].label}` };
  const commute = fromRow(COMMUTE_MIN[tier]);
  const partner = Math.round(typicalTakeHome(salary.value, 0));
  const names = inp.names ?? ['继续租', '买房'];
  const worlds: World[] = (['rent', 'own'] as const).map((mode, i) => ({
    id: i === 0 ? 'a' : 'b',
    name: names[i],
    color: i === 0 ? 'a' : 'b',
    traits: ['other', mode === 'own' ? 'buyer' : 'renter'],
    employment: {
      grossMonthly: fromRow(salary),
      monthsPerYear: tt(d.mpy[1], d.mpy[0], d.mpy[2], d.note),
      bonusMonth: 2,
      raisePctPerYear: tt(d.raise[1], d.raise[0], d.raise[2], d.note),
      raiseMonth: 4,
      workHoursPerWeek: tt(d.hours[1], d.hours[0], d.hours[2], d.note),
      commuteMinutesOneWay: commute,
      workDaysPerWeek: 5,
      commuteCostMonthly: tt(Math.round(commute.value * 12)),
      tenureMonths: 36,
      probationMonths: 0,
      siRates: SI_DEFAULT,
      employerHousingFundRate: SI_DEFAULT.housingFund,
      specialDeductionsMonthly: mode === 'own' ? 1000 : RENT_DEDUCTION[tier],
      bonusTaxMode: 'separate',
    },
    incomes: inp.couple
      ? [{ id: 'partner', name: '另一半的收入', amount: { value: partner, min: Math.round(partner * 0.75), max: Math.round(partner * 1.4), source: 'derived',
          note: '按同城常见月薪扣完五险一金和个税推算（暂未算另一半失业的情况）' },
          frequency: 'monthly', start: 1, growthPctPerYear: tt(0.02, 0, 0.05), category: 'other_income' }]
      : [],
    expenses: [
      { id: 'living', name: '生活费', amount: fromRow(LIVING[tier], inp.couple ? 1.7 : 1),
        frequency: 'monthly', start: 1, growthPctPerYear: tt(0.01), category: 'living', discretionary: true },
    ],
    timeItems: [],
    emotions: [],
    risks: housingRisks(),
    keyMoments: ['H9R', 'H9B', 'H3', 'H6', 'H1', 'KS2'],
    housing: housingConfig(c.name, price, mode, subsidyLastT(inp.now, inp.startCalendarMonth)),
  }));
  return {
    id: inp.id, schemaVersion: 1, createdAt: inp.now, updatedAt: inp.now,
    title: inp.title, sentence: inp.sentence, pack: 'housing', packVersion: HOUSING_PACK_VERSION,
    locale: 'cn', localeVersion: 'cn-2026.11', currency: 'CNY',
    startCalendarMonth: inp.startCalendarMonth, horizonMonths: HOUSING_HORIZON, masterSeed: inp.masterSeed, runs: 500,
    style: inp.style, session: inp.session,
    profile: { ageBand: age, cityTier: tier, hasPartner: inp.couple },
    baseline: {
      savings, sleepHoursPerWeek: 56, choreHoursPerWeek: 14, moodBaseline: 0,
      cashYield: { value: 0.015, source: 'research_default', note: '活期/稳健理财年化估算' }, debtRate: 0.18,
    },
    weights: { money: 0.25, time: 0.25, risk: 0.25, emotion: 0.25 },
    plannedEvents: [],
    options: worlds,
  };
}

/** Cash needed up front to buy the typical flat (down payment, taxes, fees, renovation, moving). */
export function upfrontNeeded(scn: Scenario): number {
  const h = scn.options.find((w) => w.housing?.mode === 'own')?.housing;
  if (!h) return 0;
  return h.price.value * (h.downPaymentPct.value + h.deedTaxPct + h.buyAgentPct) + h.renovation.value + h.movingCost.value;
}
