// Payment slot and paywall pop-up (D56): the checkout stub, the paywall store and its placement rules (manual §15.1).
import { beforeEach, describe, expect, it } from 'vitest';
import { FEATURES } from '../../features.ts';
import { CATALOG, ITEM_BY_ID, type CatalogItem } from '../catalog.ts';
import type { EntitlementSource } from '../entitlements.ts';
import { canCheckout, purchasable, startCheckout, type PaymentProvider } from '../payment.ts';
import { albumEndingActions, closePaywall, lockLabel, openPaywall, paywallAllowed, usePaywall } from '../../ui/shop/paywall.ts';
import { useGame } from '../../state/game.ts';

function grants() {
  const got: { id: string; source: EntitlementSource }[] = [];
  return { got, grant: (item: CatalogItem, source: EntitlementSource) => { got.push({ id: item.id, source }); return true; } };
}
const provider = (status: 'paid' | 'cancelled' | 'throw'): PaymentProvider => ({
  id: 'test', name: '测试支付',
  checkout: async () => { if (status === 'throw') throw new Error('network'); return { status, reference: 'order-1' }; },
});

describe('payment stub (shop/payment.ts)', () => {
  it('payments are off today and checkout answers unavailable without granting anything', async () => {
    expect(FEATURES.payments).toBe(false);
    expect(canCheckout('theme_sakura')).toBe(false);
    expect(await startCheckout('theme_sakura')).toEqual({ status: 'unavailable', itemId: 'theme_sakura' });
    const g = grants();
    expect((await startCheckout('theme_sakura', { enabled: true, provider: null, grant: g.grant })).status).toBe('unavailable');
    expect((await startCheckout('theme_sakura', { enabled: false, provider: provider('paid'), grant: g.grant })).status).toBe('unavailable');
    expect(g.got).toEqual([]);
  });
  it('with payments on and a provider, paid grants the item with source purchase', async () => {
    const g = grants();
    const r = await startCheckout('outfit_cozy', { enabled: true, provider: provider('paid'), grant: g.grant });
    expect(r).toEqual({ status: 'paid', itemId: 'outfit_cozy', reference: 'order-1' });
    expect(g.got).toEqual([{ id: 'outfit_cozy', source: 'purchase' }]);
  });
  it('a cancel or a provider error grants nothing', async () => {
    for (const s of ['cancelled', 'throw'] as const) {
      const g = grants();
      expect((await startCheckout('keepsake_book', { enabled: true, provider: provider(s), grant: g.grant })).status).toBe('cancelled');
      expect(g.got).toEqual([]);
    }
  });
  it('never checks out physical items, fake doors, hidden or free items, or unknown ids', async () => {
    const g = grants();
    for (const id of ['medal_pin', 'poster_print', 'soon_abroad', 'tip_frame', 'nope']) {
      expect((await startCheckout(id, { enabled: true, provider: provider('paid'), grant: g.grant })).status, id).toBe('unavailable');
    }
    expect(g.got).toEqual([]);
    expect(CATALOG.filter(purchasable).every((i) => ['keepsake', 'theme', 'outfit', 'cardBack', 'support'].includes(i.kind) && i.priceCny > 0)).toBe(true);
  });
});

describe('paywall store (ui/shop/paywall.ts)', () => {
  beforeEach(() => { closePaywall(); useGame.setState({ screen: 'home' }); });
  it('opens on a tap outside play and closes again', () => {
    expect(openPaywall('theme_snow', { equipOnUnlock: true })).toBe(true);
    expect(usePaywall.getState()).toMatchObject({ itemId: 'theme_snow', ctx: { equipOnUnlock: true } });
    closePaywall();
    expect(usePaywall.getState().itemId).toBeNull();
  });
  it('never opens on the play screen or the loading screen, nor for an unknown item', () => {
    for (const screen of ['play', 'loading'] as const) {
      useGame.setState({ screen });
      expect(openPaywall('theme_snow')).toBe(false);
      expect(usePaywall.getState().itemId).toBeNull();
    }
    useGame.setState({ screen: 'album' });
    expect(openPaywall('no_such_item')).toBe(false);
  });
  it('is not allowed anywhere with the shop off', () => {
    for (const s of ['home', 'results', 'album', 'shop', 'setup'] as const) {
      expect(paywallAllowed(s, false)).toBe(false);
      expect(paywallAllowed(s, true)).toBe(true);
    }
    expect(paywallAllowed('play', true)).toBe(false);
  });
  it('lock labels name a price and never a timer or an offer', () => {
    for (const i of CATALOG.filter((x) => x.priceCny > 0)) {
      const l = lockLabel(i);
      expect(l).toContain(`¥${i.priceCny}`);
      expect(l).not.toMatch(/限时|倒计时|优惠|抽奖|折/);
    }
    expect(lockLabel(ITEM_BY_ID.medal_pin)).toContain('即将开放');
  });
});

describe('placement rules (manual §15.1)', () => {
  it('unearned endings never get a buy action; earned ones get a medal and the foil card', () => {
    for (const own of [true, false]) {
      expect(albumEndingActions(false, own, true)).toEqual([]);
      expect(albumEndingActions(true, own, false)).toEqual([]);
    }
    expect(albumEndingActions(true, false, true)).toEqual(['medal', 'foilLocked']);
    expect(albumEndingActions(true, true, true)).toEqual(['medal', 'foil']);
  });

  // Source text of every UI file, keyed 'ui/play/Play.tsx' (Vite raw import; no node APIs needed).
  const raw = import.meta.glob<string>('../../ui/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });
  const SRC: Record<string, string> = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.replace('../../', ''), v]));
  const read = (rel: string): string => { const s = SRC[rel]; if (s === undefined) throw new Error(`missing ${rel}`); return s; };
  // Shop UI (ui/shop/*, imported from ui/play as '../shop/...'), prices and entitlements. shop/cosmetics.ts is allowed:
  // the key-moment card draws the equipped card back.
  const SHOP_UI = /PaidBadge|BuyButton|PaywallSheet|openPaywall|LookRow|LookPanel|ClaimButton|WtpQuestion|startCheckout|ui\/shop\/|'\.\.\/shop\/|shop\/(payment|entitlements|catalog|feedback|redeem)|priceCny|付费|解锁 ¥/;

  it('the play screen and key-moment components render no lock, price or paywall', () => {
    const files = Object.keys(SRC).filter((f) => f.startsWith('ui/play/') && !f.includes('.test.'));
    expect(files).toContain('ui/play/KeyMomentCard.tsx');
    expect(files).toContain('ui/play/Play.tsx');
    for (const f of files) expect(read(f), f).not.toMatch(SHOP_UI);
  });
  it('the album only offers the medal and foil card on earned endings', () => {
    const album = read('ui/album/Album.tsx');
    expect(album).toContain('albumEndingActions(!!got');
    // the not-earned branch carries the plain hint and no PaidBadge
    const unearned = album.slice(album.indexOf('还没走到过'));
    expect(unearned.slice(0, unearned.indexOf(')}'))).not.toMatch(/PaidBadge|openPaywall/);
  });
  it('every pop-up opens from a tap: openPaywall is only called inside onClick handlers', () => {
    const files = ['ui/album/Album.tsx', 'ui/results/Results.tsx', 'ui/poster/PosterStudio.tsx', 'ui/shop/Claim.tsx', 'ui/shop/LookPicker.tsx', 'ui/shop/Shop.tsx', 'ui/shop/KeepsakeBook.tsx', 'ui/setup/CharacterPicker.tsx', 'ui/home/Home.tsx'];
    for (const f of files) {
      const s = read(f);
      for (const line of s.split('\n').filter((l: string) => l.includes('openPaywall(') && !l.includes('import'))) expect(line, f).toMatch(/onClick=/);
      expect(s, f).not.toMatch(/useEffect\([^)]*openPaywall/);
    }
  });
});
