// AI sentence reader (manual 8.1, 8.2). The AI picks the pack, names the worlds and returns only the
// values the player stated, each with a quote. Code keeps a value only if its quote is a literal
// substring of the sentence AND the number can be read from that quote; everything else is dropped
// and the typical-values table fills it. The rule-based reader (jobSentence.ts) stays the fallback.
import type { Num, PackId } from '../engine/types.ts';
import { cityTierOf, type SentenceReading, type StatedWorld } from '../content/packs/jobSentence.ts';
import type { Tier } from '../content/locale-cn.ts';
import { asArr, asNum, asObj, asStr } from './json.ts';
import { AiValidationError, completeJson } from './client.ts';
import type { AiSettings } from './settings.ts';

export const READER_FIELDS = ['grossMonthly', 'grossRatio', 'workHoursPerWeek', 'commuteMinutesOneWay'] as const;
export type ReaderField = (typeof READER_FIELDS)[number];
export const WORLD_TRAITS = ['other', 'big_company', 'state_job', 'startup'] as const;
const PACKS: PackId[] = ['job', 'study', 'housing', 'custom'];

export interface AiStated { world: 'A' | 'B'; field: ReaderField; value: number; quote: string }
export interface AiReading {
  pack: PackId;
  confidence: number;
  worlds: { name: string; trait: string }[];
  stated: AiStated[];
  city?: string;
  cityTier?: Tier;
  plannedEvents: string[];
  /** Items the AI returned that failed verification, with the reason (shown as a count, kept for tests). */
  dropped: { what: string; why: string }[];
}

export function readerSystemPrompt(today: string): string {
  return [
    `你是「人生沙盘」的句子阅读器。今天是 ${today}。玩家用一句话描述一个人生选择，你只做信息抽取，输出一个 JSON 对象，不要任何其他文字。`,
    '禁止：编造数字；猜测玩家没说的值；给建议或评价（不许出现"你应该""建议你选"）。',
    '题包 pack：job=换工作/跳槽/留下；study=考研/考公/直接工作；housing=租房还是买房；custom=其他。',
    '世界 worlds：通常2个（最多3个）。A=现在/留下/不变的那条路，B=新的选择。name 是不超过8个字的中文短名，trait 只能是 other / big_company（大厂/互联网）/ state_job（国企/体制内/编制）/ startup（创业公司）。',
    'stated：只放玩家原句里明确说出的数字，每条必须带 quote，quote 必须是原句中一字不差的连续片段，并且包含这个数字。可用字段：',
    '- grossMonthly：税前月薪，单位元（"月薪2万"→20000，"15k"→15000）',
    '- grossRatio：B 相对 A 的工资倍数（"工资多25%"→1.25，"涨两成"→1.2），world 必须是 B',
    '- workHoursPerWeek：每周工作小时（"996"→72）',
    '- commuteMinutesOneWay：单程通勤分钟（"通勤1.5小时"→90，"来回2小时"→60）',
    'world 写 "A" 或 "B"。没说的就不要写。city 只在原句出现城市名时填写原文城市名，否则为 null。plannedEvents 是原句里提到的未来计划原文片段（如"明年要孩子"），没有就空数组。',
    '输出格式：{"pack":"job","confidence":0.9,"worlds":[{"world":"A","name":"留下","trait":"other"},{"world":"B","name":"去大厂","trait":"big_company"}],"stated":[{"world":"B","field":"commuteMinutesOneWay","value":90,"quote":"通勤90分钟"}],"city":null,"plannedEvents":[]}',
  ].join('\n');
}

// ---------- quote verification ----------

const CN_DIGIT: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

/** Parses a run of Chinese numerals like "一万五", "一点五万", "两千", "十二", "三点五", "零". */
function cnNumber(s: string): number | undefined {
  if (!s) return undefined;
  if (s === '零' || s === '〇') return 0;
  if (s.includes('点')) {
    const [a, rest] = s.split('点');
    const ia = cnNumber(a);
    if (ia === undefined || !rest) return undefined;
    // Support trailing unit after decimal digits, e.g. "一点五万" → 1.5 * 10000
    const unitChar = rest.slice(-1);
    const mult = unitChar === '万' ? 10000 : unitChar === '千' ? 1000 : unitChar === '百' ? 100 : 1;
    const fracStr = mult > 1 ? rest.slice(0, -1) : rest;
    if (!fracStr) return undefined;
    const frac = [...fracStr].map((c) => CN_DIGIT[c]);
    if (frac.some((d) => d === undefined)) return undefined;
    return (ia + Number(`0.${frac.join('')}`)) * mult;
  }
  let total = 0, section = 0, digit = 0, lastUnit = 1;
  for (const c of s) {
    if (c in CN_DIGIT) { digit = CN_DIGIT[c]; continue; }
    const unit = c === '十' ? 10 : c === '百' ? 100 : c === '千' ? 1000 : c === '万' ? 10000 : 0;
    if (!unit) return undefined;
    if (unit === 10000) { total += (section + digit) * 10000; section = 0; lastUnit = 10000; }
    else { section += (digit || 1) * unit; lastUnit = unit; }
    digit = 0;
  }
  // "一万五" = 15000, "两千五" = 2500: a trailing digit after a unit means one place lower.
  if (digit && lastUnit >= 100 && !/[零〇]/.test(s)) digit *= lastUnit / 10;
  const v = total + section + digit;
  return /[零〇一二两三四五六七八九十百千万]/.test(s) ? v : undefined;
}

/** All numbers written in the quote: Arabic (with decimals) and Chinese numerals. */
export function quoteNumbers(q: string): number[] {
  const out: number[] = [];
  for (const m of q.matchAll(/\d+(?:\.\d+)?/g)) out.push(Number(m[0]));
  for (const m of q.matchAll(/[零〇一二两三四五六七八九十百千万点]+/g)) {
    const v = cnNumber(m[0].replace(/^点|点$/g, ''));
    if (v !== undefined) out.push(v);
  }
  return out;
}

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 0.01);

/**
 * Values a quote can support for a field, gated by actual unit words in the quote so an unrelated number
 * like "28岁" or "工作3年" can never validate grossMonthly = 28000 or commuteMinutesOneWay = 90.
 */
function supported(field: ReaderField, quote: string): number[] {
  // Reject quotes that clearly describe an age, duration in years/months, or count instead of the requested field.
  const ns = quoteNumbers(quote);
  const vals: number[] = [];
  const hasK = /[kK千]/.test(quote);
  const hasW = /[wW万]/.test(quote);
  const hasHour = /小时|钟头|(?<![A-Za-z])h(?![A-Za-z])/i.test(quote);
  const hasMin = /分钟|分/.test(quote);
  const hasRoundTrip = /来回|往返/.test(quote);
  const hasPct = /%|百分/.test(quote);
  const hasCheng = /成/.test(quote);
  const hasDay = /每天|一天|日/.test(quote);
  const looksAgeOrYears = /^\D*\d+(?:\.\d+)?\s*(岁|年|个月|次|套)\D*$/.test(quote);
  if (looksAgeOrYears && field !== 'grossRatio') return vals;

  switch (field) {
    case 'grossMonthly':
      for (const n of ns) {
        vals.push(n);
        if (hasK) vals.push(n * 1000);
        if (hasW) vals.push(n * 10000);
      }
      break;
    case 'grossRatio':
      for (const n of ns) {
        vals.push(n);
        if (hasPct) vals.push(1 + n / 100, 1 - n / 100);
        if (hasCheng) vals.push(1 + n / 10, 1 - n / 10);
      }
      if (/翻倍|翻一番/.test(quote)) vals.push(2);
      break;
    case 'workHoursPerWeek':
      if (/996/.test(quote)) vals.push(72);
      for (const n of ns) {
        vals.push(n);
        if (hasDay) vals.push(n * 5, n * 6);
      }
      break;
    case 'commuteMinutesOneWay':
      for (const n of ns) {
        if (hasMin || !hasHour) {
          vals.push(n);
          if (hasRoundTrip) vals.push(n / 2);
        }
        if (hasHour) {
          vals.push(n * 60);
          if (hasRoundTrip) vals.push((n * 60) / 2);
        }
      }
      break;
  }
  return vals;
}

const SANE: Record<ReaderField, [number, number]> = {
  grossMonthly: [1000, 1_000_000], grossRatio: [0.3, 3], workHoursPerWeek: [5, 100], commuteMinutesOneWay: [0, 240],
};

/** Why a stated value fails, or null if its quote is in the sentence and supports the number. */
export function verifyStated(sentence: string, s: { field: ReaderField; value: number; quote: string }): string | null {
  if (!s.quote.trim()) return '没有引用原话';
  if (!sentence.includes(s.quote)) return `引用「${s.quote}」不在原句里`;
  const [lo, hi] = SANE[s.field];
  if (!(s.value >= lo && s.value <= hi)) return `数值 ${s.value} 不合理`;
  if (!supported(s.field, s.quote).some((v) => near(s.value, v))) return `引用「${s.quote}」里读不出 ${s.value}`;
  return null;
}

/** Turns the model's JSON into a verified reading. Throws AiValidationError only if the shape is unusable. */
export function parseReading(j: Record<string, unknown>, sentence: string): AiReading {
  if (!('stated' in j) && !('worlds' in j) && !('pack' in j)) throw new AiValidationError('缺少 pack / worlds / stated 字段');
  const dropped: AiReading['dropped'] = [];
  const pack = PACKS.includes(j.pack as PackId) ? (j.pack as PackId) : 'job';
  const confidence = Math.min(1, Math.max(0, asNum(j.confidence) ?? 0.5));

  const worlds: AiReading['worlds'] = [];
  for (const w of asArr(j.worlds).slice(0, 3)) {
    const o = asObj(w);
    const name = asStr(o?.name)?.trim().slice(0, 12) ?? '';
    const trait = WORLD_TRAITS.includes(o?.trait as (typeof WORLD_TRAITS)[number]) ? (o!.trait as string) : 'other';
    // A name must not carry a number the player didn't write.
    const digits = name.match(/\d+(?:\.\d+)?/g) ?? [];
    if (!name || digits.some((d) => !sentence.includes(d))) { dropped.push({ what: `世界名「${name}」`, why: '名字为空或带了原句没有的数字' }); worlds.push({ name: '', trait }); continue; }
    worlds.push({ name, trait });
  }

  const stated: AiStated[] = [];
  for (const x of asArr(j.stated)) {
    const o = asObj(x);
    const field = asStr(o?.field) as ReaderField | undefined;
    const value = asNum(o?.value);
    const quote = asStr(o?.quote) ?? '';
    const worldRaw = asStr(o?.world)?.trim().toUpperCase();
    if (worldRaw !== 'A' && worldRaw !== 'B') { dropped.push({ what: JSON.stringify(x).slice(0, 60), why: '世界标识不是 A 或 B' }); continue; }
    const world: 'A' | 'B' = worldRaw;
    if (!field || !READER_FIELDS.includes(field) || value === undefined) { dropped.push({ what: JSON.stringify(x).slice(0, 60), why: '字段或数值无效' }); continue; }
    if (field === 'grossRatio' && world !== 'B') { dropped.push({ what: quote, why: '工资比例只能用在新选择上' }); continue; }
    const why = verifyStated(sentence, { field, value, quote });
    if (why) { dropped.push({ what: `${field}=${value}`, why }); continue; }
    stated.push({ world, field, value, quote });
  }

  const cityRaw = asStr(j.city)?.trim();
  let city: string | undefined, cityTier: Tier | undefined;
  if (cityRaw) {
    const tier = cityTierOf(cityRaw);
    if (sentence.includes(cityRaw) && tier) { city = cityRaw; cityTier = tier; }
    else dropped.push({ what: `城市「${cityRaw}」`, why: '原句里没有或不认识' });
  }
  const plannedEvents = asArr(j.plannedEvents).map(asStr).filter((p): p is string => !!p && sentence.includes(p)).slice(0, 3);
  return { pack, confidence, worlds, stated, city, cityTier, plannedEvents, dropped };
}

/**
 * Combines the rule-based reading with the verified AI reading. A verified AI value wins for its
 * field (the AI is better at telling which world a number belongs to); the rules fill the rest.
 */
export function mergeReadings(rule: SentenceReading, ai: AiReading): SentenceReading {
  const out: SentenceReading = { ...rule, a: { ...rule.a }, b: { ...rule.b }, quotes: [...rule.quotes] };
  const user = (value: number, quote: string): Num => ({ value, source: 'user', quote, note: 'AI 从你的原话里读到' });
  for (const s of ai.stated) {
    const w: StatedWorld = s.world === 'A' ? out.a : out.b;
    if (s.field === 'grossRatio') w.grossRatio = { ratio: s.value, quote: s.quote };
    else w[s.field as Exclude<ReaderField, 'grossRatio'>] = user(Math.round(s.value), s.quote);
    if (!out.quotes.includes(s.quote)) out.quotes.push(s.quote);
  }
  // An absolute B salary makes a ratio redundant; keep whichever the player actually wrote last.
  if (ai.stated.some((s) => s.world === 'B' && s.field === 'grossMonthly')) delete out.b.grossRatio;
  if (ai.city && ai.cityTier) { out.city = ai.city; out.cityTier = ai.cityTier; }
  if (ai.worlds[0]?.name && (ai.worlds[0].trait !== 'other' || !out.traitsA)) out.traitsA = ai.worlds[0].trait;
  if (ai.worlds[1]?.name && (ai.worlds[1].trait !== 'other' || !out.traitsB)) out.traitsB = ai.worlds[1].trait;
  return out;
}

export async function aiReadSentence(s: AiSettings, sentence: string, signal?: AbortSignal): Promise<AiReading> {
  const today = new Date().toISOString().slice(0, 10);
  return completeJson(s, {
    system: readerSystemPrompt(today),
    user: sentence,
    maxTokens: 400,
    validate: (j) => parseReading(j, sentence),
  }, signal);
}
