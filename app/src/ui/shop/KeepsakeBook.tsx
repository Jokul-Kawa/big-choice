// 人生纪念册 screen (D55): the four A4 pages of the decision currently loaded, saved as 300 dpi PNGs or printed
// (window.print(); the print stylesheet shows only the pages). Needs a finished decision and the keepsake_book item.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { BAD_LUCK } from '../../content/badluck.ts';
import { ITEM_BY_ID } from '../../shop/catalog.ts';
import { useOwned } from '../../shop/entitlements.ts';
import { listGames, type SavedGame } from '../../lib/storage.ts';
import { posterPng } from '../poster/posterPng.ts';
import { isMobileSaveEnv, isWeChat, savePngBlob } from '../shared/imageSave.ts';
import { buildKeepsake, DEFAULT_KEEPSAKE, PAGE_TITLES, type KeepsakeOptions } from './keepsakeModel.ts';
import { KeepsakePage } from './KeepsakePages.tsx';
import { BuyButton, Price, WtpQuestion } from './Claim.tsx';
import { useShopNav } from './shopNav.ts';
import './shop.css';

const ITEM = ITEM_BY_ID.keepsake_book;

async function savePng(svg: SVGSVGElement, name: string, title: string, scale: number): Promise<'downloaded' | 'preview'> {
  const blob = await posterPng(svg, { scale });
  return savePngBlob(blob, name, title);
}

/** Pick a finished decision when none is loaded. */
function PickGame() {
  const start = useGame((s) => s.start);
  const go = useGame((s) => s.go);
  const [games, setGames] = useState<SavedGame[] | null>(null);
  useEffect(() => { void listGames().then((g) => setGames(g.filter((x) => x.finished))); }, []);
  if (!games) return <p className="muted">正在读取你玩过的记录…</p>;
  if (!games.length) return <p className="muted">还没有走到结局的记录。先去玩完一局，就能做成纪念册啦。</p>;
  return (
    <ul className="ks-pick">
      {games.map((g) => (
        <li key={g.id}><button className="btn" onClick={() => void start(g.scn, g).then(() => {
          const cur = useGame.getState();
          if (cur.scn?.id === g.scn.id && cur.screen !== 'home') go('keepsake');
        })}>📖 {g.title}</button>
          <span className="muted small">{new Date(g.updatedAt).toLocaleDateString()}</span></li>
      ))}
    </ul>
  );
}

export function KeepsakeBook() {
  const { scn, ens, paths, weights, go } = useGame();
  const back = useShopNav((s) => s.keepsakeFrom);
  const owned = useOwned(ITEM.id);
  const [opt, setOpt] = useState<KeepsakeOptions>(DEFAULT_KEEPSAKE);
  const [lite, setLite] = useState<boolean>(() => isMobileSaveEnv());
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const refs = useRef<(SVGSVGElement | null)[]>([]);
  const ready = !!scn && !!ens && paths.length > 0 && paths.every((p) => p.result.complete && p.result.months.length > 0);
  const model = useMemo(() => {
    if (!ready) return null;
    let reflection = '';
    try { reflection = localStorage.getItem(`note:${scn!.id}`) ?? ''; } catch { /* private mode */ }
    return buildKeepsake(scn!, ens!, paths.map((p) => ({ run: p.run, decisions: p.decisions, result: p.result, badLuck: p.meta.kind === 'badluck' ? BAD_LUCK[scn!.pack] : undefined })), weights, opt, reflection);
  }, [ready, scn, ens, paths, weights, opt]);

  const scale = lite ? 0.5 : 1;
  const mobile = isMobileSaveEnv();
  const saveAll = async () => {
    if (saving) return;
    if (mobile) {
      setStatus('手机 / 微信不支持一次存多张图，请点下面每一页的「存这一页」逐页长按保存。');
      return;
    }
    setSaving(true);
    setStatus(lite ? '正在生成纪念册图片…' : '正在生成高清打印版图片…');
    try {
      for (let i = 0; i < 4; i++) {
        const svg = refs.current[i];
        if (svg) await savePng(svg, `人生纪念册-${scn!.title}-${i + 1}-${PAGE_TITLES[i]}.png`, `人生纪念册 · 第 ${i + 1} 页`, scale);
        await new Promise((r) => setTimeout(r, 400)); // browsers drop downloads fired in the same instant
      }
      setStatus('4 页都存好了 ✓（如果只下载了一张，浏览器可能拦了多个下载，可以一页一页存）');
    } catch (e) { setStatus(`没能生成图片：${e instanceof Error ? e.message : String(e)}`); }
    finally { setSaving(false); }
  };
  const saveOne = async (i: number) => {
    if (saving) return;
    const svg = refs.current[i];
    if (!svg) return;
    setSaving(true);
    setStatus(`正在生成第 ${i + 1} 页…`);
    try {
      const mode = await savePng(svg, `人生纪念册-${scn!.title}-${i + 1}-${PAGE_TITLES[i]}.png`, `人生纪念册 · 第 ${i + 1} 页（${PAGE_TITLES[i]}）`, scale);
      setStatus(mode === 'preview' ? `第 ${i + 1} 页已打开，长按图片即可保存 ✓` : `第 ${i + 1} 页存好了 ✓`);
    } catch (e) { setStatus(`没能生成图片：${e instanceof Error ? e.message : String(e)}`); }
    finally { setSaving(false); }
  };
  const printBook = () => {
    if (isWeChat()) {
      setStatus('微信内置浏览器不支持直接打印或导出 PDF，请点右上角「⋯」在系统浏览器打开后再打印。');
      return;
    }
    window.print();
  };

  return (
    <div className="shop ks">
      <header className="topbar no-print">
        <button className="link" onClick={() => go(back)}>← 返回</button>
        <h1 className="title">📖 人生纪念册{ready ? ` · ${scn!.title}` : ''}</h1>
      </header>

      {!owned ? (
        <section className="panel shop-item-solo no-print">
          <p className="si-icon" aria-hidden="true">{ITEM.icon}</p>
          <h2>{ITEM.name}</h2>
          <p className="muted">{ITEM.blurb}</p>
          <Price item={ITEM} />
          <BuyButton item={ITEM} blocked={ready ? undefined : '先玩完一局'} />
        </section>
      ) : !ready || !model ? (
        <section className="panel no-print">
          <h2>选一局做成纪念册</h2>
          <PickGame />
        </section>
      ) : (
        <>
          <WtpQuestionBlock />
          <section className="panel ks-controls no-print">
            <label className="ps-toggle"><input type="checkbox" checked={opt.hideAmounts} onChange={(e) => setOpt({ ...opt, hideAmounts: e.target.checked })} /> 隐藏具体金额（只看变化幅度）</label>
            <label className="ps-toggle"><input type="checkbox" checked={opt.showSentence} onChange={(e) => setOpt({ ...opt, showSentence: e.target.checked })} /> 封面写上我当初纠结的那句话</label>
            <label className="ps-toggle"><input type="checkbox" checked={lite} onChange={(e) => setLite(e.target.checked)} /> 手机省流版（生成更快、不易闪退；取消勾选导出高清打印版）</label>
            <div className="ks-actions">
              {!mobile && <button className="btn primary" onClick={() => void saveAll()}>保存 4 页{lite ? '图片' : '高清图片'}</button>}
              <button className={mobile ? 'btn primary' : 'btn'} onClick={printBook}>打印 / 存成 PDF</button>
            </div>
            <p className="muted small">{mobile ? '点每一页下面的「存这一页」，弹出大图后长按即可存到相册。' : '标准 A4 高清画质，打印出来也清楚。'}图片在本地生成，不会上传。打印时选「A4、无边距」效果最好。</p>
            {status && <p className="muted" role="status">{status}</p>}
          </section>
          <section className="ks-pages">
            {[1, 2, 3, 4].map((p) => (
              <figure key={p} className="ks-page">
                <KeepsakePage ref={(el) => { refs.current[p - 1] = el; }} m={model} page={p} className="ks-svg" />
                <figcaption className="no-print">第 {p} 页 · {PAGE_TITLES[p - 1]} <button className="link" onClick={() => void saveOne(p - 1)}>存这一页</button></figcaption>
              </figure>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

function WtpQuestionBlock() {
  return <div className="no-print ks-wtp"><WtpQuestion item={ITEM} /></div>;
}
