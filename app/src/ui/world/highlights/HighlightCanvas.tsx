// Cinema-grade 3D-CG Highlight Engine: Ken Burns camera motion + bespoke per-scene 60fps Canvas2D VFX
// (golden embers, rain streaks, twilight lanterns, fireworks, volumetric sunbeams) over unified silky 3D-CG
// cutscene artwork, preserving 100% of real engine numbers and live-ticking captions from hl.params.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { clamp } from '../../../engine/math.ts';
import type { Highlight, SceneId } from './pick.ts';

export interface HighlightCanvasProps {
  hl: Highlight;
  /** Scene length in scene seconds. */
  dur: number;
  /** Playback rate (scene seconds per real second). */
  rate: number;
  /** Render only the end state, once. */
  still: boolean;
  onCaption: (text: string) => void;
  /** Animation reached its end (not called in still mode). */
  onEnd: () => void;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const fmt = (v: number) => (Math.abs(v) >= 10000 ? `¥${(v / 10000).toFixed(1).replace(/\.0$/, '')}万` : `¥${Math.round(v).toLocaleString('en-US')}`);
const pct1 = (v: number) => (v >= 10 ? Math.round(v).toString() : v.toFixed(1).replace(/\.0$/, ''));

type VfxKind = 'gold_ribbons' | 'gold_rise' | 'rain_neon' | 'rain_quiet' | 'city_trails' | 'sunbeams' | 'mist_cool' | 'dawn_motes' | 'lanterns' | 'studio_sparks' | 'heal_aura' | 'coast_sparkle' | 'fireworks' | 'cafe_glow' | 'sky_stars' | 'cradle_stars';

interface SceneStyle {
  /** Base artwork file stem under /highlights/<art>.jpg */
  art: 'bonus' | 'move' | 'newyear' | 'hometown' | 'health';
  /** Focal alignment inside the scene artwork */
  pos: string;
  /** Ken Burns start/end zoom and pan fractions */
  zoom: [number, number];
  panX: [number, number];
  panY: [number, number];
  /** Atmospheric CSS grade so every scene has a distinct cinema palette */
  grade: string;
  /** Soft radial cinema vignette tint */
  tint: string;
  vfx: VfxKind;
}

const SCENE_STYLE: Record<SceneId, SceneStyle> = {
  bonus: { art: 'bonus', pos: '50% 45%', zoom: [1.03, 1.14], panX: [-0.015, 0.018], panY: [0.012, -0.012], grade: 'contrast(1.06) saturate(1.12)', tint: 'rgba(245, 185, 88, 0.16)', vfx: 'gold_ribbons' },
  promo: { art: 'newyear', pos: '32% 48%', zoom: [1.1, 1.22], panX: [0.02, -0.02], panY: [0.02, -0.02], grade: 'contrast(1.08) saturate(1.14) hue-rotate(-8deg)', tint: 'rgba(250, 204, 112, 0.2)', vfx: 'gold_rise' },
  overtime: { art: 'move', pos: '22% 44%', zoom: [1.06, 1.15], panX: [-0.016, 0.014], panY: [-0.01, 0.014], grade: 'contrast(1.12) saturate(0.86) brightness(0.82) hue-rotate(12deg)', tint: 'rgba(56, 189, 248, 0.18)', vfx: 'rain_neon' },
  layoff: { art: 'move', pos: '58% 42%', zoom: [1.14, 1.05], panX: [0.016, -0.016], panY: [0, 0.014], grade: 'contrast(1.06) saturate(0.58) brightness(0.8) hue-rotate(16deg)', tint: 'rgba(96, 165, 250, 0.2)', vfx: 'rain_quiet' },
  move: { art: 'move', pos: '54% 48%', zoom: [1.02, 1.12], panX: [-0.022, 0.022], panY: [0.008, -0.008], grade: 'contrast(1.04) saturate(1.08)', tint: 'rgba(251, 168, 92, 0.14)', vfx: 'city_trails' },
  keys: { art: 'health', pos: '46% 52%', zoom: [1.04, 1.15], panX: [-0.016, 0.016], panY: [0.012, -0.012], grade: 'contrast(1.06) saturate(1.22) sepia(0.18) brightness(1.04)', tint: 'rgba(253, 211, 118, 0.22)', vfx: 'sunbeams' },
  pricedrop: { art: 'newyear', pos: '24% 46%', zoom: [1.16, 1.06], panX: [0.014, -0.016], panY: [-0.01, 0.014], grade: 'contrast(1.08) saturate(0.62) brightness(0.84) hue-rotate(18deg)', tint: 'rgba(100, 148, 210, 0.2)', vfx: 'mist_cool' },
  exam: { art: 'health', pos: '62% 48%', zoom: [1.04, 1.14], panX: [-0.016, 0.016], panY: [0.01, -0.014], grade: 'contrast(1.05) saturate(1.08) sepia(0.08)', tint: 'rgba(245, 198, 108, 0.16)', vfx: 'dawn_motes' },
  hometown: { art: 'hometown', pos: '52% 46%', zoom: [1.03, 1.13], panX: [-0.014, 0.018], panY: [0.008, -0.008], grade: 'contrast(1.04) saturate(1.08)', tint: 'rgba(248, 178, 96, 0.16)', vfx: 'lanterns' },
  sidejob: { art: 'bonus', pos: '42% 46%', zoom: [1.04, 1.15], panX: [0.018, -0.016], panY: [0.01, -0.01], grade: 'contrast(1.1) saturate(1.1) hue-rotate(165deg) brightness(0.92)', tint: 'rgba(56, 210, 224, 0.18)', vfx: 'studio_sparks' },
  health: { art: 'health', pos: '55% 48%', zoom: [1.02, 1.09], panX: [-0.012, 0.012], panY: [0.006, -0.008], grade: 'contrast(1.02) saturate(0.95)', tint: 'rgba(94, 212, 200, 0.15)', vfx: 'heal_aura' },
  trip: { art: 'hometown', pos: '64% 40%', zoom: [1.05, 1.16], panX: [-0.022, 0.022], panY: [0.01, -0.01], grade: 'contrast(1.06) saturate(1.18) brightness(1.06) hue-rotate(-10deg)', tint: 'rgba(252, 196, 114, 0.18)', vfx: 'coast_sparkle' },
  newyear: { art: 'newyear', pos: '56% 42%', zoom: [1.02, 1.12], panX: [-0.016, 0.018], panY: [0.012, -0.012], grade: 'contrast(1.06) saturate(1.1)', tint: 'rgba(248, 168, 90, 0.16)', vfx: 'fireworks' },
  startup: { art: 'bonus', pos: '56% 48%', zoom: [1.05, 1.16], panX: [-0.018, 0.018], panY: [0.012, -0.012], grade: 'contrast(1.06) saturate(1.16) brightness(1.05)', tint: 'rgba(248, 192, 98, 0.18)', vfx: 'cafe_glow' },
  abroad: { art: 'move', pos: '52% 34%', zoom: [1.04, 1.15], panX: [-0.02, 0.022], panY: [0.01, -0.016], grade: 'contrast(1.08) saturate(1.12) hue-rotate(8deg)', tint: 'rgba(116, 178, 248, 0.18)', vfx: 'sky_stars' },
  baby: { art: 'health', pos: '44% 48%', zoom: [1.02, 1.11], panX: [-0.012, 0.014], panY: [0.01, -0.01], grade: 'contrast(1.02) saturate(1.14) sepia(0.14) brightness(1.05)', tint: 'rgba(254, 215, 138, 0.2)', vfx: 'cradle_stars' },
};

/** Exact real-number live caption progression for all 16 highlight scenes (100% engine parity). */
function captionAt(hl: Highlight, t: number, dur: number): string {
  const u = clamp(t / Math.max(0.1, dur), 0, 1);
  const f = ss(0.08, 0.84, u);
  switch (hl.scene) {
    case 'bonus': {
      const p = hl.params;
      const label = p.kind === 'scholarship' ? '奖学金' : p.kind === 'raise' ? '月收入' : '年终奖';
      const rw = p.runwayMonths >= 24 ? `${Math.floor(p.runwayMonths / 12)} 年多` : `${p.runwayMonths.toFixed(1)} 个月`;
      return `${label} +${fmt(p.amount * f)}${f > 0.96 ? ` · 存款够花 ${rw}` : ''}`;
    }
    case 'promo':
      return `涨薪 +${pct1(hl.params.raisePct * f)}%`;
    case 'overtime': {
      const h = Math.round(lerp(40, hl.params.workHours, f));
      return `每周工作 ${h} 小时`;
    }
    case 'layoff': {
      const p = hl.params;
      if (p.runwayMonths < 1) return u > 0.15 ? '存款撑不到 1 个月' : '';
      const lit = Math.max(1, Math.round(Math.min(10, p.runwayMonths) * f));
      if (f > 0.96 && p.runwayMonths >= 10) {
        return `存款还能撑 ${p.runwayMonths >= 24 ? `${Math.floor(p.runwayMonths / 12)} 年多` : `${Math.floor(p.runwayMonths)} 个月`}`;
      }
      return u > 0.1 ? `存款还能撑 ${lit} 个月` : '';
    }
    case 'move': {
      const p = hl.params;
      const rent = (v: number) => `${fmt(v)} / 月`;
      if (u < 0.58) return p.rentBefore ? `房租 ${rent(p.rentBefore)} → ${rent(p.rentAfter)}` : `新房租 ${rent(p.rentAfter)}`;
      return `新家到了 · 房租 ${rent(p.rentAfter)}${p.movingCost ? ` · 搬家花了 ${fmt(p.movingCost)}` : ''}`;
    }
    case 'keys': {
      const p = hl.params;
      const shown = Math.round(p.years * f);
      return `首付 ${fmt(p.downPayment)}${p.monthlyPayment ? ` · 月供 ${fmt(p.monthlyPayment)}` : ''}${shown > 0 ? ` · 还 ${shown} 年` : ''}`;
    }
    case 'pricedrop': {
      const p = hl.params;
      const drop = ss(0.35, 0.78, u);
      if (drop < 0.05) return p.history.length ? (p.sinceBuy ? '房子的价格 · 买下以后' : `房子的价格 · 过去 ${p.history.length} 个月`) : '';
      if (p.atLeast) return '房价比买的时候跌了 15% 以上';
      const pct = (p.dropPct * 100 * drop).toFixed(p.dropPct < 0.1 ? 1 : 0);
      return `房价 −${pct}%${p.bookLoss && drop > 0.98 ? ` · 账面少了 ${fmt(p.bookLoss)}` : ''}`;
    }
    case 'exam': {
      const p = hl.params;
      if (u < 0.2) return '100 个和你差不多的人';
      const n = Math.round(p.passOutOf100 * ss(0.2, 0.8, u));
      return `100 个人里约 ${n} 个通过${u > 0.84 ? (p.passed ? ' · 你是其中一个' : ' · 这次你没过') : ''}`;
    }
    case 'hometown': {
      const p = hl.params;
      if (u < 0.65) return '回老家的高铁上';
      if (p.kind === 'need') return p.amount ? `到家了 · 家里要用 ${fmt(p.amount)}` : '到家了 · 家里要用钱';
      if (p.kind === 'help') return p.amount ? `到家了 · 家里帮了 ${fmt(p.amount)}` : '到家了 · 家里帮了一把';
      return p.kind === 'parents' ? '到家了 · 陪陪爸妈' : '到家了 · 灯还亮着';
    }
    case 'sidejob': {
      const p = hl.params;
      return `每月多赚 ${fmt(p.monthlyIncome * f)}${p.hoursPerWeek ? ` · 每周多忙 ${Math.round(p.hoursPerWeek)} 小时` : ''}`;
    }
    case 'health': {
      const p = hl.params;
      const nPages = p.months ? Math.max(1, Math.round(p.months)) : 0;
      const mo = nPages ? Math.max(1, Math.min(nPages, Math.ceil(nPages * f))) : 0;
      return `${nPages ? `治疗第 ${mo} 个月 · ` : ''}自付 ${fmt(p.cost)}`;
    }
    case 'trip':
      return `毕业旅行 · 花了 ${fmt(hl.params.cost)}`;
    case 'newyear': {
      const p = hl.params;
      const idx = Math.min(11, Math.floor(ss(0.06, 0.8, u) * 12));
      const cal = p.cal?.[idx] ?? (idx + 1);
      const done = u > 0.82;
      const lit = Math.round(p.goodMonths * ss(0.08, 0.82, u));
      const word = p.saved >= 0 ? '攒下' : '少了';
      return `第 ${p.year} 年 · ${!done ? `${cal}月 · ` : ''}${lit} 个月过得还行${done ? ` · ${word} ${fmt(Math.abs(p.saved))}` : ''}`;
    }
    case 'startup': {
      const p = hl.params;
      return `${p.reopen ? '重新开张' : '开张大吉'}${p.monthlyIncome > 0 ? ` · 月入约 ${fmt(p.monthlyIncome * f)}` : ''}`;
    }
    case 'abroad': {
      const p = hl.params;
      return p.kind === 'abroad'
        ? (p.tuition ? `出国启程 · 学费准备 ${fmt(p.tuition)}` : '出国启程 · 奔赴新生活')
        : '换城启程 · 奔赴新城市';
    }
    case 'baby':
      return hl.params.cost ? `迎来新成员 · 准备花费 ${fmt(hl.params.cost)}` : '迎来新成员 · 家的温度';
  }
}

/** Deterministic pseudo-random helper so particle fields stay smooth and reproducible. */
const h01 = (i: number, k = 1) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Renders real-time silky cinema VFX (rain, golden embers, sunbeams, fireworks, bokeh) at 60fps. */
function drawVfx(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dur: number, kind: VfxKind, hl: Highlight) {
  ctx.clearRect(0, 0, w, h);
  const u = clamp(t / Math.max(0.1, dur), 0, 1);

  if (kind === 'rain_neon' || kind === 'rain_quiet' || kind === 'mist_cool') {
    const heavy = kind === 'rain_neon';
    const count = heavy ? 54 : 36;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x0 = h01(i, 1) * (w + 90) - 45;
      const spd = (heavy ? 240 : 155) + h01(i, 2) * 140;
      const len = (heavy ? 24 : 16) + h01(i, 3) * 18;
      const y = ((h01(i, 4) * h + t * spd) % (h + 60)) - 30;
      const x = x0 - y * 0.14;
      const alpha = (heavy ? 0.24 : 0.17) + h01(i, 5) * 0.18;
      ctx.strokeStyle = heavy && i % 5 === 0 ? `rgba(125, 211, 252, ${alpha})` : `rgba(203, 213, 225, ${alpha})`;
      ctx.lineWidth = heavy ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.14, y + len);
      ctx.stroke();
    }
    // Soft blurred window bokeh orbs
    for (let i = 0; i < 10; i++) {
      const bx = h01(i, 9) * w;
      const by = h01(i, 10) * h * 0.72;
      const r = 10 + h01(i, 11) * 24;
      const pulse = 0.08 + 0.05 * Math.sin(t * 1.4 + i);
      const col = i % 3 === 0 ? `rgba(251, 191, 36, ${pulse})` : `rgba(56, 189, 248, ${pulse})`;
      const gr = ctx.createRadialGradient(bx, by, 0, bx, by, r);
      gr.addColorStop(0, col);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (kind === 'fireworks') {
    const bursts = Math.max(3, Math.min(7, hl.scene === 'newyear' ? Math.ceil(hl.params.goodMonths / 2) + 2 : 5));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < bursts; b++) {
      const period = 2.6 + (b % 3) * 0.55;
      const phase = ((t + b * 0.72) % period) / period;
      const cx = w * (0.18 + h01(b, 21) * 0.64);
      const cy = h * (0.16 + h01(b, 22) * 0.34);
      const rad = Math.min(w, h) * (0.14 + h01(b, 23) * 0.11) * ss(0, 0.75, phase);
      const fade = (1 - ss(0.45, 1, phase)) * ss(0, 0.12, phase);
      if (fade <= 0.01) continue;
      const warm = b % 2 === 0;
      const spokes = 22;
      for (let s = 0; s < spokes; s++) {
        const a = (s / spokes) * Math.PI * 2 + b * 0.3;
        const r = rad * (0.78 + h01(s + b * 31, 7) * 0.32);
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r + phase * phase * 22;
        const tx = cx + Math.cos(a) * r * 0.74;
        const ty = cy + Math.sin(a) * r * 0.74 + phase * phase * 14;
        ctx.strokeStyle = warm ? `rgba(253, 216, 128, ${fade * 0.75})` : `rgba(251, 146, 114, ${fade * 0.72})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 248, 220, ${fade * 0.9})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  // Volumetric sunbeam sweep + floating luminous bokeh/embers/petals tailored by mood
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (kind === 'sunbeams' || kind === 'dawn_motes' || kind === 'heal_aura' || kind === 'cradle_stars' || kind === 'gold_ribbons' || kind === 'gold_rise') {
    const beamX = w * (0.18 + Math.sin(u * Math.PI) * 0.16);
    const beam = ctx.createLinearGradient(beamX, 0, beamX + w * 0.42, h);
    const bc = kind === 'heal_aura' ? '110, 231, 216' : '253, 218, 132';
    beam.addColorStop(0, `rgba(${bc}, 0.16)`);
    beam.addColorStop(0.55, `rgba(${bc}, 0.06)`);
    beam.addColorStop(1, `rgba(${bc}, 0)`);
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(beamX - w * 0.12, 0);
    ctx.lineTo(beamX + w * 0.24, 0);
    ctx.lineTo(beamX + w * 0.56, h);
    ctx.lineTo(beamX + w * 0.08, h);
    ctx.closePath();
    ctx.fill();
  }

  const count = kind === 'gold_ribbons' ? 38 : 28;
  const rising = kind === 'gold_rise' || kind === 'lanterns' || kind === 'studio_sparks' || kind === 'cafe_glow' || kind === 'cradle_stars';
  for (let i = 0; i < count; i++) {
    const base = h01(i, 3);
    const drift = h01(i, 4);
    const spd = 14 + h01(i, 5) * 28;
    const rawY = rising ? h - ((base * h + t * spd) % (h + 40)) + 20 : ((base * h + t * spd * 0.72) % (h + 40)) - 20;
    const rawX = ((drift * w + Math.sin(t * (0.8 + h01(i, 6)) + i) * 24 + (kind === 'city_trails' ? t * 38 : 0)) % (w + 40) + (w + 40)) % (w + 40) - 20;
    const rad = (kind === 'lanterns' || kind === 'heal_aura' ? 5 : 2.2) + h01(i, 7) * (kind === 'gold_ribbons' ? 5.5 : 4.2);
    const tw = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(t * (1.8 + h01(i, 8) * 2.2) + i * 1.9));

    let rgb = '253, 214, 126';
    let alpha = 0.48;
    if (kind === 'gold_ribbons' && i % 4 === 0) { rgb = '248, 113, 113'; alpha = 0.52; }
    else if (kind === 'studio_sparks' && i % 2 === 0) { rgb = '56, 224, 240'; alpha = 0.48; }
    else if (kind === 'heal_aura') { rgb = i % 2 === 0 ? '110, 231, 216' : '254, 226, 158'; alpha = 0.38; }
    else if (kind === 'sky_stars') { rgb = i % 3 === 0 ? '147, 197, 253' : '255, 248, 228'; alpha = 0.54; }
    else if (kind === 'coast_sparkle') { rgb = i % 2 === 0 ? '253, 214, 130' : '125, 211, 252'; alpha = 0.48; }

    const gr = ctx.createRadialGradient(rawX, rawY, 0, rawX, rawY, rad * 2.4);
    gr.addColorStop(0, `rgba(${rgb}, ${(alpha * tw).toFixed(3)})`);
    gr.addColorStop(0.45, `rgba(${rgb}, ${(alpha * 0.42 * tw).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(rawX, rawY, rad * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export default function HighlightCanvas({ hl, dur, rate, still, onCaption, onEnd }: HighlightCanvasProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const vfxRef = useRef<HTMLCanvasElement>(null);
  const cb = useRef({ onCaption, onEnd });
  const rateRef = useRef(rate);
  useLayoutEffect(() => { cb.current = { onCaption, onEnd }; }, [onCaption, onEnd]);
  useLayoutEffect(() => { rateRef.current = rate; }, [rate]);

  const spec = SCENE_STYLE[hl.scene];
  const imgSrc = `${import.meta.env.BASE_URL}highlights/${spec.art}.jpg`;

  useEffect(() => {
    const box = boxRef.current;
    const canvas = vfxRef.current;
    if (!box || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let ended = false;
    let raf = 0;
    const finish = () => {
      if (ended || cancelled) return;
      ended = true;
      cancelAnimationFrame(raf);
      cb.current.onEnd();
    };

    let cw = 1, ch = 1;
    const resize = () => {
      const r = box.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cw = Math.max(1, Math.floor(r.width));
      ch = Math.max(1, Math.floor(r.height));
      canvas.width = Math.max(1, Math.floor(cw * dpr));
      canvas.height = Math.max(1, Math.floor(ch * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(box);

    let lastCaption = '';
    const render = (tt: number) => {
      const u = clamp(tt / Math.max(0.1, dur), 0, 1);
      const ease = ss(0, 1, u);
      const img = imgRef.current;
      if (img) {
        const sc = lerp(spec.zoom[0], spec.zoom[1], ease);
        const px = lerp(spec.panX[0], spec.panX[1], ease) * 100;
        const py = lerp(spec.panY[0], spec.panY[1], ease) * 100;
        img.style.transform = `translate3d(${px.toFixed(2)}%, ${py.toFixed(2)}%, 0) scale(${sc.toFixed(4)})`;
      }
      drawVfx(ctx, cw, ch, tt, dur, spec.vfx, hl);
      const cap = captionAt(hl, tt, dur);
      if (cap !== lastCaption) { lastCaption = cap; cb.current.onCaption(cap); }
    };

    if (still) {
      render(dur);
    } else {
      let t = 0;
      let last = performance.now();
      const frame = (now: number) => {
        if (cancelled || ended) return;
        try {
          const dt = Math.min(0.25, (now - last) / 1000);
          last = now;
          t += dt * rateRef.current;
          render(Math.min(t, dur));
          if (t >= dur + 0.55) { finish(); return; }
          raf = requestAnimationFrame(frame);
        } catch {
          finish();
        }
      };
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [hl, dur, still, spec]);

  return (
    <div ref={boxRef} className="hl-box" aria-hidden="true">
      <img ref={imgRef} className="hl-art" src={imgSrc} alt="" decoding="async" style={{ filter: spec.grade, objectPosition: spec.pos }} />
      <div className="hl-grade" style={{ background: `radial-gradient(ellipse at 50% 42%, ${spec.tint}, rgba(7, 10, 18, 0.72) 100%)` }} />
      <canvas ref={vfxRef} className="hl-canvas" />
    </div>
  );
}
