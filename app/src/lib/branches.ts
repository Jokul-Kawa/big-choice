// Rewind and branch (manual 6.20 "Branching"), stored as versioned data (16.3).
// A branch is fully defined by (scenario, run, decisions, kind): results are re-simulated, never stored.
import type { Decision } from '../engine/types.ts';
import { uuid } from './format.ts';

export type BranchKind = 'path' | 'badluck';

/** Identity of one playthrough of one world. */
export interface BranchMeta {
  id: string; // UUID, permanent
  createdAt: string;
  updatedAt: string;
  kind: BranchKind;
  overlayId?: string; // bad-luck overlay id + version, e.g. "job-bad-year@1"
  parentId?: string; // the branch this one was rewound from
  fork?: { keyMomentId: string; occurrence: number; t: number }; // where it split from the parent
}

/** An archived (not currently played) branch. */
export interface Branch extends BranchMeta {
  schemaVersion: 1;
  worldId: string;
  run: number;
  decisions: Decision[];
}

export const MAX_PATH_BRANCHES = 5; // per world, assumption (6.20)
export const MAX_BADLUCK_BRANCHES = 3;

export function newMeta(kind: BranchKind = 'path', extra: Partial<BranchMeta> = {}, now = new Date().toISOString()): BranchMeta {
  return { id: uuid(), createdAt: now, updatedAt: now, kind, ...extra };
}

/**
 * The decisions kept when rewinding to the decision at `index`: everything chosen before it.
 * Decisions are appended in the order the path paused, so the prefix is exactly the earlier choices.
 */
export function rewindDecisions(decisions: Decision[], index: number): Decision[] {
  if (index < 0 || index >= decisions.length) throw new Error(`No decision at ${index}`);
  return decisions.slice(0, index);
}

/** Adds or replaces a branch in a world's archive, keeping the most recently updated ones within the limits. */
export function archiveBranch(list: Branch[], b: Branch, keepId?: string | null): Branch[] {
  const rest = list.filter((x) => x.id !== b.id);
  const byRecency = (x: Branch, y: Branch) => (x.updatedAt || x.createdAt).localeCompare(y.updatedAt || y.createdAt);
  const all = [...rest, b].sort(byRecency);
  const keep = (kind: BranchKind, max: number) => {
    const ofKind = all.filter((x) => x.kind === kind);
    const trimmed = ofKind.slice(-max);
    if (keepId && !trimmed.some((x) => x.id === keepId)) {
      const protectedItem = ofKind.find((x) => x.id === keepId);
      if (protectedItem && trimmed.length) trimmed[0] = protectedItem;
    }
    return trimmed;
  };
  return [...keep('path', MAX_PATH_BRANCHES), ...keep('badluck', MAX_BADLUCK_BRANCHES)].sort((x, y) => x.createdAt.localeCompare(y.createdAt));
}

export function toBranch(meta: BranchMeta, worldId: string, run: number, decisions: Decision[], now = new Date().toISOString()): Branch {
  return { ...meta, updatedAt: now, schemaVersion: 1, worldId, run, decisions };
}

/** The identity part of an archived branch (used when it becomes the current path again). */
export function metaOf(b: Branch): BranchMeta {
  return { id: b.id, createdAt: b.createdAt, updatedAt: b.updatedAt, kind: b.kind, overlayId: b.overlayId, parentId: b.parentId, fork: b.fork };
}

/** Where two decision lists first differ (index into `a`), or -1 if identical. */
export function firstDifference(a: Decision[], b: Decision[]): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const x = a[i], y = b[i];
    if (x.keyMomentId !== y.keyMomentId || x.occurrence !== y.occurrence) return i;
    if (JSON.stringify(x.pick) !== JSON.stringify(y.pick)) return i;
  }
  return a.length === b.length ? -1 : n;
}
