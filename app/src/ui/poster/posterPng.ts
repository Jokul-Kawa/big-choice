// SVG poster → PNG, rendered on the device (nothing is uploaded).
// Same-origin <image> references (e.g. /avatars/*.jpg) are inlined as data URIs before rasterizing so PNG export stays crisp and self-contained.

async function toDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(typeof fr.result === 'string' ? fr.result : null);
      fr.onerror = () => resolve(null);
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Renders an SVG element to a PNG blob at full or scaled size, releasing canvas memory immediately. */
export async function posterPng(svg: SVGSVGElement, opts?: { scale?: number }): Promise<Blob> {
  const scale = opts?.scale ?? 1;
  const rawW = Number(svg.getAttribute('width')), rawH = Number(svg.getAttribute('height'));
  if (!Number.isFinite(rawW) || rawW <= 0 || !Number.isFinite(rawH) || rawH <= 0) {
    throw new Error('图片尺寸无效');
  }
  const W = Math.max(1, Math.round(rawW * scale));
  const H = Math.max(1, Math.round(rawH * scale));
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const imgs = [...clone.querySelectorAll('image')];
  await Promise.all(imgs.map(async (el) => {
    const href = el.getAttribute('href') || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
    if (!href || href.startsWith('data:')) return;
    const dataUrl = await toDataUrl(href);
    if (dataUrl) el.setAttribute('href', dataUrl);
  }));
  const xml = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const canvas = document.createElement('canvas');
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('图片没生成成功，请再试一次'));
      img.src = url;
    });
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前浏览器不支持生成图片，换个浏览器试试');
    ctx.drawImage(img, 0, 0, W, H);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('图片导出失败'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 0; canvas.height = 0;
  }
}
