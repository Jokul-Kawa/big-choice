// AI connection settings (manual 8.4, S8). Stored only on this device (localStorage / sessionStorage).
// AI is off unless the player turns it on and fills in an endpoint: the game never needs it.
import { create } from 'zustand';
import { PROVIDER_KINDS, type ProviderKind } from './provider.ts';

export interface AiSettings {
  enabled: boolean;
  /** Which HTTP format the service speaks (provider.ts). Only 'openai' (OpenAI-compatible) exists so far; absent = 'openai'. */
  kind?: ProviderKind;
  /** OpenAI-compatible base URL ending in /v1, e.g. http://127.0.0.1:8766/v1. May be relative (/ai-proxy) in dev only. */
  baseUrl: string;
  model: string;
  apiKey: string;
  /** Whole-call deadline in seconds, retries included (manual 8.5: fall back when slow). */
  timeoutSec: number;
  /** Player has seen the note on what gets sent (manual 8.6). */
  consented: boolean;
  /** When true, keep the API key in sessionStorage only so closing the tab wipes it. */
  sessionOnly?: boolean;
}

export const AI_DEFAULTS: AiSettings = { enabled: false, kind: 'openai', baseUrl: '', model: '', apiKey: '', timeoutSec: 20, consented: false, sessionOnly: false };

/**
 * Optional dev-only local llama.cpp preset. In `npm run dev` it goes through the Vite proxy path
 * /ai-proxy so the browser never needs CORS headers from a local server.
 */
export function localQwenPreset(dev: boolean): Pick<AiSettings, 'baseUrl' | 'model' | 'apiKey' | 'timeoutSec'> {
  return { baseUrl: dev ? '/ai-proxy/v1' : 'http://127.0.0.1:8766/v1', model: 'qwen3.8-27b', apiKey: '', timeoutSec: 120 };
}

export const BUILTIN_AI_BASE = '/api/ai';
export const BUILTIN_AI_MODEL = 'builtin';

export const isBuiltinAi = (s: Pick<AiSettings, 'baseUrl'>): boolean =>
  s.baseUrl.trim().replace(/\/+$/, '') === BUILTIN_AI_BASE;

export function builtinAiSettings(passcode = ''): AiSettings {
  return {
    enabled: true,
    kind: 'openai',
    baseUrl: BUILTIN_AI_BASE,
    model: BUILTIN_AI_MODEL,
    apiKey: passcode.trim(),
    timeoutSec: 45,
    consented: true,
    sessionOnly: false,
  };
}

export interface BuiltinAiStatus {
  available: boolean;
  needsPasscode: boolean;
  providerLabel: string;
  dailyLimit: number;
  remaining: number;
  pro: boolean;
  expiresAt?: string;
  proDailyLimit: number;
  proPriceCny: number;
  payUrl?: string;
  /** True when the status probe failed due to timeout or network error (distinct from server reporting unavailable). */
  probeError?: boolean;
}

const OFFLINE_BUILTIN: BuiltinAiStatus = {
  available: false,
  needsPasscode: false,
  providerLabel: '内置体验 AI',
  dailyLimit: 3,
  remaining: 0,
  pro: false,
  proDailyLimit: 100,
  proPriceCny: 9.9,
};

let cachedBuiltinStatus: BuiltinAiStatus | null = null;
let statusProbeSeq = 0;

/** Checks whether the same-origin Cloudflare Pages Function (/api/ai/status) is configured and fetches live trial quota. */
export async function fetchBuiltinAiStatus(force = false, passToken?: string): Promise<BuiltinAiStatus> {
  if (!force && cachedBuiltinStatus && passToken === undefined) return cachedBuiltinStatus;
  const mySeq = ++statusProbeSeq;
  try {
    const ctl = new AbortController();
    // 15s accommodates cold-start TLS + Cloudflare Pages Function roundtrips on slower networks.
    const timer = setTimeout(() => ctl.abort(), 15_000);
    const cur = useAi.getState().settings;
    const tok = passToken !== undefined ? passToken.trim() : (isBuiltinAi(cur) ? cur.apiKey.trim() : '');
    const headers: Record<string, string> = {};
    if (tok) headers.Authorization = `Bearer ${tok}`;
    try {
      const res = await fetch(`${BUILTIN_AI_BASE}/status`, { method: 'GET', cache: 'no-store', headers, signal: ctl.signal });
      if (!res.ok) {
        if (res.status >= 500) return { ...OFFLINE_BUILTIN, probeError: true };
        if (mySeq === statusProbeSeq) cachedBuiltinStatus = OFFLINE_BUILTIN;
        return OFFLINE_BUILTIN;
      }
      const ct = res.headers.get('content-type') ?? '';
      if (!ct.includes('application/json')) {
        if (mySeq === statusProbeSeq) cachedBuiltinStatus = OFFLINE_BUILTIN;
        return OFFLINE_BUILTIN;
      }
      const j = (await res.json()) as Partial<BuiltinAiStatus>;
      const dailyLimit = typeof j.dailyLimit === 'number' && Number.isFinite(j.dailyLimit) ? j.dailyLimit : OFFLINE_BUILTIN.dailyLimit;
      const proDailyLimit = typeof j.proDailyLimit === 'number' && Number.isFinite(j.proDailyLimit) ? j.proDailyLimit : OFFLINE_BUILTIN.proDailyLimit;
      const pro = j.pro === true;
      const status: BuiltinAiStatus = {
        available: j.available === true,
        needsPasscode: j.needsPasscode === true,
        providerLabel: typeof j.providerLabel === 'string' && j.providerLabel.trim() ? j.providerLabel.trim() : OFFLINE_BUILTIN.providerLabel,
        dailyLimit,
        remaining: typeof j.remaining === 'number' && Number.isFinite(j.remaining) ? Math.max(0, j.remaining) : (pro ? proDailyLimit : dailyLimit),
        pro,
        expiresAt: typeof j.expiresAt === 'string' ? j.expiresAt : undefined,
        proDailyLimit,
        proPriceCny: typeof j.proPriceCny === 'number' && Number.isFinite(j.proPriceCny) ? j.proPriceCny : OFFLINE_BUILTIN.proPriceCny,
        payUrl: typeof j.payUrl === 'string' && /^https?:\/\//i.test(j.payUrl.trim()) ? j.payUrl.trim() : undefined,
      };
      // Drop stale probe results so an older unauthenticated probe never downgrades a newer Pro activation.
      if (mySeq !== statusProbeSeq) return cachedBuiltinStatus ?? status;
      cachedBuiltinStatus = status;
      if (status.available) {
        useAi.getState().setQuota({
          remaining: status.remaining,
          limit: status.pro ? status.proDailyLimit : status.dailyLimit,
          pro: status.pro,
          proDailyLimit: status.proDailyLimit,
          proPriceCny: status.proPriceCny,
          expiresAt: status.expiresAt,
          payUrl: status.payUrl,
        });
      }
      return status;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { ...OFFLINE_BUILTIN, probeError: true };
  }
}

export interface VerifyPassResult {
  ok: boolean;
  message?: string;
  proDailyLimit?: number;
  remaining?: number;
  expiresAt?: string;
}

/** Verifies a Paid AI Pass unlock code via POST /api/ai/verify-pass without consuming a free trial. */
export async function verifyBuiltinAiPass(rawCode: string, signal?: AbortSignal): Promise<VerifyPassResult> {
  const code = rawCode.trim();
  if (!code) return { ok: false, message: '请先输入 AI 畅玩卡解锁码' };
  try {
    const res = await fetch(`${BUILTIN_AI_BASE}/verify-pass`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${code}` },
      body: JSON.stringify({ code }),
      signal,
    });
    const j = (await res.json()) as { ok?: boolean; error?: { message?: string }; proDailyLimit?: number; remaining?: number; expiresAt?: string };
    if (!res.ok || !j.ok) {
      return { ok: false, message: j?.error?.message || '解锁码无效或已过期，请核对后再试' };
    }
    const proDailyLimit = typeof j.proDailyLimit === 'number' ? j.proDailyLimit : 100;
    const remaining = typeof j.remaining === 'number' ? j.remaining : proDailyLimit;
    statusProbeSeq++;
    setAiExplicitOff(false);
    useAi.getState().save(builtinAiSettings(code));
    const prev = useAi.getState().quota;
    useAi.getState().setQuota({
      remaining,
      limit: proDailyLimit,
      pro: true,
      proDailyLimit,
      proPriceCny: prev?.proPriceCny ?? 9.9,
      expiresAt: j.expiresAt,
      payUrl: prev?.payUrl,
    });
    cachedBuiltinStatus = null;
    return { ok: true, proDailyLimit, remaining, expiresAt: j.expiresAt };
  } catch {
    return { ok: false, message: '网络异常，请稍后再试' };
  }
}

export interface AiPreset {
  id: string;
  /** Button text (Chinese only). */
  label: string;
  kind: ProviderKind;
  baseUrl: string;
  model: string;
  timeoutSec: number;
  /** Cloud services need the player's own key; local servers don't. */
  needsKey: boolean;
  /** Shown as a primary 2-step card in the simplified AI sheet. */
  featured?: boolean;
  /** Short 1-line mobile-friendly description on the card. */
  shortDesc?: string;
  /** Direct link to the provider's API-key creation page. */
  keyUrl?: string;
  /** One plain line under the buttons once picked. */
  hint: string;
}

/**
 * Common services that speak the OpenAI format. Picking one fills the address, model and deadline; the
 * player can still edit everything. The cloud URLs and model names are from the services' public docs
 * and have NOT been tested from this game (to verify); model names change often.
 */
export function aiPresets(dev: boolean): AiPreset[] {
  const q = localQwenPreset(dev);
  const list: AiPreset[] = [
    { id: 'siliconflow', label: '硅基流动（免费模型）', kind: 'openai', baseUrl: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen3-8B', timeoutSec: 60, needsKey: true,
      featured: true, shortDesc: '新手首选 · 手机号注册有免费模型', keyUrl: 'https://cloud.siliconflow.cn/account/ak',
      hint: '新手首选：手机号注册，Qwen3-8B 这类模型免费用。想更聪明可以把模型换成平台上的付费模型。' },
    { id: 'deepseek', label: 'DeepSeek', kind: 'openai', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', timeoutSec: 40, needsKey: true,
      featured: true, shortDesc: '理解力最好 · 几分钱玩一局', keyUrl: 'https://platform.deepseek.com/api_keys',
      hint: '更聪明，按用量花几分钱；需要在 DeepSeek 开放平台申请密钥，可能要先充值。' },
    { id: 'bailian', label: '阿里云百炼 / 通义千问', kind: 'openai', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', timeoutSec: 40, needsKey: true,
      featured: true, shortDesc: '新用户有免费额度', keyUrl: 'https://bailian.console.aliyun.com/?apiKey=1#/api-key',
      hint: '用百炼控制台的密钥（需要阿里云实名认证，新用户有免费额度）。' },
    { id: 'kimi', label: 'Kimi（月之暗面）', kind: 'openai', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k', timeoutSec: 40, needsKey: true,
      keyUrl: 'https://platform.moonshot.cn/console/api-keys',
      hint: '需要在月之暗面开放平台申请密钥。' },
    { id: 'ark', label: '火山方舟 / 豆包', kind: 'openai', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', model: 'doubao-seed-1-6-250615', timeoutSec: 40, needsKey: true,
      keyUrl: 'https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey',
      hint: '模型名填方舟控制台里你开通的模型或接入点 ID。' },
    { id: 'zhipu', label: '智谱 GLM（仅自建代理）', kind: 'openai', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash', timeoutSec: 40, needsKey: true,
      hint: '注意：智谱目前不允许网页直接调用，浏览器直连会显示「连不上」，建议优先选硅基流动或 DeepSeek。' },
    { id: 'openai', label: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', timeoutSec: 40, needsKey: true,
      hint: '需要 OpenAI 的密钥；国内网络可能连不上。' },
    { id: 'openrouter', label: 'OpenRouter', kind: 'openai', baseUrl: 'https://openrouter.ai/api/v1', model: 'deepseek/deepseek-chat', timeoutSec: 45, needsKey: true,
      keyUrl: 'https://openrouter.ai/keys',
      hint: '聚合平台，支持以 sk-or-v1- 开头的密钥自动识别。' },
    { id: 'groq', label: 'Groq', kind: 'openai', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.1-8b-instant', timeoutSec: 30, needsKey: true,
      hint: '高速推理平台，支持以 gsk_ 开头的密钥自动识别。' },
    { id: 'gemini', label: 'Google Gemini', kind: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.0-flash', timeoutSec: 40, needsKey: true,
      hint: '支持以 AIza 开头的密钥自动识别（需可访问 Google 网络）。' },
    { id: 'ollama', label: 'Ollama 本机', kind: 'openai', baseUrl: 'http://localhost:11434/v1', model: 'qwen3:8b', timeoutSec: 120, needsKey: false,
      hint: '先在电脑上装好 Ollama 并下载模型；模型名换成你下载的那个。网页直连需要给本机服务开启跨域允许。' },
  ];
  // The developer's own local model makes no sense on the public site.
  return dev ? [{ id: 'local-qwen', label: '本机千问（开发用）', kind: 'openai', ...q, needsKey: false, shortDesc: '本地开发模型，不出网', hint: '开发用的本机模型，很慢但不出网。' }, ...list] : list;
}

function originOf(url: string): string | null {
  try { return new URL(url.trim()).origin; } catch { return null; }
}

/**
 * Validates the configured endpoint URL. Allows the same-origin built-in Cloudflare relay (/api/ai),
 * dev-only /ai-proxy, and explicit https:// (or local http://) endpoints.
 */
export function validateBaseUrl(raw: string, dev = false): string | null {
  const u = raw.trim();
  if (!u) return '请先填接口地址';
  if (u === BUILTIN_AI_BASE || u === `${BUILTIN_AI_BASE}/`) return null;
  if (u.startsWith('/ai-proxy')) return dev ? null : '这个本地代理地址只在开发模式下可用，请填写完整的 https:// 接口地址';
  let parsed: URL;
  try { parsed = new URL(u); } catch { return '接口地址格式不对，请以 https:// 开头（例如 https://api.deepseek.com/v1）'; }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '接口地址只支持 https:// 或本机 http://';
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]';
  const onHttpsPage = typeof globalThis.location !== 'undefined' && globalThis.location?.protocol === 'https:';
  if (parsed.protocol === 'http:' && !isLocal && onHttpsPage) return '当前是加密网页，远程接口必须使用 https://（避免密钥明文传输或被浏览器拦截）';
  return null;
}

/**
 * Applies a preset. Keeps the existing API key ONLY when switching within the same service origin
 * (or filling in a blank endpoint); clears it across different providers so a key is never sent to another vendor.
 */
export const applyPreset = (s: AiSettings, p: AiPreset): AiSettings => {
  const prevOrigin = originOf(s.baseUrl);
  const nextOrigin = originOf(p.baseUrl);
  const keepKey = p.needsKey && (!prevOrigin || prevOrigin === nextOrigin);
  return { ...s, kind: p.kind, baseUrl: p.baseUrl, model: p.model, timeoutSec: p.timeoutSec, apiKey: keepKey ? s.apiKey : '' };
};

const KEY = 'bigchoice.ai.v1';
const SESSION_KEY = 'bigchoice.ai.key.session';
const OFF_KEY = 'bigchoice.ai.explicitOff.v1';

export function setAiExplicitOff(off: boolean): void {
  try {
    if (off) globalThis.localStorage?.setItem(OFF_KEY, '1');
    else globalThis.localStorage?.removeItem(OFF_KEY);
  } catch { /* ignore */ }
}

function isAiExplicitOff(): boolean {
  try { return globalThis.localStorage?.getItem(OFF_KEY) === '1'; } catch { return false; }
}

/**
 * Zero-step auto-activation: when the deployment has built-in free AI configured (without passcode),
 * automatically enable it on first visit unless the user already configured or explicitly turned off AI.
 */
let autoInitPromise: Promise<boolean> | null = null;
let autoInitDone = false;
export function autoEnableBuiltinAi(): Promise<boolean> {
  if (autoInitDone) return Promise.resolve(false);
  if (autoInitPromise) return autoInitPromise;
  autoInitPromise = (async () => {
    const status = await fetchBuiltinAiStatus();
    if (status.probeError) {
      autoInitPromise = null;
      return false;
    }
    autoInitDone = true;
    const cur = useAi.getState().settings;
    if (aiReady(cur) || cur.baseUrl.trim() || isAiExplicitOff()) return false;
    if (!status.available || status.needsPasscode) return false;
    useAi.getState().save(builtinAiSettings());
    return true;
  })();
  return autoInitPromise;
}

export function loadAiSettings(): AiSettings {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return { ...AI_DEFAULTS };
    const j = JSON.parse(raw) as Partial<AiSettings>;
    const sessionOnly = j.sessionOnly === true;
    const apiKey = sessionOnly
      ? (globalThis.sessionStorage?.getItem(SESSION_KEY) ?? '')
      : (typeof j.apiKey === 'string' ? j.apiKey : '');
    return {
      enabled: j.enabled === true,
      kind: PROVIDER_KINDS.includes(j.kind as ProviderKind) ? (j.kind as ProviderKind) : 'openai', // saves before 2026-11-26 have no kind
      baseUrl: typeof j.baseUrl === 'string' ? j.baseUrl : '',
      model: typeof j.model === 'string' ? j.model : '',
      apiKey,
      timeoutSec: typeof j.timeoutSec === 'number' && j.timeoutSec >= 3 && j.timeoutSec <= 600 ? j.timeoutSec : AI_DEFAULTS.timeoutSec,
      consented: j.consented === true,
      sessionOnly,
    };
  } catch {
    return { ...AI_DEFAULTS };
  }
}

function saveAiSettings(s: AiSettings): void {
  try {
    if (s.sessionOnly) {
      globalThis.sessionStorage?.setItem(SESSION_KEY, s.apiKey);
      globalThis.localStorage?.setItem(KEY, JSON.stringify({ ...s, apiKey: '' }));
    } else {
      globalThis.sessionStorage?.removeItem(SESSION_KEY);
      globalThis.localStorage?.setItem(KEY, JSON.stringify(s));
    }
  } catch { /* private mode: settings last for this visit */ }
}

/** AI is usable only when switched on, endpoint is valid, model is filled in and the player has seen the privacy note. */
export const aiReady = (s: AiSettings): boolean =>
  s.enabled && s.consented && validateBaseUrl(s.baseUrl, import.meta.env?.DEV ?? false) === null && s.model.trim() !== '';

export interface BuiltinQuota {
  remaining: number;
  limit: number;
  pro: boolean;
  proDailyLimit: number;
  proPriceCny: number;
  expiresAt?: string;
  payUrl?: string;
}

interface AiStore {
  settings: AiSettings;
  quota: BuiltinQuota | null;
  save: (s: AiSettings) => void;
  setQuota: (q: BuiltinQuota | null) => void;
}
export const useAi = create<AiStore>((set) => ({
  settings: loadAiSettings(),
  quota: null,
  save: (settings) => { saveAiSettings(settings); set({ settings }); },
  setQuota: (quota) => set({ quota }),
}));
