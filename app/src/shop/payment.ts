// Payment slot (manual §15, D56). There is no payment yet: `startCheckout` answers 'unavailable' until
// `FEATURES.payments` is on AND a provider is registered. Screens never talk to a provider directly; they open the
// shared paywall pop-up (ui/shop/paywall.ts), which calls `startCheckout`. To plug in a real route later:
//
//   registerPaymentProvider({
//     id: 'afdian', name: '爱发电',
//     async checkout(item) {
//       // e.g. open an outside shop page (爱发电 / 面包多) and wait for a redeem code, or a WeChat/Alipay H5 flow,
//       // then confirm the order on the provider side. Return 'paid' only for a confirmed order.
//       return { status: 'paid', reference: orderId };
//     },
//   });
//
// and flip `FEATURES.payments` to true. On 'paid' the item is granted with source 'purchase' (plus whatever it grants
// alongside, e.g. the tip jar's thank-you frame). Rules (manual §15.1) still hold: only items in `purchasable` can be
// bought; endings, medals, odds, results and options are never for sale, and physical items need an order form
// (address, size) that does not exist yet, so they are never checked out here.
import { FEATURES } from '../features.ts';
import { ITEM_BY_ID, type CatalogItem } from './catalog.ts';
import { claimItem, type EntitlementSource } from './entitlements.ts';

export type CheckoutStatus = 'paid' | 'cancelled' | 'unavailable';
export interface CheckoutResult { status: CheckoutStatus; itemId: string; /** Provider order id, when paid. */ reference?: string }

export interface PaymentProvider {
  /** Short id for logs, e.g. 'afdian', 'wechat'. */
  id: string;
  /** Shown on the button, e.g. "微信支付". */
  name: string;
  /** Takes the player through payment for one item. Resolve 'paid' only for a confirmed order; never throw for a
   *  cancel (an exception counts as 'cancelled'). */
  checkout: (item: CatalogItem) => Promise<{ status: 'paid' | 'cancelled'; reference?: string }>;
}

let provider: PaymentProvider | null = null;

/** Registers the real payment route (null removes it). */
export function registerPaymentProvider(p: PaymentProvider | null): void { provider = p; }
export const paymentProvider = (): PaymentProvider | null => provider;

/** Digital items that money may buy: keepsakes, decorations and the tip jar. Not physical items (no order form),
 *  fake-door packs, hidden items or anything free. */
export const purchasable = (i: CatalogItem): boolean =>
  i.priceCny > 0 && !i.hidden && ['keepsake', 'theme', 'outfit', 'cardBack', 'support'].includes(i.kind);

export interface CheckoutDeps {
  enabled: boolean;
  provider: PaymentProvider | null;
  grant: (item: CatalogItem, source: EntitlementSource) => boolean;
}

/** True when the pop-up may show a real 购买 button for this item. */
export function canCheckout(itemId: string, deps: Pick<CheckoutDeps, 'enabled' | 'provider'> = { enabled: FEATURES.payments, provider }): boolean {
  const item = ITEM_BY_ID[itemId];
  return !!item && deps.enabled && !!deps.provider && purchasable(item);
}

/** Starts a purchase. Today (payments off, no provider) it always answers 'unavailable' and grants nothing. */
export async function startCheckout(itemId: string, deps: CheckoutDeps = { enabled: FEATURES.payments, provider, grant: claimItem }): Promise<CheckoutResult> {
  const item = ITEM_BY_ID[itemId];
  if (!item || !canCheckout(itemId, deps)) return { status: 'unavailable', itemId };
  let r: { status: 'paid' | 'cancelled'; reference?: string };
  try { r = await deps.provider!.checkout(item); } catch { return { status: 'cancelled', itemId }; }
  if (r.status !== 'paid') return { status: 'cancelled', itemId };
  deps.grant(item, 'purchase');
  return { status: 'paid', itemId, ...(r.reference ? { reference: r.reference } : {}) };
}
