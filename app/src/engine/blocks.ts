// Effect-block helpers that don't need the live simulation state: emotion-tag defaults,
// custom-option limits (manual 6.18), automatic style rules (6.19) and preview tags (S3).
import type { AutoRule, ChoiceOption, Condition, EffectBlock, EmotionTag, KeyMomentDef, Num, Style } from './types.ts';
import { clamp, meanNum } from './math.ts';

/** Default residual ρ and half-life by tag (manual 6.6.3; assumptions). */
export const TAG_DEFAULTS: Record<EmotionTag, { residual: number; halfLifeMonths: number }> = {
  commute: { residual: 0.7, halfLifeMonths: 12 },
  workload: { residual: 0.6, halfLifeMonths: 6 },
  learning: { residual: 0.3, halfLifeMonths: 4 },
  pride_status: { residual: 0.2, halfLifeMonths: 3 },
  comfort_space: { residual: 0.3, halfLifeMonths: 6 },
  security: { residual: 0.6, halfLifeMonths: 6 },
  family_proximity: { residual: 0.8, halfLifeMonths: 12 },
  team_people: { residual: 0.5, halfLifeMonths: 6 },
  unemployment: { residual: 1.0, halfLifeMonths: 1 },
  other: { residual: 0.5, halfLifeMonths: 6 },
};

/** What auto rules and previews can see of the world at the moment of a decision. */
export interface StateView {
  runway: number;
  freeHours: number;
  moodStat: number;
  cash: number;
  takeHome: number; // current, or the last employed take-home while unemployed
  workAndCommuteHours: number; // of the current or last job
  employed: boolean;
  /** Kind of job held ('civil', 'contract', 'private' or ''), for the card's wording only (D58). */
  jobKind?: string;
  // housing pack only
  owns?: boolean;
  canBuy?: boolean;
  homeValue?: number;
  loanBalance?: number;
  rent?: number;
}

export function conditionHolds(c: Condition | undefined, v: StateView): boolean {
  if (!c) return true;
  if (c.runwayLt !== undefined && !(v.runway < c.runwayLt)) return false;
  if (c.runwayGte !== undefined && !(v.runway >= c.runwayGte)) return false;
  if (c.freeHoursLt !== undefined && !(v.freeHours < c.freeHoursLt)) return false;
  if (c.freeHoursGte !== undefined && !(v.freeHours >= c.freeHoursGte)) return false;
  if (c.moodStatLt !== undefined && !(v.moodStat < c.moodStatLt)) return false;
  if (c.moodStatGte !== undefined && !(v.moodStat >= c.moodStatGte)) return false;
  if (c.canBuy !== undefined && !!v.canBuy !== c.canBuy) return false;
  return true;
}

const RISK_RANK = { low: 0, mid: 1, high: 2 } as const;

/** Option id picked by a style's automatic rules (first match), with the riskLevel fallback. */
export function autoPick(km: KeyMomentDef, style: Style, view: StateView, stageId?: string): string {
  const shown = km.options.filter(
    (o) => (!o.onlyIf || (o.onlyIf === 'employed') === view.employed) && (!o.onlyStage || !stageId || o.onlyStage === stageId),
  );
  const pool = shown.length ? shown : km.options;
  const rules: AutoRule[] = km.auto[style] ?? [];
  for (const r of rules) {
    if (conditionHolds(r.when, view) && pool.some((o) => o.id === r.pick)) return r.pick;
  }
  return fallbackPick(pool, style);
}

export function fallbackPick(options: ChoiceOption[], style: Style): string {
  if (style === 'balanced') {
    for (let i = 0; i < options.length; i++) if (options[i].riskLevel === 'mid') return options[i].id;
    return options[0].id;
  }
  let best = options[0];
  let bestRank = RISK_RANK[best.riskLevel];
  if (style === 'cautious') {
    for (let i = 1; i < options.length; i++) {
      const r = RISK_RANK[options[i].riskLevel];
      if (r < bestRank) { best = options[i]; bestRank = r; }
    }
  } else {
    for (let i = 1; i < options.length; i++) {
      const r = RISK_RANK[options[i].riskLevel];
      if (r > bestRank) { best = options[i]; bestRank = r; }
    }
  }
  return best.id;
}

// ---------- Custom-option limits (6.18) ----------

export interface ClampNote { path: string; requested: number; applied: number; reason: string }
export interface ClampResult { blocks: EffectBlock[]; notes: ClampNote[]; rejected: string[] }

const CUSTOM_FLAGS = new Set(['living_with_parents', 'side_project', 'studying']);
const CUSTOM_JOB_ACTIONS = new Set(['search', 'leave', 'unemployed']);
export const MAX_CUSTOM_BLOCKS = 12;

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

function clampNum(n: Num, lo: number, hi: number, path: string, notes: ClampNote[], reason: string, fallback = 0): Num {
  const out: Num = { ...n };
  const fix = (v: number) => clamp(finiteOr(v, clamp(fallback, lo, hi)), lo, hi);
  const next = fix(n.value);
  if (next !== n.value) notes.push({ path, requested: n.value, applied: next, reason });
  out.value = next;
  if (out.min !== undefined) out.min = fix(out.min);
  if (out.max !== undefined) out.max = fix(out.max);
  if (out.min !== undefined && out.max !== undefined && out.min > out.max) {
    const tmp = out.min; out.min = out.max; out.max = tmp;
  }
  return out;
}

function clampMonths(m: number | undefined, path: string, notes: ClampNote[]): number {
  if (m === undefined) return 24; // custom effects are never permanent
  const v = clamp(Math.round(finiteOr(m, 12)), 1, 24);
  if (v !== m) notes.push({ path, requested: m, applied: v, reason: 'duration 1–24 months' });
  return v;
}

function clampDelay(d: number | undefined, path: string, notes: ClampNote[]): number | undefined {
  if (d === undefined) return undefined;
  const v = clamp(Math.round(finiteOr(d, 0)), 0, 12);
  if (v !== d) notes.push({ path, requested: d, applied: v, reason: 'delay 0–12 months' });
  return v;
}

/**
 * Clamp a player-written option's blocks to the custom limits (both per-block and aggregate across stacked blocks).
 * `influenceable` lists risk ids custom options may scale.
 */
export function clampCustom(blocks: EffectBlock[], view: StateView, influenceable: Set<string>): ClampResult {
  const notes: ClampNote[] = [];
  const rejected: string[] = [];
  const th = view.takeHome > 0 ? view.takeHome : 5000;
  const cashLo = -(Math.max(view.cash, 0) + 6 * th);
  const cashHi = 3 * th;
  const out: EffectBlock[] = [];

  // Aggregate budgets so stacking multiple blocks of the same kind cannot multiply past the §6.18 cap.
  let salaryProd = 1;
  let cashPosSum = 0;
  let cashNegSum = 0;
  let expenseSum = 0;
  let incomeSum = 0;
  let hoursSum = 0;
  let shockSum = 0;
  let emoSum = 0;
  let commuteDeltaSum = 0;
  let commuteMultProd = 1;
  const riskProd = new Map<string, number>();

  blocks.forEach((b, i) => {
    const p = `${i}:${b.kind}`;
    if (out.length >= MAX_CUSTOM_BLOCKS) {
      rejected.push(`${p}: at most ${MAX_CUSTOM_BLOCKS} blocks per custom option`);
      return;
    }
    switch (b.kind) {
      case 'salary': {
        const lo = Math.max(0.3, 0.3 / salaryProd);
        const hi = Math.min(1.15, 1.15 / salaryProd);
        const mult = clampNum(b.multiplier, Math.min(lo, hi), Math.max(lo, hi), p, notes, 'salary ×0.3–×1.15', 1);
        salaryProd *= mult.value;
        out.push({ kind: 'salary', multiplier: mult, months: clampMonths(b.months, p, notes) });
        break;
      }
      case 'cash': {
        if (b.eventFactor !== undefined) { rejected.push(`${p}: eventFactor is pack-only`); break; }
        if (b.amount) {
          // Track inflow and outflow budgets separately so one cost + one gain stay independent while stacking either is capped.
          const lo = Math.min(0, cashLo - cashNegSum);
          const hi = Math.max(0, cashHi - cashPosSum);
          const amt = clampNum(b.amount, lo, hi, p, notes, 'one-off −(cash + 6 months pay) … +3 months pay');
          if (amt.value >= 0) cashPosSum += amt.value; else cashNegSum += amt.value;
          out.push({ kind: 'cash', amount: amt, category: b.category });
        }
        break;
      }
      case 'expense': {
        if (b.ofItem !== undefined) { rejected.push(`${p}: ofItem is pack-only`); break; }
        const lo = Math.min(0, -th - expenseSum);
        const hi = Math.max(0, th - expenseSum);
        const delta = clampNum(b.monthlyDelta, lo, hi, p, notes, 'monthly cost ±1 month of pay');
        expenseSum += delta.value;
        out.push({
          kind: 'expense',
          monthlyDelta: delta,
          months: clampMonths(b.months, p, notes),
          startDelay: clampDelay(b.startDelay, p, notes),
          category: b.category,
        });
        break;
      }
      case 'income': {
        const hi = Math.max(0, 0.5 * th - incomeSum);
        const amt = clampNum(b.monthlyAmount, 0, hi, p, notes, 'new income ≤ half a month of pay');
        incomeSum += amt.value;
        const reqProb = b.successProb ?? 0.6;
        const prob = clamp(finiteOr(reqProb, 0.6), 0, 0.6);
        if (prob !== reqProb) notes.push({ path: p, requested: reqProb, applied: prob, reason: 'success chance ≤ 60%' });
        out.push({
          kind: 'income',
          monthlyAmount: amt,
          successProb: prob,
          months: clampMonths(b.months, p, notes),
          startDelay: clampDelay(b.startDelay, p, notes),
        });
        break;
      }
      case 'hours': {
        const lo = Math.min(0, -20 - hoursSum);
        const hi = Math.max(0, 20 - hoursSum);
        const delta = clampNum(b.deltaPerWeek, lo, hi, p, notes, 'hours ±20 per week');
        hoursSum += delta.value;
        out.push({
          kind: 'hours',
          timeKind: b.timeKind,
          deltaPerWeek: delta,
          months: clampMonths(b.months, p, notes),
          startDelay: clampDelay(b.startDelay, p, notes),
        });
        break;
      }
      case 'moodShock': {
        const lo = Math.min(0, -3 - shockSum);
        const hi = Math.max(0, 3 - shockSum);
        const v = clamp(finiteOr(b.value, 0), lo, hi);
        if (v !== b.value) notes.push({ path: p, requested: b.value, applied: v, reason: 'mood shock −3…+3' });
        shockSum += v;
        out.push({ kind: 'moodShock', value: v });
        break;
      }
      case 'emotionItem': {
        const lo = Math.min(0, -4 - emoSum);
        const hi = Math.max(0, 4 - emoSum);
        const score = clampNum(b.score, lo, hi, p, notes, 'feeling −4…+4');
        emoSum += score.value;
        const residual = b.residual !== undefined ? clamp(finiteOr(b.residual, 0.5), 0, 1) : undefined;
        if (b.residual !== undefined && residual !== b.residual) notes.push({ path: p, requested: b.residual, applied: residual!, reason: 'residual 0–1' });
        const halfLifeMonths = b.halfLifeMonths !== undefined ? clamp(finiteOr(b.halfLifeMonths, 6), 1, 24) : undefined;
        if (b.halfLifeMonths !== undefined && halfLifeMonths !== b.halfLifeMonths) notes.push({ path: p, requested: b.halfLifeMonths, applied: halfLifeMonths!, reason: 'half-life 1–24 months' });
        out.push({
          kind: 'emotionItem',
          tag: b.tag,
          name: b.name,
          score,
          months: clampMonths(b.months, p, notes),
          residual,
          halfLifeMonths,
        });
        break;
      }
      case 'riskScale': {
        if (!influenceable.has(b.riskId)) { rejected.push(`${p}: risk ${b.riskId} can't be influenced`); break; }
        const cur = riskProd.get(b.riskId) ?? 1;
        const lo = Math.max(0.7, 0.7 / cur);
        const hi = Math.min(1.5, 1.5 / cur);
        const f = clamp(finiteOr(b.factor, 1), Math.min(lo, hi), Math.max(lo, hi));
        if (f !== b.factor) notes.push({ path: p, requested: b.factor, applied: f, reason: 'risk ×0.7–×1.5' });
        riskProd.set(b.riskId, cur * f);
        out.push({ kind: 'riskScale', riskId: b.riskId, factor: f, months: clampMonths(b.months, p, notes) });
        break;
      }
      case 'flag':
        if (!CUSTOM_FLAGS.has(b.flag)) { rejected.push(`${p}: flag ${b.flag} not allowed`); break; }
        out.push({ kind: 'flag', flag: b.flag, on: !!b.on, months: clampMonths(b.months, p, notes), startDelay: clampDelay(b.startDelay, p, notes) });
        break;
      case 'job': {
        if (!CUSTOM_JOB_ACTIONS.has(b.action)) { rejected.push(`${p}: job action ${b.action} is pack-only`); break; }
        const searchHours = b.searchHoursPerWeek !== undefined ? clamp(finiteOr(b.searchHoursPerWeek, 15), 0, 40) : undefined;
        if (b.searchHoursPerWeek !== undefined && searchHours !== b.searchHoursPerWeek) {
          notes.push({ path: p, requested: b.searchHoursPerWeek, applied: searchHours!, reason: 'search hours 0–40' });
        }
        out.push({
          kind: 'job',
          action: b.action,
          salaryMultiplier: b.salaryMultiplier ? clampNum(b.salaryMultiplier, 0.3, 1.15, p, notes, 'salary ×0.3–×1.15', 1) : undefined,
          months: b.months ? clampNum(b.months, 1, 12, p, notes, 'job search 1–12 months', 4) : undefined,
          startDelay: clampDelay(b.startDelay, p, notes),
          searchHoursPerWeek: searchHours,
          workHoursPerWeek: b.workHoursPerWeek ? clampNum(b.workHoursPerWeek, 20, 80, p, notes, 'work hours 20–80', 40) : undefined,
        });
        break;
      }
      case 'commute': {
        const dLo = Math.min(0, -60 - commuteDeltaSum);
        const dHi = Math.max(0, 60 - commuteDeltaSum);
        const delta = b.deltaMinutesOneWay ? clampNum(b.deltaMinutesOneWay, dLo, dHi, p, notes, 'commute ±60 min') : undefined;
        if (delta) commuteDeltaSum += delta.value;
        let mult: number | undefined;
        if (b.multiplier !== undefined) {
          const mLo = Math.max(0.5, 0.5 / commuteMultProd);
          const mHi = Math.min(1.5, 1.5 / commuteMultProd);
          mult = clamp(finiteOr(b.multiplier, 1), Math.min(mLo, mHi), Math.max(mLo, mHi));
          if (mult !== b.multiplier) notes.push({ path: p, requested: b.multiplier, applied: mult, reason: 'commute ×0.5–×1.5' });
          commuteMultProd *= mult;
        }
        out.push({ kind: 'commute', deltaMinutesOneWay: delta, multiplier: mult });
        break;
      }
      default:
        rejected.push(`${p}: ${b.kind} is pack-only`);
    }
  });
  return { blocks: out, notes, rejected };
}

// ---------- Preview tags (S3 AC1) ----------

export interface PreviewTags { money: number; time: number; mood: number } // −2..+2 arrows each

const arrows = (rel: number): number => (rel <= -0.3 ? -2 : rel <= -0.1 ? -1 : rel >= 0.3 ? 2 : rel >= 0.1 ? 1 : 0);

/**
 * Expected effect over the next 12 months, relative to "keep the current (or last) job unchanged".
 * Money is measured in months of take-home pay, time against current free hours, mood on the ±10 scale.
 */
export function previewTags(effects: EffectBlock[], view: StateView, eventAmount = 0): PreviewTags {
  const th = view.takeHome > 0 ? view.takeHome : 5000;
  let money = 0; // CNY over 12 months
  let hours = 0; // average Δ free hours/week over 12 months
  let mood = 0;
  const unemployedPenalty = 3; // matches LocaleParams.unemployedEmotion default
  const walk = (bs: EffectBlock[], w: number) => {
    for (const b of bs) {
      switch (b.kind) {
        case 'salary': money += w * (meanNum(b.multiplier) - 1) * th * Math.min(b.months ?? 12, 12); break;
        case 'cash': money += w * ((b.amount ? meanNum(b.amount) : 0) + (b.eventFactor ?? 0) * eventAmount); break;
        case 'expense': money -= w * meanNum(b.monthlyDelta) * Math.min(b.months ?? 12, 12); break;
        case 'income': {
          const n = Math.max(0, Math.min(b.months ?? 12, 12 - (b.startDelay ?? 0)));
          money += w * meanNum(b.monthlyAmount) * n * (b.successProb ?? 1);
          break;
        }
        case 'hours': hours -= w * meanNum(b.deltaPerWeek) * Math.min(b.months ?? 12, 12) / 12; break;
        case 'moodShock': mood += w * b.value; break;
        case 'emotionItem': mood += w * meanNum(b.score) * Math.min(b.months ?? 12, 12) / 12; break;
        case 'job': {
          if (!view.employed && (b.action === 'search' || b.action === 'start')) {
            // Not working yet (student, preparing, between jobs): a job is a gain, measured against staying out.
            const delay = b.startDelay ?? 0;
            const off = Math.min(12, delay + (b.action === 'search' ? (b.months ? meanNum(b.months) : 4) : 0));
            const mult = b.salaryMultiplier ? meanNum(b.salaryMultiplier) : 1;
            money += w * mult * th * (12 - off);
            hours -= w * (view.workAndCommuteHours || 50) * (12 - off) / 12;
            if (b.action === 'search') mood -= w * unemployedPenalty * Math.max(0, off - delay) / 12;
          } else if (b.action === 'search') {
            const off = Math.min(12, (b.startDelay ?? 0) + (b.months ? meanNum(b.months) : 4));
            const searchMonths = Math.max(0, off - (b.startDelay ?? 0));
            const mult = b.salaryMultiplier ? meanNum(b.salaryMultiplier) : 1;
            money += w * (-th * off + (mult - 1) * th * (12 - off));
            hours += w * (view.workAndCommuteHours * off - (b.searchHoursPerWeek ?? 15) * searchMonths) / 12;
            mood -= w * unemployedPenalty * off / 12;
          } else if (b.action === 'new_job') {
            const mult = b.salaryMultiplier ? meanNum(b.salaryMultiplier) : 1;
            money += w * (mult - 1) * th * 12;
          }
          break;
        }
        case 'commute': {
          const d = b.deltaMinutesOneWay ? meanNum(b.deltaMinutesOneWay) : 0;
          hours -= w * (d * 2 * 5) / 60;
          break;
        }
        case 'chance': walk(b.then, w * b.prob); if (b.else) walk(b.else, w * (1 - b.prob)); break;
        // housing: money = net-worth effect over 12 months (a prepayment moves cash into the home, so ≈ 0)
        case 'sellHome': money -= w * 0.03 * (view.homeValue ?? 0); break;
        case 'buyHome': if (view.canBuy) money -= w * 0.04 * (view.rent ?? 0) * 600; break; // purchase costs ≈ 4% of a price ≈ 600 months of rent
        case 'move': money -= w * ((b.oneOffCost ? meanNum(b.oneOffCost) : 6000) + ((b.rentFactor ? meanNum(b.rentFactor) : 1) - 1) * (view.rent ?? 0) * 12); break;
        case 'rentOutRoom': money += w * b.share * (view.homeValue ?? 0) * 0.002 * Math.min(b.months ?? 12, 12); break;
        default: break;
      }
    }
  };
  walk(effects, 1);
  return {
    money: arrows(money / (12 * th)),
    time: arrows(hours / Math.max(view.freeHours, 10)),
    mood: arrows(mood / 10),
  };
}
