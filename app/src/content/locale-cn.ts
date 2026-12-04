// CN locale parameters and the typical-values table (manual 6.15, 6.15.1).
// Pure data (JSON-serialisable) so it can move to an editable data file later (manual 16.3).
// Sources and reasoning: research_notes/typical_values_cn.md ("Proposed default table").
// Status: 'cited' = from a named primary source; 'to_verify' = secondary mention;
// 'assumption' = our modelling default or an extrapolation (the note says which).
import type { LocaleParams } from '../engine/types.ts';

export const LOCALE_CN: LocaleParams = {
  version: 'cn-2026.11',
  basicDeductionMonthly: 5000,
  weeksPerMonth: 4.33,
  freeTimeStressThreshold: 20,
  shockHalfLife: 2,
  housingFundYield: 0.015,
  unemployedEmotion: { score: -3, residual: 1, halfLifeMonths: 1 },
  defaultSearchHours: 15,
  pauseCap: { quick: 3, normal: 6 },
  pauseSpacing: 4,
};

export type Status = 'cited' | 'to_verify' | 'assumption';
export type Tier = 1 | 2 | 3 | 4; // 1 = T1 北上广深, 2 = new tier 1, 3 = tier 2, 4 = tier 3 and below
export interface Ranged { value: number; min: number; max: number; status: Status; note: string }
const AS_OF = '2026-11';
export const TYPICAL_AS_OF = AS_OF;

// ---------- A. Salary (gross monthly, excl. year-end bonus), tier × age band ----------
const SALARY_NOTE = 'Extrapolated: 26–29 anchor per tier from NBS 2025 city means and 智联 offer medians; age multipliers are assumptions; P25/P75 = P50 × 0.75 / × 1.46 (智联 38-city spread).';
const SAL: Record<Tier, number[]> = {
  // 18–21, 22–25, 26–29, 30–34, 35–39, 40–45
  1: [5200, 7600, 9500, 10900, 11400, 10900],
  2: [4300, 6200, 7800, 9000, 9400, 9000],
  3: [3500, 5000, 6300, 7200, 7600, 7200],
  4: [2600, 3800, 4800, 5500, 5800, 5500],
};
const AGE_INDEX: Record<string, number> = { '18-21': 0, '22-25': 1, '26-29': 2, '30-34': 3, '35-39': 4, '40-45': 5 };
export function typicalSalary(tier: Tier, ageBand: string): Ranged {
  const v = SAL[tier][AGE_INDEX[ageBand]];
  return { value: v, min: Math.round(v * 0.75), max: Math.round(v * 1.46), status: 'assumption', note: SALARY_NOTE };
}

// ---------- B. Industry traits ----------
export interface TraitDefaults {
  salaryFactor: number;
  mpy: [number, number, number]; // min, default, max months of pay per year
  raise: [number, number, number]; // triangular(min, mode, max)
  hours: [number, number, number]; // min, default, max h/week
  layoff: [number, number, number]; // min, default, max probability per year
  probationMonths: number;
  status: Status;
  note: string;
}
export const TRAIT_DEFAULTS: Record<string, TraitDefaults> = {
  other: { salaryFactor: 1.0, mpy: [12, 13, 14], raise: [0, 0.02, 0.06], hours: [44, 48, 55], layoff: [0.02, 0.05, 0.08], probationMonths: 3,
    status: 'assumption', note: 'Hours NBS 48.3 h/week (cited); raise from 51job 2025 + NBS private wage growth; layoff an assumption.' },
  big_company: { salaryFactor: 1.4, mpy: [13, 15, 18], raise: [0, 0.04, 0.10], hours: [48, 55, 66], layoff: [0.04, 0.08, 0.15], probationMonths: 6,
    status: 'assumption', note: 'Multiplier from NBS IT vs all private pay (discounted); months, hours and layoff are assumptions.' },
  state_job: { salaryFactor: 0.9, mpy: [13, 13, 14], raise: [0.01, 0.03, 0.05], hours: [40, 42, 48], layoff: [0.005, 0.01, 0.02], probationMonths: 6,
    status: 'assumption', note: 'Raise from NBS non-private wage growth; hours and layoff are assumptions.' },
  startup: { salaryFactor: 1.1, mpy: [12, 12, 13], raise: [0, 0.03, 0.12], hours: [45, 52, 66], layoff: [0.06, 0.12, 0.25], probationMonths: 3,
    status: 'assumption', note: 'All assumptions; layoff includes the company failing.' },
};

// ---------- C. City tier: rent, living, commute ----------
export const RENT_ONE_BEDROOM: Record<Tier, Ranged> = {
  1: { value: 4200, min: 2800, max: 7000, status: 'assumption', note: 'Extrapolated from Oct 2026 ㎡ rents × 40 ㎡ × 1.2 small-unit premium.' },
  2: { value: 1800, min: 1100, max: 3000, status: 'assumption', note: 'Extrapolated from Oct 2026 ㎡ rents.' },
  3: { value: 1100, min: 700, max: 1700, status: 'assumption', note: 'Extrapolated from Oct 2026 ㎡ rents.' },
  4: { value: 800, min: 500, max: 1200, status: 'assumption', note: 'Extrapolated from Oct 2026 ㎡ rents.' },
};
export const RENT_SHARED_ROOM: Record<Tier, Ranged> = {
  1: { value: 2000, min: 1400, max: 3200, status: 'assumption', note: '≈0.45–0.5 × one-bedroom (自如 Shanghai ratio).' },
  2: { value: 900, min: 600, max: 1500, status: 'assumption', note: '≈0.5 × one-bedroom.' },
  3: { value: 600, min: 400, max: 900, status: 'assumption', note: '≈0.5 × one-bedroom.' },
  4: { value: 450, min: 300, max: 700, status: 'assumption', note: '≈0.5 × one-bedroom.' },
};
/** The player's own rent when they didn't state one (assumption, 2026-11-20): with a partner, half a one-bedroom;
 *  single and up to 29, a room in a shared flat (合租); single from 30, a one-bedroom. A one-bedroom alone costs
 *  about as much as a typical under-30 take-home in a tier-1 city, so most young renters there share. */
export function typicalRent(tier: Tier, ageBand: string, hasPartner = false): Ranged {
  const r1 = RENT_ONE_BEDROOM[tier];
  if (hasPartner) {
    return { value: Math.round(r1.value / 2), min: Math.round(r1.min / 2), max: Math.round(r1.max / 2), status: 'assumption', note: `With a partner: half a one-bedroom. ${r1.note}` };
  }
  const young = ageBand === '18-21' || ageBand === '22-25' || ageBand === '26-29';
  const r = young ? RENT_SHARED_ROOM[tier] : r1;
  return { ...r, status: 'assumption', note: `${young ? 'Single, ≤29: shared room (合租).' : 'Single, ≥30: one-bedroom.'} ${r.note}` };
}
export const LIVING: Record<Tier, Ranged> = {
  1: { value: 3500, min: 2500, max: 5500, status: 'assumption', note: 'NBS 2025 urban non-housing spending 2,315/month (cited) × 1.3 working-adult uplift.' },
  2: { value: 2800, min: 2000, max: 4500, status: 'assumption', note: 'NBS 2025 urban non-housing spending (cited) with uplift.' },
  3: { value: 2300, min: 1600, max: 3500, status: 'assumption', note: '≈ NBS national urban non-housing spending.' },
  4: { value: 1800, min: 1200, max: 2800, status: 'assumption', note: 'Between urban non-housing and rural total spending.' },
};
export const COMMUTE_MIN: Record<Tier, Ranged> = {
  1: { value: 42, min: 25, max: 75, status: 'to_verify', note: '2024 commute report: Beijing 47, Shenzhen 33 min one way.' },
  2: { value: 36, min: 20, max: 60, status: 'to_verify', note: '特大城市 36 min (2022); Hangzhou 35.' },
  3: { value: 30, min: 15, max: 50, status: 'assumption', note: 'Extrapolated; not covered by the report.' },
  4: { value: 22, min: 10, max: 40, status: 'assumption', note: 'Extrapolated; not covered by the report.' },
};

// ---------- D. Savings ----------
/** Savings tap-question bands → value with range (the band is the player's own answer). */
export const SAVINGS_BANDS = {
  lt50k: { label: '5万以内', value: 25000, min: 2000, max: 50000 },
  '50to200k': { label: '5–20万', value: 110000, min: 50000, max: 200000 },
  '200to500k': { label: '20–50万', value: 320000, min: 200000, max: 500000 },
  gt500k: { label: '50万以上', value: 700000, min: 500000, max: 1200000 },
} as const;
export type SavingsBand = keyof typeof SAVINGS_BANDS;
/** Used only when the player skips the savings question. */
export const SAVINGS_BY_AGE: Record<string, Ranged> = {
  '18-21': { value: 5000, min: 0, max: 20000, status: 'assumption', note: 'Assumption from the urban saving rate; no age survey found.' },
  '22-25': { value: 30000, min: 10000, max: 80000, status: 'assumption', note: 'Assumption.' },
  '26-29': { value: 80000, min: 30000, max: 180000, status: 'assumption', note: 'Assumption.' },
  '30-34': { value: 150000, min: 50000, max: 350000, status: 'assumption', note: 'Assumption.' },
  '35-39': { value: 200000, min: 70000, max: 450000, status: 'assumption', note: 'Assumption.' },
  '40-45': { value: 250000, min: 80000, max: 550000, status: 'assumption', note: 'Assumption.' },
};

/** Standard employee rates: pension 8% and housing-fund 5% floor cited; others to verify per city. */
export const SI_DEFAULT = { pension: 0.08, medical: 0.02, unemployment: 0.005, housingFund: 0.07 };
/** 2026 contribution base cap / floor where found (CNY/month). */
export const CONTRIBUTION_BASE: Record<string, { floor: number; cap: number; status: Status }> = {
  北京: { floor: 7270, cap: 36348, status: 'cited' },
  上海: { floor: 7546, cap: 37731, status: 'cited' },
  成都: { floor: 4699, cap: 23493, status: 'cited' },
  深圳: { floor: 4775, cap: 27549, status: 'to_verify' },
};

// ---------- E. Study pack (Pack 2: 考研 / 考公 / 直接工作), manual 7.5 ----------
// Sources and reasoning: research_notes/typical_values_cn.md §11. Exam probabilities are per attempt and
// are assumptions informed by national registration / admission counts (to verify); they are shown on cards.

/** Bachelor's starting pay (gross monthly) by city tier: 麦可思 class of 2025, actual mean 6 months after graduation. */
export const FRESH_GRAD_PAY: Record<Tier, Ranged> = {
  1: { value: 8050, min: 6000, max: 11300, status: 'cited', note: '麦可思 2026 report, class of 2025, tier-1 cities 8,051 (mean); range ×0.75–×1.4 is an assumption.' },
  2: { value: 6620, min: 5000, max: 9300, status: 'cited', note: '麦可思 class of 2025, new tier-1 cities 6,622 (mean); range is an assumption.' },
  3: { value: 5940, min: 4500, max: 8300, status: 'assumption', note: 'Derived from 麦可思 national 6,435 minus the tier-1 / new tier-1 shares; range is an assumption.' },
  4: { value: 4800, min: 3600, max: 6700, status: 'assumption', note: 'Extrapolated below the derived tier-2/3 figure.' },
};
/** Master's starting pay relative to bachelor's (same city). */
export const MASTER_PREMIUM: Ranged = { value: 1.25, min: 1.1, max: 1.45, status: 'assumption', note: 'Assumption; press summaries of graduate reports suggest roughly +20–35% (to verify).' };
/** New civil servant gross monthly pay (incl. allowances), by city tier. */
export const CIVIL_PAY: Record<Tier, Ranged> = {
  1: { value: 9000, min: 7500, max: 11000, status: 'assumption', note: 'Assumption from press anecdotes on 公务员 starting pay; no national table found.' },
  2: { value: 6500, min: 5500, max: 8000, status: 'assumption', note: 'Assumption.' },
  3: { value: 5500, min: 4500, max: 6800, status: 'assumption', note: 'Assumption.' },
  4: { value: 4500, min: 3600, max: 5500, status: 'assumption', note: 'Assumption.' },
};
/** Contract (编外 / 事业单位 temporary) posts: pay as a share of the civil-service table. */
export const CONTRACT_PAY_FACTOR: Ranged = { value: 0.8, min: 0.7, max: 0.9, status: 'assumption', note: 'Manual 7.5 S2 default; no source.' };

/** Pass probability per attempt for each stage. */
export const EXAM_PASS = {
  postgradWritten: { value: 0.35, min: 0.2, max: 0.5, status: 'assumption', note: '初试过线 for a prepared candidate. National admissions are roughly a quarter to a third of registrations (to verify).' },
  postgradInterview: { value: 0.8, min: 0.65, max: 0.9, status: 'assumption', note: '复试 pass for those invited; 差额 复试 ratio about 120% (to verify).' },
  civilWritten: { value: 0.12, min: 0.05, max: 0.25, status: 'assumption', note: '进面 per yearly cycle (国考 + 省考 together) for a prepared candidate; per-post ratios are often far higher (to verify).' },
  civilInterview: { value: 0.35, min: 0.25, max: 0.5, status: 'assumption', note: '面试 ratio usually 1:3 → about one in three (to verify).' },
} satisfies Record<string, Ranged>;

/** Grad-school money (CNY) and length. */
export const GRAD_SCHOOL = {
  tuitionPerYear: { value: 12000, min: 8000, max: 25000, status: 'assumption', note: '学硕 ≈8,000/yr; 专硕 often 10,000–30,000/yr (to verify); value is a blend.' },
  stipendMonthly: { value: 600, min: 500, max: 1000, status: 'to_verify', note: '研究生国家助学金 硕士 6,000/yr (=500/month, policy to verify) plus small school top-ups.' },
  months: { value: 33, min: 21, max: 33, status: 'to_verify', note: 'September to June: 学硕 3 years; many 专硕 2–3 years. Default 3 years.' },
} satisfies Record<string, Ranged>;
/** Exam prep courses and books (one-off per attempt). */
export const PREP_COST = {
  postgrad: { value: 6000, min: 2000, max: 15000, status: 'assumption', note: '考研辅导班 + books; assumption.' },
  civil: { value: 8000, min: 3000, max: 20000, status: 'assumption', note: '公考培训班 + books; assumption.' },
} satisfies Record<string, Ranged>;
/** Student living costs excluding rent (on campus), CNY/month. */
export const STUDENT_LIVING: Record<Tier, Ranged> = {
  1: { value: 2000, min: 1400, max: 3000, status: 'assumption', note: 'Assumption (canteen, phone, transport, small spending).' },
  2: { value: 1700, min: 1200, max: 2500, status: 'assumption', note: 'Assumption.' },
  3: { value: 1500, min: 1000, max: 2200, status: 'assumption', note: 'Assumption.' },
  4: { value: 1300, min: 900, max: 1900, status: 'assumption', note: 'Assumption.' },
};
/** Family-support tap answer → monthly allowance while studying or preparing (the band is the player's answer; the amounts are assumptions). */
export const FAMILY_SUPPORT = {
  none: { label: '靠自己', factor: 0 },
  some: { label: '帮补一点', factor: 0.8 },
  yes: { label: '家里能支持', factor: 1.4 },
} as const; // allowance = factor × student living costs for the city tier (assumption)
export type FamilySupport = keyof typeof FAMILY_SUPPORT;

// ---------- F. Housing (Pack 3, manual 6.15, 7.6) ----------
// Sources: research_notes/typical_values_cn.md §12 and china_market.md §5 ([R-cn]).

export interface HousingCity {
  name: string;
  tier: Tier;
  pricePerSqm: number; // second-hand listing price, CNY/㎡
  rentPerSqm: number; // residential listing rent, CNY/㎡/month (creprice Oct 2026, cited)
  providentMax: number; // household 公积金 loan cap used by default (CNY)
  status: Status; // of the price
  note: string;
}

const RENT_NOTE = 'rent: creprice.cn Oct 2026 city ranking (cited)';
const PRICE_CITED = 'price: creprice.cn residential sale price, Oct 2026 (cited); ' + RENT_NOTE;
const PRICE_GUESS = 'price: our estimate, not in the creprice top-10 page; 百城 average Oct 2026 ¥12,376/㎡ (中指, to verify) as anchor; ' + RENT_NOTE;
/** Cities offered in the setup chips; the last two rows are tier fallbacks. */
export const HOUSING_CITIES: HousingCity[] = [
  { name: '北京', tier: 1, pricePerSqm: 53849, rentPerSqm: 92.21, providentMax: 1200000, status: 'cited', note: PRICE_CITED },
  { name: '上海', tier: 1, pricePerSqm: 60392, rentPerSqm: 93.13, providentMax: 1600000, status: 'cited', note: PRICE_CITED },
  { name: '深圳', tier: 1, pricePerSqm: 67326, rentPerSqm: 77.15, providentMax: 1300000, status: 'cited', note: PRICE_CITED },
  { name: '广州', tier: 1, pricePerSqm: 38171, rentPerSqm: 50.01, providentMax: 1200000, status: 'cited', note: PRICE_CITED },
  { name: '杭州', tier: 2, pricePerSqm: 34229, rentPerSqm: 54.34, providentMax: 1000000, status: 'cited', note: PRICE_CITED },
  { name: '成都', tier: 2, pricePerSqm: 14500, rentPerSqm: 33.92, providentMax: 800000, status: 'assumption', note: PRICE_GUESS },
  { name: '南京', tier: 2, pricePerSqm: 22055, rentPerSqm: 41.74, providentMax: 800000, status: 'cited', note: PRICE_CITED },
  { name: '武汉', tier: 2, pricePerSqm: 13500, rentPerSqm: 37.5, providentMax: 800000, status: 'assumption', note: PRICE_GUESS },
  { name: '西安', tier: 2, pricePerSqm: 14000, rentPerSqm: 26.15, providentMax: 750000, status: 'assumption', note: PRICE_GUESS },
  { name: '重庆', tier: 2, pricePerSqm: 11000, rentPerSqm: 24.32, providentMax: 800000, status: 'assumption', note: PRICE_GUESS },
  { name: '长沙', tier: 2, pricePerSqm: 10000, rentPerSqm: 26.78, providentMax: 700000, status: 'assumption', note: PRICE_GUESS },
  { name: '郑州', tier: 2, pricePerSqm: 10500, rentPerSqm: 21.57, providentMax: 700000, status: 'assumption', note: PRICE_GUESS },
  { name: '其他二线', tier: 3, pricePerSqm: 11000, rentPerSqm: 23.1, providentMax: 600000, status: 'assumption', note: 'rent: tier-2 group mean derived from creprice (extrapolated)' },
  { name: '三四线', tier: 4, pricePerSqm: 6500, rentPerSqm: 15.3, providentMax: 500000, status: 'assumption', note: 'rent: median of the other 270 cities, derived from creprice (extrapolated)' },
];
export const HOUSING_CITY_BY_NAME: Record<string, HousingCity> = Object.fromEntries(HOUSING_CITIES.map((c) => [c.name, c]));
/** Default city per tier when the player names none (or a city not in the list). */
export const HOUSING_CITY_FOR_TIER: Record<Tier, string> = { 1: '广州', 2: '成都', 3: '其他二线', 4: '三四线' };

/** Typical flat size for the price question (assumption: the common 两居/小三居 size). */
export const TYPICAL_AREA_SQM = 89;

/** Household savings bands for the housing pack (the band is the player's own answer). */
export const HOUSING_SAVINGS_BANDS = {
  lt300k: { label: '30万以内', value: 200000, min: 80000, max: 300000 },
  '300to600k': { label: '30–60万', value: 450000, min: 300000, max: 600000 },
  '600kto1m': { label: '60–100万', value: 800000, min: 600000, max: 1000000 },
  '1to2m': { label: '100–200万', value: 1400000, min: 1000000, max: 2000000 },
  gt2m: { label: '200万以上', value: 2600000, min: 2000000, max: 3500000 },
} as const;
export type HousingSavingsBand = keyof typeof HOUSING_SAVINGS_BANDS;

export interface HousingParam { value: number; status: Status; note: string }
/** Market and loan defaults. Rates as of the 2026-10-20 LPR print [R-cn §5]. */
export const HOUSING_DEFAULTS: Record<string, HousingParam> = {
  lpr5y: { value: 0.035, status: 'cited', note: 'LPR 5y+ 3.5%, 2026-10-20 print [R-cn §5]' },
  commercialSpreadBp: { value: 0, status: 'assumption', note: 'LPR + 0 bp; actual new loans may price below LPR (to verify)' },
  providentRate: { value: 0.026, status: 'cited', note: '公积金 first home >5y 2.6% since May 2025 [R-cn §5]' },
  downPaymentPct: { value: 0.2, status: 'assumption', note: 'National floor 15% (cited, 2024-09-29 notice); 20% is our template default' },
  termMonths: { value: 360, status: 'assumption', note: '30 years, the common maximum' },
  deedTaxPct: { value: 0.01, status: 'cited', note: '财政部 税务总局 住建部 2024年第16号公告: ≤140㎡ 1%; >140㎡ 1.5% (only home) / 2% (second home)' },
  buyAgentPct: { value: 0.02, status: 'assumption', note: 'Second-hand agent fee ≈2% total; 北京链家 2% split 1%/1% since 2023 (to verify); buyer share assumed 2% to stay conservative' },
  sellingCostPct: { value: 0.03, status: 'assumption', note: 'Agent fee + taxes when selling (manual 6.4.4)' },
  propertyFeePerSqm: { value: 2.7, status: 'to_verify', note: '中指 20-city average ¥2.72/㎡/month, Dec 2025 (to verify); tier 1 uses PROPERTY_FEE_T1' },
  maintenancePctPerYear: { value: 0.003, status: 'assumption', note: '0.3% of home value per year (manual 6.15)' },
};
/** Annual home appreciation, triangular(min, mode, max), drawn once per run. */
export const HOME_APPRECIATION: Ranged = { value: -0.01, min: -0.06, max: 0.03, status: 'assumption',
  note: 'Informed by NBS July 2026 second-hand YoY: tier-1 −3.7%, tier-2 −5.1%, tier-3 −5.8%, declines narrowing [R-cn §4]' };
/** Rent change at each yearly renewal, triangular(min, mode, max). */
export const RENT_GROWTH: Ranged = { value: 0, min: -0.03, max: 0.03, status: 'assumption', note: '中指 50-city rent −2.02% YoY, Oct 2026 (to verify); manual 6.15 default' };
/** LPR January change table (manual 6.4.4), bounded to [2.5%, 5.0%]. Assumption informed by a 10–20 bp cut expectation for 2027. */
export const LPR_STEPS = [
  { delta: -0.002, prob: 0.15 }, { delta: -0.001, prob: 0.3 }, { delta: 0, prob: 0.4 }, { delta: 0.001, prob: 0.1 }, { delta: 0.0025, prob: 0.05 },
];
export const LPR_BOUNDS: [number, number] = [0.025, 0.05];
/** Renovation when buying a second-hand ~89㎡ flat, by tier (CNY): assumption. */
export const RENOVATION: Record<Tier, Ranged> = {
  1: { value: 120000, min: 50000, max: 250000, status: 'assumption', note: 'Light refurbishment, assumption' },
  2: { value: 90000, min: 40000, max: 180000, status: 'assumption', note: 'Light refurbishment, assumption' },
  3: { value: 70000, min: 30000, max: 140000, status: 'assumption', note: 'Light refurbishment, assumption' },
  4: { value: 60000, min: 25000, max: 120000, status: 'assumption', note: 'Light refurbishment, assumption' },
};
export const MOVING_COST: Ranged = { value: 5000, min: 3000, max: 8000, status: 'assumption', note: 'Movers and small items (manual 6.4.4 ¥5,000); the rent while moving in is MOVE_IN_MONTHS' };
/** Months between buying and moving in (过户 and loan about 1–2 months, light renovation 1–3 months): the old rent goes on. Assumption (D51). */
export const MOVE_IN_MONTHS = 3;
/** Tier-1 property fee: 北京 ≈4.02, 深圳 4.00, 上海 3.55, 广州 2.88 (Jun 2026, to verify). */
export const PROPERTY_FEE_T1 = 3.6;
/**
 * First-home mortgage interest subsidy (财金〔2026〕95号, from 2026-10-01, one year; 新华网 2026-09-29, cited):
 * the state pays 1 pp/yr of interest on new commercial first-home loans for up to 5 years,
 * loan ≤ ¥1M, home ≤ 120㎡ and ≤ ¥1.5M. 公积金 loans are excluded.
 */
export const FIRST_HOME_SUBSIDY = { pp: 0.01, months: 60, maxLoan: 1_000_000, maxPrice: 1_500_000, maxAreaSqm: 120, lastPurchase: '2027-09' };
/** Rent special deduction (专项附加扣除) by tier, to verify; owners deduct ¥1,000 mortgage interest instead. */
export const RENT_DEDUCTION: Record<Tier, number> = { 1: 1500, 2: 1500, 3: 1100, 4: 800 };

// ---------- G. Custom pack (自定义决定) and the richer job setup, added 2026-11-19 ----------
// Sources and reasoning: research_notes/typical_values_cn.md §13. Almost all are assumptions.

/** Monthly cost of raising one young child (excl. the parents' time), by city tier. */
export const CHILD_COST: Record<Tier, Ranged> = {
  1: { value: 4500, min: 3000, max: 8000, status: 'assumption', note: '育娲人口《中国生育成本报告》: 北京/上海 0–17 ≈ ¥94万–101万 (to verify) ≈ ¥4,400–4,700/month; early years assumed similar.' },
  2: { value: 3200, min: 2200, max: 5500, status: 'assumption', note: 'Interpolated between tier 1 and the national 0–17 average ≈ ¥54万 (≈ ¥2,500/month, to verify).' },
  3: { value: 2700, min: 1800, max: 4500, status: 'assumption', note: 'Near the national average (to verify).' },
  4: { value: 2200, min: 1400, max: 3500, status: 'assumption', note: 'Below the national average (assumption).' },
};
/** 社保 paid by oneself as 灵活就业 while out of work (pension 20% of the local floor + medical; no 失业金 after quitting).
 * Sources and arithmetic: research_notes/typical_values_cn.md §14 (D51). */
export const FLEX_SI: Record<Tier, Ranged> = {
  1: { value: 1600, min: 1450, max: 2100, status: 'to_verify', note: 'Beijing 2026 floor ¥7,270 × (20% pension + 1% unemployment) ≈ ¥1,530 before medical; Shenzhen pension ¥4,775 × 20% ≈ ¥955 + medical ¥6,727 × 8% ≈ ¥538 ≈ ¥1,490.' },
  2: { value: 1300, min: 1000, max: 1600, status: 'assumption', note: 'Chengdu pension floor ¥4,588 × 20% ≈ ¥920 + medical (rate not found) ≈ ¥300–600.' },
  3: { value: 1100, min: 850, max: 1400, status: 'assumption', note: 'Floor around ¥4,000 × 20% ≈ ¥800 + medical.' },
  4: { value: 950, min: 700, max: 1250, status: 'assumption', note: 'Lower floors; some switch medical to 城乡居民医保 (a few hundred yuan a year).' },
};
/** Weekly care hours per child on top of work (the player's share). A second child adds 60%. */
export const CHILD_CARE_HOURS: Ranged = { value: 15, min: 8, max: 25, status: 'assumption', note: 'Manual Q21 planned-event template: 15 h/week; the second child adds 60% (assumption).' };
/** 专项附加扣除 per child (子女教育 / 3岁以下婴幼儿照护), CNY/month. */
export const CHILD_DEDUCTION = { value: 2000, status: 'to_verify' as Status, note: '国发〔2023〕13号: ¥2,000/month per child (to verify).' };
/** One-off cost around a birth (hospital, supplies, first months), CNY. */
export const BIRTH_COST: Ranged = { value: 20000, min: 8000, max: 50000, status: 'assumption', note: 'Manual Q21 baby template ¥20k; 生育保险 reimbursement not modelled.' };
/** Owned home without a loan: property fee + small repairs for a typical 89㎡ flat, CNY/month. */
export const OWNED_HOME_COST: Record<Tier, Ranged> = {
  1: { value: 600, min: 350, max: 1200, status: 'assumption', note: 'Property fee 3.6 ¥/㎡ × 89㎡ ≈ ¥320 + small repairs (assumption).' },
  2: { value: 450, min: 250, max: 900, status: 'assumption', note: 'Property fee 2.7 ¥/㎡ × 89㎡ ≈ ¥240 + small repairs (assumption).' },
  3: { value: 400, min: 200, max: 800, status: 'assumption', note: 'Property fee 2.7 ¥/㎡ × 89㎡ + small repairs (assumption).' },
  4: { value: 300, min: 150, max: 600, status: 'assumption', note: 'Lower property fee (assumption).' },
};

/** Custom pack: how stable an option's income is → yearly chance of losing it, income swings and the per-run spread. */
export const STABILITY = {
  stable: { label: '稳定', loss: [0.005, 0.01, 0.02], swing: 0, spread: [0.9, 1.1], trait: 'state_job', status: 'assumption' as Status,
    note: 'Like 国企/体制内 (TRAIT_DEFAULTS.state_job: layoff 0.5–2%/yr); no income swings.' },
  normal: { label: '一般', loss: [0.02, 0.05, 0.08], swing: 0, spread: [0.85, 1.15], trait: 'other', status: 'assumption' as Status,
    note: 'Like an ordinary private job (TRAIT_DEFAULTS.other: layoff 2–8%/yr).' },
  unstable: { label: '不稳定', loss: [0.06, 0.12, 0.25], swing: 0.25, spread: [0.3, 2.5], trait: 'startup', status: 'assumption' as Status,
    note: 'Like a startup or own business: 6–25%/yr chance the income stops; 25%/yr chance of a 4-month drop to 40–80%; income drawn from 30%–250% of the stated level in each future.' },
} as const;
export type Stability = keyof typeof STABILITY;

/** Custom pack: how an option feels → a lasting emotion item (fades to residual × score, half-life in months). */
export const FEELING = {
  happy: { label: '开心', score: 2.5, residual: 0.6, halfLifeMonths: 8, note: 'Assumption: a liked option keeps about +1.5 after getting used to it.' },
  neutral: { label: '一般', score: 0, residual: 1, halfLifeMonths: 1, note: 'No extra feeling.' },
  stressed: { label: '压力大', score: -2.5, residual: 0.7, halfLifeMonths: 8, note: 'Assumption: a stressful option keeps about −1.75 (people adapt less to stress).' },
} as const;
export type Feeling = keyof typeof FEELING;
