import type { Scenario } from '../types.ts';
import { buildStudyScenario, STUDY_DEFAULT_WORLDS, type StudyStage } from '../../content/packs/study.ts';
import type { FamilySupport } from '../../content/locale-cn.ts';

/** Persona Xiao Zhou (manual 5.2 Journey B): 大三, some family support, cautious. */
export function xiaoZhou(over: { stage?: StudyStage; family?: FamilySupport; style?: Scenario['style']; startCalendarMonth?: number } = {}): Scenario {
  return buildStudyScenario({
    id: 'test-xiao-zhou', title: '大三，考研还是考公还是直接工作？', sentence: '大三，考研还是考公还是直接工作？',
    stage: over.stage ?? 'junior', family: over.family ?? 'some', cityTier: 2, style: over.style ?? 'cautious', session: 'normal',
    masterSeed: 20261119, startCalendarMonth: over.startCalendarMonth ?? 11, now: '2026-11-19T00:00:00Z',
    worlds: STUDY_DEFAULT_WORLDS,
  });
}
