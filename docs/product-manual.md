> **ARCHIVED / SUPERSEDED (v1.0)** — This document is kept unchanged for historical reference only. The authoritative master design document is [`docs/product-manual-v2.md`](./product-manual-v2.md) (see also [`CLAUDE.md`](../CLAUDE.md)). v1.0 startup compliance (备案/登记/ICP), pricing, and marketing sections do **not** apply.

# Major Decision Simulator (人生沙盘): Product Manual

## 0. Document info

| Field | Value |
|---|---|
| Document | Product manual / product design document (master) |
| Version | 1.0 draft |
| Date | 2026-11-17 |
| Status | **For review.** The simulation model (section 6) is next up for review before the engine build starts |
| Supersedes | `docs/product-spec.md` v0.1 (kept unchanged for reference) |
| Inputs | Spec v0.1; prototype `prototype/sand-table.html`; 5 research notes (below); report `reports/Decision simulation market research.md` |
| Currency and locale | CNY, mainland China defaults; the engine itself is locale-agnostic |

**Research citation keys used in this document.** All files are in `research_notes/Decision simulation market research/`.

| Key | File | Covers |
|---|---|---|
| [R-games] | `choice_driven_life_games.md` | BitLife, Reigns, Papers Please, Frostpunk, Telltale, SPENT; weight and legibility patterns |
| [R-sims] | `sandbox_and_serious_sims.md` | Cities: Skylines overlays, Victoria 3 data viz, RimWorld storytellers, Into the Breach, war games, financial-literacy games |
| [R-plan] | `life_planning_software.md` | ProjectionLab, Boldin, Monarch, AI planners; pricing benchmarks |
| [R-ai] | `decision_tools_and_ai.md` | Uncertainty communication, MIT Future You, LLM advice, sycophancy, behavioural science |
| [R-cn] | `china_market.md` | 人生重开模拟器, 2026 H5 sims, channels, CAC rules, LPR / 公积金 / down payment |

**Conventions.** "(to verify)" marks a fact or default not confirmed against a primary source. "Assumption" marks a modelling default chosen by us and shown as such in the product. Money is CNY. `t` is the month index, starting at 1. Percentages are annual unless stated otherwise.

---

## Executive summary

**What it is.** A web "life sand table" (人生沙盘). A user describes a big decision, such as a job offer or buying vs renting. Each option plays out month by month as a small parallel world, and the user compares money, time, risk and emotional cost before committing. The engine produces every number. AI helps with input and writes narration, but never computes.

**Why now and why us.** Research shows a clear gap [R-plan §Q4, R-ai §3, R-cn §1]:
- Deep planners (ProjectionLab, Boldin) are retirement-centric and money-only.
- Single-purpose calculators (mortgage, 个税, rent-vs-buy) are deterministic and fragmented.
- The 2025–26 wave of "AI life simulators" is narrative-first, with opaque or invented probabilities and an observed optimism bias.
- In China, nothing integrates cash flow, tax, 公积金 and combined loans, time, risk events and emotion into side-by-side timelines.

**The bet.** Trustworthy numbers plus a memorable, shareable presentation:
1. **Parallel worlds, at least two.** Seeing two futures led to more reconsideration (about 34% vs 11% for control) than seeing one, and a single vivid future steers people toward it [R-ai §4].
2. **Honest uncertainty.** Every run is a Monte Carlo ensemble (500 runs per option in MVP). Fan charts and "x of 100 futures" framing replace verbal hedges, and the animation plays a *typical* run, not a lucky one [R-ai §2, R-games §4].
3. **Legible causality.** Each world has an itemised monthly ledger, a "Why did this happen?" trace on every number and card, and base-rate labels on event cards [R-games §2–3, R-sims §1].
4. **Game polish that never hides data.** An isometric diorama, a synced timeline scrubber across worlds, four gauges with danger zones, event cards, a stress-test round and ending posters [R-sims §2, §6].
5. **AI that does not flatter.** The AI extracts inputs, asks questions and narrates. It must cite engine numbers, present trade-offs on both sides, and never recommend [R-ai §4].
6. **China-ready.** Defaults use CNY, cumulative 个税 withholding, 五险一金, commercial / 公积金 / 组合贷 loans, and LPR 3.5% / 公积金 2.6% as of Nov 2026. A filed domestic model is called via API (登记), AI content is labelled, and the product makes no financial-product recommendations [R-cn §3, §5].

**MVP (decision-ready scope).**
- Job-change, buy-vs-rent and custom templates.
- AI-assisted or manual input, a Review screen with "assumed" flags and impact previews, and an emotion check.
- A deterministic-per-seed engine with a 500-run Monte Carlo per option.
- The sand table with scrubber, cards, ledger and "why" trace, plus a stress test.
- Results with weights, a tie band, regret and endings.
- Share posters and local save.
- Free. Monetization (a per-decision pass) starts in V1, after a fake-door price test.

**Success criteria for the MVP.**
- 30 test users finish a decision in a median of 15 minutes or less.
- At least 70% answer a "how many of 100 futures…" comprehension check correctly.
- 100% of AI narration sentences pass the number-citation validator.
- The engine matches reference calculators to within ±¥1.

**Biggest risks.**
- Users treating output as a forecast (false precision).
- The China compliance stack (登记, labelling, PIPL, ICP, the 2026 financial-marketing rules). This needs legal review.
- Viral spikes with no retention.

Mitigations are covered in sections 11 and 12.

---

## 1. Vision, positioning, users, jobs-to-be-done

### 1.1 Vision

> Before you make a big life choice, live it a few hundred times.

People compare big options on one headline number (salary, price) plus gut feeling. They miss commute hours, stress, tax, opportunity cost and tail risk, and they cannot picture how a choice compounds over 3 to 10 years. We turn a decision into parallel worlds that the user can watch, question and stress-test.

### 1.2 Positioning statement

For **25–40-year-old salaried people in mainland China** facing a **big, rare decision** (a job offer, buy vs rent, relocation, a car, further study), **Major Decision Simulator** is a **decision sand table** that **simulates each option month by month as a parallel world, with money, time, risk and emotional cost and honest uncertainty**. Unlike **mortgage and tax calculators** (one slice, one number), **retirement planners** (money only, years of setup) and **AI life-simulator chatbots** (stories with invented odds), it **runs a transparent, editable engine whose every result can be traced to an input, and uses AI only to help you describe the decision and explain the results**.

**What it is not:** financial advice, a product recommender, a fortune teller, or a 记账 (bookkeeping) app.

### 1.3 Target users

| Segment | Release | Notes |
|---|---|---|
| Salaried 25–40, tier-1/2 cities, facing a job or housing decision | MVP | Primary. High decision anxiety, heavy users of AI assistants (豆包 382M MAU, June 2026) [R-cn §4] |
| Couples deciding together (buy vs rent, relocation, child) | V3 (read-only partner share in V1) | Mirrors the "alignment" value of war games [R-sims §4] |
| Students (考研 / 考公 / first offer) | V2 templates | High virality but lower willingness to pay |
| Career coaches, HR benefits (B2B2C) | Post-V2 | Avoid mortgage or loan lead-gen (trust conflict and 2026 marketing rules) [R-plan §Q5, R-cn §3] |

### 1.4 Personas (China-based, concrete numbers)

**P1. 林悦 Lin Yue: "the offer"** (job-change template, MVP)

| Field | Value |
|---|---|
| Profile | 28, single, Hangzhou, product operations at a mid-size internet company |
| Now (World A, Stay) | Gross ¥24,000/mo × 14 months; 45 h/week; 25-min commute each way (≈4 h/week); raises ≈3%/yr |
| Offer (World B) | 大厂 in 滨江: gross ¥30,000/mo × 15 months; ≈55 h/week; 90-min commute each way (15 h/week); probation 6 months |
| Money | Savings ¥180,000; rent ¥3,800/mo; living costs ¥8,500/mo; no debt |
| Feelings | Excited by learning and the 大厂 brand; scared of 35岁危机, layoffs and the commute |
| Leaning | Toward the offer, about 65/35 |
| What she needs | "Is +25% gross worth 11 more commute hours and higher layoff risk? What does year 3 look like if I'm laid off?" |
| Success | She can say in one sentence what she trades and in how many of 100 futures it goes badly |

**P2. 陈涛 Chen Tao & 周敏 Zhou Min: "buy before it's too late, or keep renting?"** (buy-vs-rent template, MVP)

| Field | Value |
|---|---|
| Profile | 32 / 31, married, no kids yet (planning one in about 2 years), Chengdu |
| Income | Household gross ¥30,000/mo; both pay 公积金 at 7% + 7% employer |
| Money | Savings ¥550,000; parents offer ¥200,000 (gift); rent ¥3,500/mo for 89 ㎡ |
| Option B (Buy) | New flat, 110 ㎡, ¥2,200,000. 20% down payment = ¥440,000; deed tax ≈1% = ¥22,000 (to verify); renovation ¥150,000. Cash needed ≈ ¥612,000 |
| Loan | 组合贷: 公积金 ¥1,000,000 at 2.6% plus commercial ¥760,000 at 3.5%, 30 years, equal payment → ¥4,003 + ¥3,413 = **¥7,416/mo** |
| Fear | "Prices are still falling (tier-2 second-hand −5.1% YoY in July 2026) [R-cn §4]. What if we buy and it drops another 15%?" |
| Success | They see the 10-year net-worth fan for both worlds, the months where buying is cash-tight, and the stress-test outcome |

**P3. 赵磊 Zhao Lei: "go home?"** (Custom in MVP; relocation template in V2)

| Field | Value |
|---|---|
| Profile | 35, single, Shenzhen, backend engineer at a 大厂; parents in Changsha are ageing |
| Now | Gross ¥48,000/mo × 16; rent ¥6,500/mo; 60 h/week; perceived layoff risk high |
| Option B | Changsha offer, gross ¥24,000/mo × 13, 44 h/week; rent ¥2,500 or buy near parents later |
| Money | Savings ¥900,000 |
| Fear | "Halving my salary feels like failure. But I barely see my parents, and I might be laid off anyway." |
| Success | The comparison shows what he gives up in ¥ and what he gains in free hours, family time and security, with his own weights |

### 1.5 Jobs-to-be-done

| # | When… | I want to… | So that… |
|---|---|---|---|
| J1 | I face a big choice with a scary headline number | see each option's full cost (tax, commute, interest, risk) over years | I don't decide on salary or price alone |
| J2 | I can't tell how likely bad things are | see how often things go wrong across many futures, and what happens then | I know my downside and whether I can survive it |
| J3 | I have feelings I can't quantify | turn them into scores I can edit, with realistic adaptation | emotion counts, without being overstated (impact bias) |
| J4 | Someone else's numbers don't fit me | change any assumption and instantly see the effect | I trust the result because it's mine |
| J5 | I need to explain the choice to a partner or parents | share a clear, attractive comparison | we discuss trade-offs, not opinions |
| J6 | I've already decided | sanity-check the downside and build a buffer plan | I commit with confidence (self-efficacy, the largest effect of simulation games, d≈0.52 [R-sims §3]) |

---

## 2. Competitive positioning (summary)

Full landscape: `reports/Decision simulation market research.md`. In short:

```
                     CHOICE-CENTRIC (job / home / move)
                                 ▲
     AI life-sim apps            │          ★ Major Decision Simulator
     (shouldi.io, OMEGA,         │            engine + worlds + emotion
      Whif, 人生重开-style H5)    │            + MC + AI narrator
                                 │
  NARRATIVE ◄────────────────────┼────────────────────► QUANTITATIVE ENGINE
                                 │
     BitLife / Reigns            │          Rent-vs-buy & 房贷/个税 calculators
     (game, fictional)           │          ProjectionLab / Boldin / Monarch
                                 │          (retirement, money only)
                                 ▼
                     LONG-HORIZON FINANCE / RETIREMENT
```

| Alternative | Strength | Gap we fill | Source |
|---|---|---|---|
| ProjectionLab, Boldin, MaxiFi | Monte Carlo, tax depth, plan compare | Retirement-centric, money-only, steep setup | [R-plan §Q1–Q4] |
| Monarch Forecasting | Drag-to-adjust life events | Deliberately no probabilities; no time or emotion | [R-plan §Q1] |
| AI life simulators (shouldi.io, OMEGA, Whif) | "Simulate my life" appeal | No disclosed method; optimistic LLM numbers | [R-ai §3, R-plan §Q2] |
| China calculators and apps (房贷计算器, 个税 App, OfferShow, 记账) | Accurate single slice | Fragmented; no timelines, no risk, no emotion | [R-cn §1] |
| China viral sims (人生重开模拟器, 互联网大厂模拟器) | Shareability, satire | Fictional; not about *your* numbers | [R-cn §1] |
| General chatbots (豆包, DeepSeek, ChatGPT) | Free, conversational | Prose, sycophancy, no model | [R-ai §4, R-cn §4] |

**The gap:** no product combines (a) choice-centric framing, (b) side-by-side worlds with uncertainty bands, (c) discrete base-rated risk events, (d) time and emotional cost, and (e) AI-assisted input grounded in a real engine [R-plan §Q4].

---

## 3. Product principles

1. **Every visual reflects a number.** Weather, coins, lights and cracks map to simulation state, and tapping any visual shows its number. (v0.1, kept.)
2. **Explainable over clever.** Every number has a "Why?" that traces to inputs, rolls and formulas. Endings are computed from the user's inputs, never scripted [R-games §3].
3. **AI assists, the engine decides.** The LLM never produces a number that is shown as a result. Narration may only quote engine facts, which a validator checks.
4. **Honest uncertainty by default.** Show ranges, fan charts and "x of 100 futures". Never present a single lucky timeline as *the* future. Close calls are labelled "too close to call" [R-ai §2, R-games §4].
5. **Show both worlds, never one.** A minimum of two options; the "stay / do nothing" option is a real world with its own risks [R-ai §4–5].
6. **Don't moralise, don't rig.** No forced failure and no preachy factoids. Users can see and edit every assumption [R-games §1 (SPENT)].
7. **Calm, not alarming.** Red and green are reserved for structural good and bad. A planned deficit (such as the down-payment month) is neutral [R-sims §1 (Victoria 3)].
8. **Never paywall accuracy or control over randomness.** The full engine, Monte Carlo, assumption editing, risk transparency and the stress test are always free [R-games §5].
9. **Private by default.** Scenarios live on the device. AI is opt-in with explicit consent, and manual mode never calls the network.
10. **Humour in microcopy only.** The product can be relatable and lightly satirical (分享友好), but numbers and risks are never trivialised [R-games §5, R-cn §1].

---

## 4. Feature overview and scope by release

### 4.1 Feature map

| Area | Feature | MVP | V1 | V2 | V3 |
|---|---|:-:|:-:|:-:|:-:|
| Input | Templates: Job change, Buy vs Rent, Custom | ● | | | |
| Input | Templates: Car, 考研/further study, Relocation, 裸辞/sabbatical, 考公 | | | ● | |
| Input | AI describe (Extractor + Interviewer), manual mode | ● | | | |
| Input | Document import (offer letter or listing screenshot via OCR + AI) | | ● | | |
| Review | Variable cards, "assumed" flags, sanity warnings | ● | | | |
| Review | Impact preview (delta chips on gauges before committing an edit) | ● | | | |
| Review | Ranges (min / likely / max) on template-flagged fields | ● | | | |
| Review | Ranges on any field | | ● | | |
| Emotion | Guided questionnaire → editable scores, adaptation curves | ● | | | |
| Engine | Monthly engine, CN tax / 五险一金 / loans (commercial, 公积金, 组合贷; equal payment and equal principal; prepayment) | ● | | | |
| Engine | Monte Carlo 500 runs/option, typical-run selection, common random numbers | ● | | | |
| Engine | Monte Carlo 1,000 runs, sensitivity (tornado) | | ● | | |
| Engine | 公积金 offset against mortgage (冲还贷) | | ● | | |
| Engine | Mid-run decision points; fork a new world from any month | | | ● | |
| Sand table | Parallel-world dioramas, 4 gauges, synced scrubber, event cards with base-rate back | ● | | | |
| Sand table | Itemised ledger and "Why?" trace | ● | | | |
| Sand table | Fan chart, sample-path animation (20 futures), "show a hard future" | ● | | | |
| Sand table | Stress-test round (deterministic adverse scenario) | ● | | | |
| Sand table | Lens overlays (Money, Time, Mood, Risk) | | ● | | |
| Sand table | Quantile dotplot view | | ● | | |
| Results | Weights, scores with tie band, regret, endings, AI narration with citations | ● | | | |
| Results | Debrief "what drove the difference" (additive decomposition) | ● | | | |
| Results | Challenger (steelman the other option) and Third-option proposer | | ● | | |
| Results | Pairwise weight elicitation (5 questions, PAPRIKA-style) | | ● | | |
| What-if | Sliders on the top-5 sensitive variables, <200 ms re-sim | | ● | | |
| Share | Poster PNG (3:4, 9:16) with "hide amounts"; JSON export/import | ● | | | |
| Share | PDF report; read-only partner link | | ● | | |
| Share | Anonymous "people in your situation" comparison (k ≥ 200) | | | ● | |
| Platform | Responsive H5 web, IndexedDB, light/dark, a11y | ● | | | |
| Platform | Phone login + optional cloud save; payments (Decision Pass) | | ● | | |
| Platform | WeChat mini-program | | | ● | |
| Platform | Couples mode (two people's weights, merged view); native mobile app | | | | ● |
| Settings | Time→money toggle (optional) | ● | | | |

### 4.2 MVP in / out

**In:**
- Everything marked ● under MVP in the table above.
- AI with a CN-filed provider, consent, AI-content labels, a citation validator and a template fallback.
- Locale `cn` config versioned with an "as of 2026-11" stamp.
- No accounts and no payments. A fake-door price test ("Unlock Decision Pass ¥19.9", which leads to a survey) to validate pricing.

**Out (explicitly):**
- Accounts and cloud sync.
- Payments.
- Lenses.
- What-if sliders and sensitivity.
- PDF.
- Challenger and third option as separate AI roles (the MVP narrator includes a short steelman paragraph instead).
- Templates beyond the three.
- Mid-run decisions.
- Couples mode.
- Social comparison.
- Bank or account linking (never planned for CN).
- Any financial-product mention.
- Mini-program.
- Non-CN locales.

### 4.3 Release exit criteria

| Phase | Exit criteria |
|---|---|
| MVP | (1) 30 test users, median completion ≤15 min, ≥80% finish. (2) Engine passes all section 6.16 tests. (3) 500 runs × 3 options × 120 months in ≤300 ms in a Web Worker on a mid-range laptop. (4) Comprehension check ≥70% correct. (5) Citation validator 100% (no unvalidated narration shown). (6) Legal review sign-off on 登记 path, labels, PIPL consent and disclaimers |
| V1 | 1,000 runs × 3 options × 120 months ≤1 s; What-if re-sim ≤200 ms at 200 runs; Decision Pass conversion ≥3% of completed decisions (hypothesis) |
| V2 | Mini-program approved; 3 new templates with test-case suites; D30 revisit ≥15% |
| V3 | Couples mode usability test with 10 couples |

---

## 5. User journeys and screen-by-screen spec

### 5.1 Core loop

**Describe → Review → Emotion check → Simulate → Watch → Compare → Stress-test → Adjust → Share/Save**

### 5.2 Journeys

**Journey A: Lin Yue, job change, AI path (target 12 minutes)**
1. Home → "New decision" → picks "换工作 Job offer".
2. Describe: types "现在杭州年包34万，新offer 大厂年包45万但通勤单程90分钟…". The Interviewer asks 4 follow-ups (overtime, probation, layoff worry, savings). The Extractor returns a draft with 6 fields marked *assumed*.
3. Review: she corrects the assumed overtime (50 → 55 h/week). The delta chip shows Time −4 for World B.
4. Emotion check: 6 questions per world, about 2 minutes.
5. Sand table:
   - Both worlds play the typical run.
   - Month 9: an "Overtime surge" card in World B. She taps "Why?": "25%/yr chance · assumption · happened in 22 of 100 futures".
   - The fan chart shows World B ahead on net worth at P50, with wider bands.
6. Stress test: a layoff at month 6 in each world. World B's runway bottoms out at 4.1 months, so it survives.
7. Results:
   - Weights 40/25/15/20 (money / time / risk / emotion).
   - B 60 vs A 58, labelled "too close to call (Δ < 3)".
   - Regret: B scores below A in 41% of futures.
   - The narrator lists the trade-offs with numbers.
8. Share: a 3:4 poster with "hide amounts" on → posts to 小红书.

**Journey B: Chen & Zhou, buy vs rent, manual-first (target 15 minutes)**
- Template → skips AI → fills price, down payment, loan mix and rent.
- On the Review screen, sanity warnings appear, such as "公积金 loan cap in your city may be lower (to verify)".
- Simulates 120 months. Buy is cash-tight in months 1–24 (shown in neutral amber, labelled as a planned deficit).
- The stress test applies home value −15% and a layoff. The debrief shows the 10-year difference decomposed: interest vs rent, appreciation, transaction costs, cash yield.

**Journey C: returning user.** Home → resume a scenario → "Re-run with today's rates" (if the locale version is newer, a diff banner shows what changed) → compare with the saved results.

### 5.3 Screen specs

Shared conventions:
- Every screen has a header with the scenario title, a save state ("Saved on this device"), an AI on/off indicator and help.
- Errors use inline banners, never modal dead-ends.
- All screens work at 360 px width, with a 16 px gutter.

#### S0. Home

| Aspect | Spec |
|---|---|
| Purpose | Start or resume a decision; first-run trust building |
| Components | Hero line + "New decision" CTA; template tiles (Job / Buy-vs-Rent / Custom); "Try a sample" (Lin Yue's scenario, no input needed); scenario list (title, options, last run, locale version); footer: "Simulation for education, not financial advice / 模拟推演，非投资建议", privacy link |
| States | First visit (no scenarios: sample prominent); returning (list sorted by last opened); storage unavailable (banner: "Private mode: scenarios won't be saved; export JSON to keep them") |
| Empty / error | Empty list: illustration + "Try a sample". IndexedDB error: fall back to memory + export prompt |
| Acceptance | AC1: the sample loads and plays in ≤3 s on 4G. AC2: a scenario saved, closed and reopened restores all inputs and the last results (or re-simulates deterministically from its seed). AC3: the disclaimer is visible without scrolling on mobile |

#### S1. Describe

| Aspect | Spec |
|---|---|
| Purpose | Capture the situation fast, via AI chat or a template form |
| Components | Template header (options pre-named, e.g. "留下 Stay" / "新 Offer"); chat panel; "Skip AI, fill manually" (always visible); AI consent dialog on first AI use; progress "question 2 of ≤5"; "AI生成" label on AI messages |
| Flow | User free text → Interviewer asks ≤5 questions, targeting the missing high-impact fields (ranked by template sensitivity) → Extractor returns schema-valid JSON → go to Review |
| States | Idle; AI thinking (streaming dots, cancel); draft ready; AI off (form mode); AI quota reached (switch to form, keep text) |
| Empty / error | Invalid JSON: retry once silently, then "AI couldn't structure this. We've pre-filled what we could; please complete the form." Network or provider down: same fallback. Sensitive data detected (ID number, phone): redact before sending, with a toast |
| Acceptance | AC1: ≤5 follow-up questions. AC2: every field not stated by the user is `source: ai_assumed`. AC3: manual mode makes zero network calls (verified in a test). AC4: the template defaults apply even when AI fills fields. AC5: median time from first message to draft ≤3 min |

#### S2. Review

| Aspect | Spec |
|---|---|
| Purpose | Make the variables trustworthy before simulating |
| Components | One column per option (2–3 in MVP; scroll on mobile with an option switcher); grouped cards: Income, Tax & 五险一金, Expenses, Time, Housing & Loans, Assets, Risks; each field shows value, unit, source chip (`user` / `ai_assumed` (amber) / `template` / `derived` / `research_default`); range editor (min / likely / max) on flagged fields; **impact preview**: editing a field shows delta chips on the 4 gauges (horizon P50) for that world within 300 ms; sanity warnings; "Confirm all assumed" checklist; derived panel (monthly take-home, mortgage payment, cash needed at month 0) |
| Rules | Simulate is disabled until every `ai_assumed` field has been confirmed or edited (bulk "I've reviewed these" allowed with a count shown). Hard validation: down payment ≥15% of price (national floor) [R-cn §5]; loan term ≤30 years; hours/week sum ≤168. Soft warnings: growth >15%/yr, layoff probability >30%/yr, rent change outside −10..+10%/yr, 公积金 loan above city cap (if known) |
| States | Draft; validating; ready; locale updated (banner) |
| Empty / error | Option with no income: allowed (e.g. 裸辞) with a warning about runway. A preview failure falls back to "Preview unavailable" without blocking |
| Acceptance | AC1: the preview delta equals (re-sim with the edit) − (re-sim without), using the same seeds (200 runs). AC2: assumed fields are amber in both themes and announced by screen readers ("assumed by AI"). AC3: the derived mortgage payment matches the 6.16 tests (T1–T4) |

#### S3. Emotion check

| Aspect | Spec |
|---|---|
| Purpose | Quantify feelings in a guided way, with realistic adaptation |
| Components | 5–8 questions per option (Emotion questioner or template bank); each question is concrete ("单程90分钟通勤，3个月后你会是什么感觉？"); 5-point scale; one adaptation follow-up per item ("一年后还会这样吗？" → much less / somewhat less / about the same); result cards with score and a mini adaptation curve (month 1 vs month 12 vs month 36), all editable; "Skip (neutral)" per question; a one-line psychoeducation tip on impact bias, shown once [R-ai §5] |
| Mapping | Answer 1..5 → score −6, −3, 0, +3, +6. Adaptation answer → residual ρ = 0.2 / 0.5 / 0.8. The half-life default comes from the tag (6.6.3) |
| States | In progress; done; skipped (all items 0, banner: "Emotion not counted") |
| Acceptance | AC1: each item shows its effect at months 1, 12 and 36 using the 6.6 formula. AC2: edits update the mood preview immediately. AC3: no question presumes an answer (copy review checklist) |

#### S4. Sand table (game screen)

| Aspect | Spec |
|---|---|
| Purpose | Make the futures vivid and inspectable |
| Components | Worlds (side by side on desktop, stacked on mobile); per world: 4 gauges with trend arrows, cash and net-worth readouts, month counter; **synced scrubber** (one clock for all worlds, event markers per world in its accent colour); play/pause, 1× / 2× / 4×, step ±1 month (←/→), ±12 (Shift); "Typical future" (default), "Another future" (random sample, labelled with its percentile), "A hard future" (P10 run); event cards; analysis drawer (one tap): tabs Net worth (fan), Cash, Free time, Mood, **Ledger** (itemised month and cumulative), **Why** (trace); "Stress test" button |
| Fan chart | Median line + 50% and 80% bands (P25–P75, P10–P90) per world; "animate 20 futures" toggle draws sample paths in sequence (hypothetical outcome plots, HOPs) [R-ai §2]; vertical current-month line synced to the scrubber |
| Playback | 1× = 0.8 s per month. An event card pauses for 1.2 s at 1× (0.6 s at 2×, none at 4×; cards queue in the log). Endings appear at the horizon |
| Stress test | Applies the deterministic adverse overlay (6.8) to every world; shows a side-by-side summary (minimum runway, months in debt, minimum mood, survived yes/no); banner "压力测试：不是预测 / Stress test, not a forecast"; exit returns to the ensemble |
| States | Simulating (skeleton + progress); playing; paused; at horizon; stress-test mode; reduced motion |
| Empty / error | Worker error: show the deterministic single run with the banner "Uncertainty unavailable, showing one run" (never silently) |
| Acceptance | AC1: the scrubber moves all worlds and the drawer cursor together; dragging updates within 1 frame at 120 months. AC2: every event card has a "Why?" back showing probability, source flag and "x of 100 futures". AC3: every visual in the 9.2 mapping table has a tooltip with its number. AC4: the ledger lines of month t sum exactly to Δcash(t). AC5: the typical run is labelled "typical future (closest to median)" everywhere it plays |

#### S5. Results

| Aspect | Spec |
|---|---|
| Purpose | Support the decision without making it |
| Components | Weight sliders Money / Time / Risk / Emotion (sum 100%, presets: Balanced 25×4, Security-first, Life-first); score per option (median across runs) with distribution strip; **tie band** (\|Δ\| < 3 → "too close to call"); regret %; key-number table (P10 / P50 / P90 at horizon: net worth, cumulative commute hours, average free h/week, average mood, P(runway <3), P(debt)); ending poster per world; **Debrief**: "what drove the difference" waterfall; AI narration (150–250 words, `AI生成` label, number chips linking to sources); reflective prompt "如果已经选了，你会更轻松还是更后悔？" (free-text note saved locally) |
| Rules | No "winner" badge. Ranking order is shown with "by your weights". Changing weights re-scores instantly (no re-sim) |
| Acceptance | AC1: scores recompute in <50 ms on weight change. AC2: every number in narration is a chip resolving to an engine fact. AC3: the waterfall sums exactly to the difference in end liquidation net worth between the typical runs (labelled "typical futures"); the ensemble gap is shown separately |

#### S6. What-if (V1)

- Sliders for the 5 most sensitive variables, chosen by a tornado analysis over each variable's range with common random numbers.
- Re-simulation uses 200 runs in ≤200 ms; the full 1,000 runs follow in the background.
- A delta view shows changes against a pinned baseline.
- Acceptance: the sensitivity order is stable across seeds; at least 90% identical top-3 over 5 master seeds.

#### S7. Report and share

| Aspect | Spec |
|---|---|
| Components | Poster generator: 3:4 (1080×1440, 小红书) and 9:16 (1080×1920, Douyin / Moments); ending title, 3 key numbers with ranges, "x of 100 futures" line, world colours, link/QR to "try your own" (template only, never the user's data); **Hide amounts** toggle (default ON for salary: shows % differences and bands only); "fun labels" opt-in (e.g. 发量指数 = free-time gauge renamed); JSON export/import; PDF (V1) |
| Compliance | Footer "模拟推演，非投资建议"; `AI生成` explicit label on AI text; implicit label in image metadata (XMP) and PDF metadata [R-cn §3] |
| Acceptance | AC1: posters render offline. AC2: hide-amounts removes every absolute ¥ figure (automated test scans the rendered text). AC3: JSON round-trip reproduces identical results for the same seed and locale version |

#### S8. Settings and privacy

- AI on/off; consent status with a withdraw option (withdrawal deletes server-side counters linked to the device ID).
- Data: export all, delete all.
- Locale version and "rates as of" with a source list.
- Time→money toggle and hourly value.
- Theme (system / light / dark); reduced motion; colour-blind palette.
- Acceptance: "Delete all" clears IndexedDB and caches, verified by a test.

---

## 6. Simulation model specification

This section is the contract for the `/engine` package. It is a pure TypeScript module with no UI dependencies, deterministic for a given seed, scenario and locale version, and run in a Web Worker.

### 6.1 Concepts

- **Scenario:** shared baseline (starting savings, sleep, chores, mood baseline), horizon, master seed, weights, locale version, and 2–4 options (MVP: 2–3).
- **Option (world):** items (income, expense, time, emotion), risks, assets, loans and a housing mode.
- **Run:** one simulated future of one option. **Ensemble:** N runs per option. Run *i* of every option uses the same random streams (common random numbers, CRN), so differences between worlds come from the choices, not from luck.
- **Typical run:** the run used for playback (6.9).

### 6.2 Data model (TypeScript outline)

```ts
type Source = 'user' | 'ai_assumed' | 'template' | 'derived' | 'research_default';
interface Num { value: number; min?: number; max?: number;            // range → triangular(min, value, max)
                source: Source; note?: string }

interface Scenario {
  id: string; title: string; template: 'job' | 'buy_rent' | 'custom';
  locale: 'cn'; localeVersion: string;           // e.g. 'cn-2026.11'
  currency: 'CNY'; startCalendarMonth: number;   // 1..12, month t=1 falls in this calendar month
  horizonMonths: number;                         // default job 60, buy_rent 120, max 360
  masterSeed: number; runs: number;              // MVP 500
  baseline: { savings: Num; sleepHoursPerWeek: number; choreHoursPerWeek: number;
              moodBaseline: number; cashYield: Num; debtRate: number };
  weights: { money: number; time: number; risk: number; emotion: number };   // sum = 1
  timeValue?: { enabled: boolean; hourlyValue?: number };
  options: Option[];
}

interface Option {
  id: string; name: string; color: string;
  employment?: Employment;                       // salaried job with CN payroll
  incomes: CashItem[]; expenses: CashItem[]; timeItems: TimeItem[];
  emotions: EmotionItem[]; risks: Risk[];
  assets: Asset[]; loans: Loan[]; housing: { mode: 'rent' | 'own' | 'other' };
}

interface Employment {
  grossMonthly: Num; monthsPerYear: Num;          // e.g. 15 → 3 bonus months
  bonusMonth: number;                            // calendar month paid, default 2
  raisePctPerYear: Num; raiseMonth: number;      // calendar month of raise
  workHoursPerWeek: Num; tenureYears: number;    // for severance
  siRates: { pension: number; medical: number; unemployment: number; housingFund: number };
  employerHousingFundRate: number; contributionBaseCap?: number; contributionBaseFloor?: number;
  specialDeductionsMonthly: number;              // 专项附加扣除, user-editable
  bonusTaxMode: 'separate' | 'combined';
  start: number; end?: number;
}

interface CashItem { id: string; name: string; amount: Num; frequency: 'monthly' | 'yearly' | 'once';
  start: number; end?: number; growthPctPerYear?: Num; taxable?: boolean;
  category: LedgerCategory; planned?: boolean }  // planned → neutral colour (e.g. down payment)

interface TimeItem { id: string; name: string; hoursPerWeek: Num;
  kind: 'work' | 'commute' | 'chore' | 'learning' | 'care' | 'other'; start: number; end?: number }

interface EmotionItem { id: string; name: string; tag: EmotionTag;
  score: Num;                // -10..+10 initial effect
  residual: number;          // ρ, 0..1: share of the effect that never adapts away
  halfLifeMonths: number; start: number; end?: number;
  activeWhile?: StateFlag }  // e.g. 'unemployed', 'renting', 'owning'

interface Risk { id: string; catalogId: string; name: string;
  probPerYear: Num; window?: [number, number];   // months; probability applies over the window
  baseRate: { kind: 'cited' | 'assumption'; label: string; ref?: string };
  effect: RiskEffect; duration: Num;             // months, 0 = one-off
  shared: boolean;                               // true: same CRN stream id across options (e.g. health)
  maxOccurrences?: number; cooldownMonths?: number;
  chain?: ChainRule[] }

interface RiskEffect { cashOnce?: Num; cashMonthly?: Num; incomeMultiplier?: number;
  salaryAfterMultiplier?: Num; hoursPerWeek?: number; moodShock?: number;
  assetPct?: Num; rentPct?: Num; ratePp?: Num; setFlag?: StateFlag }

interface ChainRule { child: string; prob: number; delayMonths: number;
  condition?: 'runway_lt_3' | 'still_active' | 'always' }

interface Asset { id: string; name: string; kind: 'home' | 'car' | 'investment' | 'housing_fund';
  value: Num; appreciationPctPerYear: Num; liquidity: 'high' | 'low';
  sellingCostPct?: number; purchaseMonth?: number }

interface Loan { id: string; name: string; kind: 'commercial' | 'provident';
  principal: Num; years: number; method: 'equal_payment' | 'equal_principal';
  rate: { type: 'fixed'; pct: number } | { type: 'lpr'; spreadBp: number; repriceMonth: number };
  startMonth: number;
  prepayments?: { month: number; amount: number; mode: 'reduce_payment' | 'shorten_term' }[] }

type LedgerCategory = 'salary' | 'bonus' | 'other_income' | 'si_hf' | 'iit' | 'rent' | 'living'
  | 'commute' | 'housing_costs' | 'loan_interest' | 'loan_principal' | 'one_off'
  | 'event' | 'cash_yield' | 'debt_interest';

interface MonthState {
  t: number; calMonth: number; cash: number; debt: number; netWorth: number; liquidationNetWorth: number;
  housingFundBalance: number; ledger: { cat: LedgerCategory; itemId: string; amount: number }[];
  freeHours: number; hours: Record<string, number>;
  mood: number; moodParts: { id: string; value: number }[];
  runway: number; exposure: number;
  stats: { wealth: number; time: number; mood: number; security: number };
  flags: StateFlag[]; events: EventInstance[]; milestones: string[]; warnings: string[];
}
interface EventInstance { riskId: string; t: number; roll: number; threshold: number;
  effectsApplied: string[]; chainedFrom?: string }
```

### 6.3 Monthly step order (per option, per run)

At t = 0 the engine records the initial state: one-off items at `start = 0` (down payment, deed tax, renovation, moving) are applied, and loans and assets are created.

For each month `t = 1..H`:

| # | Step | Detail |
|---|---|---|
| 1 | Calendar | `calMonth = ((startCalendarMonth − 1 + t − 1) mod 12) + 1`. In January (t > 1), reset the tax-year accumulators and apply LPR repricing to LPR loans whose `repriceMonth` = 1 (default) |
| 2 | Activate / expire | Items whose window contains t are active. Flags (unemployed, renting, owning, burnout) are evaluated |
| 3 | Risk rolls | For each risk not active and inside its window: `u = rng(stream(riskId or optionId:riskId), run, t)`; fire if `u < p_m` (6.7). Fired events create instances, apply one-off effects now and schedule duration effects and chains. Chained events due this month fire here |
| 4 | Gross income | Salary (unless unemployed), bonus (in `bonusMonth`), other incomes with step growth: `amount · (1+g)^floor((t − start)/12)` |
| 5 | Payroll | 五险一金 employee contributions; cumulative IIT withholding; bonus tax (6.4.2–6.4.3). Employee and employer housing-fund contributions are credited to the 公积金 account |
| 6 | Expenses | Living, rent, commute cost, housing costs (property fee, maintenance), event cash, with step growth |
| 7 | Loans | Per loan: interest = balance · r_m; payment by method; principal = payment − interest; apply a prepayment if scheduled; balance −= principal |
| 8 | Assets | `value *= (1 + a_run)^(1/12)` (`a_run` is sampled once per run); event asset shocks applied; car depreciation |
| 9 | Cash | `cash_t = cash_{t−1} + yield + takeHome + otherIncome − expenses − loanPayments + eventCash` (6.4.1). Negative cash becomes debt at `debtRate` |
| 10 | Time | Free hours (6.5) |
| 11 | Emotion | Mood with adaptation, shocks and feedback (6.6) |
| 12 | Derived | Net worth, liquidation net worth, runway, exposure, life stats (6.10) |
| 13 | Checks | Milestones, warnings, failure states, burnout flag (6.11); chain conditions scheduled for t+delay |
| 14 | Record | Store the MonthState with ledger lines and trace parts (6.13) |

The order matters and is part of the contract. Risks are rolled **before** flows, so an event's effect shows up in the same month as its card.

### 6.4 Money formulas

#### 6.4.1 Cash and debt

```
yield_t      = max(cash_{t−1}, 0) · ((1 + y)^(1/12) − 1)          // y = cashYield, default 1.5%/yr (to verify)
debtInt_t    = max(−cash_{t−1}, 0) · ((1 + d)^(1/12) − 1)         // d = debtRate, default 18%/yr (assumption)
cash_t       = cash_{t−1} + yield_t − debtInt_t + Σ ledger inflows − Σ ledger outflows
```

Cash yield on all positive cash replaces v0.1's separate "opportunity cost of the down payment" line. The rent world's unspent down payment earns the yield, so opportunity cost is implicit and consistent.

#### 6.4.2 五险一金 (social insurance and housing fund), CN helper

```
base       = clamp(grossMonthly, contributionBaseFloor, contributionBaseCap)    // city table (to verify)
siEmployee = base · (pension 8% + medical 2% + unemployment 0.5%)               // defaults (to verify)
hfEmployee = base · housingFund (default 7%, range 5–12%)
hfEmployer = base · employerHousingFundRate (default = hfEmployee rate)
housingFundBalance += hfEmployee + hfEmployer          // illiquid asset; earns 1.5%/yr (to verify)
```

#### 6.4.3 Individual income tax (个税), CN helper; all brackets (to verify)

Cumulative withholding (累计预扣法) within the calendar year:

```
cumTaxable_k = Σ_{j=1..k} (gross_j − siEmployee_j − hfEmployee_j − 5,000 − specialDeductions_j)   // k = months worked this year
cumTax_k     = max(0, cumTaxable_k · rate − quickDeduction)          // table below
iit_k        = cumTax_k − cumTax_{k−1}
```

| Annual cumulative taxable (¥) | Rate | Quick deduction (¥) |
|---|---|---|
| ≤ 36,000 | 3% | 0 |
| 36,000–144,000 | 10% | 2,520 |
| 144,000–300,000 | 20% | 16,920 |
| 300,000–420,000 | 25% | 31,920 |
| 420,000–660,000 | 30% | 52,920 |
| 660,000–960,000 | 35% | 85,920 |
| > 960,000 | 45% | 181,920 |

- The basic deduction is ¥60,000/yr (¥5,000/month).
- Special additional deductions (专项附加扣除) are user-entered monthly totals, with template hints (to verify):
  - child ¥2,000 per child
  - elderly parent support ¥3,000
  - housing-loan interest ¥1,000
  - rent ¥800–1,500 by city; mutually exclusive with housing-loan interest
- **Job change mid-year:** the engine treats all salary in a calendar year as one cumulative stream. This approximates the annual reconciliation (汇算清缴) result and ignores timing differences in withholding between employers. This is labelled in the Why panel.
- **Year-end bonus:** `separate` mode (全年一次性奖金单独计税, assumed valid through 2027-12-31, to verify) taxes `bonus` using the monthly table on `bonus / 12`:

| bonus/12 (¥) | Rate | Quick deduction (¥) |
|---|---|---|
| ≤ 3,000 | 3% | 0 |
| 3,000–12,000 | 10% | 210 |
| 12,000–25,000 | 20% | 1,410 |
| 25,000–35,000 | 25% | 2,660 |
| 35,000–55,000 | 30% | 4,410 |
| 55,000–80,000 | 35% | 7,160 |
| > 80,000 | 45% | 15,160 |

  `bonusTax = bonus · rate − quickDeduction`. In `combined` mode the bonus is added to that month's gross in the cumulative stream. After 2027 the default becomes `combined` unless the locale config is updated.
- Non-salary taxable incomes in MVP: a flat rate field (default 20%, assumption) to avoid modelling labour-service rules. They are flagged as "simplified".

#### 6.4.4 Mortgages

Notation: `P` principal, `r = annual rate / 12`, `n` months remaining.

**Equal payment (等额本息):**
```
M          = P · r · (1+r)^n / ((1+r)^n − 1)
interest_k = B_{k−1} · r;   principal_k = M − interest_k;   B_k = B_{k−1} − principal_k
```

**Equal principal (等额本金):**
```
M_k = P/n + (P − (k−1)·P/n) · r           // decreases by (P/n)·r each month
Total interest = P · r · (n+1) / 2
```

**Combined loan (组合贷):** two independent `Loan` records (`provident` + `commercial`) with the same start and term by default. The monthly payment is the sum, and the ledger shows each loan separately.

**LPR repricing:**
- `rate_t = LPR5y_run(t) + spreadBp/10,000`, fixed until the next repricing month.
- At repricing the payment is recomputed on the remaining balance and remaining months (equal payment), or the per-month interest base changes (equal principal).
- The LPR path per run: at each January, `LPR += Δ`, with Δ drawn as follows (assumption, informed by a 10–20 bp cut expectation for 2027 [R-cn §5]), bounded to [2.5%, 5.0%]:

| Δ (pp) | −0.20 | −0.10 | 0 | +0.10 | +0.25 |
|---|---|---|---|---|---|
| Probability | 15% | 30% | 40% | 10% | 5% |

**公积金 rate:** fixed per run in MVP (first home >5 years 2.6%, ≤5 years 2.1%, second home 3.075% [R-cn §5]); a policy-change event comes in V2.

**Prepayment (提前还款):** at the scheduled month, `B −= amount` (paid from cash).
- `reduce_payment` recomputes M over the remaining n.
- `shorten_term` keeps M and solves `n' = −ln(1 − B·r/M) / ln(1+r)`, rounded up.
- Prepayment penalties: a field, default 0 (to verify per bank).

**Home purchase one-offs at t=0 (template defaults):**
- Down payment (planned, neutral colour).
- Deed tax (契税): 1% for ≤140 ㎡, 1.5% for >140 ㎡ first home (to verify).
- Agent fee: 0% new / 2% second-hand (assumption).
- Renovation (user).
- Moving (¥5,000, assumption).

**Liquidation net worth** counts the home at `value · (1 − sellingCostPct)`, default 3% (assumption: agent fee + taxes). It is shown alongside paper net worth, and the Wealth stat uses the liquidation value by default (open question Q8).

#### 6.4.5 Assets

```
value_t = value_{t−1} · (1 + a_run)^(1/12) · (1 + shock_t)
a_run   ~ triangular(min, likely, max)          // per run; home default (−6%, −1%, +3%) (assumption)
car     : value_t = value_0 · (1 − 0.15)^(t/12) // V2 car template (assumption)
```

#### 6.4.6 Net worth, runway, time value

```
netWorth            = cash − debt + Σ assetValue + housingFundBalance − Σ loanBalance
liquidationNetWorth = same, with each asset · (1 − sellingCostPct)
monthlyOutflow      = expenses_t + loanPayments_t          // excludes one-offs
runway              = max(cash, 0) / max(trailing-3-month avg monthlyOutflow, 1)   // months
hourlyValue         = takeHomeMonthly / (workHoursPerWeek · 4.33)                  // user-editable
timeCostCNY         = ΔhoursPerWeek · 4.33 · hourlyValue    // shown only when the toggle is on; never added to cash
```

The housing fund is excluded from runway (illiquid). V1 adds 冲还贷: the balance offsets the mortgage annually, as an option.

### 6.5 Time budget

```
freeHours_t = 168 − sleep(56) − chores(14) − work_t − commute_t − learning_t − care_t − eventHours_t
```

- `work_t` = 0 while unemployed. Job search adds +15 h/week through an event.
- Commute h/week = 2 × one-way minutes × days/week ÷ 60. For example, 90 min × 2 × 5 = 15 h.
- If `freeHours_t` < 0, it is clamped to 0 and an "Overcommitted" warning fires.
- Outputs: free h/week, cumulative commute hours, and the "time lost vs the other world" counter (shown in days of life = hours ÷ 16 waking hours).

### 6.6 Emotion model

#### 6.6.1 Mood index

```
mood_t = clamp( baseline + Σ_i E_i(t) + Σ_j S_j(t) + F_time(t) + F_money(t), −10, +10 )
```

#### 6.6.2 Items with incomplete adaptation (changed from v0.1)

```
E_i(t) = s_i · ( ρ_i + (1 − ρ_i) · 0.5^((t − t0_i) / h_i) )     for active months; 0 otherwise
```

- `s_i` is the initial score (−10..+10).
- `ρ_i` is the residual that never adapts away.
- `h_i` is the half-life in months.
- v0.1 decayed every feeling to 0. Research shows adaptation is real but incomplete and varies by event: little adaptation to commuting, and none to unemployment in some panels [R-ai §5]. The prototype's floor-plus-adaptation mood already behaves this way.
- State-linked items (`activeWhile`) restart `t0` each time the state begins. For example, the template item "Unemployed" has s = −3, ρ = 1.0, active while unemployed.

#### 6.6.3 Default ρ and half-life by tag (all assumptions, editable, shown with curves)

| Tag | Example | ρ | h (months) | Rationale |
|---|---|---|---|---|
| commute | 90-min commute | 0.7 | 12 | Commuting paradox: little adaptation [R-ai §5] |
| workload | 55 h weeks, 加班 | 0.6 | 6 | Partly adapts |
| learning | New skills, novelty | 0.3 | 4 | Novelty fades |
| pride_status | 大厂 title, owning a home | 0.2 | 3 | Fast hedonic adaptation |
| comfort_space | Bigger home | 0.3 | 6 | Adapts |
| security | Stable job, owning vs renting | 0.6 | 6 | Partly persistent |
| family_proximity | Near parents | 0.8 | 12 | Persistent |
| team_people | Good or bad manager | 0.5 | 6 | Mixed |
| unemployment | (state) | 1.0 | n/a | No adaptation in some panels [R-ai §5] |

#### 6.6.4 Shocks

```
S_j(t) = v_j · 0.5^((t − t_j) / h_s),   h_s = 2 months; dropped when |S_j| < 0.05
```

#### 6.6.5 Feedback loops (explainable, each shown as its own line in Why)

| Loop | Formula | Meaning |
|---|---|---|
| F_time: time → mood | `−0.2 · max(0, 20 − freeHours_t)`, floor −4 | −1 per 5 h/week below 20 free h/week (v0.1 rule, made continuous) |
| F_money: money → mood | `−2 · clamp((3 − runway_t)/3, 0, 1) − (debt_t > 0 ? 1 : 0)` | Graded stress as runway falls below 3 months; extra −1 in debt |
| Mood → risk | While burnout is active: health-scare hazard ×1.5, promotion hazard ×0.5 | Burnout has costs beyond mood |
| Money → behaviour | While unemployed and runway < 3: discretionary living cost ×0.85 ("tightening the belt") | Households cut spending; visible as a ledger line |

Burnout flag: on when mood ≤ −5 for 3 consecutive months; off when mood > −3 for 2 consecutive months.

### 6.7 Risk rolls and chained events

**Monthly hazard.**
```
p_m = 1 − (1 − p_year)^(1/12)                                // no window
p_m = 1 − (1 − p_window)^(1 / windowLengthMonths)           // probability stated over a window
```
For example, 12%/yr gives p_m = 1.060%, 5%/yr gives 0.427%, and 8% within months 1–6 gives 1.380%.

**Rules.**
- One active instance per risk unless `maxOccurrences` > 1.
- `cooldownMonths` (default 0) applies after an instance ends.
- **CRN:** shared risks (health, family need, LPR) use the same stream across options. Option-specific risks with the same `catalogId` (e.g. layoff) also share the uniform `u` but compare it to each option's own `p_m`. This makes macro shocks correlated across worlds, which is realistic, and keeps comparisons fair.
- **Capacity, not wealth:** event magnitudes never scale with wealth. Players find events tied to wealth rather than capacity unfair (RimWorld critique) [R-sims §1]. Magnitudes come from ranges.
- **No storyteller probability presets.** "Calm / stress" sliders that change probabilities would compromise honesty. Adversity is explored only through the labelled stress test (6.8).

**Chains.** When a parent fires, each `ChainRule` is scheduled at `t + delayMonths`. If its condition holds then, it rolls `prob`. Chains are listed on the parent card's back. MVP chains:

| Parent | Child | Delay | Prob | Condition |
|---|---|---|---|---|
| Layoff | Re-employment (salary × triangular(0.85, 0.95, 1.05)) | duration | 1 | always |
| Layoff | Belt-tightening (living ×0.85) | 0 | 1 | runway < 3 |
| Layoff | Family help (+¥30,000 cash, mood −1) | 2 | 0.3 | runway < 1 (assumption; reflects family transfers, a common CN practice) |
| Health scare | Follow-up treatment (−¥5,000) | 2 | 0.3 | always |
| Landlord sells | Moving (one-off + 10 h) | 1 | 1 | always |
| Burnout (state) | Health scare hazard ×1.5 | 0 | — | while burnout |

### 6.8 Stress-test round

The stress test is a deterministic overlay on seed 0 of each world. It is not part of the ensemble or of any score. Inspired by war-game red teams and firenum's canned stress tests [R-sims §4, R-plan §Q2].

| Template | Default overlay (editable list; V1: AI "red team" may propose additions from the catalog only) |
|---|---|
| Job | Layoff at t = 6 lasting 6 months (re-employ at ×0.90, no severance in the probation window); health scare ¥30,000 at t = 9; family need ¥50,000 at t = 18 |
| Buy vs rent | Buy: home value −15% at t = 12, LPR +0.50 pp at the next January, major repair ¥30,000 at t = 24. Rent: rent +10% at the next renewal, landlord sells at t = 12. Both: a layoff of one earner at t = 6 for 6 months (household income −50%) |

**Output per world:** minimum runway, months in debt, minimum mood, months in burnout, net-worth hit versus the typical run, and a verdict: Survives (no debt) / Bruised (debt ≤3 months) / Breaks (debt >3 months or debt > 6× monthly outflow).

### 6.9 Monte Carlo and typical-run selection

**Sampling per run i:**
- Each `Num` with a range is drawn once per run from `triangular(min, value, max)`; the run seed is `hash(masterSeed, i)`.
- Per-month randomness comes from risk rolls only.
- Stream ids: `hash(runSeed, streamKey)`, with `streamKey` = risk catalogId (shared) or `optionId:riskId` (option-only).
- PRNG: mulberry32 (as in the prototype) or xoshiro128**. The choice is pinned per engine version.

**Ensemble outputs per option:**
- Per-month P10 / P25 / P50 / P75 / P90 of net worth, liquidation net worth, cash, free hours and mood.
- Probabilities: any month with runway < 3; any debt; burnout; each event's occurrence ("x of 100 futures" = round(100 · share)).
- Score distribution and regret (6.12).

**Typical run.** Pick the run i minimising:
```
D_i = Σ_k ((x_ik − median_k) / IQR_k)²,  k ∈ {endLiquidationNetWorth, avgMood, avgFreeHours, minRunway}
```
- IQR_k is floored at 1% of |median_k|, or at 1.
- Tie-break: the run whose event count is closest to the median event count, then the lowest i.
- The typical run is always labelled "typical future".
- **"A hard future"** is the run nearest the P10 of end liquidation net worth.
- **"Another future"** is a uniform random run, labelled "this future ranks at the P{q} of net worth".

**Defaults.** N = 500 in MVP, 1,000 in V1. Convergence check in tests: the P50 of end net worth differs by <1% between N = 500 and N = 2,000 for both templates.

### 6.10 Life stats (0–100, the four gauges)

| Stat | Formula (clamped 0–100) | Danger zone |
|---|---|---|
| Wealth | `50 + 50 · tanh((LNW_t − LNW_0) / S)`, where `S = 12 × scenario baseline monthly outflow` (the same S for all options, so they are comparable) | < 25 (net worth eroding) |
| Time | `freeHours_t / 50 · 100` | < 30 (≈ <15 free h/week) |
| Mood | `(mood_t + 10) · 5` | < 25 (mood ≤ −5) |
| Security | `min(runway_t, 12)/12 · 70 + (1 − exposure_t) · 30` | < 30 |

```
exposure_t = min(1, Σ_i p12_i · sev_i)
p12_i      = 1 − (1 − p_m,i)^12                          // next-12-month chance
sev_i      = min(1, E[12-month cash loss of i] / (6 · monthlyOutflow))
```

**Extremes and imbalance.** Gauges go red only in their low danger zone. A high gauge paired with a low one triggers an *imbalance* note, not a failure. For example, Wealth ≥ 75 with Time < 30 shows "Golden-cage pattern". Few always-visible gauges are legible, and Reigns shows that danger at the extremes creates balancing tension [R-games §5]. In a real-life tool, "too much" of one thing is shown as a trade-off, never as death.

**Colour rule.** A planned deficit (a `planned` item, e.g. the down-payment month) is neutral, never red [R-sims §1 (Victoria 3)].

### 6.11 Milestones, warnings, failure states

| Type | Rule | Grace / reset | Shown as |
|---|---|---|---|
| Milestone | Liquidation net worth crosses each +¥100,000 above start | once each | Gold sparkle + card |
| Milestone | Break-even month: cumulative advantage of this world vs the first option turns positive and stays positive for 6 months | once | Flag on both scrubber tracks |
| Milestone | Loan paid off; emergency fund back to ≥6 months after a dip | once each | Card |
| Warning (amber) | Runway < 3 months | Clears at ≥4 months | Amber edge glow |
| Warning (red) | Runway < 3 for 3+ consecutive months ("grace over", like Frostpunk's grace days [R-sims §2]) | Clears at ≥4 | Red edge glow + card |
| Warning | Burnout flag on | Clears per 6.6.5 | Rain + "Burnout risk" card |
| Warning | Overcommitted (free hours < 0 before clamp) | per month | Card |
| Failure | Cash < 0 → debt at `debtRate`; run marked "crisis" | Sim continues | Cracked ground + card |
| Severe failure | Debt > 6 × monthly outflow, or debt for > 6 consecutive months | Sim continues | "Breaking point" card |

### 6.12 Scoring and regret (changed from v0.1)

v0.1 min-max normalised stats across options, which with two options always produces 0 and 100 and exaggerates small differences. The absolute 0–100 stats are used instead.

Per run *i* and option *o*:
```
Wealth_io   = Wealth stat at horizon
Time_io     = mean over t of Time stat           // lived experience, not just the end
Mood_io     = mean over t of Mood stat
Security_io = mean over t of Security stat − 20 · [crisis occurred in run]
Score_io    = wM·Wealth + wT·Time + wR·Security + wE·Mood     // weights sum to 1
```

- **Displayed score** = median over i of Score_io, with a P10–P90 strip.
- **Tie band:** if |median Score difference| < 3, show "too close to call / 难分高下".
- **Regret_o** = share of runs where `Score_io < max_{o'≠o} Score_io' − 2`. The pairing is valid because of CRN.
- **Dominance note:** "World B beats A in 59 of 100 futures".

### 6.13 Endings (rule-based, evaluated in order)

Computed from the ensemble and the typical run. Each ending has a title (中文 / English), one line, 3 key numbers with ranges, and a reflective question ("值得吗？ Was it worth it?") [R-games §2].

| # | Ending | Rule |
|---|---|---|
| 1 | 入不敷出 Running on Empty | Typical run ends in debt |
| 2 | 风暴幸存者 Storm Survivor | Typical run had a crisis or layoff and ends with cash > 0 |
| 3 | 走钢丝 Tightrope | P(any debt) ≥ 20% (even if the typical run was fine; guards against the lucky timeline) |
| 4 | 燃尽之路 Burnout Road | Typical run has burnout ≥ 6 months in total |
| 5 | 金丝笼 Golden Cage | Median end Wealth ≥ 70 and median mean Mood ≤ 40 |
| 6 | 豪赌成功 Bold Bet Paid Off | Highest mean exposure among the options **and** the highest median end Wealth, with P(debt) < 10% |
| 7 | 时间富翁 Time Rich | Median mean Time ≥ 70 and median end Wealth ≥ 45 |
| 8 | 稳港 Steady Harbor | All four median stats ≥ 50 |
| 9 | 平平淡淡 Treading Water | Fallback |

### 6.14 Explainability ("Why?" trace)

Every MonthState carries:
1. **Ledger lines** (category, itemId, amount). Δcash(t) equals their sum exactly.
2. **moodParts**: each item E_i, shock S_j, F_time and F_money.
3. **Event instances**, with the roll `u`, threshold `p_m`, base-rate label and chain parent.
4. **Formula refs** (e.g. `mortgage.equal_payment`, with inputs).

Why queries:

| Question | Answer construction |
|---|---|
| "Why did cash drop in month 14?" | Ledger of t = 14 vs t = 13, sorted by \|Δ\|, with item names |
| "Why is mood −3.2?" | moodParts sorted, with each item's curve |
| "Why did this event happen?" | "Chance 12%/yr ≈ 1.06%/month (assumption: template default). This month's roll 0.0071 < 0.0106. Happened in 34 of 100 futures." |
| "Why is World B ahead?" (Debrief) | Waterfall of cumulative ledger-category differences between the typical runs over the horizon + Δ asset values. Additive and exact. Plus an ensemble line: "B ends ahead in 63 of 100 futures" |
| "Why this ending?" | The rule that fired, with the values used |

### 6.15 Default parameters (CN locale `cn-2026.11`)

| Parameter | Default | Source / status |
|---|---|---|
| LPR 1y / 5y+ | 3.0% / 3.5% (as of 2026-10-20) | [R-cn §5] cited |
| Commercial mortgage spread | 0 bp over LPR 5y | Assumption; actual new loans may be ~3.0–3.1% (to verify) |
| LPR annual Δ distribution | see 6.4.4 | Assumption informed by 2027 cut expectation [R-cn §5] |
| 公积金 rate: first home >5y / ≤5y / second home | 2.6% / 2.1% / 3.075% | [R-cn §5] cited |
| 公积金 loan cap | User / city; Shenzhen ¥700k individual, ¥1.3M household; default warning above ¥1,000,000 household | [R-cn §5] Shenzhen cited; others (to verify) |
| Min down payment (commercial) | 15% national floor (validation); template default 20% | Floor [R-cn §5] cited; default is an assumption |
| Deed tax | 1% (≤140 ㎡) / 1.5% (>140 ㎡), first home | (to verify) |
| Agent fee (second-hand) | 2% | Assumption |
| Selling cost (liquidation) | 3% | Assumption |
| Property fee | ¥3.5/㎡/month | Assumption |
| Maintenance | 0.3% of home value/yr + repair events | Assumption |
| Home appreciation | triangular(−6%, −1%, +3%)/yr | Assumption informed by NBS July 2026 (tier-2 second-hand −5.1% YoY) [R-cn §4] |
| Rent growth | triangular(−3%, 0%, +3%)/yr at lease renewal | Assumption |
| Cash yield | 1.5%/yr | (to verify) |
| Debt rate | 18%/yr | Assumption |
| Expense growth | 1%/yr | Assumption (to verify vs CPI) |
| Salary raise, Stay | triangular(0%, 3%, 6%) | Assumption |
| IIT brackets, basic deduction ¥60k | Table 6.4.3 | (to verify) at chinatax.gov.cn |
| Bonus separate taxation | On, through 2027-12-31 | (to verify) |
| Employee SI: pension / medical / unemployment | 8% / 2% / 0.5% | (to verify), city-specific |
| Housing fund employee = employer | 7% (range 5–12%) | (to verify) |
| Contribution base cap / floor | City table | (to verify) |
| Severance (layoff) | (tenureYears + 1) × gross monthly (N+1), capped per law | (to verify) |
| Sleep / chores | 56 / 14 h/week | v0.1 / prototype |
| Free-time stress threshold | 20 h/week | v0.1 |
| Runway warning / emergency target | 3 / 6 months | v0.1 |
| Shock half-life | 2 months | v0.1 |
| Weeks per month | 4.33 | — |
| Horizon | Job 60 months; Buy vs rent 120 months; max 360 | Assumption |
| Runs | MVP 500, V1 1,000 | — |
| Tie band / regret margin | 3 points / 2 points | Assumption |

Locale data lives in `locales/cn.json` with `version`, `asOf` and a per-field `source` and `status` (`cited` / `to_verify` / `assumption`). The UI shows the status chip.

### 6.16 Validation and test cases (worked examples)

All monetary expectations must match to ±¥0.01 in unit tests unless noted.

**T1. Equal-payment mortgage (commercial)**
- Inputs: P = ¥1,000,000, rate 3.5%, 30 years (n = 360). r = 0.035 / 12 = 0.00291667.
- M = 1,000,000 · r · (1+r)^360 / ((1+r)^360 − 1) = **¥4,490.45**.
- Month 1: interest = 1,000,000 × 0.00291667 = **¥2,916.67**; principal = **¥1,573.78**.
- Balance after 12 payments = **¥980,808.72**.
- Total interest over 30 years = **¥616,560.88**.

**T2. 公积金 cross-check against a published figure**
- P = ¥1,000,000, 2.6%, 30 years, equal payment → **¥4,003.40**.
- This matches the published ≈¥4,003 [R-cn §5]. Total interest is ¥441,222.96.

**T3. Equal principal**
- P = ¥1,000,000, 3.5%, 360 months.
- M_1 = 2,777.78 + 2,916.67 = **¥5,694.44**; M_2 = **¥5,686.34** (−¥8.10/month); M_360 = **¥2,785.88**.
- Total interest = 1,000,000 × 0.00291667 × 361 / 2 = **¥526,458.33**. That is ¥90,102.55 less than T1, and the ledger comparison must show this.

**T4. Combined loan (Persona P2)**
- 公积金 ¥1,000,000 @ 2.6% + commercial ¥760,000 @ 3.5%, 30 years, equal payment → ¥4,003.40 + ¥3,412.74 = **¥7,416.14/month**.
- Variant: 公积金 ¥1,000,000 + commercial ¥1,400,000 @ 3.5% → ¥4,003.40 + ¥6,286.63 = **¥10,290.02**, vs all-commercial ¥2,400,000 = ¥10,777.07. The combined loan saves ¥487.05/month.

**T5. LPR repricing**
- T1 loan; at month 13 the rate rises +0.25 pp to 3.75%.
- New M on ¥980,808.72 over 348 months = **¥4,627.37** (+¥136.92).

**T6. Hazard conversion**
- 12%/yr → p_m = **0.010596**. 5%/yr → **0.004265**. 25%/yr → **0.023688**. 8% over months 1–6 → **0.013801**.
- Statistical test: over 100,000 simulated years at 12%/yr, the empirical annual hit rate is 12% ± 0.3 pp.

**T7. Job-change month (Persona P1, World B "Offer", month t = 3, decision starting in January)**

Inputs:
- Gross ¥30,000/month.
- 五险一金 employee 17.5% (pension 8, medical 2, unemployment 0.5, housing fund 7); base ¥30,000, assumed below the cap.
- Special deduction: rent ¥1,500.
- Expenses: rent ¥3,800, living ¥8,500, commute cost ¥600.
- Opening cash ¥180,000; cash yield 1.5%.
- 55 h/week work; 15 h/week commute.
- Emotion items: commute s = −3, ρ = 0.7, h = 12; learning s = +3, ρ = 0.3, h = 4 (both start at t = 1). Mood baseline 0.

| Step | Calculation | Result |
|---|---|---|
| 五险一金 employee | 30,000 × 17.5% | ¥5,250.00 |
| Monthly taxable | 30,000 − 5,250 − 5,000 − 1,500 | ¥18,250.00 |
| Cumulative taxable, months 1–3 | 18,250 × 3 = 54,750 → 10% bracket | |
| Cumulative tax months 1–3 / 1–2 | 54,750 × 10% − 2,520 = 2,955; 36,500 × 10% − 2,520 = 1,130 | |
| IIT this month | 2,955 − 1,130 | **¥1,825.00** (month 1 was ¥547.50, month 2 ¥582.50) |
| Take-home | 30,000 − 5,250 − 1,825 | **¥22,925.00** |
| Housing fund credited | 2,100 employee + 2,100 employer | +¥4,200.00 (illiquid) |
| Expenses | 3,800 + 8,500 + 600 | ¥12,900.00 |
| Cash yield | 180,000 × (1.015^(1/12) − 1) | ¥223.47 |
| **Closing cash** | 180,000 + 22,925 − 12,900 + 223.47 | **¥190,248.47** |
| Runway | 190,248.47 / 12,900 | 14.75 months |
| Free hours | 168 − 56 − 14 − 55 − 15 | **28 h/week** (≥20, so F_time = 0) |
| Commute item | −3 × (0.7 + 0.3 × 0.5^(2/12)) = −3 × (0.7 + 0.3 × 0.8909) | −2.902 |
| Learning item | 3 × (0.3 + 0.7 × 0.5^(2/4)) = 3 × (0.3 + 0.7 × 0.7071) | +2.385 |
| **Mood** | 0 − 2.902 + 2.385 + 0 + 0 | **−0.52** (weather: cloudy) |
| Stats | Time = 28/50 × 100 = 56; Mood = (−0.52 + 10) × 5 = 47.4 | |

The tax rising through the year (¥547.50 → ¥582.50 → ¥1,825.00 → … ¥3,650 in month 9 onward) is a real CN effect. The ledger must show it, with a Why line: "cumulative withholding moved into the 10% bracket".

**T8. Invariants (property-based tests)**
- Σ ledger(t) = cash(t) − cash(t−1) for every t, run and option.
- netWorth identity (6.4.6) holds every month.
- Same seed + scenario + locale version gives bit-identical output.
- With every risk probability at 0 and no ranges, all runs are identical and equal the closed-form results.
- Paired comparisons use CRN: identical options produce Regret = 0 and Δscore = 0.
- Free hours are never negative after the clamp; mood stays in [−10, 10]; stats stay in [0, 100].

**T9. Stress test.** T7's world under the job overlay shows the layoff at t = 6, zero salary for t = 6..11, severance applied (or none if within probation), job search +15 h/week, and the "Unemployed" mood item active. The verdict is computed per 6.8.

**T10. External parity.** Results match 3 bank mortgage calculators and the 个人所得税 App for 5 scenarios each, within ±¥1 (manual test, recorded in `/engine/tests/parity.md`).

---

## 7. Event card catalog (MVP)

Card front: icon, title, a one-sentence story, and an effect line (e.g. "−¥18,000/mo for 4 months"). Card back ("Why?"): annual chance, monthly chance, **base-rate source chip** ("cited" with a link, or "assumption"), "happened in x of 100 futures", and chained follow-ups. Gold border for positive, red for negative, grey for neutral.

**Honesty note.** The research found no cited CN base rates for most personal events (gap in [R-cn §4–5]). In MVP they are labelled **assumption** and editable. Sourcing them is a pre-launch task (Q11).

| ID | Event | Template / world | Prob/yr default | Window | Effect | Duration | Base rate |
|---|---|---|---|---|---|---|---|
| E01 | 裁员 Layoff wave | Job: Stay 5%, Offer 12% (user-edited) | 5% / 12% | any | Salary 0; severance N+1 (none in probation); +15 h/week job search; shock −4; "Unemployed" item; chains (6.7) | triangular(2, 4, 9) months | Assumption (urban surveyed unemployment ≈5% as context, to verify) |
| E02 | 试用期未通过 Failed probation | Job: Offer | 8% over the window | months 1–6 | As E01, no severance | triangular(2, 3, 6) | Assumption |
| E03 | 升职 Promotion | Job (both; Offer default higher) | Stay 8%, Offer 10% | t ≥ 12 | Salary +15%; +3 h/week work; shock +3 | permanent; max 1 | Assumption |
| E04 | 加班季 Overtime surge | Job: Offer | 25% | any | +10 h/week; shock −1 | 2 months | Assumption |
| E05 | 健康警报 Health scare | All (shared) | 4% (×1.5 in burnout) | any | −triangular(¥5k, ¥15k, ¥40k); −5 h/week free; shock −3; chain follow-up | 2 months | Assumption |
| E06 | 房租上涨 Rent hike at renewal | Rent | Rent change drawn each renewal; card when ≥ +3% | each 12 months | Rent × (1 + Δ) | permanent | Assumption |
| E07 | 房东卖房 Landlord sells | Rent | 8% | any | −¥8,000 moving; +10 h once; shock −2 | 1 month | Assumption |
| E08 | LPR 重定价 Rate repricing | Buy (commercial / LPR loans) | Every January (distribution in 6.4.4) | Jan | Payment recomputed | until next January | Assumption informed by forecast [R-cn §5] |
| E09 | 大修 Major repair | Buy | 10% | t ≥ 12 | −triangular(¥5k, ¥20k, ¥50k); shock −1 | once | Assumption |
| E10 | 房价下挫 Market shock | Buy | 8% | any | Home value −8% (on top of trend) | once | Assumption informed by NBS 2026 declines [R-cn §4] |
| E11 | 家里用钱 Family need | All (shared) | 6% | any | −triangular(¥10k, ¥30k, ¥80k); shock −2 | once | Assumption |
| E12 | 倦怠 Burnout (state) | All | Rule: mood ≤ −5 for 3 months | — | Rain; health ×1.5; promotion ×0.5 | until recovery | Rule (6.6.5) |
| E13 | 再就业 Re-employment (chained) | Job | Chain of E01/E02 | — | Salary × triangular(0.85, 0.95, 1.05); shock +2 | permanent | Assumption |
| E14 | 节衣缩食 Belt-tightening (chained) | All | Chain: unemployed and runway < 3 | — | Living ×0.85; shock −1 | while condition holds | Rule |
| E15 | 家人援手 Family help (chained) | All | 30% chain | runway < 1 | +¥30,000; shock −1 | once | Assumption |

**Removed from v0.1:**
- **"Year-end bonus surprise"** is replaced by a ranged `monthsPerYear` (e.g. 14–16), sampled per run. Variance belongs in the input, not in a random card.
- **"Property value dip 15%/yr, −8%"** is reduced to an 8% market shock, because the trend is now a range (avoids double counting).
- **"Rate change 25%/yr ±0.25"** is replaced by the annual LPR repricing, which matches how CN loans actually reprice.

V2 catalog (planned): car accident / insurance claim, child birth costs, 考研 failure / retake, policy change (公积金 rate), relocation housing search, parent care hours.

---

## 8. AI system

### 8.1 Roles

| Role | Release | Input | Output | Model tier |
|---|---|---|---|---|
| Interviewer | MVP | Partial scenario + template field priority | ≤5 questions on missing high-impact fields | Small |
| Extractor | MVP | Transcript + template schema | Scenario JSON + `assumed[]` + `quotes[]` (user's words per field) | Mid |
| Emotion questioner | MVP | Option summaries | 5–8 questions per option, with tag, answer→score map and adaptation question | Small |
| Narrator | MVP | `facts[]` (engine numbers with ids), weights, user lean (optional) | 150–250-word trade-off summary; every number cites a fact id; includes a 2-sentence steelman for each option; ending flavour lines | Mid |
| Challenger | V1 | Facts + user lean | The strongest case for the option the user leans against, plus 3 disconfirming questions | Mid |
| Third-option proposer | V1 | Scenario | 1–2 hybrid options as *draft scenario JSON* (e.g. "accept the offer, move closer, rent near the office") that go through Review like any option; supported by 20% choosing a novel option in the MIT expanded arm [R-ai §4] | Mid |
| Doc importer | V1 | OCR text of an offer letter or listing | Fields + quotes, all marked `ai_assumed` until confirmed | Mid |

### 8.2 Prompt contracts

**Common to all roles:**
- The system prompt includes the role, a forbidden list, the output JSON schema, the locale and the date.
- Temperature: Extractor 0, Narrator 0.4.
- Output must be JSON matching the schema. Invalid output is retried once with the validation error, then the role falls back (8.6).

**Extractor schema (outline):**
```json
{
  "options": [{ "id": "a", "name": "留下", "employment": { "grossMonthly": { "value": 24000, "source": "user" }, "...": "..." },
                "expenses": [], "timeItems": [], "risks": [], "assets": [], "loans": [] }],
  "baseline": { "savings": { "value": 180000, "source": "user" } },
  "assumed": [{ "path": "options[1].employment.workHoursPerWeek", "value": 55, "reason": "大厂 typical; user didn't say" }],
  "quotes":  [{ "path": "options[1].employment.grossMonthly", "text": "新offer月薪3万" }],
  "unknown": ["options[1].risks.layoff.probPerYear"]
}
```
Rules:
- A field may carry `source: "user"` only if a `quotes[]` entry supports it. The server verifies the quote is a substring of the transcript. Otherwise the server rewrites the source to `ai_assumed`.
- Never invent local prices, rents or salaries as `user`.

**Narrator input/output:**
```json
// input
{ "facts": [ { "id": "f1", "label": "B 5-yr net worth P50", "value": 812000, "unit": "CNY" },
             { "id": "f2", "label": "B extra commute hours over 5 yrs", "value": 2860, "unit": "h" },
             { "id": "f3", "label": "B futures with runway<3", "value": 23, "unit": "of 100" } ],
  "weights": { "money": 0.4, "time": 0.25, "risk": 0.15, "emotion": 0.2 },
  "lean": "b", "tooClose": true }
// output
{ "paragraphs": [ { "text": "在B世界里，5年后净资产中位数约{f1}…", "cites": ["f1"] } ],
  "steelman": { "a": "...", "b": "..." },
  "questions": ["如果第2年被裁，你的预案是什么？"] }
```
- Numbers appear only as `{fact_id}` placeholders. The client renders them with the engine's formatter, so the model cannot alter a number.
- A post-validator rejects any literal digit sequence ≥2 digits outside placeholders (except years and ordinals from an allow-list).

### 8.3 Guardrails

| Risk | Guardrail | Research |
|---|---|---|
| Sycophancy | The Narrator is not told the user's lean unless the Challenger runs. It must include at least one cost and one benefit per option. The lean (if known) triggers a stronger steelman of the other side. A banned validation-phrase list ("你的选择很明智", "great choice") | Stanford/CMU 2026: sycophancy rated higher by users; ELEPHANT social sycophancy [R-ai §4] |
| Over-reliance / disempowerment | No verdicts. Banned: "你应该/建议你选/I recommend/the best choice is". Classifier + regex; on a hit, regenerate, then fall back. Ends with questions back to the user. UI copy: "The decision is yours" | 75% followed LLM advice; disempowerment via validation [R-ai §4] |
| Hallucinated numbers | Placeholder-only numbers (8.2); Extractor quote verification; assumed flags | PingCAP optimism bias [R-plan §Q2]; 中证协 hallucination warning [R-cn §3] |
| Single vivid story | Narrative always references the ensemble ("x of 100 futures") and is never generated for only the best run; the "hard future" narrative is available alongside | Narrative may swamp base rates (open gap) [R-ai §2 Gaps]; SPENT backfire [R-games §4] |
| Financial-product promotion | No product, bank, fund, insurer or platform names; blocklist + NER filter; no links. Generic terms only ("公积金贷款", "定期存款") | 2026-09-30 financial marketing rules; 投顾 draft [R-cn §3] |
| Crisis content | If a user message indicates self-harm or acute crisis: stop the flow and show hotline resources (e.g. 12356 national mental-health line, to verify); no simulation | Disempowerment risk in crisis [R-ai §4] |
| Sensitive / political content | Provider filters + our keyword list; satire avoids institutions (中国式家长 delisting precedent) [R-cn §3] | |

### 8.4 Provider abstraction

```ts
interface AIProvider {
  id: string; region: 'cn' | 'global';
  complete(req: { role: AIRole; messages: Msg[]; jsonSchema: object; maxTokens: number;
                  temperature: number; timeoutMs: number }): Promise<{ json: unknown; usage: Usage }>;
}
```

- The CN locale uses a **domestic model already filed with CAC (备案)**, called via API. Candidates: DeepSeek, 通义千问, 豆包 / 火山方舟 (selection in Q6).
- Our service then completes **local 登记** with the provincial CAC [R-cn §3].
- Foreign model APIs are not used for the mainland public service [R-cn §3].
- One primary and one fallback provider, both filed.
- Model tier per role is set in config.
- The server proxy (`/server`) does schema validation, the number validator, the banned-phrase filter, rate limiting (30 calls/user/day) and narration caching keyed by fact-hash.

### 8.5 Privacy

- **On-device by default.** Scenarios are stored in IndexedDB; nothing is uploaded in manual mode.
- **Consent:** a first-use dialog lists what is sent (the chat text and scenario fields needed for the role), to whom (provider name), retention, and the AI label.
- **Separate consent** covers sensitive personal information under PIPL (financial information such as income and debts, health) [R-cn §3].
- **Minimisation:** the client redacts names, phone numbers, ID numbers and addresses by regex before sending. The Narrator receives only facts, not the transcript.
- **Server:** no prompt bodies logged (counters only); mainland hosting for CN; provider data-use terms must exclude training on our traffic (to verify per provider contract).
- **Age:** 18+ self-attestation before AI use.

### 8.6 Fallback

| Failure | Fallback |
|---|---|
| Interviewer / Extractor down or invalid twice | Template form, pre-filled with anything parsed |
| Emotion questioner down | Static template question bank (per tag, CN copy) |
| Narrator down or validator fails twice | Deterministic template narration from facts (e.g. "B的5年净资产中位数比A高{Δ}，代价是多通勤{h}小时…"), labelled "自动摘要" (not AI) |
| Quota reached | Same fallbacks; banner with the reset time |

### 8.7 China compliance for AI (summary; legal review required)

1. **登记** with the provincial CAC for a feature calling a filed model; security self-assessment; keyword filtering [R-cn §3].
2. **AI-content labelling** (《人工智能生成合成内容标识办法》, effective 2025-09-01):
   - explicit "AI生成" labels on AI text in the UI, posters and PDFs
   - implicit labels (metadata) in exported files [R-cn §3]
3. **No investment advice or financial-product marketing.** Generic mortgage maths with public rates is the intended scope; no affiliate links; no product referrals [R-cn §3].
4. **Algorithm filing (算法备案):** likely not required (no recommendation feed). To verify.

---

## 9. Visual and game design

### 9.1 Concept: Parallel Worlds

- Each option is a small isometric diorama: warm, flat, board-game palette, no mascots (v0.1, prototype).
- Worlds sit side by side on desktop and stack on phones; one shared clock.
- Each world has one accent colour used in its diorama trim, chart lines, cards and poster. The palette is colour-blind-safe, and lines also use distinct dash and marker shapes.
- Small vocabulary of unmistakable objects (Mini Metro / Islanders lesson: "graphic design is game design") [R-sims §5].

### 9.2 World-state mapping (every visual = a number)

| Visual | Driven by | Rule |
|---|---|---|
| Home type (rented flat / owned apartment / parents' home) | housing.mode | Swap at the purchase month |
| "For sale" sign on the flat | E07 landlord sells active | During the event |
| Office building size + commute path length | Commute h/week | Path length ∝ one-way minutes (cap 120) |
| Lit office windows at night | Overtime h/week above 40 | 1 window per 5 h |
| Coin pile height | Cash (log scale) | `log10(max(cash, 1))` mapped to 0–8 coins |
| Cracked ground + red tint on coins | Debt > 0 | While in debt |
| Sky tint, day ↔ dusk | Free h/week | 40+ h = full day, 0 h = dusk |
| Weather: sun / cloud / rain | Mood > 2 / −2..2 / < −2 | Rain also while burnout is active |
| Suitcase by the door | Unemployed (job search) | During the event |
| Small crane on the house | Major repair | 1 month |
| Small car | Car owned | V2 |
| Edge glow amber / red | Runway < 3 / < 3 for 3+ months | 6.11 |
| Gold sparkle | Milestone this month | 1 month |
| Haze around the coin pile (fan mode only) | Width of the P10–P90 net-worth band | Opacity ∝ band width / median |

### 9.3 Gauges

- Four bars per world (Wealth, Time, Mood, Security), always visible, animated between months.
- Each bar shows a **trend arrow** (3-month slope) and a **danger zone** band (6.10) [R-sims §1 Victoria 3, Frostpunk].
- Red and green are used only for structural good and bad. A planned deficit is neutral.
- Tapping a gauge opens the Why panel for that stat.

### 9.4 Overlays (lenses, V1)

A switcher recolours the diorama for one variable at a time, like Cities: Skylines info views [R-sims §1]:
- **Money:** buildings tinted by monthly net contribution.
- **Time:** paths thickened by hours.
- **Mood:** weather intensified, item icons with ±.
- **Risk:** risk icons glowing by 12-month probability.

The lens auto-opens when the user edits a related field in What-if (placement-aid behaviour).

### 9.5 Timeline scrubber (differentiator)

- One scrubber drives all worlds, the fan-chart cursor and the ledger month. Research found no management sim offering synced parallel-world scrubbing [R-sims §2].
- The track shows year ticks, each world's event markers (colour-coded dots), the break-even flag and danger spans (amber or red underline).
- Controls: drag, click, keyboard (←/→ month, Shift ±12, Home/End), play/pause, 1× / 2× / 4×.
- Scrubbing never re-rolls: the timeline is a recorded run.

### 9.6 Event cards

- Cards flip in on the affected world. The world dims for about 600 ms (no shake under reduced motion).
- Front: icon, title, story, effect line. Back: base-rate chip, "x of 100 futures", chained follow-ups.
- Copy is plain and non-moralising. Light humour is allowed in the story line only (e.g. "工位上的绿萝都比你先下班").
- Cards are capped at 3 per world per year in the typical-run playback. Extra minor events go to the log only, to avoid grind [R-games §5].

### 9.7 Endings and posters

- At the horizon, ending posters slide in per world: title, one line, 3 key numbers with P10–P90 ranges, an "x of 100 futures" line, and the question "值得吗？".
- Poster formats: 3:4 and 9:16. Templates in light and dark; "hide amounts" (default on for salary); optional fun labels (发量指数 = Time, 钱包厚度 = Wealth, 心情天气 = Mood, 安全垫 = Security); QR to "try your own".
- Compliance footer and AI label as per S7.

### 9.8 Shareability design

- **Hooks are relatable, not mocking:** "要不要跳槽？我模拟了500个平行人生", "买了就跌15%的那个我，还好吗？" [R-cn §1, §4].
- **Satire guardrail:** no ridicule of institutions, groups or policies; nothing on 躺平 or anti-marriage messaging [R-cn §3].
- **A no-signup sample world** loads in about 3 s from a shared link. Mini Metro shows a free web build drives adoption [R-sims §5]; the 2021 and 2026 CN hits were plain H5 pages [R-cn §1].

### 9.9 Accessibility

- WCAG 2.2 AA contrast in both themes. A colour-blind palette option; information is never conveyed by colour alone (shapes, dashes, labels).
- Every chart has a data-table alternative ("View as table"), and every diorama has a text summary per month ("World B, month 14: cash ¥203k, cloudy, 28 free h/week").
- Full keyboard operation; visible focus; ARIA live region for event cards (polite).
- Text scales to 200% without loss; touch targets ≥44 px.
- Fonts: system Chinese stack (PingFang SC, Microsoft YaHei, Noto Sans SC) + Inter for Latin; tabular numerals for money.

### 9.10 Motion

- Purposeful only: easing ≤400 ms; month transitions 300 ms; card flip 400 ms; dim 600 ms.
- `prefers-reduced-motion`: no shake, no confetti, cross-fades only, autoplay off, HOP animation replaced by a static sample-path overlay.

### 9.11 Light / dark

- Design tokens on `:root` (background, surface, ink, muted, accent-a/b/c, good, bad, warn, neutral-planned), redefined for dark mode.
- Dioramas use separate dark-mode palettes (night lighting, warm windows) and keep the same state mapping.

---

## 10. Monetization and growth

### 10.1 Benchmarks

| Reference | Price | Source |
|---|---|---|
| Consumer DIY planners (ProjectionLab Premium, Boldin PlannerPlus) | ~$129–168/yr | [R-plan §Q5] |
| Budgeting apps | ~$95–120/yr | [R-plan §Q5] |
| Perceived consumer ceiling | ~$300/yr | [R-plan §Q5] |
| AI decision sim (shouldi.io, planned) | €2.99/scenario, €19.99/mo | [R-ai §3] |
| CN 2026 text sims | Paid story unlocks; ads in mini-games | [R-cn §1] |
| CN 记账 apps | Membership subscriptions (prices not found) | [R-cn §1] |

Big decisions are episodic, a few per decade, so pure annual subscriptions fit poorly. A per-decision or short-term pass on top of a free core is the natural model [R-plan §Q5, R-ai §3].

### 10.2 Pricing hypothesis (CN; validate with the fake-door test in MVP)

| Tier | Price (hypothesis) | Includes |
|---|---|---|
| Free | ¥0 | Full engine accuracy; Monte Carlo; stress test; event base rates; assumption editing; 2 options per decision; 3 saved decisions; posters; JSON export; AI quota 30 calls/day |
| 决策通行证 Decision Pass | ¥19.9 for one decision, 30 days | Up to 4 options; What-if + sensitivity; lenses; PDF report; Challenger + Third option; partner read-only link; higher AI quota |
| 年度会员 Annual | ¥98/yr | Pass features for unlimited decisions; locale updates with re-run diffs; priority templates |

**Never paywalled:** calculation accuracy, number of Monte Carlo runs, base rates and the "why" trace, the stress test, editing assumptions, data export and deletion. Paywalled agency in Choices and BitLife's God Mode is a trust anti-pattern [R-games §5].

**Not pursued:** mortgage, loan or insurance lead generation, affiliate links (trust conflict plus 2026-09-30 rules) [R-plan §Q5, R-cn §3], and in-app ads in MVP or V1.

### 10.3 Sharing loop

1. Complete a decision.
2. Ending poster (hide amounts on).
3. Post to 小红书 / Moments / Douyin.
4. A viewer scans the QR and lands on the same template pre-selected with sample data ("我也模拟一下").
5. The viewer replaces the sample with their own numbers, which leads to step 1.

Instrument with a `ref` parameter, without personal data.

### 10.4 Channels

| Channel | Use | Notes |
|---|---|---|
| 小红书 | Primary seeding: poster notes, "平行人生" series, KOC creators | Fits the notes format and share behaviour [R-cn §2] |
| Douyin / Bilibili | Creator videos "我用500个平行人生算了算要不要买房" | Screen-record friendly: scrubber + fan |
| WeChat | Share link (H5 limits inside WeChat); mini-program in V2 for login, sharing and payment | Mini-program needs its own filing and category qualification (to verify) [R-cn §2] |
| 知乎 | Answers on 要不要跳槽 / 租房还是买房 threads with embedded results | Long-tail |
| Timing | Offer season (Oct–Dec campus, Mar–Apr 金三银四), year-end bonus season, LPR print days (~20th) | Topical hooks |
| Capacity | Static H5 + CDN; engine is client-side; only AI hits the server | The 2026 互联网大厂模拟器 overloaded its servers on day 1 [R-cn §1]; AI degrades to fallbacks under load |

---

## 11. Compliance, privacy and risk register

**Legal review required before public launch** for every row marked ⚖.

| # | Risk | L | I | Mitigation | Owner |
|---|---|---|---|---|---|
| 1 | Users treat output as a forecast (false precision) | H | H | Fan charts, "x of 100", typical-run label, tie band, stress-test label, disclaimer, assumed chips | Product |
| 2 | AI hallucinated numbers | M | H | Placeholder-only numbers, quote verification, validators, fallbacks | Eng |
| 3 | Sycophancy / over-reliance; users delegate the decision | M | H | No verdicts, steelman both sides, questions back, banned phrases, eval set | AI lead |
| 4 | ⚖ Classified as investment consulting (投顾) under the draft rules | L–M | H | Scope limited to personal scenario modelling; no securities or fund content; no product recommendations; copy review | Legal |
| 5 | ⚖ Financial-product online marketing (effective 2026-09-30) | M | H | No product or brand names, no affiliate links, no referrals | Legal |
| 6 | ⚖ GenAI 登记 not completed; provider not filed | M | H | Choose filed providers; complete 登记 before AI launch; AI can be switched off by config (manual mode) | Legal / Eng |
| 7 | ⚖ AI-content labelling non-compliance | M | M | Explicit + implicit labels; tests on posters and PDFs | Eng |
| 8 | ⚖ PIPL: sensitive personal information (income, debts, health); cross-border transfer | M | H | Local-first storage; separate consent; minimisation and redaction; mainland hosting; no foreign APIs; deletion | Legal / Eng |
| 9 | ⚖ ICP 备案 / 经营许可证 once paid or membership features exist | H (certain) | H | ICP 备案 before launch; assess the 增值电信业务经营许可证 need before V1 payments; requires a mainland entity (Q15) | Legal |
| 10 | Content-review risk from satire (delisting precedent) | L–M | M | Satire guidelines, copy review, no institutional ridicule | Content |
| 11 | Tax and rate rules drift (LPR monthly, bonus policy to 2027) | H | M | Versioned locale with `asOf`; monthly LPR check on the ~20th; "re-run with new rates" diff | Product |
| 12 | Base rates for events are assumptions | H | M | Label as assumption; sourcing plan (Q11); user-editable | Research |
| 13 | Emotion scores feel arbitrary | M | M | Guided questions, visible adaptation curves, skip option | Design |
| 14 | Local data loss (IndexedDB eviction) | M | M | Persist-storage request; export prompts; V1 optional cloud save | Eng |
| 15 | Viral spike with weak retention | M | M | Client-side engine; AI fallbacks; revisit reminders (V1); utility over novelty | Growth |
| 16 | Minors using the product | L | M | 18+ attestation for AI; no targeting of minors | Legal |
| 17 | Crisis users | L | H | Crisis detection → resources; no simulation | AI lead |
| 18 | Payment and channel rules (WeChat in-app browser, iOS virtual goods in mini-programs) | M | M | Decide in V1 / V2; (to verify) | Biz |

**Disclaimers (copy):** "本工具为个人情景推演与教育用途，不构成投资、贷款、税务或法律建议。结果基于你的输入和公开参数（截至2026年11月），实际情况可能不同。" An English equivalent is shown for the English UI.

---

## 12. Metrics and validation plan

### 12.1 North star

**Weekly Completed Decisions (WCD):** scenarios where at least 2 options were simulated **and** the Results screen was viewed for at least 30 s **and** at least one of the following happened: the stress test was run, an assumption was edited after simulating, or the user saved or shared. This captures *deliberation*, not just traffic.

### 12.2 Funnel

| Stage | Event | MVP target (hypothesis) |
|---|---|---|
| Land | Page view (incl. sample world) | — |
| Start | New decision or sample played to month 12 | 40% of landers |
| Draft | Draft scenario created (AI or manual) | 70% of starts |
| Reviewed | All assumed fields confirmed | 80% of drafts |
| Emotion | Emotion check completed or explicitly skipped | 85% |
| Simulated | Sand table played to horizon or scrubbed past 50% | 85% |
| Results | Results viewed ≥30 s | 80% |
| Share / save | Poster exported or scenario saved | 35% of results; share ≥8% |

### 12.3 Quality metrics

| Metric | Target |
|---|---|
| Median completion time | ≤15 min (≤12 with AI) |
| Comprehension: "In how many of 100 futures does World B run short of money?" | ≥70% correct [R-ai §2] |
| Reconsideration: changed or weakened their prior lean (pre/post question) | Track; benchmark ≈34% balanced-arm reconsideration [R-ai §4]. The goal is deliberation, not a specific direction |
| Decision self-efficacy (5-item scale, pre/post) | +0.5 SD [R-sims §3] |
| Perceived fairness of randomness (1–7) | ≥5.5 |
| Extractor field accuracy on a 100-transcript gold set | ≥90% of fields; 0 `user`-sourced fields without quotes |
| Narration: validator pass on first try | ≥95%; 100% of shown narration validated |
| Sycophancy eval (lean-flip test: same facts, opposite lean) | Narration sentiment toward each option differs by ≤10% |
| Recommendation leakage (banned-phrase classifier on 500 generations) | 0 shown |
| Engine tests (6.16) | 100% pass; parity within ±¥1 |
| Performance | 500 × 3 × 120 ≤300 ms; first sample load ≤3 s on 4G |
| D30 revisit (V1) | ≥15% |

### 12.4 MVP validation plan

| Week | Activity | n | Decision it informs |
|---|---|---|---|
| 1–2 | Engine build + T1–T10; parity checks | — | Engine readiness |
| 3 | Moderated usability tests, think-aloud, persona-matched (P1 / P2 types) | 10 | Flow, comprehension, emotion check |
| 4 | Fix; A/B prototype test: fan chart + typical run vs typical run only | 2 × 15 | Confirms the honest-uncertainty default (comprehension, overconfidence) |
| 5 | Unmoderated pilot via 小红书 seeding, with the fake-door Decision Pass at ¥19.9 / ¥9.9 / ¥29.9 | 300+ | Pricing, share rate |
| 6 | AI evals: extraction gold set, sycophancy flip, leakage | 100–500 | AI launch gate |
| 6 | Legal review sign-off | — | Launch gate |

**Kill / pivot signals:**
- Comprehension below 50% after two iterations.
- Median completion above 25 minutes.
- Share rate below 2%.
- Fake-door click-through below 1% of completed decisions.

---

## 13. Changes from v0.1 and why

| # | Change | v0.1 | v1.0 | Why (research) |
|---|---|---|---|---|
| C1 | **Monte Carlo moved into MVP** (500 runs, ranges on flagged fields); "Reroll fate" replaced by "Typical / Another / A hard future" | MVP: one seeded run + reroll; MC in V1 | MVP ensemble; typical run for playback | Single timelines mislead and breed overconfidence (SPENT agency backfire) [R-games §4–5]; ranges beat verbal hedges and fan charts calibrate perceptions [R-ai §2] |
| C2 | Fan chart + 20-path HOP animation + "x of 100 futures" framing in MVP | Bands in V1 | MVP | [R-ai §2] (BoE 2026, Kale et al., icon-array evidence) |
| C3 | **Common random numbers** across options; regret in MVP | Not specified; regret V1 | CRN paired runs | Fair comparisons; makes regret valid (engine design inference from [R-ai §1]) |
| C4 | **Emotion adaptation toward a residual ρ** instead of to zero; tag defaults; "Unemployed" state item with no adaptation | `score · 0.5^(t/h)` | `s · (ρ + (1−ρ)·0.5^(t/h))` | Adaptation is incomplete; commuting and unemployment show little adaptation [R-ai §5]; matches the prototype's floor model |
| C5 | Graded money/time feedback; burnout → risk loop; belt-tightening behaviour | Step penalties | Continuous + loops | Explainable feedback; avoids cliffs; "events must scale with capacity" [R-sims §1] |
| C6 | **Scoring uses absolute stats**, time-averaged for Time/Mood/Security; tie band; crisis penalty | Min-max normalisation across options | Absolute 0–100 | Min-max with 2 options always gives 0/100 and exaggerates gaps; avoids "green-number chasing" [R-sims §1] |
| C7 | New endings **Tightrope** (P(debt) ≥20%) and **Running on Empty**; endings use the ensemble; "值得吗？" prompt | Typical run only | Ensemble-aware | Endings must reflect inputs and not a lucky run; reflective recap [R-games §2–3] |
| C8 | **Itemised ledger + "Why?" trace + debrief waterfall** made MVP requirements | Principle only | Specified (6.14) | Opaque causality is the top criticism ("illusion of choice") [R-games §3]; Papers Please ledger [R-games §2]; debriefs [R-sims §4] |
| C9 | **Impact preview** (delta chips) on Review | — | MVP | Preview before commit (Reigns, Islanders, Into the Breach) [R-games §2, R-sims §2] |
| C10 | **Stress-test round** (deterministic, labelled) | — | MVP | War-game red teams; firenum stress tests [R-sims §4, R-plan §Q2] |
| C11 | **No probability "storyteller" presets** | — | Explicitly excluded | Would compromise honesty; adversity goes to the stress test instead (RimWorld critique) [R-sims §1] |
| C12 | **Base-rate labels on event cards**; catalog flags cited vs assumption | Probabilities only | Card back + source chip | Legible, defensible randomness [R-games §5] |
| C13 | Event catalog revised: bonus surprise → ranged bonus months; LPR annual repricing instead of a random ±0.25 event; market shock 8% / −8% with an appreciation range; probation window maths; chains specified | — | 6.7, 7 | CN loans reprice on schedule; avoid double counting; falling-price context [R-cn §4–5] |
| C14 | Opportunity cost replaced by **cash yield on all positive cash**; **liquidation net worth** (3% selling cost); **公积金 account** as an asset | Separate 2.5% opportunity line | Unified | Consistent, honest buy-vs-rent; upside-only leverage is a known pitfall (Cashflow) [R-sims §3] |
| C15 | Gauges get **danger zones, trend arrows and neutral "planned deficit" colour**; imbalance notes at extremes | Bars only | 6.10, 9.3 | Reigns / Frostpunk danger zones [R-games §5]; Victoria 3 trend and neutral colour [R-sims §1] |
| C16 | **Lens overlays** (V1) and **synced scrubber** called out as a differentiator | Scrubber only | + lenses | Cities: Skylines info views; no sim offers synced parallel scrubbing [R-sims §1–2] |
| C17 | AI: placeholder-only numbers, quote verification, steelman, no lean in Narrator; Challenger and Third-option roles (V1) | "Cite numbers" | Enforced contract | Sycophancy, over-reliance and disempowerment evidence; MIT expanded arm 20% chose a novel option [R-ai §4] |
| C18 | AI provider: **filed domestic model via API + local 登记**; AI content labels; PIPL separate consent; no foreign APIs for CN | "Provider-agnostic" | Specific | [R-cn §3] |
| C19 | **CN parameters updated**: LPR 3.0 / 3.5, 公积金 2.6 / 2.1 / 3.075, 15% floor; tax tables marked (to verify); bonus separate taxation; severance N+1 | Unspecified values | 6.15 | [R-cn §5] |
| C20 | **Monetization defined**: free core + Decision Pass + annual; never paywall accuracy; no lead-gen | Not covered | Section 10 | Benchmarks and episodic use [R-plan §Q5, R-ai §3]; paywalled agency anti-pattern [R-games §5]; 2026 marketing rules [R-cn §3] |
| C21 | **Shareable posters** (3:4 / 9:16, hide amounts, fun labels) and the H5 sample-world loop; WeChat mini-program in V2 | PDF / image only | Section 9.7, 10 | 人生重开模拟器 and 2026 H5 virality; 小红书 sharing [R-cn §1–2] |
| C22 | Horizons fixed (60 / 120 months); MVP options 2–3; S8 Settings screen added | Unspecified | Specified | Internal consistency |

**Kept as locked:** web first; tool + game polish with analysis one tap away; emotion questionnaire → editable scores; optional time→money; generic engine + CN defaults; AI from day one that never computes numbers; React + TS + Vite, Zustand, ECharts, SVG dioramas, IndexedDB, Web Worker engine, thin Node proxy.

---

## 14. Open questions (each with a recommended default)

| # | Question | Recommended default |
|---|---|---|
| Q1 | Commercial mortgage default rate: LPR 3.5% flat, or a "typical new-loan" rate (~3.0–3.1%, unverified)? | **LPR + 0 bp**, with a Review prompt "Enter your bank's quoted rate". Verify the PBoC average new-loan rate before launch |
| Q2 | Default down payment for buy vs rent | **20%** default, with **15%** as the hard floor; city overrides where known |
| Q3 | Default horizons | **Job 60 months, Buy vs rent 120 months**, user-adjustable to 360 |
| Q4 | Monte Carlo in MVP (C1): accept the added scope? | **Yes, 500 runs**; it is cheap client-side and central to honesty |
| Q5 | Price points for the fake-door test | **¥19.9 Decision Pass (30 days)**, test ¥9.9 / ¥29.9; annual ¥98 |
| Q6 | Primary AI provider (filed domestic) | **Pick one primary + one fallback** based on JSON-mode reliability and 登记 support; shortlist DeepSeek, 通义千问, 豆包 (火山方舟); bake-off on the extraction gold set |
| Q7 | Accounts in MVP? | **No.** Local only; phone login arrives with payments in V1 |
| Q8 | Wealth stat on liquidation or paper net worth? | **Liquidation** (3% selling cost); show both numbers |
| Q9 | Cash yield default | **1.5%/yr** (to verify against 2026 deposit and money-market yields) |
| Q10 | Show "people like you chose X"? | **Not before V2**, and only with k ≥ 200 similar scenarios, framed as context |
| Q11 | How to source event base rates (layoff, health costs, landlord sales)? | Keep **"assumption"** labels in MVP; commission a sourcing pass (NBS, industry surveys) before V1; never present assumptions as cited |
| Q12 | Year-end bonus tax default | **Separate taxation on** (valid through 2027-12-31, to verify); auto-switch per locale version |
| Q13 | Emotion defaults (ρ, half-life per tag) | **Accept the 6.6.3 table** as editable defaults; revisit after usability tests |
| Q14 | Tie band width | **3 points** on the 0–100 score |
| Q15 | Operating entity, domain and ICP | Needs a **mainland entity** for ICP 备案, 登记 and payments; decide before week 5 |
| Q16 | Fun labels (发量指数 etc.) on posters | **Opt-in only**; real numbers and ranges always present |
| Q17 | Weight elicitation | **Sliders + presets in MVP**; 5-question pairwise (PAPRIKA-style) in V1 |
| Q18 | Expense growth default | **1%/yr** (assumption; verify vs CPI) |
| Q19 | Stress-test overlays: fixed or user-editable in MVP? | **Editable list with template defaults**; the AI red team proposes additions in V1, from the catalog only |
| Q20 | English UI at launch? | **Chinese first, English toggle** (the document stays English); copy reviewed by a native speaker |
