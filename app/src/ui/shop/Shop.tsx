// 小铺 (manual §15, D55). Built for the friend playtest: everything is free during the beta and each claim asks
// whether the player would pay. Rules (manual §15.1) are hard: nothing here sells odds, results, accuracy, options,
// endings or medals; no timers, no "limited offer", no random draws. Never reachable from the play screen.
import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { FEATURES } from '../../features.ts';
import { ENDINGS, ENDING_BY_ID } from '../../engine/endings.ts';
import { ENDING_COPY } from '../../content/copy.ts';
import { CATALOG, ITEM_BY_ID, SECTIONS, SLOT_OF, type CatalogItem } from '../../shop/catalog.ts';
import { claimItem, useEntitlements, useOwned } from '../../shop/entitlements.ts';
import { feedbackSummary, useFeedback } from '../../shop/feedback.ts';
import { checkCode, REDEEM_ERROR } from '../../shop/redeem.ts';
import { useCosmetics, type CosmeticSlot, type Equipped } from '../../shop/cosmetics.ts';
import { listGames, loadAlbum, type Album } from '../../lib/storage.ts';
import { BuyButton, Price, WantButton, WtpQuestion } from './Claim.tsx';
import { openPaywall } from './paywall.ts';
import { FoilSheet } from './FoilSheet.tsx';
import { foilFrom, type FoilData } from './foilData.ts';
import { openKeepsake, useShopNav } from './shopNav.ts';
import { CosmeticPreview } from './CosmeticPreview.tsx';
import { UiIcon, type UiIconName } from '../shared/Icons.tsx';
import './shop.css';

const SLOT_TITLE: Record<CosmeticSlot, string> = { theme: '世界主题', outfit: '人物装扮', cardBack: '卡背' };
const SHOP_ICON: Record<string, UiIconName> = {
  keepsake_book: 'book', foil_card: 'card', medal_pin: 'medal', poster_print: 'frame',
  tip_coffee: 'coffee', tip_meal: 'spark', tip_cheer: 'heart',
};

function useShopData() {
  const [album, setAlbum] = useState<Album | null>(null);
  const [finished, setFinished] = useState(0);
  useEffect(() => {
    void loadAlbum().then(setAlbum);
    void listGames().then((g) => setFinished(g.filter((x) => x.finished).length));
  }, []);
  return { album, finished };
}

function ItemHead({ item }: { item: CatalogItem }) {
  const ico = SHOP_ICON[item.id];
  return (
    <div className="si-head">
      <span className="si-icon" aria-hidden="true">{ico ? <UiIcon name={ico} size={20} /> : item.icon}</span>
      <div><h3>{item.name}</h3><Price item={item} /></div>
    </div>
  );
}

function CosmeticCard({ item }: { item: CatalogItem }) {
  const owned = useOwned(item.id);
  const slot = SLOT_OF[item.kind]!;
  const equipped = useCosmetics((s) => s[slot]);
  const equip = useCosmetics((s) => s.equip);
  const id = item.cosmetic as Equipped[typeof slot];
  const on = equipped === id;
  return (
    <article className={`si cos${on ? ' equipped' : ''}`}>
      <div className="cos-stage">
        <CosmeticPreview slot={slot} cosmetic={item.cosmetic!} size="card" />
        {on ? <span className="cos-pill on">✓ 正在用</span> : owned ? <span className="cos-pill owned">已拥有</span> : null}
      </div>
      <div className="cos-meta">
        <h3>{item.name}</h3>
        <Price item={item} />
      </div>
      <p className="muted small cos-blurb">{item.blurb}</p>
      <div className="si-actions">
        {owned
          ? <button className={`btn small-btn${on ? '' : ' primary'}`} aria-pressed={on} onClick={() => equip(slot, (on ? 'default' : id) as never)}>{on ? '换回默认' : '换上'}</button>
          : <BuyButton item={item} ctx={{ equipOnUnlock: true }} />}
      </div>
      <WtpQuestion item={item} />
    </article>
  );
}

function Keepsakes({ album, finished, onFoil }: { album: Album | null; finished: number; onFoil: (d: FoilData) => void }) {
  const book = ITEM_BY_ID.keepsake_book, foil = ITEM_BY_ID.foil_card;
  const ownBook = useOwned(book.id), ownFoil = useOwned(foil.id);
  const earned = album ? Object.values(album.endings) : [];
  return (
    <div className="si-grid two">
      <article className="si">
        <ItemHead item={book} />
        <p className="muted small">{book.blurb}</p>
        <div className="ks-mini" aria-hidden="true"><span>封面</span><span>世界对比</span><span>人生地图</span><span>结局和你的话</span></div>
        <div className="si-actions">
          {ownBook ? <button className="btn primary small-btn" onClick={openKeepsake}>打开纪念册</button>
            : <BuyButton item={book} blocked={finished ? undefined : '先玩完一局才能做纪念册'} />}
        </div>
        <WtpQuestion item={book} />
      </article>
      <article className="si">
        <ItemHead item={foil} />
        <p className="muted small">{foil.blurb}</p>
        {ownFoil ? (
          earned.length ? (
            <div className="foil-picks">{earned.map((e) => (
              <button key={e.endingId} className="chip" onClick={() => onFoil(foilFrom(e))}>{ENDING_COPY[e.endingId]?.icon} {ENDING_BY_ID[e.endingId]?.zh ?? e.endingId}</button>
            ))}</div>
          ) : <p className="muted small">还没有走到过结局。</p>
        ) : (
          <div className="foil-mini" aria-hidden="true">
            <span className="fm-card fm-back">✦</span>
            <span className="fm-card fm-front"><b>✨</b><em>闪卡典藏</em></span>
          </div>
        )}
        <p className="muted small">已解锁 {earned.length}/{ENDINGS.length} 个结局；只有走到过的才能做成闪卡。</p>
        <div className="si-actions"><BuyButton item={foil} blocked={earned.length ? undefined : '先玩出一个结局再解锁'} /></div>
        <WtpQuestion item={foil} />
      </article>
    </div>
  );
}

function Physical({ album, finished }: { album: Album | null; finished: number }) {
  const medal = ITEM_BY_ID.medal_pin, print = ITEM_BY_ID.poster_print;
  const earned = album ? Object.values(album.endings) : [];
  return (
    <div className="si-grid two">
      <article className="si">
        <ItemHead item={medal} />
        <p className="muted small">{medal.blurb}</p>
        {earned.length === 0 ? <p className="muted small">先玩出一个结局，这里会出现它的专属核验码。</p> : (
          <ul className="codes">
            {earned.map((e) => (
              <li key={e.endingId}><span>{ENDING_COPY[e.endingId]?.icon} {ENDING_BY_ID[e.endingId]?.zh ?? e.endingId}</span>
                {e.proof ? <code title="可对应回你亲手玩出的那一局">{e.proof.code}</code> : <span className="muted small">再玩出一次就会生成核验码</span>}</li>
            ))}
          </ul>
        )}
        <div className="si-actions"><BuyButton item={medal} /><WantButton id={medal.id} label="想要实物" doneLabel="已记下" /></div>
      </article>
      <article className="si">
        <ItemHead item={print} />
        <p className="muted small">{print.blurb}</p>
        <p className="muted small">{finished ? `你已经玩完 ${finished} 局了，结局海报在结果页最下面「更多分析」里。` : '先玩完一局，就有自己的结局海报了。'}</p>
        <div className="si-actions"><BuyButton item={print} /><WantButton id={print.id} label="想要实物" doneLabel="已记下" /></div>
      </article>
    </div>
  );
}

function TipJar() {
  const tip = ITEM_BY_ID.tip_milktea;
  const tips = useFeedback((s) => s.tips);
  const addTip = useFeedback((s) => s.tip);
  const ownFrame = useOwned('tip_frame');
  const [qr, setQr] = useState(false);
  return (
    <article className="si tip">
      <ItemHead item={tip} />
      <p>{FEATURES.shopBeta ? '内测期间不收钱。点「请一杯」就算你请过了，开发者会在反馈里看到这份心意。' : tip.blurb}</p>
      {!FEATURES.shopBeta && !FEATURES.payments && (
        // Hook: drop a QR image at public/tip-qr.png and it shows up here (hidden while it fails to load).
        <img className={`tip-qr${qr ? '' : ' hidden'}`} src={`${import.meta.env.BASE_URL}tip-qr.png`} alt="打赏二维码" onLoad={() => setQr(true)} onError={() => setQr(false)} />
      )}
      <div className="si-actions">
        {FEATURES.shopBeta ? (
          <button className="btn primary small-btn" onClick={() => { addTip(); claimItem(tip, 'beta'); }}>🧋 请一杯</button>
        ) : FEATURES.payments ? (
          <button className="btn primary small-btn" onClick={() => openPaywall(tip.id)}>🧋 请一杯</button>
        ) : qr ? (
          <button className="btn primary small-btn" onClick={() => { addTip(); claimItem(tip, 'gift'); }}>🧋 我已扫码支持</button>
        ) : (
          <WantButton id={tip.id} label="想支持" doneLabel="收到心意" />
        )}
        {tips > 0 && <span className="muted small">你已经请了 {tips} 杯，谢谢！</span>}
      </div>
      {!FEATURES.shopBeta && !FEATURES.payments && !qr && <p className="muted small">赞赏通道即将开放，谢谢你的心意！</p>}
      {ownFrame && <p className="muted small">送你的「感谢徽章框」已经挂在结局图鉴的徽章栏上了。</p>}
      <WtpQuestion item={tip} />
    </article>
  );
}

function Redeem() {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const submit = () => {
    const r = checkCode(code);
    if (!r.ok) { setMsg({ ok: false, text: REDEEM_ERROR[r.reason] }); return; }
    const item = ITEM_BY_ID[r.itemId];
    const fresh = claimItem(item, 'code');
    setMsg({ ok: true, text: fresh ? `兑换成功：${item.name} ✓` : `${item.name} 你已经有了，不需要重复兑换。` });
    setCode('');
  };
  return (
    <section className="panel shop-sec" id="redeem">
      <h2>兑换码</h2>
      <form className="redeem" onSubmit={(e) => { e.preventDefault(); if (code.trim()) submit(); }}>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="RS-XXXX-XXXX-XXXX" aria-label="兑换码" autoCapitalize="characters" spellCheck={false} />
        <button className="btn" type="submit" disabled={!code.trim()}>兑换</button>
      </form>
      {msg && <p className={msg.ok ? 'pos' : 'neg'} role="status">{msg.text}</p>}
    </section>
  );
}

function FeedbackBox({ album, finished }: { album: Album | null; finished: number }) {
  const feedback = useFeedback();
  const entitlements = useEntitlements((s) => s.list);
  const [state, setState] = useState<'' | 'copied' | 'manual'>('');
  const text = useMemo(() => feedbackSummary({
    feedback: { wtp: feedback.wtp, wants: feedback.wants, tips: feedback.tips }, entitlements, gamesFinished: finished,
    endingsFound: album ? Object.keys(album.endings).length : 0, endingsTotal: ENDINGS.length,
  }), [feedback.wtp, feedback.wants, feedback.tips, entitlements, finished, album]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState('copied'); } catch { setState('manual'); }
  };
  return (
    <section className="panel shop-sec feedback">
      <h2>把反馈发给开发者</h2>
      <p className="muted">点一下就把下面这段话复制好，粘贴到微信发给开发者。里面没有你的名字，也没有你填的金额。</p>
      <button className="btn primary" onClick={() => void copy()}>📋 复制反馈</button>
      {state === 'copied' && <span className="pos" role="status"> 已复制，去微信粘贴吧 ✓</span>}
      {state === 'manual' && <span className="muted" role="status"> 这个浏览器不让自动复制，长按下面的文字全选复制。</span>}
      <textarea readOnly value={text} rows={Math.min(12, text.split('\n').length + 1)} aria-label="反馈内容" onFocus={(e) => e.currentTarget.select()} />
    </section>
  );
}

export function Shop() {
  const go = useGame((s) => s.go);
  const { from, section } = useShopNav();
  const { album, finished } = useShopData();
  const [foil, setFoil] = useState<FoilData | null>(null);
  useEffect(() => { if (section) document.getElementById(`shop-${section}`)?.scrollIntoView({ block: 'start' }); }, [section]);
  const cos = (slot: CosmeticSlot) => CATALOG.filter((i) => !i.hidden && SLOT_OF[i.kind] === slot);

  return (
    <div className="shop">
      <header className="topbar">
        <button className="link" onClick={() => go(from)}>← 返回</button>
        <h1 className="title"><UiIcon name="shop" size={17} /> 小铺</h1>
      </header>

      {FEATURES.shopBeta && (
        <section className="beta-banner">
          <b>内测期间，这里的东西全部免费。</b>
          <span>领一样，回答一个问题：正式版你会不会买。回答只保存在本地，滑到最下面可以一键复制发给作者。</span>
        </section>
      )}
      <p className="shop-rules muted small">这里只有纪念品、外观装扮和小小心意，绝不影响概率、结局和准度；一分不花也能完整玩全部内容。</p>

      {SECTIONS.map((sec) => (
        <section key={sec.id} className="panel shop-sec" id={`shop-${sec.id}`}>
          <h2>{sec.title}</h2>
          <p className="muted small">{sec.lead}</p>
          {sec.id === 'keepsake' && <Keepsakes album={album} finished={finished} onFoil={setFoil} />}
          {sec.id === 'decor' && (['theme', 'outfit', 'cardBack'] as CosmeticSlot[]).map((slot) => {
            const items = cos(slot);
            return (
              <div key={slot} className="cos-group">
                <h3>{SLOT_TITLE[slot]}</h3>
                <div className={`si-grid${items.length === 3 ? ' cols-3' : ' cols-4'}`}>{items.map((i) => <CosmeticCard key={i.id} item={i} />)}</div>
              </div>
            );
          })}
          {sec.id === 'physical' && <Physical album={album} finished={finished} />}
          {sec.id === 'support' && <TipJar />}
          {sec.id === 'soon' && (
            <div className="si-grid cols-3">
              {CATALOG.filter((i) => i.kind === 'soon').map((i) => (
                <article key={i.id} className="si soon">
                  <span className="soon-tag">还没做</span>
                  <div className="si-head"><span className="si-icon" aria-hidden="true">{i.icon}</span><h3>{i.name}</h3></div>
                  <p className="muted small">{i.blurb}</p>
                  <div className="si-actions"><WantButton id={i.id} /></div>
                </article>
              ))}
            </div>
          )}
        </section>
      ))}

      <Redeem />
      {FEATURES.shopBeta && <FeedbackBox album={album} finished={finished} />}
      {foil && <FoilSheet d={foil} onClose={() => setFoil(null)} />}
    </div>
  );
}
