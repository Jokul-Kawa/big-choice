// Cloudflare Pages Function: same-origin OpenAI-compatible AI relay for 「人生沙盘」.
// Routes:
//   GET  /api/ai/status            → { available, needsPasscode, providerLabel, dailyLimit, remaining, pro, proDailyLimit, proPriceCny, payUrl }
//   POST /api/ai/verify-pass       → { ok, proDailyLimit, remaining, expiresAt }  (verifies paid AI Pass without burning a free trial)
//   POST /api/ai/chat/completions  → guarded relay (3 free trials/IP/day; HTTP 402 when exhausted unless paid AI Pass is supplied)
//
// Configure in Cloudflare Pages → Settings (choose EITHER option A or B for the model):
//   Option A (zero external API key, free 10k Neurons/day): Bind Cloudflare Workers AI as variable name `AI` (done in wrangler.toml)
//   Option B (external model): Set Secret `AI_API_KEY` (+ optional `AI_BASE_URL`, `AI_MODEL`)
// Quota & Paid Pass controls:
//   AI_DAILY_LIMIT      (optional)         Free trials per IP per UTC day, default 3
//   AI_PRO_DAILY_LIMIT  (optional)         Calls per day for Paid AI Pass holders, default 100
//   AI_PRO_PRICE_CNY    (optional)         Display price in CNY for the AI Pass, default 9.9
//   AI_PRO_CODES        (optional Secret)  Comma-separated static paid pass codes (e.g. "VIP2026,PRO888")
//   AI_PRO_SECRET       (optional Secret)  HMAC-SHA256 secret verifying offline-issued `RSAI-<YYYYMMDD|PERM>-<TAG>-<SIG>` codes
//   AI_PAY_URL          (optional)         Optional payment / purchase link (e.g. Afdian / checkout URL)
//   AI_PASSCODE         (optional Secret)  If set, even free trials require this short invite passcode
//   AI_LABEL            (optional)         Display label shown in UI, default 「内置体验 AI」

interface CfWorkersAi {
  run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
}

interface Env {
  AI?: CfWorkersAi;
  AI_API_KEY?: string;
  AI_BASE_URL?: string;
  AI_MODEL?: string;
  AI_PASSCODE?: string;
  AI_DAILY_LIMIT?: string;
  AI_PRO_DAILY_LIMIT?: string;
  AI_PRO_PRICE_CNY?: string;
  AI_PRO_CODES?: string;
  AI_PRO_SECRET?: string;
  AI_PAY_URL?: string;
  AI_LABEL?: string;
}

interface CfContext {
  request: Request;
  env: Env;
  params: { path?: string | string[] };
}

const DEFAULT_BASE_URL = 'https://api.siliconflow.cn/v1';
const DEFAULT_MODEL = 'Qwen/Qwen3-8B';
const DEFAULT_CF_AI_MODELS = [
  '@cf/qwen/qwen3-30b-a3b-fp8',
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/meta/llama-3.1-8b-instruct',
];
const DEFAULT_LABEL = '内置体验 AI';
const DEFAULT_DAILY_LIMIT = 3;
const DEFAULT_PRO_DAILY_LIMIT = 100;
const DEFAULT_PRO_PRICE_CNY = 9.9;
const MAX_BODY_BYTES = 24_000;
const MAX_MESSAGES = 8;
const MAX_TOTAL_CHARS = 16_000;
const MAX_VERIFY_FAILS_PER_DAY = 10;
const ALLOWED_ROLES = new Set(['system', 'user', 'assistant']);

// Isolate-local fallback rate counter + in-flight reservation map (eliminates TOCTOU concurrency bursts).
const localQuota = new Map<string, number>();
const inFlightQuota = new Map<string, number>();
const utcDayStr = () => new Date().toISOString().slice(0, 10);

function jsonRes(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function errRes(status: number, message: string, code?: string): Response {
  return jsonRes({ error: { message, ...(code ? { code } : {}) } }, status);
}

/** Constant-time string comparison to avoid timing leaks on passcodes / HMAC signatures. */
function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const len = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < len; i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

/** Only allow same-origin requests (and our own Pages preview domains; localhost only when serving locally). */
function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin');
  let reqUrl: URL;
  try {
    reqUrl = new URL(request.url);
  } catch {
    return false;
  }
  const reqIsLocal = reqUrl.hostname === 'localhost' || reqUrl.hostname === '127.0.0.1';
  if (!origin) {
    // Browsers always send Origin on POST; allow missing Origin only for read-only GET/OPTIONS or explicit same-origin fetch.
    if (request.method === 'GET' || request.method === 'OPTIONS') return true;
    return request.headers.get('Sec-Fetch-Site') === 'same-origin';
  }
  try {
    const origUrl = new URL(origin);
    if (origUrl.origin === reqUrl.origin) return true;
    const h = origUrl.hostname;
    if (h === 'rensheng-shapan.pages.dev' || h.endsWith('.rensheng-shapan.pages.dev')) return true;
    if (reqIsLocal && (h === 'localhost' || h === '127.0.0.1')) return true;
    return false;
  } catch {
    return false;
  }
}

function parseIntBound(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= min && n <= max ? Math.floor(n) : fallback;
}

function parsePrice(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 && n <= 999 ? Math.round(n * 10) / 10 : DEFAULT_PRO_PRICE_CNY;
}

function bearerToken(request: Request): string {
  const auth = request.headers.get('Authorization') ?? '';
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
}

function clientIp(request: Request): string {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() || 'unknown';
}

function todayUtcCompact(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}

async function hmacHex(secret: string, payload: string, hexLen = 12): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  const bytes = new Uint8Array(sig);
  const byteCount = Math.min(bytes.length, Math.ceil(hexLen / 2));
  let hex = '';
  for (let i = 0; i < byteCount; i++) hex += bytes[i].toString(16).padStart(2, '0');
  return hex.slice(0, hexLen).toUpperCase();
}

interface PassCheck {
  valid: boolean;
  reason?: string;
  bucketId?: string;
  expiresAt?: string;
}

/**
 * Verifies a paid AI Pass token against either:
 *   1. `env.AI_PRO_CODES` (comma-separated static unlock codes)
 *   2. `env.AI_PRO_SECRET` (HMAC-SHA256 signed `RSAI-<YYYYMMDD|PERM>-<TAG>-<SIG12>` codes; back-compat with 8-hex)
 */
async function verifyProPass(rawToken: string, env: Env): Promise<PassCheck> {
  const token = rawToken.trim().toUpperCase();
  if (!token) return { valid: false };

  // 1. Static list of paid codes in env.AI_PRO_CODES
  const staticRaw = env.AI_PRO_CODES?.trim();
  if (staticRaw) {
    for (const part of staticRaw.split(/[,;\s]+/)) {
      const code = part.trim().toUpperCase();
      if (code && safeEqual(token, code)) {
        const hash = await hmacHex(code, 'static-bucket', 12);
        return { valid: true, bucketId: `code:${hash}` };
      }
    }
  }

  // 2. Cryptographically signed pass: RSAI-<YYYYMMDD|PERM>-<TAG>-<SIG12> (back-compat with 8-hex legacy codes)
  const secret = env.AI_PRO_SECRET?.trim();
  if (secret && token.startsWith('RSAI-')) {
    const parts = token.split('-');
    if (parts.length === 4 && parts[0] === 'RSAI') {
      const [, exp, tag, sig] = parts;
      if (/^(\d{8}|PERM)$/.test(exp) && /^[A-Z0-9]{2,12}$/.test(tag) && /^[A-F0-9]{8,16}$/.test(sig)) {
        const expected = await hmacHex(secret, `RSAI-${exp}-${tag}`, sig.length);
        if (safeEqual(sig, expected)) {
          if (exp !== 'PERM' && exp < todayUtcCompact()) {
            return { valid: false, reason: '这张 AI 畅玩卡已过期，请续费或换一张新的解锁码' };
          }
          const expiresAt = exp === 'PERM' ? '长期有效' : `${exp.slice(0, 4)}-${exp.slice(4, 6)}-${exp.slice(6, 8)}`;
          return { valid: true, bucketId: `pass:${tag}`, expiresAt };
        }
      }
    }
  }

  return { valid: false };
}

async function readDailyCount(bucketKey: string, day = utcDayStr()): Promise<number> {
  const key = `${day}:${bucketKey}`;
  const cacheUrl = new Request(`https://quota.rensheng-shapan.internal/v2/${encodeURIComponent(key)}`);

  let count = localQuota.get(key) ?? 0;
  const cfCache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  if (cfCache) {
    try {
      const hit = await cfCache.match(cacheUrl);
      if (hit) {
        const cached = Number(await hit.text());
        if (Number.isFinite(cached) && cached > count) count = cached;
      }
    } catch { /* fall back to isolate memory */ }
  }
  return count;
}

function pruneLocalQuota(today: string): void {
  if (localQuota.size <= 2000) return;
  for (const k of localQuota.keys()) {
    if (!k.startsWith(`${today}:`)) localQuota.delete(k);
  }
  if (localQuota.size > 2000) {
    let drop = Math.ceil(localQuota.size * 0.25);
    for (const k of localQuota.keys()) {
      localQuota.delete(k);
      if (--drop <= 0) break;
    }
  }
}

async function writeDailyCount(bucketKey: string, next: number, day = utcDayStr()): Promise<void> {
  const key = `${day}:${bucketKey}`;
  const cacheUrl = new Request(`https://quota.rensheng-shapan.internal/v2/${encodeURIComponent(key)}`);
  const prev = localQuota.get(key) ?? 0;
  const merged = Math.max(prev, next);
  localQuota.set(key, merged);
  pruneLocalQuota(day);

  const cfCache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  if (cfCache) {
    try {
      await cfCache.put(
        cacheUrl,
        new Response(String(merged), { headers: { 'Cache-Control': 'public, max-age=86400' } }),
      );
    } catch { /* ignore cache write failures */ }
  }
}

async function consumeDailyQuota(bucketKey: string, limit: number, day = utcDayStr()): Promise<{ ok: boolean; remaining: number }> {
  const count = await readDailyCount(bucketKey, day);
  if (count >= limit) return { ok: false, remaining: 0 };
  const next = count + 1;
  await writeDailyCount(bucketKey, next, day);
  return { ok: true, remaining: Math.max(0, limit - next) };
}

function routePath(ctx: CfContext): string {
  const raw = ctx.params.path;
  if (Array.isArray(raw)) return raw.join('/');
  return raw ?? '';
}

export async function onRequest(ctx: CfContext): Promise<Response> {
  const { request, env } = ctx;
  const sub = routePath(ctx).replace(/^\/+|\/+$/g, '');

  if (!isAllowedOrigin(request)) {
    return errRes(403, '不允许从外部网站调用此接口');
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const dailyLimit = parseIntBound(env.AI_DAILY_LIMIT, DEFAULT_DAILY_LIMIT, 1, 1000);
  const proDailyLimit = parseIntBound(env.AI_PRO_DAILY_LIMIT, DEFAULT_PRO_DAILY_LIMIT, 10, 5000);
  const proPriceCny = parsePrice(env.AI_PRO_PRICE_CNY);
  const payUrl = env.AI_PAY_URL?.trim() || undefined;
  const ip = clientIp(request);
  const reqDay = utcDayStr();
  const failBucket = `verifyfail:${ip}`;

  // 1. Status probe (read-only: never consumes a trial; rate-limits invalid bearer pass probes to prevent oracle brute-force).
  if (request.method === 'GET' && (sub === '' || sub === 'status')) {
    const available = Boolean(env.AI_API_KEY?.trim() || env.AI);
    const needsPasscode = Boolean(env.AI_PASSCODE?.trim());
    const tok = bearerToken(request);
    let pass: { valid: boolean; bucketId?: string; expiresAt?: string } = { valid: false };
    if (tok) {
      const fails = await readDailyCount(failBucket, reqDay);
      if (fails < MAX_VERIFY_FAILS_PER_DAY) {
        pass = await verifyProPass(tok, env);
        if (!pass.valid && (!env.AI_PASSCODE?.trim() || !safeEqual(tok, env.AI_PASSCODE.trim()))) {
          await consumeDailyQuota(failBucket, MAX_VERIFY_FAILS_PER_DAY, reqDay);
        }
      }
    }
    const limit = pass.valid ? proDailyLimit : dailyLimit;
    const used = await readDailyCount(pass.valid ? `pro:${pass.bucketId}` : `free:${ip}`, reqDay);
    return jsonRes({
      available,
      needsPasscode,
      providerLabel: env.AI_LABEL?.trim() || DEFAULT_LABEL,
      dailyLimit,
      remaining: Math.max(0, limit - used),
      pro: pass.valid,
      expiresAt: pass.expiresAt,
      proDailyLimit,
      proPriceCny,
      ...(payUrl ? { payUrl } : {}),
    });
  }

  // 2. Paid AI Pass verification (does NOT burn a free trial; rate-limited per IP against brute force).
  if (request.method === 'POST' && sub === 'verify-pass') {
    const failKey = `${reqDay}:${failBucket}`;
    const inFlightFails = inFlightQuota.get(failKey) ?? 0;
    if ((await readDailyCount(failBucket, reqDay)) + inFlightFails >= MAX_VERIFY_FAILS_PER_DAY) {
      return errRes(429, '今日解锁码验证失败次数过多，请明天再试');
    }
    let code = bearerToken(request);
    if (!code) {
      try {
        const j = (await request.json()) as { code?: unknown };
        if (typeof j?.code === 'string') code = j.code.trim();
      } catch { /* ignore */ }
    }
    if (!code) return errRes(400, '请先输入 AI 畅玩卡解锁码');
    inFlightQuota.set(failKey, inFlightFails + 1);
    try {
      const pass = await verifyProPass(code, env);
      if (!pass.valid) {
        await consumeDailyQuota(failBucket, MAX_VERIFY_FAILS_PER_DAY, reqDay);
        const configured = Boolean(env.AI_PRO_CODES?.trim() || env.AI_PRO_SECRET?.trim());
        return errRes(
          401,
          pass.reason ?? (configured ? '解锁码不对或已失效，请核对后再试' : '付费解锁码通道暂未开启，请联系作者或使用下方自己的密钥'),
        );
      }
      const used = await readDailyCount(`pro:${pass.bucketId}`, reqDay);
      return jsonRes({
        ok: true,
        pro: true,
        proDailyLimit,
        remaining: Math.max(0, proDailyLimit - used),
        expiresAt: pass.expiresAt,
      });
    } finally {
      const rem = (inFlightQuota.get(failKey) ?? 1) - 1;
      if (rem <= 0) inFlightQuota.delete(failKey);
      else inFlightQuota.set(failKey, rem);
    }
  }

  if (request.method !== 'POST' || sub !== 'chat/completions') {
    return errRes(404, '未找到接口路径');
  }

  const apiKey = env.AI_API_KEY?.trim();
  const hasWorkersAi = Boolean(env.AI);
  if (!apiKey && !hasWorkersAi) {
    return errRes(503, '内置体验 AI 暂未开启，可直接粘贴任意平台密钥一键开启，或零密钥用手机豆包/DeepSeek 帮填');
  }

  const token = bearerToken(request);
  const passcode = env.AI_PASSCODE?.trim();
  let pass: { valid: boolean; bucketId?: string; expiresAt?: string; reason?: string } = { valid: false };
  if (token) {
    const fails = await readDailyCount(failBucket, reqDay);
    if (fails >= MAX_VERIFY_FAILS_PER_DAY) {
      return errRes(429, '今日口令/解锁码验证失败次数过多，请明天再试');
    }
    pass = await verifyProPass(token, env);
    if (!pass.valid && (!passcode || !safeEqual(token, passcode))) {
      await consumeDailyQuota(failBucket, MAX_VERIFY_FAILS_PER_DAY, reqDay);
    }
  }

  if (passcode && !pass.valid) {
    if (!token || !safeEqual(token, passcode)) {
      return errRes(401, '体验口令不对，请找朋友确认口令，或改用自己的密钥');
    }
  }

  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return errRes(413, '发送的内容太长了，请精简后再试');
  }

  let parsed: Record<string, unknown>;
  try {
    const j = JSON.parse(rawBody);
    if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('not object');
    parsed = j as Record<string, unknown>;
  } catch {
    return errRes(400, '请求格式有误');
  }

  const rawMessages = parsed.messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > MAX_MESSAGES) {
    return errRes(400, '对话消息格式有误');
  }

  const messages: Array<{ role: string; content: string }> = [];
  let totalChars = 0;
  for (const m of rawMessages) {
    if (!m || typeof m !== 'object') return errRes(400, '消息项格式有误');
    const rec = m as { role?: unknown; content?: unknown };
    if (typeof rec.role !== 'string' || !ALLOWED_ROLES.has(rec.role) || typeof rec.content !== 'string') {
      return errRes(400, '消息角色或内容无效');
    }
    totalChars += rec.content.length;
    if (totalChars > MAX_TOTAL_CHARS) return errRes(413, '发送内容超出长度限制');
    messages.push({ role: rec.role, content: rec.content });
  }

  const limit = pass.valid ? proDailyLimit : dailyLimit;
  const bucket = pass.valid ? `pro:${pass.bucketId}` : `free:${ip}`;
  const slotKey = `${reqDay}:${bucket}`;
  const usedBefore = await readDailyCount(bucket, reqDay);
  const inFlightBefore = inFlightQuota.get(slotKey) ?? 0;
  if (usedBefore + inFlightBefore >= limit) {
    if (pass.valid) {
      return errRes(429, `今天的 AI 畅玩额度（${proDailyLimit} 次）已用完，明天 08:00 自动重置`);
    }
    return errRes(
      402,
      `今日 ${dailyLimit} 次免费 AI 试用已用完，开通「AI 畅玩卡」（¥${proPriceCny}/月，每天 ${proDailyLimit} 次）即可继续，或粘贴你自己的密钥`,
      'trial_exhausted',
    );
  }

  // Reserve an in-flight slot before async LLM execution so concurrent bursts cannot bypass dailyLimit,
  // while releasing cleanly in finally so upstream 502/504 failures never burn the user's daily trial.
  inFlightQuota.set(slotKey, inFlightBefore + 1);
  const rawMax = typeof parsed.max_tokens === 'number' && Number.isFinite(parsed.max_tokens) ? parsed.max_tokens : 800;
  const maxTokens = Math.min(2400, Math.max(32, Math.round(rawMax)));
  const rawTemp = typeof parsed.temperature === 'number' && Number.isFinite(parsed.temperature) ? parsed.temperature : 0;
  const temperature = Math.min(0.8, Math.max(0, rawTemp));
  const commitQuotaHeaders = async (): Promise<Record<string, string>> => {
    const q = await consumeDailyQuota(bucket, limit, reqDay);
    return {
      'X-RateLimit-Limit': String(limit),
      'X-RateLimit-Remaining': String(q.remaining),
      'X-Ai-Pro': pass.valid ? '1' : '0',
    };
  };

  try {
    // Option A: native Cloudflare Workers AI binding (zero external API key required).
    if (!apiKey && env.AI) {
      const cfModels = Array.from(new Set(env.AI_MODEL?.trim() ? [env.AI_MODEL.trim(), ...DEFAULT_CF_AI_MODELS] : DEFAULT_CF_AI_MODELS));
      for (const cfModel of cfModels) {
        const cfMessages = /qwen3/i.test(cfModel)
          ? messages.map((m, idx) => (idx === messages.length - 1 && m.role === 'user' && !m.content.includes('/no_think')
            ? { ...m, content: `${m.content} /no_think` }
            : m))
          : messages;
        try {
          const out = (await env.AI.run(cfModel, { messages: cfMessages, max_tokens: maxTokens, temperature })) as
            | { response?: string; choices?: Array<{ message?: { content?: string; reasoning_content?: string } }> }
            | string;
          const msg = typeof out === 'object' && out ? out.choices?.[0]?.message : undefined;
          const content = typeof out === 'string'
            ? out
            : (msg?.content ?? out?.response ?? '');
          if (content) {
            return jsonRes(
              { choices: [{ message: { role: 'assistant', content } }] },
              200,
              await commitQuotaHeaders(),
            );
          }
        } catch {
          /* try next fallback model */
        }
      }
      return errRes(502, '内置免费模型当前较忙，请稍后再试');
    }

    const model = env.AI_MODEL?.trim() || DEFAULT_MODEL;
    const baseUrl = (env.AI_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');

    // Suppress slow reasoning chains on Qwen3 models if the client didn't already include /no_think.
    if (/qwen3/i.test(model)) {
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i].role === 'user') {
          if (!messages[i].content.includes('/no_think')) messages[i].content += ' /no_think';
          break;
        }
      }
    }

    const upstreamBody: Record<string, unknown> = {
      model,
      messages,
      max_tokens: maxTokens,
      temperature,
      stream: false,
    };
    const rf = parsed.response_format as { type?: unknown } | undefined;
    if (rf && typeof rf === 'object' && rf.type === 'json_object') {
      upstreamBody.response_format = { type: 'json_object' };
    }

    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 55_000);
    try {
      const upstream = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(upstreamBody),
        signal: ctl.signal,
      });
      const text = await upstream.text();
      if (!upstream.ok) {
        if (upstream.status === 429) return errRes(429, '体验通道当前较忙，请稍等几秒再试');
        if (upstream.status === 401 || upstream.status === 402 || upstream.status === 403) {
          return errRes(503, '内置体验额度暂时不可用，请展开下方「用自己的密钥」继续');
        }
        return errRes(502, `上游模型返回异常（HTTP ${upstream.status}），请稍后再试`);
      }
      return new Response(text, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...(await commitQuotaHeaders()),
        },
      });
    } catch {
      return errRes(504, '内置体验模型响应超时，请稍后再试');
    } finally {
      clearTimeout(timer);
    }
  } finally {
    const rem = (inFlightQuota.get(slotKey) ?? 1) - 1;
    if (rem <= 0) inFlightQuota.delete(slotKey);
    else inFlightQuota.set(slotKey, rem);
  }
}
