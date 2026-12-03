// AI layer: JSON robustness, quote verification, merge with the rule reader, translator parsing,
// block clamping against the engine's custom limits, and the client's retry / timeout / abort.
import { describe, expect, it, vi } from 'vitest';
import { AiJsonError, extractJson, stripThinking } from '../json.ts';
import { mergeReadings, parseReading, quoteNumbers, verifyStated } from '../reader.ts';
import { parsePlanTranslation, parseTranslation } from '../translator.ts';
import { AiError, completeJson, scrubPii } from '../client.ts';
import type { AiSettings } from '../settings.ts';
import { readJobSentence } from '../../content/packs/jobSentence.ts';
import { clampSimple, engineClamp, parsePlanMonth, toEffects } from '../../lib/customBlocks.ts';
import { clampCustom, type StateView } from '../../engine/blocks.ts';

describe('extractJson', () => {
  it('plain JSON', () => expect(extractJson('{"a":1}')).toEqual({ a: 1 }));
  it('strips a closed <think> block', () => expect(extractJson('<think>先想想 {"no":1}</think>\n{"a":2}')).toEqual({ a: 2 }));
  it('strips an unclosed <think> before the JSON', () => expect(extractJson('<think>嗯……\n{"a":3}')).toEqual({ a: 3 }));
  it('handles a lone closing tag', () => expect(extractJson('思考内容</think>{"a":4}')).toEqual({ a: 4 }));
  it('extra prose around the object', () => expect(extractJson('好的，结果如下：\n{"a":{"b":"x}y"}}\n希望有帮助！')).toEqual({ a: { b: 'x}y' } }));
  it('code fences', () => expect(extractJson('```json\n{"a":5}\n```')).toEqual({ a: 5 }));
  it('trailing commas and smart quotes (preserving Chinese quotes inside strings)', () => {
    expect(extractJson('{“a”: [1,2,], }')).toEqual({ a: [1, 2] });
    expect(extractJson('{"story": "老板说“干得不错”",}')).toEqual({ story: '老板说“干得不错”' });
    expect(extractJson('<think>先思考\n  {\n    "a": 9\n  }')).toEqual({ a: 9 });
    expect(extractJson('好的 {示例：{"ok": true}')).toEqual({ ok: true });
  });
  it('throws on no object', () => {
    expect(() => extractJson('抱歉，我无法回答')).toThrow(AiJsonError);
    expect(() => extractJson('[1,2]')).toThrow(AiJsonError);
    expect(() => extractJson('{"a": ')).toThrow(AiJsonError);
  });
  it('stripThinking leaves normal text alone', () => expect(stripThinking('abc')).toBe('abc'));
});

describe('quote verification', () => {
  const s = '杭州的offer月薪2万，现在月薪1.5万，通勤来回2小时，工资多25%';
  it('reads Arabic and Chinese numbers', () => {
    expect(quoteNumbers('月薪一万五')).toContain(15000);
    expect(quoteNumbers('涨两成')).toContain(2);
    expect(quoteNumbers('月薪1.5万')).toContain(1.5);
    expect(quoteNumbers('每周五十五个小时')).toContain(55);
  });
  it('accepts a literal quote that supports the value', () => {
    expect(verifyStated(s, { field: 'grossMonthly', value: 20000, quote: 'offer月薪2万' })).toBeNull();
    expect(verifyStated(s, { field: 'grossMonthly', value: 15000, quote: '月薪1.5万' })).toBeNull();
    expect(verifyStated(s, { field: 'commuteMinutesOneWay', value: 60, quote: '通勤来回2小时' })).toBeNull();
    expect(verifyStated(s, { field: 'grossRatio', value: 1.25, quote: '工资多25%' })).toBeNull();
    expect(verifyStated('现在996太累', { field: 'workHoursPerWeek', value: 72, quote: '996' })).toBeNull();
  });
  it('drops quotes that are not a literal substring', () => {
    expect(verifyStated(s, { field: 'grossMonthly', value: 20000, quote: '月薪两万' })).toMatch(/不在原句/);
    expect(verifyStated(s, { field: 'grossMonthly', value: 20000, quote: '月薪2万 ' })).toMatch(/不在原句/);
    expect(verifyStated(s, { field: 'grossMonthly', value: 20000, quote: '' })).toMatch(/没有引用/);
  });
  it('drops values the quote does not support', () => {
    expect(verifyStated(s, { field: 'grossMonthly', value: 25000, quote: 'offer月薪2万' })).toMatch(/读不出/);
    expect(verifyStated(s, { field: 'workHoursPerWeek', value: 55, quote: '杭州的offer' })).toMatch(/读不出/);
    expect(verifyStated(s, { field: 'commuteMinutesOneWay', value: 999, quote: '通勤来回2小时' })).toMatch(/不合理/);
    // Unrelated numbers like age or work years cannot validate salary or commute.
    expect(verifyStated('现在28岁，工作3年，想去大厂', { field: 'grossMonthly', value: 28000, quote: '28岁' })).toMatch(/读不出/);
    expect(verifyStated('现在28岁，工作3年，想去大厂', { field: 'commuteMinutesOneWay', value: 90, quote: '工作3年' })).toMatch(/读不出/);
    expect(quoteNumbers('月薪一点五万')).toContain(15000);
    expect(quoteNumbers('通勤零分钟')).toContain(0);
  });
  it('parseReading keeps only verified items and reports the rest', () => {
    const r = parseReading({
      pack: 'job', confidence: 0.8,
      worlds: [{ name: '留下', trait: 'other' }, { name: '去杭州 3万', trait: 'nonsense' }],
      stated: [
        { world: 'B', field: 'grossMonthly', value: 20000, quote: 'offer月薪2万' },
        { world: 'A', field: 'grossMonthly', value: 15000, quote: '月薪1.5万' },
        { world: 'B', field: 'workHoursPerWeek', value: 60, quote: '每周60小时' }, // invented
        { world: 'A', field: 'grossRatio', value: 1.25, quote: '工资多25%' }, // wrong world
        { world: 'B', field: 'bonus', value: 3, quote: '工资' }, // unknown field
      ],
      city: '杭州', plannedEvents: ['明年结婚'],
    }, s);
    expect(r.stated.map((x) => `${x.world}:${x.field}=${x.value}`)).toEqual(['B:grossMonthly=20000', 'A:grossMonthly=15000']);
    expect(r.dropped.length).toBe(4); // world name with invented number + 3 stated
    expect(r.worlds[1]).toEqual({ name: '', trait: 'other' });
    expect(r.cityTier).toBe(2);
    expect(r.plannedEvents).toEqual([]); // not in the sentence
  });
  it('rejects a reply without any expected field', () => {
    expect(() => parseReading({ answer: 'hi' }, s)).toThrow();
  });
  it('merges: verified AI values win, rules fill the rest', () => {
    const rule = readJobSentence('现在月薪1.5万，去大厂月薪2万，通勤90分钟');
    // The rule reader assigns the two salaries by order: A=1.5万, B=2万.
    expect(rule.a.grossMonthly?.value).toBe(15000);
    const ai = parseReading({
      pack: 'job', worlds: [{ name: '留下', trait: 'other' }, { name: '去大厂', trait: 'big_company' }],
      stated: [{ world: 'B', field: 'workHoursPerWeek', value: 72, quote: '996' }], // not in sentence → dropped
    }, '现在月薪1.5万，去大厂月薪2万，通勤90分钟');
    const m = mergeReadings(rule, ai);
    expect(m.b.workHoursPerWeek).toBeUndefined();
    expect(m.b.commuteMinutesOneWay?.value).toBe(90);
    expect(m.traitsB).toBe('big_company');
    const ai2 = parseReading({ stated: [{ world: 'A', field: 'grossMonthly', value: 20000, quote: '月薪2万' }] }, '现在月薪1.5万，去大厂月薪2万，通勤90分钟');
    const m2 = mergeReadings(rule, ai2);
    expect(m2.a.grossMonthly).toMatchObject({ value: 20000, source: 'user', quote: '月薪2万' });
  });
});

const view: StateView = { runway: 6, freeHours: 40, moodStat: 50, cash: 50000, takeHome: 10000, workAndCommuteHours: 50, employed: true };

describe('translator parsing and block clamping', () => {
  it('parses blocks, drops unknown kinds, never invents missing values', () => {
    const t = parseTranslation({
      realism: 'unrealistic', nearest: '买彩票：每月花200元',
      blocks: [{ kind: 'expense', value: 200, months: 24 }, { kind: 'teleport', value: 1 }, { kind: 'cash' }, { kind: 'moodShock', value: 1 }],
    });
    expect(t.blocks.map((b) => b.kind)).toEqual(['expense', 'mood']);
    expect(t.droppedBlocks).toBe(2);
    expect(t.realism).toBe('unrealistic');
    expect(t.blocks.every((b) => b.src === 'ai_assumed')).toBe(true);
  });
  it('removes advice from AI text', () => {
    expect(parseTranslation({ blocks: [], nearest: '你应该留下' }).nearest).toBeUndefined();
  });
  it('rejects a reply with no usable blocks so the client retries', () => {
    expect(() => parseTranslation({ blocks: [{ kind: 'magic', value: 1 }] })).toThrow();
    expect(() => parseTranslation({ result: 'x' })).toThrow();
  });
  it('clamps AI output to the custom limits, with the same result as the engine clamp', () => {
    const t = parseTranslation({ blocks: [
      { kind: 'salary', value: 2, months: 60 },
      { kind: 'cash', value: 500000 },
      { kind: 'cash', value: -10_000_000 },
      { kind: 'expense', value: 99999, months: 12 },
      { kind: 'income', value: 50000, successProb: 0.95, months: 12 },
      { kind: 'hours', value: -80, timeKind: 'work', months: 6 },
      { kind: 'mood', value: 9 },
      { kind: 'feeling', value: -10, tag: 'security', name: '焦虑', months: 3 },
      { kind: 'risk', riskId: 'layoff', value: 0.1, months: 12 },
      { kind: 'risk', riskId: 'probation_fail', value: 0.5 },
      { kind: 'flag', flag: 'burnout', months: 3 },
      { kind: 'job', value: 30, months: 40, salaryMult: 3 },
    ] });
    const raw = toEffects(t.blocks.filter((b) => !(b.kind === 'risk' && b.riskId === 'probation_fail') && !(b.kind === 'flag' && b.flag === 'burnout')));
    const engineOnRaw = clampCustom(raw, view, new Set(['layoff', 'promotion', 'headhunter', 'health']));
    const { blocks, notes } = clampSimple(t.blocks, view);
    expect(blocks.length).toBe(10); // two dropped (non-influenceable risk, pack-only flag)
    expect(notes.length).toBeGreaterThanOrEqual(12);
    const byKind = (k: string) => blocks.filter((b) => b.kind === k);
    expect(byKind('salary')[0]).toMatchObject({ value: 1.15, months: 24 });
    expect(byKind('cash').map((b) => b.value)).toEqual([30000, -(50000 + 60000)]);
    expect(byKind('expense')[0].value).toBe(10000);
    expect(byKind('income')[0]).toMatchObject({ value: 5000, successProb: 0.6 });
    expect(byKind('hours')[0].value).toBe(-20);
    expect(byKind('mood')[0].value).toBe(3);
    expect(byKind('feeling')[0].value).toBe(-4);
    expect(byKind('risk')[0].value).toBe(0.7);
    expect(byKind('job')[0]).toMatchObject({ value: 12, months: 12, salaryMult: 1.15 });
    // The engine's own clamp gives the same numbers as ours on the raw AI blocks …
    expect(toEffects(blocks)).toEqual(engineOnRaw.blocks);
    // … and has nothing left to change on ours.
    const again = engineClamp(blocks, view);
    expect(again.notes).toEqual([]);
    expect(again.rejected).toEqual([]);
  });
  it('the take-home floor is ¥5,000 when unemployed', () => {
    const { blocks } = clampSimple([{ kind: 'income', value: 9999, months: 6, src: 'ai_assumed' }], { ...view, takeHome: 0 });
    expect(blocks[0].value).toBe(2500);
  });
});

describe('planned-event month', () => {
  it('reads the month from the text', () => {
    expect(parsePlanMonth('第2年生个孩子')).toBe(13);
    expect(parsePlanMonth('第18个月辞职读MBA')).toBe(18);
    expect(parsePlanMonth('第十八个月合同到期')).toBe(18);
    expect(parsePlanMonth('明年春天买车')).toBe(13);
    expect(parsePlanMonth('两年后结婚')).toBe(25);
    expect(parsePlanMonth('6个月后搬家')).toBe(7);
    expect(parsePlanMonth('买车')).toBeUndefined();
    // Approximate phrases like "三四个月后" / "一两年后" must never produce NaN.
    expect(parsePlanMonth('三四个月后搬家')).toBeUndefined();
    expect(parsePlanMonth('一两年后买房')).toBeUndefined();
    expect(parsePlanTranslation({ month: 18, blocks: [{ kind: 'cash', value: -1 }] }, '一两年后买房', 60).month).toBe(18);
  });
  it('the text wins over the model month, which is clamped to the horizon', () => {
    expect(parsePlanTranslation({ month: 5, blocks: [{ kind: 'cash', value: -1 }] }, '第2年生个孩子', 60).month).toBe(13);
    expect(parsePlanTranslation({ month: 500, blocks: [{ kind: 'cash', value: -1 }] }, '买车', 60).month).toBe(60);
    expect(parsePlanTranslation({ month: null, blocks: [{ kind: 'cash', value: -1 }] }, '买车', 60).month).toBeUndefined();
  });
});

// ---------- client ----------

const on: AiSettings = { enabled: true, baseUrl: 'http://mock/v1', model: 'qwen3.8-27b', apiKey: '', timeoutSec: 5, consented: true };
const reply = (content: string, status = 200) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });
const call = { system: 'sys', user: '月薪2万 13812345678', maxTokens: 50, validate: (j: Record<string, unknown>) => { if (j.ok !== true) throw new Error('ok 应为 true'); return j; } };

describe('completeJson', () => {
  it('is off unless enabled, configured and consented', async () => {
    await expect(completeJson({ ...on, enabled: false }, call)).rejects.toMatchObject({ code: 'off' });
    await expect(completeJson({ ...on, consented: false }, call)).rejects.toMatchObject({ code: 'off' });
    await expect(completeJson({ ...on, baseUrl: ' ' }, call)).rejects.toMatchObject({ code: 'off' });
  });
  it('sends only the scrubbed player text, /no_think for Qwen, temperature 0', async () => {
    const f = vi.fn(async () => reply('<think>x</think>{"ok":true}'));
    await completeJson(on, call, undefined, f);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://mock/v1/chat/completions');
    const body = JSON.parse(String(init.body));
    expect(body.temperature).toBe(0);
    expect(body.messages[1].content).toBe('月薪2万 [电话] /no_think');
    expect(body.messages).toHaveLength(2);
  });
  it('retries once with the validation error, then gives up', async () => {
    const f = vi.fn(async () => reply('not json'));
    await expect(completeJson(on, call, undefined, f)).rejects.toMatchObject({ code: 'invalid' });
    expect(f).toHaveBeenCalledTimes(2);
    const second = JSON.parse(String((f.mock.calls[1] as unknown as [string, RequestInit])[1].body));
    expect(second.messages.at(-1).content).toMatch(/无效/);
    const g = vi.fn().mockResolvedValueOnce(reply('{"ok":false}')).mockResolvedValueOnce(reply('{"ok":true}'));
    await expect(completeJson(on, call, undefined, g)).resolves.toEqual({ ok: true });
  });
  it('drops response_format once if the server rejects it', async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response('bad', { status: 400 })).mockResolvedValueOnce(reply('{"ok":true}'));
    await completeJson(on, call, undefined, f);
    expect(JSON.parse(String(f.mock.calls[1][1].body)).response_format).toBeUndefined();
  });
  it('times out and can be aborted', async () => {
    const hang = (_u: string, init: RequestInit) => new Promise<Response>((_, rej) => init.signal!.addEventListener('abort', () => rej(new Error('abort'))));
    await expect(completeJson({ ...on, timeoutSec: 0.05 }, call, undefined, hang)).rejects.toMatchObject({ code: 'timeout' });
    const ctl = new AbortController();
    const p = completeJson(on, call, ctl.signal, hang);
    ctl.abort();
    await expect(p).rejects.toBeInstanceOf(AiError);
    await expect(p).rejects.toMatchObject({ code: 'aborted' });
  });
  it('scrubs phone, ID and email', () => {
    expect(scrubPii('电话138-1234-5678，邮箱a.b@x.com，身份证11010119900307123X')).toBe('电话[电话]，邮箱[邮箱]，身份证[证件号]');
  });
});
