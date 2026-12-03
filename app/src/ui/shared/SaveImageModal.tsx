// Preview modal for saving PNG images on WeChat / iOS / Android (long-press to save to photo album, or Web Share API).
import { useEffect, useState } from 'react';
import { isWeChat, useSaveImage, type ImagePreview } from './imageSave.ts';

function SaveImageBody({ item, close }: { item: ImagePreview; close: () => void }) {
  const [msg, setMsg] = useState('');
  const wx = isWeChat();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const canShare = (() => {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof File === 'undefined') return false;
      const f = new File([item.blob], item.filename, { type: 'image/png' });
      return typeof navigator.canShare === 'function' ? navigator.canShare({ files: [f] }) : false;
    } catch { return false; }
  })();

  const share = async () => {
    try {
      const f = new File([item.blob], item.filename, { type: 'image/png' });
      await navigator.share({ files: [f], title: item.title });
      setMsg('已调起系统分享 ✓');
    } catch (e) {
      if ((e as { name?: string })?.name !== 'AbortError') setMsg('没能调起分享，请直接长按上方图片保存。');
    }
  };

  return (
    <div className="sheet-overlay img-save-overlay" role="dialog" aria-modal="true" aria-label={item.title} onClick={close}>
      <div className="sheet img-save-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{item.title}</h2>
          <button className="link" onClick={close} aria-label="关闭">关闭</button>
        </div>
        <p className="img-save-tip">{wx ? '微信里请长按下方图片，选「保存图片」存到相册。' : '长按下方图片，即可保存到手机相册。'}</p>
        <div className="img-save-wrap">
          <img src={item.url} alt={item.title} className="img-save-preview" />
        </div>
        <div className="img-save-actions">
          {canShare && <button className="btn primary" onClick={() => void share()}>系统分享 / 存到相册</button>}
          {!wx && <a className="btn ghost" href={item.url} download={item.filename}>下载原图文件</a>}
          <button className="btn ghost" onClick={close}>完成</button>
        </div>
        {msg && <p className="muted small" role="status">{msg}</p>}
      </div>
    </div>
  );
}

export function SaveImageModal() {
  const item = useSaveImage((s) => s.item);
  const close = useSaveImage((s) => s.close);
  if (!item) return null;
  return <SaveImageBody key={item.url} item={item} close={close} />;
}
