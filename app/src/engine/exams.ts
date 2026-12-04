// Exam tracks for the study pack (manual 7.5 "How exams work"). Kept out of sim.ts: the monthly loop
// only calls rollExams() in step 4 and examAction() for 'exam' effect blocks.
//
// Randomness: stage s of attempt a rolls u = uniform(runSeed, hash('exam:<track>:<stage>'), a), so
// the pass/fail luck of an attempt never depends on choices made elsewhere (CRN, test T12/T17).
// The pass probability is the stage's per-run sampled probability × the track's multiplier
// (e.g. ×1.1 for a second try), capped at 0.95, and is shown on the card (S3 "Why?").
import type { EffectBlock, ExamTrack, Num } from './types.ts';
import { clamp } from './math.ts';
import { hashKey, uniform } from './rng.ts';

export interface ExamRoll {
  trackId: string;
  stageId: string;
  name: string;
  attempt: number;
  prob: number; // probability of passing this stage
  u: number; // the draw (pass if u < prob)
  passed: boolean;
}

export interface ExamRt {
  def: ExamTrack;
  baseP: number[]; // sampled pass probability per stage for this run
  streams: number[];
  attempt: number; // 1-based
  base: number; // month of this attempt's first result
  stage: number; // next stage index
  active: boolean;
  probMult: number;
  passed: boolean;
  withdrawn: boolean;
}

/** What the exam module needs from the running simulation. */
export interface ExamHost {
  seed: number;
  horizon: number;
  rec: boolean;
  applyBlocks(blocks: EffectBlock[], srcKey: string, occ: number): void;
  card(title: string, kind: 'boost' | 'risk' | 'neutral', prob?: number): void;
  addTag(tag: string): void;
  openKeyMoment(kmId: string, roll: ExamRoll): void;
  /** Ends (from month t) every modifier and scheduled key moment whose source key starts with `prefix`. */
  cancelSource(prefix: string): void;
  /** Pushes back by `months` every running modifier and scheduled key moment whose source starts with `prefix`. */
  extendSource(prefix: string, months: number): void;
}

const TIMED = new Set<EffectBlock['kind']>(['expense', 'hours', 'emotionItem', 'flag', 'income']);

export const examSrc =(trackId: string) => `exam:${trackId}:`;

export function initExams(tracks: ExamTrack[] | undefined, sample: (n: Num, key: string) => number): ExamRt[] {
  return (tracks ?? []).map((def) => ({
    def,
    baseP: def.stages.map((s) => sample(s.passProb, `exam.${def.id}.${s.id}`)),
    streams: def.stages.map((s) => hashKey(`exam:${def.id}:${s.id}`)),
    attempt: 1,
    base: def.firstMonth,
    stage: 0,
    active: true,
    probMult: 1,
    passed: false,
    withdrawn: false,
  }));
}

export const stageProb = (rt: ExamRt, i: number): number => clamp(rt.baseP[i] * rt.probMult, 0, 0.95);

/** Step 4: roll every exam stage whose result is due in month t. */
export function rollExams(rts: ExamRt[], t: number, host: ExamHost): void {
  for (const rt of rts) {
    if (!rt.active) continue;
    const st = rt.def.stages[rt.stage];
    if (!st || rt.base + st.offset !== t) continue;
    const prob = stageProb(rt, rt.stage);
    const u = uniform(host.seed, rt.streams[rt.stage], rt.attempt);
    const passed = u < prob;
    const roll: ExamRoll = { trackId: rt.def.id, stageId: st.id, name: st.name, attempt: rt.attempt, prob, u, passed };
    const src = `${examSrc(rt.def.id)}${st.id}${rt.attempt}`;
    if (passed) {
      host.card(host.rec ? `${st.name}通过（通过机会约${Math.round(prob * 100)}%）` : '', 'boost', prob);
      if (st.onPass) host.applyBlocks(st.onPass, `${src}:pass`, rt.attempt);
      rt.stage++;
      if (rt.stage >= rt.def.stages.length) {
        rt.active = false;
        rt.passed = true;
        host.addTag('exam_pass');
        host.addTag(`${rt.def.kind}_pass`);
        host.addTag(rt.attempt === 1 ? `${rt.def.kind}_pass_first` : 'exam_pass_retry');
        host.applyBlocks(rt.def.onPass, `${examSrc(rt.def.id)}pass`, rt.attempt);
      }
    } else {
      host.card(host.rec ? `${st.name}没过（通过机会约${Math.round(prob * 100)}%）` : '', 'risk', prob);
      host.addTag('exam_fail');
      if (st.onFail) host.applyBlocks(st.onFail, `${src}:fail`, rt.attempt);
      rt.active = false;
      if (st.failKeyMoment) host.openKeyMoment(st.failKeyMoment, roll);
    }
  }
}

/** An 'exam' effect block chosen at a key moment. */
export function examAction(rts: ExamRt[], b: Extract<EffectBlock, { kind: 'exam' }>, t: number, host: ExamHost): void {
  const rt = rts.find((r) => r.def.id === b.track);
  if (!rt) return; // the block names a track this world doesn't have: no effect
  const src = examSrc(rt.def.id);
  switch (b.action) {
    case 'retake': {
      if (rt.active || rt.passed || rt.withdrawn || !rt.def.stages.length) return;
      const gap = Math.max(1, Math.round(rt.def.retakeGap));
      let base = rt.base;
      while (base <= t) base += gap;
      const lastResult = base + rt.def.stages[rt.def.stages.length - 1].offset;
      if (rt.attempt >= rt.def.maxAttempts || lastResult > host.horizon) {
        host.card(host.rec ? `考了${rt.attempt}次，决定不再考了，开始找工作` : '', 'neutral');
        host.addTag('exam_gave_up');
        // Enter the job market instead of remaining stuck in status = 'out' with zero income for the rest of the horizon.
        const fallback: EffectBlock[] = rt.def.onGiveUp ?? [
          { kind: 'job', action: 'search', salaryRef: 'bachelor', months: { value: 3, min: 1, max: 6, source: 'research_default' }, jobKind: 'private' },
          { kind: 'moodShock', value: -1.5 },
        ];
        host.applyBlocks(fallback, `${src}giveup`, rt.attempt);
        return;
      }
      rt.attempt++;
      rt.base = base;
      rt.stage = 0;
      rt.active = true;
      rt.probMult *= b.probMult ?? 1;
      host.addTag('exam_retake');
      // Prep blocks without a duration last until the next first result.
      const until = Math.max(1, base + rt.def.stages[0].offset - t);
      const prep = rt.def.prepBlocks.map((x) => (TIMED.has(x.kind) && (x as { months?: number }).months === undefined ? { ...x, months: until } : x)) as EffectBlock[];
      host.applyBlocks(prep, `${src}prep${rt.attempt}`, rt.attempt);
      return;
    }
    case 'withdraw':
      rt.active = false;
      rt.withdrawn = true;
      if (rt.passed) {
        rt.passed = false;
        host.addTag('dropped_out');
      }
      host.cancelSource(src);
      return;
    case 'admit':
      if (rt.passed || rt.withdrawn) return;
      rt.active = false;
      rt.passed = true;
      host.addTag('exam_pass');
      host.addTag(`${rt.def.kind}_pass`);
      host.addTag(rt.attempt === 1 ? `${rt.def.kind}_pass_first` : 'exam_pass_retry');
      host.addTag('exam_admitted_other');
      host.applyBlocks(rt.def.onPass, `${src}admit`, rt.attempt);
      return;
    case 'extend':
      if (!rt.passed || rt.withdrawn) return;
      host.extendSource(src, Math.max(1, Math.round(b.months ?? 6)));
      return;
  }
}
