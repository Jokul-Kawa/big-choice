// Debrief waterfall for the housing pack (manual 5.2 Journey C, 6.14 "Why is World B ahead?").
// Splits the difference in 10-year liquidation net worth between two worlds into additive parts.
// Each part is computed from ledger categories and end balances, so the parts add up exactly to the
// total (checked in engine/__tests__/housing.test.ts); nothing is a plug figure.
import type { LedgerCategory } from '../engine/types.ts';
import type { MonthRecord } from '../engine/sim.ts';

export type DebriefKey = 'rent' | 'interest' | 'appreciation' | 'transaction' | 'owner' | 'yield' | 'other';
export const DEBRIEF_LABEL: Record<DebriefKey, string> = {
  rent: '省下的房租',
  interest: '房贷利息',
  appreciation: '房价涨跌',
  transaction: '交易税费',
  owner: '装修和持有成本',
  yield: '存款利息',
  other: '其他(工资个税、生活、选择和意外)',
};
export const DEBRIEF_ORDER: DebriefKey[] = ['rent', 'interest', 'appreciation', 'transaction', 'owner', 'yield', 'other'];

const GROUP: Partial<Record<LedgerCategory, DebriefKey>> = {
  rent: 'rent',
  mortgage_interest: 'interest',
  home_price: 'appreciation', home_sale: 'appreciation', loan_draw: 'appreciation', mortgage_principal: 'appreciation',
  transaction: 'transaction',
  housing_costs: 'owner', renovation: 'owner',
  cash_yield: 'yield', debt_interest: 'yield',
};

export type DebriefParts = Record<DebriefKey, number>;

/** Parts of one world's change in liquidation net worth from t = 0 to the horizon. */
export function worldParts(months: MonthRecord[], lnw0: number, hf0 = 0): { parts: DebriefParts; total: number } {
  const parts: DebriefParts = { rent: 0, interest: 0, appreciation: 0, transaction: 0, owner: 0, yield: 0, other: 0 };
  if (!months.length) return { parts, total: 0 };
  for (const m of months) for (const l of m.ledger) parts[GROUP[l.cat] ?? 'other'] += l.amount;
  const last = months[months.length - 1];
  const h = last.housing;
  // Equity: price paid, loan drawn, principal repaid and sale proceeds, plus the home and loan still held.
  if (h) parts.appreciation += h.homeValue - h.loanBalance;
  // The liquidation haircut on a home still owned counts as a (future) transaction cost.
  parts.transaction -= last.netWorth - last.liquidationNetWorth;
  parts.other += last.housingFund - hf0;
  return { parts, total: last.liquidationNetWorth - lnw0 };
}

export interface Debrief { parts: DebriefParts; total: number; residual: number }

/** Waterfall of world B minus world A (positive = B ahead). `residual` should be ≈ 0. */
export function debrief(a: { months: MonthRecord[]; lnw0: number }, b: { months: MonthRecord[]; lnw0: number }): Debrief {
  const pa = worldParts(a.months, a.lnw0);
  const pb = worldParts(b.months, b.lnw0);
  const parts = {} as DebriefParts;
  let sum = 0;
  for (const k of DEBRIEF_ORDER) { parts[k] = pb.parts[k] - pa.parts[k]; sum += parts[k]; }
  const total = pb.total - pa.total;
  return { parts, total, residual: total - sum };
}
