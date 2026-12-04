// A sheet showing one earned ending as a 典藏结局卡: live foil card, an editable line, save as PNG.
// Opened from the shop's 纪念品 section and from the album (earned endings only).
import { useEffect, useRef, useState } from 'react';
import { FoilCard, FoilCardSvg } from './FoilCard.tsx';
import { saveFoilPng, type FoilData } from './foilData.ts';

export function FoilSheet({ d, onClose }: { d: FoilData; onClose: () => void }) {
  const [line, setLine] = useState(d.line);
  const [status, setStatus] = useState('');
  const svg = useRef<SVGSVGElement>(null);
  const data = { ...d, line: line.trim() };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const save = async () => {
    if (!svg.current) return;
    setStatus('正在生成…');
    try {
      const mode = await saveFoilPng(svg.current, data);
      setStatus(mode === 'preview' ? '已打开图片，长按即可保存 ✓' : '已保存图片 ✓');
    } catch (e) { setStatus(`没能生成图片：${e instanceof Error ? e.message : String(e)}`); }
  };
  return (
    <div className="sheet-overlay foil-overlay" role="dialog" aria-modal="true" aria-label="典藏结局卡" onClick={onClose}>
      <div className="sheet foil-sheet" onClick={(e) => e.stopPropagation()}>
        <button className="link sheet-close" onClick={onClose} aria-label="关闭">✕</button>
        <FoilCard d={data} />
        <label className="foil-edit">印在卡上的话（默认用你在这个结局留给自己的那句）
          <input value={line} maxLength={40} onChange={(e) => setLine(e.target.value)} placeholder="写一句给自己的话，或者留空用结局原句" />
        </label>
        <div className="foil-actions">
          <button className="btn primary" onClick={() => void save()}>保存闪卡图片</button>
          <span className="muted small">{status || '划动屏幕或鼠标，卡面会反光。图片在本地生成，不会上传。'}</span>
        </div>
        <div className="offscreen" aria-hidden="true"><FoilCardSvg ref={svg} d={data} /></div>
      </div>
    </div>
  );
}
