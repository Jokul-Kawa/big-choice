// Entitlements (manual §15.3, D55): the local list of what this device owns. No accounts, no server.
// Sources: 'purchase' (reserved; there is no in-game payment), 'code' (a redeem code), 'gift' (e.g. the tip jar's
// thank-you frame) and 'beta' (claimed for free during the friend playtest; kept after the beta as a thank-you).
// The list functions are pure (tested in node); the zustand store adds localStorage persistence (try/catch).
import { create } from 'zustand';
import { ITEM_BY_ID, type CatalogItem } from './catalog.ts';

export type EntitlementSource = 'purchase' | 'code' | 'gift' | 'beta';
export interface Entitlement { itemId: string; source: EntitlementSource; grantedAt: string }

const SOURCES: readonly string[] = ['purchase', 'code', 'gift', 'beta'];
export const ENTITLEMENTS_KEY = 'big-choice:entitlements:v1';

/** Reads a stored list, dropping anything malformed and keeping the first grant of each item. */
export function parseEntitlements(raw: unknown): Entitlement[] {
  if (!Array.isArray(raw)) return [];
  let out: Entitlement[] = [];
  for (const x of raw) {
    if (!x || typeof x !== 'object') continue;
    const e = x as Partial<Entitlement>;
    if (typeof e.itemId !== 'string' || !e.itemId || !SOURCES.includes(e.source as string) || typeof e.grantedAt !== 'string') continue;
    out = grantTo(out, e.itemId, e.source as EntitlementSource, e.grantedAt);
  }
  return out;
}

/** Adds an entitlement; an item already owned keeps its first grant (same list returned). */
export function grantTo(list: Entitlement[], itemId: string, source: EntitlementSource, now: string): Entitlement[] {
  if (list.some((e) => e.itemId === itemId)) return list;
  return [...list, { itemId, source, grantedAt: now }];
}

export const ownsIn = (list: Entitlement[], itemId: string): boolean => list.some((e) => e.itemId === itemId);

function load(): Entitlement[] {
  try { return parseEntitlements(JSON.parse(localStorage.getItem(ENTITLEMENTS_KEY) ?? '[]')); } catch { return []; }
}
function save(list: Entitlement[]) {
  try { localStorage.setItem(ENTITLEMENTS_KEY, JSON.stringify(list)); } catch { /* private mode: keep in memory */ }
}

interface EntitlementState {
  list: Entitlement[];
  /** Grants `itemId` (and nothing else); returns false when it was already owned. */
  grant: (itemId: string, source: EntitlementSource) => boolean;
}

export const useEntitlements = create<EntitlementState>((set, get) => ({
  list: load(),
  grant: (itemId, source) => {
    const before = get().list;
    const list = grantTo(before, itemId, source, new Date().toISOString());
    if (list === before) return false;
    set({ list });
    save(list);
    return true;
  },
}));

/** True when this device owns `itemId`. */
export const useOwned = (itemId: string): boolean => useEntitlements((s) => ownsIn(s.list, itemId));

/** Grants an item (beta claim, redeem code, tip) plus whatever it grants alongside (the tip jar's thank-you frame). */
export function claimItem(item: CatalogItem, source: EntitlementSource): boolean {
  const { grant } = useEntitlements.getState();
  const fresh = grant(item.id, source);
  if (item.grants && ITEM_BY_ID[item.grants]) grant(item.grants, 'gift');
  return fresh;
}
