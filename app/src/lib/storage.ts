// On-device storage (IndexedDB via idb-keyval). Nothing leaves the device (manual 8.6).
import { get, set } from 'idb-keyval';
import type { Decision, Scenario } from '../engine/types.ts';
import { DEFAULT_CHARACTER, isCharacterId, type CharacterId } from '../ui/world/characters.ts';
import { newMeta, type Branch, type BranchMeta } from './branches.ts';
import { ENDINGS } from '../engine/endings.ts';
import type { EarnedProof } from '../shop/proof.ts';

export interface SavedGame {
  id: string;
  /** 1: one path per world, no character. 2: adds `character` (read via savedCharacter()), branch identity, archived branches and bad-luck state (16.3). All v2 fields are optional; migrateSave() fills them. */
  schemaVersion: 1 | 2;
  title: string;
  scn: Scenario;
  runs: number[]; // player-path run index per world
  decisions: Decision[][]; // per world
  month: number; // earliest world clock (shown in the saved-games list)
  /** Per-world clocks (worlds play on separate timelines since 2026-11-19); absent → every world at `month`. */
  clocks?: number[];
  finished: boolean;
  updatedAt: string;
  /** Preset character (manual 14 Q4), schemaVersion ≥ 2. */
  character?: CharacterId;
  createdAt?: string; // v2
  meta?: BranchMeta[]; // v2: identity of the current path per world
  branches?: Branch[][]; // v2: archived branches per world
  stressReturn?: (string | null)[]; // v2: branch to restore when a bad-luck run ends, per world
}

/** Brings any saved game up to schema 2 without changing what it plays. */
export function migrateSave(g: SavedGame): SavedGame & { schemaVersion: 2; meta: BranchMeta[]; branches: Branch[][]; stressReturn: (string | null)[] } {
  const n = g.runs.length;
  const at = g.createdAt ?? g.updatedAt;
  return {
    ...g,
    schemaVersion: 2,
    createdAt: at,
    meta: g.meta && g.meta.length === n ? g.meta : g.runs.map(() => newMeta('path', {}, at)),
    branches: g.branches && g.branches.length === n ? g.branches : g.runs.map(() => []),
    stressReturn: g.stressReturn && g.stressReturn.length === n ? g.stressReturn : g.runs.map(() => null),
  };
}

/** The save's character, with the default for v1 saves or unknown ids. */
export const savedCharacter = (g: Pick<SavedGame, 'character'>): CharacterId => (isCharacterId(g.character) ? g.character : DEFAULT_CHARACTER);

export interface AlbumEntry {
  endingId: string;
  firstAt: string;
  count: number;
  lastTitle: string;
  lines: string[]; // "lines to yourself" from the latest run that reached it
  /** Earned-item proof of the latest run that reached it (manual 15.3, D55); absent for endings found before D55. */
  proof?: EarnedProof;
}
export interface Album { schemaVersion: 1; updatedAt?: string; endings: Record<string, AlbumEntry>; badges: Record<string, string> }

const safe = async <T,>(f: () => Promise<T>, fallback: T): Promise<T> => { try { return await f(); } catch { return fallback; } };

// Serialise games and album read-modify-write ops separately so rapid saves/deletes never overwrite each other.
let gamesQueue: Promise<unknown> = Promise.resolve();
function queuedGames<T>(f: () => Promise<T>): Promise<T> {
  const next = gamesQueue.then(f, f);
  gamesQueue = next.catch(() => undefined);
  return next;
}

// Linearize listGames through gamesQueue so read-after-write (e.g. persist -> Home) never observes stale saves.
export const listGames = () =>
  queuedGames(() => safe(async () => ((await get<SavedGame[]>('games')) ?? []).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [] as SavedGame[]));

export async function saveGame(g: SavedGame): Promise<void> {
  await queuedGames(() => safe(async () => {
    const all = (await get<SavedGame[]>('games')) ?? [];
    const i = all.findIndex((x) => x.id === g.id);
    if (i >= 0) all[i] = g; else all.push(g);
    // Keep the 30 most recently updated saves (LRU) rather than dropping index 0 by creation order.
    all.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
    await set('games', all.slice(-30));
  }, undefined));
}

export async function deleteGame(id: string): Promise<void> {
  await queuedGames(() => safe(async () => {
    await set('games', ((await get<SavedGame[]>('games')) ?? []).filter((g) => g.id !== id));
    try { globalThis.localStorage?.removeItem(`note:${id}`); } catch { /* ignore */ }
  }, undefined));
}

const emptyAlbum = (): Album => ({ schemaVersion: 1, endings: {}, badges: {} });
const readAlbumRaw = () => safe(async () => (await get<Album>('album')) ?? emptyAlbum(), emptyAlbum());
// Linearize loadAlbum through albumQueue so read-after-write (Results -> Album/Shop) never sees stale endings/badges.
export const loadAlbum = () => queued(readAlbumRaw);

// Album updates are read-modify-write; run them one at a time so two updates in the same tick
// (e.g. a bad-luck badge and the endings recorded on arriving at results) don't overwrite each other.
let albumQueue: Promise<unknown> = Promise.resolve();
function queued<T>(f: () => Promise<T>): Promise<T> {
  const next = albumQueue.then(f, f);
  albumQueue = next.catch(() => undefined);
  return next;
}

const COLLECTOR_ENDINGS = ENDINGS.filter((e) => e.group !== 'hidden').map((e) => e.id);

/** Adds endings to the album; returns the ids that were new. Idempotent when re-viewing the same proof code. */
export async function recordEndings(items: { endingId: string; title: string; lines: string[]; proof?: EarnedProof }[], now: string): Promise<string[]> {
  return queued(() => safe(async () => {
    const raw = await readAlbumRaw();
    const album: Album = { schemaVersion: 1, updatedAt: now, endings: { ...raw.endings }, badges: { ...raw.badges } };
    const fresh: string[] = [];
    for (const it of items) {
      const e = album.endings[it.endingId];
      if (!e) {
        fresh.push(it.endingId);
        album.endings[it.endingId] = { endingId: it.endingId, firstAt: now, count: 1, lastTitle: it.title, lines: it.lines, ...(it.proof ? { proof: it.proof } : {}) };
      } else {
        const sameRun = !!it.proof?.code && e.proof?.code === it.proof.code;
        album.endings[it.endingId] = {
          ...e,
          count: sameRun ? e.count : e.count + 1,
          lastTitle: it.title,
          lines: it.lines.length ? it.lines : e.lines,
          proof: it.proof ?? e.proof,
        };
      }
    }
    if (!album.badges.collector && COLLECTOR_ENDINGS.every((id) => Boolean(album.endings[id]))) {
      album.badges.collector = now;
    }
    await set('album', album);
    return fresh;
  }, []));
}

export async function awardBadge(id: string, now: string): Promise<boolean> {
  return queued(() => safe(async () => {
    const raw = await readAlbumRaw();
    if (raw.badges[id]) return false;
    const album: Album = { schemaVersion: 1, updatedAt: now, endings: { ...raw.endings }, badges: { ...raw.badges, [id]: now } };
    await set('album', album);
    return true;
  }, false));
}
