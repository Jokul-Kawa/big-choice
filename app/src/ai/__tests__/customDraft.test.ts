import { describe, expect, it, vi } from 'vitest';
import { aiDraftCustom, parseCustomDraft } from '../customDraft.ts';
import { BUILTIN_AI_BASE, aiPresets, builtinAiSettings, isBuiltinAi, validateBaseUrl } from '../settings.ts';
import { AiError, completeJson } from '../client.ts';

describe('parseCustomDraft', () => {
  it('parses valid 2-3 world drafts and clamps out-of-range numbers', () => {
    const d = parseCustomDraft({
      horizonYears: 10,
      cityTier: 1,
      summary: '对比留守成都与去上海陪对象',
      worlds: [
        { name: '留在成都', tier: 2, income: 12000, hours: 45, commute: 30, feeling: 'neutral', note: '维持现有节奏' },
        { name: '去上海陪对象', tier: 1, income: 999_999, hours: 150, oneOff: -99_000_000, startAfter: 60, startKind: 'search', outKind: 'rest', stability: 'unstable', feeling: 'happy', note: '搬家过渡期' },
      ],
    });
    expect(d.horizonYears).toBe(10);
    expect(d.cityTier).toBe(1);
    expect(d.summary).toBe('对比留守成都与去上海陪对象');
    expect(d.worlds).toHaveLength(2);
    expect(d.worlds[1].income).toBe(200_000);
    expect(d.worlds[1].hours).toBe(90);
    expect(d.worlds[1].oneOff).toBe(-5_000_000);
    expect(d.worlds[1].startAfter).toBe(36);
    expect(d.worlds[1].stability).toBe('unstable');
  });

  it('strips advice phrases from summary and notes', () => {
    const d = parseCustomDraft({
      summary: '建议你选去上海，这是最好的选择',
      worlds: [
        { name: '留在成都', income: 10000, note: '你应该留在这里' },
        { name: '去上海', income: 18000, note: '一线收入和房租更高' },
      ],
    });
    expect(d.summary).toBeUndefined();
    expect(d.worlds[0].notes?.income).toBe('AI按你的描述估算，可随时修改');
    expect(d.worlds[1].notes?.income).toContain('一线收入和房租更高');
  });

  it('rejects fewer than 2 valid worlds', () => {
    expect(() => parseCustomDraft({ worlds: [{ name: '只有一个' }] })).toThrow();
  });
});

describe('built-in relay & simplified presets', () => {
  it('allows same-origin /api/ai in both dev and prod', () => {
    expect(validateBaseUrl(BUILTIN_AI_BASE, false)).toBeNull();
    expect(validateBaseUrl(BUILTIN_AI_BASE, true)).toBeNull();
    expect(validateBaseUrl('/api/other', false)).not.toBeNull();
    expect(isBuiltinAi(builtinAiSettings('2026'))).toBe(true);
  });

  it('exposes featured presets with direct key links', () => {
    const featured = aiPresets(false).filter((p) => p.featured);
    expect(featured.length).toBeGreaterThanOrEqual(3);
    expect(featured.every((p) => p.keyUrl?.startsWith('https://'))).toBe(true);
  });

  it('surfaces built-in proxy Chinese error detail cleanly', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: { message: '体验口令不对，请找朋友确认' } }), { status: 401 }));
    await expect(
      completeJson(builtinAiSettings('wrong'), { system: 's', user: 'u', maxTokens: 64, validate: (j) => j }, undefined, fetchMock),
    ).rejects.toMatchObject({ code: 'http', message: '体验口令不对，请找朋友确认' } satisfies Partial<AiError>);
  });

  it('runs aiDraftCustom end-to-end against mocked fetch', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        horizonYears: 5,
        summary: '对比留守和跨城发展',
        worlds: [{ name: '留在成都', income: 12000 }, { name: '去上海', tier: 1, income: 20000, oneOff: -15000 }],
      }) } }],
    }), { status: 200 }));
    const res = await aiDraftCustom(builtinAiSettings(), { question: '去上海还是留成都', ageBand: '26-29', cityTier: 2, hasPartner: true }, undefined, fetchMock);
    expect(res.worlds).toHaveLength(2);
    expect(res.worlds[1].tier).toBe(1);
    expect(res.worlds[1].oneOff).toBe(-15000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/ai/chat/completions');
  });
});
