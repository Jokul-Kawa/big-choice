// Poster maker on the results page (manual 5.3 S7): pick a world, a style and a size, then save a PNG.
// The player's sentence is off by default; hide amounts is on by default.
import { useMemo, useRef, useState } from 'react';
import { useGame } from '../../state/game.ts';
import { CONTENT } from '../../content/index.ts';
import { analyzePath } from '../../engine/ensemble.ts';
import { buildPoster, DEFAULT_POSTER, type PosterOptions, type PosterStyle } from './posterModel.ts';
import { PosterSvg } from './PosterSvg.tsx';
import { posterPng } from './posterPng.ts';
import { savePngBlob } from '../shared/imageSave.ts';
import '../results/replay.css';
import { FEATURES } from '../../features.ts';
import { useOwned } from '../../shop/entitlements.ts';
import { PaidBadge } from '../shop/Claim.tsx';
import { openKeepsake } from '../shop/shopNav.ts';

const STYLES: { id: PosterStyle; zh: string }[] = [
  { id: 'paper', zh: '纸笺' },
  { id: 'night', zh: '星夜' },
  { id: 'pop', zh: '波普' },
];

export function PosterStudio() {
  const { scn, ens, paths, weights } = useGame();
  const [wi, setWi] = useState(0);
  const [opt, setOpt] = useState<PosterOptions>(DEFAULT_POSTER);
  const [status, setStatus] = useState('');
  const ref = useRef<SVGSVGElement>(null);
  const ownBook = useOwned('keepsake_book');
  const safeWi = Math.min(wi, Math.max(0, paths.length - 1));
  const model = useMemo(() => {
    const p = paths[safeWi];
    if (!scn || !ens || !p?.result.complete || !p.result.months.length || p.meta.kind !== 'path') return null;
    const a = analyzePath(scn, CONTENT, ens, safeWi, p.result, weights);
    return buildPoster(scn, ens, safeWi, p.result, a, opt);
  }, [scn, ens, paths, safeWi, weights, opt]);
  if (!scn || !model) return null;
  const set = (p: Partial<PosterOptions>) => setOpt({ ...opt, ...p });

  const download = async () => {
    if (!ref.current) return;
    setStatus('正在生成…');
    try {
      const blob = await posterPng(ref.current);
      const mode = savePngBlob(blob, `人生沙盘-${model.titleZh}-${opt.style}-${opt.size.replace(':', 'x')}.png`, `结局海报 · ${model.titleZh}`);
      setStatus(mode === 'preview' ? '已打开图片，长按即可保存 ✓' : '已保存图片 ✓');
    } catch (e) {
      setStatus(`没能生成图片：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <section className="panel replay poster-studio" id="poster">
      <h2>结局海报 · 留个纪念</h2>
      <div className="ps-layout">
        <div className="ps-preview"><PosterSvg ref={ref} m={model} opt={opt} className="ps-svg" /></div>
        <div className="ps-controls">
          {scn.options.length > 1 && (
            <fieldset><legend>哪个世界</legend>
              {scn.options.map((w, i) => <button key={w.id} className={`chip${i === safeWi ? ' on' : ''}`} aria-pressed={i === safeWi} onClick={() => setWi(i)}>{w.name}</button>)}
            </fieldset>
          )}
          <fieldset><legend>风格</legend>
            {STYLES.map((s) => <button key={s.id} className={`chip${opt.style === s.id ? ' on' : ''}`} aria-pressed={opt.style === s.id} onClick={() => set({ style: s.id })}>{s.zh}</button>)}
          </fieldset>
          <fieldset><legend>尺寸</legend>
            {(['3:4', '9:16'] as const).map((s) => <button key={s} className={`chip${opt.size === s ? ' on' : ''}`} aria-pressed={opt.size === s} onClick={() => set({ size: s })}>{s === '3:4' ? '3:4 朋友圈' : '9:16 手机壁纸'}</button>)}
          </fieldset>
          <label className="ps-toggle"><input type="checkbox" checked={opt.hideAmounts} onChange={(e) => set({ hideAmounts: e.target.checked })} /> 隐藏金额（只显示变化百分比）</label>
          <label className="ps-toggle"><input type="checkbox" checked={opt.showLifeMap} onChange={(e) => set({ showLifeMap: e.target.checked })} /> 放上人生地图</label>
          <label className="ps-toggle"><input type="checkbox" checked={opt.showSentence} onChange={(e) => set({ showSentence: e.target.checked })} /> 写上我当初纠结的那句话</label>
          <p className="muted small">海报上每个数字都来自这次推演。图片只在你的设备上生成，不会上传。</p>
          <button className="btn primary" onClick={() => void download()}>保存海报图片 PNG</button>
          {status && <p className="muted" role="status">{status}</p>}
          {/* D56: the share poster stays free; the print-resolution set is part of 人生纪念册. */}
          {FEATURES.shop && (
            <p className="muted small ps-print">打印清晰度（A4、300 dpi）的版本在「人生纪念册」里。
              {ownBook ? <button className="link" onClick={openKeepsake}>打开纪念册</button> : <PaidBadge itemId="keepsake_book" />}</p>
          )}
        </div>
      </div>
    </section>
  );
}
