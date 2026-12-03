// AI custom-decision drafter: turns a free-form Chinese decision sentence into 2–3 clamped CustomWorldSpecs
// for the custom decision builder. Every number is strictly clamped and labelled as an editable AI estimate;
// the on-device simulation engine still computes every result number.
import { clamp } from '../engine/math.ts';
import type { AgeBand } from '../engine/types.ts';
import type { Feeling, Stability, Tier } from '../content/locale-cn.ts';
import type { CustomWorldSpec, OutKind } from '../content/packs/customTemplates.ts';
import { asArr, asNum, asObj, asStr } from './json.ts';
import { AiValidationError, completeJson } from './client.ts';
import type { FetchLike } from './provider.ts';
import type { AiSettings } from './settings.ts';

export interface CustomDraftInput {
  question: string;
  ageBand: AgeBand;
  cityTier: Tier;
  hasPartner: boolean;
}

export interface AiCustomDraft {
  horizonYears?: 3 | 5 | 10;
  cityTier?: Tier;
  worlds: CustomWorldSpec[];
  summary?: string;
}

const ADVICE_RE = /你应该|建议你选|最好的选择|推荐你选|应该选|the best choice/i;
const STABILITIES: Stability[] = ['stable', 'normal', 'unstable'];
const FEELINGS: Feeling[] = ['happy', 'neutral', 'stressed'];
const OUT_KINDS: OutKind[] = ['rest', 'study', 'build'];
const TIER_TEXT: Record<Tier, string> = { 1: '一线（北上广深）', 2: '新一线', 3: '二线', 4: '三四线' };

const roundTo = (v: number, step: number) => Math.round(v / step) * step;

export function customDraftSystemPrompt(): string {
  return [
    '你是「人生沙盘」的自定义决策起草助手。玩家写了一句正在纠结的人生选择，请把它拆成 2 到 3 个可对比的平行世界草稿，输出一个 JSON 对象，不要任何其他文字。',
    '原则：保持中立客观，禁止给出结论或建议（绝不许出现"你应该""建议你选""最好的选择"）。所有数字只作为中国大陆常见水平的粗略参考假设，玩家可以随时改。',
    '字段说明：',
    '- horizonYears：建议推演年数，只能是 3、5 或 10。',
    '- cityTier：如果原句提到城市，给主要城市等级 1（北上广深）/ 2（新一线）/ 3（二线）/ 4（三四线），否则 null。',
    '- summary：不超过 28 字的客观概括（如"对比留守现城市与跨城重头开始的收支与时间"），不含建议。',
    '- worlds：2 到 3 个对象，顺序为 A（保持现状或第一种选择）、B（新选择）、可选 C。每个对象可含：',
    '  - name：不超过 10 字的中文短名（必填）',
    '  - tier：该选项所在城市等级 1/2/3/4（如涉及换城才填，否则省略）',
    '  - income：开始有收入后的税前月收入（元，0 表示无收入，如全职在家；不确定的可省略用城市典型值）',
    '  - startAfter：开头几个月没有收入（0–36，整数；比如脱产/休息/起步期）',
    '  - startKind："start"（到期直接赚钱）或 "search"（到期后还要找工作）',
    '  - outKind："rest"（休息）/ "study"（学习）/ "build"（自己干，工作小时照算）',
    '  - oneOff：第 1 个月一次性现金变动（元；花钱填负数如 -200000，进账填正数）',
    '  - hours：每周工作/投入小时数（0–80）',
    '  - commute：单程通勤分钟数（0–120）',
    '  - housing：每月房租或房贷（元；住家里可填 0）',
    '  - living：每月其他生活费（元）',
    '  - stability："stable"（很稳）/ "normal"（一般）/ "unstable"（波动大）',
    '  - feeling："happy"（开心/更合心意）/ "neutral"（一般）/ "stressed"（压力大）',
    '  - note：不超过 22 字的一句话说明这个选项的估算依据',
    '输出示例：{"horizonYears":5,"cityTier":2,"summary":"对比继续留守与跨城陪另一半的收支和通勤","worlds":[{"name":"留在成都","tier":2,"feeling":"neutral","note":"维持当前城市与工作节奏"},{"name":"去上海陪对象","tier":1,"oneOff":-15000,"startAfter":2,"startKind":"search","outKind":"rest","feeling":"happy","note":"搬家过渡约2个月，一线工资和房租更高"}]}',
  ].join('\n');
}

function cleanNote(raw: string | undefined, maxLen: number): string | undefined {
  const s = raw?.trim().replace(/\s+/g, ' ');
  if (!s || ADVICE_RE.test(s)) return undefined;
  return s.slice(0, maxLen);
}

/** Validates and strictly clamps the AI's JSON draft into safe CustomWorldSpecs. */
export function parseCustomDraft(j: Record<string, unknown>): AiCustomDraft {
  const rawWorlds = asArr(j.worlds).slice(0, 3);
  const worlds: CustomWorldSpec[] = [];

  for (const item of rawWorlds) {
    const o = asObj(item);
    if (!o) continue;
    const name = asStr(o.name)?.trim().replace(/\s+/g, '').slice(0, 12);
    if (!name) continue;

    const spec: CustomWorldSpec = { name };
    const notes: NonNullable<CustomWorldSpec['notes']> = {};
    const reason = cleanNote(asStr(o.note), 26);
    const tag = (fallback: string) => (reason ? `AI估算（${reason}）` : fallback);

    const tier = asNum(o.tier);
    if (tier !== undefined && [1, 2, 3, 4].includes(Math.round(tier))) spec.tier = Math.round(tier) as Tier;

    const income = asNum(o.income);
    if (income !== undefined) {
      spec.income = roundTo(clamp(income, 0, 200_000), income < 1000 ? 10 : 100);
      notes.income = tag('AI按你的描述估算，可随时修改');
    }

    const startAfter = asNum(o.startAfter);
    if (startAfter !== undefined && startAfter > 0) {
      spec.startAfter = Math.round(clamp(startAfter, 0, 36));
      notes.startAfter = tag('AI估算的无收入过渡期，可修改');
    }

    const startKind = asStr(o.startKind);
    if (startKind === 'start' || startKind === 'search') spec.startKind = startKind;

    const outKind = asStr(o.outKind) as OutKind | undefined;
    if (outKind && OUT_KINDS.includes(outKind)) spec.outKind = outKind;

    const oneOff = asNum(o.oneOff);
    if (oneOff !== undefined && Math.abs(oneOff) >= 100) {
      spec.oneOff = roundTo(clamp(oneOff, -5_000_000, 5_000_000), 100);
      notes.oneOff = tag('AI估算的一次性支出/进账，可修改');
    }

    const hours = asNum(o.hours);
    if (hours !== undefined) {
      spec.hours = Math.round(clamp(hours, 0, 90));
      notes.hours = 'AI估算的每周投入时间';
    }

    const commute = asNum(o.commute);
    if (commute !== undefined) {
      spec.commute = Math.round(clamp(commute, 0, 180));
      notes.commute = 'AI估算的单程通勤';
    }

    const housing = asNum(o.housing);
    if (housing !== undefined) {
      spec.housing = roundTo(clamp(housing, 0, 50_000), 100);
      notes.housing = 'AI估算的每月住房花费';
    }

    const living = asNum(o.living);
    if (living !== undefined) {
      spec.living = roundTo(clamp(living, 500, 30_000), 100);
      notes.living = 'AI估算的每月生活费';
    }

    const stability = asStr(o.stability) as Stability | undefined;
    if (stability && STABILITIES.includes(stability)) {
      spec.stability = stability;
      if (stability !== 'normal') notes.stability = 'AI估算的收入稳定性';
    }

    const feeling = asStr(o.feeling) as Feeling | undefined;
    if (feeling && FEELINGS.includes(feeling)) {
      spec.feeling = feeling;
      if (feeling !== 'neutral') notes.feeling = 'AI估算的主观感受';
    }

    if (Object.keys(notes).length > 0) spec.notes = notes;
    worlds.push(spec);
  }

  if (worlds.length < 2) throw new AiValidationError('至少需要 2 个有效的对比选项');

  const hy = asNum(j.horizonYears);
  const horizonYears = hy === 3 || hy === 5 || hy === 10 ? hy : undefined;
  const ct = asNum(j.cityTier);
  const cityTier = ct !== undefined && [1, 2, 3, 4].includes(Math.round(ct)) ? (Math.round(ct) as Tier) : undefined;
  const summary = cleanNote(asStr(j.summary), 36);

  return { horizonYears, cityTier, worlds, summary };
}

export async function aiDraftCustom(s: AiSettings, input: CustomDraftInput, signal?: AbortSignal, f?: FetchLike): Promise<AiCustomDraft> {
  const user = [
    `玩家纠结的问题：${input.question.trim()}`,
    `当前参考背景：年龄段 ${input.ageBand} 岁，默认城市 ${TIER_TEXT[input.cityTier]}，${input.hasPartner ? '有另一半' : '单身'}。`,
  ].join('\n');
  return completeJson(s, {
    system: customDraftSystemPrompt(),
    user,
    maxTokens: 900,
    temperature: 0.2,
    timeoutSec: Math.max(s.timeoutSec, 45),
    validate: parseCustomDraft,
  }, signal, f);
}
