// Option translator and planned-event translator (manual 8.1, 6.18, 6.21). The AI turns the player's
// own words into effect blocks; code validates the kinds, clamps every value to the custom limits
// (lib/customBlocks.ts, then the engine's clampCustom) and writes the plain-language lines itself.
// Only the player's text is sent, plus our own key-moment title as context (no numbers, no names).
import { asArr, asNum, asObj, asStr } from './json.ts';
import { AiValidationError, completeJson } from './client.ts';
import type { AiSettings } from './settings.ts';
import type { EmotionTag, StateFlag, TimeKind } from '../engine/types.ts';
import { CUSTOM_FLAGS, RISK_LABEL, parsePlanMonth, type SimpleBlock, type SimpleKind } from '../lib/customBlocks.ts';

export type Realism = 'ok' | 'stretched' | 'unrealistic';
export interface Translation { blocks: SimpleBlock[]; realism: Realism; nearest?: string; droppedBlocks: number }
export interface PlanTranslation extends Translation { month?: number }

const TIME_KINDS: TimeKind[] = ['work', 'commute', 'chore', 'learning', 'care', 'search', 'other'];
const TAGS: EmotionTag[] = ['commute', 'workload', 'learning', 'pride_status', 'comfort_space', 'security', 'family_proximity', 'team_people', 'unemployment', 'other'];
const KIND_ALIAS: Record<string, SimpleKind> = {
  salary: 'salary', cash: 'cash', expense: 'expense', income: 'income', hours: 'hours', mood: 'mood', moodShock: 'mood',
  feeling: 'feeling', emotionItem: 'feeling', risk: 'risk', riskScale: 'risk', flag: 'flag', job: 'job',
};
export const BANNED = /你应该|建议你选|更建议|推荐你?选|最好的选择|选[ABC]更?好|the best choice/i;

export const CATALOGUE = [
  '积木 blocks（每条一个对象，kind 只能是下面这些；数值都按自己加的效果上限，超出会被截断）：',
  '- {"kind":"salary","value":0.9,"months":12}  工资变成原来的倍数，0.3–1.15',
  '- {"kind":"cash","value":-20000}  一次性花钱(负)或进账(正)，单位元；进账最多约3个月工资',
  '- {"kind":"expense","value":800,"months":12}  每月多花(正)或少花(负)的钱，单位元，最多约1个月工资',
  '- {"kind":"income","value":2000,"months":12,"successProb":0.5}  每月新增收入，单位元，最多半个月工资；successProb 最高 0.6',
  `- {"kind":"hours","value":10,"timeKind":"learning","months":12}  每周多(正)或少(负)花的小时数，−20–20；timeKind: ${TIME_KINDS.join('/')}`,
  '- {"kind":"mood","value":2}  一次性的心情起伏，−3–3',
  `- {"kind":"feeling","value":2,"tag":"learning","name":"学到东西","months":12}  持续的感受，−4–4；tag: ${TAGS.join('/')}`,
  `- {"kind":"risk","riskId":"layoff","value":0.8,"months":12}  让某件事更可能或更不可能，×0.7–×1.5；riskId 只能是 ${Object.keys(RISK_LABEL).join('/')}`,
  `- {"kind":"flag","flag":"side_project","months":12}  生活状态；flag 只能是 ${CUSTOM_FLAGS.join('/')}`,
  '- {"kind":"job","value":3,"months":0,"salaryMult":1.0}  离开现在的工作去找新工作：value=找工作月数1–12，months=先休息几个月0–12，salaryMult=新工资倍数0.3–1.15',
  'months 是持续月数 1–24。',
].join('\n');

const COMMON = [
  '规则：只用上面的积木；数字要现实，参考中国大陆普通人的花费；不要写解释文字，不要给建议（禁止"你应该""建议你选"）。',
  'realism：ok=现实；stretched=有点勉强；unrealistic=不现实（如"我中彩票了"），这时 blocks 写最接近的现实做法（如每月买彩票−200元），并在 nearest 里用一句轻松但不嘲讽的中文说明。',
].join('\n');

export function optionSystemPrompt(keyMomentTitle: string, today: string): string {
  return [
    `你是「人生沙盘」的选项翻译器。今天是 ${today}。玩家在关键时刻「${keyMomentTitle}」写了自己的做法，把它翻译成效果积木。只输出一个 JSON 对象。`,
    CATALOGUE, COMMON,
    '输出格式：{"realism":"ok","nearest":null,"blocks":[{"kind":"hours","value":8,"timeKind":"learning","months":6}]}',
  ].join('\n');
}

export function planSystemPrompt(today: string): string {
  return [
    `你是「人生沙盘」的计划事件翻译器。今天是 ${today}。玩家写了一个未来的计划（如"第2年生个孩子"），把它翻译成发生的月份和效果积木。只输出一个 JSON 对象。`,
    'month：从现在起第几个月发生（1=下个月；"第2年"=13；"明年"=13）；原文没说时间就写 null。',
    CATALOGUE, COMMON,
    '输出格式：{"month":13,"realism":"ok","nearest":null,"blocks":[{"kind":"cash","value":-20000},{"kind":"expense","value":3000,"months":24}]}',
  ].join('\n');
}

/** Reads blocks from untrusted JSON. Unknown kinds or missing values are dropped (counted), never guessed. */
export function parseBlocks(raw: unknown): { blocks: SimpleBlock[]; dropped: number } {
  const blocks: SimpleBlock[] = [];
  let dropped = 0;
  for (const x of asArr(raw).slice(0, 12)) {
    const o = asObj(x);
    const kind = KIND_ALIAS[asStr(o?.kind) ?? ''];
    const value = asNum(o?.value);
    if (!o || !kind || (kind !== 'flag' && value === undefined)) { dropped++; continue; }
    const b: SimpleBlock = { kind, value: value ?? 0, src: 'ai_assumed' };
    const months = asNum(o.months);
    if (months !== undefined) b.months = months;
    if (kind === 'hours') b.timeKind = TIME_KINDS.includes(o.timeKind as TimeKind) ? (o.timeKind as TimeKind) : 'other';
    if (kind === 'feeling') {
      b.tag = TAGS.includes(o.tag as EmotionTag) ? (o.tag as EmotionTag) : 'other';
      b.name = (asStr(o.name) ?? '').replace(/\d/g, '').slice(0, 10) || '自己的选择';
    }
    if (kind === 'risk') b.riskId = asStr(o.riskId);
    if (kind === 'flag') b.flag = asStr(o.flag) as StateFlag | undefined;
    if (kind === 'income') b.successProb = asNum(o.successProb);
    if (kind === 'job') { b.salaryMult = asNum(o.salaryMult) ?? 1; b.months = months ?? 0; }
    blocks.push(b);
  }
  return { blocks, dropped };
}

export function parseTranslation(j: Record<string, unknown>): Translation {
  if (!Array.isArray(j.blocks)) throw new AiValidationError('blocks 必须是数组');
  const { blocks, dropped } = parseBlocks(j.blocks);
  if (blocks.length === 0 && dropped > 0) throw new AiValidationError('blocks 里没有一个能用的积木，kind 只能用目录里的');
  const realism: Realism = j.realism === 'stretched' || j.realism === 'unrealistic' ? j.realism : 'ok';
  let nearest = asStr(j.nearest)?.trim().slice(0, 80);
  if (nearest && BANNED.test(nearest)) nearest = undefined; // no advice in AI text (8.3)
  return { blocks, realism, nearest: nearest || undefined, droppedBlocks: dropped };
}

/** The text's own month wins over the model's (it's what the player wrote); the model fills in if the text has none. */
export function parsePlanTranslation(j: Record<string, unknown>, text: string, horizon: number): PlanTranslation {
  const t = parseTranslation(j);
  const m = parsePlanMonth(text) ?? asNum(j.month);
  return { ...t, month: m === undefined ? undefined : Math.min(horizon, Math.max(1, Math.round(m))) };
}

const today = () => new Date().toISOString().slice(0, 10);

export function aiTranslateOption(s: AiSettings, text: string, keyMomentTitle: string, signal?: AbortSignal): Promise<Translation> {
  return completeJson(s, { system: optionSystemPrompt(keyMomentTitle, today()), user: text, maxTokens: 500, validate: parseTranslation }, signal);
}

export function aiTranslatePlan(s: AiSettings, text: string, horizon: number, signal?: AbortSignal): Promise<PlanTranslation> {
  return completeJson(s, { system: planSystemPrompt(today()), user: text, maxTokens: 500, validate: (j) => parsePlanTranslation(j, text, horizon) }, signal);
}

/** Self-harm or acute crisis words (8.3): stop, show help, send nothing. Keyword check on the device only. */
export const CRISIS_RE = /自杀|轻生|不想活|活不下去|结束生命|自残|割腕|跳楼/;
