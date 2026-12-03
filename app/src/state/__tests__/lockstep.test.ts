// Shared clock on the phone layout (D61): one ▶ moves every world together, a key moment in any world stops all of them,
// the waiting worlds are answered one after another and the group goes on by itself; finished worlds never block.
import { beforeEach, describe, expect, it } from 'vitest';
import { decisionQueue, isDeciding, isFinished, simBranch, useGame, type WorldPath } from '../game.ts';
import { newMeta } from '../../lib/branches.ts';
import { xiaoZhou } from '../../engine/__tests__/study.fixtures.ts';

const scn = xiaoZhou();
const H = scn.horizonMonths;
const g = () => useGame.getState();

function fresh(clocks?: number[]) {
  const paths: WorldPath[] = scn.options.map((_, wi) => ({ run: 7, decisions: [], meta: newMeta(), result: simBranch(scn, wi, 7, [], 'path') }));
  const c = clocks ?? paths.map(() => 0);
  useGame.setState({ scn, paths, clocks: c, month: Math.min(...c), playing: paths.map(() => false), resume: paths.map(() => false), lockstep: false, screen: 'play', branches: paths.map(() => []), stressReturn: paths.map(() => null) });
  g().setLockstep(true);
}
const queue = () => decisionQueue(g(), H);
/** Ticks until the group stops (a key moment, or every world finished); returns the number of ticks. */
function runUntilStop(max = 400) {
  let n = 0;
  while (g().playing.some(Boolean) && n < max) { g().tickAll(); n++; }
  return n;
}
/** Answers every waiting world with its first option, in queue order. */
function answerAll() {
  for (let guard = 0; queue().length && guard < 20; guard++) {
    const wi = queue()[0];
    g().decide(wi, { kind: 'option', optionId: g().paths[wi].result.pending!.options[0].id });
  }
}

describe('shared clock (state/game.ts lockstep, D61)', () => {
  beforeEach(() => fresh());

  it('a tick moves every unfinished world one month, all on the same month', () => {
    g().play();
    if (!g().playing.some(Boolean)) answerAll(); // a key moment in month 1
    const before = g().clocks.slice();
    g().tickAll();
    const after = g().clocks;
    after.forEach((c, wi) => expect(c).toBe(before[wi] + 1));
    expect(new Set(after).size).toBe(1);
  });

  it('a key moment in any world stops every world; answering all of them resumes the group by itself', () => {
    g().play();
    if (!g().playing.some(Boolean)) answerAll();
    runUntilStop();
    const q = queue();
    expect(q.length).toBeGreaterThan(0);
    expect(g().playing.every((p) => !p)).toBe(true);
    // every world stands on the same month while the questions are asked
    expect(new Set(g().clocks).size).toBe(1);
    // answering one world while another still waits keeps everything stopped
    if (q.length > 1) {
      g().decide(q[0], { kind: 'option', optionId: g().paths[q[0]].result.pending!.options[0].id });
      expect(g().playing.every((p) => !p)).toBe(true);
    }
    answerAll();
    expect(queue()).toEqual([]);
    expect(g().playing.some(Boolean)).toBe(true);
  });

  it('the whole game plays to the end with the queue answered each time, every world reaching the horizon', () => {
    g().play();
    let stops = 0;
    for (let guard = 0; guard < 60; guard++) {
      if (!g().playing.some(Boolean)) {
        if (!queue().length) break;
        stops++;
        // at each stop every waiting world is right before its key moment
        for (const wi of queue()) expect(isDeciding(g().paths, g().clocks, wi)).toBe(true);
        answerAll();
      }
      runUntilStop();
    }
    expect(stops).toBeGreaterThan(0);
    g().paths.forEach((_, wi) => expect(isFinished(g().paths, g().clocks, wi, H)).toBe(true));
  });

  it('a finished world does not block the others, and worlds ahead wait for the shared month', () => {
    // world 0 already at the horizon (finished), world 2 ahead of world 1
    const paths: WorldPath[] = scn.options.map((_, wi) => ({ run: 7, decisions: [], meta: newMeta(), result: simBranch(scn, wi, 7, [], 'path') }));
    // auto-decide world 0 so its path is complete
    let p0 = paths[0];
    for (let i = 0; p0.result.pending && i < 20; i++) {
      const pend = p0.result.pending;
      const decisions = [...p0.decisions, { id: `d${i}`, worldId: pend.worldId, keyMomentId: pend.keyMomentId, occurrence: pend.occurrence, t: pend.t, pick: { kind: 'option' as const, optionId: pend.options[0].id } }];
      p0 = { ...p0, decisions, result: simBranch(scn, 0, 7, decisions, 'path') };
    }
    paths[0] = p0;
    const reach2 = Math.min(3, paths[2].result.pending ? paths[2].result.pending.t - 2 : 3);
    useGame.setState({ paths, clocks: [H, 0, Math.max(1, reach2)], playing: [false, false, false], resume: [false, false, false] });
    expect(isFinished(g().paths, g().clocks, 0, H)).toBe(true);
    g().play();
    expect(g().playing[0]).toBe(false);
    if (!g().playing.some(Boolean)) answerAll();
    const c2 = g().clocks[2];
    g().tickAll();
    expect(g().clocks[0]).toBe(H);   // finished: stays
    expect(g().clocks[1]).toBe(1);   // behind: moves
    expect(g().clocks[2]).toBe(c2);  // ahead: waits for the shared month
  });

  it('the desktop keeps separate clocks: tickAll does nothing without lockstep', () => {
    g().setLockstep(false);
    g().play();
    const before = g().clocks.slice();
    g().tickAll();
    expect(g().clocks).toEqual(before);
  });
});
