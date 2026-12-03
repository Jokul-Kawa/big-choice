// Option enricher (manual 8.1, D54) and the provider layer (8.4): validation and clamping of every part of
// the AI's answer, player-typed values never overwritten, applyEnrichment determinism and exact undo,
// AI off, and the request that leaves the device. No real AI: fetch is mocked.
import { describe, expect, it, vi } from 'vitest';
import { linYue, CONTENT } from '../../engine/__tests__/fixtures.ts';
import { runEnsemble } from '../../engine/ensemble.ts';
import type { Scenario } from '../../engine/types.ts';
import { aiEnrich, buildEnrichContext, enrichUserMessage, ENRICH_LIMITS, parseEnrichment, type EnrichContext } from '../enricher.ts';
import { AI_RISK_PREFIX, applyEnrichment, enrichContextFor, pickAccepted, removeEnrichment } from '../../lib/enrichment.ts';
import { allGuessRefs, getGuess, setGuess } from '../../lib/guesses.ts';
import { completeJson } from '../client.ts';
import { aiPresets, applyPreset, AI_DEFAULTS, type AiSettings } from '../settings.ts';
import { openAiProvider, providerFor, PROVIDERS } from '../provider.ts';
import { buildStory } from '../../ui/play/story.ts';
import { simulatePath } from '../../engine/ensemble.ts';

const on: AiSettings = { enabled: true, baseUrl: 'http://mock/v1', model: 'some-model', apiKey: 'k', timeoutSec: 5, consented: true };
const reply = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
const views = [{ cash: 100000, takeHome: 15000 }, { cash: 100000, takeHome: 18000 }];
const ctxOf = (scn: Scenario = linYue()): EnrichContext => buildEnrichContext(scn, views);
const guessId = (ctx: EnrichContext, key: string, wi: number | null) => ctx.guesses.find((g) => g.input.key === key && g.ref.worldIndex === wi);

/** A model answer with good and bad items in every part. */
function messyAnswer() {
  return {
    values: [
      { world: 'B', ref: 'rent', value: 999999, reason: '离公司近的房子贵一些' }, // above the range → clamped to max
      { world: 'A', ref: 'living', value: 1, reason: '你应该省钱' }, // below the range → min; advice reason removed
      { world: 'B', ref: 'gross', value: 50000, reason: '大厂工资高' }, // typed by the player → dropped
      { world: 'B', ref: 'bonusMonths', value: 3 }, // unknown ref → dropped
      { world: 'A', ref: 'raise', value: 'x' }, // not a number → dropped
      { world: 'B', ref: 'rent', value: 4000 }, // duplicate → dropped
      { world: 'A', ref: 'savings', value: 120000, reason: '同龄人常见水平' }, // the player tapped the savings band → dropped
    ],
    events: [
      { world: 'B', title: '项目被砍了需要重新找方向哈', story: '业务调整，组里3个项目停了', kind: 'risk', probPerYear: 0.9, blocks: [{ kind: 'mood', value: -9 }] },
      { world: 'B', title: '大客户', story: '', kind: 'boost', probPerYear: 0.1, blocks: [{ kind: 'cash', value: 99999999 }] },
      { world: 'B', title: '期权兑现', story: '', kind: 'boost', probPerYear: 0.05, blocks: [{ kind: 'cash', value: 10000 }] },
      { world: 'B', title: '第四件', story: '', kind: 'risk', probPerYear: 0.1, blocks: [{ kind: 'mood', value: -1 }] }, // 4th in B → dropped
      { world: 'A', title: '最好的选择', story: '', kind: 'boost', probPerYear: 0.1, blocks: [{ kind: 'mood', value: 1 }] }, // banned
      { world: 'A', title: '没效果', story: '', kind: 'risk', probPerYear: 0.1, blocks: [{ kind: 'teleport', value: 1 }] }, // no usable block
      { world: 'Z', title: '外星', story: '', kind: 'risk', probPerYear: 0.1, blocks: [{ kind: 'mood', value: 1 }] }, // unknown world
      { world: 'A', title: '零概率', story: '', kind: 'risk', probPerYear: 0, blocks: [{ kind: 'mood', value: 1 }] },
    ],
    lines: [
      { world: 'A', text: '工位上的绿萝又长高了', when: 'working' },
      { world: 'A', text: '工资涨了3000块好开心', when: 'working' }, // digits stripped
      { world: 'A', text: '建议你选这个，稳', when: 'any' }, // banned
      { world: 'A', text: '这是一句非常非常非常非常非常非常非常长的日记超过了限制', when: 'any' }, // too long
      { world: 'A', text: '下雨天', when: 'flying' }, // unknown when → any
      ...Array.from({ length: 9 }, (_, i) => ({ world: 'B', text: `大厂日记第${'一二三四五六七八九'[i]}句`, when: 'working' })), // 9 → 8 kept
    ],
  };
}

describe('enricher input', () => {
  it('lists only guessed values, never player-typed ones, and no typed amounts', () => {
    const ctx = ctxOf();
    const keys = ctx.guesses.map((g) => `${g.ref.worldIndex}:${g.input.key}`);
    expect(keys).not.toContain('1:gross');
    expect(keys).not.toContain('0:hours');
    expect(keys).toContain('1:rent');
    expect(keys).not.toContain('null:savings'); // the savings band was tapped by the player
    const msg = enrichUserMessage(ctx);
    expect(msg).not.toMatch(/24000|30000/); // the player's typed salaries
    expect(msg).not.toMatch(/林|Lin/);
    const j = JSON.parse(msg);
    expect(Object.keys(j).sort()).toEqual(['guesses', 'pack', 'profile', 'sentence', 'template', 'worlds', 'years']);
    expect(j.profile).toEqual({ ageBand: '26-29', cityTier: 2, partner: false });
  });
  it('fields without a range get ±30% of the typical value', () => {
    const scn = linYue();
    scn.options[0].employment!.monthsPerYear = { value: 13, source: 'typical_table' };
    const g = guessId(buildEnrichContext(scn, views), 'mpy', 0)!;
    expect(g.min).toBeCloseTo(13 * 0.7);
    expect(g.max).toBeCloseTo(13 * 1.3);
  });
});

describe('enricher validation and clamping', () => {
  const ctx = ctxOf();
  const r = parseEnrichment(messyAnswer(), ctx);

  it('clamps values into the typical range and never touches typed fields', () => {
    const rentB = guessId(ctx, 'rent', 1)!;
    const v = r.values.find((x) => x.guess.id === rentB.id)!;
    expect(v.value).toBeLessThanOrEqual(rentB.max);
    expect(v.value).toBeGreaterThanOrEqual(rentB.max - 100); // rounded to ¥100 inside the range
    expect(v.clamped).toBe(true);
    const liv = r.values.find((x) => x.guess.input.key === 'living')!;
    expect(liv.value).toBeGreaterThanOrEqual(guessId(ctx, 'living', 0)!.min);
    expect(liv.reason).toBe(''); // advice removed
    expect(r.values.some((x) => x.guess.input.key === 'gross')).toBe(false);
    expect(r.values.map((x) => x.guess.input.key).sort()).toEqual(['living', 'rent']);
  });
  it('caps events: per world, probability, blocks, text length, digits, advice', () => {
    expect(r.events.filter((e) => e.worldIndex === 1)).toHaveLength(ENRICH_LIMITS.eventsPerWorld);
    expect(r.events.filter((e) => e.worldIndex === 0)).toHaveLength(0);
    const cut = r.events[0];
    expect(cut.probPerYear).toBe(ENRICH_LIMITS.eventProbMax);
    expect([...cut.title].length).toBeLessThanOrEqual(ENRICH_LIMITS.eventTitleChars);
    expect(cut.story).not.toMatch(/\d/);
    expect(cut.blocks[0]).toMatchObject({ kind: 'mood', value: -3 }); // mood limit −3..3
    expect(cut.notes.join()).toMatch(/25%/);
    const big = r.events[1];
    expect(big.blocks[0].value).toBeLessThanOrEqual(3 * views[1].takeHome); // cash income ≤ 3 months take-home
    expect(big.effects).toHaveLength(1);
  });
  it('lines: digits stripped, advice and long lines dropped, at most 8 per world', () => {
    const a = r.lines.filter((l) => l.worldIndex === 0).map((l) => l.text);
    expect(a).toEqual(['工位上的绿萝又长高了', '工资涨了块好开心', '下雨天']);
    expect(r.lines.find((l) => l.text === '下雨天')!.when).toBe('any');
    expect(r.lines.filter((l) => l.worldIndex === 1)).toHaveLength(ENRICH_LIMITS.linesPerWorld);
    for (const l of r.lines) expect(l.text).not.toMatch(/[0-9]/);
  });
  it('counts every dropped item and never fails on bad items', () => {
    // values: gross, bonusMonths, raise 'x', duplicate rent, savings = 5; events: 4th, banned, no block, world Z, p=0 = 5;
    // lines: banned, too long, 9th B line = 3
    expect(r.dropped).toHaveLength(13);
  });
  it('a reply with none of the three parts is invalid (the client retries)', () => {
    expect(() => parseEnrichment({ answer: 'hi' }, ctx)).toThrow();
    expect(parseEnrichment({ values: [] }, ctx)).toMatchObject({ values: [], events: [], lines: [] });
  });
});

describe('applyEnrichment', () => {
  const scn = linYue();
  const ctx = ctxOf(scn);
  const r = parseEnrichment(messyAnswer(), ctx);
  const all = pickAccepted(r, new Set([...r.values, ...r.events, ...r.lines].map((x) => x.id)));

  it('writes AI values as ai_assumed guesses, adds events as risks, keeps typed values', () => {
    const next = applyEnrichment(scn, all);
    const rent = getGuess(next, allGuessRefs(next).find((g) => g.input.key === 'rent' && g.worldIndex === 1)!)!;
    expect(rent.source).toBe('ai_assumed');
    expect(rent.min).toBeDefined(); // the range stays, so it is still sampled
    expect(next.options[1].employment!.grossMonthly).toEqual(scn.options[1].employment!.grossMonthly);
    const ai = next.options[1].risks.filter((x) => x.id.startsWith(AI_RISK_PREFIX));
    expect(ai).toHaveLength(3);
    expect(ai[0].probPerYear.value).toBeLessThanOrEqual(ENRICH_LIMITS.eventProbMax);
    expect(ai[0].card.title.startsWith('🤖')).toBe(true);
    expect(next.ai!.lines.length).toBe(r.lines.length);
    expect(scn.ai).toBeUndefined(); // input untouched
  });
  it('never overwrites a field the player typed, even if a proposal is forged', () => {
    const forged = { ...all, values: [{ ...all.values[0], guess: { ...all.values[0].guess, ref: allGuessRefs(scn).find((g) => g.input.key === 'gross' && g.worldIndex === 1)!, input: { ...all.values[0].guess.input, key: 'gross' } } }] };
    const next = applyEnrichment(scn, forged);
    expect(next.options[1].employment!.grossMonthly.value).toBe(30000);
  });
  it('is deterministic: same input, same scenario, same results', () => {
    const a = applyEnrichment(scn, all, '2026-11-26T00:00:00Z');
    const b = applyEnrichment(scn, all, '2026-11-26T00:00:00Z');
    expect(a).toEqual(b);
    const ea = runEnsemble(a, CONTENT, 'balanced', 60), eb = runEnsemble(b, CONTENT, 'balanced', 60);
    expect(ea.worlds.map((w) => w.summaries.map((s) => s.endLnw))).toEqual(eb.worlds.map((w) => w.summaries.map((s) => s.endLnw)));
  });
  it('changes the futures, and undo brings back the original scenario and results exactly', () => {
    const next = applyEnrichment(scn, all);
    const back = removeEnrichment(next);
    expect(back).toEqual(scn);
    const e0 = runEnsemble(scn, CONTENT, 'balanced', 60), e1 = runEnsemble(next, CONTENT, 'balanced', 60), e2 = runEnsemble(back, CONTENT, 'balanced', 60);
    const lnw = (e: typeof e0) => e.worlds.map((w) => w.summaries.map((s) => s.endLnw));
    expect(lnw(e1)).not.toEqual(lnw(e0));
    expect(lnw(e2)).toEqual(lnw(e0));
  });
  it('undo keeps values the player typed after the enrichment; re-applying does not stack', () => {
    const next = applyEnrichment(scn, all);
    const ref = allGuessRefs(next).find((g) => g.input.key === 'rent' && g.worldIndex === 1)!;
    const edited = setGuess(next, ref, 3333, next.updatedAt);
    const back = removeEnrichment(edited);
    expect(getGuess(back, ref)).toMatchObject({ value: 3333, source: 'user' });
    expect(back.options[1].risks.some((x) => x.id.startsWith(AI_RISK_PREFIX))).toBe(false);
    const twice = applyEnrichment(applyEnrichment(scn, all), all);
    expect(twice.options[1].risks.filter((x) => x.id.startsWith(AI_RISK_PREFIX))).toHaveLength(3);
    expect(twice).toEqual(applyEnrichment(scn, all));
  });
  it('nothing accepted → the scenario is unchanged', () => {
    expect(applyEnrichment(scn, pickAccepted(r, new Set()))).toEqual(scn);
  });
  it('AI diary lines show up in quiet months, marked, without changing the other lines', () => {
    const next = applyEnrichment(scn, all);
    const p0 = simulatePath(scn, CONTENT, 0, 0, []);
    const plain = buildStory(p0.months, p0.applied, 0);
    const withAi = buildStory(p0.months, p0.applied, 0, true, next.ai!.lines.filter((l) => l.worldIndex === 0));
    const aiLines = withAi.filter((l) => l?.ai);
    expect(aiLines.length).toBeGreaterThan(0);
    withAi.forEach((l, i) => { if (!l?.ai && plain[i]) expect(l).toEqual(plain[i]); });
  });
  it('enrichContextFor works on an already enriched scenario (estimates start from the typical values again)', () => {
    const next = applyEnrichment(scn, all);
    const c = enrichContextFor(next, CONTENT, [0, 0]);
    expect(c.guesses.every((g) => g.current.source !== 'ai_assumed')).toBe(true);
    expect(c.views[0].takeHome).toBeGreaterThan(0);
  });
});

describe('enricher call and providers', () => {
  it('goes through the provider with the enricher prompt, a longer deadline and the scrubbed message', async () => {
    const f = vi.fn(async () => reply(JSON.stringify({ values: [], events: [], lines: [{ world: 'A', text: '好天气', when: 'any' }] })));
    const scn = linYue({ sentence: '要不要跳去大厂 13812345678' });
    const r = await completeJsonSpy(scn, f);
    expect(r.lines).toHaveLength(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://mock/v1/chat/completions');
    const body = JSON.parse(String(init.body));
    expect(body.messages[0].content).toMatch(/选项细化/);
    expect(body.messages[1].content).toMatch(/\[电话\]/);
    expect(body.temperature).toBe(0.3);
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer k');
  });
  it('AI off: nothing is sent and the call fails with "off"', async () => {
    const f = vi.fn();
    await expect(aiEnrich({ ...on, enabled: false }, ctxOf(), undefined)).rejects.toMatchObject({ code: 'off' });
    await expect(completeJson(AI_DEFAULTS, { system: '', user: '', maxTokens: 1, validate: (j) => j }, undefined, f)).rejects.toMatchObject({ code: 'off' });
    expect(f).not.toHaveBeenCalled();
  });
  it('the registry has the OpenAI-compatible provider as the default', () => {
    expect(providerFor({})).toBe(openAiProvider);
    expect(providerFor({ kind: 'openai' })).toBe(PROVIDERS.openai);
  });
  it('presets fill address and model, keep key only within the same service origin, and clear across providers or local ones', () => {
    const ps = aiPresets(false);
    expect(ps.map((p) => p.id)).toEqual(['siliconflow', 'deepseek', 'bailian', 'kimi', 'ark', 'zhipu', 'openai', 'openrouter', 'groq', 'gemini', 'ollama']);
    expect(aiPresets(true)[0].id).toBe('local-qwen'); // the developer's local model only in dev
    for (const p of ps) expect(p.baseUrl).toMatch(/^https?:\/\//);
    // Switching from a different origin clears the key so it is never leaked to another provider.
    const dsFromOther = applyPreset({ ...on, apiKey: 'secret' }, ps.find((p) => p.id === 'deepseek')!);
    expect(dsFromOther).toMatchObject({ baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', apiKey: '', enabled: true });
    // Switching within the same origin (or from a blank URL) keeps the key.
    const dsSame = applyPreset({ ...on, baseUrl: 'https://api.deepseek.com/v1', apiKey: 'secret' }, ps.find((p) => p.id === 'deepseek')!);
    expect(dsSame.apiKey).toBe('secret');
    expect(applyPreset({ ...on, baseUrl: '', apiKey: 'secret' }, ps.find((p) => p.id === 'deepseek')!).apiKey).toBe('secret');
    expect(applyPreset({ ...on, apiKey: 'secret' }, ps.find((p) => p.id === 'ollama')!).apiKey).toBe('');
  });
});

/** aiEnrich with an injected fetch (the public aiEnrich uses the global fetch). */
async function completeJsonSpy(scn: Scenario, f: (u: string, i: RequestInit) => Promise<Response>) {
  const real = globalThis.fetch;
  globalThis.fetch = f as typeof fetch;
  try { return await aiEnrich(on, ctxOf(scn)); } finally { globalThis.fetch = real; }
}
