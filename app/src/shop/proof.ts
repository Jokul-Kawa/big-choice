// Earned-item proof (manual §15.3, D55): every ending in the album keeps the scenario id, master seed, run, world
// and a hash of the player's decisions, plus a short verification code built from them. A physical medal order
// can be checked by replaying that playthrough (the engine is deterministic) and recomputing the code.
// Pure: no DOM, no storage.
import { hashKey, mix32 } from '../engine/rng.ts';
import type { Content, Decision, Scenario } from '../engine/types.ts';
import type { BadLuckOverlay } from '../engine/badluck.ts';
import { simulateWorld } from '../engine/sim.ts';
import { simulatePath } from '../engine/ensemble.ts';
import { CODE_ALPHABET } from './redeem.ts';

export interface EarnedProof {
  scenarioId: string;
  masterSeed: number;
  run: number;
  worldIndex: number;
  endingId: string;
  /** decisionHash() of the decisions played (8 hex digits). */
  decisionHash: string;
  /** Played in bad-luck mode (6.8): the replay needs the overlay. */
  badLuck?: boolean;
  /** Verification code, e.g. "K7QM-3XPA". */
  code: string;
}

/** What a decision contributes to the hash: where it was taken and what was picked (not its id, note or wording). */
function canonical(d: Decision): string {
  const p = d.pick;
  const pick = p.kind === 'custom' ? `custom:${p.text}:${JSON.stringify(p.effects)}` : `${p.kind}:${p.optionId}`;
  return `${d.worldId}|${d.keyMomentId}|${d.occurrence}|${d.t}|${pick}`;
}

/** Hash of the decisions in play order (8 hex digits). Notes and decision ids do not change it. */
export function decisionHash(decisions: Decision[]): string {
  const h = mix32(hashKey(decisions.map(canonical).join('\n')) ^ decisions.length);
  return h.toString(16).padStart(8, '0');
}

const enc = (h: number, n: number) => Array.from({ length: n }, (_, i) => CODE_ALPHABET[(h >>> (i * 5)) & 31]).join('');

/** The verification code for an ending reached by (scenario, seed, run, world, decisions). */
export function earnedCode(p: Omit<EarnedProof, 'code'>): string {
  const key = `${p.scenarioId}|${p.masterSeed >>> 0}|${p.run}|${p.worldIndex}|${p.endingId}|${p.decisionHash}|${p.badLuck ? 'bl' : 'p'}`;
  const a = mix32(hashKey(key)), b = mix32(hashKey(`v1|${key}`) ^ a);
  return `${enc(a, 4)}-${enc(b, 4)}`;
}

/** Builds the proof for a finished path. */
export function makeProof(scn: Scenario, worldIndex: number, run: number, decisions: Decision[], endingId: string, badLuck = false): EarnedProof {
  const base = { scenarioId: scn.id, masterSeed: scn.masterSeed, run, worldIndex, endingId, decisionHash: decisionHash(decisions), ...(badLuck ? { badLuck: true } : {}) };
  return { ...base, code: earnedCode(base) };
}

/** Replays the playthrough and checks it reaches the same ending with the same code. */
export function verifyProof(scn: Scenario, content: Content, proof: EarnedProof, decisions: Decision[], overlay?: BadLuckOverlay): boolean {
  if (scn.id !== proof.scenarioId || scn.masterSeed !== proof.masterSeed) return false;
  if (decisionHash(decisions) !== proof.decisionHash || !!proof.badLuck !== !!overlay) return false;
  const r = overlay
    ? simulateWorld(scn, content, proof.worldIndex, { run: proof.run, mode: 'path', decisions, record: true, badLuck: overlay })
    : simulatePath(scn, content, proof.worldIndex, proof.run, decisions);
  if (!r.complete || r.summary?.endingId !== proof.endingId) return false;
  const { code, ...rest } = proof;
  return earnedCode(rest) === code;
}
