# Major Decision Simulator (人生沙盘): Product Manual v2

## 0. Document info

| Field | Value |
|---|---|
| Document | Product manual / product design document (master) |
| Version | 2.0 draft |
| Date | 2026-11-18 |
| Status | **Framework agreed** in discussion on 2026-11-18; additions the same day from a review of the web game 1in8b.life (D17–D21) reserved value-added services (section 15) and reserved online features (section 16). Values marked "(to research)" or "assumption" still need sourcing or playtesting |
| Supersedes | `docs/product-manual.md` v1.0 (kept unchanged for reference) and `docs/product-spec.md` v0.1 |
| Project type | **Private hobby project** by one developer. No company, licences, payments or marketing plan |
| Inputs | v1.0 manual; prototype `prototype/sand-table.html`; 5 research notes; report `reports/Decision simulation market research.md`; the 2026-11-18 design discussion |
| Currency and locale | CNY, mainland China defaults; the engine itself is locale-agnostic |

**Research citation keys.** All files are in `research_notes/Decision simulation market research/`.

| Key | File | Covers |
|---|---|---|
| [R-games] | `choice_driven_life_games.md` | BitLife, Reigns, Papers Please, Frostpunk, Telltale, SPENT; weight and legibility patterns |
| [R-sims] | `sandbox_and_serious_sims.md` | Cities: Skylines overlays, Victoria 3 data viz, RimWorld storytellers, Into the Breach, war games, financial-literacy games |
| [R-plan] | `life_planning_software.md` | ProjectionLab, Boldin, Monarch, AI planners |
| [R-ai] | `decision_tools_and_ai.md` | Uncertainty communication, MIT Future You, LLM advice, sycophancy, behavioural science |
| [R-cn] | `china_market.md` | 人生重开模拟器, 2026 H5 sims, LPR / 公积金 / down payment |

**Conventions.**
- "(to verify)" marks a fact not confirmed against a primary source. "(to research)" marks a value we do not have yet. "Assumption" marks a modelling default chosen by us and shown as such in the product.
- Money is CNY. `t` is the month index, starting at 1. Percentages are annual unless stated otherwise.
- Several engine sections (6.4–6.7, 6.9–6.12, 6.14–6.16) are carried over from v1.0 unchanged. Where that text says **MVP**, read "Phases 1–3"; where it says **V1 / V2**, read "Later" (section 4.3).

---

## Executive summary

**What it is.** A web "life sand table" (人生沙盘) game for ages 18–45. You type one sentence about a big choice, such as "要不要跳槽去大厂" (should I move to a big tech company), and each option becomes a small animated world that lives out the next few years month by month. The worlds pause at big moments, such as a layoff, a promotion offer or exam results, and you decide what to do. At the end, each world gets a collectible ending, and you see how your path compares with 100 other possible futures.

**What makes it different.**
1. **Starts in one sentence.** No long forms. The AI pulls out only what you said, at most 3 tap questions follow, and everything else comes from a table of typical values. Guessed values sit in the world as "?" tags you can tap to make the world more real.
2. **Playable, but fair.** You make choices at 3–6 key moments per world. In the background the same options are run hundreds of times with automatic choices that follow your style (Cautious / Balanced / Bold), so "B goes badly in 30 of 100 futures" still describes the option, not your play.
3. **Rigorous numbers.** A deterministic engine computes every number, including Chinese income tax, social insurance and housing fund, mortgages, random life events and mood with realistic adaptation. The AI never produces a result number.
4. **Honest about luck.** Results separate how much came from your **choices** and how much from **luck**, show "x of 100 futures", and say "too close to call" when it is.
5. **Fun on top of the numbers.** A cosy isometric miniature world with a character whose mood shows, funny event cards, playful side stats (发量指数), collectible endings with rarity, hidden endings and share posters. Every visual still maps to a number.
6. **Your own way.** At any key moment you can write your own option, and you can add planned life events ("baby in year 2"). The AI translates these into fixed, limited building blocks that the engine then calculates.

**First three decision packs:** Job change (22–45); 考研 / 考公 / 直接工作 (grad school vs civil-service exam vs work, 18–25); Rent vs buy (28–40). A custom fallback covers anything else.

**Platform:** a mobile-friendly web page. The simulation runs entirely in the browser. Only the sentence reader and the custom-option translator call an AI, and the game works without AI.

---

## 1. Vision, audience, personas

### 1.1 Vision

> Before you make a big life choice, live it a few hundred times, and play it once yourself.

People compare big options on one headline number (salary, price) plus gut feeling. They miss commute hours, stress, tax, opportunity cost and tail risk, and they cannot picture how a choice compounds over years. We turn a decision into parallel worlds that you can watch, steer, question and replay.

**What it is not:** financial advice, a fortune teller, or a story generator with invented odds.

### 1.2 Audience

Ages 18–45 in mainland China, reached through decision packs that match life stages:

| Life stage | Typical decisions | Pack |
|---|---|---|
| 18–25, students and fresh graduates | 考研 / 考公 / 直接工作, first offer, which city | Pack 2 (first), city pack later |
| 22–45, working | Job change, big company vs stable job, quitting to rest (裸辞) | Pack 1 |
| 28–40, settling down | Rent vs buy, bigger home, car | Pack 3, car pack later |
| Anyone | Anything else | Custom fallback |

### 1.3 Personas (illustrative numbers)

**P0. 小周 Xiao Zhou, 21: "考研还是工作？"** (Pack 2)
- Third-year student in Wuhan. Savings ¥8,000; parents send ¥1,500/month.
- Torn between 考研 (a 985 master's), 考公 (provincial civil service) and taking a job offer of about ¥7,000/month gross.
- One sentence: "大三，考研还是考公还是直接工作？"
- Success: sees what each path looks like at age 28, including what happens if the exam fails the first time.

**P1. 林悦 Lin Yue, 28: "the offer"** (Pack 1; numbers from v1.0)
- Hangzhou, product operations. Now: gross ¥24,000 × 14, 45 h/week, 25-min commute. Offer: 大厂, gross ¥30,000 × 15, ≈55 h/week, 90-min commute, 6-month probation.
- Savings ¥180,000; rent ¥3,800; living ¥8,500.
- One sentence: "要不要跳去大厂，工资多25%但通勤90分钟"
- Success: can say in one sentence what she trades, and in how many of 100 futures it goes badly.

**P2. 陈涛 Chen Tao & 周敏 Zhou Min, 32 / 31: "buy or keep renting?"** (Pack 3; numbers from v1.0)
- Chengdu, household gross ¥30,000/month, savings ¥550,000 plus ¥200,000 from parents, rent ¥3,500.
- Option: 110 ㎡ new flat at ¥2,200,000, 20% down, 组合贷 ¥1,000,000 公积金 at 2.6% + ¥760,000 commercial at 3.5%, 30 years → ¥7,416/month (test T4).
- One sentence: "成都220万的房子，首付够了，要不要上车？"
- Success: sees the cash-tight years, the 10-year net-worth range for both worlds and whether they survive bad-luck mode.

### 1.4 Jobs-to-be-done

| # | When… | I want to… | So that… |
|---|---|---|---|
| J1 | I face a big choice with a scary headline number | see each option's full cost (tax, commute, interest, risk) over years | I don't decide on salary or price alone |
| J2 | I can't tell how likely bad things are | see how often things go wrong across many futures, and what happens then | I know my downside |
| J3 | I'm curious but don't want to fill forms | start from one sentence and be playing in seconds | trying it costs nothing |
| J4 | I wonder "what would I actually do if…" | face the big moments and choose | I rehearse my reactions, not just the numbers |
| J5 | Someone else's numbers don't fit me | change any guess and see the effect | I trust the result because it's mine |
| J6 | I want to talk it over with friends, a partner or parents | share a fun, clear poster | we discuss trade-offs, not opinions |

---

## 2. Competitive context (summary)

Full landscape: `reports/Decision simulation market research.md`.

| Alternative | Strength | Gap we fill |
|---|---|---|
| BitLife, 人生重开模拟器, 互联网大厂模拟器 | Instant start, fun, shareable | Fictional lives; not your numbers; randomness built for drama |
| ProjectionLab, Boldin, Monarch | Real engines, Monte Carlo | Retirement and money only; heavy setup |
| AI life simulators (shouldi.io, OMEGA, Whif) | "Simulate my life" appeal | No disclosed method; optimistic invented numbers |
| China calculators (房贷, 个税, OfferShow) | Accurate single slice | Fragmented; no timelines, risk or emotion |
| Chatbots (豆包, DeepSeek, ChatGPT) | Free, conversational | Prose, sycophancy, no model |

**Our position:** the instant start and fun of a life-sim game, the honest engine of a planner, and real choices that matter.

---

## 3. Principles

1. **One sentence to play.** The first world is playing within 30 seconds of typing. Precision is earned during play, never demanded up front.
2. **Every visual reflects a number.** Weather, coins, the character's face and the lit windows all map to simulation state, and tapping any visual shows its number.
3. **The engine decides, the AI assists.** The AI reads sentences, translates free-text options into limited building blocks and (optionally) narrates. It never produces a result number. Typical values come from a fixed table, not from the AI.
4. **Choices matter, comparisons stay fair.** The player steers one path; the background futures use automatic choices in the player's style, with the same luck in every world (common random numbers).
5. **Honest uncertainty.** Ranges, "x of 100 futures", luck vs choices, "too close to call". Never present one lucky timeline as *the* future [R-ai §2, R-games §4].
6. **Explainable.** Every number has a "Why?" that traces back to inputs, rolls, choices and formulas. Endings are computed, never scripted [R-games §3].
7. **Guesses are visible.** Every guessed value shows a "?" tag and counts against the realness meter until the player confirms or edits it.
8. **Fun in the wording, straight in the numbers.** Humour lives in card copy, endings and side stats; numbers and risks are never trivialised. No ridicule of groups or institutions [R-cn §3].
9. **Calm, not alarming.** Red and green mark structural good and bad; a planned deficit (such as the down-payment month) is neutral [R-sims §1].
10. **Private by default.** Everything is stored on the device. Only the sentence (and any free-text option) is sent to the AI, and the game works fully without AI.
11. **Money never buys outcomes.** If paid extras are ever switched on (section 15), they are keepsakes and decoration only: never better odds, better results, more accuracy, more choices or medals that weren't earned [R-games §5].
12. **Gentle with heavy moments.** Layoffs, serious illness, debt and burnout are shown plainly but kindly, with a quiet help link and an option to soften them.

---

## 4. Scope and phases

### 4.1 Architecture of content: shared core + decision packs

- **Shared core:** the engine (money, time, mood, risk, events, key moments, automatic styles, Monte Carlo), the miniature worlds, gauges, timeline, results page, 10 shared endings, album, posters.
- **Decision packs:** each pack adds its sentence patterns, tap questions, typical values, key-moment pool, small events, endings and horizon (section 7).
- **Custom fallback:** a generic world built from income, expenses, hours and feelings, with the shared key moments only.

### 4.2 Feature map

| Area | Feature | Phase |
|---|---|:-:|
| Start | One-sentence input + example chips + pack cards | 1 |
| Start | Sentence reader (AI) with quote check; ≤3 tap questions incl. style | 1 |
| Start | No-AI path: pack card → the same tap questions → play | 1 |
| Start | "Try a sample" world (no input) | 1 |
| Engine | Monthly engine, CN tax / 五险一金 / loans, events, mood (v1.0 model) | 1 |
| Engine | Monte Carlo 500 runs per world, common random numbers | 1 |
| Engine | Key moments, automatic styles, player path, luck vs choices | 1 |
| Engine | Effect building blocks (used by fixed options) | 1 |
| Engine | Player-written options ("✏️ My own way") | 2 |
| Engine | Planned events ("baby in year 2") | 2 |
| Packs | Job change | 1 |
| Packs | 考研 / 考公 / 直接工作 (3 worlds) | 2 |
| Packs | Rent vs buy | 3 |
| Packs | Custom fallback | 2 |
| Packs | City, car, 裸辞 sabbatical, further packs | Later |
| World | Isometric worlds, character, gauges, synced timeline, event cards, key-moment cards | 1 |
| World | "?" guess tags + realness meter + guess editor with impact preview | 1 |
| World | Side stats (发量指数 etc.), seasons, extras (pet, partner, plant) | 2 |
| World | Bad-luck mode (stress test as a challenge) | 2 |
| World | Rewind to any key moment and branch | 2 |
| Results | Ending reveal, one-sentence trade-off, 100-dot row, four areas, weights + tie band, regret, why, reflective question | 1 |
| Results | Album of endings with rarity; hidden endings and badges | 1 (album) / 2 (hidden) |
| Results | AI narration with placeholder numbers | Later |
| Share | Poster PNG (3:4, 9:16) with hide-amounts | 2 |
| Share | Scenario JSON export/import | 1 |
| Polish | Sound effects (muted by default); AI-generated card and ending art (local ComfyUI) | Later |
| Results | Choice-style readout ("your choices matched Cautious 4 of 6 times") | 1 |
| Results | "A line to yourself" notes at key moments and endings | 1 |
| Share | Life-map grid (1 square = 1 month, coloured by mood) on results and posters | 2 |
| Start | Session length: Quick (3 pauses) / Normal (6 pauses) | 1 |
| World | Gentle mode for heavy moments + help links | 1 |
| Reserved | Value-added services: keepsakes, collector cards, decorations, physical medals (built switched off) | Later (section 15) |
| Reserved | Online features: accounts and sync, real ending statistics, shared lives, shareable worlds, couples mode, shop backend, admin tools | Later (section 16) |
| Later | What-if sliders, lenses, couples mode, more styles, mid-length "decade" horizons | Later |

### 4.3 Phases

| Phase | Goal | Done when |
|---|---|---|
| 0 (done) | Visual prototype | `prototype/sand-table.html` plays two hard-coded worlds |
| 1 | **Playable core with the Job pack** | (1) From one sentence to playing in ≤30 s. (2) Engine passes 6.16 tests T6–T8 and T11–T16. (3) 500 runs × 2 worlds × 60 months in ≤300 ms in a Web Worker on a mid-range phone or laptop. (4) A first playthrough takes ≤10 min. (5) 5 friends play it and can say in one sentence what the trade-off was |
| 2 | **Your own way + second pack** | Custom options and planned events work with limits and confirmation; Pack 2 with 3 worlds; bad-luck mode (test T9 passes); posters; rewind and branch |
| 3 | **Housing pack** | Pack 3 with the full mortgage engine; tests T1–T5 and T10 pass |
| Later | Breadth and polish | More packs, art, sound, what-if, lenses |

---

## 5. Player experience and screens

### 5.1 Core loop

**One sentence → (≤3 taps) → Watch & choose → Ending → Results → Make it more real / Replay / Share**

"Make it more real" (editing guesses) and "Replay" (different choices, another future, bad-luck mode) loop back into the worlds; that loop is where precision and replay value come from.

### 5.2 Journeys

Result numbers in these journeys are illustrative, not engine output.

**Journey A: Lin Yue, job change (target: playing in 30 s, first ending in 8 min)**
1. Home: types "要不要跳去大厂，工资多25%但通勤90分钟".
2. The sentence reader finds the Job pack, names the worlds "留下 Stay" / "去大厂 Big company", and extracts two stated values (salary +25%, commute 90 min one way), each with the quote that supports it.
3. Tap questions: age 25–29; savings ¥100k–300k; style "平衡 Balanced". Press Start.
4. Both worlds play; 19 values show "?" tags; the meter reads "built on 5 of your numbers, 19 guesses".
5. Month 6 in World B: key moment "End of probation"; she passes. Month 14: "Layoff". She picks "Job-hunt now". Month 31: "Headhunter call"; she writes her own option: "先谈涨薪，谈不成再走" (negotiate a raise first, leave if refused), which the AI translates into blocks she confirms.
6. Horizon: World A ends "稳稳的幸福 Steady and Content" (Common); World B ends "风暴幸存者 Storm Survivor" (Rare).
7. Results: "B: ¥310k more in 5 years, 2,860 more commute hours, goes badly in 27 of 100 futures." Her path beat 58 of 100 B-futures: luck −3 points, her choices +6 points.
8. She taps two "?" tags (real rent, real overtime), the worlds replay, and the meter rises to "9 of your numbers".

**Journey B: Xiao Zhou, 3 worlds (Phase 2)**
- "大三，考研还是考公还是直接工作？" → Pack 2 with 3 worlds. Tap questions: year 大三; family support "some"; style "稳妥 Cautious".
- In World A the first exam fails (a pass/fail roll with the probability shown); he chooses "二战 Retake". In World B he passes the written exam but fails the interview, and chooses "work in the private sector".
- He tries bad-luck mode on World C and unlocks the badge "Survived bad luck".

**Journey C: Chen & Zhou, rent vs buy (Phase 3)**
- No AI: taps the "租房 vs 买房" card, answers city, savings and price.
- Month 12: "House prices drop 15%": they choose "Hold". Month 40: "Year-end bonus": "Pay off part of the mortgage early".
- Results show the 10-year net-worth range and the debrief waterfall (interest vs rent, appreciation, transaction costs, cash yield).

**Journey D: returning player.** Home → album (endings collected) → resume a saved decision → "Replay with different choices" → rewind to a key moment and branch.

### 5.3 Screens

Shared conventions: every screen works at 360 px width with a 16 px gutter; errors use inline banners, never dead ends; "Saved on this device" state in the header.

#### S0. Home

| Aspect | Spec |
|---|---|
| Purpose | Start in one sentence, or resume |
| Components | Big input box ("你在纠结什么？ What are you torn about?"); 4–6 example chips that rotate by audience (考研 vs 工作, 跳槽, 租房 vs 买房, 回老家); pack cards; "Try a sample" (Lin Yue's worlds, no input); saved decisions; album entry; footer "模拟推演，非投资建议 / Simulation, not advice" |
| Acceptance | AC1: the sample plays in ≤3 s. AC2: a saved decision restores inputs, choices and results (or re-simulates deterministically from its seed). AC3: works with AI off (input box hidden, pack cards shown) |

#### S1. Quick setup

| Aspect | Spec |
|---|---|
| Purpose | Turn the sentence into worlds with ≤3 taps |
| Flow | Sentence → sentence reader (≤5 s, cancellable) → a "我理解的是… / Here's what I understood" card: pack, world names, and each stated value with its quote → ≤3 tap questions (≤2 from the pack, plus the style question "你通常是：稳妥 / 平衡 / 敢闯 Cautious / Balanced / Bold") → Start. A small chip above Start sets the session length: **快速 Quick** (≤3 pauses per world) / **正常 Normal** (≤6, default); it is not counted as a question. **Since D59** every tap question is already answered when the screen opens — by the sentence, by the player's own answer from an earlier game (「上次你选的」) or by a default shown as a "?" guess chip — so the start button (直接开始推演) works at once and one tap starts the worlds; everything else sits under 「更多情况（选填）」 or in the play screen's ✏️ 改数字 |
| Editing | World names editable; "+ Add a world" (up to 3); "Wrong pack?" switches pack and re-runs extraction |
| Fallbacks | AI off, slow (>8 s) or invalid twice → pack picker with the same tap questions; anything already parsed is kept |
| Acceptance | AC1: values not supported by a verified quote are never marked as the player's. AC2: ≤3 questions. AC3: with AI off, zero network calls. AC4: median sentence-to-playing ≤30 s. AC5 (D59): from a home card, one tap starts the worlds; an answer the player never tapped is never stored or marked as the player's |

#### S2. Sand table (game screen)

| Aspect | Spec |
|---|---|
| Purpose | Watch the worlds live, make choices, make them more real |
| Components | Worlds (one at a time on a phone, switched by swipe or tabs, D60, on one shared clock with a row of four stat chips, a caption and one progress bar, D61; side by side on desktop). Per world: **four colour-coded area tiles at the top** (💰 savings with change since decision day and this month's biggest money item; ⏰ free hours/week with work and commute hours; 😊 mood in words with its biggest cause; 🛡️ 抗风险 as "how long savings last without income"), each with a sparkline; the character's world with a **big "▶ 开始这段人生" overlay** before it starts; **its own timeline** (play/pause, drag, year marks, key-moment diamonds, the next key moment in red); a 3-line diary. Above the worlds: a **same-month comparison board** (at the latest month every world has reached, who is ahead in each area, with bars and a verdict). Top bar: realness meter and a "⚙ 调整" menu (guessed values, planned events, background style). Dock: "▶ 开始推演 / 全部继续 / 全部暂停" for every world at once, 1× / 2× / 4×, analysis drawer (D41) |
| Key moments | A key moment pauses **only its own world**; the card opens over that world's picture (S3) while the other worlds keep running. Several worlds may wait at the same time |
| End of a world | When a world reaches the horizon its ending is revealed over its picture (icon, name, line, final savings and mood). When every world is done, a banner lists the endings with a big "看结局对比 →" button (D41) |
| Playback | 1× = 0.8 s per month; small event cards pause 1.2 s at 1× (none at 4×; they queue in the log) |
| Acceptance | AC1: each world's timeline moves only that world (and its drawer cursor); "play all" moves every world. AC2: every visual in 9.2 shows its number on tap. AC3: the ledger lines of month t sum exactly to Δcash(t). AC4: after a choice, playback resumes within 300 ms |

#### S3. Key-moment card

| Aspect | Spec |
|---|---|
| Placement | Opens **over the picture of the world it belongs to** (on a phone, as a bottom sheet over the lower part of that world, D60). Only that world pauses; the others keep playing (D41, superseding the "all worlds freeze" part of D23). On a phone every world stops and the waiting worlds are asked one after another under 「👉 该你选了」 (D61). The "line to yourself" field is folded behind "✍️ 写一句给自己" to keep the card short |
| Front | Icon, title, one-sentence story (light humour allowed), the world and month, 2–3 options each with preview tags (`💰↓ ⏰↑ 😊↑`, one arrow per ≥10% change, two for ≥30%), then "✏️ My own way" (Phase 2) and "🎲 Let it decide for me" (uses the style's automatic rule, which is named) |
| Plain explanation | Under each option label, one line says what it actually does in numbers ("每周少干5小时，工资少3%"), because the arrows hide changes under 10%. Every option must have one (test). Check-in moments also show what the past year looked like (savings change, weekly work and commute hours, mood in words) (D25) |
| A line to yourself | Optional small field under the options: "此刻想对自己说一句？ One line to yourself right now?" (≤60 characters). Saved with the decision, shown on the ending card and in the album; never sent anywhere |
| Back ("Why?") | Why this moment happened (roll vs chance, or the scheduled check-in), base-rate chip, "happened in x of 100 futures", what each option changes in plain words, what the automatic choice would be |
| My own way | Text box → translation shown as plain lines plus preview tags → each line editable within its limits → Confirm. Unrealistic requests get a light, honest reply and the nearest realistic option (6.18) |
| Acceptance | AC1: preview tags match the engine's effect bundle. AC2: the auto option always states its rule ("Cautious: take any job when savings cover <6 months"). AC3: a confirmed custom option is stored with its text and blocks and replays identically |

#### S4. Guess editor (replaces v1.0 "Review" and "Emotion check")

| Aspect | Spec |
|---|---|
| Purpose | Make the world more real, one tap at a time |
| Entry | Tap a "?" tag in the world, a gauge, or "All guesses" from the meter |
| Components | Value, unit, source chip (`user` / `ai_assumed` / `typical_table` / `template` / `derived`), optional range (min / likely / max), **impact preview** (delta chips on the 4 gauges for that world at the horizon P50, within 300 ms); list view of all guesses sorted by impact; optional **Feelings check** (3–6 quick questions per world, mapped as in 6.6, offered once after the first ending) |
| Rules | Hard validation: down payment ≥15% of price [R-cn §5]; loan term ≤30 years; hours/week ≤168. Soft warnings: growth >15%/yr, layoff probability >30%/yr |
| Acceptance | AC1: the preview delta equals (re-sim with edit) − (re-sim without), same seeds, 200 runs. AC2: confirming or editing a guess updates the meter immediately |

#### S5. Results

Redesigned 2026-11-19 (D42) after the first playtest: "the ending is very unclear", "many metrics are hard to understand". The page now answers, in order: *what ending did each world reach and why*, *how did each area change since the decision day*, *how did the worlds compare month by month*, *which moments mattered*, and only then *how this compares with 100 futures*. Every number comes from the engine (9.2); the analysis is in `app/src/lib/debrief.ts`.

| Order | Block | Spec |
|---|---|---|
| 1 | Ending reveal | One large hero card per world (world colour): icon, ending name, funny line, **one generated sentence** naming the areas where this world is clearly best or worst ("钱攒得更多（5年后净资产¥194万），但每周空闲只有27小时，心情大多有点累。"), the ending rule in plain words (`ENDING_WHY`), rarity in words ("100 种可能的未来里有 67 种是这个结局"); "第一次解锁" when new; added to the album |
| 2 | 和现在比 (vs decision day) | The four areas (`STAT_META` icon and colour), each world start → end with a coloured arrow and the change: 💰 net worth decision day → horizon; ⏰ free hours/week first month → mean of the last year; 😊 mood word first month → last year; 🛡️ months the savings would last decision day (savings ÷ baseline outflow) → last month, with the 抗风险 explanation. One verdict line per area across worlds ("去大厂多攒 ¥58.5万。", "空闲差不多。") |
| 3 | One shared timeline | All worlds on one time axis (0 → horizon), tabs 💰 净资产 / 😊 心情 / ⏰ 每周空闲 / 🛡️ 存款够花几个月 (capped at 3 years), each world's played path in `--w0..2`, ◆ = the player's decisions, ○ = events. Tap/hover (or ←/→) a month: every world's value and what happened that month. Tapping a world name focuses it and shows its 100-futures P10–P90 band with one plain sentence. Hand-written SVG, viewBox follows the rendered width |
| 4 | 关键节点 (turning points) | Per world a vertical story timeline of 3–6 moments in time order, the strongest marked "影响最大". **Decisions:** the same run re-simulated with this one decision changed (later decisions kept where they still occur, missing ones automatic) — against the automatic pick if the player chose differently, otherwise against the other option that changes the most — shown as "比起选「X」：5年后净资产 +¥5.9万 · 之后平均每周空闲 −5 小时 · 接下来半年心情好一点 · 结局会变成「…」". **Events** (risk, boost, warning): one-off ledger money, jobless months and the cash shortfall over them, the mood dip/lift, the free-time change; repeated events are grouped ("一共来了 3 次"). **Mood swings** ≥ 1.5 not explained by the above, with the main mood part. Ranking weight (assumption): 3 months of spending ≈ 1 mood point ≈ 5 free hours/week. Tapping one moves the chart cursor there |
| 4b | Housing debrief | Housing pack only, stays visible: the rent-vs-buy waterfall (6.14) |
| 5 | Your path vs 100 futures | Per world: "你这条路比 100 种未来里的 N 种好", a row of 100 dots from worse to better with the player's path ringed, then luck and choices **in words and real units**: "运气一般：同样的运气如果全交给自动选择，会比 52 种未来好。" and "你的选择：比全交给自动选择多攒 ¥3.2万，每周空闲少 1 小时。" (player path vs the same run with automatic choices). The score is named once: "好坏按钱、空闲、心情、抗风险四样一起算" |
| 6 | What next | 换个选择再玩一次 / 换一种运气 / 看看运气差的未来 / 让世界更真实, directly under block 5 |
| 7 | 更多分析 (collapsed) | What matters to you (weights, presets, score per world with "综合分 0–100" explained, tie band, regret as "100 种未来里有 N 种，选别的路会明显更好"); 100-futures ranges in real units (net worth, free hours, mood word: P10 / P50 / P90, and "存款撑不过3个月" in x of 100); where the money differs (ledger drivers); decision style; life map (seven mood bands); reflection note; rewind and branches; bad-luck challenge; poster |
| Acceptance | AC1: scores recompute in <50 ms on weight change. AC2: luck + choices sum exactly to the player's score minus the ensemble median (T13; shown in words). AC3: every number on the page is traceable to an engine fact. AC4: 2 and 3 worlds, all packs, 360 px without horizontal scroll, light and dark |

#### S6. Album

- Grid of all endings (shared, pack and hidden) with silhouettes for undiscovered ones; rarity, first-unlocked date, and the decision it came from.
- Badges (e.g. "Survived bad luck", "野路子 Unconventional Path").
- Each album entry keeps the ending card, the life map and the player's "lines to yourself".
- Stored locally; exportable with the scenario JSON, and movable to another device with a **move code** (the JSON compressed into a text code; no account).

#### S7. Share

- Poster generator: 3:4 (1080×1440) and 9:16 (1080×1920): ending title and illustration, 3 key numbers with ranges, "x of 100 futures" line, world colours.
- **Hide amounts** on by default for salary and savings (shows % differences and bands only).
- Optional life-map grid and fun side stats on the poster; a "try your own" link that opens the same pack with sample data (never the player's data).
- Acceptance: hide-amounts removes every absolute ¥ figure (automated text scan).

#### S8. Settings

- AI on/off; AI endpoint and key (stored only on this device); what is sent and when.
- Export all, delete all.
- Rates "as of" date with sources.
- Theme (system / light / dark), reduced motion, colour-blind palette, sound (off by default).
- Optional time→money toggle with hourly value.
- **Gentle mode** (温和模式): softer wording and visuals for heavy moments (no storm or crying face; neutral card frame). The numbers are unchanged.

---

## 6. Simulation model specification

This section is the contract for the `/engine` package. It is a pure TypeScript module with no UI dependencies, deterministic for a given seed, scenario, locale version and list of player decisions, and run in a Web Worker.

**Where the v2 additions are.** 6.1–6.3 are rewritten. 6.4–6.7, 6.9–6.12 and 6.14–6.16 (T1–T10) are carried over from v1.0. 6.8 (bad-luck mode) and 6.13 (endings) are rewritten. The new mechanics are in **6.17–6.22**: key moments, effect building blocks, automatic styles, the player path with luck vs choices, planned events, and the realness meter.

### 6.1 Concepts

- **Scenario:** one decision. The shared baseline (savings, sleep, chores, mood baseline), pack, horizon, master seed, style, weights, locale version, planned events, and 2–3 worlds.
- **World (option):** items (income, expense, time, emotion), risks, key moments, assets, loans and a housing mode.
- **Run:** one simulated future of one world. **Ensemble:** N runs per world (500). Run *i* of every world uses the same random streams (common random numbers, CRN), so differences between worlds come from the options, not from luck.
- **Key moment:** an event or scheduled check-in that offers 2–3 options (6.17). In ensemble runs the **automatic style** picks the option (6.19). In the **player path** the engine stops and the player picks.
- **Player path:** the run the player watches and steers. It uses the random streams of one ensemble run (by default the typical run, 6.9) plus the player's decisions (6.20).
- **Effect block:** the unit of change that options, custom options and planned events are built from, each with hard limits (6.18).
- **Guess:** any input not stated by the player. It has a source (`ai_assumed`, `typical_table`, `template`) and a "?" tag in the world until confirmed (6.22).

### 6.2 Data model (TypeScript outline)

The v1.0 types are kept; v2 changes and additions follow.

```ts
type Source = 'user' | 'ai_assumed' | 'typical_table' | 'template' | 'derived' | 'research_default';
interface Num { value: number; min?: number; max?: number;            // range → triangular(min, value, max)
                source: Source; note?: string; quote?: string }       // quote: player's words supporting a 'user' value

type PackId = 'job' | 'study' | 'housing' | 'custom';
type Style = 'cautious' | 'balanced' | 'bold';

interface Scenario {
  id: string;                                    // UUID, permanent (16.3)
  schemaVersion: number; createdAt: string; updatedAt: string;   // ISO timestamps, for later sync
  title: string; sentence: string;               // the player's original sentence
  pack: PackId; packVersion: string;
  locale: 'cn'; localeVersion: string;           // e.g. 'cn-2026.11'
  currency: 'CNY'; startCalendarMonth: number;   // 1..12
  horizonMonths: number;                         // job 60, study 84, housing 120; max 360
  masterSeed: number; runs: number;              // 500
  style: Style;
  profile: { ageBand: '18-21' | '22-25' | '26-29' | '30-34' | '35-39' | '40-45';
             cityTier: 1 | 2 | 3 | 4; hasPartner?: boolean };
  baseline: { savings: Num; sleepHoursPerWeek: number; choreHoursPerWeek: number;
              moodBaseline: number; cashYield: Num; debtRate: number };
  weights: { money: number; time: number; risk: number; emotion: number };   // sum = 1
  timeValue?: { enabled: boolean; hourlyValue?: number };
  plannedEvents: PlannedEvent[];                 // 6.21
  options: Option[];                             // the worlds, 2–3
  player: PlayerPath;                            // 6.20
}

interface Option {                               // as v1.0, plus:
  id: string; name: string; color: string;
  employment?: Employment; study?: StudyTrack; examTracks?: ExamTrack[];
  incomes: CashItem[]; expenses: CashItem[]; timeItems: TimeItem[];
  emotions: EmotionItem[]; risks: Risk[]; keyMoments: KeyMomentRef[];
  assets: Asset[]; loans: Loan[];
  housing: { mode: 'rent' | 'own' | 'parents' | 'dorm' | 'other' };
  traits: string[];                              // e.g. 'big_company', 'state_job' (used by endings and rules)
}

// --- Key moments (6.17) ---
interface KeyMomentDef {
  id: string; pack: PackId | 'shared'; title: string; story: string; icon: string;
  trigger: { kind: 'risk'; riskId: string }                       // fires when this risk fires
         | { kind: 'checkin'; month: number | 'exam_result' | 'probation_end' | 'age_35' }
         | { kind: 'condition'; cond: ConditionId; probPerYear: number };
  requires?: ConditionId[];                     // e.g. 'has_partner', 'owns_home'
  options: ChoiceOption[];                      // 2–3
  auto: Record<Style, AutoRule[]>;              // first matching rule wins; last rule has no `when`
  allowCustom: boolean;
  priority: number;                             // used when the pause cap is reached (6.17)
}
interface KeyMomentRef { id: string; overrides?: Partial<Pick<KeyMomentDef, 'options' | 'trigger'>> }
interface ChoiceOption { id: string; label: string; effects: EffectBlock[];
  chains?: ChainRule[]; riskLevel: 'low' | 'mid' | 'high' }      // riskLevel used by fallback auto rules
interface AutoRule { when?: Condition; pick: string }            // pick = option id
type Condition = { runwayLt?: number; runwayGte?: number; freeHoursLt?: number; moodStatLt?: number;
                   cashGte?: string /* expression, e.g. 'downPayment+costs' */ };

// --- Effect blocks (6.18) ---
type EffectBlock =
  | { kind: 'salary'; multiplier: Num; months?: number }                   // no months = permanent
  | { kind: 'cash'; amount: Num }                                         // one-off, + or −
  | { kind: 'expense'; monthlyDelta: Num; months?: number; category: LedgerCategory }
  | { kind: 'income'; monthlyAmount: Num; months?: number; startDelay?: number; successProb?: number }
  | { kind: 'hours'; timeKind: TimeItem['kind']; deltaPerWeek: Num; months?: number }
  | { kind: 'moodShock'; value: number }
  | { kind: 'emotionItem'; tag: EmotionTag; score: Num; months?: number }
  | { kind: 'riskScale'; riskId: string; factor: number; months?: number }
  | { kind: 'flag'; flag: StateFlag; on: boolean; months?: number }
  | { kind: 'job'; action: 'unemployed' | 'search' | 'new_job'; salaryMultiplier?: Num; months?: Num;
      newTraits?: string[]; probationMonths?: number }
  | { kind: 'move'; newRent: Num; oneOffCost: Num; commuteDeltaMin?: Num }
  | { kind: 'prepay'; loanId: string; amount: Num; mode: 'reduce_payment' | 'shorten_term' }
  | { kind: 'sellAsset'; assetId: string }
  | { kind: 'exam'; track: string; action: 'retake' | 'withdraw' };

// --- Decisions, player path, planned events (6.20, 6.21) ---
interface Decision { id: string;                // UUID, permanent
  worldId: string; t: number; keyMomentId: string;
  note?: string;                                  // "a line to yourself", ≤60 chars, local only
  pick: { kind: 'option'; optionId: string } | { kind: 'auto'; optionId: string }
      | { kind: 'custom'; text: string; effects: EffectBlock[]; summary: string[] } }
interface PlayerPath { run: number;                 // ensemble run index whose random streams are used
  decisions: Decision[]; mode: 'normal' | 'bad_luck' }
interface PlannedEvent { id: string; text: string; worlds: string[] | 'all'; month: number;
  effects: EffectBlock[]; source: 'user' | 'ai_assumed' }

// --- Study pack (section 7.5) ---
interface ExamTrack { id: string; kind: 'postgrad' | 'civil_service';
  attempts: number;                              // attempts allowed before auto-withdraw, default 2
  stages: { name: string; month: number | 'calendar:3' | 'calendar:12'; passProb: Num }[];
  onPass: EffectBlock[]; onFailKeyMoment: string }
interface StudyTrack { years: Num; tuitionPerYear: Num; stipendMonthly: Num;
  gradSalaryMultiplier: Num }                    // vs the 'work now' world's salary path (to research)

interface MonthState {                           // as v1.0, plus:
  keyMoment?: { id: string; decision?: Decision; auto: boolean; capped?: boolean };
  sideStats: { hair: number; darkCircles: number; social: number };   // 9.3, display only
  // …all v1.0 fields: cash, debt, netWorth, liquidationNetWorth, ledger, freeHours, mood, stats, flags, events…
}
```

The full v1.0 types (`Employment`, `CashItem`, `TimeItem`, `EmotionItem`, `Risk`, `RiskEffect`, `ChainRule`, `Asset`, `Loan`, `LedgerCategory`, `EventInstance`) are unchanged; see v1.0 §6.2.

### 6.3 Monthly step order (per world, per run)

At t = 0 the engine records the initial state: one-off items at `start = 0` (down payment, deed tax, renovation, moving) are applied, and loans and assets are created. Planned events at month 0 apply here.

For each month `t = 1..H`:

| # | Step | Detail |
|---|---|---|
| 1 | Calendar | `calMonth = ((startCalendarMonth − 1 + t − 1) mod 12) + 1`. In January (t > 1), reset the tax-year accumulators and apply LPR repricing to LPR loans whose `repriceMonth` = 1 |
| 2 | Activate / expire | Items and effect blocks whose window contains t are active. Flags (unemployed, studying, renting, owning, burnout) are evaluated |
| 3 | Planned events | Planned events with `month = t` for this world apply their effect blocks (6.21) |
| 4 | Risk rolls | For each risk not active and inside its window: `u = rng(stream(riskId or optionId:riskId), run, t)`; fire if `u < p_m` (6.7). Fired events create instances, apply one-off effects and schedule duration effects and chains. Chained events due this month fire here. Exam stages due this month roll here |
| 5 | Key moments | For each key moment triggered this month (by a fired risk, a check-in or a condition), in `priority` order: **ensemble run** → apply the option chosen by the style's auto rule; **player path** → if the pause cap allows, stop and return a `pending` key moment to the UI, then resume at this step with the player's decision; otherwise auto-pick and mark `capped` (6.17). The chosen option's blocks apply from this month |
| 6 | Gross income | Salary (unless unemployed or studying), bonus (in `bonusMonth`), stipend, other incomes, with step growth: `amount · (1+g)^floor((t − start)/12)` |
| 7 | Payroll | 五险一金 employee contributions; cumulative IIT withholding; bonus tax (6.4.2–6.4.3). Housing-fund contributions credited to the 公积金 account |
| 8 | Expenses | Living, rent, tuition, commute cost, housing costs, event cash, with step growth |
| 9 | Loans | Per loan: interest = balance · r_m; payment by method; principal = payment − interest; apply a prepayment if scheduled; balance −= principal |
| 10 | Assets | `value *= (1 + a_run)^(1/12)`; event asset shocks applied |
| 11 | Cash | `cash_t = cash_{t−1} + yield + takeHome + otherIncome − expenses − loanPayments + eventCash` (6.4.1). Negative cash becomes debt at `debtRate` |
| 12 | Time | Free hours (6.5) |
| 13 | Emotion | Mood with adaptation, shocks and feedback (6.6) |
| 14 | Derived | Net worth, liquidation net worth, runway, exposure, life stats (6.10), side stats (9.3) |
| 15 | Checks | Milestones, warnings, failure states, burnout flag (6.11); chain and condition triggers scheduled for t+delay |
| 16 | Record | Store the MonthState with ledger lines, trace parts and any decision |

The order is part of the contract. Risks and key moments come **before** flows, so an event's effect and the player's response show up in the same month as the card.

**Randomness inside options.** An option's own random draws (e.g. how long a job search lasts) use the stream `hash(runSeed, keyMomentId:optionId)`. Choosing a different option therefore never shifts the luck of unrelated events, which keeps branch comparisons and the luck-vs-choices split exact.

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


### 6.8 Bad-luck mode (stress test as a challenge)

Bad-luck mode replays the player path with a **fixed, labelled set of setbacks** instead of random luck. It is a deterministic overlay on run 0 of each world, not part of the ensemble or any score, and the banner says "压力测试：不是预测 / Stress test, not a forecast". It is inspired by war-game red teams and firenum's canned stress tests [R-sims §4, R-plan §Q2].

The player plays it like a normal path: the setbacks arrive as key moments and the player chooses. The goal is to finish without breaking.

| Pack | Default overlay (editable list) |
|---|---|
| Job | Layoff at t = 6 lasting 6 months (re-employ at ×0.90; no severance in the probation window); health scare ¥30,000 at t = 9; family need ¥50,000 at t = 18 |
| Study | First exam attempt fails in every exam world; family support stops at t = 12; health scare ¥20,000 at t = 15; in the work world, layoff at t = 10 for 4 months |
| Housing | Buy: home value −15% at t = 12, LPR +0.50 pp at the next January, major repair ¥30,000 at t = 24. Rent: rent +10% at the next renewal, landlord sells at t = 12. Both: one earner laid off at t = 6 for 6 months (household income −50%) |

**Output per world:** minimum runway, months in debt, minimum mood, months in burnout, and a verdict: **Survives** (no debt) / **Bruised** (debt ≤3 months) / **Breaks** (debt >3 months or debt > 6× monthly outflow). "Survives" unlocks the badge "扛住了 Survived bad luck" for that pack.

**v2 note (implemented 2026-11-19, D29).** `SimOptions.badLuck` (`app/src/engine/badluck.ts`; overlays as data in `app/src/content/badluck.ts`). In bad-luck mode no risk is rolled: a risk fires only when the overlay schedules its `catalogId` at that month, with the overlay's amount, and it skips its usual gating (window, cooldown, probation-only) except "requires employed". A setback whose `catalogId` the world doesn't have applies its own `effects` instead (for Pack 2/3 overlays). Chains roll as usual. Setback key moments ignore the pause spacing (they still count toward the cap), so the player answers each one. A job loss with `jobLossMonths` fixes the re-employment month and pay (×0.90), **whatever the player chooses**: the choice still sets rest vs search, search hours and mood. The overlay runs on the player path's run *r*, not run 0, so the parameters match the world the player watched. Verdict: `badLuckReport()`; "debt > 6× monthly outflow" is checked against that month's outflow. The badge is named **"熬过了倒霉年 Survived the bad-luck year"** (user wording) and stored per pack as `survived_bad_luck:<pack>`.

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

**v2 note (implemented 2026-11-18).** Randomness is **counter-based**: every draw is `hash(runSeed, streamKey, index)` (`app/src/engine/rng.ts`), not a sequential PRNG. Nothing is consumed in order, so a different choice can never shift unrelated luck; this is what makes T12 hold exactly.

**v2 note.** The ensemble always uses the automatic style (6.19). The typical run's index becomes the default `PlayerPath.run`; "Another future" and "A hard future" set `run` to that run's index and keep the player's decisions where the same key moments occur (6.20).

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

**v2 change to the Wealth scale (implemented 2026-11-18).** With `S = 12 × monthly outflow`, Wealth saturated at 100 for anyone who saves (e.g. persona P1 gains ~¥1.1M over 5 years against S ≈ ¥80k), so money differences between worlds vanished. v2 uses `S = (H / 12) × 12 × ref`, where `ref` = the mean starting gross monthly pay across the scenario's worlds (or the baseline monthly outflow if larger). Gaining one year of gross pay per year of horizon gives Wealth ≈ 88. The same S applies to every world, so they stay comparable.

**Extremes and imbalance. Gauges go red only in their low danger zone. A high gauge paired with a low one triggers an *imbalance* note, not a failure. For example, Wealth ≥ 75 with Time < 30 shows "Golden-cage pattern". Few always-visible gauges are legible, and Reigns shows that danger at the extremes creates balancing tension [R-games §5]. In a real-life tool, "too much" of one thing is shown as a trade-off, never as death.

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


### 6.13 Endings (per run, rule-based, with rarity)

Changed from v1.0: the ending now belongs to **one run**. The player path gets an ending, and so does every ensemble run, so the player sees how often their ending happens.

**Measures used.** Stats are the 0–100 life stats of 6.10. "Mean" is over all months of the run; "end" is the horizon month. `L_t` = the equal-weight average of the four stats in month t (endings never depend on the player's weights).

**Evaluation order (first match wins):**
1. **负债人生 In the Red** (shared, severe).
2. **Hidden endings** (6.13.3), player path only.
3. **Pack endings** (section 7), most specific first.
4. **Shared endings** below, in order.
5. **平平淡淡 Treading Water** (fallback).

#### 6.13.1 Shared endings (thresholds are assumptions, tuned in playtests)

| # | Ending | Rule |
|---|---|---|
| S1 | 负债人生 In the Red | Ends with debt > 0 |
| S2 | 风暴幸存者 Storm Survivor | ≥3 major setbacks (layoff, failed probation, health scare ≥ ¥20k, family need, landlord sells, market shock, exam failure) and ends with cash > 0 |
| S3 | 走钢丝 Tightrope Walker | Runway < 1 month in ≥3 months (and no debt at the end) |
| S4 | 逆风翻盘 Comeback | Mean `L` over the first half ≤ 40 and mean `L` over the last 12 months ≥ 60 |
| S5 | 发量告急 Hair Alert | Work hours ≥ 55 h/week in ≥50% of months |
| S6 | 耗尽 Running on Empty | End Wealth ≥ 65 and (mean Mood ≤ 40 or mean Time ≤ 30) |
| S7 | 财务自由预备役 Early Freedom | End Wealth ≥ 80 and mean Mood ≥ 45 |
| S8 | 躺平大师 Master of Lying Flat | Mean Time ≥ 70, mean Mood ≥ 50, end Wealth < 55 |
| S9 | 小确幸 Small Joys | Mean Time ≥ 55, mean Mood ≥ 55, end Wealth 45–80 |
| S10 | 稳稳的幸福 Steady and Content | End Wealth ≥ 50, mean Time ≥ 45, mean Mood ≥ 45, mean Security ≥ 50, and Security never < 30 |

Mood thresholds were lowered by 5 on 2026-11-18. A mood of 0 is a Mood stat of exactly 50, so "≥ 50" rules failed for any calm world with a small setback, and 91% of a calm sample world fell through to the fallback.
| — | 平平淡淡 Treading Water | Fallback |

Each ending card has: title (中文 / English), an illustration, one funny line, 3 key numbers, and the question "值得吗？ Was it worth it?" [R-games §2].

#### 6.13.2 Rarity

`share` = the fraction of the 500 ensemble runs of **that world** that end with the same ending (shown as "x of 100 futures").

| Rarity | Share |
|---|---|
| Common 常见 | ≥ 30% |
| Rare 稀有 | 5% – <30% |
| Legendary 传说 | < 5% (including 0, when only the player's choices reached it) |
| Hidden 隐藏 | Hidden endings (never reached by automatic choices) |

#### 6.13.3 Hidden endings and badges (Phase 2)

Hidden endings depend on the player's own decisions, so they only occur on the player path. Examples:

| Ending | Rule |
|---|---|
| 野路子 Unconventional Path | ≥2 confirmed custom options in this world, and not In the Red |
| 三顾不就 Thrice Declined | Declined 3 promotion or headhunter offers |
| 说走就走 Restless | Changed job or city ≥3 times |
| 全托管 Autopilot | Every key moment set to "Let it decide for me" |

Badges are not endings; they are awarded alongside: "扛住了 Survived bad luck", "全收集 Collector" (all shared endings), "真实度100% Fully Real" (meter at 100%).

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


v2 additions to the Why queries:

| Question | Answer construction |
|---|---|
| "Why this key moment?" | The trigger (roll vs chance, scheduled check-in or condition), and whether it was capped |
| "What did my choice do?" | Branch difference: the player path vs the same run with the automatic pick at that moment, per stat and in cash at the horizon (6.20) |
| "Why is this a guess?" | Source chip, the typical-table row or template default used, and its impact rank |
| "What did my own option turn into?" | The stored text, the effect blocks and any limits that were applied (6.18) |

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


**v2 additions to the defaults.**

| Parameter | Default | Source / status |
|---|---|---|
| Horizon, study pack | 84 months | Assumption |
| Key moments per world (player path) | Normal: max 6 pauses; Quick: max 3; min 4 months between pauses in one world | Assumption, tune in playtests |
| Style default | Balanced (asked as a tap question) | — |
| Debt rate, study pack | 0%, labelled "borrowed from family" | Assumption (students' shortfalls are usually covered by family) |
| Family support (study pack) | none / some / yes → ¥0 / ¥1,000 / ¥2,500 per month | Assumption (to research) |
| Exam pass probabilities, stipends, tuition, graduate salary premium, civil-service pay | — | (to research), see 7.5 |
| Rarity thresholds | 30% / 5% | Assumption |

#### 6.15.1 Typical-values table (new)

Guesses come from a fixed, versioned table in `locales/cn.json` (`typical` section), looked up by the profile from the tap questions and the sentence. The AI never fills a guess with its own number.

| Lookup key | Values | Status |
|---|---|---|
| City tier × age band | Gross monthly salary (P25 / P50 / P75), months per year, raise range | (to research): NBS average-wage statistics, recruitment-platform salary reports |
| City tier | Rent for a one-bedroom and for a shared flat; living costs; commute minutes (P50) | (to research): rental-platform city reports |
| Age band | Savings (P25 / P50 / P75), used only when the player skips the savings question | (to research) |
| Industry trait (`big_company`, `state_job`, `startup`, `other`) | Work hours/week, layoff probability, raise range, probation length | Assumption until sourced |
| Pack-specific | See section 7 | Mixed |

**Rules.**
- Every row has `source`, `asOf` and `status` (`cited` / `to_verify` / `assumption`), shown on the guess chip.
- **Values (2026-11-18):** the table now comes from `research_notes/typical_values_cn.md` and lives in `app/src/content/locale-cn.ts`. Hours/week, CPI, a few contribution bases and graduate pay are cited. Salary by age, rent per flat, savings by age, months of pay, big-tech hours and layoff rates are extrapolations or assumptions, and are labelled that way.
- The realness meter counts every typical-table value as a guess, whatever its status.
- City tier comes from the city named in the sentence (a fixed city→tier list), or tier 2 if none is named.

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
Implemented in `app/src/engine/__tests__/badluck.test.ts`. The search hours start at t = 7, the month after the layoff card, because step 2 (activate/expire) runs before step 5 (key moments); this matches normal mode.

**T10. External parity.** Results match 3 bank mortgage calculators and the 个人所得税 App for 5 scenarios each, within ±¥1 (manual test, recorded in `/engine/tests/parity.md`).

**v2 tests (key moments, player path, blocks).**

**T11. Auto parity.** If the player picks the automatic option at every key moment, the player path equals ensemble run `r` bit for bit.

**T12. Branch isolation.** Changing the decision at key moment k (month t_k) leaves every MonthState before t_k unchanged. After t_k, the risk-roll values `u` of all risks not affected by the option stay identical.

**T13. Luck + choices identity.** `luck + choices = S_player − M` exactly, for every world and weight setting (6.20).

**T14. Block limits.** A custom option asking for "salary ×10" produces a `salary` block clamped to ×1.15, with a clamp note shown to the player. Property test: 10,000 random custom block lists within limits never break the T8 invariants.

**T15. Rarity sanity.** With every risk probability at 0 and no ranges, all ensemble runs of a world get the same ending, so its share is 100% (Common).

**T16. Pause cap.** A test scenario that triggers 9 key moments in one world produces at most 6 pauses on the player path; the rest are auto-picked and marked `capped`, with the highest `priority` moments shown first.

### 6.17 Key moments

**What triggers them.**
- **Risk-linked:** a catalog risk fires (e.g. layoff) and its key moment opens with the event's base effect already applied (salary stops, severance paid).
- **Check-ins:** scheduled months, such as the end of probation, exam results or "one year in". Every pack defines 1–3 check-ins so each world gets at least 2–3 key moments even with calm luck.
- **Conditions:** a state plus a chance, e.g. "burnout flag turns on" or "headhunter call, 10%/yr, ×3 after choosing 'start looking'".
- `requires` filters out moments that don't fit (e.g. partner relocation needs `hasPartner`).

**Pause cap (player path only).**
- At most **6 pauses per world** in Normal sessions and **3** in Quick sessions, with at least **4 months between pauses** in the same world (assumption). Quick sessions keep the highest-`priority` moments.
- Key moments that would exceed the cap are auto-picked with the player's style and marked "decided automatically (you were busy)" in the log. Higher `priority` moments (layoff, exam results) win over lower ones (side-income chance).
- Ensemble runs never pause, so the cap does not change their results.

**Freezing.** All worlds share one clock. When any world reaches a key moment, every world freezes until the player decides. Simultaneous moments are shown in world order.

**"Let it decide for me".** Applies the style's auto rule and names it on the card. It counts as a decision of kind `auto`.

### 6.18 Effect building blocks and limits

Fixed options, player-written options and planned events are all built from the same blocks (6.2). Fixed options are authored per pack and may use the wider **pack limits**. Player-written options and planned events use the tighter **custom limits**.

| Block | Pack limits | Custom limits |
|---|---|---|
| `salary` multiplier | ×0–×1.5 | ×0.3–×1.15 |
| `cash` one-off | −(cash + 12 × take-home) … +12 × take-home | −(cash + 6 × take-home) … +3 × take-home |
| `expense` monthly delta | ±1.5 × take-home | ±1 × take-home |
| `income` new stream | ≤ 1 × take-home, successProb any | ≤ 0.5 × take-home, successProb ≤ 0.6 |
| `hours` per kind | −60 … +40 h/week | −20 … +20 h/week |
| `moodShock` | −6 … +6 | −3 … +3 |
| `emotionItem` score | −6 … +6 | −4 … +4 |
| `riskScale` factor | ×0–×3 | ×0.7–×1.5, and only on risks the pack marks `influenceable` |
| `months` (duration) | 1–36 | 1–24 |
| `job` search length | 1–12 months | 1–12 months |
| `move` new rent | Typical table P10–P90 for the city tier | Same |
| `prepay`, `sellAsset` | ≤ current cash / owned assets | Same |
| `flag` | Any | `living_with_parents`, `side_project`, `studying` only |

Global rules: total hours never exceed 168 (free hours clamp at 0 with the "Overcommitted" warning); `take-home` means the world's current monthly take-home pay, or ¥5,000 if it is 0.

**Translating a player-written option (Phase 2).**
1. The option translator (8.1) receives the text, the key moment, the world's current state summary and the block catalogue with custom limits.
2. It returns blocks, a plain-language summary line per block, and a realism flag: `ok` / `stretched` / `unrealistic`, plus the nearest realistic option when unrealistic.
3. The engine **clamps** every value to the custom limits and records each clamp.
4. The card shows the summary lines, preview tags and clamp notes. The player can edit any line within limits, then confirms.
5. Unrealistic text gets a light, honest reply, e.g. "我中彩票了" → "买彩票：每月 −¥200，中奖概率按真实彩票算" (buy tickets, −¥200/month, real odds).
6. Without AI, "My own way" opens the manual block editor (sliders for salary change, one-off cost, monthly cost, hours, mood and duration).
7. Custom options never enter ensemble runs; the results page says how many custom options the player path used.

### 6.19 Automatic styles

Each key moment defines, for each style, an ordered list of rules (`AutoRule[]`); the first rule whose condition holds picks the option. Pack tables in section 7 give the rules.

| Style | Intent | Fallback when a moment has no explicit rule |
|---|---|---|
| 稳妥 Cautious | Protect runway and stability | Option with the lowest `riskLevel` |
| 平衡 Balanced | Reasonable middle | Option with `riskLevel` = mid, else the first option |
| 敢闯 Bold | Take the upside | Option with the highest `riskLevel` |

- The style changes **choices only**, never probabilities. There are no luck presets (v1.0 C11 stays).
- Changing the style re-runs the ensemble (≤300 ms) and updates every "x of 100" figure; the results page labels them "100 futures, played Cautious / Balanced / Bold".

### 6.20 Player path, branching, luck vs choices

**The path.** `PlayerPath = { run r, decisions D }`. The engine recomputes the path from t = 0 whenever D changes (one run is cheap) and returns the next pending key moment, if any.

- Default `r` = the typical run (6.9). "Another future" and "A hard future" change `r`.
- Decisions are keyed by `(keyMomentId, occurrence number)`. When `r` changes, a decision is reused if the same key moment occurs again in that run; otherwise the player is asked.

**Branching (Phase 2).** "Rewind" to any earlier key moment keeps the decisions before it, drops those after it, and saves the old path as a branch. Up to 5 branches per world (assumption); branches can be compared side by side on the results page.

**v2 note (implemented 2026-11-19, D30).** A branch is `(run, decisions, kind)` plus identity (`app/src/lib/branches.ts`): UUID, `createdAt`/`updatedAt`, `parentId`, and the fork point `(keyMomentId, occurrence, t)`. Results are re-simulated, never stored (16.3 "deterministic replay"). Saves moved to `schemaVersion: 2` (`meta`, `branches`, `stressReturn` per world) with `migrateSave()` for schema-1 saves. Rewinding archives the current path, keeps `decisions[0..k−1]` and reopens key moment k inside its world; tests check that every month before t_k is identical and that the branch is deterministic. "Replay with different choices / another future / a hard future" also archives the finished path, so it can be compared. Limits: 5 path branches and 3 bad-luck runs per world (oldest dropped). The results page lists each world's decisions with "↺ 回到这里重选" and shows the branches side by side (ending, net worth, free time, mood, "better than N of 100", luck / choices, and the choice where it split), with "switch to this branch" and "delete".

**Luck vs choices.** For each world, using the player's current weights (6.12):

```
S_player = Score(run r, decisions D)
S_auto   = Score(run r, all decisions automatic)
M        = median Score over the ensemble (automatic)
luck     = S_auto − M          // how lucky run r was
choices  = S_player − S_auto   // what the player's decisions changed
luck + choices = S_player − M  // exact (T13)
```

- **Percentile:** "better than N of 100 futures" = share of ensemble runs with Score < S_player.
- **Per-decision effect** (the Why panel): Score(path) − Score(path with decision k set to automatic, later decisions kept where they still occur). These single-decision effects do not need to add up to `choices`, and are labelled "each choice on its own".
- **v2 note (2026-11-19, D42).** As a score this is exactly 0 when the player picked the automatic option (the counterfactual is the same path) and usually under 2 points otherwise, so the results page no longer shows it. `lib/debrief.ts` re-simulates the path with the automatic pick, or with the most different other option when they match, and reports the difference in end net worth, free hours and mood (S5 block 4). `decisionEffect` stays in the engine unchanged.

#### 6.20.1 Choice-style readout

For every non-automatic decision on the player path, the engine records which styles' automatic rules would have picked the same option at that moment, in that state.

```
match_s = (# decisions where the player's option = style s's automatic pick) / (# decisions with ≥1 option)
```

- Shown as "你的选择 4/6 次和「稳妥」一致" for the best-matching style, plus one pattern line if one holds. Pattern lines are rule-based, e.g. "bold only when runway ≥ 6 months" (all bold-matching decisions happened with runway ≥ 6), or "never declined a promotion".
- Custom options count as "your own way" and match no style; ties list both styles.
- The readout describes behaviour only and never judges it as good or bad. It can feed hidden endings (e.g. a perfect match of one style).

### 6.21 Planned events (Phase 2)

- Added at setup or any time via "+ Plan an event": free text ("第二年要孩子", "明年春天买车", "合同第18个月到期") or quick templates (baby, car, wedding, further study, contract end).
- The planned-event translator (8.1) returns a month, the worlds it applies to, and blocks within the custom limits; the player confirms. Quick templates need no AI.
- Planned events are plans, not choices, so they **apply to every run** of the selected worlds, including the ensemble.
- They show as pins on the timeline and can enable key moments (e.g. a baby enables "Bigger place?" in the housing pack).
- Values such as child-raising costs come from the typical-values table (to research).

### 6.22 Realness meter and guess tags

- Each pack lists its **main inputs** (15–25 fields) with an impact weight w ∈ {3, 2, 1}, set by the pack author from sensitivity (later: computed by a tornado analysis).
- `realness = Σ w_f · [source_f = user] / Σ w_f` over the main inputs; shown as a bar and as "built on N of your numbers and M guesses".
- A "?" tag appears on the world object that represents a guessed main input (the house for rent, the office for hours, the coin pile for savings). Other guesses are in the list view of S4.
- Confirming a guess unchanged sets its source to `user` with the note "confirmed".


---

## 7. Decision packs and event catalog

### 7.1 What a pack contains

| Part | Content |
|---|---|
| Sentence patterns | Example sentences and keywords the sentence reader uses to pick the pack and name the worlds |
| Tap questions | ≤2 pack questions (plus the shared style question) |
| Typical values | Rows of the typical-values table (6.15.1) and pack defaults |
| Main inputs | 15–25 fields with impact weights for the realness meter (6.22) |
| Worlds | Default world names and traits (2, or 3 for the study pack) |
| Key-moment pool | 8–10 key moments with options, effect blocks, auto rules and priority |
| Small events | Card-only events (no pause) |
| Endings | Pack endings, evaluated before the shared endings (6.13) |
| Horizon | Default number of months |
| Bad-luck overlay | 6.8 |
| Tests | At least one worked example per pack in 6.16 style |

All effect sizes and probabilities in this section are **assumptions** unless marked otherwise, and are shown as such on card backs.

### 7.2 Shared event catalog (carried over from v1.0)

Events that are key moments in v2 are marked in 7.3–7.6; the rest appear as cards only.

Card front: icon, title, a one-sentence story, and an effect line (e.g. "−¥18,000/mo for 4 months"). Card back ("Why?"): annual chance, monthly chance, **base-rate source chip** ("cited" with a link, or "assumption"), "happened in x of 100 futures", and chained follow-ups. Gold border for positive, red for negative, grey for neutral.

**Honesty note.** The research found no cited CN base rates for most personal events (gap in [R-cn §4–5]). In MVP they are labelled **assumption** and editable. Sourcing them is an open task (Q3).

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

**v2 changes to the catalog.** E01 (layoff), E02 (failed probation), E03 (promotion), E07 (landlord sells), E10 (market shock), E11 (family need) and E12 (burnout) now open key moments. E13 (re-employment) is replaced by the job-search block of the option the player picks. All others stay card-only.

### 7.3 Shared key moments (all packs)

| ID | Key moment | Trigger | Options → main effects | Auto: Cautious / Balanced / Bold |
|---|---|---|---|---|
| KS1 | 家里用钱 Family needs money | E11 fires (amount drawn as in E11) | **Pay in full**: cash −amount, shock +1 · **Pay half**: cash −50%, shock −1 · **Can't right now**: shock −3, emotion item "guilt" −2 (ρ 0.5, h 6) | Half if runway < 6, else full / Full if runway ≥ 4, else half / Full if runway ≥ 3, else half |
| KS2 | 倦怠预警 Burnout warning | Burnout flag turns on (E12) | **Take 2 weeks off**: work −40 h/week for 0.5 month, shock +3, promotion ×0.9 for 6 months · **Push through**: no change (burnout effects continue) · **Quit**: job → unemployed + search, shock +2 | Take off / Take off / Quit if runway ≥ 9, else push through |
| KS3 | 一年了，还好吗？ One year in: still happy? | Check-in at t = 12 | **Stay the course**: nothing · **Change something**: work −5 h/week, salary ×0.97, promotion ×0.8 for 12 months · **Start looking**: headhunter hazard ×3 for 12 months, hours +3 for 3 months | Stay / Change if Mood stat < 35, else stay / Start looking if Mood stat < 45, else stay |
| KS4 | 健康警报 Health scare (serious) | E05 fires with cost ≥ ¥20,000 | **Treat it fully**: cost as drawn, work −10 h/week for 2 months · **Minimum treatment**: cost ×0.5, chained follow-up chance 0.3 → 0.6 · **Take a long break**: cost as drawn, unemployed 3 months, shock +2 | Treat fully / Treat fully / Treat fully |

KS4 is offered only if the pack doesn't already pause in that month; minimum treatment is presented neutrally, with its follow-up risk on the card.

### 7.4 Pack 1: Job change

| Field | Value |
|---|---|
| Ages | 22–45 |
| Horizon | 60 months |
| Example sentences | "要不要跳去大厂", "留在国企还是去创业公司", "offer多30%但通勤90分钟" |
| Tap questions | Age band; savings range (<¥50k / ¥50–200k / ¥200k–500k / >¥500k) |
| Worlds | A "留下 Stay" (current job), B the new job; traits from the sentence (`big_company`, `state_job`, `startup`) |
| Main inputs (weight) | Gross salary per world (3), months per year (2), hours (3), commute minutes (3), savings (3), rent (2), living costs (2), layoff probability (2), raise range (2), probation length (1), city (1), housing fund rate (1) |

**Key moments.**

| ID | Key moment | Trigger | Options → main effects | Auto: Cautious / Balanced / Bold | Priority |
|---|---|---|---|---|---|
| J1 | 试用期结束 End of probation | Check-in at probation end; E02 rolls during the window | Pass: a card only, no pause. Fail: opens J2 without severance | — | 9 |
| J2 | 被裁员 Laid off | E01 fires (or E02 fail) | **Rest 3 months first**: no search for 3 months, shock +2; then search triangular(2, 4, 9) months · **Job-hunt now**: search triangular(2, 4, 9) months, +15 h/week, shock −1 · **Take a lower-paid job right away**: search 1 month, then salary × triangular(0.7, 0.8, 0.9), emotion item "settled" −2 (ρ 0.5, h 6) | Lower-paid job if runway < 6, else job-hunt / Job-hunt; rest if runway ≥ 9 / Rest if runway ≥ 6, else job-hunt | 10 |
| J3 | 升职机会 Promotion offer | E03 fires | **Accept**: salary ×1.15, work +5 h/week, shock +3, emotion item "workload" −1 · **Decline**: shock −1, promotion hazard ×0.5 for 24 months · **Accept a smaller role**: salary ×1.08, work +2 h/week, shock +1 | Accept if free hours ≥ 20, else smaller role / Accept if free hours ≥ 15, else smaller role / Accept | 7 |
| J4 | 猎头来电 Headhunter call | 10%/yr (×3 after "Start looking") | **Jump**: new job, salary × triangular(1.10, 1.20, 1.35), new 6-month probation, layoff probability reset to the trait default, commute redrawn from the city table, emotion item "learning" +2 · **Use it to negotiate**: 50% chance salary ×1.05, else shock −1 · **Ignore**: nothing | Ignore / Negotiate / Jump | 6 |
| J5 | 35岁关口 The age-35 check | Check-in when the age band crosses 35 within the horizon | **Keep going**: nothing · **Upskill**: learning +6 h/week for 12 months, cash −¥20,000, layoff hazard ×0.7 afterwards · **Build a plan B**: +8 h/week, side income triangular(¥1k, ¥3k, ¥8k)/month after 6 months with 50% success | Upskill / Upskill / Plan B | 5 |
| J6 | 另一半去外地 Partner's job moves cities | 6%/yr, requires `hasPartner` | **Move together**: new job search 2 months, salary ×0.9, move (rent from the new city's table), emotion item "together" +2 · **Long distance**: expense +¥2,000/month, emotion item "apart" −3 (ρ 0.6) · **Partner declines**: shock −2 | Partner declines / Move together / Move together | 8 |
| J7 | 公司搬迁 Company relocates | 4%/yr (Stay world) | **Follow**: commute +30 min one way · **Ask for 2 remote days**: 40% chance commute ×0.6, else as Follow · **Leave**: job-hunt as J2 "job-hunt now", with severance | Follow / Ask for remote / Leave | 6 |
| J8 | 副业机会 Side-income chance | 8%/yr | **Take it**: +8 h/week, income triangular(¥1k, ¥3k, ¥6k)/month with 60% success after 3 months · **Skip**: nothing | Skip / Take it if free hours ≥ 25 / Take it | 3 |

**Small events (cards only):** bonus month (shows the drawn amount), overtime season (E04), team change (shock ±1), minor illness (−¥1k to −¥3k), commute disruption month (+3 h/week).

**Pack endings.**

| Ending | Rule |
|---|---|
| 职场火箭 Career Rocket | ≥2 promotions or a successful jump, and end salary ≥ 1.6 × start |
| 大厂螺丝钉 Big-Company Cog | World has `big_company`, work ≥ 50 h/week on average, no promotion, end Wealth ≥ 55 |
| 回头是岸 Came Back Home | Chose to leave a high-pressure job (quit or lower-paid job) and ends with Mood stat ≥ 15 points above its lowest month |

### 7.5 Pack 2: 考研 / 考公 / 直接工作 (grad school / civil-service exam / work now)

| Field | Value |
|---|---|
| Ages | 18–25 |
| Horizon | 84 months |
| Example sentences | "考研还是直接工作", "要不要考公", "大三，考研还是考公还是工作" |
| Tap questions | Current stage (大三 / 大四 / graduated); family support (none / some / yes) |
| Worlds | A "考研 Grad school", B "考公 Civil service", C "直接工作 Work now". Default 3 worlds; the player can remove one |
| Main inputs (weight) | Target school tier or post type (3), exam pass probabilities (3), family support (3), savings (2), expected starting salary (3), city (2), prep costs (2), tuition and stipend (2), graduate salary premium (2), civil-service salary (2) |

**How exams work.** Each exam world has an `ExamTrack` (6.2). Prep months before the exam add study hours and costs; at each stage month the pass roll uses the world's stream; failing opens a key moment. 考研: initial exam in December, results around March, enrolment in September (to verify dates). 考公: written exam, then interview (national and provincial calendars differ; to verify).

**Values to research (placeholders until then):** pass probabilities per target tier, prep course costs, tuition and stipends (academic vs professional master's), graduate salary premium over the work-now path, civil-service pay by city tier, fresh-graduate salaries by city tier.

**Key moments.**

| ID | Key moment | Trigger | Options → main effects | Auto: Cautious / Balanced / Bold | Priority |
|---|---|---|---|---|---|
| S1 | 考研成绩 Exam results | Check-in: postgrad result month. If passed: a card only | Fail: **二战 Retake**: another prep year (study hours, costs), pass probability × 1.1 (assumption) · **调剂 Accept another programme**: 40% chance of a place (lower tier, graduate premium ×0.8), else as "Go to work" · **Go to work**: job search triangular(1, 3, 6) months, salary from the fresh-grad table | Go to work / Accept another programme / Retake | 10 |
| S2 | 公考笔试 Written exam result | Check-in after the written exam | Fail: **Try again next year** · **Work in the private sector** · **Take a contract post (编外/事业单位)**: salary ×0.8 of the civil-service table, layoff hazard low | Contract post / Private sector / Try again | 10 |
| S3 | 面试结果 Interview result | Check-in after the interview (only if written exam passed) | Fail: same options as S2 | As S2 | 9 |
| S4 | 实习邀请 Internship offer during study | 25%/yr while studying | **Take it**: +20 h/week for 3 months, income ¥3k/month, later job search −1 month · **Focus on study**: nothing | Take it / Take it / Take it if free hours ≥ 20 | 5 |
| S5 | 导师/论文危机 Advisor or thesis trouble | 10%/yr while studying | **Switch advisor**: shock −2, 30% chance of a 6-month delay · **Push through**: emotion item "stress" −3 (ρ 0.4, h 4) · **Delay graduation 6 months**: study extended 6 months | Push through / Switch / Switch | 6 |
| S6 | 读研期间拿到offer A job offer while studying | 8%/yr while studying | **Leave the programme**: start the job now, no graduate premium · **Decline** · **Defer the offer**: 50% chance the offer holds at graduation | Decline / Defer / Leave | 5 |
| S7 | 这是我想要的吗？ Is this what I want? | Check-in at t = 24 (all worlds) | **Keep going** · **Switch track**: move to the work-now path (job search 2 months) · **Add a side goal**: learning +5 h/week for 12 months, later salary ×1.05 | Keep going / Keep going if Mood stat ≥ 40, else add a side goal / Switch if Mood stat < 40, else add a side goal | 7 |
| S8 | 家里让回老家 Family wants you home | 8%/yr | **Go home**: move to the home city (rent 0 if living with parents, salary from that city's table), emotion item "family" +2 · **Stay**: shock −1 · **Visit more often**: expense +¥600/month | Visit more / Visit more / Stay | 4 |

The work-now world (C) also uses Pack 1's J2, J3 and J4 key moments.

**Small events:** scholarship (+¥5k to ¥10k), part-time job (+¥1k to ¥2k/month for 3 months), lost study days (illness, 2 weeks; pass probability ×0.97), graduation trip (−¥3k).

**Pack endings.**

| Ending | Rule |
|---|---|
| 考研上岸 Made It In | Passed the postgrad exam on the first attempt and graduated |
| 二战勇士 Second-Try Warrior | Passed an exam on the second attempt |
| 铁饭碗 Iron Rice Bowl | In a civil-service post at the horizon with Security mean ≥ 60 |
| 早鸟打工人 Early-Bird Worker | Work-now world with end Wealth ≥ the median end Wealth of the exam worlds in the same run index |

**As built (Phase 2 implementation, 2026-11-19).** Code: `app/src/content/packs/study.ts` (key moments, risks, builder), `studySentence.ts` (rule-based sentence reader), `engine/exams.ts` (exam tracks), values in `locale-cn.ts` section E with sources in `research_notes/typical_values_cn.md` §11.
- **Timeline.** The game starts in the current calendar month. Bachelor graduation is the next June (大四) or the one after (大三); 已毕业 has none. The first exam is the December before graduation; if that is less than 2 months away, the player sits next year as a graduate. 考研: 初试 result in February, 复试 result in April, enrolment in September, 33 months of study (3-year programme). 公考: 笔试 result in January, interview result in March, start in July with a 12-month probation. One yearly 公考 cycle stands for 国考 + 省考 together.
- **Exam rolls.** Each stage rolls `u = uniform(runSeed, 'exam:<track>:<stage>', attempt)` and passes if `u < p`, where `p` is the stage's per-run sampled chance × the track multiplier (×1.1 after choosing to try again), capped at 95%. Every pass/fail card states its chance, and the failure key moment shows the roll ("通过机会约 33%，这次没过"). Up to 3 attempts; a retake that would end after the horizon is refused with a card.
- **Study phase.** Worlds start "out of work" (`Employment.startsOut`): no salary, no "unemployed" feeling, a 'studying' state. A family allowance (tap answer) is paid until the first job. Grad school adds tuition, stipend, dorm instead of rent, campus living costs and 40 study hours/week, then schedules S9 at graduation. Nobody starts a job before bachelor graduation (`World.availableFrom`).
- **Key moments.** S1–S8 as in the table above, plus **S9 毕业求职季 Graduation job hunt** (Take the first decent offer / Take a short break first / Hold out; auto First / Hold if runway ≥ 6, else First / Hold). S9 is a check-in at graduation in the work-now world and is scheduled by enrolment in the grad-school world. S3 reuses S2's options. S7 "Switch track" in the work-now world means changing jobs. S8 requires being employed. KS2 (burnout) is shared; KS3 is replaced by S7. J2, J3, J4 and the shared risks apply in every world once employed (not only world C).
- **Small events built:** scholarship, part-time job (both while studying), graduation trip. "Lost study days" is not built yet.
- **Endings built:** 铁饭碗 (civil post at the horizon and end Security ≥ 60; end value instead of the mean, because student months have low Security by construction), 二战勇士 (passed on attempt ≥ 2), 考研上岸 (passed 考研 first time and did not drop out), new **职业考生 Professional Exam-Taker** (≥ 3 failed stages), 早鸟打工人 **simplified**: work-now world, employed at the horizon, end Wealth ≥ 64 (the cross-world comparison needs ensemble post-processing; threshold tuned so it stays under ~40% of runs, Q7).
- **Family safety net (Q13).** While out of work, and in the first 12 months of work, shortfalls are "borrowed from family" at 0%: money stress counts half and the months don't count towards In Debt / Tightrope / "runway < 3". Assumption.

### 7.6 Pack 3: Rent vs buy

| Field | Value |
|---|---|
| Ages | 28–40 |
| Horizon | 120 months |
| Example sentences | "成都租房还是买房", "首付够了要不要上车", "220万的房子要不要买" |
| Tap questions | City; household savings range; rough flat price or size (if not in the sentence) |
| Worlds | A "继续租 Keep renting", B "买房 Buy" |
| Engine | The full v1.0 money model: down payment, deed tax, renovation, commercial / 公积金 / 组合贷, equal payment and equal principal, LPR repricing, prepayment, appreciation range, liquidation net worth (6.4) |
| Main inputs (weight) | Price (3), down payment % (3), loan mix and rates (3), household income (3), savings (3), rent (3), renovation (2), appreciation range (2), rent growth (1), property fee (1) |

**Key moments.**

| ID | Key moment | Trigger | Options → main effects | Auto: Cautious / Balanced / Bold | Priority |
|---|---|---|---|---|---|
| H1 | 房价跌了15% Prices drop 15% | E10 fires and the cumulative drop since purchase reaches ≥15% | **Hold**: nothing · **Sell**: sell at value × (1 − 3%), pay off loans, switch to renting (rent from the city table) | Sell if runway < 3, else hold / Hold / Hold | 9 |
| H2 | 房东卖房 Landlord sells | E07 fires (rent world) | **Find another flat**: moving cost, rent redrawn · **Buy now**: switch to the buy path with the current price, if cash ≥ down payment + costs | Find another / Find another / Buy now if cash ≥ downPayment+costs, else find another | 8 |
| H3 | 年终奖到手 Year-end bonus | Bonus month, buy world, from year 2 | **Prepay part of the mortgage**: prepay 50% of the bonus (shorten term) · **Keep the cash** | Prepay if runway ≥ 6 / Prepay if runway ≥ 9 / Keep the cash | 3 |
| H4 | 要宝宝了 Baby on the way | Enabled by a planned "baby" event; fires 3 months before it | **Bigger place**: rent world → higher rent; buy world → upgrade (sell + buy, costs from the table) · **Stay and adjust**: emotion item "cramped" −2 (ρ 0.6) · **Decide later**: re-offer in 12 months | Stay and adjust / Decide later / Bigger place | 7 |
| H5 | 房贷期间失业 Job loss while paying the mortgage | E01 fires in the buy world | **Cut costs and job-hunt**: living ×0.85, search triangular(2, 4, 9) · **Rent out a room**: income +30% of the city's room rent, emotion item "privacy" −1 · **Sell the home** | Cut costs / Cut costs / Rent out a room | 10 |
| H6 | 利率大变 Big rate move | January repricing with \|Δ\| ≥ 0.25 pp | **Prepay**: prepay 10% of the balance if cash allows · **Keep paying** | Keep / Keep / Keep | 2 |
| H7 | 学区房机会 School-district chance | 5%/yr, requires a child (planned event) | **Move**: buy world → upgrade; rent world → rent +30% · **Stay** | Stay / Stay / Move | 4 |
| H8 | 父母出钱，但有条件 Parents offer money, with conditions | 6%/yr (buy world before purchase or rent world) | **Accept**: cash + triangular(¥100k, ¥200k, ¥400k), emotion item "obligation" −1 (ρ 0.6), commute +20 min (live near them) · **Decline** | Accept / Accept / Decline | 6 |

**Small events:** E06 rent hike, E09 major repair, property fee change, neighbour noise (shock −1), appliance replacement (−¥2k to −¥8k).

**Pack endings.**

| Ending | Rule |
|---|---|
| 高位站岗 Bought at the Peak | Bought, and the home value at the horizon ≤ 85% of the purchase price |
| 房奴 Mortgage Slave | Loan payments ≥ 50% of take-home for ≥ 24 months and mean Mood ≤ 45 |
| 有房有底气 Home and Confident | Owns at the horizon, Security mean ≥ 60, end Wealth ≥ 55 |
| 租房自由 Free Renter | Rented the whole run, Time mean ≥ 55, end Wealth ≥ 50 |

**As built (2026-11-19, Phase 3, `app/src/content/packs/housing.ts`, `app/src/engine/housing.ts`).**
- **Market shared by both worlds.** One price index and one rent index per run, with the same random streams in both worlds (CRN). The renting world buys at today's market price if it buys later, and a market shock (E10) hits both worlds' market.
- **Household.** You plus, by default, a partner (checkbox "两个人一起还"). Your pay comes from the typical table (tier × 30–34). The partner's take-home is derived from the same salary after 五险一金 and average IIT. Partner layoffs are not modelled.
- **Taps.** City (12 named cities + 2 tier fallbacks), household savings band (<30万 … >200万), price (5 chips from 0.6× to 1.7× the typical 89㎡ flat) and style. The setup shows the cash needed up front and the first payment, and warns if savings don't cover it.
- **Key moments as built.** H1, H2, H3, H5, H6 and H8 as in the table. Added: **H9R** "租满一年了" (renew / move somewhere cheaper / save for a down payment) and **H9B** "住进新家一年了" (keep / rent out a room / make it nicer), both check-ins at t = 12. H3 got a third option, "犒劳一下自己" (spend 30% of the bonus, shock +3). H8 is split into "accept and buy" and "accept, keep it saved". The balanced auto rule is "accept, keep it saved", so "x of 100" stays about the renting world. H4 and H7 need planned events (Phase 2) and are not built yet. The shared KS1, KS2 and KS4 apply. The layoff opens J2 for renters and H5 for anyone with a mortgage.
- **Small events as built.** Rent hike card at renewal (≥ +2%), major repair, appliance, neighbour noise, market shock. "Property fee change" is not built.
- **Endings as built.** Added **终于上车 Finally On Board** (bought later and owns at the end) and **卖房离场 Cashed Out** (sold and does not own at the end). Free Renter additionally needs "never forced to move by a landlord", because otherwise it was 100% of the renting world's runs. With the 成都 sample, 高位站岗 is 54% of buy-world runs. This follows the appreciation assumption, see Q28.
- **2026 first-home interest subsidy** (财金〔2026〕95号, from 2026-10-01 for one year, [新华网 2026-09-29](https://www.news.cn/fortune/20260929/3f405911d2f245529eb8c02687430034/c.html), cited). The state pays 1 pp/yr of interest on a new commercial first-home loan for up to 5 years. The loan must be ≤ ¥1M and the home ≤ 120㎡ and ≤ ¥1.5M; 公积金 loans are excluded. It is modelled as a monthly credit of `min(balance, ¥1M) × 1% / 12` for 60 payments, and only for purchases before 2027-09.
- **Debrief waterfall** (`app/src/lib/housingDebrief.ts`). It shows buy minus rent of the 10-year liquidation net worth, split into: rent saved, mortgage interest (net of the subsidy), price change (price paid, sale and the home still held, with the loan flows that net to zero), transaction costs (deed tax, agent fees, selling costs incl. the 3% liquidation haircut), renovation & upkeep, cash yield, and everything else. The parts are exact (residual < ¥0.01, tested).

### 7.7 Custom fallback

- Used when the sentence matches no pack or the player picks "Something else".
- Worlds are built from what the sentence states plus a short form: monthly income, monthly costs, one-off cost, hours, and one feeling per world. All other values come from the typical table.
- Key moments: the shared ones (7.3) plus KS3 at t = 12. No pack endings.
- Horizon 60 months by default.
- **As built (2026-11-19):** see 7.8. The custom pack is now a builder with templates, not only a fallback.

### 7.8 Pack 4: Custom decisions and templates (as built 2026-11-19)

Playtest feedback: only three directions (job, study, housing) and no way to set up one's own decision. The user chose **one general "自定义决定" builder, with the new directions shipped as ready-made templates of it** (`pack: 'custom'`).

**Builder** (`app/src/ui/setup/CustomSetup.tsx`, `content/packs/custom.ts`).

| Part | As built |
|---|---|
| Decision | One optional sentence (the home sentence when routed there) |
| Options | 2–3 worlds, each named by the player |
| Per-option values (all optional) | Monthly income (税前 or 到手; 到手 is converted to gross with the default 五险一金 and average IIT), "income starts after N months" (then: it just starts / a job search starts), weekly work hours, one-way commute, monthly housing, other monthly living cost, a one-off cost or gain in month 1, stability (稳定 / 一般 / 不稳定), feeling (开心 / 一般 / 压力大) |
| Shared profile | Age band, savings band and style (the three required taps), city tier, partner, horizon 3 / 5 / 10 years |
| Defaults | An empty box uses the template's value (with its note) or the typical table for the world's city tier and the player's age (6.15.1). The placeholder shows which ("模板 6" / "典型 1,800") |
| Sources | Typed values: `source: 'user'`, quote "自定义：月收入8000元（税前）". Template values: `template` with the Chinese note shown to the player. The rest: `typical_table` |

**How each value maps to the engine** (no engine change; 6.2 types only):

| Value | Engine |
|---|---|
| Income | `Employment.grossMonthly`, 12 months per year, raise from the stability trait (or the template's `raisePct`) |
| Income after N months | `Employment.startsOut = true`, plus a check-in key moment at t = N + 1 (`World.checkinMonths`): **C3 该开始赚钱了** (job `start`) or **C4 该找工作了** (job `search`, 1–6 months, ×0.85–1.05). Options: as planned / wait 3 more months (re-schedules itself) / start smaller. All three styles pick "as planned", so "x of 100" describes the option as written. While not yet earning, the study pack's family safety net applies (half money stress, no tightrope counting; Q13) |
| Income 0 | `startsOut` with no start; any hours go to an unpaid time item |
| Hours, commute | `Employment.workHoursPerWeek`, `commuteMinutesOneWay`; the job pack's commute and workload emotion items apply |
| Housing, living | Expense items `rent` and `living` (so the guess editor can edit them); a template may start them later (`homeCostsFrom`, e.g. after a year abroad) |
| One-off | A `once` cash item in **month 1** (not t = 0), so it shows in the ledger and the Wealth stat counts it (same reason as D33) |
| Stability | Layoff hazard per year: 稳定 0.5–2%, 一般 2–8%, 不稳定 6–25% (Assumptions, from the job traits). 不稳定 also: income drawn from 30%–250% of the stated level per future, "收入下滑" (25%/yr, ×0.4–0.8 for 4 months), "收入大涨" (12%/yr, ×1.1–1.6), no promotion or headhunter, and the loss opens **C1 收入断了** (back to a typical job / rest 3 months and restart at ×0.5–1.1 / odd jobs at ×0.6–0.8 of typical pay) instead of J2. World trait `state_job` / `other` / `startup` (visuals) plus `custom` |
| Feeling | One emotion item: 开心 +2.5 (fades to 60%), 压力大 −2.5 (fades to 70%), half-life 8 months (Assumptions) |
| Template extras | Extra cost, income, time or emotion lines with a month window; the player can switch each off. A child's cost / care hours come from the typical table by tier; `share` sets the player's part (0.5 with a partner) |

- **Key moments:** shared KS1, KS2, KS3 (one-year check-in), KS4, J5 (age 35), J6 (partner moves, needs a partner), J8 (side income); J3 / J4 only for stable and normal incomes; C1, C3, C4 as above.
- **Endings:** none of its own; the shared endings (6.13) apply.
- **Bad-luck overlay:** `custom-bad-year`, the job overlay's three setbacks in neutral words ("收入断了" at month 6). An option not yet earning at month 6 is not hit by it (stated in the label).
- **Main inputs (realness meter):** savings (3), income (3), hours (2), commute (2), housing (2), living (2), yearly chance the income stops (2).
- **Home routing:** sentences matching a template's pattern open that template with the sentence kept: 创业 (not 创业公司) / 开公司 / 做生意, 回老家 / 逃离北上广, 裸辞 / gap / 休息半年, 出国 / 留学, 生孩子 / 要娃 / 备孕, 转行 / 学编程. This is checked before the study pack, so "出国读研还是直接工作" goes to the template.

**Templates** (`content/packs/customTemplates.ts`, plain data; every value labelled "假设" is an Assumption; sources in `research_notes/typical_values_cn.md` §13).

| Template | Horizon | World A | World B |
|---|---|---|---|
| 🏡 回老家 vs 留在大城市 | 5 y; city default 北上广深 | Typical for the player's city | City tier 4 typical pay / living; housing 0 (parents' or own home); commute 15 min; moving −¥5,000; "离家人近" +2.5 (ρ 0.8) and "机会少有点闷" −1 (ρ 0.7) |
| 🚀 创业 vs 继续上班 | 5 y | Typical job | Capital −¥100,000; no income for 6 months, then 1.2 × typical (unstable); 60 h/week; commute 15 min; "自己当老板" +2 (ρ 0.5) |
| 🌴 裸辞休息 vs 继续干 | 3 y | 50 h/week, feeling 压力大 | Rest 6 months, then C4 job search; −¥10,000 for travel; next job 45 h/week; feeling 开心 |
| 🎓 出国读研 vs 直接工作 | 5 y; age default 22–25 | Typical job | Tuition and applications −¥250,000; family support +¥250,000 (switchable); abroad rent ¥6,000 and living ¥4,000 per month for 12 months; 30 h/week classes; home costs from month 13; then C4 search at 1.3 × typical pay |
| 👶 要不要现在生孩子 | 5 y; partner on | Typical | From month 10: birth −¥20,000 and child cost by tier, half each with the partner; 15 h/week care; "有了孩子" +3 (ρ 0.6); "带娃累、睡不够" −2 for two years |
| 🛠️ 转行学新技能 | 5 y | Typical job | Course −¥20,000; 4 months of 30 h/week study, then C4 search at 0.85 × typical; raise 8%/yr; feeling 开心 |

**Richer setups for the existing packs (point 3 of the same playtest).** Each setup has a collapsed "更多情况（选填，越多越真实）" section; the required taps stay age, savings and style.
- **Job:** per world gross salary, weekly hours, commute and 年终奖 months (= `monthsPerYear` 12 + n); shared housing (租房 with optional rent / 和父母住 = no rent / 有房贷 with the monthly payment, default 1.5 × the one-bedroom rent / 无贷款 = property fee and repairs by tier), children 0–2 (child cost by tier, the second at 80%, half with a partner; 15 h/week care, ×1.6 for two; +¥2,000/month deduction each, to verify) and fixed monthly obligations (给家里 / 还贷款). Placeholders show the sentence's value ("你说的") or the typical value. "工资多25%" still applies when B's salary is left empty.
- **Study:** the exact monthly family allowance (overrides the band estimate).
- **Housing:** the player's gross salary and the partner's take-home (the setup had no income question).

---

## 8. AI system

### 8.1 Roles

| Role | Phase | Input | Output |
|---|---|---|---|
| Sentence reader | 1 | The sentence; pack list with patterns; city list | `{ pack, confidence, worlds: [{ name, traits }], stated: [{ path, value, quote }], city?, plannedEvents?: [text] }` |
| Option translator | 2 | Custom option text; the key moment; world state summary; block catalogue with custom limits | `{ blocks, summary[], realism: 'ok' \| 'stretched' \| 'unrealistic', nearest? }` |
| Planned-event translator | 2 | Planned-event text; scenario summary; block catalogue | `{ month, worlds, blocks, summary[] }` |
| Option enricher (选项细化, D54) | Later (built 2026-11-26) | The sentence; pack / template id; option names; coarse profile (age band, city tier, partner yes/no); per world the **guessed** inputs only (field id, label, unit, typical value, allowed min/max); block catalogue with custom limits and risk ids | `{ values: [{ world, ref, value, reason }], events: [{ world, title, story, kind, probPerYear, blocks }], lines: [{ world, text, when }] }`. Values are clamped into the typical range and stored as `ai_assumed` guesses; events become per-world risks (≤3 per world, ≤25%/yr, blocks clamped like custom options); lines are diary text with digits stripped. The player reviews and ticks every item before it applies; `docs/ai-interface.md` has the full contract |
| Narrator (optional) | Later | Engine facts with ids, weights | A short trade-off text with numbers only as `{fact_id}` placeholders (v1.0 §8.2 contract) |

Not AI: tap questions, typical values, key-moment cards, event copy, endings and the one-sentence trade-off on the results page. These are authored per pack and filled from engine facts, so they stay consistent and reviewable. **Exception (D54):** when the player asks for it (⚙ 调整 → 🤖 让 AI 细化选项) and accepts the items, the option enricher may replace guessed values with estimates inside the typical range, add a few option-specific events and add diary lines. Each such item is labelled AI (the 「AI猜的」 tag, 🤖 on event cards and diary lines) and can be undone in one step (撤销 AI 细化). The typical table stays the default and the source of every range.

### 8.2 Contracts

**Common rules.**
- Temperature 0 for the reader and translators.
- Output must be JSON matching the schema; invalid output is retried once with the validation error, then the role falls back (8.5).
- The system prompt states the role, the forbidden list, the schema and today's date.

**Sentence reader rules.**
- A value may be returned in `stated` only with a `quote` from the sentence. The client verifies that the quote is a substring of the sentence and that the value is consistent with it (numbers and units parsed from the quote); otherwise the value is dropped and the typical table fills it.
- The reader never returns guesses. Everything not stated comes from the typical-values table (6.15.1).
- Relative statements ("工资多25%", "通勤90分钟") are returned as relative values with their quotes and resolved by the engine against the other world's values.

**Option enricher rules (D54).**
- Only guessed fields (source ≠ `user`) are listed, so the AI never sees or changes a value the player typed; applying checks the source again and skips a typed field.
- Every value is clamped into the field's typical [min, max] (±30% of the typical value when the field has no range) and keeps the range, so it is still sampled per run.
- Events: at most 3 per world, probability clamped to 1–25% per year, blocks clamped exactly like a custom option (6.18), at most 2 occurrences per run a year apart, each with its own random stream (CRN unaffected).
- Text (reasons, event titles and stories, diary lines) carries no digits and no advice; diary lines are ≤24 characters.
- Bad items are dropped and counted, never fatal. Temperature 0.3 (variety in the lines); the result is stored in the scenario, so play stays deterministic.

**Translator rules.**
- Only blocks from the catalogue; values within custom limits (the engine clamps anyway and reports it).
- One summary line per block in plain Chinese; no numbers that aren't in a block.
- Unrealistic requests: set `realism` and propose the nearest realistic option; light humour is allowed, mockery is not.

### 8.3 Guardrails

| Risk | Guardrail |
|---|---|
| Invented numbers | Quotes required for stated values; guesses come from the typical table, or (D54, only when the player accepts) from the option enricher clamped into the table's range and labelled AI; translators and enricher events limited to blocks within limits; AI text carries no digits; narrator uses placeholders only [R-plan §Q2, R-ai §4] |
| Flattery and over-reliance | The game never tells the player which option to pick. Banned phrases in any AI text: "你应该 / 建议你选 / the best choice is"; results show trade-offs on both sides and end with a question [R-ai §4] |
| Single vivid story | Every result references the ensemble ("x of 100 futures") and the luck-vs-choices split [R-ai §2, R-games §4] |
| Crisis content | If a sentence, custom option or "line to yourself" indicates self-harm or acute crisis: stop the flow and show support resources (e.g. the 12356 national mental-health line, to verify); no simulation. Lines to yourself are checked on the device by keyword list only, never sent to the AI |
| Mockery | Card and ending copy is written by us, reviewed against the satire rule (principle 8) |

### 8.4 Provider

- One interface for any OpenAI-compatible chat endpoint:
  ```ts
  interface AIProvider { complete(req: { role: AIRole; messages: Msg[]; jsonSchema: object;
    maxTokens: number; temperature: number; timeoutMs: number }): Promise<{ json: unknown }> }
  ```
- **As built (2026-11-26, D54):** `app/src/ai/provider.ts` has `AIProvider.complete(settings, { messages, maxTokens, temperature, jsonMode, signal }, fetch) → { text, jsonMode }` and a registry by `kind`. The shared rules (deadline, abort, PII scrub, JSON extraction, one validation retry) stay in `client.ts` for every provider. Only `openai` (OpenAI-compatible) is shipped; a native Anthropic or Gemini kind can be added there without touching the roles. Settings offer presets that speak the OpenAI format: 本机千问, Ollama, DeepSeek, 阿里云百炼, Kimi, 智谱 GLM, 火山方舟, OpenAI (addresses and model names to verify). Some cloud services block calls made straight from a web page (CORS); then a local model or a small proxy is needed.
- **Development:** any local OpenAI-compatible model (e.g., Qwen / Ollama on localhost).
- **Sharing with friends:** a cloud model via a tiny proxy function that holds the key, or the player pastes their own endpoint and key in Settings (stored only on the device).
- The game must be fully playable with AI off.

### 8.5 Fallbacks

| Failure | Fallback |
|---|---|
| Sentence reader down, slow (>8 s) or invalid twice | Pack picker; anything parsed is kept |
| Option translator unavailable | Manual block editor (6.18) |
| Planned-event translator unavailable | Quick templates and the manual block editor |
| Option enricher unavailable, slow or invalid twice | Nothing changes: the typical values, authored events and diary stay; the sheet offers 再试一次 |

### 8.6 Privacy

- Scenarios, decisions, album and notes are stored in IndexedDB on the device; nothing is uploaded except AI calls.
- The reader receives only the sentence; translators receive only the custom text (D26). The option enricher (D54) receives the sentence, the pack / template id, option names, age band, city tier, partner yes/no and the guessed (typical-table) values with their ranges; never an amount the player typed, notes, lines to yourself or names. The PII scrub applies to everything sent.
- Before sending, the client removes phone numbers, ID numbers and email addresses by pattern.
- A first-use note explains what is sent and to which endpoint.

---

## 9. Visual and game design

### 9.1 Concept: miniature worlds

- **Look chosen 2026-11-24 (D45): 微缩模型.** The points below describe the original idea; the built look is a tabletop city model (plinth, warm low sun, small realistic people, tilt-shift blur). Reference: `app/style-drafts/drafts.ts`, style 'mini'.

- Each world is a small **isometric tabletop diorama**: clean, flat, soft-coloured, cosy and toy-like, drawn in code (SVG) so one developer can build it and every part can move with the numbers. Pixel art or real 3D stay options for later.
- Each world has one accent colour used in its trim, chart lines, cards and poster; the palette is colour-blind-safe, and lines also use distinct dash and marker shapes.
- A small vocabulary of unmistakable objects; graphic design is game design [R-sims §5].

### 9.2 World-state mapping (every visual = a number)

| Visual | Driven by | Rule |
|---|---|---|
| **Character face** (happy / calm / tired / sad / crying) | Mood | Bands: > 4 / 1..4 / −1..1 / −4..−1 / < −4 |
| **Character posture and place** (desk, sofa, commuting, interview, books) | Flags and hours | Unemployed → at home with a suitcase; studying → books; overtime → at desk after dark |
| Home type (shared flat / rented flat / owned flat / parents' home / dorm) | housing.mode | Swap at the move or purchase month |
| "For sale" sign on the flat | E07 active | During the event |
| Office building size + commute path length + vehicle (bike / metro / car) | Commute h/week, car owned | Path length ∝ one-way minutes (cap 120) |
| Lit office windows at night | Work h/week above 40 | 1 window per 5 h |
| Coin pile height | Cash (log scale) | `log10(max(cash, 1))` mapped to 0–8 coins |
| Cracked ground + red tint on coins | Debt > 0 | While in debt |
| Sky brightness, day ↔ dusk | Free h/week | 40+ h = full day, 0 h = dusk |
| Weather: sun / cloud / rain / storm | Mood > 2 / −2..2 / −5..−2 / < −5 | Rain also while burnout is active |
| Seasons (blossom, green, leaves, snow) | Calendar month | Time passing |
| Extras: partner, baby cot, pet, car, a plant that grows | Planned events, choices, months since start | The plant grows one stage per year |
| Small crane on the house | Major repair | 1 month |
| Edge glow amber / red | Runway < 3 / < 3 for 3+ months | 6.11 |
| Gold sparkle | Milestone this month | 1 month |
| "?" tags | Guessed main inputs | 6.22 |

### 9.3 Gauges and side stats

- Four bars per world: Money (the Wealth stat of 6.10), Time, Mood, Security, always visible, with a trend arrow (3-month slope) and a danger zone (6.10) [R-sims §1, R-games §5]. Red and green only for structural good and bad; a planned deficit is neutral. Tapping a gauge opens its Why panel.
- **Side stats** (fun layer, Phase 2), computed only from engine numbers and labelled as playful:

| Side stat | Formula (0–100) |
|---|---|
| 发量指数 Hair index | `round(0.6 · Time + 0.4 · Mood)` |
| 黑眼圈 Dark circles | `clamp((work + commute h/week − 45) · 4, 0, 100)` |
| 朋友圈活跃度 Social feed activity | `clamp(freeHours · 2, 0, 100) · (mood > 0 ? 1 : 0.6)` |

### 9.4 Key-moment and event cards

- **Key-moment card:** all worlds freeze; the card opens inside the deciding world and the others dim (S3, D23). Options are large buttons with preview tags; "My own way" and "Let it decide" sit below.
- **Event card (no pause):** flips in on the affected world. The front has an icon, title, one-sentence story and effect line. The back has the base-rate chip, "x of 100 futures" and chained follow-ups. The border is gold for positive, red for negative and grey for neutral.
- **Heavy moments** (layoff, serious illness, debt, burnout, family crisis): no jokes on these cards; a quiet "需要聊聊？ Need to talk?" link to support resources (to verify per resource); Gentle mode (S8) softens visuals.
- **Copy:** relatable light humour in the story line ("老板说'我们是一家人'。加班 +10 小时/周"), with plain numbers on the effect line. Cards are capped at 3 per world per year in playback; extra minor events go to the log [R-games §5].

- **Life diary (added after the first playtest, D24):** the character says one short, funny line in a speech bubble for notable months (events, choices, bonus, first day) and every few months otherwise (overtime, commute, mood, free time, festivals). Each line is picked from that month's engine numbers, never invents an outcome, and the last 3 lines stay under the picture. Text lives in `content/diary.ts` as plain data.
- **Money pops:** each month the change in savings floats up from the coin pile (green up, red down).
- **Year recap:** at each year end a card shows that year's savings change, overtime hours, commute hours and the best and worst month; it stays up for two months.
- **Who's ahead:** a one-line ticker above the timeline names the world ahead on money, free time and mood right now.
- **Drama pacing:** months with something to read play about 2× slower, quiet months about 1.7× faster, and year ends linger.
- **Dates:** months show as real calendar dates ("2027年10月") so festivals and bonus months line up.

### 9.5 Timeline

- One timeline drives all worlds, the chart cursor and the ledger month. No management sim offers synced parallel-world scrubbing [R-sims §2].
- The track shows year ticks, key-moment markers (diamonds), event dots in each world's colour, planned-event pins, the break-even flag and danger spans.
- Controls: drag, click, keyboard (←/→ month, Shift ±12, Home/End), play/pause, 1× / 2× / 4×.
- Scrubbing backwards never re-rolls; changing a past decision requires "Rewind" (6.20).

### 9.6 Endings, album and posters

- At the horizon, ending cards flip per world: illustration, title, rarity frame (Common grey, Rare blue, Legendary gold, Hidden purple), one line, 3 key numbers with P10–P90 ranges, and "值得吗？".
- The album shows all endings with silhouettes for undiscovered ones.
- **Life map:** a grid with one square per month (rows of 12 = years) per world, coloured by mood band (colour-blind-safe, with pattern fill for the lowest band); key moments are outlined, the ending square carries the ending icon, and tapping a square shows that month's summary and any line the player left.
- Posters: 3:4 and 9:16, light and dark templates, hide-amounts on by default, optional life map and side stats, and a "try your own" link to the pack with sample data.
- **v2 note (implemented 2026-11-19, D31).** Three styles: 纸笺 Paper (light), 星夜 Night (dark), 波普 Pop (bold). One self-contained SVG (`app/src/ui/poster/`), saved as PNG on the device. Content: ending title and line, rarity frame and badge, the character with its final-mood face on a small island, the "x of 100 futures" line, 3 key numbers each with the P10–P90 band of the 500 futures (net worth, free hours, mood), the life map (optional), "better than N of 100", and luck vs choices. Hide amounts (default) shows net worth as a change vs the start ("+35%", or "×4.2" past ×3). The player's sentence is opt-in and off by default. A unit test scans all poster text for ¥/万/元 with hide-amounts on. Not built yet: the "try your own" link (no hosting) and side stats.
- Ending and card illustrations may later be generated with the local ComfyUI setup and then hand-picked. The worlds themselves stay code-drawn.

### 9.7 Sound

Light sound effects (coin, card flip, key-moment chime, ending fanfare), **muted by default**, with a toggle in the header.

### 9.8 Accessibility

- WCAG 2.2 AA contrast in both themes. A colour-blind palette option; information is never conveyed by colour alone (shapes, dashes, labels).
- Every chart has a data-table alternative ("View as table"), and every diorama has a text summary per month ("World B, month 14: cash ¥203k, cloudy, 28 free h/week").
- Full keyboard operation; visible focus; ARIA live region for event cards (polite).
- Text scales to 200% without loss; touch targets ≥44 px.
- Fonts: system Chinese stack (PingFang SC, Microsoft YaHei, Noto Sans SC) + Inter for Latin; tabular numerals for money.

### 9.9 Motion

- Purposeful only: easing ≤400 ms; month transitions 300 ms; card flip 400 ms; dim 600 ms.
- `prefers-reduced-motion`: no shake, no confetti, cross-fades only, autoplay off, HOP animation replaced by a static sample-path overlay.

### 9.10 Light / dark

- Design tokens on `:root` (background, surface, ink, muted, accent-a/b/c, good, bad, warn, neutral-planned), redefined for dark mode.
- Dioramas use separate dark-mode palettes (night lighting, warm windows) and keep the same state mapping.


---

## 10. Platform and tech

| Area | Choice |
|---|---|
| Form | Mobile-friendly web page (responsive SPA); later an installable PWA |
| Stack | React + TypeScript + Vite, Zustand, ECharts for charts, SVG for the worlds (kept from v1.0) |
| Engine | `app/src/engine/`: pure TypeScript, deterministic, in a Web Worker |
| Content | `app/src/content/`: locale parameters and typical values, and decision packs as plain data |
| Storage | IndexedDB on the device; JSON export/import |
| AI | Any OpenAI-compatible endpoint (8.4); the local Qwen model for development; a tiny proxy function only if shared with friends |
| Hosting | Static hosting; no backend except the optional AI proxy |
| Language | Chinese UI first (English toggle later); this document stays in English |

---

## 11. Risks

| # | Risk | Mitigation |
|---|---|---|
| 1 | Players treat output as a forecast | "x of 100 futures", luck vs choices, typical-run label, "too close to call", bad-luck label, disclaimer |
| 2 | Guesses feel like someone else's life | Visible "?" tags, realness meter, guess editor with impact preview, typical values by city and age |
| 3 | AI invents numbers | Quote-verified stated values only; typical table for guesses; blocks with limits; clamping and confirmation |
| 4 | Too many pauses make it tedious | Pause cap (6 per world, 4 months apart); "Let it decide"; 4× speed |
| 5 | Choices feel fake ("illusion of choice") [R-games §3] | Each option has distinct, visible effects; the Why panel shows what each choice changed |
| 6 | Emotion scores feel arbitrary | Pack defaults shown as guesses, adaptation curves, optional feelings check |
| 7 | Event and exam probabilities are unsourced | Labelled "assumption" on every card; research tasks in section 14 |
| 8 | Scope too big for one developer | Phases (4.3): the Job pack alone must be fun before adding packs |
| 9 | Local data loss (IndexedDB eviction) | Persistent-storage request, export prompts |
| 10 | Crisis users | Crisis detection → resources, no simulation (8.3) |

**Disclaimer (copy):** "本工具为个人情景推演与娱乐用途，不构成投资、贷款、税务或法律建议。结果基于你的输入和公开参数（截至2026年11月），实际情况可能不同。"

---

## 12. Playtest plan

| Step | Who | What we check |
|---|---|---|
| Engine | Automated | 6.16 tests; performance 500 × 3 × 120 ≤300 ms |
| Phase 1 playtest | 5 friends, ages 20–40 | Sentence-to-playing time (≤30 s); first playthrough (≤10 min); could they state the trade-off in one sentence; did they replay; which key moments felt meaningful or annoying |
| Comprehension | Same group | "In how many of 100 futures does World B run short of money?" ≥4 of 5 correct [R-ai §2] |
| Choice feel | Same group | "Did your choices matter?" (1–7) ≥ 5; "Was the randomness fair?" (1–7) ≥ 5 |
| Phase 2 playtest | 5–10 people incl. students | Custom options: how often the translation matched intent (target ≥ 80%); 3-world readability on a phone |

**Signals to rethink:** first playthrough > 15 min; most players never edit a guess; most choose "Let it decide" for everything; comprehension < 3 of 5.

---

## 13. Changes from v1.0 and why

| # | Change | v1.0 | v2.0 | Why |
|---|---|---|---|---|
| D1 | **Private hobby project** | Startup plan for China | Personal project | User decision 2026-11-18. Removed: legal registration (登记, ICP, 备案), compliance register, payments and pricing, marketing channels, funnel metrics |
| D2 | **Audience 18–45 with decision packs** | Salaried 25–40 | Shared core + packs | Life-stage decisions differ; packs keep the core small |
| D3 | **One-sentence start** | AI interview (≤5 questions) + Review + Emotion check | One sentence + ≤3 taps, then play | Starting must cost nothing; precision earned during play |
| D4 | **Typical-values table** for guesses | AI-assumed values | Fixed, versioned table by city tier and age band | The AI must not invent numbers; guesses become consistent and sourced |
| D5 | **"?" tags, realness meter, guess editor** | Review screen before simulating | In-world, any time | Making the world real becomes part of the game |
| D6 | **Key moments in the core** | Mid-run decisions planned for V2 | 3–6 pauses per world, 2–3 options each | Playability (Level B, chosen over watch-only and full life-game) |
| D7 | **Automatic styles** (Cautious / Balanced / Bold) | — | Background futures use the player's style | Keeps "x of 100 futures" about the option, not the play |
| D8 | **Player path + luck vs choices** | Typical run only | Player-steered run with an exact luck/choices split | Shows whether a result came from choices or luck |
| D9 | **Player-written options** | — | Blocks with custom limits, confirmation, clamping, manual fallback | Player wish for customisation, without breaking rigour |
| D10 | **Planned events** | — | Plans apply to all runs | Real plans (baby, car) belong in the simulation |
| D11 | **Endings per run with rarity**; album; hidden endings and badges | Ensemble-level endings | Per-run rules, rarity from frequency | Collectible replay value; rarity communicates likelihood |
| D12 | **Visual layer** | No mascots | Character with mood, seasons, extras, side stats, sound | Appeal to young players; still number-driven |
| D13 | **Stress test → bad-luck mode** | Watched overlay | Played challenge with a badge | Turns the stress test into play |
| D14 | **AI roles** | Interviewer, Extractor, Emotion questioner, Narrator, Challenger, Third option | Sentence reader, option translator, planned-event translator, optional narrator | Fewer, narrower roles; game works without AI |
| D15 | **Provider** | Filed domestic model + 登记 | Any OpenAI-compatible endpoint; local Qwen for development | Private project |
| D16 | **Study pack (3 worlds)** | Planned for V2 | Phase 2 | Audience now includes 18–25 |
| D17 | **Choice-style readout** | — | Results block + 6.20.1 | Learned from 1in8b.life's personality readout "read from the life itself"; cheap because choices are already compared with the styles |
| D18 | **Life-map grid** | — | Results, album, posters | 1in8b.life's "1 square = 1 year" life map; compact and shareable |
| D19 | **Lines to yourself** | Reflective question only | Optional line at key moments and endings | 1in8b.life's pause-and-reflect checkpoints |
| D20 | **Session length + gentle mode** | — | Quick / Normal; gentle mode; help links on heavy cards | 1in8b.life's life-length setting, "leave out frightening scenes" toggle and help resources |
| D21 | **Reserved value-added services** | Pricing plan (removed in v2) | Designed but switched off (section 15) | Keep a profit option open without affecting fairness |
| D22 | **Reserved online features** | Local only | Designed for later (section 16); groundwork now | User: servers and admin tools can be added later; lay cheap foundations now |
| D23 | **Key-moment card inside its world** | Bottom sheet over both worlds | The card opens under the deciding world's picture; the others dim and wait | First playtest: choices popping up in the middle were confusing, it was unclear which life they belonged to |
| D24 | **Liveliness layer** | Event cards only | Speech-bubble diary, money pops, year recaps, a who's-ahead ticker, drama pacing, calendar dates (9.4) | First playtest: the screen was not engaging enough to keep playing |
| D25 | **Options explain themselves** | Label + arrows only | Label + one plain line of what it does; the one-year check-in became "干满一年了，接下来呢？" with a summary of the year | First playtest: the one-year card's question and options were not understandable |
| D26 | **Translators get only the player's text** | 8.6: custom text plus a numeric state summary | Only the sentence, custom option or plan text (after PII scrubbing) and our own key-moment title. No cash, pay or other state numbers. The AI returns amounts in ¥; the device clamps them against the world's real cash and take-home (6.18) | User rule 2026-11-19: never send anything except the player's own words. Clamping on the device keeps the limits exact without telling the AI the player's finances |
| D27 | **Plain-language lines written by code** | 8.1: translator returns `summary[]` | The AI returns blocks, `realism` and `nearest` only; each line ("每周学习多 20 小时，持续 6 个月") is written by code from the clamped numbers, so a line can never disagree with its block | Removes a whole class of "the text says one thing, the number another" errors (8.2 translator rules) |
| D28 | **AI reader merges with the rule reader** | Reader replaces the parse | Rule reader runs first and the game is playable at once; a verified AI value (quote is a literal substring AND the number can be read from the quote with a sensible unit) overrides the rule value for that field; failed items are dropped and counted ("另有 1 条在原话里找不到依据，已丢掉"). Planned-event month: the on-device text parse ("第2年", "第18个月", "明年") wins over the AI's month | Players never wait on the AI; the AI is better at telling which world a number belongs to, but only numbers the player wrote survive |
| D29 | **Bad-luck mode details** | Overlay on run 0 | Overlay on the player path's run; a scheduled job loss lasts its fixed length whatever the player picks; setback key moments always pause; badge "熬过了倒霉年" per pack | Keeps the world the player watched; "bad luck" means the market decides how long the job loss lasts; every setback is a choice the player makes |
| D30 | **Branches as saved data** | — | Branch = (run, decisions, kind) + UUID, timestamps, parent and fork point; save schema 2 with migration; replays also become branches | 16.3 groundwork; results re-simulate deterministically, so saves stay small |
| D31 | **Poster styles** | Light and dark templates | Paper / Night / Pop, sentence opt-in, net worth as change vs start when amounts are hidden | A keepsake needs some choice of look; "%" alone was unreadable for big growth, so "×N" is used past ×3 |
| D32 | **Study pack built** | — | 3 worlds, exam tracks with stated pass chances, study phase, S1–S9, family safety net | Pack 2 (7.5 "As built"); new engine pieces are small and general: `exams.ts`, job start/leave, salary references, scheduled key moments, `availableFrom`, allowance until the first job |
| D33 | **Home purchase in month 1** | One-offs at t = 0 (6.3) | The buy world buys at the start of month 1; the first mortgage payment is in month 2 | The down payment and costs then appear in a ledger month, and both worlds start from the same net worth (the savings), so the Wealth stat and the debrief count the purchase costs |
| D34 | **Shared housing market (CRN)** | Asset value per world | One price index and one rent index per run, shared by both worlds; rent resets to the market at each yearly renewal | Fair comparisons; a later purchase or a sale uses the same market |
| D35 | **2026 first-home interest subsidy** | — | 1 pp/yr credit for up to 60 payments on eligible commercial loans (7.6) | New national policy from 2026-10-01 (cited); it changes the buy world's cost |
| D36 | **Extra housing key moments and endings** | H1–H8 | Added H9R / H9B one-year check-ins, "Finally On Board" and "Cashed Out"; Free Renter needs no forced move | Every world gets a check-in even with calm luck; ending variety (Q7) |
| D37 | **Chinese-only UI** | Bilingual labels ("留下 Stay", "稳妥 Cautious", English ending subtitles) | All on-screen text is Chinese; ending `en` names stay in the data but are not shown; the poster drops "LIFE SAND TABLE" and the English title | User request 2026-11-19: the English glosses added clutter for a Chinese audience |
| D38 | **Custom pack as a builder with templates** | Custom fallback only (7.7) | "自定义决定" builder with plain per-option values and six templates (回老家, 创业, 裸辞, 出国读研, 生孩子, 转行), routed from the home sentence (7.8) | Playtest 2026-11-19: "only three directions, no custom decisions". One builder keeps the engine unchanged; templates are data |
| D39 | **Late income through a check-in key moment** | — | "No income for N months" = `startsOut` + C3 / C4 at N + 1, with "wait 3 more months" re-scheduling itself | Uses existing engine pieces (D32); a planned event would be editable and a prob-1 risk is skipped in bad-luck mode |
| D40 | **Optional "更多情况" in the pack setups** | ≤3 taps only | Collapsed optional section: job salary / hours / commute / bonus per world, home, children, obligations; study allowance; housing incomes (7.8) | Playtest 2026-11-19: "the setup only asks city, age, savings and partner". Quick start unchanged |
| D41 | **Separate timelines and a clearer sand table** | One synced clock; a key moment froze every world; 4 thin 0–100 gauges named 钱/时间/心情/安全; a small ▶ in the dock; "看结局" appeared quietly | Each world has its own clock and play button and pauses only for its own key moments; results merge the worlds on one time axis. Big colour-coded area tiles (one icon and colour per area, `STAT_META`) with plain units, changes and causes; a same-month comparison board; start overlay per world; key-moment card over the world's picture; ending reveal per world plus an "all done" banner. 安全 renamed **抗风险** with its meaning shown | First playtest by the user (2026-11-19): timelines should be separate while playing and merged in the summary; the play button was hard to find; the layout was monotonous and the comparison unclear; nobody knew what 安全 meant; money/mood/time changes must be the most visible thing; the ending was unclear |
| D42 | **Results page redesign** | Ending cards, P10/P50/P90 table, weight sliders, "运气 +0.1 分 · 你的选择 +0.0 分", per-choice "+0.0 分" | Ending heroes with a generated reason, 和现在比, one shared timeline for all worlds, turning points with re-simulated effects in real units, luck and choices in words; scores, ranges and the rest under 更多分析 (S5) | Playtest 2026-11-19: "the ending is very unclear", "many metrics are hard to understand"; the user asked to compare worlds month by month on one timeline. The per-choice score effect (6.20 `decisionEffect`) was 0 whenever the player picked what the automatic style would pick, and tiny on a 0–100 score otherwise; the page now compares with the best alternative option in ¥, hours and mood |
| D43 | **Home: 12 decision cards, no sample card** | 3 packs + 6 templates + builder + "先看个例子" sample card, auto-fill grid | 3 packs + 8 templates (adds 下班搞副业, 买车 vs 不买车) + builder in a fixed 3×4 grid (2×6 on phones under 520px); the sample card is removed (`ui/setup/sample.ts` stays for tests) | User request 2026-11-20 after playing. 买车 counts the car as spent money (no resale value), so 买车 ends far behind on net worth, about ¥26万 lower after 5 years |
| D44 | **Default values no longer push typical players into debt** | The default rent was a one-bedroom alone for every age; custom options paid 12 months a year; 出国读研 family support covered tuition only; 买车 paid ¥16万 in cash with no resale value. A 22–25-year-old in a tier-1 city dipped into debt in 81 of 100 futures in "继续上班", and 出国读研 in 99 of 100 (tier 2) | Default rent (`typicalRent`): with a partner, half a one-bedroom; single and ≤29, a shared room (合租); single and ≥30, a one-bedroom (job and custom packs). Custom options at the typical or template pay get the usual 年终奖 months (13), typed and unstable incomes stay at 12. 出国读研 family support ¥35万 (tuition and most living costs abroad). 买车: a ¥12万 car, ¥4.5万 down incl. tax and insurance, a ¥2,500/month loan for 3 years, upkeep ¥1,200/month, and 40% resale value counted in the last month. Now 1–9 of 100 futures end in debt in those two cases (tests in `custom.test.ts`) | User flagged the gloomy numbers after playing (2026-11-19). All are assumptions (`research_notes/typical_values_cn.md` §13) |
| D45 | **World look: 微缩模型 (miniature model)** | Flat, toy-like floating island per world (9.1) | A fine tabletop city model: warm beige background, a dark model plinth, low golden sunlight with long soft shadows, small realistic people, muted materials, light tilt-shift depth of field, ambient cars and window lights (decoration only). All 9.2 mappings stay, re-skinned | The user compared three live drafts on 2026-11-24 (`docs/style-drafts.html`: 微缩模型, 建筑白模, 霓虹夜城) and chose this one. Highlight scenes (`docs/scene-drafts.html`) use the same look |
| D46 | **Highlight scenes** | Event cards only (9.4) | 13 short cut-away scenes (6–8 s) in the 微缩模型 look: 年终奖, 升职加薪, 副业开张, 毕业旅行, 加班季, 搬家, 拿到钥匙, 被裁员, 房价跌了, 生病住院, 出成绩, 回老家, 年终回顾. Each moving element is an engine number of that month (e.g. lit street lamps = runway months, lit desks = the exam stage's pass chance ×100, path slabs = mortgage years). Triggers and numbers: `app/src/ui/world/highlights/pick.ts` (unit-tested). That world's clock waits while a scene plays; a scene tied to a key moment plays before its card. Cap 3 per world per year (year-end always included; then heavy, key-moment, exam and keys scenes; others at most one a year); deterministic, so rewinds show the same scenes. One scene canvas at a time across worlds. Heavy scenes (被裁员, 房价跌了, 生病住院) are slower, no jokes, 跳过 shown at once. Settings 高光动画 (on) and 只看静止画面; reduced motion shows the end frame for 2.5 s; no WebGL → no scenes | The user asked for scenes that are not static and serve as visual highlights (2026-11-24); drafts in `docs/scene-drafts.html` were accepted as a set. Draft elements with no engine number were dropped (promotion floor among peers, train-ride length, house size = price) |
| D47 | **Key-moment card below the world** | The card covered the world (desktop) or hid it (phone) | The world shrinks to a strip above the card, zoomed on the character so the face (mood) stays visible; the bubble sits beside the head | The zoom on the face was invisible behind the card |
| D48 | **Highlight scenes: fixed window, no flicker, art pass** | Scenes drew inside the world panel (592/382/340 px wide by game and screen), flickered, and looked sparse | One centred 16:10 window (860×538 desktop, full width on phones), page dimmed, world label; shared render rig (`highlights/rig.ts`: 4× MSAA on the post target, shadow camera fitted to the scene, room environment, AO on wide screens, sky gradient, vignette); every scene rebuilt with a full set, deliberate light, a staged camera and calm motion (`highlights/scenes/<id>.ts`, kits `kit*.ts`); all number mappings unchanged. Flicker is checked frame by frame on the GPU with `app/dev/hl-harness.html` | User feedback 2026-11-24: not sophisticated, window size changes, flicker. Causes found: no MSAA behind the post chain, coarse shadows, coplanar surfaces, fast spins/shakes. Overview: `docs/screens/highlights-all-13.png` |
| D49 | **One picture size per world; highlights play in their own world's picture; world flicker fixed** | The world picture shrank to a strip at key moments (D47) and highlights opened in a centred window over the dimmed page (D48) | The world picture keeps one size in every state (playing, highlight, key moment; the card sits below it). A highlight covers exactly its own world's picture (same size, thin ring in the world's colour; caption sizes follow the picture's width; a narrower picture keeps the scene's side-to-side framing). In the world view: landed gold bars no longer sink back every other frame (the stack jittered in every world), traffic stops while the world waits at a key moment (a passing car filled the close-up's corner), and the alert bubble no longer bobs next to the card and follows the head smoothly | User feedback 2026-11-25 (screenshot): window size changes, the bars and the box beside them flicker, wants highlights in their own frame. Measured on the GPU at a key-moment close-up: 80,653 → 328 flicker pixels over 40 frames |
| D50 | **Modern look by default; refined people; all 13 scenes redone; results side by side; per-world 改数字; equal cards** | Warm 微缩模型 tabletop look (D45) with blocky people; results compared worlds in loose rows; the "?" on the map opened a global guess panel; a world whose first key moment fell in month 1 opened its card before 开始推演; option cards and home cards had uneven heights; three home cards had no icon | The modern look (clean sky gradient, light set, `ModernSet.tsx`) is the default; `?look=classic` shows the old one. One shared figure builder (`world/figure.ts`) draws the people in the world view and in every highlight scene (`kit.ts person()` keeps its interface). All 13 highlight scenes rebuilt in the same style (kits `kit-d1/d2/d3.ts`; optional bloom and vignette in `rig.ts`; 过年 now has a 12-month lantern string and fireworks sized by money saved). Results: a table with one column per world, aligned rows and a 更好 mark per area (`VsToday.tsx`, `areaWinner` in `lib/debrief.ts`); hero cards always show the line and the reason. Each world header has ✏️ 改数字 (N 个是猜的), which pauses that world and opens a panel inside it listing only that world's guesses (`WorldGuessPanel`). A world counts as started only after its clock moves, it plays, or it resumes, so nothing opens before 开始推演. Key-moment options and home cards share one row height; the highlight ring was removed | User feedback 2026-11-25 (6 screenshots): missing icons, a world started on its own, windows looked different sizes (measured identical: 642×437 / 415×282), uneven option cards, people too ugly, the guess panel was hard to find and global. Overviews: `docs/screens/highlights-modern-all-13.png`, `characters-before-after.png`, `world-look-before-after.png`, `newyear-before-after.png` |
| D51 | **Common sense: no pay while resting, work without pay while starting up, bonuses for the right year, rent until moving in** | The custom builder showed 月收入 "典型 10,900" first for 裸辞休息, so resting read as paid; every option without income yet (rest, start-up phase) was flagged as studying (status 读书/备考, study diary lines such as 背单词); the start-up phase had 0 work hours and no commute; the start of a business showed an 入职 card; "干满一年了" (KS3) came at month 12 even when the job had started 3–6 months earlier; a new hire got a year-end bonus the month after joining (pro-rated by tenure, not by months in the bonus year); 回老家 kept 12 months of tenure ("老地方，老工位"); 买车 paid public-transport money on top of fuel and parking; 副业 income was untaxed; a bought home was moved into in month 1 with no rent while 过户 and renovation ran | Engine: `Employment.outKind` (`study` default / `rest` / `build`): rest months record `resting`, build months record `building` and count work hours, commute time and commute money but no salary; `CashItem.whileOut` now also works for expenses (until the first job); job blocks take `startCard` (C3 → 开始有收入, C1 retry → 重新开张); the bonus share is months in this job during the bonus year ÷ 12 (Feb bonus = last calendar year), also for the bonus key-moment amount; month 1 of a new job records `new_job` (new-job diary lines); housing `moveInMonths` keeps the old rent for 3 months after a purchase (`MOVE_IN_MONTHS`, ledger `rent_before_move`). Custom pack: templates set `outKind` (裸辞 rest, 转行 / 出国读研 study, 创业 build); KS3 moves to one year after the income can start (start-up phase + 12, or + 15 with a job hunt; dropped if past the horizon); a switchable "自己交社保" line (`FLEX_SI` by tier, whileOut) in 裸辞, 转行 and 创业; 回老家 is a new job; 买车 commute money 0; 副业 ¥1,800 after tax. Builder: "几个月后才有收入" comes first, then 到时候 and a new "没收入的这几个月" choice (休息 / 读书学习 / 自己干), then the pay field, renamed 找到工作后的月收入 / 开始赚钱后的月收入 with "前 N 个月是 0 元". Play: the header status says 休息中·没收入 or 起步中·还没收入 (one text change in `Play.tsx`); new diary lines for rest (no pay) and start-up months; the buy diary no longer says "新家第一晚" in month 1; housing setup and the H9R buy hint mention the extra rent | User report 2026-11-26 ("裸辞 how can it have income?"). Verified month by month for every template, the job pack (林悦), the study pack (小周) and the housing pack (成都); tests in `content/packs/commonSense.test.ts`; one expected value changed (`custom.test.ts`: checkinMonths now also has KS3: 17). Sources: `research_notes/typical_values_cn.md` §14 |
| D52 | **World v2: a richer, more three-dimensional city diorama** | The modern look (D50) read as plain and toy-like: a thin light base, pastel boxes with few windows, round trees, flat grass, little small detail | `ModernSet.tsx` rebuilt as a stylised isometric city-builder diorama: a thick layered base (grass slab, two earth layers with stones, a deep slate display plinth with the world's accent band); a three-stop sky gradient with a soft sun glow, a soft room environment for reflections (glass, water, gold, cars) and a cool rim light; candy-pastel buildings of three kinds (towers with balconies, floor ledges, rooftop water tanks and vents; mid-rises with shops and wall AC units; low shops with awnings), full window grids that light up at dusk, vertical shop signs with gold blocks and red lanterns (no readable text), solar panels and roof gardens; tiled pavements on both sides of the road, a bus stop, shared bikes, a park with a pond, lily pads and a drifting boat, flower beds; a detailed house (wood cladding, solar panels, ridge cap, AC unit, bike, flower bed); a glass office with white floor slabs, corner columns, a plaza with planters and an accent light strip on the crown; cars with wheels and lights; gold ingots on a wooden pallet; flat-bottomed clouds; gentle life (tree sway, rooftop steam, a few birds, a slow red beacon). Every 9.2 mapping is unchanged; new number links: snow on roofs and chimney smoke in winter (calendar month), a wet glossy road in rain or storm (mood), lamps, signs and car lights glow at dusk (free hours). Static pieces are baked into one mesh per material with per-vertex colour and ground occlusion (`world3d/kit.ts`), so the set costs ~137 draw calls per world per frame including shadow and bloom passes (was ~192) with ~238k triangles drawn per frame including the shadow pass (was ~104k); 60 fps with 3 worlds on the RTX 3060 Ti, also at DPR 2 with 4× CPU throttling. Lamps moved to the house side of the pavement and the bus stop next to the pond, so nothing stands between the camera and the face in the close-up. Dev harness: `app/dev/world-harness.html` (URL sets any world state) | User request 2026-11-26: make the world animation more youthful, fashionable, three-dimensional, detailed and eye-catching. Flicker (frame-by-frame checker): with a still camera the set adds none (overview 32 vs 38 px); with the idle camera sway the key-moment close-up rises from ~550 to ~850 px over 40 frames, all on moving edges (mostly the figure's breathing), no z-fighting. Overview: `docs/screens/world-v2-before-after.png` Follow-up by the main agent: the camera steps back 15% at every picture shape (the deeper base was clipped at 2:1); in the key-moment close-up the figure stops its breathing bob and the idle sway drops to a fifth (close-up flicker 1,672–2,118 → 267–321 at 1920×945, 83 at 1376×1523; what is left is the bobbing ? marker). Screenshot of the play screen: `docs/screens/play-fit-window.png` |
| D53 | **Play screen fits the window** | On a desktop the world columns were stretched to the window height (a large empty area under the diary) and a key-moment card opened below the picture, so on most screens the options had to be scrolled into view | From 900×600 up, the play screen does not scroll. Each world column is header, tiles, picture, timeline and diary; the picture takes the free height (between 0.85:1 and 2:1 wide, the camera steps back so the board always fits side to side) and the diary gets what is left. The key-moment card and the ✏️ 改数字 panel slide up from the bottom of their own world over the timeline and diary (scrolling inside if needed), with the options side by side when the column is at least 560 px wide; the camera lifts the face into the part of the picture the card leaves visible. Short windows get a slimmer comparison strip and tiles; tiles have a fixed height and the 全部走完 / 重新推演 banners float, so nothing pushes the pictures. Phones keep the scrolling layout | User feedback 2026-11-26 (screenshot): big blank space at the bottom, had to scroll to read the options. Checked at 1376×1523, 1920×945, 1366×657, 2 and 3 worlds: picture size constant in every state, no page scroll |
| D54 | **Bring your own AI; AI option enricher (选项细化)** | Guesses only from the typical table; event copy and diary authored only; one OpenAI-compatible client with a local-Qwen preset (8.1, 8.4) | A provider interface with a registry (`ai/provider.ts`; the `openai` kind shipped, others pluggable) and 8 presets for OpenAI-format services (to verify), with a CORS note. New optional role, the **option enricher** (`ai/enricher.ts`, applied by `lib/enrichment.ts`): on request it proposes estimates for guessed values (clamped into the typical range, stored as `ai_assumed`), up to 3 option-specific events per world (they become risks that also enter the 500 background runs; ≤25%/yr; blocks clamped like custom options; 🤖 on the card) and up to 8 diary lines per world (≤24 characters, no digits, no advice). A review sheet groups the proposals by world with a tick box each ("典型 ¥9,000 → AI 估 ¥10,500"); 应用 re-runs the futures with decisions kept; 撤销 AI 细化 restores the exact earlier scenario (values the player typed since are kept). The enrichment is stored in the scenario (`Scenario.ai`, optional, no save migration); the engine reads only the values and risks written into the worlds | User request 2026-11-26: let players connect their own AI so each option gets more precise and more varied results. Guardrails keep 8.3: the AI never produces a result number, never overrides a value the player typed and never recommends an option; every AI item is visible, optional and undoable. Mocked end to end in Chrome: `docs/screens/ai-enrich-review.png`; no real model or cloud preset tested yet |
| D55 | **Shop (小铺) built for the friend playtest; everything free in the beta** | §15 was designed but switched off: no shop, no prices, `features.shop = false` | Flags in `app/src/features.ts`: `shop: true`, `shopBeta: true` (with `shop` off no shop link, price or claim appears anywhere). Item catalogue `shop/catalog.json` (plain data: id, kind, name, blurb, priceCny, requires); local entitlements `shop/entitlements.ts` (`{ itemId, source: purchase / code / gift / beta, grantedAt }[]` in localStorage, `useOwned`). The shop (Home footer 🛍 小铺, the results page under the replay buttons, the album header; never the play screen or a key moment) has 纪念品 (人生纪念册: four A4 pages — cover, worlds side by side, life map with turning points, endings with the player's notes — as 300 dpi PNGs or `window.print()`; 典藏结局卡: a tilting foil card of an earned ending with the player's line, saved as PNG), 装扮 (the 11 cosmetics of the D55 contract `shop/cosmetics.ts`, CSS swatches, claim / 换上 / 换回默认; rendering belongs to the world and card code), 实物 (实体勋章 and 打印海报: no ordering, 我想要实物 records interest; each earned ending shows a verification code), 支持开发者 (请一杯: 内测期间不收钱, records the intent and gives a thank-you frame on the album's badges; `public/tip-qr.png`, if added, shows only with `shopBeta` off) and 即将推出 (fake-door cards 出国定居, 要不要二胎, 换城市, 考研二战, 结婚买房, 学校 / 职业咨询版, each with 想要; not built). **Beta = free:** every item shows "正式版 ¥X · 内测免费"; claiming asks one question "正式版卖 ¥X，你会买吗？ 会 / 也许，便宜点会 / 不会"; 把反馈发给开发者 copies a short plain-Chinese summary (items tried, answers, games finished, endings found, 想要 votes, tips) to the clipboard for WeChat. No server, no network call. Redeem codes `RS-TTTT-NNNN-CCCC` are checked offline (`shop/redeem.ts`; generator `app/scripts/make-code.ts`; keepsakes and decorations only). Earned-item proof (§15.3): each album ending stores scenario id, seed, run, world, a decision hash and a code (`shop/proof.ts`; `verifyProof` replays the run). Arriving at results now saves the game as finished. **Cosmetics rendering:** 4 world themes are table entries in `ui/world/themes.ts` (colours plus an optional petal/snow layer, `ThemeFX.tsx`), 4 outfits are entries in `OUTFITS` in `ui/world/figure.ts` (also worn in 9 of 13 highlight scenes), 3 card backs are one CSS class each in `ui/cardbacks.css`; none needs an engine change. Decorations never change what a visual shows (§9.2): the day-to-evening sky, lit windows only at evening, face, gold bars and debt board are never themed. Not applied to `?look=classic`. Previews: `cosmetics-overview.png` | User request 2026-11-26: build the paid ideas into the game for a friend playtest via a public link and measure whether people would pay, without taking money. All §15.1 rules hold: nothing sells odds, results, options, endings or medals; no timers, offers or draws. Screens: `docs/screens/shop-overview.png`, `shop-keepsake.png`, `shop-foil-mobile.png` |
| D56 | **Payment slot and one shared paywall pop-up; lock badges across the game** | The shop (D55) was the only place prices appeared, and its items were claimed directly; there was no place for a real payment to plug in | Flag `features.payments` (`false`). `shop/payment.ts`: `startCheckout(itemId)` → `paid` / `cancelled` / `unavailable`; it answers `unavailable` until the flag is on **and** a provider is registered with `registerPaymentProvider({ id, name, checkout(item) })` (an outside shop page plus redeem code, or WeChat / Alipay later; §14 Q55), so screens never change. On `paid` the item is granted with source `purchase`. Only keepsakes, decorations and the tip jar can be checked out (`purchasable`); physical items need an order form that does not exist. **One pop-up** (`ui/shop/PaywallSheet.tsx`, mounted once in `App.tsx`, opened by `openPaywall(itemId)` in `ui/shop/paywall.ts`): item, small preview, planned price, "这个需要付费解锁。支付功能正在接入，开通后可以在这里直接购买。", then 内测期间可以先免费试用 (with `shopBeta`; keeps the 正式版卖 ¥X，你会买吗？ question), 我有兑换码 (inline, offline check), 以后再说; with payments live a real "¥X 购买" button. Physical items show 实物定制即将开放, 我想要实物 and, for a medal, the earned ending and its verification code. Bottom sheet on phones, centred card from 700 px; focus moves in and is trapped, Esc / backdrop / ✕ close it, focus returns to the button that opened it. **Where locks appear** (chip `PaidBadge`: "🔒 付费解锁 ¥X" / "🔒 实物 ¥X · 即将开放"): album — each *earned* ending shows 🏅 定制实体勋章 ¥39 and ✨ 典藏版 🔒 (or ✨ 典藏版 when owned); an unearned ending shows only the line 走到这个结局后，可以定制它的实体勋章 (`albumEndingActions`); results — 📖 把这一局做成纪念册 and 🖼️ 打印成海报 with lock chips; poster studio — the share poster stays free, a line says the A4 300 dpi version is part of 人生纪念册; character picker — a 装扮 row (default free, locked outfits 🔒); Home — 换个样子 (世界主题, 卡背) with locks; shop — every item's main button is "¥X 购买" (physical "¥X 定制") and opens the pop-up; keepsake book likewise. **Never** on the play screen or in a key moment: `openPaywall` refuses on `play` and `loading`, the sheet closes itself if the screen changes to play, and a source-scan test keeps every lock component out of `ui/play/*`. No timers, offers or draws; the pop-up only opens from a tap. With `features.shop` off none of it renders. Tests: `shop/__tests__/paywall.test.ts` | User request 2026-11-27: reserve space for payment across the game — show where things could be bought and say that payment is coming, without taking money yet. §15.1 rules unchanged. Screens: `docs/screens/paywall-medal-mobile.png`, `paywall-keepsake-mobile.png`, `paywall-theme-desktop.png` |
| D57 | **Even sizes: the same footprint for the same kind of thing in every world (layout)** | A key-moment card grew upward with its content (an exam-roll line, the help line, the 这一年 summary), so with all three worlds deciding the cards and the picture left above them started at different heights; options in a card were stretched to the tallest one (big empty boxes) and mixed "effect chips beside the text" and "below it"; the 拖动可以转一转 tooltip could cover a card's header; one world's header could wrap to two lines; a hovered world lifted 2 px and lost its 决定 ring; phone tiles grew when the unit line appeared or a sub-line wrapped; ending reveals had different widths; earned album cards stretched their row | Desktop: the key-moment card and the ✏️ 改数字 panel have a fixed footprint from the column's geometry only: top edge at 42 % of the picture, at most 560 px and at least 290 px tall, always leaving at least a 72 px strip of picture; the content scrolls inside with a soft fade at the bottom while there is more (every card variant: normal, checkin, exam roll, heavy, 为什么？, ✏️ 我自己的办法, ✍️ note). Options are as tall as their own text with the chips always beside it (side by side in a wide column; below it on phones); the bubble is hidden in very short windows where only a strip of picture shows. The drag tooltip is off while a card or highlight is shown. The world header is one line (name truncates). No hover lift on the play screen. Phone tiles have a fixed value and sub-line height; the ⓘ is hidden in 3-world short-window tiles (抗风险 wrapped). Ending reveal cards have one width. Earned album cards are compacted (row height 376 → 301 px next to 225 px cards). Shop: the 典藏结局卡 note moved above its button so the buttons in that row line up; long 即将推出 names no longer run under the 还没做 tag. The engine's English mood item "Unemployed" shows as 没工作 in the tile | Owner playtest 2026-11-27 (screenshot at 1376×1523, three cards open). Measured with Playwright at 1376×1523, 1920×945, 1440×900, 1366×657 (2 and 3 worlds) and phones 390×844 / 375×667: with every world in the same state, header, tiles, picture and card boxes match to the pixel across worlds in every card variant, with a card in one world only, during a highlight and at the endings; tile heights constant from 决定那天 to the end. Images: `docs/screens/even-sizes-*.png` |
| D58 | **Text fits the world it shows in** | Diary pools, key-moment wording, status and hour summaries were shared by every world: the 考公 world drew from the 考研 study lines (背单词背到"abandon", 真题, 导师), and so did the 直接工作 world while still at university, 出国读研 and 转行; 「这是我想要的吗？」 listed both cases in one hint (还在考试/读书的：…；已经在工作的：…); the check-in summary, the time tile and the year recap said 工作 0 · 通勤 0 for a world studying full time; the status was 读书/备考 for every month without a job (including after a layoff); a 公务员 job got 猎头来电 / 老板找你谈话 / 公司"优化" / 周报 jokes and a 找到新工作 card on 上岸; 健康警报 offered a student "每周少干10小时" and 停工休养 (which started a job search); S1 said 查分 after a failed 复试, S9 学士服 after a master's, S8 考个编 to someone already in 编制; 创业 got 工资少3% / 升职 / 猎头 wording; 买车 kept subway lines; 买房 said 30年的房贷 (an invented figure) and 住进新家一年了 before the move-in | Each line is picked for the world and the month. `content/situation.ts` gives every world a kind (`job.stay`, `study.civil`, `housing.buy`, `custom.abroad.1`…) and every month a state read only from the engine's month record (working, searching, resting, building, undergrad, 考研 prep / exam month / waiting for scores / 复试, 考公 prep / waiting / 面试, admitted, onboarding, enrolled, studying, waiting). Content stays plain data with conditions as fields: diary pools per state (`DIARY_STUDY`) and `DIARY_VARIANTS` (`when: { kinds, states, jobKinds, fromMonth }`); key moments carry `variants` (title, story, option labels and hints) with `when` (also `stages` for the exam roll and `causes` for the risk that opened it, e.g. 试用期没过); event titles have `EVENT_TITLE_VARIANTS` (有企业来挖人, 岗位被撤, 正式报到上班, 兼职机会…); status labels per state; the time tile, check-in summary and year recap show study hours while studying and free hours while out. Engine (record and preview only; ensemble and auto-path results verified identical): month records carry `studyHours` and text flags (`exam:<kind>:<stage>`, `exam_passed:<kind>`, `enrolled`, `job:<kind>`); a pending key moment carries `cause`, its view `jobKind`; options can be `onlyIf: 'employed' | 'not_employed'` (KS4 停下来休养 only in work; new 先停下来养病 out of work, mood only). Results' merged timeline uses the same wording. Tests: `content/copyFit.test.ts` plays every pack and template like the play screen (pause, style pick, replay) plus 32 more futures with automatic picks, collects every line shown and checks per-kind and per-state forbidden words. Review page: `docs/copy-review.html` | Owner playtest 2026-11-27: "考公 needs to memorize abandon? This is clearly the 考研 script applied to 考公; each scenario's needs are different." |
| D59 | **Quick start: every setup question pre-answered, one tap from a home card to the worlds playing** | 开始推演 stayed disabled until the 2–3 tap questions were answered (job: age, savings, style; study: stage, family, style; housing: savings, style; custom: age, savings, style); the play screen then needed ▶ 开始推演 as well, so a home card took 5 taps to moving worlds. The custom builder showed every field of every option (34–41 visible inputs on a phone, 3.6–4.3 phone screens tall); the character grid and city/partner row were always open | **Defaults pre-selected, shown as guesses:** each tap question opens already answered — from the sentence (「你说的」), from the player's own answer in an earlier game (「上次你选的」) or as a gold dashed "?" chip with the tag 「? 先猜的，点一下就改」 (age 26–29, or the template's age such as 出国读研 22–25; savings = the 「不想说（按X岁常见的约¥N）」 chip, i.e. the typical table; style 平衡; study stage 大三 and family 有一点; housing city 成都, price 典型). A guess stays `null` in the draft, so the scenario uses the typical value with its own source: savings `typical_table`, the study allowance becomes `derived` with an assumption note when family support was not answered (it was `user` before even as a fallback), and the realness meter counts none of them as the player's. **Remembered answers** (`ui/setup/answers.ts`, localStorage `rs.setup.answers.v1`, every access in try/catch, values validated): only keys the player tapped are stored when the game starts (age band, savings band, city tier, partner, style, session, study stage and family, housing city / savings / couple, character on pick). They pre-fill the next game and count as the player's (`user`), because the player chose them; a sentence value wins over a remembered one, and a template's own city or partner (回老家, 生孩子) wins too. **Progressive disclosure:** the first screen has the worlds and the ≤3 pack questions; city and partner moved into 「更多情况（选填）」 (its summary shows e.g. 「新一线? · 已填 2 项」); housing keeps 城市 / 存款 / 总价 visible and moves the style question, couple and salaries into 更多情况 (§14 Q61); the custom builder shows per option the name plus 1–2 key numbers (月收入, and 几个月后才有收入 when the template starts without income or the option is blank) with everything else in a collapsed 「这个选项的更多数字（选填）」, and moves 看多久 and the template switch into 更多情况; the character picker is one line 「替你过这几年的小人：阿杰　换一个」. **Start:** one shared `StartRow`: a big 「直接开始推演 →」 (sticky at the bottom of the window) with 「N 项先按猜的算，数字都可以在推演里改」; the session length sits just above it. Pressing it starts the scenario and then plays every world (`ui/setup/startNow.ts`), so it is the player's 开始推演: D50 still holds, nothing plays before a start is pressed (§14 Q62). Visible inputs on a 390 px phone, before → after: 换工作 11 → 8 (sentence 11 → 8), 考研/考公/工作 8 → 7, 租房 vs 买房 6 → 4, custom templates 36–41 → 11–12, blank 34 → 13; taps required before start 2–3 → 0; taps from a home card to moving worlds 5 → 1; custom page height on a phone 3,618–4,308 px → 1,711–1,915 px | User playtest 2026-11-27: "a lot of information to fill out, and I got impatient". Tests: `ui/setup/quickStart.test.ts` (a fresh player gets guesses only and a playable scenario in every pack and all 9 custom builders; remembered answers pre-fill and are `user`; untapped guesses are never stored; sentence and template win; bad or blocked storage is ignored). Chrome walkthrough of all 13 paths at 390×844 and 1440×900: start enabled at once, every world moving after one tap. Screens: `docs/screens/quick-start-before-after.png`, `quick-start-after-*.png` |
| D60 | **Phone play screen: one world at a time** | On a phone (and any window narrower than 900 px or shorter than 600 px) the worlds were stacked, each with its header, four tiles, picture, key-moment card, timeline and diary, and the page scrolled: two worlds were two screens tall and three were unplayable. A key moment in a world above or below the screen was easy to miss, and opening its card scrolled the page there | Applies exactly where the D53 fit-window layout does not (`usePhoneLayout.ts`: `(max-width: 899px), (max-height: 599px)`), so phones in both orientations, small tablets and narrow desktop windows; desktop columns are unchanged (geometry of every box identical before / after at 1440×900 and 1376×1523, 2 and 3 worlds, start, month 7 and every world deciding). **The page never scrolls** (`100dvh`, safe-area insets with `viewport-fit=cover`). Top: ← 首页, the title and ⚙ 调整 (the realness meter moved into the ⚙ menu); **world tabs** in world colours, each with the world's money in short form, a mood face, a ▶ / 🏁 mark and a progress bar, and a beating red **!** while that world waits for a decision; a one-line **「谁更好」 strip** (the comparison board's leader per area, ≈ when about even) that opens the full board as a bottom sheet. Middle: a horizontal scroll-snap row with **one world per screen**: a one-line header (name, status, ✏️ 改数字 N), the four tiles in one small row of fixed height (the sub-line is hidden on phones ≤700 px tall), the picture taking the free height (between 2:1 and 0.85:1, the D53 rule), the latest diary line (two lines high) and the world's own timeline. **Switching:** swipe sideways anywhere, including on the picture, or tap a tab. One finger swipes, so the picture turns with **two fingers** (a mouse still drags); dragging the timeline does not swipe. The player is **never switched automatically**: when a world that is not on screen reaches a key moment its tab gets the **!** and a small notice 「! 世界 B 等你做决定 →」 drops in over the top of the current world (tap to go there, × to dismiss); it fades after 8 s, and stays, larger and red, while the world on screen is finished or idle. **Key-moment card and ✏️ 改数字:** a bottom sheet inside their own world, over the timeline and diary, with the D57 fixed footprint (top edge at a third of the picture, at least 260 px tall, at least a 96 px strip of picture with the face above it; the D53 camera lift keeps the face in that strip); the content scrolls inside; the sheet ends at the dock, so the dock never covers a button. The card is its own size container, so options sit side by side only in a card at least 560 px wide (tablets). **Dock:** 全部开始 / 暂停, 1× 2× 4× and 📈 on one line; when every world is done a floating 「N 个世界都走完了！ 看结局对比 →」 banner takes the place of the dock's 看结局 button. **Landscape phones** (≤599 px tall and wider than 5:4): one header row (←, tabs, the strip without the month, ⚙); in the world the picture fills the left column at full height and the header, tiles, diary and timeline stack on the right; the card covers the right column under the world header, so the whole picture and the face stay in view (the camera lifts only when a card overlaps the picture). **Performance:** only the world on screen animates; the others render on demand (once per month change) and keep their clocks and simulations running as before. **Highlights** play only in the world on screen: a world off screen skips its scenes instead of queueing them (a queued scene would hold a clock the player cannot see), and a world swiped away mid-scene stops holding its clock (the next month drops the scene). Picture sizes (width × height, same in every state of a world: playing, paused, key moment, ✏️ 改数字, highlight, finished): 360×640 → 344×236 (card 243 px), 375×667 → 359×263 (268), 390×844 → 374×399 (364), 430×932 → 414×487 (422); landscape 640×360 → 328×233, 844×390 → 438×263, 932×430 → 485×303; tablet 768×1024 → 752×579 | Owner on a real phone, 2026-11-30: "The experience on my phone isn't great; I have to scroll up and down to simulate two lives. If there are more life lines, I can't play." Checked with Playwright (Chrome, mobile emulation with touch) at 360×640, 375×667, 390×844, 430×932 with 考研/考公/直接工作 (3 worlds), 租房 vs 买房 (2) and 创业 vs 继续上班 (custom, 2), plus 640×360, 844×390, 932×430 and 768×1024: no vertical page scroll in any state, touch swipes on the tiles and on the picture switch worlds, a two-finger drag does not, tabs switch, an off-screen key moment shows the ! badge and the notice without switching, the notice jumps there, deciding by tap works, every card and ✏️ 改数字 button is the topmost element at its centre and the sheet ends at the dock, the ⚙ menu stays on screen, the picture size is constant per world. One 3-world game played to the results by taps only at 390×844 with highlights on (12 decisions, 11 switches by notice or tab, no highlight ever in an off-screen world, no page scroll). Screens: `docs/screens/phone-play-overview.png`, `phone-play-*.png` |
| D61 | **Phone play rework: one shared clock, less on screen, a first-time guide** | After D60 the owner, playing on a phone, still found it wrong and named four things: juggling worlds (each world on its own clock, so key moments piled up as red ! badges in worlds that were not on screen), too much on screen (header, four tiles, picture, diary, a timeline per world; small text), not clear what to do, and slow / laggy. The owner chose a shared clock for the phone | Phone layout only (`usePhoneLayout()`); the desktop keeps a clock per world and looks the same (checked at 1366×768: three timelines, diaries and tile sets, world A paused alone while B went on). **Shared clock** (`state/game.ts` `lockstep`, `setLockstep`, `tickAll`, `decisionQueue`; Play.tsx sets it from the layout): one ▶ moves every unfinished world one month at a time, all on the same month; a world ahead of the others (clocks that drifted apart on the desktop, a replayed or rewound world) waits until the others catch up; a finished world stays finished and never blocks the rest. A key moment in **any** world stops **every** world. The waiting worlds are then asked one after another: the screen moves to each waiting world in turn (the one exception to D60's never-switch rule, because it is the player's turn), the card's head says **「👉 该你选了」** with its place in the line (「决定 1/2」) and the dock button turns red and reads 「👉 该你选了」 (disabled). After the last answer every world goes on by itself. Swiping away during the questions shows one way back at the bottom of the picture (「! 都停下了，等你给考公做决定 →」). The pace is set by the world on screen (its lines linger, quiet months pass quickly), and a highlight playing there holds every world. Switching layouts while playing keeps the game running under the other clock. The D60 notice 「世界 B 等你做决定」 and its fade/stay rules are gone on the phone; the tabs keep their small ! as status. **Less on screen:** the world's own header bar is gone (the tab names the world; ✏️ 改数字 stays on the picture's ? marks and in ⚙ 调整 → 改猜测的数字); the four tiles are one row of four chips (label and value, 44 px) that opens the full tiles over the picture on a tap; no per-world timeline (one shared progress bar with year marks and the month above the dock buttons); no diary line and no event chips over the picture: the speech bubble is the line to read, shown as a caption across the top of the picture (it was clipped at the picture's edge, and at the start it collided with the money pop); the month's money change floats from the 💰 chip instead of over the picture. The picture takes the room, top-aligned, up to 0.7:1. Key text is at least 15 px (caption, card title, story and options, chip values). **Clear what to do:** three coach marks on the first phone visit (`PhoneCoach.tsx`, `coach.ts`, remembered in `localStorage` under `big-choice:coach:v1`, guarded): the picture (「这是「考研」这条路上的你」, swipe for the others), the big button (start, pause, continue), and 「到关键时刻会停下来问你」; its last step 「▶ 开始」 (or 跳过) starts the game, so the D59 quick start waits for it the first time. The big button says what it does next: ▶ 开始 / ❚❚ 暂停 / ▶ 继续 / 👉 该你选了 / ↺ 重看; before the start a big 「▶ 开始 · 3 种人生一起，一个月一个月地过完 7 年」 overlay sits on the picture. **Speed:** on touch screens and windows under 900 px the 3D world renders at a pixel ratio of at most 1.5 (was 2) and at 30 frames a second while animating (`FpsCap`: frameloop 'demand' plus a 30 Hz invalidate; animations step by elapsed time, so they keep their speed); highlight scenes also render at most at 1.5; a world swiped away skips its redraw on each month change and catches up when it comes back. Three.js was already a lazy chunk (not in the start bundle) | Owner on a phone, 2026-11-30: "Still feels wrong on the phone, is there a better way?", then chose the shared clock and ticked all four problems. Store tests `state/__tests__/lockstep.test.ts` (one month for every unfinished world, all on one month; a key moment stops all and the group resumes only after every waiting world is answered; a whole game to the horizon; finished worlds don't block and worlds ahead wait; tickAll does nothing on the desktop). Played by taps only (Playwright, Chrome, mobile emulation with touch) on the study pack from the coach marks to the results: 390x844 twice (13 and 11 taps on options) and 360x640 once (16 taps), each through the three coach marks, every stop answered under 「👉 该你选了」 with the screen moving to the waiting world, all worlds finished, results reached, no page scroll and no console error; landscape 844x390 at its first card (card with its first option in view, no page scroll). Speed, 390×844 at device pixel ratio 3, CPU slowed 4×, highlights off, 12 s of play, old build (e6ada46) vs new: WebGL draw calls per second 8 400–9 500 → 4 600–5 800 (−45%), pixels drawn (draw calls × canvas size) 5.0–5.6 → 2.1–2.6 billion per second (−58%), canvas 748×798 → 561×802; main-thread busy time in a 10 s CPU profile 7.2 s → 6.0 s (−17%; three.js is most of it, the game's own code about 0.3 s); tap-to-play about 1.2–1.5 s in both. Emulation on a desktop GPU, not a phone: the real-phone gain is to be confirmed. Screens: `docs/screens/phone-d61-*.png` |
| D62 | **Full-stack audit remediation (engine bugs & perf, AI/shop hardening, WeChat save, 3D leak fixes & code splitting)** | Pre-playtest audit (2026-12-01) surfaced engine math/lifecycle bugs (IIT double-tax on mid-year job switches, `probationEnd` & `rentOutRoom` off-by-ones, `sell` leaving rental income active, `prepay` room check ordering, Phase 3 ensemble 441 ms exceeding the 300 ms target), missing Study/Housing bad-luck overlays (Q25), sentence parser edge cases, AI URL/key/PII hardening gaps, `features.shop = false` leaks, broken `<a download>` PNG saves in WeChat/iOS, WebGL memory leaks/context-loss risks and a 737 kB initial JS bundle | **Engine & Worker:** fixed cumulative IIT tracking, `probationEnd`, `rentOutRoom`, `sell`, `prepay`, `buyHome`, `onGiveUp`/`withdraw`, `cancelSource`/`extendSource`, `onlyIf` & per-kind aggregate block caps; compiled world templates + incremental emotion decay cut Phase 3 ensemble time from ~441 ms to ~256 ms (≤300 ms target); Worker error recovery, Transferables and request coalescing (`engine/__tests__/regression.test.ts`). **Content & State/AI:** added `BAD_LUCK_STUDY` & `BAD_LUCK_HOUSING`, hardened sentence parsers and Chinese-only copy, fixed async `reqSeq` races and browser history nav (`initHistoryNav`), added `validateBaseUrl`, cross-origin key clearing, `sessionOnly` option, Chinese-quote-safe JSON parsing and stronger PII scrubbing. **Shop & Export:** sealed `cosmetics.ts` / `shopNav.ts` / `Shop.tsx` behind `FEATURES.shop` & `shopBeta`, replaced direct downloads with `SaveImageModal` (long-press preview for WeChat/mobile + Web Share) and mobile-safe Keepsake resolution toggle, added `public/_headers`. **UI & 3D:** lazy-loaded screens, heavy sheets, desktop-only post-processing (`WorldPost.tsx`), GTAO and all 13 highlight scenes (initial `index.js` 737 kB → ~79 kB, `HighlightCanvas.js` 167 kB → ~14 kB); fixed shared GPU geometry disposal, `webglcontextlost` fallback to 2D `<Diorama>`, phone landscape soft-keyboard rule, dark-mode button contrast (`--on-accent`), `Escape` dismissal, and 6 highlight scene visual bugs. Modelling choices Q20 and Q28 intentionally left open for the owner's playtest | Full codebase audit 2026-12-01; verified via `tsc -b --noEmit` (strict mode, 0 errors), `oxlint` (0 warnings/errors), full Vitest suite (0 skipped, 0 failed, Phase 3 < 300 ms), and production Vite build |

**Kept from v1.0:** engine math (tax, 五险一金, loans, LPR, assets, cash yield, liquidation net worth), the emotion model with incomplete adaptation, risk hazards and chains, CRN, Monte Carlo with 500 runs and typical-run selection, absolute life stats, scoring with tie band and regret, the Why trace, tests T1–T10, and the "every visual = a number" rule.

---

## 14. Open questions (each with a recommended default)

| # | Question | Recommended default |
|---|---|---|
| Q1 | Where do typical values come from? | NBS wage statistics, recruitment-platform salary reports and rental-platform city reports; ship placeholders marked "assumption" until researched |
| Q2 | Exam pass rates, tuition, stipends, civil-service pay for Pack 2 | Research before Phase 2; placeholders marked "assumption" until then |
| Q3 | Event base rates (layoff, health, landlord sells) | Keep "assumption" labels; source them before sharing widely |
| Q4 | One character or a choice of characters? | 4 preset characters to pick from in Phase 1; no face editor |
| Q5 | AI provider for sharing with friends | Cloud model via a tiny proxy; local Qwen for development |
| Q6 | Pause cap and spacing | 6 per world, 4 months apart; tune in the Phase 1 playtest |
| Q7 | Ending thresholds | As in 6.13.1; tune so no shared ending exceeds ~40% of runs for the sample scenarios |
| Q8 | Wealth stat on liquidation or paper net worth | Liquidation (3% selling cost); show both |
| Q9 | Cash yield default | 1.5%/yr (to verify against current deposit and money-market yields) |
| Q10 | Year-end bonus tax mode | Separate taxation (valid through 2027-12-31, to verify) |
| Q11 | Horizons | Job 60, study 84, housing 120 months; adjustable up to 360 |
| Q12 | Should style be changeable after the start? | Yes, from the style chip; background futures re-run |
| Q13 | Student shortfalls | Debt at 0% labelled "borrowed from family" in the study pack |
| Q14 | Sharing format | Poster + a "try your own" link with sample data; no player data in links |
| Q15 | Weight elicitation | Sliders + presets |
| Q16 | Expense growth default | 1%/yr (assumption; verify against CPI) |
| Q17 | Add a yearly "focus" (career / health / relationships / saving) between key moments, as 1in8b.life does? | **Not yet.** It adds light control but changes odds, so the background futures would need a matching automatic focus per style. Revisit after the Phase 1 playtest if players say the stretches between key moments feel passive |
| Q18 | Should paid extras ever be switched on? | **Off.** Keep the design and hooks (section 15); decide only if running costs need covering. Check payment and legal requirements before switching on |
| Q19 | Which online feature first, if any? | **Shareable world links**, then real ending statistics: both are small and add play value; accounts only when sync is actually wanted |
| Q20 | Free time vs money balance in the score: the Time stat is linear (2 points per free hour/week), so with equal weights 21 fewer free hours (−42 Time) outweigh ~¥430k more over 5 years (+7 Wealth) for persona P1, and the big-company world loses in all 500 futures | **Undecided; needs the user's call.** Options: keep linear (honest: free time is precious); or diminishing returns `Time = 100 · (1 − e^(−free/25))`, which narrows that gap to about −19. Revisit with the first playtest |
| Q21 | Values for the planned-event quick templates (baby ¥20k once + ¥3k/month + 15 h/week care for 24 months; car ¥120k + ¥1.5k/month; wedding ¥80k; further study; contract end) | **Assumption, to research** alongside the typical-values table (6.15.1). Custom limits cap every effect at 24 months, so long costs like child-raising are under-counted until a pack-level "baby" event exists |
| Q22 | AI deadline: 8.5 says fall back after 8 s, but the local Qwen (3.5 tokens/s) needs 1–2 minutes per reply | **Configurable in Settings, default 20 s; the local-Qwen preset sets 120 s.** The rule reading is shown at once and the player can tap 跳过 at any time, so a slow model never blocks play. Revisit when a faster model or cloud proxy is used |
| Q23 | In bad-luck mode the layoff card's hints ("一般4个月左右找到") don't hold, because the overlay fixes 6 months | **Keep the card unchanged**; the dock banner lists the fixed setbacks ("半年后才找到新工作"). Revisit if playtesters feel misled; option: a per-option note under each hint in bad-luck mode |
| Q24 | Should a bad-luck run count toward endings in the album? | **No** (6.8: not part of any score). Its verdict and ending show only in the bad-luck panel |
| Q25 | Pack 2 / Pack 3 bad-luck overlays | Add them with those packs as data in `content/badluck.ts`; "first exam fails" and "home value −15%" need matching `catalogId` risks or `effects` blocks |
| Q26 | Pack 2 pass chances: one "prepared candidate" chance per stage, or by target tier (985/211/ordinary, 国考/省考/选调)? | One chance per stage, editable as a "?" guess; add a target-tier tap later if playtests ask for it. Values are assumptions until researched (Q2) |
| Q27 | Study pack: should "早鸟打工人" compare against the exam worlds of the same run (manual rule) instead of a fixed Wealth threshold? | Keep the fixed threshold (64) for now; move to an ensemble post-pass if the ending feels arbitrary |
| Q28 | Home appreciation default triangular(−6%, −1%, +3%)/yr (6.15) makes buying lose in ~99 of 100 futures for the 成都 sample, and 高位站岗 is 54% of buy-world runs | **Keep for now, labelled as an assumption on the debrief** (the player can edit "每年房价涨跌"). Revisit with city-tier trends and the 2027 outlook; consider (−4%, 0%, +3%) if playtesters find it one-sided |
| Q29 | Prices for 成都, 武汉, 西安, 重庆, 长沙, 郑州 and the tier fallbacks | Our estimates, labelled assumption; replace with the full creprice city list (it loads by script) or 中指 city data |
| Q30 | Ownership feelings (security of owning, insecurity of renting) | **Not modelled** (no emotion items for owning or renting) to avoid unsourced bias; only events and choices move mood. Revisit after a playtest |
| Q31 | Partner income and layoffs in the housing pack | Partner take-home is derived and has no layoff risk; add a second earner's layoff when the engine supports two employments |
| Q32 | Custom pack: a business's income is taxed like a salary (五险一金 + IIT) | **Keep** for simplicity; the 到手 option lets the player enter what they actually get. Revisit if a 个体户 / 经营所得 tax mode is wanted |
| Q33 | Custom pack: while an option is not yet earning (study abroad, gap, start-up phase) the study pack's family safety net applies (half money stress, no tightrope counting) | **Keep**; it suits study abroad and gap years. Revisit for start-ups if playtesters find the start-up phase too gentle |
| Q34 | Custom templates: all values are assumptions (start-up capital, abroad tuition and premium, child cost by tier) | **Keep, labelled 假设 on screen**; research alongside Q1 / Q21. The 出国读研 world still ends in debt in about 6 of 10 futures with ¥5–20万 savings, which is plausible but harsh because debt costs 18%/yr |
| Q35 | Diary lines in custom worlds use the job wording ("新工作第一天…") for world B | **Resolved 2026-11-19**: custom worlds no longer get new-job lines (`buildStory(..., newJobWorlds)`); a pack-aware diary needs a small change in `ui/play/story.ts` (owned by the play-screen work). Options with no income yet already get a neutral first-day line |
| Q36 | AI sentence reader for the custom builder | **Not wired yet**: routing is rule-based (template patterns); the reader's `pack: 'custom'` answer is not used. Later: let the reader fill option names and stated values |
| Q37 | 和现在比: the engine has no decision-day free time or mood (the world starts at month 1) | **Use month 1 for free time and mood, labelled "第1个月"**; decision day for net worth and runway (savings ÷ baseline outflow). If playtesters want a true "today", add a t = 0 snapshot of the current life to the scenario (job pack: world A's month 1) |
| Q38 | Which alternative should a decision's effect be compared with? | **The automatic pick if the player chose differently, otherwise the option that changes the outcome most** (re-simulated, same luck). Alternative: show every option side by side in an expandable row |
| Q39 | Turning-point ranking weights (3 months of spending ≈ 1 mood point ≈ 5 free h/week; alternative ending +1; decisions +0.5) | **Assumption**, tune in the playtest; all player decisions are always listed (grouped when the same key moment was answered the same way) |
| Q40 | Runway is often "3年以上" for savers, so 🛡️ rarely separates the worlds | **Keep** (it is true and reassuring); the 100-futures table still shows "存款撑不过3个月 in x of 100". Consider showing the lowest runway along the way instead of the last month |
| Q41 | Highlight scenes on real phones | Untested; headless tests used a software renderer. **Default:** keep them on; if a real phone stutters, default 只看静止画面 on small screens |
| Q42 | Housing pack 年终回顾 shows the change in savings, so a down-payment year reads "存款少了 ¥36万" | **Keep** for now (matches the HTML year recap); consider net worth for the buy world |
| Q43 | A key-moment card can flash for about one frame before its scene fades in | **Leave** unless players notice |
| Q44 | 失业金 and 社保 after an involuntary job loss (job and housing packs) | Not modelled: a laid-off player gets severance but no 失业金 and pays no 社保 while out. **Recommended default:** add 失业金 (about 90% of the local minimum wage, up to 12 months, stopping at re-employment) and the `FLEX_SI` line while unemployed, once the engine can stop an income on re-employment |
| Q45 | 公积金 used to repay the mortgage (housing pack) | Not modelled: the fund grows as an asset and cash pays the whole 月供. **Recommended default:** keep (net worth is the same); add a monthly 冲抵 if players ask why the fund is never used |
| Q46 | 生孩子 template: the child tax deduction (¥2,000/month) applies from month 1, though the child is born in month 10 | **Leave** (worth about ¥0–200 a month and only above the tax threshold); fix when deductions can start in a given month |
| Q47 | 自己交社保 while not in work (`FLEX_SI`) is on by default in 裸辞, 转行 and 创业 | **Keep on** (the cautious reading, and the money is real); the player can switch it off. Revisit if playtesters find gaps too expensive |
| Q48 | Should AI-proposed events (D54) enter the 500 background runs, or only the player's path? | **Enter the background runs** (like planned events): they describe the option, not the play, and "x of 100 futures" would otherwise disagree with what the player sees. They are capped (≤3 per world, ≤25%/yr, ≤2 per run, custom block limits) and visible in the review sheet. Revisit if one AI event dominates an ending's frequency |
| Q49 | Should the option enricher run automatically when a game starts (setup screens) instead of only from ⚙ 调整? | **No, on request only** for now: it costs a slow call and the player should review each item. The flow has no UI code (`lib/enrichment.ts`: `enrichContextFor` → `aiEnrich` → `applyEnrichment`), so a setup-screen button can call it later |
| Q50 | Cloud presets (DeepSeek, 百炼, Kimi, 智谱, 方舟, OpenAI) and their model names | **Shipped as to verify**: not tested from the game; several services may block browser calls (CORS). The default for sharing stays Q5: a small proxy that holds the key |
| Q51 | Enricher temperature 0.3 (translators and reader use 0) | **Keep**: a little variety in diary lines and events; the result is stored in the scenario, so replays and reloads are identical |
| Q52 | May extra decision packs (e.g. the 即将推出 cards) ever be paid? | **No.** Keep §15.1 rule 3 (the free game is complete) until the playtest shows clear demand; the 想要 votes decide what is built next, not what is sold |
| Q53 | Real payment route once the beta ends | **An outside shop page (爱发电 / 面包多) that sends a redeem code**; no in-game payment, no accounts. Needs the §15.4 checks first (business entity, refunds). Beta claims stay owned as a thank-you |
| Q54 | Redeem codes are a checksum, not a secret: the salt ships in the page and a code can be reused on any device | **Accept for the beta** (items are cosmetic and cheap). If sales start, keep a list of issued codes and consider a signed code (public key in the app) |
| Q55 | Which real payment route plugs into `startCheckout` (D56)? | **An outside shop page (爱发电 / 面包多) that sends a redeem code**, wired as a provider whose `checkout` opens the page and then asks for the code (so it still works with no server); WeChat / Alipay in-page payment only after the §15.4 checks (business entity, filing, refunds) and with a small server to confirm orders. Physical items stay out of checkout until an order form (address, size) and a print supplier exist |
| Q56 | 家里用钱 (KS1) while studying: the study pack books a shortfall as owed to family at 0% (Q13), so a student "pays" family by owing family | **Keep for now; the card says 不够的先欠着（不计利息）.** Recommended later: while not in work, draw a smaller amount (e.g. ¥2,000–10,000) or make the student version a feelings-only event |
| Q57 | 副业机会 (J8) for a 公务员: civil servants may not take paid side work (公务员法), yet the card still offers ¥1,000–6,000 a month | **Keep the card** (rare: 8%/yr, and only after 上岸). Recommended: let risks name job kinds they skip (`skipJobKinds: ['civil']`) and drop it for civil jobs |
| Q58 | 直接工作 world: fresh graduates mostly sign offers in 秋招 before graduating, but the world starts its job search only at graduation (S9) | **Leave**; the diary now shows 秋招 / 宣讲会 lines in the last university months. Recommended: start the search in the autumn of the final year with `availableFrom` holding the start date |
| Q59 | Turning points, replay, life map, keepsakes and highlight titles still name key moments and layoffs by their base wording (e.g. 猎头来电, 被裁员 for a 公务员); only the play screen and the merged timeline use the world's wording | **Leave until a playtester notices**; `kmTextAt` / `monthSituation` in `content/situation.ts` are ready for those screens |
| Q60 | 换条路 (S7) from a job and the other study-pack job searches use the bachelor's starting pay, also for a master's graduate or a 公务员 | **Keep**; the hint now says 工资按本科起薪算. Recommended: use the world's own pay level (`grad` for the 考研 world) |
| Q61 | Housing has four tap questions in 7.6 (city, savings, price, style); D59 shows three | **City, savings and price on the first screen; style under 更多情况 as a "?" 平衡 guess**: for rent vs buy the price and the savings decide the result far more than the auto-choice style. Revisit if playtesters never open 更多情况 and the style readout surprises them |
| Q62 | Should 直接开始推演 on the setup start the worlds, or open the play screen paused for ▶ 开始推演 (D50)? | **Start them (D59)**: the player has pressed a start, and the owner asked for one tap. D50's rule (nothing moves on its own) still holds. If friends miss the first months, start paused instead and keep the pulsing ▶ |
| Q63 | Remembered answers: kept forever on the device, no way to clear them in the game | **Keep, add a 「忘掉我上次的回答」 link in Settings later** (`forgetAnswers()` exists). They never leave the device and are only answers the player tapped. Shared devices (a friend playing on your phone) are the case to watch in the playtest |
| Q64 | Phone play screen (D60): one finger swipes between worlds everywhere, so turning the 3D picture needs two fingers. Players may never find the turn | **Keep**: switching worlds is the main action on a phone, turning the picture is a toy, and a swipe that sometimes turns and sometimes switches feels broken. Alternatives if playtesters ask for the turn: a long press then drag, or a small ⟲ button on the picture |
| Q65 | Phone: highlight scenes of a world that is not on screen are skipped, not queued for when the player comes back | **Skip (D60)**: a queued scene holds that world's clock, so it would sit frozen for no visible reason, and replaying a stale scene later is confusing. If players say they miss the big moments of the other worlds, queue only the heavy ones (layoff, illness) and play them on arrival, with the clock held |
| Q66 | Where the phone layout starts: everything below 900 px wide or 600 px tall (the exact complement of the D53 desktop layout), so portrait tablets and narrow desktop windows also show one world at a time | **Keep**: every window gets one of two layouts and neither scrolls. A 1024×768 tablet in landscape keeps the desktop columns. Revisit if a tablet playtester wants two worlds side by side in portrait |
| Q67 | Phone: when another world waits for a decision, should the game ever switch to it on its own (e.g. once the world on screen is finished)? | **Never switch; offer it**: the tab's ! stays, the notice fades after 8 s and comes back larger and stays while the world on screen is finished or idle. Revisit if playtesters sit on a finished world without noticing |
| Q68 | Phone (D61) plays on one shared clock and the desktop on a clock per world: one game, two rules | **Keep**: on a phone only one world is visible, so separate clocks meant chasing alerts; on a desktop all worlds are visible and separate clocks let the player watch one closely. Switching layouts mid-game keeps the game running under the other rule. Revisit if desktop players also ask for "stop everything when one needs me" |
| Q69 | Phone shared clock: the world on screen sets the pace (its notable months linger), so a notable month in a hidden world passes at the on-screen pace | **Keep**: the pace exists to give time to read, and only the world on screen is being read. Revisit if players say the other worlds' big months fly by unseen (the tab summary and the results still show them) |
| Q70 | Phone: the screen moves by itself to each world that waits for an answer (an exception to D60's never-switch rule, Q67) | **Move**: everything has stopped and it is the player's turn, so showing the question is what they want; outside the questions the player is never switched. Revisit if playtesters find the move disorienting (then show the questions as a stack over the current world instead) |
| Q71 | Phone: no per-world timeline (no dragging back to an earlier month), no diary list and no world header; ✏️ 改数字 only through the ? marks and ⚙ | **Keep for the playtest**: the owner found the screen crowded. Revisit if playtesters want to look back: a 「回看」 sheet with the diary and a drag bar per world in the 📈 drawer |
| Q72 | Phones and touch screens: 3D at pixel ratio ≤ 1.5 and 30 frames a second | **Keep**: about half the GPU work for a picture that moves slowly; animations keep their speed. Revisit on a real phone if the picture looks soft (try 1.75) or the motion looks choppy (try 45 fps) |
| Q73 | First phone visit: the D59 quick start waits for the three coach marks, whose last step (or 跳过) starts the game | **Keep**: the marks point at the start button, so starting before them would make step 2 point at a button that has already done its job. Later visits start at once |

---

## 15. Value-added services (built for the beta, nothing charged)

Nothing here is sold yet. Since D55 (2026-11-26) the shop is **built and switched on for the friend playtest** (`features.shop = true`, `features.shopBeta = true` in `app/src/features.ts`): every item is free, shows its planned price as "正式版 ¥X · 内测免费", and claiming it asks whether the player would pay that price. With `shop` off no shop, price or purchase prompt appears anywhere; with `shopBeta` off items unlock only with redeem codes (§14 Q53). Built: everything in 15.2 except ordering physical items and a replay video for the keepsake; every hook in 15.3 (entitlements are not yet in the move code or JSON export). Since D56 (2026-11-27) there is a **payment slot**: `features.payments` (`false`) and `startCheckout` in `shop/payment.ts`, which answers `unavailable` until a provider is registered (§14 Q55). Every place an item can be had — album (earned endings only), results, poster studio, character picker (装扮), Home (换个样子), shop and keepsake book — shows a lock chip or a "¥X 购买" button that opens **one paywall pop-up** saying payment is being connected, with the beta's free trial, a redeem code field and 以后再说; physical items say 实物定制即将开放. Never on the play screen or during a key moment, and only from a tap.

### 15.1 Rules (fixed, even if switched on)

1. **Never sold:** better odds, better results, more accuracy, more background runs, more key-moment options, the Why trace, bad-luck mode, guess editing, data export or deletion, or any ending or medal (principle 11).
2. **Medals and endings are earned only.** Money can buy a *keepsake of* something already earned, never the thing itself.
3. **The free game is complete.** Paid extras are keepsakes, decoration and support, not unlocked content.
4. **No ads, no selling data, no lead generation.**
5. **No pressure design:** no timers, no "limited offer" pop-ups, no loot boxes or random paid draws, no prompts during a key moment.

### 15.2 Reserved items

| Category | Item | What the buyer gets | Built from |
|---|---|---|---|
| Digital keepsake | 人生纪念册 Life keepsake | High-resolution poster set, life-map print file and a short replay video of one finished decision | Existing poster, life map, recorded run |
| Digital keepsake | 典藏结局卡 Collector ending card | An animated, foil-style version of an ending card already earned, with the player's line on it | Ending card art |
| Decoration | World themes | Alternative world looks (seasons pack, night city, pixel style) | SVG theme tokens (9.10) |
| Decoration | Character outfits and props | Clothes, pets and furniture that are purely cosmetic and never map to numbers | Character layer |
| Decoration | Card back designs | Alternative card-back art | Card component |
| Physical | 实体勋章 Physical medal / enamel pin | A metal pin or medal of an earned badge or ending, via print-on-demand | Badge art + a verification code |
| Physical | Printed poster or life-map print | A printed poster of a finished decision | Poster export |
| Support | 请开发者喝杯奶茶 Tip jar | A thank-you badge frame (cosmetic) | — |

**The one exception to "decoration never maps to numbers":** decorations replace how something looks, never what it shows. A themed coin pile still has the same height for the same cash.

### 15.3 Technical hooks to build now (cheap)

| Hook | Detail |
|---|---|
| Feature flag | `features.shop`; all shop UI behind it. **Built (D55):** `app/src/features.ts`, plus `shopBeta` |
| Entitlements | Local list `entitlements: { itemId, source: 'purchase' \| 'code' \| 'gift' \| 'beta', grantedAt }[]`, included in the move code and JSON export. **Built (D55):** `shop/entitlements.ts` (localStorage); move code and export not yet |
| Item catalogue | `shop/catalog.json` with `id`, `kind`, `requires` (e.g. an ending id that must be earned), `assets`; no prices in the app until switched on. **Built (D55)** with `priceCny` (shown only with `features.shop` on) |
| Theme and skin layers | World themes and character outfits as token and asset swaps, so new looks need no engine change |
| Earned-item proof | Each ending and badge stores the scenario id, seed and decision hash, so a physical medal order can be checked against a real, reproducible playthrough (the engine replays it deterministically). **Built (D55)** for endings: `shop/proof.ts`, code like `K7QM-3XPA`; badges not yet |
| Redeem codes | A "redeem code" field in Settings (hidden while off) that grants entitlements without accounts. **Built (D55)** in the shop: `shop/redeem.ts`, generator `app/scripts/make-code.ts`; also inside the paywall pop-up (D56) |
| Payment slot | One checkout call for every screen, so a real provider plugs in without touching screens. **Built (D56):** `shop/payment.ts` (`features.payments`, `registerPaymentProvider`, `startCheckout` → grants with source `purchase`), the shared pop-up `ui/shop/PaywallSheet.tsx` (`openPaywall`) and lock chips `PaidBadge` |
| Export quality | Posters and life maps render at print resolution (≥300 dpi at A4) from the start. **Built (D55)** for the keepsake book (2480×3508 px pages) |

### 15.4 Before switching on (checklist)

- Decide where payment happens (an external shop page or a payment provider) and what it requires: in mainland China, taking payments usually needs a registered business entity and website filing (ICP); to verify at the time.
- Pick a print-on-demand supplier for physical items; check costs, shipping and returns.
- Write a refund policy (e.g. 30 days for digital items).
- Re-check every item against the rules in 15.1.

---

## 16. Reserved: online features (later, groundwork now)

The game is fully local today. A server and admin tools can be added later; this section reserves the design so that adding them needs no rework. The flag `features.online` is `false` by default.

### 16.1 Rules (fixed)

1. **The calculation stays on the device.** A server stores, shares and counts, but never computes results. This keeps costs low, results reproducible (same seed, same decisions, same numbers) and the engine identical offline and online.
2. **Local-first, opt-in upload.** Nothing leaves the device unless the player chooses to sync, share or post, and each upload says what is sent.
3. **Anonymous by default.** Shared content carries no names or contact details; amounts are hidden unless the player shows them.
4. **Section 15 rules still apply:** online features never sell odds, results or medals.

### 16.2 Reserved features

| Feature | What it does | Needs |
|---|---|---|
| Accounts and cloud sync (optional) | Album, decisions and notes on every device; replaces the move code | Login (phone or email), sync API, storage |
| Real ending statistics | "只有2%的玩家走到这个结局 Only 2% of players reached this ending", shown next to the simulated "x of 100 futures" and clearly labelled as player data, not probability | Anonymous ending counts per pack and world type |
| Shared lives | Post an ending card, life map and lines to yourself anonymously; browse others' by pack; react with a few set words (as 1in8b.life's memorials) | Storage, moderation queue, report button |
| Shareable world links | A friend opens your exact worlds (amounts hidden), plays their own choices on the same luck, and compares paths and decision styles | Short-link store for the scenario JSON without notes |
| Couples / family mode | Two people play the same decision on their own phones, then see a merged comparison of choices, styles and weights | Shared session, link pairing |
| Shop backend | Payments, entitlements across devices, physical medal orders with playthrough verification (15.3) | Payment provider, order system, replay check |
| Admin tools | Edit typical values, event and key-moment cards, endings and packs without a new release; moderate shared content; see anonymous usage counts | Admin web page, content store with versions, roles |

### 16.3 Groundwork to build now (cheap)

| Hook | Detail |
|---|---|
| Permanent IDs | Every scenario, decision, ending unlock, badge and note has a UUID that never changes |
| Versioned saves | `schemaVersion`, `createdAt`, `updatedAt` on saved objects, with migration functions, so saves can sync later without conversion |
| Content as data | Packs, typical values, card copy, endings and shop catalogue are versioned data files loaded at start, never hard-coded, so admin tools can edit them later and old saves pin the version they used |
| Deterministic replay | A result is fully defined by (scenario, pack version, locale version, seed, decisions); the server can store this small record instead of results |
| Clean share payload | The share/export function can produce a version without notes, names or absolute amounts |
| Anonymous counters | Ending unlocks recorded locally as `(packId, worldTraits, endingId)` events, ready to upload as counts if statistics are switched on |

### 16.4 Before switching on (checklist)

- Hosting choice and cost; a mainland-China audience likely needs mainland hosting and website filing (ICP), to verify at the time.
- Privacy policy and consent text for each upload type; a data-deletion path.
- Moderation plan for shared lives (keyword filter, report button, review queue).
- Backups and a way to export all of a player's data.
