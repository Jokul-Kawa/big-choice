// 典藏结局卡 (manual §15.2, D55): a foil version of an ending the player has *earned* (album), with their own line.
// On screen: CSS holo layers that tilt and shine with the pointer (still with reduced motion). Saved as PNG from a
// static SVG twin (FoilCardSvg) with a printed foil gradient. Locked endings never reach this component.
import { forwardRef, useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ENDING_BY_ID } from '../../engine/endings.ts';
import { ENDING_COPY, ENDING_COPY_FALLBACK } from '../../content/copy.ts';
import type { FoilData } from './foilData.ts';
import { EMOJI, KAI, SANS, clip, wrap } from './svgText.ts';

type Tier = 'gold' | 'violet' | 'ember';
const tierOf = (endingId: string): Tier => {
  const g = ENDING_BY_ID[endingId]?.group;
  return g === 'hidden' ? 'violet' : g === 'severe' ? 'ember' : 'gold';
};
const TIER_ZH: Record<Tier, string> = { gold: '典藏', violet: '隐藏 · 典藏', ember: '难关 · 典藏' };
const TIER_STOPS: Record<Tier, string[]> = {
  gold: ['#FCE7A8', '#F4B9D4', '#B8E3F5', '#C9F2C7', '#F8D88A'],
  violet: ['#D9C7FF', '#9FD8FF', '#F6B8E8', '#B5F0E0', '#C8B4FF'],
  ember: ['#FFD0A8', '#F5A3A3', '#FFE3A1', '#F7B9C9', '#FFC27A'],
};

/** The PNG twin: 1200×1680, inline attributes only. */
export const FoilCardSvg = forwardRef<SVGSVGElement, { d: FoilData; className?: string }>(function FoilCardSvg({ d, className }, ref) {
  const uid = useId().replace(/:/g, '');
  const foilId = `fc-foil-${uid}`, shineId = `fc-shine-${uid}`, linesId = `fc-lines-${uid}`;
  const W = 1200, H = 1680;
  const tier = tierOf(d.endingId);
  const stops = TIER_STOPS[tier];
  const c = ENDING_COPY[d.endingId] ?? ENDING_COPY_FALLBACK;
  const name = ENDING_BY_ID[d.endingId]?.zh ?? d.endingId;
  const line = wrap(d.line ? `「${d.line}」` : c.line, 20, 3);
  const date = new Date(d.firstAt);
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width={W} height={H} className={className} fontFamily={SANS} role="img" aria-label={`典藏结局卡：${name}`}>
      <defs>
        <linearGradient id={foilId} x1="0" y1="0" x2="1" y2="1">
          {stops.map((s, i) => <stop key={i} offset={i / (stops.length - 1)} stopColor={s} />)}
        </linearGradient>
        <linearGradient id={shineId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.3" stopColor="#FFFFFF" stopOpacity="0" /><stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0.55" /><stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <pattern id={linesId} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="7" height="14" fill="#FFFFFF" opacity="0.12" />
        </pattern>
      </defs>
      <rect width={W} height={H} rx={64} fill="#1B1830" />
      <rect x={28} y={28} width={W - 56} height={H - 56} rx={48} fill={`url(#${foilId})`} />
      <rect x={28} y={28} width={W - 56} height={H - 56} rx={48} fill={`url(#${linesId})`} />
      <rect x={28} y={28} width={W - 56} height={H - 56} rx={48} fill={`url(#${shineId})`} />
      <rect x={70} y={70} width={W - 140} height={H - 140} rx={34} fill="#FFFFFF" opacity={0.55} />
      <text x={110} y={160} fontSize={40} fontWeight={800} fill="#2B2440" letterSpacing={8}>人生沙盘</text>
      <text x={W - 110} y={160} fontSize={34} fontWeight={700} fill="#2B2440" textAnchor="end">{TIER_ZH[tier]}</text>
      <circle cx={W / 2} cy={560} r={250} fill="#FFFFFF" opacity={0.7} />
      <circle cx={W / 2} cy={560} r={250} fill="none" stroke="#2B2440" strokeWidth={6} opacity={0.25} />
      <text x={W / 2} y={650} fontSize={260} textAnchor="middle" fontFamily={EMOJI}>{c.icon}</text>
      <text x={W / 2} y={980} fontSize={84} fontWeight={800} fill="#1E1A33" textAnchor="middle">{clip(name, 12)}</text>
      {line.map((l, i) => <text key={i} x={W / 2} y={1100 + i * 70} fontSize={50} fill="#2B2440" textAnchor="middle" fontFamily={KAI}>{l}</text>)}
      <line x1={160} x2={W - 160} y1={1390} y2={1390} stroke="#2B2440" strokeWidth={2} opacity={0.3} />
      <text x={W / 2} y={1450} fontSize={30} fill="#3A3355" textAnchor="middle">{clip(d.title, 30)}</text>
      <text x={W / 2} y={1500} fontSize={28} fill="#3A3355" textAnchor="middle">第一次走到：{date.getFullYear()}.{date.getMonth() + 1}.{date.getDate()} · 共 {d.count} 次{d.code ? ` · 核验码 ${d.code}` : ''}</text>
      <text x={W / 2} y={1570} fontSize={24} fill="#3A3355" textAnchor="middle" opacity={0.8}>亲手玩出来的结局 · 仅供推演参考，不是预测</text>
    </svg>
  );
});

/** The live card: tilt and shine follow the pointer. */
export function FoilCard({ d }: { d: FoilData }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5, on: false });
  const tier = tierOf(d.endingId);
  const c = ENDING_COPY[d.endingId] ?? ENDING_COPY_FALLBACK;
  const name = ENDING_BY_ID[d.endingId]?.zh ?? d.endingId;
  const move = (e: PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setPos({ x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)), on: true });
  };
  const style = {
    '--mx': `${pos.x * 100}%`, '--my': `${pos.y * 100}%`,
    '--rx': `${(0.5 - pos.y) * 18}deg`, '--ry': `${(pos.x - 0.5) * 22}deg`,
    '--pos': `${pos.x * 100}% ${pos.y * 100}%`,
  } as CSSProperties;
  return (
    <div className="foil-stage">
      <div ref={ref} className={`foil t-${tier}${pos.on ? ' on' : ''}`} style={style}
        onPointerMove={move} onPointerLeave={() => setPos({ x: 0.5, y: 0.5, on: false })}>
        <div className="foil-holo" aria-hidden="true" />
        <div className="foil-shine" aria-hidden="true" />
        <div className="foil-body">
          <div className="foil-top"><b>人生沙盘</b><span>{TIER_ZH[tier]}</span></div>
          <div className="foil-icon" aria-hidden="true">{c.icon}</div>
          <h3>{name}</h3>
          <p className="foil-line">{d.line ? `「${d.line}」` : c.line}</p>
          <p className="foil-meta">{d.title}<br />共走到 {d.count} 次{d.code ? ` · 核验码 ${d.code}` : ''}</p>
        </div>
      </div>
    </div>
  );
}
