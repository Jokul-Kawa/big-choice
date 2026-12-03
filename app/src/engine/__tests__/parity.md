# T10 external parity (manual 6.16)

Status: **partial (2026-11-19).** The manual asks for 3 bank mortgage calculators and the 个人所得税 App, 5 scenarios each, within ±¥1. No bank calculator or the tax app was run by hand yet. What is recorded below are cross-checks against monthly payments **published** in news articles and an online calculator. Each matches to the yuan or better.

Engine function: `equalPayment` in `app/src/engine/loans.ts`; the loan runtime (`newLoan` / `payMonth`) reproduces the same payment (tests T1–T5 in `money.test.ts` and `housing.test.ts`).

| # | Loan | Method | Published | Engine | Δ | Source | Status |
|---|---|---|---|---|---|---|---|
| 1 | ¥1,000,000, 30 y, 公积金 2.6% | 等额本息 | ≈¥4,003 | ¥4,003.40 | <¥1 | ThePaper / Yicai via [R-cn §5] (https://www.thepaper.cn/newsDetail_forward_32304903) | cited (rounded) |
| 2 | ¥1,000,000, 30 y, 3.05% | 等额本息 | ¥4,243 | ¥4,243.05 | <¥1 | 澎湃 Shanghai example (https://m.thepaper.cn/newsDetail_forward_28151814) | to_verify (search snippet) |
| 3 | ¥1,000,000, 30 y, 3.85% | 等额本息 | ¥4,688.08 | ¥4,688.08 | ¥0.00 | richify calculator (https://www.richify.ai/cn/tools/mortgage-calculator) | to_verify |
| 4 | 10 bp LPR cut on ¥1,000,000, 30 y (3.5% → 3.4%) | 等额本息 | "about ¥56/month less" | ¥55.64 less | <¥1 | 2025 news rule of thumb | to_verify |

## Still to do (manual test)

- 3 bank calculators (e.g. 招商银行, 建设银行, 工商银行 apps) × 5 scenarios: T1, T2, T3 (等额本金), T4 combined, and T5 repricing.
- 个人所得税 App × 5 salary scenarios (T7 sequence, bonus separate taxation, a mid-year job change).
- Record the date, app version, inputs, the app's figure and the engine's figure in this table.
