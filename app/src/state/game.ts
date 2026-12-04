// Game state: one clock per world (worlds play on separate timelines; results merge them on one axis),
// key-moment pauses per world, decisions, guess edits (manual 5.3 S2–S5), rewind-and-branch (6.20) and
// bad-luck replays (6.8). Until 2026-11-19 all worlds shared one clock and a key moment froze every world.
// Phone layout (D61, 2026-11-30): `lockstep` brings the shared clock back there. One ▶ moves every unfinished world a
// month at a time (`tickAll`); a key moment in any world stops them all, the waiting worlds are asked one after another,
// and the group goes on by itself after the last answer. The desktop keeps separate clocks (lockstep off).
import { create } from 'zustand';
import type { Decision, DecisionPick, PlannedEvent, Scenario, Style } from '../engine/types.ts';
import type { Ensemble } from '../engine/ensemble.ts';
import { simulatePath } from '../engine/ensemble.ts';
import { simulateWorld, type RunResult } from '../engine/sim.ts';
import { badLuckReport } from '../engine/badluck.ts';
import { CONTENT } from '../content/index.ts';
import { BAD_LUCK, badLuckBadgeId } from '../content/badluck.ts';
import { ensembleAsync } from '../worker/client.ts';
import { awardBadge, migrateSave, saveGame, savedCharacter, type SavedGame } from '../lib/storage.ts';
import { useCharacter } from '../ui/world/characters.ts';
import { uuid } from '../lib/format.ts';
import { archiveBranch, metaOf, newMeta, rewindDecisions, toBranch, type Branch, type BranchMeta } from '../lib/branches.ts';

export type Screen = 'home' | 'setup' | 'studySetup' | 'setup_housing' | 'loading' | 'play' | 'results' | 'album' | 'shop' | 'keepsake';
export interface WorldPath { run: number; decisions: Decision[]; result: RunResult; meta: BranchMeta }
export type Speed = 1 | 2 | 4;

interface GameState {
  screen: Screen;
  scn?: Scenario;
  ens?: Ensemble;
  paths: WorldPath[];
  /** Months shown per world (0 = decision day). */
  clocks: number[];
  /** Earliest world clock: the month every world has reached (same-month comparison, planned events). */
  month: number;
  /** Per world: the clock is running. */
  playing: boolean[];
  speed: Speed;
  /** Per world: start running again after the pending key moment is decided (lockstep: after every waiting world is decided). */
  resume: boolean[];
  /** Shared clock (phone layout, D61): worlds move together and a key moment in one stops all. */
  lockstep: boolean;
  weights: Scenario['weights'];
  busy: boolean;
  error?: string;
  /** Archived branches per world (6.20); the current path of each world is in `paths`. */
  branches: Branch[][];
  /** Per world: the archived branch to restore when the bad-luck run being played ends. */
  stressReturn: (string | null)[];
  /** Bad-luck branches finished on the last arrival at results, and whether they survived. */
  lastStress: { branchId: string; survived: boolean }[];
  createdAt?: string;
  /** Screen the user opened the album from, so "← 返回" returns there instead of guessing. */
  albumFrom: Screen;

  go: (s: Screen) => void;
  start: (scn: Scenario, restore?: SavedGame) => Promise<void>;
  /** Run world `wi`'s clock, or every world's when `wi` is omitted (from the start if they are all at the end). */
  play: (wi?: number) => void;
  pause: (wi?: number) => void;
  setSpeed: (s: Speed) => void;
  seek: (wi: number, m: number) => void;
  tick: (wi: number) => void;
  /** Shared clock (D61): turn it on or off; worlds that were running keep running under the other clock. */
  setLockstep: (on: boolean) => void;
  /** Shared clock (D61): every unfinished world at the shared month moves one month on (worlds ahead wait for it). */
  tickAll: () => void;
  decide: (wi: number, pick: DecisionPick, note?: string) => void;
  /** Injects a tactical PlannedEvent into world `wi` without interrupting playback, refreshing the ensemble in background. */
  applyTactic: (wi: number, event: PlannedEvent) => Promise<void>;
  applyScenario: (scn: Scenario) => Promise<void>;
  changeStyle: (style: Style) => Promise<void>;
  replay: (mode: 'same' | 'another' | 'hard') => void;
  setWeights: (w: Scenario['weights']) => void;
  /** Rewind world `wi` to its decision at `index`: the current path is archived, the choices before it are kept. */
  rewind: (wi: number, index: number) => void;
  /** Replay world `wi` in bad-luck mode (6.8); the current path comes back when it ends. */
  startBadLuck: (wi: number) => void;
  /** Make an archived branch the current path of its world (the current one is archived). */
  switchBranch: (wi: number, branchId: string) => void;
  deleteBranch: (wi: number, branchId: string) => void;
}

const nowIso = () => new Date().toISOString();

/** Simulates one world's path; bad-luck branches replay with the pack's overlay. */
export function simBranch(scn: Scenario, wi: number, run: number, decisions: Decision[], kind: BranchMeta['kind']): RunResult {
  const overlay = kind === 'badluck' ? BAD_LUCK[scn.pack] : undefined;
  if (overlay) return simulateWorld(scn, CONTENT, wi, { run, mode: 'path', decisions, record: true, badLuck: overlay });
  return simulatePath(scn, CONTENT, wi, run, decisions);
}

function simAll(scn: Scenario, paths: { run: number; decisions: Decision[]; meta?: BranchMeta }[]): WorldPath[] {
  return paths.map((p, wi) => {
    const meta = p.meta ?? newMeta();
    return { run: p.run, decisions: p.decisions, meta, result: simBranch(scn, wi, p.run, p.decisions, meta.kind) };
  });
}

/** Archives a world's current path if it reached the horizon. */
function archived(scn: Scenario, branches: Branch[][], wi: number, p: WorldPath, keepId?: string | null): Branch[][] {
  if (!p.result.complete) return branches;
  const out = branches.slice();
  out[wi] = archiveBranch(out[wi] ?? [], toBranch(p.meta, scn.options[wi].id, p.run, p.decisions), keepId);
  return out;
}

/** Ends finished bad-luck runs: archives them, awards the badge, restores the path played before. */
function finishStress(s: GameState): Partial<GameState> | null {
  const scn = s.scn;
  if (!scn) return null;
  const H = scn.horizonMonths;
  let branches = s.branches;
  const stressReturn = s.stressReturn.slice();
  const paths = s.paths.slice();
  const clocks = s.clocks.slice();
  const lastStress: GameState['lastStress'] = [];
  paths.forEach((p, wi) => {
    if (p.meta.kind !== 'badluck' || !isFinished(paths, clocks, wi, H)) return;
    branches = archived(scn, branches, wi, p);
    lastStress.push({ branchId: p.meta.id, survived: badLuckReport(p.result).verdict === 'survives' });
    const back = branches[wi].find((b) => b.id === stressReturn[wi]) ?? [...branches[wi]].reverse().find((b) => b.kind === 'path');
    if (back) {
      branches = branches.slice();
      branches[wi] = branches[wi].filter((b) => b.id !== back.id);
      paths[wi] = { run: back.run, decisions: back.decisions, meta: metaOf(back), result: simBranch(scn, wi, back.run, back.decisions, back.kind) };
      clocks[wi] = reachableOf(paths[wi], H);
    }
    stressReturn[wi] = null;
  });
  if (!lastStress.length) return null;
  const now = nowIso();
  if (lastStress.some((x) => x.survived)) void awardBadge(badLuckBadgeId(scn.pack), now);
  return { branches, stressReturn, paths, ...withClocks(clocks), lastStress };
}

/** Last month world `p` can show without passing its pending key moment. */
export function reachableOf(p: WorldPath, H: number): number {
  return p.result.pending ? Math.min(H, p.result.pending.t - 1) : H;
}

/** World `wi` is waiting for the player at a key moment (its clock is right before it). */
export function isDeciding(paths: WorldPath[], clocks: number[], wi: number): boolean {
  const p = paths[wi]?.result.pending;
  return !!p && (clocks[wi] ?? 0) >= p.t - 1;
}

/** World `wi` has been started (a month-1 key moment still waits for ▶, D50). */
export function isStarted(s: { clocks: number[]; playing: boolean[]; resume: boolean[] }, wi: number): boolean {
  return (s.clocks[wi] ?? 0) > 0 || !!s.playing[wi] || !!s.resume[wi];
}

/** World `wi` has played to the horizon. */
export function isFinished(paths: WorldPath[], clocks: number[], wi: number, H: number): boolean {
  return !!paths[wi]?.result.complete && (clocks[wi] ?? 0) >= H;
}

const minOf = (xs: number[]) => (xs.length ? Math.min(...xs) : 0);

/** Shared clock (D61): the worlds waiting for the player, in world order (a month-1 key moment only once started). */
export function decisionQueue(s: { paths: WorldPath[]; clocks: number[]; playing: boolean[]; resume: boolean[] }, H: number): number[] {
  return s.paths.flatMap((_, wi) => (!isFinished(s.paths, s.clocks, wi, H) && isStarted(s, wi) && isDeciding(s.paths, s.clocks, wi) ? [wi] : []));
}
const clamped = (paths: WorldPath[], clocks: number[], H: number) => clocks.map((c, wi) => Math.max(0, Math.min(c, reachableOf(paths[wi], H))));
/** State patch for new clocks (keeps `month` in step). */
const withClocks = (clocks: number[]) => ({ clocks, month: minOf(clocks) });
const setAt = <T,>(xs: T[], i: number, v: T): T[] => xs.map((x, j) => (j === i ? v : x));

function persist(s: GameState) {
  if (!s.scn) return;
  const now = nowIso();
  const H = s.scn.horizonMonths;
  const allFinished = s.paths.length > 0 && s.paths.every((_, wi) => isFinished(s.paths, s.clocks, wi, H));
  void saveGame({
    id: s.scn.id, schemaVersion: 2, title: s.scn.title, scn: s.scn, character: useCharacter.getState().id,
    runs: s.paths.map((p) => p.run), decisions: s.paths.map((p) => p.decisions),
    month: s.month, clocks: s.clocks, finished: s.screen === 'results' && allFinished, updatedAt: now, createdAt: s.createdAt ?? s.scn.createdAt,
    meta: s.paths.map((p) => ({ ...p.meta, updatedAt: now })), branches: s.branches, stressReturn: s.stressReturn,
  });
}

// Monotonic tokens to ignore stale async Worker responses when the user starts a new run, leaves, or edits again.
let reqSeq = 0;
let tacticEnsSeq = 0;
let handlingPop = false;
let historyBound = false;

function syncHistory(next: Screen, replace = false) {
  if (handlingPop || next === 'loading') return;
  if (typeof window === 'undefined' || !window.history?.pushState) return;
  try {
    const cur = (window.history.state as { screen?: Screen } | null)?.screen;
    if (replace || cur === next) window.history.replaceState({ screen: next }, '');
    else window.history.pushState({ screen: next }, '');
  } catch { /* ignore restricted history environments */ }
}

/** Wires browser / phone back button to in-app screen transitions instead of exiting the site. */
export function initHistoryNav(): void {
  if (historyBound || typeof window === 'undefined' || !window.history?.replaceState) return;
  historyBound = true;
  try { window.history.replaceState({ screen: useGame.getState().screen }, ''); } catch { /* ignore */ }
  window.addEventListener('popstate', (ev) => {
    const raw = (ev.state as { screen?: Screen } | null)?.screen ?? 'home';
    const s = useGame.getState();
    const needsScn = raw === 'play' || raw === 'results';
    const target: Screen = (needsScn && !s.scn) || raw === 'loading' ? 'home' : raw;
    handlingPop = true;
    try { s.go(target); } finally { handlingPop = false; }
  });
}

export const useGame = create<GameState>((set, get) => ({
  screen: 'home',
  paths: [],
  clocks: [],
  month: 0,
  playing: [],
  speed: 1,
  resume: [],
  lockstep: false,
  weights: { money: 0.25, time: 0.25, risk: 0.25, emotion: 0.25 },
  busy: false,
  branches: [],
  stressReturn: [],
  lastStress: [],
  albumFrom: 'home',

  go: (target) => {
    const prev = get();
    const screen: Screen = (target === 'play' || target === 'results') && !prev.scn ? 'home' : target;
    // Invalidate any in-flight start/applyScenario when leaving loading or entering home/setup wizards.
    const cancelAsync = prev.screen === 'loading' || screen === 'home' || screen === 'setup' || screen === 'studySetup' || screen === 'setup_housing';
    if (cancelAsync) { reqSeq++; tacticEnsSeq++; }
    const done = screen === 'results' ? finishStress(prev) : null;
    const albumFrom = screen === 'album' && prev.screen !== 'album' ? (prev.screen === 'loading' ? 'home' : prev.screen) : prev.albumFrom;
    set({
      screen,
      albumFrom,
      ...(cancelAsync ? { busy: false } : {}),
      ...(screen === 'home' ? { error: undefined } : {}),
      playing: prev.playing.map(() => false),
      resume: prev.resume.map(() => false),
      ...(done ?? {}),
    });
    syncHistory(screen);
    // Arriving at results marks the save finished (only when all worlds actually finished).
    if (done || screen === 'results') persist(get());
  },

  start: async (scn, restore) => {
    const mySeq = ++reqSeq;
    tacticEnsSeq++;
    set({ screen: 'loading', busy: true, error: undefined, playing: [], resume: [] });
    try {
      const ens = await ensembleAsync(scn);
      if (mySeq !== reqSeq) return; // superseded by a newer start() or navigation
      if (restore) useCharacter.getState().pick(savedCharacter(restore));
      const saved = restore ? migrateSave(restore) : null;
      const paths = simAll(scn, scn.options.map((_, wi) => ({
        run: saved?.runs[wi] ?? ens.worlds[wi].typicalRun,
        decisions: saved?.decisions[wi] ?? [],
        meta: saved?.meta[wi],
      })));
      const clocks = clamped(paths, scn.options.map((_, wi) => saved?.clocks?.[wi] ?? saved?.month ?? 0), scn.horizonMonths);
      const nextScreen: Screen = saved?.finished ? 'results' : 'play';
      set({
        scn, ens, paths, ...withClocks(clocks), playing: clocks.map(() => false), resume: clocks.map(() => false),
        screen: nextScreen, busy: false, weights: scn.weights,
        branches: saved?.branches ?? scn.options.map(() => []), stressReturn: saved?.stressReturn ?? scn.options.map(() => null),
        lastStress: [], createdAt: saved?.createdAt ?? nowIso(),
      });
      syncHistory(nextScreen);
      persist(get());
    } catch (e) {
      if (mySeq !== reqSeq) return;
      set({ screen: 'home', busy: false, error: String(e) });
      syncHistory('home', true);
    }
  },

  play: (wi) => {
    const s = get();
    if (!s.scn) return;
    const H = s.scn.horizonMonths;
    const all = s.paths.map((_, i) => i);
    const which = wi === undefined ? all : [wi];
    let clocks = s.clocks.slice();
    // A finished world replays from the start; "play all" restarts only when every world is finished.
    const allDone = all.every((i) => isFinished(s.paths, clocks, i, H));
    for (const i of which) if (wi !== undefined ? isFinished(s.paths, clocks, i, H) : allDone) clocks[i] = 0;
    clocks = clamped(s.paths, clocks, H);
    if (s.lockstep) {
      // Shared clock: the whole group runs, or (a world is at a key moment) waits for the answers and then runs.
      const open = all.filter((i) => !isFinished(s.paths, clocks, i, H));
      const asking = open.some((i) => isDeciding(s.paths, clocks, i));
      set({ ...withClocks(clocks), playing: all.map((i) => !asking && open.includes(i)), resume: all.map((i) => asking && open.includes(i)) });
      return;
    }
    const playing = s.playing.slice();
    const resume = s.resume.slice();
    for (const i of which) {
      if (isDeciding(s.paths, clocks, i)) { resume[i] = true; continue; }
      if (clocks[i] < H) playing[i] = true;
    }
    set({ ...withClocks(clocks), playing, resume });
  },
  pause: (wi) => {
    const s = get();
    const hit = (i: number) => wi === undefined || i === wi;
    set({ playing: s.playing.map((p, i) => (hit(i) ? false : p)), resume: s.resume.map((r, i) => (hit(i) ? false : r)) });
  },
  setSpeed: (speed) => set({ speed }),
  seek: (wi, m) => {
    const s = get();
    if (!s.scn) return;
    const clocks = clamped(s.paths, setAt(s.clocks, wi, m), s.scn.horizonMonths);
    const playing = s.lockstep ? s.playing.map(() => false) : setAt(s.playing, wi, false);
    const resume = s.lockstep ? s.resume.map(() => false) : setAt(s.resume, wi, false);
    set({ ...withClocks(clocks), playing, resume });
  },

  setLockstep: (on) => {
    const s = get();
    if (s.lockstep === on) return;
    // Worlds that were running (or waiting to run after a decision) keep going under the other clock.
    const running = s.playing.some(Boolean) || s.resume.some(Boolean);
    set({ lockstep: on, playing: s.playing.map(() => false), resume: s.resume.map(() => false) });
    if (running) get().play();
  },

  tickAll: () => {
    const s = get();
    if (!s.scn || !s.lockstep || !s.playing.some(Boolean)) return;
    const H = s.scn.horizonMonths;
    const all = s.paths.map((_, i) => i);
    const openAt = (clocks: number[]) => all.filter((i) => !isFinished(s.paths, clocks, i, H));
    const stopFor = (clocks: number[]) => {
      const open = openAt(clocks);
      return { playing: all.map(() => false), resume: all.map((i) => open.includes(i)) };
    };
    // A world already at a key moment (a branch switched in, a world rewound): the group waits for the answer first.
    if (openAt(s.clocks).some((i) => isDeciding(s.paths, s.clocks, i))) { set(stopFor(s.clocks)); return; }
    const open = openAt(s.clocks);
    const low = minOf(open.map((i) => s.clocks[i]));
    // Worlds ahead of the shared month (clocks drifted apart on the desktop, or a world was replayed) wait for the others.
    const clocks = s.clocks.map((c, i) => (open.includes(i) && c === low ? c + 1 : c));
    const asking = openAt(clocks).some((i) => isDeciding(s.paths, clocks, i));
    const now = openAt(clocks);
    set({ ...withClocks(clocks), ...(asking ? stopFor(clocks) : { playing: all.map((i) => now.includes(i)), resume: all.map(() => false) }) });
    if (asking || now.length < open.length) persist(get());
  },

  tick: (wi) => {
    const s = get();
    if (!s.scn || !s.playing[wi]) return;
    const H = s.scn.horizonMonths;
    if (isDeciding(s.paths, s.clocks, wi) || s.clocks[wi] >= H) {
      set({ playing: setAt(s.playing, wi, false), resume: setAt(s.resume, wi, isDeciding(s.paths, s.clocks, wi)) });
      return;
    }
    const clocks = setAt(s.clocks, wi, s.clocks[wi] + 1);
    // Arriving right before a key moment stops this world (only this one) until the player decides.
    const deciding = isDeciding(s.paths, clocks, wi);
    const stop = deciding || clocks[wi] >= H;
    set({
      ...withClocks(clocks),
      playing: stop ? setAt(s.playing, wi, false) : s.playing,
      resume: stop ? setAt(s.resume, wi, deciding) : s.resume,
    });
    if (stop) persist(get());
  },

  decide: (wi, pick, note) => {
    const s = get();
    if (!s.scn || !isDeciding(s.paths, s.clocks, wi)) return;
    const p = s.paths[wi].result.pending!;
    const d: Decision = { id: uuid(), worldId: p.worldId, keyMomentId: p.keyMomentId, occurrence: p.occurrence, t: p.t, pick, note: note?.trim() || undefined };
    const paths = s.paths.slice();
    const decisions = [...paths[wi].decisions, d];
    paths[wi] = { ...paths[wi], decisions, result: simBranch(s.scn, wi, paths[wi].run, decisions, paths[wi].meta.kind) };
    if (s.lockstep) {
      // Shared clock: the group goes on by itself once no world is waiting any more.
      const H = s.scn.horizonMonths;
      const waiting = decisionQueue({ paths, clocks: s.clocks, playing: s.playing, resume: s.resume }, H);
      if (waiting.length) set({ paths });
      else set({ paths, playing: s.resume.map((r, i) => r && !isFinished(paths, s.clocks, i, H)), resume: s.resume.map(() => false) });
      persist(get());
      return;
    }
    const again = isDeciding(paths, s.clocks, wi);
    set({ paths, playing: setAt(s.playing, wi, !again && s.resume[wi]), resume: setAt(s.resume, wi, again && s.resume[wi]) });
    persist(get());
  },

  applyTactic: async (_wi, event) => {
    const s0 = get();
    if (!s0.scn || s0.busy) return;
    const nextScn: Scenario = { ...s0.scn, plannedEvents: [...s0.scn.plannedEvents, event], updatedAt: nowIso() };
    const paths = simAll(nextScn, s0.paths.map((p) => ({ run: p.run, decisions: p.decisions, meta: p.meta })));
    set({ scn: nextScn, paths, ...withClocks(clamped(paths, s0.clocks, nextScn.horizonMonths)) });
    persist(get());
    // Track background tactic ensemble separately from reqSeq so it can never orphan applyScenario's busy flag.
    const myTacticSeq = ++tacticEnsSeq;
    const baseReqSeq = reqSeq;
    try {
      const ens = await ensembleAsync(nextScn);
      if (myTacticSeq !== tacticEnsSeq || baseReqSeq !== reqSeq || get().scn !== nextScn) return;
      set({ ens });
    } catch {
      /* keep prior ensemble if background worker fails */
    }
  },

  applyScenario: async (scn) => {
    const mySeq = ++reqSeq;
    tacticEnsSeq++;
    const s0 = get();
    set({ busy: true, error: undefined, playing: s0.playing.map(() => false), resume: s0.resume.map(() => false) });
    try {
      const ens = await ensembleAsync(scn);
      if (mySeq !== reqSeq) return; // superseded by a newer edit/start/navigation
      const cur = get();
      // Preserve any concurrent user weight edits made while the worker was recomputing.
      const mergedScn: Scenario = { ...scn, weights: cur.weights };
      const paths = simAll(mergedScn, cur.paths.map((p) => ({ run: p.run, decisions: p.decisions, meta: p.meta })));
      set({ scn: mergedScn, ens, paths, ...withClocks(clamped(paths, cur.clocks, mergedScn.horizonMonths)), busy: false });
      persist(get());
    } catch (e) {
      if (mySeq !== reqSeq) return;
      set({ busy: false, error: String(e) });
    }
  },

  changeStyle: async (style) => {
    const s = get();
    if (!s.scn) return;
    await get().applyScenario({ ...s.scn, style, updatedAt: nowIso() });
  },

  replay: (mode) => {
    const s = get();
    if (!s.scn || !s.ens) return;
    const shared = Math.floor(Math.random() * s.ens.runs); // "another future": same luck in every world (CRN)
    // Strip one-shot tactics from the previous playthrough so replay starts with fresh tactic charges.
    const cleanPlanned = s.scn.plannedEvents.filter((pe) => !pe.id.startsWith('tac:'));
    const nextScn = cleanPlanned.length === s.scn.plannedEvents.length ? s.scn : { ...s.scn, plannedEvents: cleanPlanned, updatedAt: nowIso() };
    // Finished paths are kept as branches, so the new playthrough can be compared with them.
    let branches = s.branches;
    s.paths.forEach((p, wi) => { if (p.meta.kind === 'path') branches = archived(nextScn, branches, wi, p); });
    const paths = simAll(nextScn, s.paths.map((p, wi) => ({
      run: mode === 'same' ? p.run : mode === 'hard' ? s.ens!.worlds[wi].hardRun : shared,
      decisions: [],
      meta: newMeta('path', { parentId: p.meta.id }),
    })));
    const zeros = paths.map(() => 0);
    set({
      scn: nextScn, paths, branches, stressReturn: s.paths.map(() => null), lastStress: [],
      ...withClocks(clamped(paths, zeros, nextScn.horizonMonths)),
      playing: paths.map(() => false), resume: paths.map(() => false), screen: 'play',
    });
    syncHistory('play');
    persist(get());
  },

  setWeights: (weights) => {
    const s = get();
    if (!s.scn) { set({ weights }); return; }
    set({ weights, scn: { ...s.scn, weights, updatedAt: nowIso() } });
    persist(get());
  },

  rewind: (wi, index) => {
    const s = get();
    if (!s.scn) return;
    const cur = s.paths[wi];
    const target = cur.decisions[index];
    if (!target || cur.meta.kind !== 'path') return;
    const H = s.scn.horizonMonths;
    const worldId = s.scn.options[wi].id;
    // Drop tactics deployed strictly at or after the rewound decision month in this world.
    const cleanPlanned = s.scn.plannedEvents.filter(
      (pe) => !(pe.id.startsWith('tac:') && Array.isArray(pe.worlds) && pe.worlds.length === 1 && pe.worlds[0] === worldId && pe.month >= target.t),
    );
    const nextScn = cleanPlanned.length === s.scn.plannedEvents.length ? s.scn : { ...s.scn, plannedEvents: cleanPlanned, updatedAt: nowIso() };
    const branches = archived(nextScn, s.branches, wi, cur, s.stressReturn[wi]);
    const decisions = rewindDecisions(cur.decisions, index);
    const meta = newMeta('path', { parentId: cur.meta.id, fork: { keyMomentId: target.keyMomentId, occurrence: target.occurrence, t: target.t } });
    const paths = s.paths.slice();
    paths[wi] = { run: cur.run, decisions, meta, result: simBranch(nextScn, wi, cur.run, decisions, 'path') };
    const clocks = setAt(s.clocks, wi, reachableOf(paths[wi], H));
    const playing = s.lockstep ? s.playing.map(() => false) : setAt(s.playing, wi, false);
    const resume = s.lockstep ? paths.map((_, i) => !isFinished(paths, clocks, i, H)) : setAt(s.resume, wi, true);
    set({ scn: nextScn, paths, branches, ...withClocks(clocks), playing, resume, screen: 'play' });
    syncHistory('play');
    persist(get());
  },

  startBadLuck: (wi) => {
    const s = get();
    const overlay = s.scn ? BAD_LUCK[s.scn.pack] : undefined;
    if (!s.scn || !overlay) return;
    const cur = s.paths[wi];
    if (cur.meta.kind === 'badluck' || !cur.result.complete) return;
    const keepId = cur.meta.id;
    const branches = archived(s.scn, s.branches, wi, cur, keepId);
    const stressReturn = s.stressReturn.slice();
    stressReturn[wi] = keepId;
    const meta = newMeta('badluck', { overlayId: `${overlay.id}@${overlay.version}`, parentId: cur.meta.id });
    const paths = s.paths.slice();
    paths[wi] = { run: cur.run, decisions: [], meta, result: simBranch(s.scn, wi, cur.run, [], 'badluck') };
    const playing = s.lockstep ? s.playing.map(() => false) : setAt(s.playing, wi, false);
    const resume = s.lockstep ? s.resume.map(() => false) : setAt(s.resume, wi, false);
    set({ paths, branches, stressReturn, ...withClocks(setAt(s.clocks, wi, 0)), playing, resume, screen: 'play', lastStress: [] });
    syncHistory('play');
    persist(get());
  },

  switchBranch: (wi, branchId) => {
    const s = get();
    if (!s.scn) return;
    const b = s.branches[wi]?.find((x) => x.id === branchId);
    if (!b || b.kind !== 'path') return;
    // Remove target branch BEFORE archiving current path so switching at MAX_PATH_BRANCHES never evicts an older branch.
    const withoutTarget = s.branches.slice();
    withoutTarget[wi] = (withoutTarget[wi] ?? []).filter((x) => x.id !== b.id);
    const branches = archived(s.scn, withoutTarget, wi, s.paths[wi], s.stressReturn[wi]);
    const paths = s.paths.slice();
    paths[wi] = { run: b.run, decisions: b.decisions, meta: metaOf(b), result: simBranch(s.scn, wi, b.run, b.decisions, 'path') };
    const stressReturn = s.paths[wi].meta.kind === 'badluck' ? setAt(s.stressReturn, wi, null) : s.stressReturn;
    const playing = s.lockstep ? s.playing.map(() => false) : setAt(s.playing, wi, false);
    const resume = s.lockstep ? s.resume.map(() => false) : setAt(s.resume, wi, false);
    set({ paths, branches, stressReturn, playing, resume, ...withClocks(clamped(paths, s.clocks, s.scn.horizonMonths)) });
    persist(get());
  },

  deleteBranch: (wi, branchId) => {
    const s = get();
    const branches = s.branches.slice();
    branches[wi] = (branches[wi] ?? []).filter((x) => x.id !== branchId);
    const stressReturn = s.stressReturn[wi] === branchId ? setAt(s.stressReturn, wi, null) : s.stressReturn;
    set({ branches, stressReturn });
    persist(get());
  },
}));
