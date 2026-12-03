# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Major Decision Simulator (人生沙盘): a **private hobby project**. It is a web game where the player types one sentence about a big choice. Each option becomes a small animated "world" that lives out the next years month by month and pauses at key moments for the player to choose. The game ends with collectible endings and an honest "x of 100 futures" comparison. The audience is ages 18–45 in mainland China (CNY), and the UI is **Chinese only**: no English glosses after labels (e.g. "留下", not "留下 Stay"; user request 2026-11-19). Technical terms like AI or PNG are fine.

**Authoritative manual: `docs/product-manual-v2.md`** (`docs/HANDOFF-2026-11-19.html` is a historical Nov 19 snapshot). **Current stage (2026-12-01): all three packs plus a custom-decision builder with eight templates are playable (home: fixed 3×4 grid of 12 cards, 2×6 on phones, D43); the play and results screens were reworked after the user's first playtest (manual D38–D42: separate world timelines merged on one axis in the results, colour-coded area tiles, 抗风险 instead of 安全, plain-words endings, turning points). 2026-11-24: world look switched to 微缩模型 (D45); 13 highlight scenes play at big moments (D46, `app/src/ui/world/highlights/`); the world picture keeps one size in every state and highlights play inside their own world's picture (D49). 2026-11-26: modern look is the default (`?look=classic` for the old one), refined people from one shared builder (`world/figure.ts`), all 13 scenes redone, results as a side-by-side table, per-world ✏️ 改数字 panel, nothing starts before 开始推演 (D50). Later 2026-11-26: common-sense pass (no pay while resting, self-paid 社保 in gaps, pro-rated bonuses, rent until moving in; D51), richer 3D city diorama (`world3d/kit.ts`, D52), play screen fits the window with the key-moment card sliding up inside its world (D53). Bring-your-own-AI: provider interface + service presets, and an opt-in 🤖 让 AI 细化选项 that proposes clamped guesses, option-specific events and diary lines for the player to review (D54, `docs/ai-interface.md`); untested against a real model. Shop 小铺 for the friend beta (D55, `features.ts` `shop`/`shopBeta`): keepsakes, 4 themes / 4 outfits / 3 card backs (`ui/world/themes.ts`, `figure.ts` OUTFITS, `ui/cardbacks.css`), physical-interest + proof codes, tip intent, fake-door 即将推出 cards; all free, each claim asks "would you pay ¥X", feedback is copied for WeChat (no server). 2026-11-27: payment slot (D56): `features.payments` off, `shop/payment.ts` provider stub, one paywall pop-up (`ui/shop/PaywallSheet.tsx`, `openPaywall(id)`) behind every 🔒 lock (album medals of earned endings, results keepsake/poster, outfits in the character picker, 换个样子 on Home, shop buttons); never on the play screen. Player AI tutorial `app/public/ai-guide.html`. D57 even sizes (fixed key-moment card footprint), D58 text fits each world (`content/situation.ts`, `content/copyFit.test.ts`, review `docs/copy-review.html`), D59 quick start (pre-answered setup, remembered answers, one tap to play). D60 phone play screen (one world at a time); D61 phone rework: shared clock with a decision queue on phones (desktop keeps separate clocks), chip row instead of tiles, coach marks, lighter 3D on phones. D62 (2026-12-01) full audit remediation: engine bug fixes & ~41% simulation speedup (Phase 3 now ≤300 ms), pack/parser/bad-luck fixes, AI URL/key/PII hardening, shop flag sealing & WeChat/mobile long-press PNG export modal, 3D GPU-leak/context-loss fixes & route/scene lazy code-splitting, strict TypeScript. Published at https://rensheng-shapan.pages.dev (Cloudflare Pages project `rensheng-shapan`, first deploy 2026-11-30). Update: `npm run deploy` in app/ (pinned wrangler 4.40.0: newer wrangler sends Pages to workers.dev, which is blocked in mainland China). Phase 1 friend playtest not done.** Job, study (考研/考公/直接工作, 3 worlds) and housing (租房 vs 买房) packs, 3D worlds (three.js, SVG fallback), 4 characters, AI client (off by default; local Qwen preset), "My own way", planned events, bad-luck mode, rewind/branch, posters. Git repo on `main`; parallel agent work happens in `.claude/worktrees/` (git-ignored) and is merged into `main`. Not yet done: the richer job-pack storyline (see `research_notes/1in8b_playthrough_2026-11-19.md`), pack-specific 3D scenery, a real-Qwen test, real-phone confirmation of D61/D62 speed & WeChat image save, the 5-friend playtest, and owner calls on Q20 & Q28.

## Commands (run in `app/`)

- `npm test`: all tests (Vitest: engine, content, state, AI, shop, poster/UI). One file: `npx vitest run src/engine/__tests__/engine.test.ts`. One test: add `-t "T13"`.
- `npm run typecheck` (`tsc -b --noEmit`, strict mode covering `src/`, `dev/`, `scripts/`, `vite.config.ts`) and `npm run lint` (oxlint).
- `npm run dev` / `npm run build`: the game. Test files run one at a time (`fileParallelism: false` in `vite.config.ts`) so the speed tests are stable.
- Ad-hoc scripts: Node 24 runs `.ts` directly (`node script.ts`); on Windows, import project files via `file:///D:/...` URLs.

## Code layout

- `app/src/engine/`: pure TS, no DOM. Modules:
  - `rng.ts`: counter-based randomness `hash(seed, stream, index)`
  - `math.ts`, `tax.ts`, `loans.ts`, `exams.ts`, `housing.ts`, `badluck.ts`
  - `blocks.ts`: auto-style rules, custom-option limits, preview tags
  - `sim.ts`: one world, one run, the monthly loop of manual §6.3 (with compiled world templates). Ensemble mode or player-path mode, which may stop at a pending key moment.
  - `endings.ts`
  - `ensemble.ts`: 500 runs, bands, typical run, scores, regret, luck vs choices, style readout, world preview
  - tests in `__tests__/`, numbered after manual §6.16 (plus `regression.test.ts`, `housing.test.ts`, `study.test.ts`, `perf.test.ts`, `badluck.test.ts`)
- `app/src/content/`: `locale-cn.ts` (locale parameters and the typical-values table with status and notes), `badluck.ts`, `copy.ts`, `diary.ts`, `situation.ts`, and `packs/{job,study,housing,custom}.ts` + `*Sentence.ts` parsers. Keep these plain data (no functions in the data objects) so they can become editable data files (manual §16.3).
- `app/src/worker/`: Web Worker simulation bridge (`engine.worker.ts`, `client.ts` with request coalescing & Transferables).
- `app/src/state/`, `app/src/lib/`, `app/src/ai/`, `app/src/shop/`, `app/src/ui/`: Zustand store, IndexedDB persistence/debrief/branches, optional OpenAI-compatible AI layer, friend-beta shop/entitlements, and lazy-loaded screens + 3D diorama/highlights.
- `research_notes/typical_values_cn.md`: sources for the typical values. Most are extrapolations, labelled as such.
- Path mode is replayed from t = 0 every time a decision is added; the UI loops "simulate → pending key moment → add decision → simulate".
- Key-moment decisions are keyed by `(keyMomentId, occurrence)`. Option randomness uses the stream `km:<id>:<option>`, so branches only differ where choices differ (test T12).

## Which file is authoritative

- `docs/product-manual-v2.md`: **the master design document (v2.0, 2026-11-18)**. Read it before designing or coding anything. Key places:
  - §4.3 phases (Phase 1 = playable core with the Job pack)
  - §5 screens
  - §6 the engine contract; new mechanics are in §6.17–6.22
  - §7 decision packs
  - §13 changes from v1.0
  - §14 open questions, each with a recommended default
- `docs/product-manual.md` (v1.0) and `docs/product-spec.md` (v0.1): superseded; keep them unchanged for reference. v1.0 was written as a China startup plan. Its compliance (备案/登记/ICP), pricing and marketing parts **do not apply**.
- `prototype/sand-table.html`: self-contained visual prototype (two isometric SVG worlds, synced timeline, gauges, event cards, ending posters). Open it by double-clicking. Its simulation is a simplified **v0.1-style model** (36 months, one seeded run per world, hard-coded `WORLDS`). It has no key moments, Monte Carlo or CN tax. `simulate()` is DOM-free and exported via `module.exports`, so it can be run from Node.
- `reports/…md` and `research_notes/Decision simulation market research/*.md`: research. The manual cites the notes as `[R-games]`, `[R-sims]`, `[R-plan]`, `[R-ai]` and `[R-cn]` (mapping in manual §0). Keep this citation style.

## Decisions agreed with the user (don't reopen unless asked)

- Shared core plus **decision packs** added one at a time: Job change → 考研/考公/直接工作 (3 worlds) → Rent vs buy, plus a custom fallback.
- **One-sentence start:** the AI extracts only values the player stated, each backed by a verified quote. There are at most 3 tap questions, one of them the style. All other values come from a fixed **typical-values table**, never from the AI. Guesses show as "?" tags with a realness meter.
- **Key moments ("Level B"):** 3–6 pauses per world with 2–3 fixed options, "✏️ My own way" and "Let it decide". Background futures use automatic choices by **style** (Cautious / Balanced / Bold), so "x of 100 futures" describes the option, not the play. Results split the player's score into **luck vs choices**.
- **Player-written options and planned events** are translated by the AI into **effect blocks with hard limits**. The engine clamps them and the player confirms. Custom options never enter the background runs; planned events do.
- **Visuals:** cosy flat isometric worlds drawn in code (SVG), with a character whose face shows mood, funny card copy, side stats (发量指数), endings with rarity in an album, and posters. Every visual maps to an engine number (manual §9.2).
- **Platform:** a mobile-friendly static web page; React + TS + Vite, Zustand, hand-written SVG + Three.js (R3F), IndexedDB, and the engine in a Web Worker. The game must be fully playable with AI off.
- **Paid extras are controlled by feature flags** (manual §15, `app/src/features.ts`: currently `shop: true, shopBeta: true, payments: false` for the free friend beta; set `shop: false` to hide all shop/cosmetic surfaces completely). Any future paid extras are keepsakes, decoration, physical medals of *earned* badges and tips only. Never sell odds, results, accuracy, options or unearned medals.
- **Online features are reserved for later** (manual §16, flag `features.online = false`). Build the groundwork now: permanent UUIDs, versioned saves with timestamps, and packs, values and card text as data files. A future server only stores and shares; the calculation always stays on the device.
- **AI:** any OpenAI-compatible endpoint (or a local OpenAI-compatible server on `http://127.0.0.1:8766` for development). The AI never produces a result number.

## Engine essentials (manual §6)

- `/engine` is pure TypeScript and deterministic for (seed, scenario, localeVersion, player decisions).
- 500 runs per world with **common random numbers**: run *i* of every world shares the same random streams. An option's own randomness uses the stream `keyMomentId:optionId`, so changing a choice never shifts unrelated luck.
- The monthly step order (§6.3) is part of the contract. Planned events, then risk rolls, then key moments all come before money flows.
- Every input carries a `source` (`user` / `ai_assumed` / `typical_table` / `template` / `derived` / `research_default`). Locale data lives in `locales/cn.json` with per-field status (`cited` / `to_verify` / `assumption`). Never present an assumption as cited.
- Engine deviations from v1.0, already recorded in the manual: counter-based RNG (§6.9 note), Wealth scale `S = horizonYears × 12 × ref gross` (§6.10), mood thresholds −5 (§6.13.1).
- Tests: §6.16 T1–T10 (tax, mortgages, hazards, invariants, to ±¥0.01) and T11–T16 (auto parity, branch isolation, luck+choices identity, block limits, rarity, pause cap). Performance target: 500 runs × 3 worlds × 120 months in ≤300 ms in a Web Worker.

## Document conventions

- Docs are in English. Chinese domain terms (个税, 公积金, 考研, …) stay inline.
- "(to verify)" marks an unconfirmed fact, "(to research)" a value we don't have yet, and "Assumption" a modelling default chosen by us.
- Engine text carried over from v1.0 says MVP / V1 / V2. Read MVP as Phases 1–3 and V1 / V2 as "Later".
- Keep section numbers stable (cross-references like "6.18", "D9", "Q3"). Record substantive changes in §13 and unresolved choices in §14 with a recommended default.
