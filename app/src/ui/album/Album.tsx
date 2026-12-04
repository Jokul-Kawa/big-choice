// Album (manual 5.3 S6): every ending, silhouettes for undiscovered ones, badges, lines to yourself.
import { useEffect, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { ENDINGS } from '../../engine/endings.ts';
import { ENDING_COPY, ENDING_COPY_FALLBACK } from '../../content/copy.ts';
import { loadAlbum, type Album as AlbumData } from '../../lib/storage.ts';
import { FEATURES } from '../../features.ts';
import { useOwned } from '../../shop/entitlements.ts';
import { ITEM_BY_ID } from '../../shop/catalog.ts';
import { FoilSheet } from '../shop/FoilSheet.tsx';
import { foilFrom, type FoilData } from '../shop/foilData.ts';
import { openShop } from '../shop/shopNav.ts';
import { PaidBadge } from '../shop/Claim.tsx';
import { albumEndingActions } from '../shop/paywall.ts';
import '../shop/shop.css';
import { useCosmetics } from '../../shop/cosmetics.ts';
import { cardBackClass } from '../cardBack.ts';
import { EndingMedallion } from '../shared/EndingMedallion.tsx';
import { UiIcon } from '../shared/Icons.tsx';

const BADGES: Record<string, string> = { first_ending: '第一个结局', survived_bad_luck: '🏅 熬过了倒霉年', collector: '全收集' };
/** Bad-luck badges are stored per pack ("survived_bad_luck:job"); any of them lights the badge. */
const earned = (badges: Record<string, string> | undefined, id: string) =>
  !!badges && (!!badges[id] || Object.keys(badges).some((k) => k.startsWith(`${id}:`)));
const MEDAL_PRICE = ITEM_BY_ID.medal_pin.priceCny;
const GROUP: Record<string, string> = { severe: '难关', hidden: '隐藏', shared: '通用', fallback: '通用' };
const PACK_LABEL: Record<string, string> = { job: '换工作', study: '考研/考公', housing: '租房/买房', custom: '自定义' };

export function Album() {
  const go = useGame((s) => s.go);
  const albumFrom = useGame((s) => s.albumFrom);
  const [album, setAlbum] = useState<AlbumData | null>(null);
  const [foil, setFoil] = useState<FoilData | null>(null);
  const ownFoil = useOwned('foil_card');
  const thanks = useOwned('tip_frame');
  const cardBack = useCosmetics((s) => s.cardBack);
  useEffect(() => { void loadAlbum().then(setAlbum); }, []);
  const found = album ? Object.keys(album.endings).length : 0;
  return (
    <div className="album">
      <header className="topbar">
        <button className="link" onClick={() => go(albumFrom)}>← 返回</button>
        <h1 className="title">结局图鉴 · {found}/{ENDINGS.length}</h1>
        {FEATURES.shop && <button className="link shop-entry" onClick={() => openShop()}><UiIcon name="shop" size={15} /> 小铺</button>}
        <button className="link" onClick={() => go('home')}>首页</button>
      </header>
      <section className="album-grid">
        {ENDINGS.map((e) => {
          const got = album?.endings[e.id];
          const copy = ENDING_COPY[e.id] ?? ENDING_COPY_FALLBACK;
          const groupLabel = e.group === 'pack' ? (PACK_LABEL[e.pack ?? ''] ?? '专属') : GROUP[e.group];
          // Earned endings only: a keepsake of something earned (manual 15.1 rule 2). Unearned ones get no buy action.
          const actions = albumEndingActions(!!got, ownFoil);
          return (
            <article key={e.id} className={got ? `a-card got${cardBackClass(cardBack)}` : 'a-card'}>
              <div className="e-icon">
                <EndingMedallion
                  endingId={e.id}
                  rarity={e.group === 'hidden' ? 'hidden' : e.group === 'pack' ? 'rare' : 'common'}
                  locked={!got}
                  size="card"
                />
              </div>
              <h3>{got ? e.zh : e.group === 'hidden' ? '？？？' : e.zh}</h3>
              {groupLabel && <span className="chip small">{groupLabel}</span>}
              {got ? (
                <>
                  <p className="e-line">{copy.line}</p>
                  <p className="muted">首次走到：{new Date(got.firstAt).toLocaleDateString()} · 共 {got.count} 次<br />{got.lastTitle}</p>
                  {got.lines.length > 0 && <p className="quote">「{got.lines[got.lines.length - 1]}」</p>}
                  {actions.length > 0 && (
                    <div className="a-shop">
                      {actions.includes('foil') && <button className="chip foil-btn" onClick={() => setFoil(foilFrom(got))}>✨ 典藏版</button>}
                      {actions.includes('foilLocked') && <PaidBadge itemId="foil_card" label="✨ 典藏版 🔒" />}
                      {actions.includes('medal') && <PaidBadge itemId="medal_pin" label={`🏅 定制实体勋章 ¥${MEDAL_PRICE}`} ctx={{ endingId: e.id, code: got.proof?.code }} />}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="muted">还没走到过</p>
                  {FEATURES.shop && <p className="muted small a-earn">走到这个结局后，可以定制它的实体勋章</p>}
                </>
              )}
            </article>
          );
        })}
      </section>
      <section className={`panel${FEATURES.shop && thanks ? ' thanks-frame' : ''}`}>
        <h2>徽章{FEATURES.shop && thanks && <span className="thanks-tag">🧋 谢谢你请的奶茶</span>}</h2>
        <div className="chips">{Object.entries(BADGES).map(([id, l]) => <span key={id} className={earned(album?.badges, id) ? 'chip on' : 'chip off'}>{l}</span>)}</div>
      </section>
      {foil && <FoilSheet d={foil} onClose={() => setFoil(null)} />}
    </div>
  );
}
