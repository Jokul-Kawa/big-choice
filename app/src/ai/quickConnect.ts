// Foolproof 1-step AI onboarding helpers:
//   1. Smart key extraction + automatic provider detection & probing (paste ANY key, no platform choice needed)
//   2. Shareable 1-tap friend AI code / link (`人生沙盘AI:...` or `#ai=...`, immediately scrubbed from URL hash)
//   3. Zero-key bridge for free mobile AI apps (豆包 / DeepSeek / Kimi / 元宝): 1-tap copy prompt → paste reply
import type { Tier } from '../content/locale-cn.ts';
import type { FetchLike } from './provider.ts';
import { pingAi } from './client.ts';
import { extractJson } from './json.ts';
import { parseCustomDraft, type AiCustomDraft, type CustomDraftInput } from './customDraft.ts';
import { aiPresets, applyPreset, BUILTIN_AI_BASE, BUILTIN_AI_MODEL, useAi, validateBaseUrl, type AiPreset, type AiSettings } from './settings.ts';

const SHARE_PREFIX = '人生沙盘AI:';
const TIER_LABEL: Record<Tier, string> = { 1: '一线（北上广深）', 2: '新一线', 3: '二线', 4: '三四线' };

/** Encodes UTF-8 string into URL-safe base64. */
function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Decodes URL-safe base64 back to UTF-8 string. */
function fromBase64Url(b64: string): string {
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/**
 * Generates a compact 1-tap share code (`人生沙盘AI:<token>`) so a tech-savvy friend can set up AI once
 * and let family/friends activate it in one paste or one link tap.
 */
export function encodeAiShareCode(s: AiSettings): string {
  const payload = {
    b: s.baseUrl.trim(),
    m: s.model.trim(),
    k: s.apiKey.trim(),
    t: Math.min(120, Math.max(10, Math.round(s.timeoutSec || 40))),
  };
  return `${SHARE_PREFIX}${toBase64Url(JSON.stringify(payload))}`;
}

/** Parses either a `人生沙盘AI:...` code or a URL containing `#ai=...`. */
export function decodeAiShareCode(raw: string, dev = false): AiSettings | null {
  const text = raw.trim();
  let token = '';
  const codeMatch = text.match(/人生沙盘AI:([A-Za-z0-9_-]{12,})/);
  if (codeMatch) token = codeMatch[1];
  else {
    const hashMatch = text.match(/#ai=([A-Za-z0-9_-]{12,})/);
    if (hashMatch) token = hashMatch[1];
  }
  if (!token) return null;
  try {
    const j = JSON.parse(fromBase64Url(token)) as { b?: unknown; m?: unknown; k?: unknown; t?: unknown };
    const baseUrl = typeof j.b === 'string' ? j.b.trim() : '';
    const model = typeof j.m === 'string' ? j.m.trim() : '';
    const apiKey = typeof j.k === 'string' ? j.k.trim() : '';
    const timeoutSec = typeof j.t === 'number' && Number.isFinite(j.t) ? Math.min(180, Math.max(10, Math.round(j.t))) : 45;
    if (!baseUrl || !model) return null;
    if (validateBaseUrl(baseUrl, dev) !== null) return null;
    return {
      enabled: true,
      kind: 'openai',
      baseUrl,
      model: baseUrl === BUILTIN_AI_BASE ? BUILTIN_AI_MODEL : model,
      apiKey,
      timeoutSec,
      consented: true,
      sessionOnly: false,
    };
  } catch {
    return null;
  }
}

/** Builds a 1-tap shareable URL with the AI config encoded in the client-only hash fragment (never sent to server). */
export function buildAiShareUrl(s: AiSettings, originHref = typeof location !== 'undefined' ? location.href.split('#')[0] : ''): string {
  const token = encodeAiShareCode(s).slice(SHARE_PREFIX.length);
  return `${originHref}#ai=${token}`;
}

/** Checks whether a baseUrl belongs to the built-in relay or a known shipped AI provider origin. */
function isTrustedHashOrigin(baseUrl: string, dev: boolean): boolean {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  if (clean === BUILTIN_AI_BASE) return true;
  if (dev && clean.startsWith('/ai-proxy')) return true;
  try {
    const targetOrigin = new URL(clean).origin;
    return aiPresets(dev).some((p) => {
      try { return new URL(p.baseUrl).origin === targetOrigin; } catch { return false; }
    });
  } catch {
    return false;
  }
}

/** Auto-imports `#ai=...` from the page hash on load (restricted to known provider origins) and scrubs it immediately. */
export function importAiFromLocationHash(): boolean {
  if (typeof location === 'undefined' || !location.hash.includes('ai=')) return false;
  const dev = import.meta.env?.DEV ?? false;
  const decoded = decodeAiShareCode(location.hash, dev);
  // Always scrub the hash right away while preserving window.history.state (e.g. { screen: 'home' }).
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* ignore */ }
  if (!decoded || !isTrustedHashOrigin(decoded.baseUrl, dev)) return false;
  useAi.getState().save(decoded);
  return true;
}

/** Extracts an API key cleanly even when the user pasted a whole sentence from WeChat or a browser. */
export function extractKeyFromText(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  // Look for well-known key token shapes first
  const patterns = [
    /\bsk-or-v1-[A-Za-z0-9_-]{16,}\b/,
    /\bsk-proj-[A-Za-z0-9_-]{16,}\b/,
    /\bsk-ant-[A-Za-z0-9_-]{16,}\b/,
    /\bsk-[A-Za-z0-9_-]{16,}\b/,
    /\bgsk_[A-Za-z0-9_-]{16,}\b/,
    /\bAIza[A-Za-z0-9_-]{20,}\b/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) return m[0];
  }
  // Fallback: if single token without spaces, treat directly as a key (e.g. Ark UUID or custom token)
  return s.includes(' ') || s.includes('\n') ? '' : s;
}

export interface KeyDetection {
  key: string;
  candidates: AiPreset[];
  unsupportedReason?: string;
}

/** Infers the exact platform or best ordered probe list from a pasted API key. */
export function detectKeyCandidates(raw: string, presets: AiPreset[], preferredId?: string): KeyDetection {
  const key = extractKeyFromText(raw);
  if (!key) return { key: '', candidates: [] };
  if (key.startsWith('sk-ant-')) {
    return { key, candidates: [], unsupportedReason: '这是 Claude（Anthropic）密钥，浏览器无法直接调用，建议改用硅基流动或 DeepSeek 密钥' };
  }
  const byId = (id: string) => presets.find((p) => p.id === id);
  const pick = (ids: string[]) => ids.map(byId).filter((p): p is AiPreset => !!p);

  if (key.startsWith('sk-or-v1-')) return { key, candidates: pick(['openrouter']) };
  if (key.startsWith('gsk_')) return { key, candidates: pick(['groq']) };
  if (key.startsWith('AIza')) return { key, candidates: pick(['gemini']) };
  if (key.startsWith('sk-proj-')) return { key, candidates: pick(['openai']) };

  // UUID-like key (Volcengine Ark)
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) {
    return { key, candidates: pick(['ark']) };
  }

  // Generic `sk-...` is shared across SiliconFlow, DeepSeek, Bailian, Kimi, OpenAI:
  // never spray a live secret key across multiple unrelated third-party vendors — probe ONLY the chosen target.
  const target = (preferredId && byId(preferredId)) || byId('siliconflow') || presets.find((p) => p.needsKey);
  return { key, candidates: target ? [target] : [] };
}

export interface AutoConnectResult {
  settings: AiSettings;
  presetLabel: string;
  ms: number;
  fromShareCode?: boolean;
}

/**
 * 1-step foolproof connect: accepts a friend's share code (`人生沙盘AI:...`), share URL, OR ANY platform's API key,
 * automatically identifies the matching platform, verifies connectivity, and returns ready-to-save settings.
 */
export async function autoConnectByInput(
  rawInput: string,
  base: AiSettings,
  presets: AiPreset[],
  opts: { preferredId?: string; dev?: boolean; signal?: AbortSignal; fetch?: FetchLike; onStep?: (label: string) => void } = {},
): Promise<AutoConnectResult> {
  // 1. Friend share code or share URL?
  const shared = decodeAiShareCode(rawInput, opts.dev);
  if (shared) {
    opts.onStep?.('正在验证好友体验码…');
    const ms = await pingAi(shared, opts.fetch, opts.signal);
    const hit = presets.find((p) => p.baseUrl === shared.baseUrl);
    return { settings: shared, presetLabel: shared.baseUrl === BUILTIN_AI_BASE ? '内置体验 AI' : (hit?.label ?? shared.model), ms, fromShareCode: true };
  }

  // 2. API key auto-detection & sequential probing
  const det = detectKeyCandidates(rawInput, presets, opts.preferredId);
  if (det.unsupportedReason) throw new Error(det.unsupportedReason);
  if (!det.key || det.candidates.length === 0) {
    throw new Error('没在粘贴内容里找到有效密钥（一般以 sk- 开头）或好友体验码');
  }

  const preset = det.candidates[0];
  if (opts.signal?.aborted) throw new Error('已取消验证');
  const shortLabel = preset.label.split('（')[0];
  opts.onStep?.(`正在验证 ${shortLabel}…`);
  const candidate: AiSettings = {
    ...applyPreset(base, preset),
    apiKey: det.key,
    timeoutSec: Math.min(preset.timeoutSec, 20),
    enabled: true,
    consented: true,
  };
  try {
    const ms = await pingAi(candidate, opts.fetch, opts.signal);
    return { settings: { ...candidate, timeoutSec: preset.timeoutSec }, presetLabel: preset.label, ms };
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    throw new Error(`「${shortLabel}」验证未通过（${detail}）。请确认上方选中的平台与密钥来源一致，或切换平台后重试`);
  }
}

// ---------- Zero-key bridge for free mobile AI apps (豆包 / DeepSeek / Kimi / 元宝) ----------

/** Builds a self-contained Chinese prompt the user can copy-paste into any free AI chat app on their phone. */
export function buildChatAppPrompt(input: CustomDraftInput): string {
  const q = input.question.trim() || '帮我对比两个人生选择';
  return [
    `我在玩「人生沙盘」，正在纠结：${q}`,
    `参考背景：${input.ageBand}岁，${TIER_LABEL[input.cityTier]}，${input.hasPartner ? '有另一半' : '单身'}。`,
    '请把这件事拆成 2 到 3 个可对比的平行世界草稿，只回复一个 JSON 代码块（不要给建议或结论）：',
    '```json',
    '{"horizonYears":5,"cityTier":2,"summary":"一句话客观概括","worlds":[{"name":"选项一(≤10字)","tier":2,"income":15000,"startAfter":0,"oneOff":0,"hours":45,"commute":35,"housing":3000,"living":3000,"stability":"normal","feeling":"neutral","note":"估算依据"},{"name":"选项二(≤10字)","tier":1,"income":22000,"startAfter":2,"startKind":"search","outKind":"rest","oneOff":-15000,"hours":55,"commute":50,"housing":5000,"living":4000,"stability":"normal","feeling":"happy","note":"估算依据"}]}',
    '```',
    '字段说明：horizonYears 只能填 3/5/10；tier 填 1(北上广深)/2(新一线)/3(二线)/4(三四线)；income 为税前月薪(元，无收入填0)；oneOff 花钱填负数；stability 填 stable/normal/unstable；feeling 填 happy/neutral/stressed。',
  ].join('\n');
}

/** Parses a pasted reply from 豆包 / DeepSeek / Kimi / 元宝 / ChatGPT into a strictly clamped AiCustomDraft. */
export function parseChatAppReply(reply: string): AiCustomDraft {
  const j = extractJson(reply);
  const draft = parseCustomDraft(j);
  return {
    ...draft,
    summary: draft.summary || '已从外部 AI 回复中自动填入参考参数（灰字均可改）',
  };
}
