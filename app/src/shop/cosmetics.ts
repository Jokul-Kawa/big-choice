// Cosmetics contract (manual §15.2/15.3, D55): what a player has equipped. Decorations change how things look, never
// what they show (a themed coin pile is the same height for the same cash). Two parts of the code meet here:
//  - the shop (app/src/shop/*, app/src/ui/shop/*) lists items, grants entitlements and calls `equip`;
//  - the renderers (world3d, figure, key-moment card, ending cards) read `useCosmetics()` and draw the equipped look.
// Ids listed here are the only valid ones; 'default' is always owned and always the fallback.
import { create } from 'zustand';
import { FEATURES } from '../features.ts';
import { CATALOG, SLOT_OF } from './catalog.ts';
import { ownsIn, useEntitlements } from './entitlements.ts';

export type CosmeticSlot = 'theme' | 'outfit' | 'cardBack';

export const THEME_IDS = ['default', 'sakura', 'snow', 'neon', 'golden'] as const;
export const OUTFIT_IDS = ['default', 'street', 'formal', 'cozy', 'pet_cat'] as const;
export const CARD_BACK_IDS = ['default', 'starry', 'ink', 'laser'] as const;

export type ThemeId = (typeof THEME_IDS)[number];
export type OutfitId = (typeof OUTFIT_IDS)[number];
export type CardBackId = (typeof CARD_BACK_IDS)[number];

export interface Equipped { theme: ThemeId; outfit: OutfitId; cardBack: CardBackId }

const KEY = 'big-choice:cosmetics:v1';
const DEFAULTS: Equipped = { theme: 'default', outfit: 'default', cardBack: 'default' };

function ownsCosmetic(slot: CosmeticSlot, id: string): boolean {
  if (id === 'default') return true;
  if (!FEATURES.shop) return false;
  const item = CATALOG.find((i) => SLOT_OF[i.kind] === slot && i.cosmetic === id);
  return !!item && ownsIn(useEntitlements.getState().list, item.id);
}

function load(): Equipped {
  if (!FEATURES.shop) return DEFAULTS;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Equipped> | null;
    if (!raw) return DEFAULTS;
    const pick = <T extends string>(slot: CosmeticSlot, allowed: readonly T[], v: unknown): T =>
      typeof v === 'string' && (allowed as readonly string[]).includes(v) && ownsCosmetic(slot, v) ? (v as T) : ('default' as T);
    return {
      theme: pick('theme', THEME_IDS, raw.theme),
      outfit: pick('outfit', OUTFIT_IDS, raw.outfit),
      cardBack: pick('cardBack', CARD_BACK_IDS, raw.cardBack),
    };
  } catch { return DEFAULTS; }
}

interface CosmeticsState extends Equipped {
  equip: <S extends CosmeticSlot>(slot: S, id: Equipped[S]) => void;
}

export const useCosmetics = create<CosmeticsState>((set, get) => ({
  ...load(),
  equip: (slot, id) => {
    if (!FEATURES.shop) return;
    if (!ownsCosmetic(slot, id)) return;
    set({ [slot]: id } as Partial<Equipped>);
    const { theme, outfit, cardBack } = get();
    try { localStorage.setItem(KEY, JSON.stringify({ theme, outfit, cardBack })); } catch { /* private mode: keep in memory */ }
  },
}));
