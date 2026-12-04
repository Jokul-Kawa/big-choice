// Shop buttons shared across screens (D55, D56): the "¥X 购买" button and the 🔒 lock chip (both open the one paywall
// pop-up; the beta's free trial lives inside it), the one-tap willingness-to-pay question and the 想要 button.
// None of these may be rendered on the play screen or inside a key moment (test: shop/__tests__/paywall.test.ts).
import { FEATURES } from '../../features.ts';
import { ITEM_BY_ID, priceLabel, type CatalogItem } from '../../shop/catalog.ts';
import { useOwned } from '../../shop/entitlements.ts';
import { useFeedback, WTP_LABEL, type WtpAnswer } from '../../shop/feedback.ts';
import { lockLabel, openPaywall, type PaywallContext } from './paywall.ts';

/** "正式版卖 ¥X，你会买吗？" — shown once an item has been claimed for free. Answers can be changed. */
export function WtpQuestion({ item }: { item: CatalogItem }) {
  const owned = useOwned(item.id);
  const answer = useFeedback((s) => s.wtp[item.id]);
  const set = useFeedback((s) => s.answer);
  if (!FEATURES.shopBeta || !owned || item.priceCny <= 0 || item.kind === 'support') return null;
  return (
    <div className={`wtp${answer ? ' done' : ''}`} role="group" aria-label="正式版你会买吗">
      <p className="wtp-q">{answer ? '谢谢！你的回答：' : `正式版卖 ¥${item.priceCny}，你会买吗？`}</p>
      <div className="wtp-a">
        {(Object.keys(WTP_LABEL) as WtpAnswer[]).map((a) => (
          <button key={a} className={`chip${answer === a ? ' on' : ''}`} aria-pressed={answer === a} onClick={() => set(item.id, a)}>{WTP_LABEL[a]}</button>
        ))}
      </div>
    </div>
  );
}

/** The main button of a shop item: "¥X 购买" opens the paywall pop-up (`blocked` is passed on, e.g. no ending yet). */
export function BuyButton({ item, blocked, ctx }: { item: CatalogItem; blocked?: string; ctx?: PaywallContext }) {
  const owned = useOwned(item.id);
  if (!FEATURES.shop) return null;
  if (owned && item.kind !== 'physical') return <span className="owned-tag">已拥有</span>;
  return (
    <>
      <button className="btn primary small-btn" onClick={() => openPaywall(item.id, { ...ctx, blocked })}>¥{item.priceCny} {item.kind === 'physical' ? '定制' : '购买'}</button>
      {blocked && <span className="muted small">{blocked}</span>}
    </>
  );
}

/** Small "🔒 付费解锁 ¥X" chip that opens the paywall pop-up. Renders nothing when the shop is off or the item is owned
 *  (physical items are never owned). */
export function PaidBadge({ itemId, label, ctx }: { itemId: string; label?: string; ctx?: PaywallContext }) {
  const owned = useOwned(itemId);
  const item = ITEM_BY_ID[itemId];
  if (!FEATURES.shop || !item || (owned && item.kind !== 'physical')) return null;
  return <button className="chip paid-badge" onClick={() => openPaywall(itemId, ctx)}>{label ?? lockLabel(item)}</button>;
}

export function WantButton({ id, label = '想要', doneLabel = '已记下' }: { id: string; label?: string; doneLabel?: string }) {
  const on = useFeedback((s) => !!s.wants[id]);
  const toggle = useFeedback((s) => s.toggleWant);
  return <button className={`chip want${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggle(id)}>{on ? `✓ ${doneLabel}` : `🙋 ${label}`}</button>;
}

export function Price({ item }: { item: CatalogItem }) {
  return <span className="price">{priceLabel(item, FEATURES.shopBeta)}</span>;
}
