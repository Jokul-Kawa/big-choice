# 人生沙盘 · Web App (`app/`)

React 19 + TypeScript + Vite 8 + Zustand + Three.js (`@react-three/fiber`) + Web Worker simulation engine for **人生沙盘 (Major Decision Simulator)**.

Master design manual: [`../docs/product-manual-v2.md`](../docs/product-manual-v2.md) · Project guide: [`../CLAUDE.md`](../CLAUDE.md)

## Quick Start

```bash
cd app
npm install
npm run dev
```

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite dev server (HMR) |
| `npm run typecheck` | Strict TypeScript check (`tsc -b --noEmit`) across `src/`, `dev/`, `scripts/`, `vite.config.ts` |
| `npm run lint` | Run `oxlint` across the workspace |
| `npm test` | Run all Vitest test suites (`fileParallelism: false` in `vite.config.ts` for stable engine perf benchmarks) |
| `npm run build` | Type-check and build production bundle to `dist/` |
| `npm run preview` | Preview the built `dist/` bundle locally |
| `npm run deploy` | Build and deploy to Cloudflare Pages (`rensheng-shapan`, pinned `wrangler@4.40.0` so mainland China access is not routed to `workers.dev`) |

Run a single test file or test case:

```bash
npx vitest run src/engine/__tests__/engine.test.ts -t "T13"
```

## Optional Local Tools & Built-in AI Relay

- **Built-in Cloudflare AI Relay (`functions/api/ai/[[path]].ts`)**: deploys automatically with `npm run deploy`. Configure these variables in Cloudflare Pages → Settings → Environment variables (or `npx wrangler@4.40.0 pages secret put <NAME> --project-name rensheng-shapan`) to enable **1-step built-in AI** for players:
  - `AI_API_KEY` (Secret, required): upstream API key (e.g. SiliconFlow or DeepSeek)
  - `AI_BASE_URL` (optional): upstream base URL, defaults to `https://api.siliconflow.cn/v1`
  - `AI_MODEL` (optional): upstream model name, defaults to `Qwen/Qwen3-8B`
  - `AI_PASSCODE` (Secret, optional): short friend passcode required to unlock built-in AI
  - `AI_DAILY_LIMIT` (optional): per-IP daily free trial quota, defaults to `3`
  - `AI_PRO_SECRET` / `AI_PRO_CODES` (Secret, optional): HMAC secret or static pass codes for paid AI Pass holders (`AI_PRO_DAILY_LIMIT` defaults to `100`)
- **Local AI dev proxy**: set `AI_PROXY_TARGET=http://127.0.0.1:8080` before `npm run dev` to proxy `/ai-proxy/*` requests during development.
- **Beta redeem codes**: `node scripts/make-code.ts <itemId> [count]` (Node 24 runs `.ts` directly; uses `node:crypto` CSPRNG).
- **Visual dev harnesses** (open under `npm run dev`):
  - `/dev/world-harness.html` — 3D diorama states & themes
  - `/dev/char-harness.html` — character presets & outfits
  - `/dev/card-harness.html` — key-moment cards & poster layouts

## Feature Flags

Configured in [`src/features.ts`](./src/features.ts):

- `shop`: enable/disable the 小铺 shop & cosmetics surface (when `false`, cosmetics and shop entrypoints are gated off)
- `shopBeta`: free friend-beta mode (price-intent survey + WeChat feedback copy)
- `payments`: external/real checkout toggle (currently `false`)
- `online`: reserved future cloud/share flag (currently `false`)
