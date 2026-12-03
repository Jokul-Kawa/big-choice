# AI interface (developer notes)

How players connect their own AI, how to add a new kind of AI service, and the contract of the option enricher (选项细化). Design background: manual §8 and §13 D54. The game is fully playable with AI off; everything below is optional.

## 1. Connecting your own AI (player side)

Play screen or setup → 🤖 AI 设置:

1. Tick 开启 AI.
2. Pick a preset, or type the address yourself. A preset fills the address, the model and the deadline; everything stays editable.
3. Paste your key (cloud services only). It is stored only in this browser (`localStorage`, key `bigchoice.ai.v1`).
4. Tick 我知道了，可以发送 after reading what is sent. Then use 测试连接.

Presets (`aiPresets()` in `app/src/ai/settings.ts`). All speak the OpenAI `/chat/completions` format. **Every cloud address and model name is to verify**: none was called from the game, and model names change often.

| Preset | Base URL | Model | Key |
|---|---|---|---|
| 本机千问（开发用） | `/ai-proxy/v1` in `npm run dev`, else `http://127.0.0.1:8766/v1` | `qwen3.8-27b` | no |
| Ollama 本机 | `http://localhost:11434/v1` (to verify) | `qwen3:8b` (to verify; use the model you pulled) | no |
| 硅基流动（免费模型） (first in the list since 2026-11-27) | `https://api.siliconflow.cn/v1` | `Qwen/Qwen3-8B` (free tier, to verify) | yes |
| DeepSeek | `https://api.deepseek.com/v1` (to verify) | `deepseek-chat` (to verify) | yes |
| 阿里云百炼 / 通义千问 | `https://dashscope.aliyuncs.com/compatible-mode/v1` (to verify) | `qwen-plus` (to verify) | yes |
| Kimi（月之暗面） | `https://api.moonshot.cn/v1` (to verify) | `moonshot-v1-8k` (to verify) | yes |
| 智谱 GLM | `https://open.bigmodel.cn/api/paas/v4` (to verify) | `glm-4-flash` (to verify) | yes |
| 火山方舟 / 豆包 | `https://ark.cn-beijing.volces.com/api/v3` (to verify) | `doubao-seed-1-6-250615` (to verify; or your endpoint id) | yes |
| OpenAI | `https://api.openai.com/v1` (to verify) | `gpt-4o-mini` (to verify) | yes |

**Player tutorial (Chinese, zero-experience):** `app/public/ai-guide.html` (served as `/ai-guide.html`, linked from the top of the AI settings sheet). The `本机千问（开发用）` preset only appears in `npm run dev`.

**CORS check (2026-11-27, preflight with `Origin: https://rensheng-shapan.pages.dev`):** allowed by DeepSeek, 百炼, Kimi, 火山方舟, OpenAI, 硅基流动, OpenRouter; **智谱 GLM answers the preflight without `Access-Control-Allow-Origin`, so browsers block it** (its preset hint says so). Real calls with a key are still untested.

**CORS.** The game is a static web page, so the browser calls the AI service directly. Some services do not allow calls from a web page (no CORS headers) and the browser blocks them; 测试连接 then reports 连不上 AI 服务. Options:
- a local model (Ollama: allow the page's origin with `OLLAMA_ORIGINS`; llama.cpp through the dev proxy `/ai-proxy`, see `vite.config.ts`);
- a small proxy you run yourself that adds CORS headers and, ideally, holds the key (manual §8.4, Q5). Put its address in 接口地址.

What leaves the device is listed in the settings sheet and in manual §8.6. Phone numbers, ID numbers and email addresses are removed by pattern from every message (`scrubPii`).

## 2. Provider interface (adding a new kind of service)

`app/src/ai/provider.ts`:

```ts
interface AIProvider {
  readonly kind: ProviderKind;                       // 'openai' today
  complete(s: AiSettings, req: ChatRequest, f: FetchLike): Promise<ChatReply>;
}
interface ChatRequest { messages: Msg[]; maxTokens: number; temperature: number; jsonMode: boolean; signal: AbortSignal }
interface ChatReply { text: string; jsonMode: boolean }   // jsonMode: still worth asking for on the retry
```

A provider only speaks HTTP. Everything shared lives in `client.ts` `completeJson()`: AI-off check, one deadline for the whole call (retries included), abort, PII scrub, `/no_think` for Qwen, JSON extraction (`json.ts`), one retry with the validation error, and the error codes (`off`, `timeout`, `aborted`, `http`, `network`, `invalid`). Every AI role (reader, translators, enricher) calls `completeJson()`, which picks the provider with `providerFor(settings)`.

To add a kind (for example a native Anthropic Messages or Gemini API):

1. Add its id to `ProviderKind`.
2. Implement `AIProvider`: build the request from `req` (the first message is the system prompt), return the reply text. Throw `ProviderHttpError(status)` for a non-2xx status and `AiReplyError` when the body cannot be read; let network and abort errors propagate unchanged.
3. Register it in `PROVIDERS`.
4. Let the player choose it: `AiSettings.kind` is already stored and loaded (absent = `openai`); add a selector or presets with that `kind` in `settings.ts` / `ui/ai/AiSettings.tsx`.
5. Add a mocked-fetch test next to `src/ai/__tests__/enricher.test.ts`.

## 3. Option enricher contract (选项细化)

Files: `app/src/ai/enricher.ts` (prompt, input, validation), `app/src/lib/enrichment.ts` (apply / undo, no UI), `app/src/ui/play/EnrichSheet.tsx` (the sheet). One call per scenario, temperature 0.3, `max_tokens` = 600 + 700 × worlds, deadline = 4 × the settings deadline, between 60 and 600 s.

### Flow (reusable from any screen)

```ts
const ctx = enrichContextFor(scn, CONTENT, runs);            // guessed fields + per-world limits; ignores an earlier enrichment
const proposal = await aiEnrich(settings, ctx, signal);       // validated and clamped; bad items dropped and counted
const next = applyEnrichment(scn, pickAccepted(proposal, tickedIds), new Date().toISOString());
await useGame.getState().applyScenario(next);                // re-runs the 500 futures, decisions kept
// undo: applyScenario(removeEnrichment(scn, now))
```

A setup screen would call the same four lines after building the scenario and before `start(scn)` (or right after it).

### Input (user message, JSON)

```json
{ "sentence": "…", "pack": "job", "template": "job",
  "worlds": [{ "world": "A", "name": "留下" }, { "world": "B", "name": "去大厂" }],
  "profile": { "ageBand": "26-29", "cityTier": 2, "partner": false }, "years": 5,
  "guesses": [{ "world": "B", "ref": "rent", "label": "房租", "unit": "¥/月", "typical": 900, "min": 600, "max": 1500 }] }
```

- `guesses` lists only fields whose source is not `user` (typical table, template, derived, research default). Shared fields use `"world": "all"`. Percent fields are sent in display units (×100).
- Never sent: any amount the player typed or tapped, notes, lines to yourself, names, saves.
- The system prompt carries the block catalogue and the risk ids of the option translator (`CATALOGUE` in `translator.ts`).

### Output and every clamp (`ENRICH_LIMITS`)

| Part | Shape | Validation and clamps |
|---|---|---|
| `values` | `[{ world, ref, value, reason }]` | `ref` must be a listed guess of that world (shared ones match any world), else dropped. Not a number, duplicate or equal to the current value: dropped. Value clamped into the field's typical [min, max]; a field without a range gets ±30% of the typical value. Rounded to ¥100 (¥10 under ¥1,000), 1 unit, or 0.1% for percent fields, staying inside the range. Stored as `{ value, min, max, source: 'ai_assumed' }`, so it shows as 「AI猜的」 with the "?" tags, is still sampled per run, and stays editable. `reason` ≤ 30 characters; removed if it contains a digit or advice. Applying skips any field whose source is `user`, even if a proposal names it |
| `events` | `[{ world, title, story, kind, probPerYear, blocks }]` | At most 3 per world (extras dropped). Digits removed from `title` and `story`; title ≤ 10, story ≤ 40 characters; advice in either: dropped. `probPerYear` must be > 0, clamped to 0.01–0.25. `kind` is `boost` or else `risk`. Blocks parsed like the option translator's, clamped by `clampSimple` against that world's cash and take-home in month 1 of its current run, then by the engine's `clampCustom`; no usable block: dropped. Applied as a risk `ai_event_<n>` with its own `catalogId` (`ai:<world>:<n>`, so other events keep their luck), `maxOccurrences` 2, `cooldownMonths` 12, card title prefixed 🤖. It is part of the world, so it also runs in the 500 background futures |
| `lines` | `[{ world, text, when }]` | At most 8 per world. Advice: dropped. Digits removed; empty or longer than 24 characters: dropped. `when` ∈ `working / resting / searching / studying / building / any` (else `any`). Shown with 🤖 in some quiet months of matching state; never replaces an event, choice, bonus or first-day line |

Banned phrases (any AI text): 你应该, 建议你选, 最好的选择, "the best choice". A reply with none of `values`, `events`, `lines` as arrays is invalid and retried once.

### Storage and determinism

- `applyEnrichment(scn, accepted, now?)` is pure: same input, same scenario. It first undoes an earlier enrichment, so applying twice never stacks.
- The record lives in `Scenario.ai` (`original` worlds and savings, applied values with before/after, event risk ids, lines). It is optional, so saves need no migration; an older build would ignore the lines but still simulate the AI values and events, because those are written into the worlds.
- The engine never reads `Scenario.ai`. `removeEnrichment` restores the original worlds exactly and types in again any value the player edited after the enrichment; tests check that the 500-run results come back identical.

## 4. What the AI is never allowed to do

- Produce a result number: every money, time, mood and ending figure comes from the on-device simulation.
- Override a value the player typed or tapped (those fields are not even sent).
- Recommend an option or judge which one is better (banned phrases are stripped or the item is dropped; the prompt forbids it).
- Put numbers into story text (digits are stripped from reasons, event text and diary lines).
- Go beyond the limits above: values stay inside the typical range, events inside the custom-option limits.
- Change anything without the player's review: every item has a tick box, AI items are labelled, and 撤销 AI 细化 undoes all of them.

## 5. Tests

`app/src/ai/__tests__/enricher.test.ts` (mocked fetch, no real AI): input content, every clamp and drop, typed fields never overwritten, determinism, exact undo, AI off, provider registry and presets. `app/src/ai/__tests__/ai.test.ts` is unchanged and covers the client through the provider. An end-to-end run in Chrome with a mocked endpoint (`page.route`) produced `docs/screens/ai-enrich-review.png`. Not tested: any real model through the enricher, and every cloud preset.
