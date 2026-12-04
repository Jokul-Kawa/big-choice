// 1:1 Executable Verification Suite for the 6 TLA+ Specifications in /tla/*.tla.
// Runs exhaustive BFS + Tarjan-SCC model checking on BOTH:
//   - Fixed = false (verifies our TLA+ models reproduce every real bug with concrete counterexample traces)
//   - Fixed = true  (verifies 0 invariant violations and 0 liveness counterexamples across the entire reachable state space)
import { describe, expect, it } from 'vitest';
import { checkTlaModel, type TlaModel, type Transition } from './modelChecker.ts';

// ---------------------------------------------------------------------------
// 1. ScreenAndAsyncGame.tla (SM-1, SM-2, SM-3)
// ---------------------------------------------------------------------------
function screenAndAsyncModel(fixed: boolean): TlaModel<{
  screen: 'home' | 'setup' | 'loading' | 'play' | 'results' | 'album';
  customActive: boolean;
  autoDraftArmed: boolean;
  scnLoaded: boolean;
  savedFinished: boolean;
  lockstep: boolean;
  clocks: [number, number];
  playing: [boolean, boolean];
  resume: [boolean, boolean];
  pendingAt: [number, number];
  branchKind: ['path' | 'badluck', 'path' | 'badluck'];
  stressReturn: [boolean, boolean];
  albumHasBadLuck: boolean;
  reqSeq: number;
  busy: boolean;
  inFlightStart: number;
  inFlightScenario: number;
  inFlightTactic: number;
  uiWeights: 0 | 1;
  scnWeights: 0 | 1;
  inFlightScnW: 0 | 1;
  previewRunning: boolean;
  previewQueuedFor: 0 | 1 | 2;
  previewWaiters: number; // bitmask: 1=w1, 2=w2
  previewMismatch: boolean;
}> {
  const H = 2;
  const MAX_SEQ = 3;
  type S = ReturnType<typeof screenAndAsyncModel> extends TlaModel<infer T> ? T : never;

  const isComplete = (s: S, w: 0 | 1) => s.pendingAt[w] === 0;
  const isFinished = (s: S, w: 0 | 1) => isComplete(s, w) && s.clocks[w] >= H;
  const isDeciding = (s: S, w: 0 | 1) => s.pendingAt[w] > 0 && s.clocks[w] >= s.pendingAt[w] - 1;

  return {
    name: `ScreenAndAsyncGame(Fixed=${fixed})`,
    maxStates: 250_000,
    encode: (s) =>
      `${s.screen}|${+s.customActive}${+s.autoDraftArmed}${+s.scnLoaded}${+s.savedFinished}${+s.lockstep}|${s.clocks[0]}${s.clocks[1]}|${+s.playing[0]}${+s.playing[1]}|${+s.resume[0]}${+s.resume[1]}|${s.pendingAt[0]}${s.pendingAt[1]}|${s.branchKind[0][0]}${s.branchKind[1][0]}|${+s.stressReturn[0]}${+s.stressReturn[1]}|${+s.albumHasBadLuck}|${s.reqSeq}${+s.busy}${s.inFlightStart}${s.inFlightScenario}${s.inFlightTactic}|${s.uiWeights}${s.scnWeights}${s.inFlightScnW}|${+s.previewRunning}${s.previewQueuedFor}${s.previewWaiters}${+s.previewMismatch}`,
    init: () => [{
      screen: 'home', customActive: false, autoDraftArmed: false, scnLoaded: false, savedFinished: false,
      lockstep: false, clocks: [0, 0], playing: [false, false], resume: [false, false],
      pendingAt: [0, 0], branchKind: ['path', 'path'], stressReturn: [false, false], albumHasBadLuck: false,
      reqSeq: 0, busy: false, inFlightStart: 0, inFlightScenario: 0, inFlightTactic: 0,
      uiWeights: 0, scnWeights: 0, inFlightScnW: 0,
      previewRunning: false, previewQueuedFor: 0, previewWaiters: 0, previewMismatch: false,
    }],
    next: (s) => {
      const out: Transition<S>[] = [];
      if (s.screen === 'home') {
        out.push({
          action: 'OpenCustomFromHome',
          next: { ...s, screen: 'setup', customActive: true, autoDraftArmed: fixed ? true : !s.customActive },
        });
      }
      if ((s.screen === 'home' || s.screen === 'setup') && s.reqSeq < MAX_SEQ) {
        const nextSeq = s.reqSeq + 1;
        out.push({
          action: 'StartGame',
          next: {
            ...s, reqSeq: nextSeq, inFlightStart: nextSeq, screen: 'loading', busy: true,
            customActive: fixed ? false : s.customActive, autoDraftArmed: false,
            playing: [false, false], resume: [false, false],
          },
        });
      }
      if (s.inFlightStart > 0) {
        for (const hasPending of [false, true]) {
          const match = s.inFlightStart === s.reqSeq;
          out.push({
            action: `CompleteStart(${hasPending})`,
            fair: true,
            next: match
              ? {
                  ...s, inFlightStart: 0, screen: 'play', scnLoaded: true, busy: false,
                  clocks: [0, 0], pendingAt: hasPending ? [1, 1] : [0, 0],
                  branchKind: ['path', 'path'], stressReturn: [false, false], savedFinished: false,
                  scnWeights: s.uiWeights,
                }
              : { ...s, inFlightStart: 0 },
          });
        }
      }
      for (const target of ['home', 'setup', 'results', 'album'] as const) {
        if (target === s.screen) continue;
        if (target === 'results' && !s.scnLoaded) continue;
        const cancelAsync = fixed ? (s.screen === 'loading' || target === 'home' || target === 'setup') : (target === 'home');
        if (cancelAsync && s.reqSeq >= MAX_SEQ) continue;
        const nextSeq = cancelAsync ? s.reqSeq + 1 : s.reqSeq;
        const allFin = isFinished(s, 0) && isFinished(s, 1);
        const badLeaks = target === 'results' && ([0, 1] as const).some((w) => s.branchKind[w] === 'badluck' && isComplete(s, w) && !s.stressReturn[w]);
        const nextBK: ['path' | 'badluck', 'path' | 'badluck'] = [0, 1].map((w) => {
          const wi = w as 0 | 1;
          const done = fixed ? isFinished(s, wi) : isComplete(s, wi);
          return target === 'results' && s.branchKind[wi] === 'badluck' && done && s.stressReturn[wi] ? 'path' : s.branchKind[wi];
        }) as ['path' | 'badluck', 'path' | 'badluck'];
        const nextSR: [boolean, boolean] = [0, 1].map((w) => {
          const wi = w as 0 | 1;
          const done = fixed ? isFinished(s, wi) : isComplete(s, wi);
          return target === 'results' && s.branchKind[wi] === 'badluck' && done ? false : s.stressReturn[wi];
        }) as [boolean, boolean];
        out.push({
          action: `NavigateGo(${target})`,
          next: {
            ...s, screen: target, reqSeq: nextSeq,
            busy: cancelAsync ? false : s.busy,
            customActive: fixed && target !== 'setup' ? false : s.customActive,
            playing: [false, false], resume: [false, false],
            savedFinished: target === 'results' ? (fixed ? allFin : true) : s.savedFinished,
            albumHasBadLuck: (badLeaks && !fixed) ? true : s.albumHasBadLuck,
            branchKind: nextBK, stressReturn: nextSR,
          },
        });
      }
      if (s.screen === 'play' && s.scnLoaded && !s.lockstep) {
        out.push({
          action: 'ToggleLockstep',
          next: { ...s, lockstep: true, playing: [false, false], resume: [false, false] },
        });
      }
      if (s.screen === 'play' && s.scnLoaded && !s.busy) {
        const asking = ([0, 1] as const).some((w) => !isFinished(s, w) && isDeciding(s, w));
        const playing: [boolean, boolean] = s.lockstep
          ? [!asking && !isFinished(s, 0), !asking && !isFinished(s, 1)]
          : [!isDeciding(s, 0) && !isFinished(s, 0), !isDeciding(s, 1) && !isFinished(s, 1)];
        const resume: [boolean, boolean] = s.lockstep
          ? [asking && !isFinished(s, 0), asking && !isFinished(s, 1)]
          : [isDeciding(s, 0) && !isFinished(s, 0), isDeciding(s, 1) && !isFinished(s, 1)];
        out.push({ action: 'PlayAll', next: { ...s, playing, resume } });
      }
      if ((s.screen === 'play' || s.screen === 'results') && s.scnLoaded) {
        // Symmetry reduction on world 0 (worlds 0 and 1 are isomorphic for rewind & badluck)
        const w = 0 as const;
        if (s.branchKind[w] === 'path') {
          const nextPending: [number, number] = [1, s.pendingAt[1]];
          const nextClocks: [number, number] = [0, s.clocks[1]];
          const nextPlaying: [boolean, boolean] = fixed && s.lockstep ? [false, false] : [false, s.playing[1]];
          const nextResume: [boolean, boolean] = fixed && s.lockstep ? [!isFinished(s, 0), !isFinished(s, 1)] : [true, s.resume[1]];
          out.push({
            action: 'RewindWorld(1)',
            next: { ...s, screen: 'play', pendingAt: nextPending, clocks: nextClocks, playing: nextPlaying, resume: nextResume },
          });
          if (!fixed || isComplete(s, w)) {
            const nextBK: ['path' | 'badluck', 'path' | 'badluck'] = ['badluck', s.branchKind[1]];
            const nextSR: [boolean, boolean] = [isComplete(s, 0), s.stressReturn[1]];
            const nextP: [number, number] = [0, s.pendingAt[1]];
            const nextC: [number, number] = [0, s.clocks[1]];
            const pPlay: [boolean, boolean] = fixed && s.lockstep ? [false, false] : [false, s.playing[1]];
            const pRes: [boolean, boolean] = fixed && s.lockstep ? [false, false] : [false, s.resume[1]];
            out.push({
              action: 'StartBadLuckWorld(1)',
              next: { ...s, screen: 'play', branchKind: nextBK, stressReturn: nextSR, pendingAt: nextP, clocks: nextC, playing: pPlay, resume: pRes },
            });
          }
        }
      }
      if ((s.screen === 'play' || s.screen === 'results') && s.scnLoaded && !s.busy && s.reqSeq < MAX_SEQ) {
        const nextSeq = s.reqSeq + 1;
        out.push({
          action: 'ApplyScenarioStart',
          next: { ...s, reqSeq: nextSeq, inFlightScenario: nextSeq, busy: true, inFlightScnW: s.scnWeights, playing: [false, false], resume: [false, false] },
        });
      }
      if (s.inFlightScenario > 0) {
        const match = s.inFlightScenario === s.reqSeq;
        out.push({
          action: 'ApplyScenarioFinish',
          fair: true,
          next: match
            ? { ...s, inFlightScenario: 0, busy: false, scnWeights: fixed ? s.uiWeights : s.inFlightScnW }
            : { ...s, inFlightScenario: 0 },
        });
      }
      if (s.screen === 'play' && s.scnLoaded && (!fixed || !s.busy) && s.reqSeq < MAX_SEQ) {
        const nextSeq = s.reqSeq + 1;
        out.push({ action: 'ApplyTacticStart', next: { ...s, reqSeq: nextSeq, inFlightTactic: nextSeq } });
      }
      if (s.inFlightTactic > 0) {
        out.push({ action: 'ApplyTacticFinish', fair: true, next: { ...s, inFlightTactic: 0 } });
      }
      if (s.scnLoaded && s.uiWeights === 0) {
        out.push({ action: 'SetWeights', next: { ...s, uiWeights: 1, scnWeights: 1 } });
      }
      if ((s.screen === 'play' || s.screen === 'results') && s.scnLoaded && !s.previewMismatch) {
        for (const w of [1, 2] as const) {
          if (!s.previewRunning) {
            out.push({ action: `RequestPreview(${w})`, next: { ...s, previewRunning: true, previewQueuedFor: w, previewWaiters: w } });
          } else if (s.previewQueuedFor === 0) {
            out.push({ action: `RequestPreview(${w})`, next: { ...s, previewQueuedFor: w, previewWaiters: w } });
          } else if (!fixed && s.previewQueuedFor !== w) {
            out.push({ action: `RequestPreview(${w})`, next: { ...s, previewQueuedFor: w, previewWaiters: s.previewWaiters | w } });
          }
        }
      }
      if (s.previewRunning) {
        const mismatch = s.previewWaiters !== 0 && s.previewWaiters !== s.previewQueuedFor;
        out.push({
          action: 'CompletePreview',
          fair: true,
          next: { ...s, previewRunning: false, previewQueuedFor: 0, previewWaiters: 0, previewMismatch: s.previewMismatch || mismatch },
        });
      }
      return out;
    },
    invariants: [
      { name: 'NoBusyDeadlock', check: (s) => !s.busy || s.inFlightStart === s.reqSeq || s.inFlightScenario === s.reqSeq },
      { name: 'CustomSubmodeSynced', check: (s) => s.screen === 'setup' || !s.customActive },
      { name: 'AutoDraftArmedOnFreshCustom', check: (s) => !(s.screen === 'setup' && s.customActive) || s.autoDraftArmed },
      { name: 'WeightsConsistent', check: (s) => !s.scnLoaded || s.scnWeights === s.uiWeights },
      { name: 'LockstepDecisionStopsAll', check: (s) => !(s.lockstep && ([0, 1] as const).some((w) => !isFinished(s, w) && isDeciding(s, w))) || (!s.playing[0] && !s.playing[1]) },
      { name: 'NoFalseFinishedSave', check: (s) => !s.savedFinished || (isFinished(s, 0) && isFinished(s, 1)) },
      { name: 'NoBadLuckLeakToAlbum', check: (s) => !s.albumHasBadLuck },
      { name: 'PreviewWorldIsolation', check: (s) => !s.previewMismatch },
    ],
    liveness: [
      { name: 'BusyEventuallyClears', trigger: (s) => s.busy, goal: (s) => !s.busy },
    ],
  };
}

// ---------------------------------------------------------------------------
// 2. HighlightsAndOverlays.tla (SM-4, SM-7)
// ---------------------------------------------------------------------------
function highlightsAndOverlaysModel(fixed: boolean): TlaModel<{
  hlEnabled: boolean;
  visible: [boolean, boolean];
  queueLen: [number, number];
  queueEpoch: [number, number];
  lockLine: number[];
  fadeActive: [boolean, boolean];
  fadeEpoch: [number, number];
  staleDropBug: boolean;
  preCardPending: [boolean, boolean];
  playedPre: [boolean, boolean];
  postCardDupBug: boolean;
  translateBusy: boolean;
  cancelErrorBug: boolean;
  kmId: 1 | 2;
  kmLocalDirty: boolean;
  kmLocalLeakBug: boolean;
  curMonth: 1 | 2 | 3;
  draftPlanMonth: 1 | 2 | 3;
  pastPlanSavedBug: boolean;
}> {
  type S = ReturnType<typeof highlightsAndOverlaysModel> extends TlaModel<infer T> ? T : never;
  const set2 = <T,>(a: [T, T], i: 0 | 1, v: T): [T, T] => (i === 0 ? [v, a[1]] : [a[0], v]);
  return {
    name: `HighlightsAndOverlays(Fixed=${fixed})`,
    encode: (s) =>
      `${+s.hlEnabled}|${+s.visible[0]}${+s.visible[1]}|${s.queueLen[0]}${s.queueLen[1]}|${s.queueEpoch[0]}${s.queueEpoch[1]}|${s.lockLine.join(',')}|${+s.fadeActive[0]}${+s.fadeActive[1]}|${s.fadeEpoch[0]}${s.fadeEpoch[1]}|${+s.staleDropBug}|${+s.preCardPending[0]}${+s.preCardPending[1]}|${+s.playedPre[0]}${+s.playedPre[1]}|${+s.postCardDupBug}|${+s.translateBusy}${+s.cancelErrorBug}|${s.kmId}${+s.kmLocalDirty}${+s.kmLocalLeakBug}|${s.curMonth}${s.draftPlanMonth}${+s.pastPlanSavedBug}`,
    init: () => [{
      hlEnabled: true, visible: [true, false], queueLen: [0, 0], queueEpoch: [0, 0], lockLine: [],
      fadeActive: [false, false], fadeEpoch: [0, 0], staleDropBug: false,
      preCardPending: [false, false], playedPre: [false, false], postCardDupBug: false,
      translateBusy: false, cancelErrorBug: false, kmId: 1, kmLocalDirty: false, kmLocalLeakBug: false,
      curMonth: 1, draftPlanMonth: 2, pastPlanSavedBug: false,
    }],
    next: (s) => {
      const out: Transition<S>[] = [];
      // World 0 explores fade-out/swipe/toggle; World 1 explores off-screen preCard (symmetry partition)
      if (s.hlEnabled && s.visible[0] && s.queueLen[0] === 0 && s.queueEpoch[0] < 2) {
        out.push({
          action: 'EnqueueHighlight(1)',
          next: {
            ...s,
            queueLen: set2(s.queueLen, 0, 1),
            queueEpoch: set2(s.queueEpoch, 0, s.queueEpoch[0] + 1),
            lockLine: s.lockLine.includes(0) ? s.lockLine : [...s.lockLine, 0],
          },
        });
      }
      if (s.lockLine[0] === 0 && s.queueLen[0] > 0 && !s.fadeActive[0]) {
        out.push({
          action: 'StartFadeOut(1)',
          next: { ...s, fadeActive: set2(s.fadeActive, 0, true), fadeEpoch: set2(s.fadeEpoch, 0, s.queueEpoch[0]) },
        });
      }
      if (s.visible[0]) {
        out.push({
          action: 'SwipeAway(1)',
          next: {
            ...s,
            visible: set2(s.visible, 0, false),
            queueLen: set2(s.queueLen, 0, 0),
            lockLine: s.lockLine.filter((x) => x !== 0),
            fadeActive: fixed ? set2(s.fadeActive, 0, false) : s.fadeActive,
          },
        });
      } else {
        out.push({ action: 'SwipeBack(1)', next: { ...s, visible: set2(s.visible, 0, true) } });
      }
      if (s.fadeActive[0]) {
        const stale = s.queueLen[0] > 0 && s.fadeEpoch[0] !== s.queueEpoch[0];
        const nextQ = s.queueLen[0] > 0 ? s.queueLen[0] - 1 : 0;
        out.push({
          action: 'FireFadeTimer(1)',
          fair: true,
          next: {
            ...s,
            fadeActive: set2(s.fadeActive, 0, false),
            staleDropBug: s.staleDropBug || stale,
            queueLen: set2(s.queueLen, 0, nextQ),
            lockLine: s.queueLen[0] === 1 ? s.lockLine.filter((x) => x !== 0) : s.lockLine,
          },
        });
      }
      if (!s.visible[1] && !s.preCardPending[1] && !s.playedPre[1] && !s.postCardDupBug) {
        out.push({
          action: 'TriggerOffScreenPreCard(2)',
          next: {
            ...s,
            preCardPending: set2(s.preCardPending, 1, true),
            playedPre: fixed ? set2(s.playedPre, 1, true) : s.playedPre,
          },
        });
      }
      if (s.preCardPending[1]) {
        out.push({
          action: 'DecideAndStepAfterPreCard(2)',
          next: {
            ...s,
            preCardPending: set2(s.preCardPending, 1, false),
            postCardDupBug: s.postCardDupBug || !s.playedPre[1],
          },
        });
      }
      if (s.hlEnabled) {
        out.push({
          action: 'ToggleHighlightsOff',
          next: fixed
            ? { ...s, hlEnabled: false, queueLen: [0, 0], lockLine: [], fadeActive: [false, false] }
            : { ...s, hlEnabled: false },
        });
      }
      if (!s.translateBusy && !s.cancelErrorBug) out.push({ action: 'StartTranslate', next: { ...s, translateBusy: true } });
      else if (s.translateBusy) out.push({ action: 'CancelTranslate', next: { ...s, translateBusy: false, cancelErrorBug: fixed ? s.cancelErrorBug : true } });
      if (!s.kmLocalDirty && s.kmId === 1) out.push({ action: 'EditKmLocal', next: { ...s, kmLocalDirty: true } });
      if (s.kmId === 1) out.push({ action: 'ExternalKmSwitch', next: { ...s, kmId: 2, kmLocalDirty: fixed ? false : s.kmLocalDirty, kmLocalLeakBug: s.kmLocalLeakBug || (!fixed && s.kmLocalDirty) } });
      if (s.curMonth < 3) out.push({ action: 'AdvanceClockWhilePlanOpen', next: { ...s, curMonth: (s.curMonth + 1) as 2 | 3 } });
      const eff = fixed && s.draftPlanMonth <= s.curMonth ? Math.min(3, s.curMonth + 1) : s.draftPlanMonth;
      if (!s.pastPlanSavedBug) out.push({ action: 'SavePlannedEvent', next: { ...s, pastPlanSavedBug: s.pastPlanSavedBug || (eff <= s.curMonth && s.curMonth < 3) } });
      return out;
    },
    invariants: [
      { name: 'DisabledClearsHighlights', check: (s) => s.hlEnabled || (s.lockLine.length === 0 && s.queueLen[0] === 0 && s.queueLen[1] === 0) },
      { name: 'NoStaleFadeDrop', check: (s) => !s.staleDropBug },
      { name: 'NoPostCardDuplicate', check: (s) => !s.postCardDupBug },
      { name: 'CancelNeverErrors', check: (s) => !s.cancelErrorBug },
      { name: 'KmLocalResetOnSwitch', check: (s) => !s.kmLocalLeakBug },
      { name: 'PlanNeverSavedInPast', check: (s) => !s.pastPlanSavedBug },
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. AiSettingsAndRelay.tla (SM-5, SM-6)
// ---------------------------------------------------------------------------
function aiSettingsAndRelayModel(fixed: boolean): TlaModel<{
  aiEnabled: boolean;
  proKeySaved: boolean;
  explicitOff: boolean;
  autoInitDone: boolean;
  toastCount: number;
  verifyActive: boolean;
  verifyAbortedByRerender: boolean;
  probeInFlightFree: boolean;
  quotaPro: boolean;
  staleDowngradeBug: boolean;
  utcDay: 0 | 1;
  dayCount: [number, number];
  reqPhase: ['idle' | 'checked' | 'done', 'idle' | 'checked' | 'done', 'idle' | 'checked' | 'done'];
  reqDay: [0 | 1, 0 | 1, 0 | 1];
  reqReadCount: [number, number, number];
  servedPerDay: [number, number];
  failCount: number;
  oracleAttempts: number;
}> {
  const DAILY_LIMIT = 2;
  const MAX_FAILS = 2;
  type S = ReturnType<typeof aiSettingsAndRelayModel> extends TlaModel<infer T> ? T : never;
  const set3 = <T,>(a: [T, T, T], i: 0 | 1 | 2, v: T): [T, T, T] => (i === 0 ? [v, a[1], a[2]] : i === 1 ? [a[0], v, a[2]] : [a[0], a[1], v]);
  return {
    name: `AiSettingsAndRelay(Fixed=${fixed})`,
    encode: (s) =>
      `${+s.aiEnabled}${+s.proKeySaved}${+s.explicitOff}${+s.autoInitDone}${s.toastCount}|${+s.verifyActive}${+s.verifyAbortedByRerender}${+s.probeInFlightFree}${+s.quotaPro}${+s.staleDowngradeBug}|${s.utcDay}|${s.dayCount[0]},${s.dayCount[1]}|${s.reqPhase.map((p) => p[0]).join('')}|${s.reqDay.join('')}|${s.reqReadCount.join(',')}|${s.servedPerDay.join(',')}|${s.failCount}|${s.oracleAttempts}`,
    init: () => [{
      aiEnabled: false, proKeySaved: false, explicitOff: false, autoInitDone: false, toastCount: 0,
      verifyActive: false, verifyAbortedByRerender: false, probeInFlightFree: false, quotaPro: false, staleDowngradeBug: false,
      utcDay: 0, dayCount: [0, 0], reqPhase: ['idle', 'idle', 'idle'], reqDay: [0, 0, 0], reqReadCount: [0, 0, 0],
      servedPerDay: [0, 0], failCount: 0, oracleAttempts: 0,
    }],
    next: (s) => {
      const out: Transition<S>[] = [];
      if (!s.autoInitDone && !s.explicitOff && !s.aiEnabled) {
        out.push({ action: 'HomeMountAutoEnable', next: { ...s, aiEnabled: true, autoInitDone: true, toastCount: Math.min(2, s.toastCount + 1) } });
      } else if (s.autoInitDone && !fixed && s.toastCount < 2) {
        out.push({ action: 'HomeMountAutoEnable(staleMemo)', next: { ...s, toastCount: s.toastCount + 1 } });
      }
      if (!s.verifyActive && !s.proKeySaved && !s.verifyAbortedByRerender) {
        out.push({ action: 'OpenSettingsAndVerify', next: { ...s, verifyActive: true, probeInFlightFree: true } });
      } else if (s.verifyActive) {
        out.push({
          action: 'ParentRerender',
          next: fixed ? s : { ...s, verifyActive: false, verifyAbortedByRerender: true },
        });
        out.push({
          action: 'ActivateProPass',
          next: { ...s, verifyActive: false, aiEnabled: true, proKeySaved: true, quotaPro: true },
        });
      }
      if (s.probeInFlightFree) {
        out.push({
          action: 'StaleFreeProbeCompletes',
          next: !fixed && s.quotaPro
            ? { ...s, probeInFlightFree: false, quotaPro: false, staleDowngradeBug: true }
            : { ...s, probeInFlightFree: false },
        });
      }
      if (s.aiEnabled && s.proKeySaved && !s.explicitOff) {
        out.push({
          action: 'TurnOffAndReenableBuiltin',
          next: { ...s, explicitOff: true, proKeySaved: fixed ? s.proKeySaved : false },
        });
      }
      for (const w of [0, 1, 2] as const) {
        // Canonical ordering on idle workers cuts 3! symmetric permutations without losing any interleaving
        if (w > 0 && s.reqPhase[w - 1] === 'idle') continue;
        if (s.reqPhase[w] === 'idle' && s.dayCount[s.utcDay] < DAILY_LIMIT) {
          const nextDC: [number, number] = fixed
            ? (s.utcDay === 0 ? [s.dayCount[0] + 1, s.dayCount[1]] : [s.dayCount[0], s.dayCount[1] + 1])
            : s.dayCount;
          out.push({
            action: `RelayBeginRequest(${w + 1})`,
            next: {
              ...s,
              reqPhase: set3(s.reqPhase, w, 'checked'),
              reqDay: set3(s.reqDay, w, s.utcDay),
              reqReadCount: set3(s.reqReadCount, w, s.dayCount[s.utcDay]),
              dayCount: nextDC,
            },
          });
        }
      }
      for (const w of [0, 1, 2] as const) {
        if (s.reqPhase[w] === 'checked') {
          const d = s.reqDay[w];
          const nextServed: [number, number] = d === 0 ? [s.servedPerDay[0] + 1, s.servedPerDay[1]] : [s.servedPerDay[0], s.servedPerDay[1] + 1];
          const nextDC: [number, number] = fixed
            ? s.dayCount
            : (s.utcDay === 0 ? [s.reqReadCount[w] + 1, s.dayCount[1]] : [s.dayCount[0], s.reqReadCount[w] + 1]);
          out.push({
            action: `RelayCommitSuccess(${w + 1})`,
            next: { ...s, reqPhase: set3(s.reqPhase, w, 'done'), servedPerDay: nextServed, dayCount: nextDC },
          });
        }
      }
      if (s.utcDay === 0) out.push({ action: 'AdvanceUtcMidnight', next: { ...s, utcDay: 1 } });
      if (s.oracleAttempts < 3) {
        if (!fixed) {
          out.push({ action: 'RelayBruteForceStatusOracle', next: { ...s, oracleAttempts: s.oracleAttempts + 1 } });
        } else if (s.failCount < MAX_FAILS) {
          out.push({ action: 'RelayBruteForceStatusOracle', next: { ...s, failCount: s.failCount + 1, oracleAttempts: s.oracleAttempts + 1 } });
        }
      }
      return out;
    },
    invariants: [
      { name: 'NoDuplicateAutoToast', check: (s) => s.toastCount <= 1 },
      { name: 'RerenderNeverAbortsVerify', check: (s) => !s.verifyAbortedByRerender },
      { name: 'NoStaleProbeDowngrade', check: (s) => !s.staleDowngradeBug },
      { name: 'ProPassPreservedOnToggle', check: (s) => !(s.aiEnabled && s.explicitOff && !s.proKeySaved) },
      { name: 'RelayQuotaStrictlyBounded', check: (s) => s.servedPerDay[0] <= DAILY_LIMIT && s.servedPerDay[1] <= DAILY_LIMIT },
      {
        name: 'NoSplitDayPollution',
        check: (s) => {
          const anyStartedOnDay1 = ([0, 1, 2] as const).some((w) => s.reqPhase[w] !== 'idle' && s.reqDay[w] === 1);
          return !(s.utcDay === 1 && !anyStartedOnDay1 && s.servedPerDay[1] === 0) || s.dayCount[1] === 0;
        },
      },
      { name: 'OracleRateLimited', check: (s) => s.oracleAttempts <= MAX_FAILS },
    ],
  };
}

// ---------------------------------------------------------------------------
// 4. EngineEmploymentAndEffects.tla (SM-8, SM-11)
// ---------------------------------------------------------------------------
function engineEmploymentModel(fixed: boolean): TlaModel<{
  pack: 'job' | 'study' | 'custom';
  status: 'employed' | 'unemployed' | 'out';
  jobKind: 'private' | 'civil' | 'contract';
  layoffShield: boolean;
  bonusKmQueued: boolean;
  phantomBonusBug: boolean;
  startAfterGeH: boolean;
  startedEmployedBug: boolean;
  burnout: boolean;
  rechargeCleared: boolean;
  outflow: number;
  otherHours: number;
  cash: number;
  anyDebt: boolean;
  liveDebtSeen: boolean;
  probationEnded: boolean;
  probationInExposure: boolean;
  c3WaitDue: 0 | 3;
  c3PausedForPlayer: boolean;
  c3AutoCappedBug: boolean;
}> {
  type S = ReturnType<typeof engineEmploymentModel> extends TlaModel<infer T> ? T : never;
  return {
    name: `EngineEmploymentAndEffects(Fixed=${fixed})`,
    encode: (s) =>
      `${s.pack[0]}${s.status[0]}${s.jobKind[0]}${+s.layoffShield}${+s.bonusKmQueued}${+s.phantomBonusBug}${+s.startAfterGeH}${+s.startedEmployedBug}${+s.burnout}${+s.rechargeCleared}|${s.outflow},${s.otherHours},${s.cash}|${+s.anyDebt}${+s.liveDebtSeen}${+s.probationEnded}${+s.probationInExposure}|${s.c3WaitDue}${+s.c3PausedForPlayer}${+s.c3AutoCappedBug}`,
    init: () => (['job', 'study', 'custom'] as const).map((pack) => ({
      pack,
      status: pack === 'custom' ? 'out' : 'employed',
      jobKind: pack === 'study' ? 'civil' : 'private',
      layoffShield: pack === 'study',
      bonusKmQueued: false, phantomBonusBug: false, startAfterGeH: pack === 'custom', startedEmployedBug: false,
      burnout: true, rechargeCleared: false, outflow: 5, otherHours: 2, cash: 5,
      anyDebt: false, liveDebtSeen: false, probationEnded: false, probationInExposure: true,
      c3WaitDue: 0, c3PausedForPlayer: false, c3AutoCappedBug: false,
    })),
    next: (s) => {
      const out: Transition<S>[] = [];
      if (s.status === 'employed' && s.jobKind === 'civil') {
        out.push({ action: 'QuitCivilViaKS2', next: { ...s, status: 'unemployed', jobKind: fixed ? 'private' : s.jobKind, layoffShield: fixed ? false : s.layoffShield } });
      }
      if (s.status === 'employed' && !s.bonusKmQueued) {
        out.push({
          action: 'QueueBonusAndLoseJobSameMonth',
          next: {
            ...s, bonusKmQueued: true, status: 'unemployed',
            jobKind: fixed && s.jobKind === 'civil' ? 'private' : s.jobKind,
            layoffShield: fixed ? false : s.layoffShield,
          },
        });
      }
      if (s.bonusKmQueued) {
        out.push({ action: 'ResolveQueuedBonusKm', next: { ...s, bonusKmQueued: false, phantomBonusBug: s.phantomBonusBug || (!fixed && s.status !== 'employed') } });
      }
      if (s.pack === 'custom' && s.startAfterGeH && !s.startedEmployedBug) {
        out.push({ action: 'BuildCustomStartAfterGeH', next: fixed ? { ...s, status: 'out' } : { ...s, status: 'employed', startedEmployedBug: true } });
      }
      if (s.burnout && !s.rechargeCleared) {
        out.push({ action: 'ApplyRechargeTactic', next: { ...s, rechargeCleared: true, burnout: fixed ? false : s.burnout } });
      }
      if (s.outflow === 5 && s.otherHours === 2) {
        out.push({ action: 'ApplyLargeExpenseAndHourReduction', next: { ...s, outflow: fixed ? 0 : -2, otherHours: fixed ? 0 : -3 } });
      }
      if (s.status === 'out' && s.cash >= 0) {
        const isFamilyNet = fixed ? s.pack === 'study' : true;
        out.push({ action: 'SpendIntoDebtWhileOut', next: { ...s, cash: -2, liveDebtSeen: true, anyDebt: !isFamilyNet ? true : s.anyDebt } });
      }
      if (!s.probationEnded) {
        out.push({ action: 'PassProbationWindow', next: { ...s, probationEnded: true, probationInExposure: fixed ? false : true } });
      }
      if (s.pack === 'custom' && s.c3WaitDue === 0 && !s.c3PausedForPlayer && !s.c3AutoCappedBug) {
        out.push({ action: 'ChooseC3Wait', next: { ...s, c3WaitDue: 3 } });
      }
      if (s.c3WaitDue === 3) {
        out.push({
          action: 'ResolveC3Wait',
          next: fixed ? { ...s, c3WaitDue: 0, c3PausedForPlayer: true } : { ...s, c3WaitDue: 0, c3AutoCappedBug: true },
        });
      }
      return out;
    },
    invariants: [
      { name: 'CivilExitClearsKindAndShield', check: (s) => s.status !== 'unemployed' || (s.jobKind !== 'civil' && !s.layoffShield) },
      { name: 'NoPhantomBonus', check: (s) => !s.phantomBonusBug },
      { name: 'StartAfterRespected', check: (s) => !s.startedEmployedBug },
      { name: 'RechargeClearsBurnout', check: (s) => !s.rechargeCleared || !s.burnout },
      { name: 'NonNegativeBounds', check: (s) => s.outflow >= 0 && s.otherHours >= 0 },
      { name: 'CustomDebtNeverHidden', check: (s) => !(s.pack === 'custom' && s.liveDebtSeen) || s.anyDebt },
      { name: 'ExpiredProbationZeroExposure', check: (s) => !s.probationEnded || !s.probationInExposure },
      { name: 'DelayedWaitCanPause', check: (s) => !s.c3AutoCappedBug },
    ],
  };
}

// ---------------------------------------------------------------------------
// 5. EngineHousingAndExams.tla (SM-9, SM-10)
// ---------------------------------------------------------------------------
function engineHousingAndExamsModel(fixed: boolean): TlaModel<{
  startedOwner: boolean;
  owns: boolean;
  everOwned: boolean;
  boughtLater: boolean;
  hasLoan: boolean;
  forcedMoveTag: boolean;
  h2Evicted: boolean;
  taxMode: 'rent' | 'mortgage' | 'none';
  roomMoodActive: boolean;
  overlapUntil: -1 | 3;
  pendingPrepay: 0 | 1;
  isPostgradWorld: boolean;
  examStage: 'written' | 'interview' | 'done';
  examFailCount: number;
  examActive: boolean;
  examPassed: boolean;
  withdrawn: boolean;
  hasPassTag: boolean;
  writtenAdjustBug: boolean;
  customStudyingFlag: boolean;
  gradRiskFiredOnNonGrad: boolean;
  ending: 'none' | 'finally_bought' | 'free_renter' | 'eternal_candidate' | 'made_it_in';
}> {
  type S = ReturnType<typeof engineHousingAndExamsModel> extends TlaModel<infer T> ? T : never;
  return {
    name: `EngineHousingAndExams(Fixed=${fixed})`,
    encode: (s) =>
      `${+s.startedOwner}${+s.owns}${+s.everOwned}${+s.boughtLater}${+s.hasLoan}${+s.forcedMoveTag}${+s.h2Evicted}${s.taxMode[0]}${+s.roomMoodActive}${s.overlapUntil}${s.pendingPrepay}|${+s.isPostgradWorld}${s.examStage[0]}${s.examFailCount}${+s.examActive}${+s.examPassed}${+s.withdrawn}${+s.hasPassTag}${+s.writtenAdjustBug}${+s.customStudyingFlag}${+s.gradRiskFiredOnNonGrad}|${s.ending}`,
    init: () => {
      const states: S[] = [];
      for (const startedOwner of [false, true]) {
        for (const isPostgradWorld of [false, true]) {
          states.push({
            startedOwner, owns: startedOwner, everOwned: startedOwner, boughtLater: false, hasLoan: startedOwner,
            forcedMoveTag: false, h2Evicted: false, taxMode: startedOwner ? 'mortgage' : 'rent',
            roomMoodActive: false, overlapUntil: startedOwner ? 3 : -1, pendingPrepay: 0,
            isPostgradWorld, examStage: 'written', examFailCount: 0, examActive: isPostgradWorld,
            examPassed: false, withdrawn: false, hasPassTag: false, writtenAdjustBug: false,
            customStudyingFlag: false, gradRiskFiredOnNonGrad: false, ending: 'none',
          });
        }
      }
      return states;
    },
    next: (s) => {
      const out: Transition<S>[] = [];
      if (s.owns && !s.roomMoodActive) out.push({ action: 'RentOutRoom', next: { ...s, roomMoodActive: true } });
      if (s.owns && s.hasLoan && s.pendingPrepay === 0) out.push({ action: 'QueuePrepay', next: { ...s, pendingPrepay: 1 } });
      if (s.owns) {
        out.push({
          action: 'SellHome',
          next: {
            ...s, owns: false, hasLoan: false,
            taxMode: fixed ? 'rent' : s.taxMode,
            roomMoodActive: fixed ? false : s.roomMoodActive,
            overlapUntil: fixed ? -1 : s.overlapUntil,
            pendingPrepay: fixed ? 0 : s.pendingPrepay,
          },
        });
      } else {
        out.push({
          action: 'BuyHomeLater',
          next: {
            ...s, owns: true, hasLoan: true,
            boughtLater: fixed ? (s.boughtLater || !s.everOwned) : true,
            everOwned: true,
            taxMode: fixed ? 'mortgage' : s.taxMode,
            overlapUntil: 3,
          },
        });
        if (!s.h2Evicted) {
          out.push({ action: 'H2BuyFailsAndEvicts', next: { ...s, h2Evicted: true, forcedMoveTag: fixed ? true : s.forcedMoveTag } });
        }
      }
      if (s.isPostgradWorld && s.examActive && s.examStage === 'written') {
        out.push({ action: 'PassWritten', next: { ...s, examStage: 'interview' } });
      }
      if (s.isPostgradWorld && s.examActive && s.examFailCount < 3) {
        out.push({ action: 'FailCurrentStage', next: { ...s, examActive: false, examFailCount: s.examFailCount + 1 } });
      }
      if (s.isPostgradWorld && !s.examActive && !s.examPassed && s.examFailCount < 3 && (!fixed || !s.withdrawn)) {
        out.push({ action: 'RetakeExam', next: { ...s, examActive: true, examStage: 'written' } });
      }
      if (s.isPostgradWorld && !s.examActive && !s.examPassed && s.examFailCount > 0 && !s.withdrawn && (!fixed || s.examStage === 'interview')) {
        out.push({
          action: 'AdjustAdmit',
          next: {
            ...s, examPassed: true, examStage: 'done',
            writtenAdjustBug: s.writtenAdjustBug || s.examStage === 'written',
            hasPassTag: fixed ? true : s.hasPassTag,
          },
        });
      }
      if (s.isPostgradWorld && !s.withdrawn && (s.examActive || s.examPassed)) {
        out.push({ action: 'WithdrawExam', next: { ...s, examActive: false, examPassed: false, withdrawn: true } });
      }
      if (!s.isPostgradWorld && !s.customStudyingFlag) {
        out.push({ action: 'ApplyCustomStudyingFlagOnNonGrad', next: { ...s, customStudyingFlag: true, gradRiskFiredOnNonGrad: !fixed } });
      }
      if (s.ending === 'none') {
        const ending: S['ending'] =
          s.examPassed && !s.hasPassTag && s.examFailCount >= 3 ? 'eternal_candidate'
            : s.examPassed && s.hasPassTag ? 'made_it_in'
            : s.boughtLater && s.owns ? 'finally_bought'
            : !s.everOwned && !s.forcedMoveTag && s.h2Evicted ? 'free_renter'
            : 'none';
        if (ending !== 'none') out.push({ action: 'EvaluateEnding', next: { ...s, ending } });
      }
      return out;
    },
    invariants: [
      { name: 'EvictedNeverFreeRenter', check: (s) => !s.h2Evicted || (s.forcedMoveTag && s.ending !== 'free_renter') },
      { name: 'FinallyBoughtOnlyForInitialRenter', check: (s) => s.ending !== 'finally_bought' || !s.startedOwner },
      { name: 'TaxModeMatchesOwnership', check: (s) => (!(s.owns && s.hasLoan) || s.taxMode === 'mortgage') && (s.owns || s.taxMode === 'rent') },
      { name: 'SellCleansArtifacts', check: (s) => s.owns || (!s.roomMoodActive && s.overlapUntil === -1 && s.pendingPrepay === 0) },
      { name: 'WithdrawnNeverResurrects', check: (s) => !s.withdrawn || !s.examActive },
      { name: 'NoWrittenAdjust', check: (s) => !s.writtenAdjustBug },
      { name: 'AdmittedGradNeverEternalCandidate', check: (s) => !s.examPassed || (s.hasPassTag && s.ending !== 'eternal_candidate') },
      { name: 'GradRisksIsolatedToPostgrad', check: (s) => !s.gradRiskFiredOnNonGrad },
    ],
  };
}

// ---------------------------------------------------------------------------
// 6. ShopAndStorageQueue.tla (SM-12)
// ---------------------------------------------------------------------------
function shopAndStorageModel(fixed: boolean): TlaModel<{
  issuedWriteVer: number;
  committedWriteVer: number;
  staleReadBug: boolean;
  ctxBlocked: boolean;
  redeemedWhileBlockedBug: boolean;
  paywallOpen: boolean;
  payBusy: boolean;
  silentSideEffectBug: boolean;
  keepsakeStartFailed: boolean;
  keepsakeScreenHijackBug: boolean;
}> {
  type S = ReturnType<typeof shopAndStorageModel> extends TlaModel<infer T> ? T : never;
  return {
    name: `ShopAndStorageQueue(Fixed=${fixed})`,
    encode: (s) =>
      `${s.issuedWriteVer}${s.committedWriteVer}${+s.staleReadBug}|${+s.ctxBlocked}${+s.redeemedWhileBlockedBug}${+s.paywallOpen}${+s.payBusy}${+s.silentSideEffectBug}|${+s.keepsakeStartFailed}${+s.keepsakeScreenHijackBug}`,
    init: () => [{
      issuedWriteVer: 0, committedWriteVer: 0, staleReadBug: false,
      ctxBlocked: true, redeemedWhileBlockedBug: false,
      paywallOpen: true, payBusy: false, silentSideEffectBug: false,
      keepsakeStartFailed: false, keepsakeScreenHijackBug: false,
    }],
    next: (s) => {
      const out: Transition<S>[] = [];
      if (s.issuedWriteVer < 2) out.push({ action: 'IssueWrite', next: { ...s, issuedWriteVer: s.issuedWriteVer + 1 } });
      if (s.committedWriteVer < s.issuedWriteVer) out.push({ action: 'CommitWrite', next: { ...s, committedWriteVer: s.committedWriteVer + 1 } });
      if (fixed) {
        if (s.committedWriteVer === s.issuedWriteVer) out.push({ action: 'ReadStorage', next: s });
      } else {
        out.push({ action: 'ReadStorage', next: { ...s, staleReadBug: s.staleReadBug || s.committedWriteVer < s.issuedWriteVer } });
      }
      if (s.paywallOpen && (!fixed || !s.ctxBlocked)) {
        out.push({ action: 'RedeemCode', next: { ...s, redeemedWhileBlockedBug: s.redeemedWhileBlockedBug || s.ctxBlocked } });
      }
      if (s.ctxBlocked) out.push({ action: 'EarnRequirement', next: { ...s, ctxBlocked: false } });
      if (s.paywallOpen && !s.ctxBlocked && !s.payBusy) out.push({ action: 'StartCheckout', next: { ...s, payBusy: true } });
      if (s.paywallOpen) out.push({ action: 'DismissPaywall', next: { ...s, paywallOpen: false } });
      if (s.payBusy) {
        out.push({
          action: 'CheckoutSettles',
          next: { ...s, payBusy: false, silentSideEffectBug: s.silentSideEffectBug || (!fixed && !s.paywallOpen) },
        });
      }
      if (!s.keepsakeStartFailed) {
        out.push({
          action: 'KeepsakePickGameFails',
          next: { ...s, keepsakeStartFailed: true, keepsakeScreenHijackBug: !fixed },
        });
      }
      return out;
    },
    invariants: [
      { name: 'ReadAfterWriteLinearizable', check: (s) => !s.staleReadBug },
      { name: 'RedeemRespectsEarnedGate', check: (s) => !s.redeemedWhileBlockedBug },
      { name: 'NoSilentCheckoutSideEffect', check: (s) => !s.silentSideEffectBug },
      { name: 'NoKeepsakeHijackOnFailure', check: (s) => !s.keepsakeScreenHijackBug },
    ],
  };
}

describe('TLA+ Exhaustive Model Checking Suite (All 12 Implicit State Machines)', () => {
  function verifySpec<S>(name: string, build: (fixed: boolean) => TlaModel<S>, expectedBugs: number) {
    it(`${name}: Fixed=FALSE finds all ${expectedBugs} counterexamples; Fixed=TRUE passes with 0 violations`, () => {
      const buggy = checkTlaModel(build(false));
      const fixed = checkTlaModel(build(true));

      console.log(
        `[TLA+] ${name} | Buggy: ${buggy.statesExplored} states, ${buggy.violations.length} violations | Fixed: ${fixed.statesExplored} states, ${fixed.transitionsExplored} transitions, ${fixed.violations.length} violations`,
      );
      for (const v of buggy.violations) {
        console.log(`  [CEX] ${v.kind}:${v.name} (len ${v.trace.length}): ${v.trace.map((t) => t.action).join(' -> ')}`);
      }

      expect(buggy.truncated).toBe(false);
      expect(buggy.violations.length).toBe(expectedBugs);
      expect(fixed.truncated).toBe(false);
      expect(fixed.violations).toEqual([]);
    });
  }

  verifySpec('ScreenAndAsyncGame', screenAndAsyncModel, 9);
  verifySpec('HighlightsAndOverlays', highlightsAndOverlaysModel, 6);
  verifySpec('AiSettingsAndRelay', aiSettingsAndRelayModel, 7);
  verifySpec('EngineEmploymentAndEffects', engineEmploymentModel, 8);
  verifySpec('EngineHousingAndExams', engineHousingAndExamsModel, 8);
  verifySpec('ShopAndStorageQueue', shopAndStorageModel, 4);
});
