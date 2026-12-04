// AI chat client (manual 8.4). The HTTP format comes from the provider (provider.ts); this file holds what
// every provider shares: one deadline per call (retries included), abortable, temperature 0 by default, JSON only. Invalid output is retried once with the validation error, then the
// caller falls back to the no-AI path (8.5). Only the player's own text is ever sent (8.6).
import { aiReady, isBuiltinAi, useAi, type AiSettings } from './settings.ts';
import { extractJson } from './json.ts';
import { AiReplyError, ProviderHttpError, providerFor, type FetchLike, type Msg } from './provider.ts';

export type AiErrorCode = 'off' | 'timeout' | 'aborted' | 'http' | 'quota' | 'network' | 'invalid';
export class AiError extends Error {
  readonly code: AiErrorCode;
  constructor(code: AiErrorCode, message: string) { super(message); this.code = code; }
}
/** Thrown by a validator when the JSON parses but doesn't fit the schema. */
export class AiValidationError extends Error {}

const ERR_TEXT: Record<AiErrorCode, string> = {
  off: 'AI 没有开启',
  timeout: 'AI 半天没响应，超时了',
  aborted: '已取消',
  http: 'AI 服务出错了',
  quota: '今日免费试用次数已用完',
  network: '连不上 AI 服务',
  invalid: 'AI 这次回复格式乱了，再试一次吧',
};
export const aiErrorText = (e: unknown): string => {
  if (!(e instanceof AiError)) return String(e);
  if (e.code === 'aborted' || e.code === 'invalid' || !e.message) return ERR_TEXT[e.code];
  if (e.code === 'http' || e.code === 'network' || e.code === 'quota') return e.message;
  return `${ERR_TEXT[e.code]}（${e.message}）`;
};

/** Removes phone numbers, landlines, ID-card numbers, bank-card numbers and emails before anything is sent (8.6). */
export function scrubPii(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[邮箱]')
    .replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, '[证件号]')
    .replace(/(?<!\d)[1-9]\d{5}\d{6}\d{3}(?!\d)/g, '[证件号]')
    .replace(/(?<!\d)\d{16,19}(?!\d)/g, '[卡号]')
    .replace(/(?<!\d)(\+?86[-\s]?)?1[3-9]\d[-\s]?\d{4}[-\s]?\d{4}(?!\d)/g, '[电话]')
    .replace(/(?<!\d)0\d{2,3}[-\s]\d{7,8}(?!\d)/g, '[电话]');
}

/** Qwen3 models think before answering unless told not to; "/no_think" is their soft switch (avoid polluting Qwen2 / qwen-plus). */
export const wantsNoThink = (model: string): boolean => /qwen3/i.test(model);

const CRISIS_GUARD = /自杀|轻生|不想活|活不下去|结束生命|自残|割腕|跳楼/;

function friendlyHttpError(e: ProviderHttpError, s: AiSettings): string {
  if (isBuiltinAi(s) && e.detail) return e.detail;
  if (e.status === 401 || e.status === 403) return '密钥不对或没有权限，请检查一下';
  if (e.status === 402) return '这个 AI 账号余额不足了，请充值或换个免费模型试试';
  if (e.status === 404) return '接口地址或模型名填错了，请核对设置';
  if (e.status === 429) return '点太快或免费额度用完了，过会儿再试';
  return e.message;
}

function friendlyNetworkError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/failed to fetch|load failed|networkerror/i.test(msg)) return '连不上网，或者这个平台不支持在浏览器里直接访问';
  return msg;
}

export interface JsonCall<T> {
  system: string;
  /** The player's own text (or, for the option enricher, the coarse summary of 8.6). It is scrubbed before sending. */
  user: string;
  maxTokens: number;
  validate: (json: Record<string, unknown>) => T;
  /** Default 0 (reader and translators, 8.2). */
  temperature?: number;
  /** Whole-call deadline override in seconds (default: the settings' deadline). */
  timeoutSec?: number;
}

/**
 * Sends one system + user message pair and returns validated JSON. The HTTP format comes from the
 * provider (provider.ts); the deadline, abort, scrub and retry rules here are the same for every provider.
 * Throws AiError; the caller keeps the no-AI path ready.
 */
export async function completeJson<T>(s: AiSettings, call: JsonCall<T>, outer?: AbortSignal, f: FetchLike = (u, i) => fetch(u, i)): Promise<T> {
  if (!aiReady(s)) throw new AiError('off', '');
  if (outer?.aborted) throw new AiError('aborted', '');
  if (CRISIS_GUARD.test(call.user)) throw new AiError('aborted', '');
  const provider = providerFor(s);
  const timeoutSec = call.timeoutSec ?? s.timeoutSec;
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctl.abort(); }, timeoutSec * 1000);
  const onOuter = () => ctl.abort();
  outer?.addEventListener('abort', onOuter);

  const user = scrubPii(call.user) + (wantsNoThink(s.model) ? ' /no_think' : '');
  const messages: Msg[] = [{ role: 'system', content: call.system }, { role: 'user', content: user }];
  let jsonMode = true;
  const stopped = (): AiError | null =>
    timedOut ? new AiError('timeout', `等了 ${timeoutSec} 秒`) : ctl.signal.aborted ? new AiError('aborted', '') : null;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      let reply = '';
      let problem: unknown;
      try {
        const r = await provider.complete(s, { messages, maxTokens: call.maxTokens, temperature: call.temperature ?? 0, jsonMode, signal: ctl.signal }, f);
        jsonMode = r.jsonMode;
        reply = r.text;
        if (isBuiltinAi(s) && r.remaining !== undefined) {
          const prev = useAi.getState().quota;
          useAi.getState().setQuota({
            remaining: r.remaining,
            limit: r.limit ?? prev?.limit ?? 3,
            pro: r.pro ?? prev?.pro ?? false,
            proDailyLimit: prev?.proDailyLimit ?? 100,
            proPriceCny: prev?.proPriceCny ?? 9.9,
            expiresAt: prev?.expiresAt,
            payUrl: prev?.payUrl,
          });
        }
      } catch (e) {
        if (e instanceof ProviderHttpError) {
          if (isBuiltinAi(s) && (e.status === 402 || (e.status === 429 && useAi.getState().quota?.pro))) {
            const prev = useAi.getState().quota;
            const isProLimit = e.status === 429;
            useAi.getState().setQuota({
              remaining: 0,
              limit: prev?.limit ?? (isProLimit ? 100 : 3),
              pro: prev?.pro ?? isProLimit,
              proDailyLimit: prev?.proDailyLimit ?? 100,
              proPriceCny: prev?.proPriceCny ?? 9.9,
              expiresAt: prev?.expiresAt,
              payUrl: prev?.payUrl,
            });
            throw new AiError('quota', friendlyHttpError(e, s));
          }
          throw new AiError('http', friendlyHttpError(e, s));
        }
        const stop = stopped();
        if (stop) throw stop;
        if (!(e instanceof AiReplyError)) throw new AiError('network', friendlyNetworkError(e));
        problem = e;
      }
      if (problem === undefined) {
        try {
          return call.validate(extractJson(reply));
        } catch (e) {
          const stop = stopped();
          if (stop) throw stop;
          problem = e;
        }
      }
      const why = problem instanceof Error ? problem.message : String(problem);
      if (attempt === 1) throw new AiError('invalid', why);
      messages.push({ role: 'assistant', content: reply.slice(0, 2000) });
      messages.push({ role: 'user', content: `上面的输出无效：${why}。只输出一个符合要求的 JSON 对象，不要别的文字。` });
    }
    throw new AiError('invalid', '');
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onOuter);
  }
}

/** "Test connection" in settings: a small request that leaves enough headroom for thinking models (e.g. Qwen3 / Doubao). */
export async function pingAi(s: AiSettings, f?: FetchLike, signal?: AbortSignal): Promise<number> {
  const t0 = Date.now();
  await completeJson({ ...s, enabled: true, consented: true }, {
    system: '只输出 JSON：{"ok":true}', user: 'ping', maxTokens: 256,
    validate: (j) => { if (j.ok !== true) throw new AiValidationError('这个模型没按要求回复，可能不太兼容'); return true; },
  }, signal, f);
  return Date.now() - t0;
}
