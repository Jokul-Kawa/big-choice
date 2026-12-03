// Compact cosmetic rows outside play (D56): 装扮 in the character picker, 世界主题 and 卡背 in 换个样子 on Home.
// Default is always free; owned looks switch on a tap; locked looks show 🔒 and open the paywall pop-up (which puts
// the look on once unlocked). Never used on the play screen.
import { FEATURES } from '../../features.ts';
import { CATALOG, SLOT_OF } from '../../shop/catalog.ts';
import { ownsIn, useEntitlements } from '../../shop/entitlements.ts';
import { useCosmetics, type CosmeticSlot } from '../../shop/cosmetics.ts';
import { openPaywall } from './paywall.ts';
import { CosmeticPreview } from './CosmeticPreview.tsx';
import './shop.css';

export function LookRow({ slot, title }: { slot: CosmeticSlot; title: string }) {
  const list = useEntitlements((s) => s.list);
  const equipped = useCosmetics((s) => s[slot]);
  const equip = useCosmetics((s) => s.equip);
  if (!FEATURES.shop) return null;
  const items = CATALOG.filter((i) => !i.hidden && SLOT_OF[i.kind] === slot);
  return (
    <div className="look-row" role="group" aria-label={title}>
      <span className="look-title">{title}</span>
      <div className="look-chips">
        <button type="button" className={`chip look${equipped === 'default' ? ' on' : ''}`} aria-pressed={equipped === 'default'} onClick={() => equip(slot, 'default')}>
          <CosmeticPreview slot={slot} cosmetic="default" size="chip" />
          <span>默认</span>
        </button>
        {items.map((i) => {
          const owned = ownsIn(list, i.id);
          const on = equipped === i.cosmetic;
          return (
            <button key={i.id} type="button" className={`chip look${on ? ' on' : ''}${owned ? '' : ' locked'}`} aria-pressed={owned ? on : undefined}
              aria-label={owned ? i.name : `${i.name}，付费解锁 ¥${i.priceCny}`}
              onClick={() => (owned ? equip(slot, (on ? 'default' : i.cosmetic) as never) : openPaywall(i.id, { equipOnUnlock: true }))}>
              <CosmeticPreview slot={slot} cosmetic={i.cosmetic!} size="chip" />
              <span>{i.name}</span>{!owned && <span className="look-lock" aria-hidden="true">🔒</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 换个样子 on Home: world theme and card back. */
export function LookPanel() {
  if (!FEATURES.shop) return null;
  return (
    <section className="panel look-panel">
      <h2>换个样子 <span className="muted small">只换样子，不改任何数字</span></h2>
      <LookRow slot="theme" title="世界主题" />
      <LookRow slot="cardBack" title="卡背" />
    </section>
  );
}
