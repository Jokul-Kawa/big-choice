// Housing runtime for one world and one run (manual 6.4.4–6.4.5, 7.6). The monthly loop in sim.ts
// calls it through a few narrow hooks; all housing state lives here.
//
// Market model: both worlds share one price index and one rent index per run (same random stream
// keys, so common random numbers hold). The price index grows by the run's appreciation draw each
// month and takes market shocks; the rent index changes once a year by a fresh rent-growth draw.
// A world that owns holds a home worth price0 × index; a world that rents pays market rent × its
// lease factor, reset at each yearly renewal.
//
// Deviation from 6.3 (recorded in manual §13 D33): the purchase happens at the start of month 1,
// not at t = 0, so the down payment and purchase costs appear in the month-1 ledger and both worlds
// share the same starting net worth (the savings). The first mortgage payment is in month 2.
import type { EffectBlock, HousingConfig, LedgerCategory, Num } from './types.ts';
import { clamp } from './math.ts';
import { lprDelta, newLoan, nextPayment, payMonth, prepay, reprice, type LoanState } from './loans.ts';

export interface HousingHost {
  /** Per-run parameter draw (shared across worlds for the same key). */
  param: (n: Num, key: string) => number;
  /** Uniform draw for (key, index) in this run. */
  draw: (key: string, idx: number) => number;
  /** Num drawn at (key, index). */
  sampleAt: (n: Num, key: string, idx: number) => number;
  /** Cash available right now (last month's cash plus this month's one-offs so far). */
  cash: () => number;
  /** A one-off cash flow this month, recorded in the ledger. */
  oneOff: (cat: LedgerCategory, id: string, amount: number) => void;
  ledger: (cat: LedgerCategory, id: string, amount: number) => void;
  card: (id: string, title: string, kind: 'risk' | 'boost' | 'neutral' | 'milestone' | 'warn', amount?: number) => void;
  addIncome: (id: string, from: number, to: number, monthly: number) => void;
  /** Cancel running income modifiers matching a prefix (e.g. room rental stops when the home is sold). */
  cancelIncome: (prefix: string) => void;
  /** Cancel running emotion items matching a prefix (e.g. roommate-privacy stress ends when the home is sold). */
  cancelEmotion?: (prefix: string) => void;
  /** Record a run tag (e.g. forced_move when H2:buy fails and forces an eviction move). */
  addTag?: (tag: string) => void;
  /** Run follow-up blocks when a conditional action (e.g. buyHome.onSuccess) succeeds. */
  applyBlocks: (blocks: EffectBlock[], srcKey: string, occ: number) => void;
  /** Average monthly outflow of the last 3 months (for "if cash allows" prepayments). */
  avgOutflow: () => number;
}

export interface HousingRecord {
  owns: boolean;
  homeValue: number;
  loanBalance: number;
  rent: number;
  payment: number;
  lpr: number;
  purchasePrice: number;
}

export interface HousingEndingStats {
  everOwned: boolean;
  ownsAtEnd: boolean;
  boughtLater: boolean; // bought after month 1 (e.g. the renting world)
  sold: number;
  heavyMonths: number; // loan payments ≥ 50% of take-home
  valueRatio: number; // end (or sale) value / purchase price; 1 if never owned
}

const BIG = 1e9;

export class HousingRt {
  readonly cfg: HousingConfig;
  private h: HousingHost;
  private price0: number;
  private rent0: number;
  private dp: number;
  private aM: number; // monthly growth factor of the price index
  idx = 1; // price index
  rentIdx = 1;
  lpr: number;
  lprMove = 0; // this January's Δ (0 otherwise)
  owns = false;
  idxAtBuy = 1;
  purchasePrice = 0;
  boughtAt = -1;
  /** Rent still paid on the old place until this month (moving in after 过户 and light renovation). */
  private overlapUntil = -1;
  private overlapRent = 0;
  private now = 0;
  loans: LoanState[] = [];
  leaseStart = 1;
  leaseFactor = 1;
  rent = 0;
  private armedDrop = true;
  private dropNow = false;
  private pendingPrepay: Array<{ want: number; mode: 'reduce_payment' | 'shorten_term' }> = [];
  monthPayment = 0;
  private stats = { everOwned: false, boughtLater: false, sold: 0, heavyMonths: 0, lastSaleRatio: 1 };
  private buys = 0;
  private subsidy: { loanId: string; months: number; maxLoan: number; pp: number } | null = null;

  constructor(cfg: HousingConfig, host: HousingHost) {
    this.cfg = cfg;
    this.h = host;
    this.price0 = host.param(cfg.price, 'housing.price');
    this.rent0 = host.param(cfg.marketRent, 'housing.rent');
    this.dp = host.param(cfg.downPaymentPct, 'housing.dp');
    const a = host.param(cfg.appreciation, 'housing.appreciation');
    this.aM = Math.pow(1 + a, 1 / 12);
    this.lpr = cfg.lpr5y;
    if (cfg.mode === 'rent') { this.rent = this.rent0; this.leaseStart = 1; }
  }

  // ----- derived values -----
  marketPrice(): number { return this.price0 * this.idx; }
  marketRent(): number { return this.rent0 * this.rentIdx; }
  homeValue(): number { return this.owns ? this.marketPrice() : 0; }
  loanBalance(): number { let b = 0; for (const l of this.loans) b += l.balance; return b; }
  hasLoan(): boolean { return this.loanBalance() > 0; }
  liquidationValue(): number { return this.homeValue() * (1 - this.cfg.sellingCostPct); }
  matches(req: 'own' | 'rent'): boolean { return req === 'own' ? this.owns : !this.owns; }

  /** Active IIT housing special deduction: ¥1,000 while holding a mortgage, rent deduction while renting, ¥0 if owned outright. */
  taxDeduction(fallback: number): number {
    if (this.owns) return this.hasLoan() ? 1000 : 0;
    return this.cfg.rentDeductionMonthly ?? fallback;
  }

  /** Cash needed today for a comparable home: down payment + deed tax + agent fee + expected renovation and moving. */
  buyCost(): number {
    const p = this.marketPrice();
    return p * (this.dp + this.cfg.deedTaxPct + this.cfg.buyAgentPct) + this.cfg.renovation.value + this.cfg.movingCost.value;
  }
  canBuy(): boolean { return !this.owns && this.h.cash() >= this.buyCost(); }

  // ----- month hooks -----

  /** Steps 1–2: January LPR repricing, yearly rent index, lease renewal, the planned purchase in month 1. */
  startMonth(t: number, calMonth: number): void {
    this.now = t;
    this.lprMove = 0;
    if (calMonth === 1 && t > 1) {
      const d = lprDelta(this.h.draw('housing.lpr', t), this.cfg.lprSteps);
      const next = clamp(this.lpr + d, this.cfg.lprBounds[0], this.cfg.lprBounds[1]);
      this.lprMove = next - this.lpr;
      this.lpr = next;
      for (const l of this.loans) if (l.lprSpread !== undefined && l.balance > 0) reprice(l, this.lpr + l.lprSpread);
      if (Math.abs(this.lprMove) >= 1e-9 && this.loans.some((l) => l.lprSpread !== undefined && l.balance > 0)) {
        this.h.card('lpr', this.lprMove > 0 ? 'LPR上调，月供变多' : 'LPR下调，月供变少', this.lprMove > 0 ? 'risk' : 'boost');
      }
    }
    if (t > 1 && (t - 1) % 12 === 0) {
      const y = (t - 1) / 12;
      this.rentIdx *= 1 + this.h.sampleAt(this.cfg.rentGrowth, 'housing.rentgrowth', y);
    }
    if (!this.owns && t > this.leaseStart && (t - this.leaseStart) % 12 === 0) {
      const before = this.rent;
      this.rent = this.marketRent() * this.leaseFactor;
      if (this.rent >= before * 1.02) this.h.card('rent_hike', '续租涨房租', 'risk', Math.round(this.rent - before));
    }
    if (t === 1 && this.cfg.mode === 'own' && !this.owns) this.buy(t, 'plan', true);
    // price-drop trigger: crossing 15% below the purchase price (re-armed below 10%)
    const dd = this.owns ? 1 - this.idx / this.idxAtBuy : 0;
    this.dropNow = false;
    if (this.owns && dd >= 0.15 && this.armedDrop) { this.dropNow = true; this.armedDrop = false; }
    if (dd < 0.1) this.armedDrop = true;
  }

  /** Re-checks the price-drop trigger after this month's risk rolls (a market shock may cross it). */
  checkDrop(): void {
    if (!this.owns || this.dropNow) return;
    const dd = 1 - this.idx / this.idxAtBuy;
    if (dd >= 0.15 && this.armedDrop) { this.dropNow = true; this.armedDrop = false; }
  }

  triggered(event: 'price_drop' | 'rate_move'): boolean {
    if (event === 'price_drop') { this.checkDrop(); return this.dropNow; }
    return Math.abs(this.lprMove) >= 0.0025 - 1e-9 && this.loans.some((l) => l.lprSpread !== undefined && l.balance > 0);
  }

  /** Step 8: rent while renting; property fee and maintenance while owning. Returns the monthly outflow. */
  expenses(): number {
    if (!this.owns) {
      this.h.ledger('rent', 'rent', -this.rent);
      return this.rent;
    }
    const fee = this.cfg.propertyFeePerSqm.value * this.cfg.areaSqm;
    const maint = (this.homeValue() * this.cfg.maintenancePctPerYear) / 12;
    this.h.ledger('housing_costs', 'property_fee', -fee);
    this.h.ledger('housing_costs', 'maintenance', -maint);
    // Not moved in yet: the old rent goes on (manual D51).
    const overlap = this.now <= this.overlapUntil ? this.overlapRent : 0;
    if (overlap > 0) this.h.ledger('rent', 'rent_before_move', -overlap);
    return fee + maint + overlap;
  }

  /** Step 9: scheduled payments, then any prepayment chosen this month (using post-income/expense cash). Returns scheduled payments (outflow). */
  payLoans(t: number, availableCash?: number): number {
    let total = 0;
    if (t > this.boughtAt) {
      for (const l of this.loans) {
        const before = l.balance;
        const m = payMonth(l);
        if (m.payment === 0) continue;
        total += m.payment;
        this.h.ledger('mortgage_interest', l.id, -m.interest);
        this.h.ledger('mortgage_principal', l.id, -m.principal);
        const s = this.subsidy;
        if (s && s.loanId === l.id && l.paid <= s.months) {
          const credit = Math.min(m.interest, (Math.min(before, s.maxLoan) * s.pp) / 12); // the state pays up to that month's interest
          total -= credit;
          this.h.ledger('mortgage_interest', 'subsidy', credit);
        }
      }
    }
    if (this.pendingPrepay.length) {
      let spare = Math.max(0, (availableCash ?? this.h.cash()) - total - 3 * this.h.avgOutflow());
      for (const p of this.pendingPrepay) {
        let left = Math.min(p.want, spare);
        // highest rate first
        for (const l of [...this.loans].sort((a, b) => b.annualRate - a.annualRate)) {
          if (left <= 0) break;
          const done = prepay(l, left, p.mode);
          if (done > 0) { this.h.oneOff('mortgage_principal', `prepay:${l.id}`, -done); left -= done; spare -= done; }
        }
      }
      this.pendingPrepay = [];
    }
    this.monthPayment = total;
    return total;
  }

  /** Step 10: the price index moves by this run's trend. */
  stepAssets(): void { this.idx *= this.aM; }

  /** Step 15 tracker: months where loan payments take ≥ 50% of take-home. */
  track(takeHome: number): void {
    if (this.monthPayment > 0 && this.monthPayment >= 0.5 * Math.max(takeHome, 1)) this.stats.heavyMonths++;
  }

  record(): HousingRecord {
    return { owns: this.owns, homeValue: this.homeValue(), loanBalance: this.loanBalance(), rent: this.owns ? 0 : this.rent,
      payment: this.monthPayment, lpr: this.lpr, purchasePrice: this.purchasePrice };
  }

  endingStats(): HousingEndingStats {
    return {
      everOwned: this.stats.everOwned, ownsAtEnd: this.owns, boughtLater: this.stats.boughtLater, sold: this.stats.sold,
      heavyMonths: this.stats.heavyMonths,
      valueRatio: this.owns && this.purchasePrice > 0 ? this.marketPrice() / this.purchasePrice : this.stats.everOwned ? this.stats.lastSaleRatio : 1,
    };
  }

  /** What auto rules and previews see. */
  view(): { owns: boolean; canBuy: boolean; homeValue: number; loanBalance: number; rent: number } {
    return { owns: this.owns, canBuy: this.canBuy(), homeValue: this.homeValue(), loanBalance: this.loanBalance(), rent: this.owns ? 0 : this.rent };
  }

  // ----- transactions -----

  private buy(t: number, src: string, force: boolean): boolean {
    if (this.owns) return false;
    if (!force && !this.canBuy()) return false;
    const c = this.cfg;
    const price = this.marketPrice();
    const dp = this.dp;
    const loan = Math.max(0, price * (1 - dp));
    const pf = Math.min(c.providentMax.value, loan);
    const com = loan - pf;
    this.buys++;
    this.loans = [];
    if (pf > 0) this.loans.push(newLoan(`provident${this.buys}`, 'provident', c.method, pf, c.providentRate, c.termMonths));
    if (com > 0) {
      const spread = c.commercialSpreadBp / 10000;
      this.loans.push(newLoan(`commercial${this.buys}`, 'commercial', c.method, com, this.lpr + spread, c.termMonths, spread));
    }
    const sub = c.subsidy;
    this.subsidy = sub && com > 0 && this.buys === 1 && t <= sub.lastPurchaseT && price <= sub.maxPrice && c.areaSqm <= sub.maxAreaSqm
      ? { loanId: `commercial${this.buys}`, months: sub.months, maxLoan: sub.maxLoan, pp: sub.pp } : null;
    this.h.oneOff('home_price', src, -price);
    if (loan > 0) this.h.oneOff('loan_draw', src, loan);
    this.h.oneOff('transaction', `${src}:deed_tax`, -price * c.deedTaxPct);
    if (c.buyAgentPct > 0) this.h.oneOff('transaction', `${src}:agent`, -price * c.buyAgentPct);
    const reno = this.h.sampleAt(c.renovation, `housing.renovation`, this.buys);
    if (reno > 0) this.h.oneOff('renovation', src, -reno);
    this.h.oneOff('moving', src, -this.h.sampleAt(c.movingCost, 'housing.moving', this.buys));
    this.overlapRent = this.rent > 0 ? this.rent : this.marketRent();
    this.overlapUntil = t + (c.moveInMonths ?? 0) - 1;
    this.owns = true;
    this.idxAtBuy = this.idx;
    this.purchasePrice = price;
    this.boughtAt = t;
    this.armedDrop = true;
    const wasEverOwned = this.stats.everOwned;
    this.stats.everOwned = true;
    if (t > 1 && !wasEverOwned) this.stats.boughtLater = true;
    this.h.card('bought', '买房上车', 'milestone', Math.round(price));
    return true;
  }

  private sell(t: number, src: string): void {
    if (!this.owns) return;
    const v = this.marketPrice();
    this.h.oneOff('home_sale', src, v);
    this.h.oneOff('transaction', `${src}:selling`, -v * this.cfg.sellingCostPct);
    for (const l of this.loans) if (l.balance > 0) { this.h.oneOff('mortgage_principal', `payoff:${l.id}`, -l.balance); l.balance = 0; l.monthsLeft = 0; }
    this.loans = [];
    this.pendingPrepay = [];
    this.overlapUntil = -1;
    this.overlapRent = 0;
    this.subsidy = null;
    this.h.cancelIncome('housing:room:');
    this.h.cancelEmotion?.('km:H5:room');
    this.dropNow = false;
    this.armedDrop = true;
    this.stats.sold++;
    this.stats.lastSaleRatio = this.purchasePrice > 0 ? v / this.purchasePrice : 1;
    this.owns = false;
    this.startLease(t, 1);
    this.h.oneOff('moving', `${src}:moving`, -this.h.sampleAt(this.cfg.movingCost, 'housing.moving.sell', this.stats.sold));
    this.h.card('sold', '卖掉了房子', 'neutral', Math.round(v));
  }

  private startLease(t: number, factor: number): void {
    this.leaseFactor = factor;
    this.leaseStart = t;
    this.rent = this.marketRent() * factor;
  }

  /** Applies a housing effect block. `k` is the block's stream key, `occ` the occurrence index. */
  applyBlock(b: EffectBlock, t: number, k: string, occ: number, eventAmount: number): void {
    switch (b.kind) {
      case 'prepay': {
        if (!this.hasLoan()) return;
        const want = (b.amount ? this.h.sampleAt(b.amount, k, occ) : 0) + (b.eventFactor ?? 0) * eventAmount + (b.balanceFactor ?? 0) * this.loanBalance();
        if (want > 0) this.pendingPrepay.push({ want, mode: b.mode });
        return;
      }
      case 'sellHome': this.sell(t, k); return;
      case 'buyHome': {
        if (this.buy(t, k, false)) {
          if (b.onSuccess?.length) this.h.applyBlocks(b.onSuccess, `${k}:ok`, occ);
          return;
        }
        if (!this.owns) {
          this.h.card('cant_buy', b.noMoveOnFail ? '钱还不够，先存着继续租' : '钱不够，只好继续租', 'neutral');
          if (!b.noMoveOnFail) {
            this.h.addTag?.('forced_move');
            this.move(t, k, occ, undefined, undefined);
          }
        }
        return;
      }
      case 'move': this.move(t, k, occ, b.rentFactor, b.oneOffCost); return;
      case 'marketShock': this.idx = Math.max(0.05, this.idx * (1 + this.h.sampleAt(b.pct, k, occ))); return;
      case 'rentOutRoom': {
        if (!this.owns) return;
        const to = b.months === undefined ? BIG : t + Math.max(1, Math.round(b.months));
        this.h.addIncome(`housing:room:${k}`, t + 1, to, this.marketRent() * b.share);
        return;
      }
      default: return;
    }
  }

  private move(t: number, k: string, occ: number, rentFactor?: Num, cost?: Num): void {
    if (this.owns) return;
    const f = rentFactor ? this.h.sampleAt(rentFactor, `${k}:rent`, occ) : 1;
    this.startLease(t, f);
    this.h.oneOff('moving', k, -(cost ? this.h.sampleAt(cost, `${k}:cost`, occ) : this.h.sampleAt(this.cfg.movingCost, 'housing.moving.move', occ)));
  }

  /** Next month's scheduled loan payments (for the setup preview). */
  nextPayments(): number { let s = 0; for (const l of this.loans) s += nextPayment(l); return s; }
}

/** First-month payment of a fresh purchase at t = 0 prices, for setup screens and copy. */
export function purchasePreview(cfg: HousingConfig, price: number, dpPct: number) {
  const loan = Math.max(0, price * (1 - dpPct));
  const pf = Math.min(cfg.providentMax.value, loan);
  const com = loan - pf;
  const a = pf > 0 ? newLoan('p', 'provident', cfg.method, pf, cfg.providentRate, cfg.termMonths) : null;
  const b = com > 0 ? newLoan('c', 'commercial', cfg.method, com, cfg.lpr5y + cfg.commercialSpreadBp / 10000, cfg.termMonths) : null;
  const payment = (a ? nextPayment(a) : 0) + (b ? nextPayment(b) : 0);
  const upfront = price * (dpPct + cfg.deedTaxPct + cfg.buyAgentPct) + cfg.renovation.value + cfg.movingCost.value;
  return { loan, provident: pf, commercial: com, payment, upfront };
}
