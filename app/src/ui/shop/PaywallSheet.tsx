// The shared paywall pop-up (D56). Mounted once in App; every lock badge opens it with openPaywall(itemId).
// Digital items: planned price, "支付功能正在接入", the beta's free trial (with the 你会买吗 question), a redeem code
// field, and — once `features.payments` is on with a provider registered — a real 购买 button (shop/payment.ts).
// Physical items: "实物定制即将开放", 我想要实物 and, for a medal, the earned ending's verification code.
// Accessible: role="dialog", focus moves in and is trapped, Esc and the backdrop close it, focus returns to the opener.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { FEATURES } from '../../features.ts';
import { ITEM_BY_ID, SLOT_OF, type CatalogItem } from '../../shop/catalog.ts';
import { claimItem, useOwned } from '../../shop/entitlements.ts';
import { useCosmetics, type Equipped } from '../../shop/cosmetics.ts';
import { checkCode, REDEEM_ERROR, redeemable } from '../../shop/redeem.ts';
import { canCheckout, paymentProvider, startCheckout } from '../../shop/payment.ts';
import { ENDING_BY_ID } from '../../engine/endings.ts';
import { ENDING_COPY } from '../../content/copy.ts';
import { useGame } from '../../state/game.ts';
import { WantButton, WtpQuestion } from './Claim.tsx';
import { closePaywall, paywallAllowed, usePaywall, type PaywallContext } from './paywall.ts';
import { openKeepsake } from './shopNav.ts';
import { CosmeticPreview } from './CosmeticPreview.tsx';
import './shop.css';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

export function ItemPreview({ item, ctx }: { item: CatalogItem; ctx?: PaywallContext }) {
  const slot = SLOT_OF[item.kind];
  if (slot) return <CosmeticPreview slot={slot} cosmetic={item.cosmetic!} size="modal" className="pw-preview" />;
  if (item.id === 'keepsake_book') return <div className="ks-mini pw-preview" aria-hidden="true"><span>封面</span><span>几个世界</span><span>人生地图</span><span>结局和你的话</span></div>;
  if (item.id === 'foil_card') return <div className="pw-preview pw-foil" aria-hidden="true"><span>{item.icon}</span></div>;
  const ending = ctx?.endingId ? ENDING_COPY[ctx.endingId] : undefined;
  return <div className={`pw-preview pw-physical${ending ? ' pw-medal' : ''}`} aria-hidden="true"><span>{ending?.icon ?? item.icon}</span></div>;
}

function Redeem({ item, onDone }: { item: CatalogItem; onDone: () => void }) {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const submit = () => {
    const r = checkCode(code);
    if (!r.ok) { setMsg({ ok: false, text: REDEEM_ERROR[r.reason] }); return; }
    const got = ITEM_BY_ID[r.itemId];
    const fresh = claimItem(got, 'code');
    if (got.id === item.id) onDone();
    setMsg({ ok: true, text: got.id === item.id ? (fresh ? `兑换成功：${got.name} ✓` : `${got.name} 你已经有了，不需要重复兑换。`)
      : fresh ? `这个码是「${got.name}」的，已经帮你解锁了 ✓` : `这个码是「${got.name}」的，你已经有了。` });
    setCode('');
  };
  return (
    <form className="pw-redeem" onSubmit={(e) => { e.preventDefault(); if (code.trim()) submit(); }}>
      <div className="redeem">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="RS-XXXX-XXXX-XXXX" aria-label="兑换码" autoCapitalize="characters" spellCheck={false} autoFocus />
        <button className="btn" type="submit" disabled={!code.trim()}>兑换</button>
      </div>
      {msg && <p className={msg.ok ? 'pos small' : 'neg small'} role="status">{msg.text}</p>}
    </form>
  );
}

function Unlocked({ item }: { item: CatalogItem }) {
  const slot = SLOT_OF[item.kind];
  const equipped = useCosmetics((s) => (slot ? s[slot] : null));
  const equip = useCosmetics((s) => s.equip);
  const screen = useGame((s) => s.screen);
  return (
    <div className="pw-actions">
      <p className="pos pw-done" role="status">已解锁 ✓（仅保存在当前设备）</p>
      {slot && (equipped === item.cosmetic
        ? <span className="owned-tag">正在用</span>
        : <button className="btn primary" onClick={() => equip(slot, item.cosmetic as Equipped[typeof slot] as never)}>换上</button>)}
      {item.id === 'keepsake_book' && screen !== 'keepsake' && <button className="btn primary" onClick={() => { closePaywall(); openKeepsake(); }}>打开纪念册</button>}
      {item.id === 'foil_card' && <p className="muted small">在结局图鉴里，走到过的结局上会出现「✨ 典藏版」。</p>}
      <WtpQuestion item={item} />
      <button className="btn ghost" onClick={closePaywall}>好的</button>
    </div>
  );
}

function Digital({ item, ctx }: { item: CatalogItem; ctx: PaywallContext }) {
  const owned = useOwned(item.id);
  const equip = useCosmetics((s) => s.equip);
  const [redeem, setRedeem] = useState(false);
  const [pay, setPay] = useState<'' | 'busy' | 'cancelled' | 'unavailable'>('');
  const aliveRef = useRef(true);
  useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);
  const live = canCheckout(item.id);
  const slot = SLOT_OF[item.kind];
  const afterUnlock = () => { if (slot && ctx.equipOnUnlock) equip(slot, item.cosmetic as never); };
  if (owned) return <Unlocked item={item} />;
  const buy = async () => {
    if (pay === 'busy' || ctx.blocked) return;
    setPay('busy');
    const r = await startCheckout(item.id);
    if (!aliveRef.current) return;
    if (r.status === 'paid') afterUnlock();
    setPay(r.status === 'paid' ? '' : r.status);
  };
  return (
    <>
      <p className="pw-line">{live ? '付费解锁后马上就能用（仅保存在当前设备）。' : '支付功能还在接入中，开通后就能在这里直接解锁。'}</p>
      {ctx.blocked && <p className="pw-blocked">{ctx.blocked}</p>}
      <div className="pw-actions">
        {live && <button className="btn primary" disabled={!!ctx.blocked || pay === 'busy'} onClick={() => void buy()}>
          {pay === 'busy' ? '正在打开付款…' : `¥${item.priceCny} 购买${paymentProvider()?.name ? `（${paymentProvider()!.name}）` : ''}`}</button>}
        {pay === 'cancelled' && <p className="muted small" role="status">没有付款，什么也没扣。</p>}
        {pay === 'unavailable' && <p className="muted small" role="status">支付暂时用不了，可以先用兑换码。</p>}
        {FEATURES.shopBeta && <button className={`btn${live ? '' : ' primary'}`} disabled={!!ctx.blocked} onClick={() => { claimItem(item, 'beta'); afterUnlock(); }}>内测期间可以先免费试用</button>}
        {redeemable(item) && (redeem && !ctx.blocked ? <Redeem item={item} onDone={afterUnlock} />
          : <button className="btn" disabled={!!ctx.blocked} onClick={() => setRedeem(true)}>我有兑换码</button>)}
        <button className="btn ghost" onClick={closePaywall}>以后再说</button>
      </div>
    </>
  );
}

function Physical({ item, ctx }: { item: CatalogItem; ctx: PaywallContext }) {
  const ending = ctx.endingId ? ENDING_BY_ID[ctx.endingId] : undefined;
  return (
    <>
      <p className="pw-line"><b>实物定制即将开放。</b>现在还不能下单；点下面「想要实物」告诉作者，想要的人多了就先做。</p>
      {item.id === 'medal_pin' && (ending ? (
        <p className="pw-code">这枚勋章刻的是你亲手玩出的「{ending.zh}」结局。
          {ctx.code ? <> 专属核验码 <code title="可对应回你亲手玩出的那一局">{ctx.code}</code></> : <span className="muted"> 再玩出一次就会生成核验码。</span>}</p>
      ) : <p className="muted small">只能做你走到过的结局：在结局图鉴里点那个结局上的「🏅 定制实体勋章」。</p>)}
      <div className="pw-actions">
        <WantButton id={item.id} label="想要实物" doneLabel="已记下，我也想要" />
        <button className="btn ghost" onClick={closePaywall}>以后再说</button>
      </div>
    </>
  );
}

export function PaywallSheet() {
  const itemId = usePaywall((s) => s.itemId);
  const ctx = usePaywall((s) => s.ctx);
  const screen = useGame((s) => s.screen);
  const box = useRef<HTMLDivElement>(null);
  const item = itemId ? ITEM_BY_ID[itemId] : undefined;
  const open = !!item && FEATURES.shop && paywallAllowed(screen);

  // Never stays open into the play screen.
  useEffect(() => { if (itemId && !paywallAllowed(screen)) closePaywall(); }, [itemId, screen]);
  // Move focus into the dialog container when it opens (keeps keyboard Trap working without flashing a focus ring on ✕ for pointer clicks).
  useEffect(() => { if (open) box.current?.focus(); }, [open, itemId]);

  if (!open || !item) return null;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); closePaywall(); return; }
    if (e.key !== 'Tab' || !box.current) return;
    const els = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!els.length) return;
    const first = els[0], last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  const physical = item.kind === 'physical';
  return (
    <div className="sheet-overlay pw-overlay" onClick={closePaywall}>
      <div ref={box} tabIndex={-1} className="sheet pw-sheet" role="dialog" aria-modal="true" aria-labelledby="pw-title" onKeyDown={onKey} onClick={(e) => e.stopPropagation()}>
        <button className="link sheet-close" onClick={closePaywall} aria-label="关闭">✕</button>
        <div className="pw-head">
          <ItemPreview item={item} ctx={ctx} />
          <div>
            <h2 id="pw-title">{item.icon} {item.name}</h2>
            <p className="pw-price">{physical ? '预计 ' : ''}¥{item.priceCny}{FEATURES.shopBeta && !physical ? <span className="muted small"> · 内测期间免费试用</span> : null}</p>
          </div>
        </div>
        <p className="muted small pw-blurb">{item.blurb}</p>
        {physical ? <Physical key={item.id} item={item} ctx={ctx} /> : <Digital key={item.id} item={item} ctx={ctx} />}
        <p className="muted small pw-rules">只卖纪念品和装扮，不影响概率和结果，不花钱也能免费玩全部内容。</p>
      </div>
    </div>
  );
}
