// AI providers (manual 8.4). A provider turns one chat request into the model's reply text. Everything
// above it (deadline, abort, PII scrub, JSON extraction, validation retry, fallbacks) lives in client.ts
// and is the same for every provider, so a new kind of service only has to speak its own HTTP format.
//
// Shipped: 'openai', any OpenAI-compatible /chat/completions endpoint (local llama.cpp, Ollama, DeepSeek,
// 百炼, Kimi, 智谱, 方舟, OpenAI, ...).
//
// To add another kind later (e.g. a native Anthropic Messages or Gemini API):
//   1. add its id to ProviderKind;
//   2. write an object implementing AIProvider (build the request from `req`, return the reply text,
//      throw AiError('http', ...) on a non-2xx status and AiReplyError when the body can't be read);
//   3. register it in PROVIDERS;
//   4. offer it in the settings sheet (AiSettings.kind) and add presets for it in settings.ts.
// Nothing else changes: every AI role calls completeJson(), which looks the provider up here.
import type { AiSettings } from './settings.ts';

export type ProviderKind = 'openai';
export type Msg = { role: 'system' | 'user' | 'assistant'; content: string };
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface ChatRequest {
  /** System message first, then user / assistant turns. */
  messages: Msg[];
  maxTokens: number;
  temperature: number;
  /** Ask the service for a JSON-only reply if it supports that switch. */
  jsonMode: boolean;
  signal: AbortSignal;
}
export interface ChatReply {
  text: string;
  /** Whether JSON mode is still worth asking for on the next attempt of the same call. */
  jsonMode: boolean;
  /** Live remaining quota returned by the same-origin built-in AI relay, if present. */
  remaining?: number;
  limit?: number;
  pro?: boolean;
}

export interface AIProvider {
  readonly kind: ProviderKind;
  /** Sends one request. Network and abort errors propagate as they are; the client maps them. */
  complete(s: AiSettings, req: ChatRequest, f: FetchLike): Promise<ChatReply>;
}

/** The HTTP call went through but the status was not 2xx (the client reports it as 'http'). */
export class ProviderHttpError extends Error {
  readonly status: number;
  readonly detail?: string;
  constructor(status: number, detail?: string) {
    super(detail ? `HTTP ${status}: ${detail}` : `HTTP ${status}`);
    this.status = status;
    this.detail = detail;
  }
}
/** The reply arrived but its body could not be read (the client retries it like invalid JSON). */
export class AiReplyError extends Error {}

// ---------- OpenAI-compatible ----------

function endpoint(base: string): string {
  return `${base.trim().replace(/\/+$/, '')}/chat/completions`;
}

function post(s: AiSettings, req: ChatRequest, jsonMode: boolean, f: FetchLike): Promise<Response> {
  const body: Record<string, unknown> = { model: s.model || 'default', messages: req.messages, temperature: req.temperature, max_tokens: req.maxTokens, stream: false };
  if (jsonMode) body.response_format = { type: 'json_object' };
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (s.apiKey.trim()) headers.Authorization = `Bearer ${s.apiKey.trim()}`;
  return f(endpoint(s.baseUrl), { method: 'POST', headers, body: JSON.stringify(body), signal: req.signal });
}

function contentOf(j: unknown): { text: string; hasReasoning: boolean } {
  const msg = (j as { choices?: { message?: { content?: unknown; reasoning_content?: unknown } }[] })?.choices?.[0]?.message;
  const text = typeof msg?.content === 'string' ? msg.content : '';
  const hasReasoning = typeof msg?.reasoning_content === 'string' && msg.reasoning_content.trim().length > 0;
  return { text, hasReasoning };
}

async function readErrorDetail(res: Response): Promise<string | undefined> {
  try {
    const txt = (await res.text()).trim();
    if (!txt) return undefined;
    try {
      const j = JSON.parse(txt) as { error?: { message?: unknown }; message?: unknown };
      const msg = j?.error?.message ?? j?.message;
      if (typeof msg === 'string' && msg.trim()) return msg.trim().slice(0, 120);
    } catch { /* plain text */ }
    return txt.slice(0, 120);
  } catch {
    return undefined;
  }
}

export const openAiProvider: AIProvider = {
  kind: 'openai',
  async complete(s, req, f) {
    let jsonMode = req.jsonMode;
    let res = await post(s, req, jsonMode, f);
    // Some servers reject response_format with 400 or 422; ask once more without it.
    if ((res.status === 400 || res.status === 422) && jsonMode) { jsonMode = false; res = await post(s, req, false, f); }
    if (!res.ok) throw new ProviderHttpError(res.status, await readErrorDetail(res));
    let j: unknown;
    try { j = await res.json(); } catch (e) {
      if (req.signal.aborted) throw e;
      throw new AiReplyError(e instanceof Error ? e.message : String(e));
    }
    const { text, hasReasoning } = contentOf(j);
    if (!text.trim() && hasReasoning) {
      throw new AiReplyError('模型把额度用在了思考过程里，没有输出最终答案（建议换非思考模型）');
    }
    const remHdr = res.headers?.get?.('X-RateLimit-Remaining');
    const limHdr = res.headers?.get?.('X-RateLimit-Limit');
    const proHdr = res.headers?.get?.('X-Ai-Pro');
    const remaining = remHdr !== null && remHdr !== undefined && Number.isFinite(Number(remHdr)) ? Number(remHdr) : undefined;
    const limit = limHdr !== null && limHdr !== undefined && Number.isFinite(Number(limHdr)) ? Number(limHdr) : undefined;
    const pro = proHdr === '1' ? true : proHdr === '0' ? false : undefined;
    return { text, jsonMode, remaining, limit, pro };
  },
};

// ---------- registry ----------

export const PROVIDERS: Record<ProviderKind, AIProvider> = { openai: openAiProvider };
export const PROVIDER_KINDS = Object.keys(PROVIDERS) as ProviderKind[];
export const providerFor = (s: Pick<AiSettings, 'kind'>): AIProvider => PROVIDERS[s.kind ?? 'openai'] ?? openAiProvider;
