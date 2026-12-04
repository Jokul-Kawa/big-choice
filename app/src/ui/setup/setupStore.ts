import { create } from 'zustand';
import type { AgeBand, PackId, Session, Style } from '../../engine/types.ts';
import { readJobSentence, type SentenceReading } from '../../content/packs/jobSentence.ts';
import type { SavingsBand, Tier } from '../../content/locale-cn.ts';
import { aiReady, useAi } from '../../ai/settings.ts';
import { aiReadSentence, mergeReadings } from '../../ai/reader.ts';
import { AiError, aiErrorText } from '../../ai/client.ts';
import { CRISIS_RE } from '../../ai/translator.ts';
import { loadAnswers, NO_PICKS, type AnswerKey, type Picks } from './answers.ts';
import { useCharacter } from '../world/characters.ts';

/** Per world: name, company type, and the optional "更多情况" numbers (undefined = from the sentence or typical). */
export interface DraftWorld { name: string; trait: string; gross?: number; hours?: number; commute?: number; bonusMonths?: number }
export type HousingKind = 'rent' | 'parents' | 'mortgage' | 'owned';
export interface SetupDraft {
  sentence: string;
  reading: SentenceReading;
  ageBand: AgeBand | null;
  savings: SavingsBand | 'skip' | null;
  style: Style | null;
  session: Session;
  cityTier: Tier;
  hasPartner: boolean;
  worlds: DraftWorld[];
  /** Optional "更多情况" household facts (null / undefined = not answered). */
  housing: HousingKind | null;
  housingMonthly?: number;
  children: 0 | 1 | 2 | null;
  obligations?: number;
  /** Which tap answers the player gave (now or last game); the rest are "?" guesses (D59). */
  picks: Picks;
}

/** What the AI sentence reader is doing (manual 8.1); the rule reading is always there underneath. */
export interface AiReadState {
  status: 'off' | 'reading' | 'done' | 'failed' | 'skipped' | 'crisis';
  kept: number;
  dropped: number;
  message?: string;
  pack?: PackId;
  plannedEvents: string[];
}

interface SetupState extends SetupDraft {
  ai: AiReadState;
  begin: (sentence: string) => void;
  skipAi: () => void;
  patch: (p: Partial<SetupDraft>) => void;
}

const AI_IDLE: AiReadState = { status: 'off', kept: 0, dropped: 0, plannedEvents: [] };
let inflight: AbortController | null = null;

const defaultName = (trait: string | undefined) =>
  trait === 'big_company' ? '去大厂' : trait === 'state_job' ? '去体制内' : trait === 'startup' ? '去创业公司' : '新工作';

export const useSetup = create<SetupState>((set, get) => ({
  sentence: '',
  reading: readJobSentence(''),
  ageBand: null,
  savings: null,
  style: null,
  session: 'normal',
  cityTier: 2,
  hasPartner: false,
  worlds: [],
  housing: null,
  housingMonthly: undefined,
  children: null,
  obligations: undefined,
  picks: NO_PICKS,
  ai: AI_IDLE,
  begin: (sentence) => {
    inflight?.abort();
    inflight = null;
    const rule = readJobSentence(sentence);
    const settings = useAi.getState().settings;
    const crisis = CRISIS_RE.test(sentence);
    const useAiNow = !crisis && aiReady(settings) && sentence.trim() !== '';
    const worlds = [
      { name: '留下', trait: rule.traitsA ?? 'other' },
      { name: defaultName(rule.traitsB), trait: rule.traitsB ?? 'other' },
    ];
    // Remembered answers (the player's own, from an earlier game) pre-fill; a city in the sentence wins (D59).
    const mem = loadAnswers();
    const remembered = (['ageBand', 'savings', 'style', 'session', 'hasPartner'] as AnswerKey[]).filter((k) => mem[k] !== undefined);
    if (!rule.cityTier && mem.cityTier) remembered.push('cityTier');
    if (mem.character) useCharacter.getState().pick(mem.character);
    set({
      sentence, reading: rule, ageBand: mem.ageBand ?? null, savings: mem.savings ?? null, style: mem.style ?? null,
      session: mem.session ?? 'normal', hasPartner: mem.hasPartner ?? false,
      cityTier: rule.cityTier ?? mem.cityTier ?? 2, worlds, housing: null, housingMonthly: undefined, children: null, obligations: undefined,
      picks: { tapped: [], remembered },
      ai: { ...AI_IDLE, status: crisis ? 'crisis' : useAiNow ? 'reading' : 'off' },
    });
    if (!useAiNow) return;

    const ctl = new AbortController();
    inflight = ctl;
    const startTier = get().cityTier;
    aiReadSentence(settings, sentence, ctl.signal).then((ai) => {
      if (inflight !== ctl) return;
      inflight = null;
      const merged = mergeReadings(rule, ai);
      const s = get();
      const patch: Partial<SetupState> = {
        reading: merged,
        ai: { status: 'done', kept: ai.stated.length + (ai.city ? 1 : 0), dropped: ai.dropped.length, pack: ai.pack, plannedEvents: ai.plannedEvents },
      };
      // Only replace what the player hasn't touched while the AI was reading.
      if (s.worlds === worlds) {
        patch.worlds = worlds.map((w, i) => ({ name: ai.worlds[i]?.name || w.name, trait: ai.worlds[i]?.name ? ai.worlds[i].trait : w.trait }));
        if (ai.worlds[2]?.name) patch.worlds.push({ name: ai.worlds[2].name, trait: ai.worlds[2].trait });
      }
      if (s.cityTier === startTier && merged.cityTier) patch.cityTier = merged.cityTier;
      set(patch);
    }).catch((e: unknown) => {
      if (inflight !== ctl) return;
      inflight = null;
      const skipped = e instanceof AiError && e.code === 'aborted';
      set({ ai: { ...AI_IDLE, status: skipped ? 'skipped' : 'failed', message: aiErrorText(e) } });
    });
  },
  skipAi: () => {
    const ctl = inflight;
    inflight = null;
    ctl?.abort();
    if (get().ai.status === 'reading') set({ ai: { ...AI_IDLE, status: 'skipped' } });
  },
  patch: (p) => set(p),
}));
