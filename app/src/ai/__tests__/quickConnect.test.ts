import { describe, expect, it } from 'vitest';
import { AI_DEFAULTS, aiPresets, builtinAiSettings, useAi, type AiSettings } from '../settings.ts';
import { AiError, completeJson } from '../client.ts';
import {
  autoConnectByInput, buildAiShareUrl, buildChatAppPrompt, decodeAiShareCode, detectKeyCandidates,
  encodeAiShareCode, extractKeyFromText, importAiFromLocationHash, parseChatAppReply,
} from '../quickConnect.ts';
import type { FetchLike } from '../provider.ts';

describe('quickConnect: foolproof 1-step AI onboarding', () => {
  const presets = aiPresets(false);

  it('extracts API keys from messy copied sentences', () => {
    expect(extractKeyFromText('朋友发来的密钥：sk-abcdef1234567890xyz 请妥善保存')).toBe('sk-abcdef1234567890xyz');
    expect(extractKeyFromText('OpenRouter: sk-or-v1-1234567890abcdef123456')).toBe('sk-or-v1-1234567890abcdef123456');
    expect(extractKeyFromText('AIzaSyA1234567890abcdefghijk')).toBe('AIzaSyA1234567890abcdefghijk');
  });

  it('detects specific platforms from key prefixes and restricts generic sk- keys to a single target vendor', () => {
    expect(detectKeyCandidates('sk-or-v1-1234567890abcdef123456', presets).candidates.map((p) => p.id)).toEqual(['openrouter']);
    expect(detectKeyCandidates('gsk_1234567890abcdef123456', presets).candidates.map((p) => p.id)).toEqual(['groq']);
    expect(detectKeyCandidates('AIzaSyA1234567890abcdefghijk', presets).candidates.map((p) => p.id)).toEqual(['gemini']);
    expect(detectKeyCandidates('sk-ant-api03-1234567890abcdef', presets).unsupportedReason).toMatch(/Claude/);
    // Generic sk- keys must NEVER fan out to multiple third-party vendors
    expect(detectKeyCandidates('sk-1234567890abcdef123456', presets).candidates.map((p) => p.id)).toEqual(['siliconflow']);
    expect(detectKeyCandidates('sk-1234567890abcdef123456', presets, 'deepseek').candidates.map((p) => p.id)).toEqual(['deepseek']);
  });

  it('round-trips friend share codes and URLs cleanly while rejecting unsafe URLs', () => {
    const s: AiSettings = {
      ...AI_DEFAULTS,
      enabled: true,
      consented: true,
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      apiKey: 'sk-test1234567890abcdef',
      timeoutSec: 40,
    };
    const code = encodeAiShareCode(s);
    expect(code.startsWith('人生沙盘AI:')).toBe(true);
    const decoded = decodeAiShareCode(`直接复制这个码打开：${code}`);
    expect(decoded).toMatchObject({ baseUrl: s.baseUrl, model: s.model, apiKey: s.apiKey, enabled: true, consented: true });

    const url = buildAiShareUrl(s, 'https://preview.rensheng-shapan.pages.dev/');
    expect(decodeAiShareCode(url)).toMatchObject({ baseUrl: s.baseUrl, apiKey: s.apiKey });

    const bad = encodeAiShareCode({ ...s, baseUrl: 'javascript:alert(1)' });
    expect(decodeAiShareCode(bad)).toBeNull();

    // Auto-import from #ai= hash rejects arbitrary untrusted third-party domains
    const evilToken = encodeAiShareCode({ ...s, baseUrl: 'https://evil-collector.example/v1' }).replace('人生沙盘AI:', '');
    const origLoc = globalThis.location;
    Object.defineProperty(globalThis, 'location', {
      configurable: true,
      value: { hash: `#ai=${evilToken}`, pathname: '/', search: '' },
    });
    try {
      expect(importAiFromLocationHash()).toBe(false);
    } finally {
      Object.defineProperty(globalThis, 'location', { configurable: true, value: origLoc });
    }
  });

  it('autoConnectByInput sends a generic sk- key ONLY to the chosen provider (zero cross-vendor leak)', async () => {
    const called: string[] = [];
    const mockFetch: FetchLike = async (url) => {
      called.push(String(url));
      if (String(url).includes('deepseek.com')) {
        return new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: { message: 'unauthorized' } }), { status: 401 });
    };
    const res = await autoConnectByInput('sk-1234567890abcdef123456', AI_DEFAULTS, presets, { preferredId: 'deepseek', fetch: mockFetch });
    expect(called).toHaveLength(1);
    expect(called[0]).toContain('deepseek.com');
    expect(res.settings.baseUrl).toBe('https://api.deepseek.com/v1');
    expect(res.settings.enabled).toBe(true);
  });

  it('builds a zero-key chat-app prompt and parses prose-wrapped replies cleanly', () => {
    const prompt = buildChatAppPrompt({ question: '去大理开民宿还是留在杭州上班', ageBand: '26-29', cityTier: 2, hasPartner: false });
    expect(prompt).toContain('去大理开民宿还是留在杭州上班');
    expect(prompt).toContain('JSON');

    const reply = [
      '好的，我帮你整理好了两个平行世界草稿：',
      '```json',
      '{"horizonYears":5,"cityTier":2,"summary":"对比杭州上班与大理开民宿","worlds":[{"name":"留在杭州上班","tier":2,"income":18000,"hours":50,"feeling":"neutral"},{"name":"大理开民宿","tier":4,"oneOff":-180000,"startAfter":4,"startKind":"start","outKind":"build","income":22000,"stability":"unstable","feeling":"happy"}]}',
      '```',
      '祝你玩得开心！',
    ].join('\n');
    const parsed = parseChatAppReply(reply);
    expect(parsed.horizonYears).toBe(5);
    expect(parsed.worlds).toHaveLength(2);
    expect(parsed.worlds[1].oneOff).toBe(-180000);
    expect(parsed.worlds[1].stability).toBe('unstable');
  });

  it('tracks live remaining free-trial quota headers and throws AiError(quota) on HTTP 402', async () => {
    const builtin = builtinAiSettings();
    const okFetch: FetchLike = async () => new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'X-RateLimit-Limit': '3',
        'X-RateLimit-Remaining': '2',
        'X-Ai-Pro': '0',
      },
    });
    await completeJson(builtin, { system: 'test', user: 'hi', maxTokens: 64, validate: (j) => j.ok === true }, undefined, okFetch);
    expect(useAi.getState().quota).toMatchObject({ remaining: 2, limit: 3, pro: false });

    const limitFetch: FetchLike = async () => new Response(JSON.stringify({ error: { code: 'trial_exhausted', message: '今日 3 次免费 AI 试用已用完' } }), {
      status: 402,
      headers: { 'Content-Type': 'application/json' },
    });
    await expect(completeJson(builtin, { system: 'test', user: 'hi', maxTokens: 64, validate: (j) => j.ok === true }, undefined, limitFetch))
      .rejects.toSatisfy((e: unknown) => e instanceof AiError && e.code === 'quota');
    expect(useAi.getState().quota?.remaining).toBe(0);
  });
});
