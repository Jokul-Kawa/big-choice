// Rewind and branch (manual 6.20): a branch is the decisions before the rewind point plus a new choice.
import { describe, expect, it } from 'vitest';
import type { Decision } from '../types.ts';
import { simulateWorld } from '../sim.ts';
import { archiveBranch, firstDifference, MAX_PATH_BRANCHES, rewindDecisions, toBranch, newMeta } from '../../lib/branches.ts';
import { migrateSave, type SavedGame } from '../../lib/storage.ts';
import { CONTENT, linYue, playPath } from './fixtures.ts';

const scn = linYue();

/** A run where world `wi` pauses at least twice, played with automatic picks. */
function findPath(wi: number) {
  for (let run = 0; run < 200; run++) {
    const p = playPath(scn, wi, run);
    if (p.decisions.length >= 2) return { run, ...p };
  }
  throw new Error('no run with two pauses');
}

function branchFrom(wi: number, run: number, decisions: Decision[], index: number) {
  const kept = rewindDecisions(decisions, index);
  const first = simulateWorld(scn, CONTENT, wi, { run, mode: 'path', decisions: kept, record: true });
  const p = first.pending!;
  const old = decisions[index].pick;
  const other = CONTENT.keyMoments[p.keyMomentId].options.find((o) => old.kind === 'custom' || o.id !== old.optionId)!;
  const next: Decision[] = [...kept, { id: 'new', worldId: p.worldId, keyMomentId: p.keyMomentId, occurrence: p.occurrence, t: p.t, pick: { kind: 'option', optionId: other.id } }];
  const result = simulateWorld(scn, CONTENT, wi, { run, mode: 'path', decisions: next, record: true, autoMissing: true });
  return { first, kept, next, result };
}

describe('rewind and branch', () => {
  for (const wi of [0, 1]) {
    it(`world ${wi}: rewinding pauses at the same key moment and keeps the prefix identical`, () => {
      const orig = findPath(wi);
      const index = 1;
      const target = orig.decisions[index];
      const { first, result } = branchFrom(wi, orig.run, orig.decisions, index);
      expect(first.complete).toBe(false);
      expect(first.pending!.keyMomentId).toBe(target.keyMomentId);
      expect(first.pending!.occurrence).toBe(target.occurrence);
      expect(first.pending!.t).toBe(target.t);
      // every month before the rewound key moment is bit-identical
      const tk = target.t;
      expect(result.months.slice(0, tk - 1)).toEqual(orig.result.months.slice(0, tk - 1));
      expect(Array.from(result.series.lnw.slice(0, tk))).toEqual(Array.from(orig.result.series.lnw.slice(0, tk)));
      expect(result.applied.slice(0, index)).toEqual(orig.result.applied.filter((a) => a.fromPlayer).slice(0, index));
    });
  }

  it('a branch is deterministic', () => {
    const orig = findPath(1);
    const a = branchFrom(1, orig.run, orig.decisions, 0).result;
    const b = branchFrom(1, orig.run, orig.decisions, 0).result;
    expect(a.months).toEqual(b.months);
    expect(a.summary).toEqual(b.summary);
  });

  it('rewindDecisions keeps exactly the earlier choices; firstDifference finds the fork', () => {
    const orig = findPath(1);
    expect(rewindDecisions(orig.decisions, 0)).toEqual([]);
    expect(rewindDecisions(orig.decisions, 1)).toEqual([orig.decisions[0]]);
    expect(() => rewindDecisions(orig.decisions, 99)).toThrow();
    const { next } = branchFrom(1, orig.run, orig.decisions, 1);
    expect(firstDifference(orig.decisions, next)).toBe(1);
    expect(firstDifference(orig.decisions, orig.decisions)).toBe(-1);
  });

  it('archive keeps at most 5 path branches per world and replaces by id', () => {
    let list = archiveBranch([], toBranch(newMeta('badluck', {}, '2026-01-01T00:00:00Z'), 'b', 0, []));
    for (let i = 0; i < 8; i++) list = archiveBranch(list, toBranch(newMeta('path', {}, `2026-01-0${i + 2}T00:00:00Z`), 'b', 0, []));
    expect(list.filter((b) => b.kind === 'path')).toHaveLength(MAX_PATH_BRANCHES);
    expect(list.filter((b) => b.kind === 'badluck')).toHaveLength(1);
    const again = archiveBranch(list, { ...list[list.length - 1], decisions: [] });
    expect(again).toHaveLength(list.length);
    for (const b of list) { expect(b.schemaVersion).toBe(1); expect(b.id).toMatch(/.{8,}/); expect(b.createdAt).toBeTruthy(); }
  });

  it('a schema-1 save migrates to schema 2 without changing what it plays', () => {
    const v1: SavedGame = { id: 'g', schemaVersion: 1, title: 't', scn, runs: [3, 3], decisions: [[], []], month: 10, finished: false, updatedAt: '2026-11-18T00:00:00Z' };
    const v2 = migrateSave(v1);
    expect(v2.schemaVersion).toBe(2);
    expect(v2.runs).toEqual([3, 3]);
    expect(v2.meta).toHaveLength(2);
    expect(v2.branches).toEqual([[], []]);
    expect(v2.meta[0].id).not.toBe(v2.meta[1].id);
    expect(migrateSave(v2).meta).toEqual(v2.meta);
  });
});
