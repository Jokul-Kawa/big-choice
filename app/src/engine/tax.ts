// CN payroll helpers (manual 6.4.2–6.4.3). All brackets are "(to verify)" in the locale file.

export interface Bracket { upTo: number; rate: number; quick: number }

/** Annual cumulative-withholding brackets (累计预扣法). */
export const IIT_ANNUAL: Bracket[] = [
  { upTo: 36000, rate: 0.03, quick: 0 },
  { upTo: 144000, rate: 0.10, quick: 2520 },
  { upTo: 300000, rate: 0.20, quick: 16920 },
  { upTo: 420000, rate: 0.25, quick: 31920 },
  { upTo: 660000, rate: 0.30, quick: 52920 },
  { upTo: 960000, rate: 0.35, quick: 85920 },
  { upTo: Infinity, rate: 0.45, quick: 181920 },
];

/** Monthly table used for separately-taxed year-end bonus (bonus / 12). */
export const IIT_MONTHLY: Bracket[] = [
  { upTo: 3000, rate: 0.03, quick: 0 },
  { upTo: 12000, rate: 0.10, quick: 210 },
  { upTo: 25000, rate: 0.20, quick: 1410 },
  { upTo: 35000, rate: 0.25, quick: 2660 },
  { upTo: 55000, rate: 0.30, quick: 4410 },
  { upTo: 80000, rate: 0.35, quick: 7160 },
  { upTo: Infinity, rate: 0.45, quick: 15160 },
];

export function taxByTable(amount: number, table: Bracket[]): number {
  if (amount <= 0) return 0;
  for (const b of table) if (amount <= b.upTo) return Math.max(0, amount * b.rate - b.quick);
  return 0;
}

/** Cumulative tax due for the year so far on cumulative taxable income. */
export const cumulativeTax = (cumTaxable: number): number => taxByTable(cumTaxable, IIT_ANNUAL);

/** 全年一次性奖金单独计税: rate looked up on bonus/12, applied to the whole bonus. */
export function bonusTaxSeparate(bonus: number): number {
  if (bonus <= 0) return 0;
  const monthly = bonus / 12;
  for (const b of IIT_MONTHLY) if (monthly <= b.upTo) return Math.max(0, bonus * b.rate - b.quick);
  return 0;
}

export interface SiRates { pension: number; medical: number; unemployment: number; housingFund: number }

/** Employee social insurance and housing fund for one month. */
export function payrollDeductions(
  gross: number,
  rates: SiRates,
  employerHfRate: number,
  floor = 0,
  cap = Infinity,
): { base: number; si: number; hfEmployee: number; hfEmployer: number } {
  const base = Math.min(Math.max(gross, floor), cap);
  return {
    base,
    si: base * (rates.pension + rates.medical + rates.unemployment),
    hfEmployee: base * rates.housingFund,
    hfEmployer: base * employerHfRate,
  };
}
