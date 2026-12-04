// Draft for the custom decision builder (manual 7.8). `active` picks this screen over the job setup on the
// shared 'setup' screen, so the game store's screen list stays unchanged.
import { create } from 'zustand';
import type { AgeBand, Scenario, Session, Style } from '../../engine/types.ts';
import type { SavingsBand, Tier } from '../../content/locale-cn.ts';
import { buildCustomScenario, type CustomUserValues } from '../../content/packs/custom.ts';
import { CUSTOM_BLANK, CUSTOM_TEMPLATE_BY_ID, type CustomWorldSpec } from '../../content/packs/customTemplates.ts';
import { readCustomSentence } from '../../content/packs/customSentence.ts';
import type { AiCustomDraft } from '../../ai/customDraft.ts';
import { uuid } from '../../lib/format.ts';
import { GUESS, loadAnswers, NO_PICKS, type AnswerKey, type Answers, type Picks } from './answers.ts';
import { useCharacter } from '../world/characters.ts';

export interface CustomDraftWorld { name: string; spec: CustomWorldSpec; user: CustomUserValues }
export interface CustomDraft {
  active: boolean;
  templateId: string;
  sentence: string;
  question: string;
  ageBand: AgeBand | null;
  savings: SavingsBand | 'skip' | null;
  style: Style | null;
  session: Session;
  cityTier: Tier;
  hasPartner: boolean;
  horizonYears: number;
  worlds: CustomDraftWorld[];
  /** Which tap answers the player gave (now or last game); the rest are "?" guesses (D59). */
  picks: Picks;
  /** True once when opening blank custom setup from a home sentence so CustomSetup can auto-trigger AI drafting. */
  autoDraftPending: boolean;
  /** Snapshot before applying an AI custom draft so the player can undo in one tap. */
  aiDraftSummary?: string;
  /** Summary of what the offline smart parser understood (shown when AI didn't run). */
  offlineSummary?: string;
  preAiWorlds: CustomDraftWorld[] | null;
}

/** The age used when the player hasn't answered: the template's (出国读研 22–25) or the general guess. */
export const guessAge = (templateId: string): AgeBand => CUSTOM_TEMPLATE_BY_ID[templateId]?.profile?.ageBand ?? GUESS.ageBand;

interface CustomSetupState extends CustomDraft {
  /** Opens the builder with a template ('blank' = from scratch); a home sentence is kept as the question. */
  begin: (templateId: string, sentence?: string) => void;
  close: () => void;
  patch: (p: Partial<CustomDraft>) => void;
  setWorld: (i: number, p: Partial<CustomDraftWorld>) => void;
  setUser: (i: number, p: Partial<CustomUserValues>) => void;
  applyAiDraft: (draft: AiCustomDraft) => void;
  undoAiDraft: () => void;
}

const worldsOf = (templateId: string): CustomDraftWorld[] =>
  (CUSTOM_TEMPLATE_BY_ID[templateId] ?? CUSTOM_BLANK).worlds.map((spec) => ({ name: spec.name, spec, user: {} }));

export const useCustomSetup = create<CustomSetupState>((set, get) => ({
  active: false,
  templateId: 'blank',
  sentence: '',
  question: '',
  ageBand: null,
  savings: null,
  style: null,
  session: 'normal',
  cityTier: 2,
  hasPartner: false,
  horizonYears: 5,
  worlds: worldsOf('blank'),
  picks: NO_PICKS,
  autoDraftPending: false,
  aiDraftSummary: undefined,
  preAiWorlds: null,
  begin: (templateId, sentence = '') => {
    const t = CUSTOM_TEMPLATE_BY_ID[templateId] ?? CUSTOM_BLANK;
    const s = get();
    // Keep profile answers when switching templates inside the builder. Otherwise the player's answers from an
    // earlier game pre-fill (D59); a template's own profile (回老家 starts in a big city, 生孩子 with a partner)
    // still wins for city and partner, and the template's age is only the "?" guess.
    const mem: Answers = s.active ? {} : loadAnswers();
    if (!s.active && mem.character) useCharacter.getState().pick(mem.character);
    const trimmed = sentence.trim();
    const offline = t.id === 'blank' && trimmed ? readCustomSentence(trimmed) : null;
    const initialWorlds: CustomDraftWorld[] = offline
      ? offline.worlds.map((spec) => ({ name: spec.name, spec, user: {} }))
      : worldsOf(t.id);
    const remembered = s.active ? s.picks.remembered
      : (['ageBand', 'savings', 'style', 'session'] as AnswerKey[]).filter((k) => mem[k] !== undefined)
        .concat(!t.profile?.cityTier && !offline?.cityTier && mem.cityTier ? ['cityTier'] : [], t.profile?.hasPartner === undefined && mem.hasPartner !== undefined ? ['hasPartner'] : []);
    set({
      active: true, templateId: t.id, sentence: trimmed, question: trimmed || t.question,
      ageBand: s.active ? s.ageBand : mem.ageBand ?? null,
      savings: s.active ? s.savings : mem.savings ?? null,
      style: s.active ? s.style : mem.style ?? null,
      session: s.active ? s.session : mem.session ?? 'normal',
      cityTier: t.profile?.cityTier ?? offline?.cityTier ?? (s.active ? s.cityTier : mem.cityTier ?? GUESS.cityTier),
      hasPartner: t.profile?.hasPartner ?? offline?.hasPartner ?? (s.active ? s.hasPartner : mem.hasPartner ?? false),
      horizonYears: offline?.horizonYears ?? t.horizonYears,
      worlds: initialWorlds,
      picks: s.active ? s.picks : { tapped: [], remembered },
      autoDraftPending: Boolean(t.id === 'blank' && trimmed && !s.active),
      aiDraftSummary: undefined,
      offlineSummary: offline?.smartSummary,
      preAiWorlds: null,
    });
  },
  close: () => set({ active: false, autoDraftPending: false }),
  patch: (p) => set(p),
  setWorld: (i, p) => set({ worlds: get().worlds.map((w, j) => (j === i ? { ...w, ...p } : w)) }),
  setUser: (i, p) => set({
    worlds: get().worlds.map((w, j) => {
      if (j !== i) return w;
      const user: CustomUserValues = { ...w.user, ...p };
      for (const k of Object.keys(p) as (keyof CustomUserValues)[]) if (p[k] === undefined) delete user[k];
      return { ...w, user };
    }),
  }),
  applyAiDraft: (draft) => {
    const s = get();
    const base = s.preAiWorlds ?? s.worlds;
    // Preserve any user-typed values on matching world slots so AI never overwrites player edits.
    const nextWorlds: CustomDraftWorld[] = draft.worlds.map((spec, idx) => ({
      name: spec.name,
      spec,
      user: s.worlds[idx]?.user ?? {},
    }));
    set({
      worlds: nextWorlds,
      preAiWorlds: base,
      aiDraftSummary: draft.summary || 'AI 已按你的描述估好参考数字（灰字随时可改）',
      autoDraftPending: false,
      ...(draft.horizonYears ? { horizonYears: draft.horizonYears } : {}),
      ...(draft.cityTier && !s.picks.tapped.includes('cityTier') ? { cityTier: draft.cityTier } : {}),
    });
  },
  undoAiDraft: () => {
    const s = get();
    if (!s.preAiWorlds) return;
    set({ worlds: s.preAiWorlds, preAiWorlds: null, aiDraftSummary: undefined });
  },
}));

/** The scenario the draft describes (also used for the builder's live preview of defaults). */
export function customScenarioFromDraft(d: CustomDraft, seed = (Math.random() * 2 ** 31) >>> 0): Scenario {
  const now = new Date().toISOString();
  const title = d.question.trim() || d.worlds.map((w) => w.name).join(' 还是 ') + '？';
  return buildCustomScenario({
    id: uuid(), title, sentence: d.sentence || d.question.trim(), templateId: d.templateId,
    ageBand: d.ageBand ?? guessAge(d.templateId), cityTier: d.cityTier, savings: d.savings ?? 'skip', style: d.style ?? GUESS.style, session: d.session,
    hasPartner: d.hasPartner, horizonYears: d.horizonYears, masterSeed: seed, startCalendarMonth: new Date().getMonth() + 1, now,
    worlds: d.worlds.map((w) => ({ spec: { ...w.spec, name: w.name.trim() || w.spec.name }, user: w.user })),
  });
}
