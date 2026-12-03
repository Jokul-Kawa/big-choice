// Playtest feedback (D55): what friends tried, whether they would pay, what they want. Stored only on this device;
// "把反馈发给开发者" copies a short plain-Chinese summary to the clipboard for pasting into WeChat. No network calls.
import { create } from 'zustand';
import type { Entitlement } from './entitlements.ts';
import { ITEM_BY_ID } from './catalog.ts';

export type WtpAnswer = 'yes' | 'maybe' | 'no';
export const WTP_LABEL: Record<WtpAnswer, string> = { yes: '会', maybe: '也许，便宜点会', no: '不会' };

export interface FeedbackData {
  /** Willingness to pay per claimed item. */
  wtp: Record<string, WtpAnswer>;
  /** "想要" taps: fake-door packs, physical items. One vote per item. */
  wants: Record<string, true>;
  /** "请一杯" taps (tip jar intents). */
  tips: number;
}
export const EMPTY_FEEDBACK: FeedbackData = { wtp: {}, wants: {}, tips: 0 };
export const FEEDBACK_KEY = 'big-choice:feedback:v1';

const ANSWERS: readonly string[] = ['yes', 'maybe', 'no'];

export function parseFeedback(raw: unknown): FeedbackData {
  if (!raw || typeof raw !== 'object') return EMPTY_FEEDBACK;
  const r = raw as Partial<FeedbackData>;
  const wtp: Record<string, WtpAnswer> = {};
  for (const [k, v] of Object.entries(r.wtp ?? {})) if (ANSWERS.includes(v)) wtp[k] = v;
  const wants: Record<string, true> = {};
  for (const [k, v] of Object.entries(r.wants ?? {})) if (v === true) wants[k] = true;
  const tips = typeof r.tips === 'number' && Number.isFinite(r.tips) && r.tips >= 0 ? Math.floor(r.tips) : 0;
  return { wtp, wants, tips };
}

export interface SummaryInput {
  feedback: FeedbackData;
  entitlements: Entitlement[];
  /** Decisions played to the end (saved games marked finished). */
  gamesFinished: number;
  endingsFound: number;
  endingsTotal: number;
}

const nameOf = (id: string) => ITEM_BY_ID[id]?.name ?? id;
const priceOf = (id: string) => ITEM_BY_ID[id]?.priceCny ?? 0;

/** The text friends paste into WeChat. Plain Chinese, short, no personal data. */
export function feedbackSummary(x: SummaryInput): string {
  const f = x.feedback;
  const tried = x.entitlements.filter((e) => e.source !== 'gift' && ITEM_BY_ID[e.itemId]?.kind !== 'badgeFrame').map((e) => nameOf(e.itemId));
  const lines = ['【人生沙盘 · 内测反馈】', `玩完的决定：${x.gamesFinished} 个；解锁的结局：${x.endingsFound}/${x.endingsTotal}`];
  lines.push(tried.length ? `试用了：${tried.join('、')}` : '还没领过小铺里的东西');
  const answered = Object.entries(f.wtp);
  if (answered.length) {
    lines.push('正式版会不会买：');
    for (const [id, a] of answered) lines.push(`· ${nameOf(id)}（¥${priceOf(id)}）：${WTP_LABEL[a]}`);
    const n = (a: WtpAnswer) => answered.filter(([, v]) => v === a).length;
    lines.push(`合计：会 ${n('yes')} · 也许 ${n('maybe')} · 不会 ${n('no')}`);
  }
  const wants = Object.keys(f.wants);
  const physical = wants.filter((id) => ITEM_BY_ID[id]?.kind === 'physical');
  const soon = wants.filter((id) => ITEM_BY_ID[id]?.kind === 'soon');
  if (physical.length) lines.push(`想要实物：${physical.map(nameOf).join('、')}`);
  if (soon.length) lines.push(`想玩的新决定：${soon.map(nameOf).join('、')}`);
  if (f.tips > 0) lines.push(`想请开发者喝奶茶：${f.tips} 次`);
  lines.push(`「想要」一共点了 ${wants.length} 个`);
  return lines.join('\n');
}

function load(): FeedbackData {
  try { return parseFeedback(JSON.parse(localStorage.getItem(FEEDBACK_KEY) ?? 'null')); } catch { return EMPTY_FEEDBACK; }
}

interface FeedbackState extends FeedbackData {
  answer: (itemId: string, a: WtpAnswer) => void;
  toggleWant: (itemId: string) => void;
  tip: () => void;
}

export const useFeedback = create<FeedbackState>((set, get) => {
  const persist = () => {
    const { wtp, wants, tips } = get();
    try { localStorage.setItem(FEEDBACK_KEY, JSON.stringify({ wtp, wants, tips })); } catch { /* private mode */ }
  };
  return {
    ...load(),
    answer: (itemId, a) => { set({ wtp: { ...get().wtp, [itemId]: a } }); persist(); },
    toggleWant: (itemId) => {
      const wants = { ...get().wants };
      if (wants[itemId]) delete wants[itemId]; else wants[itemId] = true;
      set({ wants }); persist();
    },
    tip: () => { set({ tips: get().tips + 1 }); persist(); },
  };
});
