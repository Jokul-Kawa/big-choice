// The ending poster as one self-contained SVG (inline attributes only, no CSS classes), so the same
// element can be shown on screen and serialised to a PNG (manual 5.3 S7, 9.6). Sizes 1080×1440 and 1080×1920.
import { forwardRef, useId, type ReactNode } from 'react';
import type { EndingRarity } from '../../engine/endings.ts';
import type { PosterModel, PosterOptions, PosterStyle } from './posterModel.ts';
import { avatarUrl, resolveCharacter, useCharacter, type CharacterId, type CharCustom } from '../world/characters.ts';
import { useCosmetics, type OutfitId } from '../../shop/cosmetics.ts';

const SANS = '"PingFang SC","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",system-ui,sans-serif';
const KAI = '"Kaiti SC","STKaiti","KaiTi","楷体","Noto Serif SC","Songti SC",serif';
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

const WORLD = ['#117C70', '#C2561A', '#5B4FC4'];
const RARITY: Record<EndingRarity, string> = { common: '#8E9AA0', rare: '#3D7DD8', legendary: '#C9971C', hidden: '#8A4FD8' };
const MOOD_FILL: Record<PosterStyle, string[]> = {
  paper: ['', '#C65D4B', '#E8A06E', '#DCCBA4', '#9CC58E', '#4E9A62'],
  night: ['', '#7B3B5A', '#9A6A8E', '#4A5480', '#4F8F9E', '#7FD1B9'],
  pop: ['', '#FF5A5F', '#FF9F43', '#FFFFFF', '#7BD88F', '#1FB36B'],
};

interface Theme { bg: ReactNode; ink: string; muted: string; card: string; cardStroke: string; accent: string; frame: string; titleFont: string; lineFont: string; shadow?: boolean; lowInk: string; lowMuted: string }

function theme(style: PosterStyle, m: PosterModel, W: number, H: number, split: number, uid: string): Theme {
  const world = WORLD[m.worldIndex % 3];
  const frame = RARITY[m.rarity];
  if (style === 'night') {
    const stars = Array.from({ length: 70 }, (_, i) => {
      const x = (i * 397 + 113) % W, y = (i * 211 + 59) % Math.round(H * 0.62);
      return <circle key={i} cx={x} cy={y} r={i % 9 === 0 ? 3 : i % 3 === 0 ? 1.8 : 1.1} fill="#FFF6D8" opacity={0.35 + ((i * 37) % 60) / 100} />;
    });
    return {
      bg: (
        <>
          <defs>
            <linearGradient id={`pg-night-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0B1230" /><stop offset="0.55" stopColor="#1C2456" /><stop offset="1" stopColor="#3B2D5E" />
            </linearGradient>
            <radialGradient id={`pg-glow-${uid}`} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#F0C155" stopOpacity="0.35" /><stop offset="1" stopColor="#F0C155" stopOpacity="0" /></radialGradient>
          </defs>
          <rect width={W} height={H} fill={`url(#pg-night-${uid})`} />
          {stars}
        </>
      ),
      ink: '#F7F0E1', muted: '#AEB4D2', card: 'rgba(255,255,255,0.07)', cardStroke: 'rgba(240,193,85,0.45)', accent: '#F0C155', frame, titleFont: SANS, lineFont: KAI, lowInk: '#F7F0E1', lowMuted: '#AEB4D2',
    };
  }
  if (style === 'pop') {
    return {
      bg: (
        <>
          <defs>
            <pattern id={`pg-dots-${uid}`} width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
              <circle cx="6" cy="6" r="4" fill="#111" opacity="0.09" />
            </pattern>
          </defs>
          <rect width={W} height={H} fill="#FFD84D" />
          <rect width={W} height={H} fill={`url(#pg-dots-${uid})`} />
          <path d={`M0 ${split + 150} L${W} ${split - 10} L${W} ${H} L0 ${H} Z`} fill={world} />
        </>
      ),
      ink: '#111111', muted: '#3A3A3A', card: '#FFFFFF', cardStroke: '#111111', accent: '#FF5A5F', frame: '#111111', titleFont: SANS, lineFont: SANS, shadow: true, lowInk: '#FFFFFF', lowMuted: 'rgba(255,255,255,0.88)',
    };
  }
  return {
    bg: (
      <>
        <defs>
          <pattern id={`pg-grain-${uid}`} width="7" height="7" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="2" r="0.8" fill="#8A6F4D" opacity="0.10" /><circle cx="5" cy="5.5" r="0.6" fill="#8A6F4D" opacity="0.08" />
          </pattern>
          <radialGradient id={`pg-sun-${uid}`} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#F6C97A" stopOpacity="0.85" /><stop offset="1" stopColor="#F6C97A" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width={W} height={H} fill="#F5EDDF" />
        <rect width={W} height={H} fill={`url(#pg-grain-${uid})`} />
      </>
    ),
    ink: '#2B2420', muted: '#7D6D5D', card: '#FFFAF0', cardStroke: '#E3D5BE', accent: world, frame, titleFont: SANS, lineFont: KAI, lowInk: '#2B2420', lowMuted: '#7D6D5D',
  };
}

/** Collector's 3D-CG Portrait Medallion on the ending poster (unified with the silky 3D-CG character style). */
function Character({ mood, employed, s, character, custom, outfit = 'default', uid, accent }: {
  mood: number; employed: boolean; s: number; character: CharacterId; custom?: CharCustom; outfit?: OutfitId; uid: string; accent: string;
}) {
  const look = resolveCharacter(character, custom);
  const face = mood > 4 ? 'joy' : mood > 1 ? 'smile' : mood >= -1 ? 'flat' : mood >= -4 ? 'sad' : 'cry';
  const moodLabel = { joy: '状态极佳', smile: '挺不错', flat: '平平静静', sad: '有点累', cry: '很疲惫' }[face];
  const halo = { joy: '#FBBF24', smile: '#5EEAD4', flat: '#94A3B8', sad: '#60A5FA', cry: '#3B82F6' }[face];
  const clipId = `poster-av-${uid}`;
  return (
    <g transform={`scale(${s})`}>
      <defs>
        <clipPath id={clipId}><circle cx={0} cy={-24} r={14.2} /></clipPath>
      </defs>
      {/* Sleek architectural plinth pedestal resting on the island */}
      <ellipse cx={0} cy={1} rx={11} ry={3.2} fill="#000" opacity={0.22} />
      <path d="M-5.8 0.5 L-3.4 -9 L3.4 -9 L5.8 0.5 Z" fill="#182132" stroke="rgba(255,255,255,0.22)" strokeWidth={0.5} />
      <ellipse cx={0} cy={-9} rx={3.6} ry={1.1} fill={accent} opacity={0.9} />
      {/* Floating high-res 3D-CG portrait medallion */}
      <circle cx={0} cy={-24} r={17.2} fill={halo} opacity={0.18} />
      <circle cx={0} cy={-24} r={15.2} fill="#0D1322" stroke={accent} strokeWidth={1.15} />
      <image href={avatarUrl(look.id)} x={-15} y={-39} width={30} height={30} preserveAspectRatio="xMidYMin slice" clipPath={`url(#${clipId})`} />
      <circle cx={0} cy={-24} r={14.3} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={0.45} />
      {/* Compact refined name + mood pill */}
      <rect x={-11.5} y={-8.4} width={23} height={4.4} rx={2.2} fill="#0D1322" stroke={halo} strokeWidth={0.45} opacity={0.92} />
      <text x={0} y={-5.4} textAnchor="middle" fontSize={2.45} fontWeight={700} fill="#F8FAFC">{look.name} · {moodLabel}</text>
      {!employed && <g transform="translate(13 -8)"><rect x={0} y={0} width={7.5} height={6.5} rx={1.3} fill="#8C5D3B" /><rect x={2.4} y={-1.6} width={2.6} height={1.6} fill="#5C3B24" /></g>}
      {outfit === 'pet_cat' && (
        <g transform="translate(-16 -5)">
          <ellipse cx={0} cy={5.5} rx={4.0} ry={1.2} fill="#000" opacity={0.16} />
          <path d="M2.8 4 Q6.6 3 5.8 -1" fill="none" stroke="#C98442" strokeWidth={1.4} strokeLinecap="round" />
          <ellipse cx={0} cy={2} rx={3.3} ry={3.8} fill="#D99450" />
          <polygon points="-3.2,-2.4 -2.8,-6 -0.5,-3.6" fill="#C98442" />
          <polygon points="3.2,-2.4 2.8,-6 0.5,-3.6" fill="#C98442" />
          <circle cx={0} cy={-2.2} r={3.2} fill="#E6A15C" />
          <line x1={-1.6} y1={-2.3} x2={-0.6} y2={-2.3} stroke="#181C24" strokeWidth={0.65} strokeLinecap="round" />
          <line x1={0.6} y1={-2.3} x2={1.6} y2={-2.3} stroke="#181C24" strokeWidth={0.65} strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}

/** A small isometric island under the character, drawn in the style of the worlds. */
function Island({ style, accent, s }: { style: PosterStyle; accent: string; s: number }) {
  const top = style === 'night' ? '#5C6FA8' : style === 'pop' ? '#FFFFFF' : '#E7D6AA';
  const left = style === 'night' ? '#3E4C80' : style === 'pop' ? '#E8E8E8' : '#CAB27E';
  const right = style === 'night' ? '#2E3866' : style === 'pop' ? '#CFCFCF' : '#B39A66';
  const stroke = style === 'pop' ? '#111' : 'none';
  return (
    <g transform={`scale(${s})`}>
      <path d="M0 -22 L44 0 L0 22 L-44 0 Z" fill={top} stroke={stroke} strokeWidth={style === 'pop' ? 1.2 : 0} />
      <path d="M-44 0 L0 22 L0 32 L-44 10 Z" fill={left} stroke={stroke} strokeWidth={style === 'pop' ? 1.2 : 0} />
      <path d="M44 0 L0 22 L0 32 L44 10 Z" fill={right} stroke={stroke} strokeWidth={style === 'pop' ? 1.2 : 0} />
      <path d="M-30 -4 L-14 4 M14 4 L30 -4" stroke={accent} strokeWidth={0.8} opacity={0.35} />
      {/* tree */}
      <g transform="translate(-26 -6)">
        <rect x={-1.2} y={-10} width={2.4} height={10} fill="#80603C" />
        <circle cx={0} cy={-15} r={7} fill={style === 'night' ? '#3F8F79' : '#3E8C5D'} stroke={stroke} strokeWidth={style === 'pop' ? 1 : 0} />
        <circle cx={-2} cy={-17} r={3} fill={style === 'night' ? '#5DB79C' : '#5DAE7A'} />
      </g>
      {/* coins */}
      <g transform="translate(25 -2)">
        {[0, 1, 2].map((i) => <ellipse key={i} cx={0} cy={-i * 2.2} rx={4.2} ry={1.8} fill="#EDB93B" stroke="#B4821A" strokeWidth={0.5} />)}
      </g>
    </g>
  );
}

/** One line, shortened with "…" when longer than `max` characters. */
function clip(text: string, max: number): string {
  const chars = [...text];
  return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : text;
}

export const PosterSvg = forwardRef<SVGSVGElement, { m: PosterModel; opt: PosterOptions; className?: string; character?: CharacterId }>(function PosterSvg({ m, opt, className, character }, ref) {
  const uid = useId().replace(/:/g, '');
  const picked = useCharacter((st) => st.id);
  const pickedCustom = useCharacter((st) => st.custom);
  const pickedOutfit = useCosmetics((st) => st.outfit);
  const charCustom = character ? undefined : pickedCustom;
  const charOutfit = character ? 'default' : pickedOutfit;
  const W = 1080;
  const H = opt.size === '9:16' ? 1920 : 1440;
  const extra = H - 1440;
  // 9:16 spreads the extra 480 px over the hero, the gaps and the bottom block.
  const heroY = 440 + extra * 0.34; // character's feet
  const charScale = 8.2 + extra / 200;
  const y0 = 600 + extra * 0.5; // title block
  const cardsY = y0 + 300 + extra * 0.14;
  const bottomY = cardsY + 255 + extra * 0.2;
  const t = theme(opt.style, m, W, H, cardsY, uid);
  const world = WORLD[m.worldIndex % 3];
  const cardW = 290, gap = 30, cardsX = (W - 3 * cardW - 2 * gap) / 2;
  const fills = MOOD_FILL[opt.style];
  const rows = Math.max(1, Math.ceil(m.moodBands.length / 12));
  const cell = Math.max(8, Math.min(22, Math.floor(130 / rows) - 4));
  const lmW = 12 * (cell + 4);
  const showMap = opt.showLifeMap;
  const barX = showMap ? 120 + lmW + 70 : 140;
  const barW = W - barX - 120;
  const maxAbs = Math.max(4, Math.abs(m.luck), Math.abs(m.choices));
  const mid = 130 + (barW - 230) / 2;
  const bar = (v: number) => (Math.abs(v) / maxAbs) * ((barW - 230) / 2 - 4);
  const shadow = (x: number, y: number, w: number, h: number, r: number) => (t.shadow ? <rect x={x + 8} y={y + 8} width={w} height={h} rx={r} fill="#111" /> : null);
  const sentence = m.sentence ? `当初纠结的是：「${clip(m.sentence, 30)}」` : '';

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width={W} height={H} className={className} role="img"
      aria-label={`结局海报：${m.titleZh}，${m.rarityText}`} fontFamily={SANS}>
      {t.bg}
      {/* frame in the rarity colour */}
      <rect x={34} y={34} width={W - 68} height={H - 68} rx={opt.style === 'pop' ? 8 : 40} fill="none" stroke={t.frame} strokeWidth={opt.style === 'pop' ? 10 : 6} />
      {m.rarity === 'legendary' && opt.style !== 'pop' && <rect x={50} y={50} width={W - 100} height={H - 100} rx={30} fill="none" stroke={t.frame} strokeWidth={1.5} opacity={0.7} />}

      {/* header */}
      <text x={84} y={134} fill={t.ink} fontSize={36} fontWeight={800} letterSpacing={6}>人生沙盘</text>
      <g transform={`translate(${W - 84} 92)`}>
        {shadow(-300, 0, 300, 60, 30)}
        <rect x={-300} y={0} width={300} height={60} rx={30} fill={opt.style === 'pop' ? '#FFFFFF' : RARITY[m.rarity]} stroke={opt.style === 'pop' ? '#111' : 'none'} strokeWidth={4} />
        <text x={-150} y={40} textAnchor="middle" fontSize={24} fontWeight={800} letterSpacing={3} fill={opt.style === 'pop' ? '#111' : '#FFFFFF'}>{m.rarityText}</text>
      </g>

      {/* hero scene */}
      {opt.style === 'paper' && <circle cx={W / 2} cy={heroY - 170} r={260 + extra * 0.1} fill={`url(#pg-sun-${uid})`} />}
      {opt.style === 'night' && <><circle cx={W / 2} cy={heroY - 140} r={300} fill={`url(#pg-glow-${uid})`} /><circle cx={250} cy={260 + extra * 0.1} r={46} fill="#F7E7B4" /><circle cx={272} cy={248 + extra * 0.1} r={42} fill="#18204C" /></>}
      {opt.style === 'pop' && (
        <g transform={`translate(${W / 2} ${heroY - 150})`}>
          <path d={Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 190 : 260; return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join(' ') + ' Z'}
            fill="#FFFFFF" stroke="#111" strokeWidth={6} />
        </g>
      )}
      <g transform={`translate(${W / 2} ${heroY})`}><Island style={opt.style} accent={world} s={charScale * 0.58} /></g>
      <g transform={`translate(${W / 2} ${heroY})`}><Character mood={m.endMood} employed={m.employed} s={charScale} character={character ?? picked} custom={charCustom} outfit={charOutfit} uid={uid} accent={world} /></g>
      <g transform={`translate(${W / 2 + 290} ${heroY - 140 - extra * 0.1})`}>
        {shadow(-78, -78, 156, 156, 78)}
        <circle r={78} fill={opt.style === 'night' ? 'rgba(255,255,255,0.10)' : '#FFFFFF'} stroke={t.frame} strokeWidth={opt.style === 'pop' ? 6 : 5} />
        <text y={30} textAnchor="middle" fontSize={84} fontFamily={EMOJI}>{m.icon}</text>
      </g>
      {sentence && <text x={84} y={H - 112} fontSize={25} fill={t.lowMuted} fontFamily={t.lineFont}>{sentence}</text>}

      {/* title */}
      <text x={W / 2} y={y0 + 100} textAnchor="middle" fontSize={m.titleZh.length > 5 ? 96 : 120} fontWeight={900} fill={t.ink} letterSpacing={8} fontFamily={t.titleFont}>{m.titleZh}</text>
      <text x={W / 2} y={y0 + 180} textAnchor="middle" fontSize={38} fill={t.ink} fontFamily={t.lineFont}>{m.line}</text>
      <g transform={`translate(${W / 2} ${y0 + 256})`}>
        <rect x={-330} y={-28} width={660} height={44} rx={22} fill={t.accent} opacity={opt.style === 'pop' ? 1 : 0.14} />
        <text y={2} textAnchor="middle" fontSize={26} fontWeight={700} fill={opt.style === 'pop' ? '#FFFFFF' : t.accent === '#F0C155' ? '#F0C155' : t.ink}>{m.futuresLine}</text>
      </g>

      {/* three key numbers with the band of the 500 futures */}
      {m.stats.map((s, i) => {
        const x = cardsX + i * (cardW + gap);
        return (
          <g key={s.label} transform={`translate(${x} ${cardsY})`}>
            {shadow(0, 0, cardW, 190, 22)}
            <rect width={cardW} height={190} rx={22} fill={t.card} stroke={t.cardStroke} strokeWidth={opt.style === 'pop' ? 5 : 2} />
            <text x={cardW / 2} y={44} textAnchor="middle" fontSize={23} fill={t.muted}>{s.label}</text>
            <text x={cardW / 2} y={s.sub ? 100 : 108} textAnchor="middle" fontSize={s.value.length > 6 ? 42 : 52} fontWeight={800} fill={t.ink}>{s.value}</text>
            {s.sub && <text x={cardW / 2} y={132} textAnchor="middle" fontSize={20} fill={t.muted}>{s.sub}</text>}
            <text x={cardW / 2} y={s.sub ? 160 : 146} textAnchor="middle" fontSize={17} fill={t.muted}>100种未来</text>
            <text x={cardW / 2} y={s.sub ? 180 : 170} textAnchor="middle" fontSize={19} fontWeight={600} fill={t.muted}>{s.range}</text>
          </g>
        );
      })}

      {/* life map + luck vs choices */}
      {showMap && (
        <g transform={`translate(120 ${bottomY})`}>
          <text x={0} y={-14} fontSize={20} fill={t.lowMuted}>人生地图 · 每格一个月</text>
          {m.moodBands.map((b, i) => (
            <rect key={i} x={(i % 12) * (cell + 4)} y={Math.floor(i / 12) * (cell + 4)} width={cell} height={cell} rx={4} fill={fills[b]}
              stroke={m.kmMonths.includes(i) ? t.ink : opt.style === 'pop' ? '#111' : 'none'} strokeWidth={m.kmMonths.includes(i) ? 3 : 1.2} />
          ))}
        </g>
      )}
      <g transform={`translate(${barX} ${bottomY})`}>
        <text x={0} y={-14} fontSize={22} fontWeight={700} fill={t.lowInk}>{m.betterLine}</text>
        {[{ k: '运气', v: m.luck, y: 22 }, { k: '我的选择', v: m.choices, y: 82 }].map(({ k, v, y }) => (
          <g key={k} transform={`translate(0 ${y})`}>
            <text x={0} y={8} fontSize={24} fontWeight={700} fill={t.lowInk}>{k}</text>
            <rect x={130} y={-12} width={barW - 230} height={26} rx={8} fill={t.lowMuted} opacity={0.18} />
            <line x1={mid} x2={mid} y1={-20} y2={24} stroke={t.lowMuted} strokeWidth={2} />
            <rect x={v >= 0 ? mid : mid - bar(v)} y={-12} width={Math.max(4, bar(v))} height={26} rx={8}
              fill={v >= 0 ? (opt.style === 'night' ? '#7FD1B9' : '#2E9D63') : (opt.style === 'night' ? '#E88FA6' : '#D2553F')} stroke={opt.style === 'pop' ? '#111' : 'none'} strokeWidth={3} />
            <text x={barW} y={8} textAnchor="end" fontSize={24} fontWeight={800} fill={t.lowInk}>{Math.abs(v) < 0.05 ? '0.0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`}</text>
          </g>
        ))}
        <text x={0} y={128} fontSize={17} fill={t.lowMuted}>相对"中等运气 + 自动选择"的分数差</text>
      </g>

      {/* footer */}
      <text x={84} y={H - 66} fontSize={22} fontWeight={700} fill={opt.style === 'pop' ? '#FFFFFF' : t.ink}>{m.worldName} · {m.years}年</text>
      <text x={W - 84} y={H - 66} textAnchor="end" fontSize={19} fill={opt.style === 'pop' ? '#FFFFFF' : t.muted}>{m.footer}</text>
    </svg>
  );
});
