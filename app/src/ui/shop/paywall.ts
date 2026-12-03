// The one paywall pop-up (D56): every lock badge in the game opens it through `openPaywall(itemId)`. It opens only
// from a tap, never on its own, never on the play screen or during a key moment (manual §15.1 rule 5), and not at all
// with `features.shop` off. The pure helpers below are tested in node (shop/__tests__/paywall.test.ts).
import { create } from 'zustand';
import { FEATURES } from '../../features.ts';
import { ITEM_BY_ID, type CatalogItem } from '../../shop/catalog.ts';
import { useGame, type Screen } from '../../state/game.ts';

export interface PaywallContext {
  /** Physical medal: the earned ending it is for. */
  endingId?: string;
  /** Physical medal: that ending's verification code (shop/proof.ts). */
  code?: string;
  /** Cosmetic picked from a 装扮 / 换个样子 row: put it on once unlocked. */
  equipOnUnlock?: boolean;
  /** Why the item cannot be unlocked yet (e.g. no earned ending); blocks trial and purchase. */
  blocked?: string;
}

/** Screens where a paywall may appear. Never the play screen (key moments live there) or the loading screen. */
export function paywallAllowed(screen: Screen, shop: boolean = FEATURES.shop): boolean {
  return shop && screen !== 'play' && screen !== 'loading';
}

export type AlbumAction = 'medal' | 'foil' | 'foilLocked';
/** What an album card may offer. Unearned endings get nothing to buy (manual §15.1 rule 2: earned only). */
export function albumEndingActions(earned: boolean, ownsFoil: boolean, shop: boolean = FEATURES.shop): AlbumAction[] {
  if (!shop || !earned) return [];
  return ['medal', ownsFoil ? 'foil' : 'foilLocked'];
}

/** Lock chip text: "🔒 付费解锁 ¥6"; physical items say they are coming. */
export function lockLabel(item: CatalogItem): string {
  if (item.kind === 'physical') return `🔒 实物 ¥${item.priceCny} · 即将开放`;
  return `🔒 付费解锁 ¥${item.priceCny}`;
}

interface PaywallState { itemId: string | null; ctx: PaywallContext; opener: HTMLElement | null }
export const usePaywall = create<PaywallState>(() => ({ itemId: null, ctx: {}, opener: null }));

/** Opens the pop-up for `itemId` (call it from a tap handler only). Returns false when not allowed here. */
export function openPaywall(itemId: string, ctx: PaywallContext = {}): boolean {
  if (!ITEM_BY_ID[itemId] || !paywallAllowed(useGame.getState().screen)) return false;
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  const opener = typeof HTMLElement !== 'undefined' && active instanceof HTMLElement ? active : null;
  usePaywall.setState({ itemId, ctx, opener });
  return true;
}

/** Closes the pop-up and gives focus back to the button that opened it. */
export function closePaywall(): void {
  const { opener } = usePaywall.getState();
  usePaywall.setState({ itemId: null, ctx: {}, opener: null });
  if (opener?.isConnected) opener.focus();
}
