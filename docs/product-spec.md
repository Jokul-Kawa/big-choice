> **ARCHIVED / SUPERSEDED (v0.1)** — This initial spec is kept for historical reference only. The authoritative master design document is [`docs/product-manual-v2.md`](./product-manual-v2.md) (see also [`CLAUDE.md`](../CLAUDE.md)).

# Major Decision Simulator: Product Spec

Version 0.1 · 2026-11-17

---

## 1. Overview

Major Decision Simulator is a web-based "life sand table". A user describes a big decision. Each option then plays out month by month as a small parallel world, so the user can compare money, time, risk and emotional cost before committing.

**Problem.** People compare big choices on a single number (salary, price) plus gut feeling. They miss hidden costs such as commute hours, stress, opportunity cost and tail risk. Nobody can picture how a choice compounds over 3 to 5 years.

**Positioning.** A decision-support tool with game polish. The simulation and its numbers are the product. The game layer makes them vivid and easy to remember. It is not financial advice.

**Target users.**

- People weighing a job change, buy vs. rent, a car, a large purchase, further study or a move to another city
- First market: mainland China, ages 25 to 40, salaried, CNY
- Later: couples and families deciding together

**Design principles.**

1. **Every visual reflects a number.** Nothing is decorative randomness: weather, coins and lights all map to simulation state.
2. **Explainable over clever.** Every result traces back to the inputs that caused it.
3. **AI assists, the engine decides.** The LLM fills in variables and writes text. It never produces the numbers.
4. **Honest uncertainty.** Ranges and risk rolls show what could happen, not one falsely precise answer.
5. **Private by default.** Scenario data stays on the device unless the user opts into AI.

---

## 2. Key decisions

| # | Topic | Decision | Consequence |
|---|---|---|---|
| 1 | Platform | Web first, mobile later | Responsive React SPA; layout designed mobile-ready; PWA later |
| 2 | Tone | Tool + game polish | Analysis is always one tap away; game visuals never hide data |
| 3 | Emotional cost | Guided questionnaire, then editable scores | AI or a template generates questions; answers map to scores the user can tweak |
| 4 | Time valuation | Optional conversion | Time is always shown in hours or days of life; a toggle prices it at an hourly rate |
| 5 | Localization | Generic engine + China (CNY) defaults | Commercial, provident-fund and combined loans; equal-payment and equal-principal repayment; social insurance and income tax estimates |
| 6 | AI | From day one | Needs a backend proxy, a consent step, a manual fallback and structured JSON output |

---

## 3. Core loop and screens

**Core loop:** Describe → Review → Emotion check → Simulate → Watch → Compare → Adjust → (replay)

| # | Screen | Purpose | Input | Output |
|---|---|---|---|---|
| 0 | Home | Start or resume | — | Scenario list, "New decision" button |
| 1 | Describe | Capture the situation | Free-text chat with the AI, or pick a template | Draft scenario JSON |
| 2 | Review | Make variables trustworthy | Edit variable cards per option | Confirmed scenario |
| 3 | Emotion check | Quantify feelings | 5–8 guided questions per option | Emotion items with scores |
| 4 | Sand table | The game screen | Play, pause, speed, scrub | Animated parallel worlds, event cards |
| 5 | Results | Decide | Priority weights | Scores, ranking, endings, AI summary |
| 6 | What-if | Explore sensitivity | Sliders on key variables | Instant re-simulation, delta view |
| 7 | Report | Keep or share | — | Ending posters, PDF/image, JSON export |

**Screen details.**

- **Describe.**
  - The AI asks at most 5 follow-up questions, then produces the draft.
  - A "Skip AI, fill manually" link is always visible.
  - Templates pre-fill defaults even when the AI is used.
- **Review.**
  - Each option is a column. Variables are grouped as cards: Income, Expenses, Time, Risks, Assets/Loans.
  - Values the AI inferred rather than heard from the user are marked "assumed" in amber. The user must confirm or edit them before simulating.
- **Emotion check.**
  - Questions are concrete, e.g. "A 90-minute commute each way. How would that feel after 3 months?" with a 5-point scale.
  - Each answer maps to a score from −10 to +10 and an adaptation rate. The resulting values are editable.
- **Sand table.** See section 9.
- **Results.**
  - Weight sliders for Money, Time, Risk and Emotion, summing to 100%.
  - The ranking updates live as the weights change.
  - Each option gets an ending card.
  - The AI writes a 150–250 word trade-off summary, with sentences citing specific numbers.
- **What-if.**
  - Shows the 5 most sensitive variables (from the sensitivity analysis) as sliders.
  - Re-simulation must take under 200 ms.

---

## 4. Variable system

### 4.1 Categories

| Category | Fields | Examples |
|---|---|---|
| Income | amount, frequency (monthly/yearly/once), start, end, growthRate/yr, taxable | Salary, year-end bonus, side income, rent received |
| Expense | amount, frequency, start, end, growthRate/yr, kind (fixed/variable) | Rent, living costs, insurance, fuel, tuition |
| Time | hoursPerWeek, start, end, kind (work/commute/chore/learning) | Commute, overtime, home maintenance, study |
| Risk | probPerYear, impact {cash once, cash monthly, hours/week, emotion}, durationMonths, chain[] | Layoff, rate rise, illness, accident, price drop |
| Emotion | score (−10..+10), adaptationHalfLifeMonths, tag | Stress, pride, family time, security, autonomy |
| Asset / Loan | value, appreciation/yr, liquidity; loan principal, rate, years, method | Apartment, car, commercial loan, provident-fund loan |

### 4.2 Value types

- **Fixed:** a single number.
- **Range (V1):** min, likely and max, sampled from a triangular distribution in Monte Carlo runs.
- Every value carries a `source` of `user`, `ai_assumed`, `template` or `derived`. The UI shows the source.

### 4.3 Timing and links

- `start` and `end` are given in months from the decision date. Leaving `end` empty means it runs to the horizon.
- Risks can chain. For example, a layoff sets salary to 0 for its duration and adds a "job search" time item of 15 h/week.
- One-off cash items (down payment, moving cost, signing bonus) use `frequency: once` at `start`.

### 4.4 Templates (MVP)

**Job change** (options: Stay vs. Offer)

- Salary (after tax, estimated from the gross via the CN tax helper)
- Raise %/yr and bonus months
- Commute h/week, overtime h/week
- Layoff risk %/yr, growth path (a step raise at month N)
- Probation risk: risk of failing probation within the first 6 months
- Default emotion questions: stress, learning, team, commute, security

**Buy vs. rent** (options: Rent vs. Buy)

- Rent: rent, annual rent increase, moving risk (landlord sells)
- Buy:
  - Price and down payment %
  - Loan mix: commercial at LPR + spread, provident fund at its rate
  - Term, repayment method
  - Deed tax and agent fee as one-off costs
  - Property-management fee, maintenance as % of value per year
  - Appreciation %/yr
- Opportunity cost: the return on the down payment had it been invested (default 2.5%/yr)

**Custom:** an empty scenario with any items.

### 4.5 China helpers (generic engine, CN config)

- **Income tax:** annual cumulative withholding with the 3%–45% brackets and the ¥60,000/yr basic deduction. Special additional deductions are user-editable.
- **Social insurance and housing fund:** employee share as % of the contribution base. Defaults are editable per city.
- **Loans:** commercial, provident fund, or combined; equal payment or equal principal; prepayment as a one-off event.
- Locale is config, not code: `locales/cn.json` holds rates, brackets and defaults.

---

## 5. Simulation engine

### 5.1 Monthly step order (per option, per run)

For month `t = 1..H`:

1. **Activate or expire items** whose start/end window includes `t`.
2. **Income:** sum the active income, applying growth `(1+g)^(years elapsed)` and tax where taxable.
3. **Expenses:** sum the active expenses, applying their growth.
4. **Loans:** compute this month's payment and the interest/principal split; reduce the balance.
5. **Assets:** `value *= (1 + appreciation)^(1/12)`.
6. **Risk roll:** for each risk not already active, trigger if `rand() < 1 - (1 - p)^(1/12)`. A hit creates an event card and applies its impact for `durationMonths`. Chained risks are rolled when their parent fires.
7. **Events:** apply effects from active events (cash, hours, emotion shock).
8. **Cash:** `cash += income - expenses - loanPayment + eventCash`.
9. **Time:** `freeHoursPerWeek = 168 - sleep(56) - work - commute - chores - learning - eventHours`.
10. **Emotion:** see 5.3.
11. **Derived state:** net worth, runway months, life stats (section 6).
12. **Checks:** milestones and warnings (5.4). Record the month's state.

### 5.2 Formulas

Equal-payment monthly mortgage payment, where P = principal, r = annual rate / 12, n = months:

```
M = P · r · (1+r)^n / ((1+r)^n − 1)
```

Equal-principal payment in month k:

```
M_k = P/n + (P − (k−1)·P/n) · r
```

Net worth and runway:

```
netWorth  = cash + Σ assetValue − Σ loanBalance
runway    = cash / max(monthlyExpenses + loanPayment, 1)      // months
```

Optional time value (decision 4):

```
hourlyValue = afterTaxMonthlyIncome / (workHoursPerWeek · 4.33)   // user-editable
timeCostCNY = lostHoursPerWeek · 4.33 · hourlyValue
```

This is shown as a separate "money-equivalent" line. It is never mixed into cash.

### 5.3 Emotion model

Each emotion item decays toward 0 as the user adapts (hedonic adaptation):

```
itemEffect(t) = score · 0.5^((t − start) / halfLife)
```

Event shocks fade faster, with a default half-life of 2 months. The monthly emotion index is:

```
mood(t) = baseline + Σ itemEffect(t) + Σ shockEffect(t) − stressFromLowFreeTime(t) − stressFromLowRunway(t)
```

- `stressFromLowFreeTime`: −1 per 5 h/week below 20 free h/week.
- `stressFromLowRunway`: −2 when runway is under 3 months.
- The result is clamped to −10..+10.

Feedback loops make the world feel alive and stay explainable: money trouble and lack of time both hurt mood.

### 5.4 Milestones and warnings

| Type | Rule | Shown as |
|---|---|---|
| Milestone | Savings cross +¥100k steps | Confetti + card |
| Milestone | Break-even month: cumulative advantage vs. the baseline option turns positive | Flag on both timelines |
| Milestone | Loan paid off / emergency fund rebuilt to 6 months | Card |
| Warning | Runway < 3 months | Red edge glow |
| Warning | Mood < −5 for 3+ consecutive months | "Burnout risk" card, rain |
| Failure | Cash < 0 | Run marked "crisis"; the sim continues with debt at 18%/yr |

### 5.5 Runs

- **MVP:**
  - One deterministic "most likely" path using a seeded RNG, so the same seed gives the same story.
  - A "Reroll fate" button changes the seed.
- **V1:** Monte Carlo with 1,000 runs per option in a Web Worker. Outputs:
  - P10/P50/P90 bands
  - Probability of each warning and failure
  - The "typical" run (the closest to P50 net worth) used for the animated playback

---

## 6. Life stats, scoring, endings

### 6.1 Life stats (0–100, shown as bars)

| Stat | Formula (clamped 0–100) |
|---|---|
| Wealth | `50 + 50 · tanh((netWorth − startNetWorth) / scale)`, where scale = 12 × starting monthly expenses |
| Time | `freeHoursPerWeek / 50 · 100` |
| Mood | `(mood + 10) · 5` |
| Security | `min(runway, 12) / 12 · 70 + (1 − activeRiskExposure) · 30` |

### 6.2 Score

Each dimension's end-of-horizon value (V1: the P50 average) is normalized across the options to 0–100.

```
score = wMoney·Wealth + wTime·Time + wRisk·Security + wEmotion·Mood    // weights sum to 1
```

**Regret (V1):** the share of runs where this option ends with a lower score than the best alternative in the same run.

### 6.3 Endings (rule-based, evaluated in order)

| Ending | Rule |
|---|---|
| Crisis Survivor | A failure state happened but cash recovered > 0 by the end |
| Golden Cage | Wealth ≥ 70 and Mood ≤ 40 |
| Bold Bet Paid Off | The highest risk exposure among the options and the highest final Wealth |
| Burnout Road | Burnout warning ≥ 6 months total |
| Time Rich | Time ≥ 70 and Wealth ≥ 45 |
| Steady Harbor | All stats ≥ 50 |
| Treading Water | Fallback |

Each ending has a title, a one-line description and 3 key numbers. It renders as a poster card.

---

## 7. Event card catalog (MVP)

| Event | Template | Prob/yr default | Effect | Duration |
|---|---|---|---|---|
| Layoff wave | Job | Stay 5%, Offer 12% | Salary → 0; +15 h/wk job search; mood shock −4 | 3–6 mo |
| Failed probation | Job (Offer) | 8% (months 1–6 only) | Same as layoff | 3 mo |
| Promotion | Job | 10% | Salary +15% permanently; mood +3 | permanent |
| Year-end bonus surprise | Job | 20% | +1 month salary once; mood +2 | once |
| Health scare | All | 4% | −¥15k once; −5 h/wk; mood −3 | 2 mo |
| Rent hike | Rent | 30% | Rent +8% | permanent |
| Landlord sells | Rent | 8% | −¥8k moving; +10 h once; mood −2 | 1 mo |
| Rate change (LPR) | Buy | 25% | Payment recomputed at ±0.25% | permanent |
| Major repair | Buy/Car | 10% | −¥20k once; mood −1 | once |
| Property value dip | Buy | 15% | Asset −8% | once |
| Family need | All | 6% | −¥30k once; mood −2 | once |

**Card presentation.**

- Icon, title, a one-sentence story and an effect line (e.g. "−¥18,000/mo for 4 months").
- The card flips in on the affected world, which shakes or dims for about 600 ms.
- Positive cards get a gold border; negative cards get a red border.

---

## 8. AI integration

### 8.1 Roles

| Role | Input | Output | Model tier |
|---|---|---|---|
| Extractor | Chat transcript + template | Scenario JSON (schema-validated), with an `assumed[]` list | Mid |
| Interviewer | Partial scenario | ≤ 5 follow-up questions on missing high-impact fields | Small |
| Emotion questioner | Option descriptions | 5–8 concrete questions + an answer→score mapping | Small |
| Narrator | Simulation summary (numbers only) | Trade-off summary that cites the numbers; ending flavor text | Mid |

### 8.2 Rules

- Output is JSON only and must match `scenario.schema.json`. Invalid output is retried once, then the user falls back to manual entry.
- The AI never computes results. The Narrator receives the computed numbers and must quote them, not invent new ones.
- Any field the user did not state explicitly goes in `assumed[]` and is shown in amber on the Review screen.

### 8.3 Privacy and compliance

- On first use, a consent dialog explains what is sent. "Manual mode" never calls the AI.
- The server proxy does not log prompt bodies by default; it only keeps usage counters.
- A provider-agnostic interface (`AIProvider.complete(messages, schema)`) lets the product choose a provider that is reachable and compliant for mainland users.

### 8.4 Cost control

- Use the small model for interviewing and questions.
- Cache the narration by scenario hash.
- Rate limit: 30 AI calls per user per day.

---

## 9. Visual and game design

### 9.1 Concept: Parallel Worlds

- Each option is a small isometric diorama. The worlds sit side by side on desktop and stack vertically on phones.
- All worlds share one clock: month 0 → horizon.
- Each option has one accent color, used in its world, chart lines, cards and poster.

### 9.2 World-state mapping (every visual = a number)

| Visual | Driven by |
|---|---|
| Home type (rented flat / owned apartment) | Housing option |
| Office building + commute path length | Commute h/week |
| Coin pile height | Cash (log scale) |
| Sky tint, day ↔ dusk | Free hours/week |
| Weather: sun / cloud / rain | Mood (> 2 / −2..2 / < −2) |
| Lit windows in the office at night | Overtime h/week |
| Small car | Car owned |
| Red edge glow | Runway < 3 months |
| Gold sparkle | Milestone this month |

### 9.3 HUD

- Four life-stat bars per world (Wealth, Time, Mood, Security) that animate between months.
- Month counter.
- Cash and net-worth readout with a ¥ formatter (e.g. ¥1.25M, ¥86.4k).

### 9.4 Playback

- Play/pause, 1× / 2× / 4× (1× = 1 month per 0.8 s), a scrubber to drag to any month, and "Reroll fate".
- An event pauses playback for 1.2 s at 1×, so the card can be read, then playback continues.
- At the horizon: the ending posters slide in.

### 9.5 Analysis drawer

- Slides up from the bottom. Tabs: Net worth, Free time, Mood, Cash flow.
- One line per world in its accent color. Events are marked as dots. A vertical line follows the current month.
- The drawer is the proof behind the theater: it is always accessible and never more than one tap away.

### 9.6 Style

- Warm, flat isometric shapes with soft board-game colors. No childish mascots.
- Light and dark themes.
- System or Inter typeface; tabular numbers for money.
- Motion is purposeful: easing ≤ 400 ms, honoring `prefers-reduced-motion`.

---

## 10. Data model, architecture, release plan

### 10.1 Data model (TypeScript)

```ts
type Source = 'user' | 'ai_assumed' | 'template' | 'derived';
type Num = { value: number; min?: number; max?: number; source: Source };

interface Scenario {
  id: string; title: string; template: 'job' | 'buy_rent' | 'car' | 'custom';
  locale: 'cn'; currency: 'CNY'; horizonMonths: number; seed: number;
  baseline: { savings: Num; monthlyExpenses: Num; sleepHours: number; moodBaseline: number };
  weights: { money: number; time: number; risk: number; emotion: number };
  options: Option[];
}

interface Option {
  id: string; name: string; color: string;
  incomes: CashItem[]; expenses: CashItem[]; timeItems: TimeItem[];
  risks: Risk[]; emotions: EmotionItem[]; assets: Asset[]; loans: Loan[];
}

interface CashItem { name: string; amount: Num; frequency: 'monthly'|'yearly'|'once';
  start: number; end?: number; growthRate?: number; taxable?: boolean }
interface TimeItem { name: string; hoursPerWeek: Num; kind: 'work'|'commute'|'chore'|'learning'; start: number; end?: number }
interface Risk { id: string; name: string; probPerYear: Num; window?: [number, number];
  impact: { cashOnce?: number; cashMonthly?: number; incomeMultiplier?: number;
            hoursPerWeek?: number; moodShock?: number; assetPct?: number };
  durationMonths: number; chain?: string[] }
interface EmotionItem { name: string; score: Num; halfLifeMonths: number; tag: string }
interface Asset { name: string; value: Num; appreciation: Num; liquidity: 'high'|'low' }
interface Loan { name: string; principal: Num; annualRate: Num; years: number;
  method: 'equal_payment'|'equal_principal'; kind: 'commercial'|'provident' }

interface MonthState { t: number; cash: number; netWorth: number; income: number; outflow: number;
  freeHours: number; mood: number; runway: number;
  stats: { wealth: number; time: number; mood: number; security: number };
  events: string[]; milestones: string[]; warnings: string[] }
```

### 10.2 Architecture

- **Frontend:** React + TypeScript + Vite.
  - State: Zustand.
  - Charts: ECharts.
  - Dioramas: SVG components, with PixiJS considered if performance needs it.
  - Persistence: IndexedDB.
- **Engine:** a pure TypeScript package (`/engine`) with no UI dependencies, unit-tested, run in a Web Worker.
- **Backend:** a thin Node service (`/server`): the AI proxy, schema validation, rate limiting and the provider adapter. No user database in the MVP.
- **Repository layout:** `/app`, `/engine`, `/server`, `/locales`, `/docs`, `/prototype`.

### 10.3 Release plan

| Phase | Scope | Exit criteria |
|---|---|---|
| Prototype | Static sand table with sample data (this repo's `/prototype`) | The playback feels right and the visual mapping reads clearly |
| MVP | Job + buy/rent templates, AI describe/review, emotion check, deterministic engine with seeded risks, sand table, results, local save | 10 test users finish a full decision in < 15 min; the engine passes the formula unit tests |
| V1 | Ranges + Monte Carlo, P10–P90 bands, sensitivity, What-if sliders, regret | 1,000 runs × 3 options run in < 1 s |
| V2 | Mid-run decision points, more templates (car, study, relocation), richer endings | — |
| V3 | Couples mode, accounts + sync, mobile app | — |

### 10.4 Open risks

- **False precision:** users may treat the output as a prediction. Mitigation: show ranges and "assumed" tags, plus a disclaimer.
- **Emotion scores feel arbitrary.** Mitigation: guided questions and visible adaptation curves.
- **LLM availability and compliance in mainland China.** Mitigation: a provider-agnostic adapter and the manual mode.
- **Tax and loan rules change.** Mitigation: rules live in locale config with a version date.
