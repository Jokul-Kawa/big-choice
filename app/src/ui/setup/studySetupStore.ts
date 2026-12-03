// Setup draft for Pack 2 (考研 / 考公 / 直接工作). Kept apart from the job-pack setup store.
import { create } from 'zustand';
import type { Scenario, Session, Style } from '../../engine/types.ts';
import { uuid } from '../../lib/format.ts';
import { FAMILY_SUPPORT, type FamilySupport, type Tier } from '../../content/locale-cn.ts';
import { readStudySentence, type StudyReading } from '../../content/packs/studySentence.ts';
import { buildStudyScenario, STUDY_DEFAULT_WORLDS, STUDY_KIND_LABEL, type StudyStage, type StudyWorldInput } from '../../content/packs/study.ts';
import { GUESS, loadAnswers, NO_PICKS, type AnswerKey, type Picks } from './answers.ts';
import { useCharacter } from '../world/characters.ts';

export interface StudyDraft {
  sentence: string;
  reading: StudyReading;
  stage: StudyStage | null;
  family: FamilySupport | null;
  style: Style | null;
  session: Session;
  cityTier: Tier;
  worlds: StudyWorldInput[];
  /** Optional: the exact monthly amount the family gives (overrides the tap band's estimate). */
  allowance?: number;
  /** Which tap answers the player gave (now or last game); the rest are "?" guesses (D59). */
  picks: Picks;
}

interface StudySetupState extends StudyDraft {
  begin: (sentence: string) => void;
  patch: (p: Partial<StudyDraft>) => void;
}

export const useStudySetup = create<StudySetupState>((set) => ({
  sentence: '',
  reading: readStudySentence(''),
  stage: null,
  family: null,
  style: null,
  session: 'normal',
  cityTier: 2,
  worlds: STUDY_DEFAULT_WORLDS,
  picks: NO_PICKS,
  begin: (sentence) => {
    const reading = readStudySentence(sentence);
    // Stated in the sentence > the player's answer from an earlier game > "?" guess (null) (D59).
    const mem = loadAnswers();
    const remembered: AnswerKey[] = (['style', 'session'] as AnswerKey[]).filter((k) => mem[k] !== undefined);
    if (!reading.stage && mem.stage) remembered.push('stage');
    if (!reading.family && mem.family) remembered.push('family');
    if (!reading.cityTier && mem.cityTier) remembered.push('cityTier');
    if (mem.character) useCharacter.getState().pick(mem.character);
    set({
      sentence, reading, style: mem.style ?? null, session: mem.session ?? 'normal',
      stage: reading.stage?.value ?? mem.stage ?? null,
      family: reading.family?.value ?? mem.family ?? null,
      cityTier: reading.cityTier ?? mem.cityTier ?? 2,
      worlds: STUDY_DEFAULT_WORLDS.filter((w) => reading.kinds.includes(w.kind)),
      allowance: undefined,
      picks: { tapped: [], remembered },
    });
  },
  patch: (p) => set(p),
}));

/** Turns the draft into a scenario; world ids follow the on-screen order (A, B, C). */
export function studyScenarioFromDraft(d: StudyDraft): Scenario {
  const ids = ['a', 'b', 'c'];
  const scn = buildStudyScenario({
    id: uuid(), title: d.sentence || `${d.worlds.map((w) => STUDY_KIND_LABEL[w.kind]).join('、')}？`, sentence: d.sentence,
    stage: d.stage ?? GUESS.stage, family: d.family ?? GUESS.family, cityTier: d.cityTier, style: d.style ?? GUESS.style, session: d.session,
    masterSeed: (Math.random() * 2 ** 31) >>> 0, startCalendarMonth: new Date().getMonth() + 1, now: new Date().toISOString(),
    worlds: d.worlds.map((w, i) => ({ ...w, id: ids[i] })),
  });
  // Family support not answered: the allowance is our guess from the default band, not the player's number (D59).
  if (d.family === null && d.allowance === undefined) {
    for (const w of scn.options) {
      const x = w.incomes.find((i) => i.id === 'allowance');
      if (x) x.amount = { ...x.amount, source: 'derived', note: `没选家里支持，先按「${FAMILY_SUPPORT[GUESS.family].label}」估：学生生活费典型值 × ${FAMILY_SUPPORT[GUESS.family].factor}（假设）` };
    }
  }
  if (d.allowance !== undefined) {
    const amount = { value: d.allowance, source: 'user' as const, quote: `更多情况：家里每月给${d.allowance}元` };
    for (const w of scn.options) {
      const x = w.incomes.find((i) => i.id === 'allowance');
      if (x) x.amount = amount;
      else if (d.allowance > 0) w.incomes.push({ id: 'allowance', name: '家里给的生活费', amount, frequency: 'monthly', start: 1, category: 'other_income', whileOut: true });
    }
  }
  return scn;
}

