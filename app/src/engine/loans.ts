// Mortgage maths (manual 6.4.4). Pure functions plus a small loan runtime used by engine/housing.ts.
import type { RepayMethod } from './types.ts';

/** 等额本息 monthly payment. */
export function equalPayment(principal: number, annualRate: number, months: number): number {
  const r = annualRate / 12;
  if (months <= 0) return 0;
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

/** 等额本金 payment in month k (1-based). */
export function equalPrincipalPayment(principal: number, annualRate: number, months: number, k: number): number {
  if (months <= 0) return 0;
  const r = annualRate / 12;
  const p = principal / months;
  return p + (principal - (k - 1) * p) * r;
}

export const equalPrincipalTotalInterest = (principal: number, annualRate: number, months: number): number =>
  (principal * (annualRate / 12) * (months + 1)) / 2;

export interface AmortRow { k: number; payment: number; interest: number; principal: number; balance: number }

/** Full equal-payment schedule. */
export function equalPaymentSchedule(principal: number, annualRate: number, months: number): AmortRow[] {
  const r = annualRate / 12;
  const m = equalPayment(principal, annualRate, months);
  const rows: AmortRow[] = [];
  let b = principal;
  for (let k = 1; k <= months; k++) {
    const interest = b * r;
    const prin = k === months ? b : m - interest;
    b -= prin;
    rows.push({ k, payment: interest + prin, interest, principal: prin, balance: Math.abs(b) < 1e-6 ? 0 : b });
  }
  return rows;
}

/** Balance after `paid` equal payments. */
export function balanceAfter(principal: number, annualRate: number, months: number, paid: number): number {
  const r = annualRate / 12;
  const m = equalPayment(principal, annualRate, months);
  let b = principal;
  for (let k = 1; k <= paid; k++) b -= m - b * r;
  return b;
}

/** Months needed to repay balance b with payment m at monthly rate r ("shorten term" prepayment). */
export function monthsToRepay(balance: number, annualRate: number, payment: number): number {
  if (balance <= 0) return 0;
  if (payment <= 0) return 1200;
  const r = annualRate / 12;
  if (r === 0) return Math.ceil(balance / payment);
  const ratio = (balance * r) / payment;
  if (ratio >= 1) return 1200; // payment cannot cover interest
  return Math.max(1, Math.ceil(-Math.log(1 - ratio) / Math.log(1 + r)));
}

// ---------- Loan runtime (manual 6.4.4): one record per loan, stepped month by month ----------

export type LoanKind = 'provident' | 'commercial';

export interface LoanState {
  id: string;
  kind: LoanKind;
  method: RepayMethod;
  principal0: number;
  balance: number;
  annualRate: number;
  monthsLeft: number;
  /** Equal payment: the fixed monthly payment. Equal principal: the fixed principal part. */
  level: number;
  /** LPR-linked loans reprice each January: rate = LPR + spread. */
  lprSpread?: number;
  paid: number;
}

export interface LoanMonth { payment: number; interest: number; principal: number }

export function newLoan(id: string, kind: LoanKind, method: RepayMethod, principal: number, annualRate: number, months: number, lprSpread?: number): LoanState {
  const m = Math.max(0, Math.round(months));
  const level = m <= 0 ? 0 : method === 'equal_payment' ? equalPayment(principal, annualRate, m) : principal / m;
  return { id, kind, method, principal0: principal, balance: principal, annualRate, monthsLeft: m, level, lprSpread, paid: 0 };
}

/** One scheduled payment: interest = B·r; the last payment clears the balance exactly. */
export function payMonth(l: LoanState): LoanMonth {
  if (l.balance <= 0 || l.monthsLeft <= 0) return { payment: 0, interest: 0, principal: 0 };
  const interest = l.balance * (l.annualRate / 12);
  let principal = l.method === 'equal_payment' ? l.level - interest : l.level;
  if (l.monthsLeft === 1 || principal >= l.balance) principal = l.balance;
  l.balance -= principal;
  if (l.balance < 1e-6) l.balance = 0;
  l.monthsLeft = l.balance === 0 ? 0 : l.monthsLeft - 1;
  l.paid++;
  return { payment: interest + principal, interest, principal };
}

/** New rate on the remaining balance and months (LPR repricing, T5). */
export function reprice(l: LoanState, annualRate: number): void {
  l.annualRate = annualRate;
  if (l.balance > 0 && l.method === 'equal_payment') l.level = equalPayment(l.balance, annualRate, l.monthsLeft);
  // equal principal: the principal part stays; the interest base changes by itself
}

/**
 * Prepay `amount` of principal (capped at the balance); returns the amount prepaid.
 * reduce_payment: same months, smaller payment. shorten_term: same payment, fewer months.
 */
export function prepay(l: LoanState, amount: number, mode: 'reduce_payment' | 'shorten_term'): number {
  const a = Math.max(0, Math.min(amount, l.balance));
  if (a === 0) return 0;
  l.balance -= a;
  if (l.balance < 1e-6) { l.balance = 0; l.monthsLeft = 0; return a; }
  if (mode === 'reduce_payment') {
    l.level = l.method === 'equal_payment' ? equalPayment(l.balance, l.annualRate, l.monthsLeft) : l.balance / l.monthsLeft;
  } else {
    l.monthsLeft = l.method === 'equal_payment' ? monthsToRepay(l.balance, l.annualRate, l.level) : Math.ceil(l.balance / l.level - 1e-9);
  }
  return a;
}

/** Payment due next month, without changing the loan. */
export function nextPayment(l: LoanState): number {
  if (l.balance <= 0) return 0;
  const interest = l.balance * (l.annualRate / 12);
  const principal = l.method === 'equal_payment' ? l.level - interest : l.level;
  return interest + Math.min(principal, l.balance);
}

/** January LPR change Δ from the step table for a uniform draw u (manual 6.4.4). */
export function lprDelta(u: number, steps: { delta: number; prob: number }[]): number {
  let acc = 0;
  for (const s of steps) { acc += s.prob; if (u < acc) return s.delta; }
  return steps[steps.length - 1]?.delta ?? 0;
}
