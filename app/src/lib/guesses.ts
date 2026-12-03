// Read / edit the main inputs of a scenario (job / study / housing / custom) and compute the realness meter (manual 6.22).
import type { Num, Scenario } from '../engine/types.ts';
import { CUSTOM_MAIN_INPUTS, HOUSING_MAIN_INPUTS, JOB_MAIN_INPUTS, STUDY_MAIN_INPUTS, type MainInput } from '../content/copy.ts';

const INPUTS_BY_PACK: Record<Scenario['pack'], MainInput[]> = { job: JOB_MAIN_INPUTS, study: STUDY_MAIN_INPUTS, housing: HOUSING_MAIN_INPUTS, custom: CUSTOM_MAIN_INPUTS };
export const mainInputs = (scn: Scenario): MainInput[] => INPUTS_BY_PACK[scn.pack] ?? JOB_MAIN_INPUTS;

/** Housing pack: one household and one market, so every value is read from world A and written to all worlds. */
function housingNum(scn: Scenario, key: string, wi = 0): Num | undefined {
  const w = scn.options[wi];
  const h = w.housing;
  switch (key) {
    case 'price': return h?.price;
    case 'dp': return h?.downPaymentPct;
    case 'marketRent': return h?.marketRent;
    case 'providentMax': return h?.providentMax;
    case 'renovation': return h?.renovation;
    case 'appreciation': return h?.appreciation;
    case 'rentGrowth': return h?.rentGrowth;
    case 'propertyFee': return h?.propertyFeePerSqm;
    case 'gross': return w.employment?.grossMonthly;
    case 'partner': return w.incomes.find((x) => x.id === 'partner')?.amount;
    case 'living': return w.expenses.find((x) => x.id === 'living')?.amount;
    default: return undefined;
  }
}

function setHousingNum(scn: Scenario, key: string, num: Num): void {
  for (const w of scn.options) {
    const h = w.housing;
    const copy = { ...num };
    switch (key) {
      case 'price': if (h) h.price = copy; break;
      case 'dp': if (h) h.downPaymentPct = copy; break;
      case 'marketRent': if (h) h.marketRent = copy; break;
      case 'providentMax': if (h) h.providentMax = copy; break;
      case 'renovation': if (h) h.renovation = copy; break;
      case 'appreciation': if (h) h.appreciation = copy; break;
      case 'rentGrowth': if (h) h.rentGrowth = copy; break;
      case 'propertyFee': if (h) h.propertyFeePerSqm = copy; break;
      case 'gross': if (w.employment) w.employment.grossMonthly = copy; break;
      case 'partner': { const x = w.incomes.find((i) => i.id === 'partner'); if (x) x.amount = copy; break; }
      case 'living': { const x = w.expenses.find((i) => i.id === 'living'); if (x) x.amount = copy; break; }
    }
  }
}

export interface GuessRef { input: MainInput; worldIndex: number | null }

function worldNum(scn: Scenario, wi: number, key: string): Num | undefined {
  const w = scn.options[wi];
  const e = w.employment;
  switch (key) {
    case 'gross': return e?.grossMonthly;
    case 'hours': return e?.workHoursPerWeek;
    case 'commute': return e?.commuteMinutesOneWay;
    case 'mpy': return e?.monthsPerYear;
    case 'raise': return e?.raisePctPerYear;
    case 'rent': return w.expenses.find((x) => x.id === 'rent')?.amount;
    case 'living': return w.expenses.find((x) => x.id === 'living')?.amount;
    case 'layoff': return w.risks.find((r) => r.id === 'layoff')?.probPerYear;
    // study pack
    case 'pass1': return w.exams?.[0]?.stages[0]?.passProb;
    case 'pass2': return w.exams?.[0]?.stages[1]?.passProb;
    case 'grad': return w.traits.includes('exam_civil') ? undefined : w.salaryRefs?.grad;
    case 'civilPay': return w.traits.includes('exam_civil') ? w.salaryRefs?.civil : undefined;
    case 'allowance': return w.incomes.find((x) => x.id === 'allowance')?.amount;
    default: return undefined;
  }
}

export function getGuess(scn: Scenario, ref: GuessRef): Num | undefined {
  if (scn.pack === 'housing') return ref.input.key === 'savings' ? scn.baseline.savings : housingNum(scn, ref.input.key);
  if (!ref.input.perWorld) return ref.input.key === 'savings' ? scn.baseline.savings : undefined;
  return worldNum(scn, ref.worldIndex ?? 0, ref.input.key);
}

/** Returns a new scenario with the value set as the player's own (range removed). */
export function setGuess(scn: Scenario, ref: GuessRef, value: number, now: string): Scenario {
  const next: Scenario = structuredClone(scn);
  next.updatedAt = now;
  writeGuess(next, ref, { value, source: 'user', note: '在世界里手动修改' }, '你填的');
  return next;
}

/**
 * Writes `num` into the field behind `ref`, in place, with the same side effects as a player edit (commute
 * money, the layoff rate label, a graduate's starting pay). `who` names the source in the layoff label.
 * Used by setGuess (the player) and applyEnrichment (AI estimates, lib/enrichment.ts).
 */
export function writeGuess(next: Scenario, ref: GuessRef, num: Num, who: string): void {
  const value = num.value;
  if (next.pack === 'housing' && ref.input.key !== 'savings') { setHousingNum(next, ref.input.key, num); return; }
  if (!ref.input.perWorld) { if (ref.input.key === 'savings') next.baseline.savings = num; return; }
  const w = next.options[ref.worldIndex ?? 0];
  const e = w.employment;
  switch (ref.input.key) {
    case 'gross': if (e) e.grossMonthly = num; break;
    case 'hours': if (e) e.workHoursPerWeek = num; break;
    case 'commute': if (e) { e.commuteMinutesOneWay = num; e.commuteCostMonthly = { value: Math.round(value * 12), source: 'derived' }; } break;
    case 'mpy': if (e) e.monthsPerYear = num; break;
    case 'raise': if (e) e.raisePctPerYear = num; break;
    case 'rent': { const x = w.expenses.find((i) => i.id === 'rent'); if (x) x.amount = num; break; }
    case 'living': { const x = w.expenses.find((i) => i.id === 'living'); if (x) x.amount = num; break; }
    case 'layoff': { const r = w.risks.find((i) => i.id === 'layoff'); if (r) { r.probPerYear = num; r.baseRate = { kind: 'assumption', label: `${Math.round(value * 100)}%/年 (${who})` }; } break; }
    case 'pass1': case 'pass2': { const st = w.exams?.[0]?.stages[ref.input.key === 'pass1' ? 0 : 1]; if (st) st.passProb = num; break; }
    case 'grad': if (w.salaryRefs) {
      w.salaryRefs.grad = { ...num };
      if (w.traits.includes('work_now')) w.salaryRefs.bachelor = { ...num };
      if (e && !w.traits.includes('exam_civil')) e.grossMonthly = { ...num };
    } break;
    case 'civilPay': if (w.salaryRefs) w.salaryRefs.civil = num; break;
    case 'allowance': { const x = w.incomes.find((i) => i.id === 'allowance'); if (x) x.amount = num; break; }
  }
}

export function allGuessRefs(scn: Scenario): GuessRef[] {
  const out: GuessRef[] = [];
  for (const input of mainInputs(scn)) {
    if (!input.perWorld) out.push({ input, worldIndex: null });
    else scn.options.forEach((_, wi) => out.push({ input, worldIndex: wi }));
  }
  return out;
}

export function realness(scn: Scenario): { ratio: number; mine: number; guesses: number } {
  let num = 0, den = 0, mine = 0, guesses = 0;
  for (const ref of allGuessRefs(scn)) {
    const v = getGuess(scn, ref);
    if (!v) continue;
    den += ref.input.weight;
    if (v.source === 'user') { num += ref.input.weight; mine++; } else guesses++;
  }
  return { ratio: den ? num / den : 0, mine, guesses };
}

/** How many of world wi's values (its own and the shared ones) are still guesses. */
export function guessCount(scn: Scenario, wi: number): number {
  return allGuessRefs(scn).filter((r) => (r.worldIndex === null || r.worldIndex === wi) && getGuess(scn, r)?.source !== 'user').length;
}
