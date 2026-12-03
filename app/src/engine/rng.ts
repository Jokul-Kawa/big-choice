// Counter-based randomness: every draw is a pure function of (run seed, stream key, index).
// Nothing is consumed sequentially, so a different choice in one place can never shift the
// luck of unrelated events (manual 6.3 "Randomness inside options", test T12).

/** Final avalanche step (from MurmurHash3 / splitmix-style mixers). */
export function mix32(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

const hashCache = new Map<string, number>();

/** FNV-1a hash of a string key, used to name random streams (memoised). */
export function hashKey(key: string): number {
  const c = hashCache.get(key);
  if (c !== undefined) return c;
  const h = fnv1a(key);
  if (hashCache.size >= 50000) hashCache.clear();
  hashCache.set(key, h);
  return h;
}

function fnv1a(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Seed of run i for a master seed. */
export function runSeed(masterSeed: number, run: number): number {
  return mix32(mix32(masterSeed >>> 0) ^ Math.imul(run + 1, 0x9e3779b9));
}

/** Uniform draw in [0, 1) for (seed, stream, index). */
export function uniform(seed: number, streamHash: number, index: number): number {
  const h = mix32(mix32(seed ^ streamHash) ^ Math.imul(index + 0x632be5ab, 0x85ebca6b));
  return h / 4294967296;
}

/** Convenience: draw by string key (slower; use precomputed hashes in hot loops). */
export function uniformKey(seed: number, key: string, index: number): number {
  return uniform(seed, hashKey(key), index);
}
