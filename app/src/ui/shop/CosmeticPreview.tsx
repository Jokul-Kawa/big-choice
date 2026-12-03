// Pure-SVG cozy-game previews for cosmetics (World Themes, Outfits, Card Backs).
// Shared by Shop cards, PaywallSheet modal, and LookRow chips — zero Three.js, zero external assets.
// Colours match the real 3D tokens in world/themes.ts, world/figure.ts OUTFITS, and ui/cardbacks.css.
import { useId, type CSSProperties } from 'react';
import type { CosmeticSlot, OutfitId, ThemeId, CardBackId } from '../../shop/cosmetics.ts';
import { avatarUrl, resolveCharacter, useCharacter, type CharacterLook } from '../world/characters.ts';

export type PreviewSize = 'card' | 'modal' | 'chip';

interface Props {
  slot: CosmeticSlot;
  cosmetic: string;
  size?: PreviewSize;
  className?: string;
}

/** Mini isometric-style diorama skyline matching THEMES in world/themes.ts. */
function ThemeArt({ id, uid, compact }: { id: ThemeId; uid: string; compact: boolean }) {
  const skyId = `${uid}-sky`;
  const glowId = `${uid}-glow`;

  const palettes: Record<ThemeId, {
    skyTop: string; skyBot: string; hill: string; ground: string;
    b1: string; b2: string; b3: string; roof: string; win: string;
    tree1: string; tree2: string; trunk: string;
  }> = {
    default: {
      skyTop: '#162235', skyBot: '#3A4F6B', hill: '#33473E', ground: '#273832',
      b1: '#7E8694', b2: '#5B6474', b3: '#454F5E', roof: '#2D6E6B', win: '#FFE1A3',
      tree1: '#355A4A', tree2: '#46705B', trunk: '#3D352E',
    },
    sakura: {
      skyTop: '#24233C', skyBot: '#6E506A', hill: '#3E364D', ground: '#2E2B3E',
      b1: '#8D7A8A', b2: '#6B5C70', b3: '#52475E', roof: '#B85C7D', win: '#FFE5B4',
      tree1: '#D689A6', tree2: '#E8A8C0', trunk: '#47363B',
    },
    snow: {
      skyTop: '#121C33', skyBot: '#465D7C', hill: '#596B82', ground: '#6B7E94',
      b1: '#7D90A8', b2: '#61748D', b3: '#4C5E78', roof: '#D6E2EE', win: '#FFD878',
      tree1: '#4C687C', tree2: '#B8C9DA', trunk: '#3C3A3F',
    },
    neon: {
      skyTop: '#0A0720', skyBot: '#4A1952', hill: '#1D143C', ground: '#140E2B',
      b1: '#302A5C', b2: '#231D4A', b3: '#3E245E', roof: '#E82E8A', win: '#22D3EE',
      tree1: '#7C3AED', tree2: '#06B6D4', trunk: '#2B1D42',
    },
    golden: {
      skyTop: '#2B2226', skyBot: '#875C42', hill: '#5B4936', ground: '#473A2C',
      b1: '#9C856E', b2: '#7D6A58', b3: '#635346', roof: '#B8623E', win: '#FFE29E',
      tree1: '#B8843B', tree2: '#CFA04E', trunk: '#4A3628',
    },
  };
  const p = palettes[id] ?? palettes.default;

  if (compact) {
    return (
      <svg viewBox="0 0 40 40" className="cos-svg" aria-hidden="true">
        <defs>
          <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.skyTop} />
            <stop offset="100%" stopColor={p.skyBot} />
          </linearGradient>
        </defs>
        <rect width="40" height="40" fill={`url(#${skyId})`} />
        {id === 'golden' && <circle cx="28" cy="14" r="6" fill="#FFE6A3" opacity="0.92" />}
        {id === 'snow' && <circle cx="28" cy="11" r="4.2" fill="#FFF7D6" />}
        {id === 'neon' && (
          <>
            <rect x="6" y="13" width="8" height="16" rx="1.5" fill={p.b2} />
            <rect x="16" y="8" width="9" height="21" rx="1.5" fill={p.b1} />
            <rect x="27" y="15" width="7" height="14" rx="1.5" fill={p.b3} />
            <rect x="8" y="16" width="4" height="1.8" rx="0.8" fill="#00E5FF" />
            <rect x="18" y="12" width="5" height="2" rx="0.8" fill="#FF2E97" />
            <rect x="18" y="17" width="5" height="2" rx="0.8" fill="#FFE600" />
            <rect x="4" y="29" width="32" height="3" rx="1.5" fill="#00E5FF" opacity="0.65" />
          </>
        )}
        {id !== 'neon' && (
          <>
            <ellipse cx="20" cy="36" rx="24" ry="11" fill={p.ground} />
            <rect x="14" y="18" width="12" height="11" rx="1.5" fill={p.b1} />
            <polygon points="12,19 20,12 28,19" fill={p.roof} />
            <rect x="18" y="21" width="4" height="4" rx="0.8" fill={p.win} />
            <circle cx="9" cy="22" r="5" fill={p.tree1} />
            <circle cx="31" cy="23" r="4.5" fill={p.tree2} />
          </>
        )}
        {id === 'sakura' && (
          <g fill="#FFF5F8">
            <circle cx="10" cy="10" r="1.4" />
            <circle cx="29" cy="9" r="1.2" />
            <circle cx="23" cy="15" r="1" fill="#FF8BB3" />
          </g>
        )}
        {id === 'snow' && (
          <g fill="#FFFFFF" opacity="0.9">
            <circle cx="9" cy="9" r="1.3" />
            <circle cx="17" cy="7" r="1" />
            <circle cx="33" cy="17" r="1.2" />
          </g>
        )}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 220 120" preserveAspectRatio="xMidYMid slice" className="cos-svg" aria-hidden="true">
      <defs>
        <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.skyTop} />
          <stop offset="100%" stopColor={p.skyBot} />
        </linearGradient>
        <radialGradient id={glowId} cx="76%" cy="28%" r="36%">
          <stop offset="0%" stopColor={id === 'neon' ? '#FF4FA8' : id === 'snow' ? '#DCE8FF' : '#FFF4C8'} stopOpacity="0.85" />
          <stop offset="100%" stopColor={p.skyBot} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="220" height="120" fill={`url(#${skyId})`} />
      <rect width="220" height="120" fill={`url(#${glowId})`} />

      {/* Celestial accents */}
      {id === 'golden' && <circle cx="166" cy="36" r="16" fill="#FFE6A3" opacity="0.92" />}
      {id === 'default' && (
        <>
          <circle cx="174" cy="28" r="11" fill="#FFF3C2" opacity="0.95" />
          <g fill="#FFFFFF" opacity="0.72">
            <ellipse cx="52" cy="24" rx="18" ry="6" />
            <ellipse cx="64" cy="22" rx="12" ry="5" />
            <ellipse cx="136" cy="20" rx="14" ry="4.5" />
          </g>
        </>
      )}
      {id === 'sakura' && (
        <g fill="#FFFFFF" opacity="0.65">
          <ellipse cx="56" cy="23" rx="18" ry="5.5" />
          <ellipse cx="158" cy="26" rx="15" ry="4.5" />
        </g>
      )}
      {id === 'snow' && (
        <>
          <path d="M170 18 A11 11 0 1 0 182 32 A9 9 0 1 1 170 18 Z" fill="#FFF6CE" />
          <g fill="#FFF9DC" opacity="0.85">
            <circle cx="30" cy="18" r="1.2" /><circle cx="78" cy="14" r="1" />
            <circle cx="122" cy="20" r="1.3" /><circle cx="198" cy="16" r="1" />
          </g>
        </>
      )}
      {id === 'neon' && (
        <g fill="#FF92DF" opacity="0.65">
          <circle cx="28" cy="16" r="1.1" /><circle cx="92" cy="12" r="1" /><circle cx="192" cy="20" r="1.2" />
        </g>
      )}

      {/* Far hills / horizon */}
      <ellipse cx="54" cy="108" rx="92" ry="30" fill={p.hill} opacity={id === 'neon' ? 0.65 : 0.9} />
      <ellipse cx="170" cy="112" rx="98" ry="30" fill={p.ground} />

      {/* Midground buildings */}
      <g>
        <rect x="34" y="54" width="24" height="44" rx="3" fill={p.b3} />
        <rect x="64" y="42" width="26" height="56" rx="3" fill={p.b2} />
        <rect x="140" y="48" width="26" height="50" rx="3" fill={p.b3} />
        {id === 'snow' && (
          <>
            <rect x="33" y="52" width="26" height="5" rx="2.5" fill="#FFFFFF" />
            <rect x="63" y="40" width="28" height="5" rx="2.5" fill="#FFFFFF" />
            <rect x="139" y="46" width="28" height="5" rx="2.5" fill="#FFFFFF" />
          </>
        )}
        {/* Windows */}
        <g fill={p.win} opacity={id === 'snow' || id === 'neon' ? 0.95 : 0.78}>
          <rect x="39" y="61" width="5" height="6" rx="1" />
          <rect x="48" y="61" width="5" height="6" rx="1" />
          <rect x="39" y="72" width="5" height="6" rx="1" />
          <rect x="48" y="72" width="5" height="6" rx="1" />
          <rect x="70" y="50" width="5" height="6" rx="1" />
          <rect x="79" y="50" width="5" height="6" rx="1" />
          <rect x="70" y="61" width="5" height="6" rx="1" fill={id === 'neon' ? '#FF2E97' : p.win} />
          <rect x="79" y="61" width="5" height="6" rx="1" />
          <rect x="146" y="56" width="5" height="6" rx="1" fill={id === 'neon' ? '#FFE600' : p.win} />
          <rect x="155" y="56" width="5" height="6" rx="1" />
          <rect x="146" y="67" width="5" height="6" rx="1" />
          <rect x="155" y="67" width="5" height="6" rx="1" fill={id === 'neon' ? '#FF2E97' : p.win} />
        </g>
      </g>

      {/* Hero cozy house in foreground center */}
      <g>
        <ellipse cx="110" cy="100" rx="34" ry="6" fill="rgba(18,24,34,0.14)" />
        <rect x="92" y="68" width="36" height="30" rx="3" fill={p.b1} />
        <polygon points="87,70 110,50 133,70" fill={p.roof} />
        {id === 'snow' && <path d="M87 70 L110 50 L133 70 L127 72 L110 57 L93 72 Z" fill="#FFFFFF" />}
        <rect x="105" y="83" width="10" height="15" rx="2" fill={id === 'neon' ? '#19123B' : '#855E42'} />
        <rect x="96" y="74" width="6" height="6" rx="1" fill={p.win} />
        <rect x="118" y="74" width="6" height="6" rx="1" fill={p.win} />
        {id === 'neon' && (
          <>
            <rect x="93" y="67" width="34" height="2.4" rx="1.2" fill="#00E5FF" />
            <rect x="66" y="45" width="22" height="2.2" rx="1" fill="#FF2E97" />
            <rect x="40" y="103" width="140" height="3" rx="1.5" fill="#00E5FF" opacity="0.45" />
            <rect x="78" y="109" width="76" height="2.5" rx="1.2" fill="#FF2E97" opacity="0.45" />
          </>
        )}
      </g>

      {/* Stylized diorama trees */}
      <g>
        <rect x="20" y="86" width="4" height="14" rx="1.5" fill={p.trunk} />
        <circle cx="22" cy="79" r="11" fill={p.tree1} />
        <circle cx="17" cy="75" r="7" fill={p.tree2} />

        <rect x="176" y="84" width="4.5" height="16" rx="1.5" fill={p.trunk} />
        <circle cx="178" cy="76" r="12" fill={p.tree1} />
        <circle cx="184" cy="72" r="8" fill={p.tree2} />

        <rect x="197" y="90" width="3.5" height="12" rx="1.5" fill={p.trunk} />
        <circle cx="199" cy="84" r="8.5" fill={p.tree2} />
      </g>

      {/* Atmospheric particles */}
      {id === 'sakura' && (
        <g>
          <ellipse cx="42" cy="40" rx="3" ry="1.6" fill="#FFB3CC" transform="rotate(-24 42 40)" />
          <ellipse cx="96" cy="30" rx="2.6" ry="1.4" fill="#FFF0F5" transform="rotate(18 96 30)" />
          <ellipse cx="148" cy="36" rx="3" ry="1.6" fill="#FF94B8" transform="rotate(-15 148 36)" />
          <ellipse cx="186" cy="48" rx="2.5" ry="1.3" fill="#FFD6E5" transform="rotate(28 186 48)" />
          <ellipse cx="72" cy="86" rx="2.4" ry="1.2" fill="#FFC2D6" transform="rotate(12 72 86)" />
          <ellipse cx="136" cy="96" rx="2.8" ry="1.4" fill="#FFB3CC" transform="rotate(-10 136 96)" />
        </g>
      )}
      {id === 'snow' && (
        <g fill="#FFFFFF" opacity="0.88">
          <circle cx="46" cy="36" r="2" /><circle cx="88" cy="28" r="1.5" />
          <circle cx="132" cy="42" r="2.1" /><circle cx="188" cy="52" r="1.6" />
          <circle cx="60" cy="78" r="1.6" /><circle cx="156" cy="88" r="1.8" />
          <circle cx="24" cy="54" r="1.4" /><circle cx="204" cy="34" r="1.7" />
        </g>
      )}
    </svg>
  );
}

/** Luxury editorial lookbook preview pairing the player's studio portrait with bespoke architectural garment silhouettes. */
function OutfitArt({ id, look, uid, compact }: { id: OutfitId; look: CharacterLook; uid: string; compact: boolean }) {
  const bgId = `${uid}-obg`;
  const stageColors: Record<OutfitId, [string, string, string, [string, string, string]]> = {
    default: ['#182234', '#0D1320', '#2DD4BF', [look.top, look.bottom, look.shoes]],
    street: ['#281B22', '#111420', '#C4583B', ['#C4583B', '#2E5A9E', '#272D3B']],
    formal: ['#161E31', '#0B101C', '#60A5FA', ['#1E273B', '#E8ECF2', '#9E2A3B']],
    cozy: ['#261D18', '#121018', '#C88A4B', ['#B87B4B', '#DEC7AC', '#58524C']],
    pet_cat: ['#16232C', '#0C121C', '#F59E0B', ['#D99450', '#EFE0CC', '#2A211D']],
  };
  const [c1, c2, accent, swatches] = stageColors[id] ?? stageColors.default;

  if (compact) {
    if (id === 'default') {
      return <img src={avatarUrl(look.id)} alt="" className="cos-chip-img" decoding="async" />;
    }
    return (
      <svg viewBox="0 0 40 40" className="cos-svg" aria-hidden="true">
        <defs>
          <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={c1} />
            <stop offset="100%" stopColor={c2} />
          </linearGradient>
        </defs>
        <rect width="40" height="40" fill={`url(#${bgId})`} />
        {id === 'street' && (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Tailored techwear funnel hoodie + structured baseball cap */}
            <path d="M9 36 L11 23 L16 20 H24 L29 23 L31 36 Z" fill="#C4583B" />
            <path d="M16 20 L20 26 L24 20" fill="#141820" />
            <path d="M12 16 C12 9 28 9 28 16 Z" fill="#2E5A9E" />
            <path d="M11 15.5 H31" stroke="#60A5FA" strokeWidth="2.4" />
          </g>
        )}
        {id === 'formal' && (
          <g>
            {/* Structured obsidian blazer + ivory shirt + crimson silk tie */}
            <path d="M8 36 L11 16 L16 13 H24 L29 16 L32 36 Z" fill="#1E273B" />
            <polygon points="15,13 20,28 25,13" fill="#E8ECF2" />
            <polygon points="18.8,14 21.2,14 22,25.5 20,28.5 18,25.5" fill="#9E2A3B" />
            <path d="M15 13 L11.5 20 L17.5 24 M25 13 L28.5 20 L22.5 24" fill="none" stroke="#60A5FA" strokeWidth="1" opacity="0.65" />
          </g>
        )}
        {id === 'cozy' && (
          <g>
            {/* Minimalist camel rib-knit turtleneck */}
            <path d="M8 36 L11 17 L15.5 14 H24.5 L29 17 L32 36 Z" fill="#B87B4B" />
            <rect x="14.5" y="10" width="11" height="5.5" rx="2.4" fill="#DEC7AC" />
            <path d="M13 21 H27 M12 26 H28 M12 31 H28" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        )}
        {id === 'pet_cat' && (
          <g>
            {/* Sculptural minimalist studio cat */}
            <polygon points="11,19 13.5,9 19,14.5" fill="#D99450" />
            <polygon points="29,19 26.5,9 21,14.5" fill="#D99450" />
            <path d="M11 21 C11 15 29 15 29 21 C29 27 24.5 30.5 20 30.5 C15.5 30.5 11 27 11 21 Z" fill="#E6A15C" />
            <path d="M15 21.5 L17.8 21.5 M22.2 21.5 L25 21.5" stroke="#181C24" strokeWidth="1.6" strokeLinecap="round" />
            <polygon points="19,24.2 21,24.2 20,25.6" fill="#2A1E1A" />
          </g>
        )}
      </svg>
    );
  }

  return (
    <>
      <svg viewBox="0 0 220 120" preserveAspectRatio="xMidYMid slice" className="cos-svg" aria-hidden="true">
        <defs>
          <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={c1} />
            <stop offset="100%" stopColor={c2} />
          </linearGradient>
        </defs>
        <rect width="220" height="120" fill={`url(#${bgId})`} />
        {/* Architectural editorial grid lines & subtle studio spotlight */}
        <g stroke="rgba(255,255,255,0.06)" strokeWidth="0.75">
          <line x1="112" y1="10" x2="112" y2="110" />
          <line x1="112" y1="92" x2="208" y2="92" />
          <circle cx="160" cy="54" r="36" fill="none" strokeDasharray="2 3" />
        </g>
        <circle cx="160" cy="54" r="44" fill={accent} opacity="0.14" />

        {/* Right showcase: tailored architectural garment / sculptural studio pet */}
        {id === 'street' && (
          <g transform="translate(160 54)">
            {/* Structured cobalt cap above terracotta techwear funnel hoodie */}
            <path d="M-16 -24 C-16 -36 16 -36 16 -24 Z" fill="#2E5A9E" stroke="rgba(255,255,255,0.18)" strokeWidth="0.8" />
            <path d="M-17 -24 C-2 -27 14 -26 24 -22.5 C19 -20 4 -21 -17 -24 Z" fill="#1F427A" />
            <path d="M-24 30 L-22 -4 L-12 -14 L12 -14 L22 -4 L24 30 Z" fill="#C4583B" />
            <path d="M-11 -14 L0 -2 L11 -14 Z" fill="#141820" />
            <path d="M-12 -14 C-14 -18 -7 -20 0 -18 C7 -20 14 -18 12 -14" fill="none" stroke="#E07252" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="-4.5" y1="-8" x2="-5" y2="8" stroke="#E2E8F0" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="4.5" y1="-8" x2="5" y2="8" stroke="#E2E8F0" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M-14 14 H14 L16 25 H-16 Z" fill="#A6452C" opacity="0.7" />
          </g>
        )}

        {id === 'formal' && (
          <g transform="translate(160 54)">
            {/* Tailored obsidian wool blazer + sharp notched lapels + crimson silk tie */}
            <path d="M-26 32 L-23 -12 L-11 -22 H11 L23 -12 L26 32 Z" fill="#1E273B" stroke="rgba(148,163,184,0.22)" strokeWidth="0.8" />
            <polygon points="-10,-22 0,10 10,-22" fill="#E8ECF2" />
            <polygon points="-2.4,-20 2.4,-20 3.6,6 0,11 -3.6,6" fill="#9E2A3B" />
            <path d="M-10 -22 L-17 -8 L-12 -4 L-15 0 L-3 10" fill="none" stroke="#60A5FA" strokeWidth="1.2" opacity="0.7" strokeLinejoin="round" />
            <path d="M10 -22 L17 -8 L12 -4 L15 0 L3 10" fill="none" stroke="#60A5FA" strokeWidth="1.2" opacity="0.7" strokeLinejoin="round" />
            <circle cx="0" cy="18" r="1.4" fill="#94A3B8" />
            <circle cx="0" cy="25" r="1.4" fill="#94A3B8" />
            <line x1="8" y1="-2" x2="16" y2="-2" stroke="#E8ECF2" strokeWidth="1.4" strokeLinecap="round" opacity="0.75" />
          </g>
        )}

        {id === 'cozy' && (
          <g transform="translate(160 54)">
            {/* Sculptural camel rib-knit turtleneck + ceramic coffee vessel */}
            <path d="M-24 30 L-22 -8 L-12 -16 H12 L22 -8 L24 30 Z" fill="#B87B4B" />
            <rect x="-11" y="-24" width="22" height="10" rx="4" fill="#DEC7AC" />
            <path d="M-17 -3 H17 M-19 5 H19 M-19 13 H19 M-19 21 H19" stroke="rgba(255,255,255,0.2)" strokeWidth="1.3" strokeLinecap="round" />
            <rect x="-23" y="25" width="46" height="5" rx="2.5" fill="#DEC7AC" opacity="0.88" />
          </g>
        )}

        {id === 'pet_cat' && (
          <g transform="translate(160 54)">
            {/* Minimalist architectural golden-amber cat figurine on studio plinth */}
            <ellipse cx="0" cy="30" rx="26" ry="5" fill="#06080F" opacity="0.6" />
            <path d="M14 22 C28 19 29 5 22 -2" fill="none" stroke="#C98442" strokeWidth="4.4" strokeLinecap="round" />
            <path d="M-15 27 C-16 8 -10 -4 0 -4 C10 -4 16 8 15 27 Z" fill="#D99450" />
            <path d="M-6 27 C-7 13 -4 4 0 4 C4 4 7 13 6 27 Z" fill="#EFE0CC" />
            <polygon points="-13,-12 -11,-28 -2,-17" fill="#C98442" />
            <polygon points="13,-12 11,-28 2,-17" fill="#C98442" />
            <path d="M-14 -8 C-14 -19 14 -19 14 -8 C14 1 8 5.5 0 5.5 C-8 5.5 -14 1 -14 -8 Z" fill="#E6A15C" />
            <path d="M-7.5 -9 L-3.5 -9 M3.5 -9 L7.5 -9" stroke="#181C24" strokeWidth="1.8" strokeLinecap="round" />
            <polygon points="-1.6,-5 1.6,-5 0,-3" fill="#2A1E1A" />
          </g>
        )}

        {id === 'default' && (
          <g transform="translate(160 54)">
            <path d="M-24 30 L-22 -10 L-11 -20 H11 L22 -10 L24 30 Z" fill={look.top} />
            <polygon points="-9,-20 0,-4 9,-20" fill="#E6ECF4" opacity="0.88" />
            <path d="M-9 -20 L-15 -7 L-3 3 M9 -20 L15 -7 L3 3" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.1" />
          </g>
        )}

        {/* Palette swatch strip at bottom-right */}
        <g transform="translate(143 102)">
          {swatches.map((hex, i) => (
            <rect key={i} x={i * 14} y={0} width={10} height={5} rx={2.5} fill={hex} stroke="rgba(255,255,255,0.35)" strokeWidth="0.6" />
          ))}
        </g>
      </svg>
      {/* Framed dark-studio portrait plate of the player's active character */}
      <span className="cos-look-plate" style={{ '--look-accent': accent } as CSSProperties}>
        <img src={avatarUrl(look.id)} alt="" decoding="async" />
      </span>
    </>
  );
}

/** Miniature angled collectible card showcase matching ui/cardbacks.css. */
function CardBackArt({ id, uid, compact }: { id: CardBackId; uid: string; compact: boolean }) {
  const bgId = `${uid}-cbg`;
  const cardId = `${uid}-card`;
  const foilId = `${uid}-foil`;

  if (compact) {
    return (
      <svg viewBox="0 0 40 40" className="cos-svg" aria-hidden="true">
        <defs>
          <linearGradient id={cardId} x1="0" y1="0" x2="1" y2="1">
            {id === 'starry' && (<><stop offset="0%" stopColor="#141A44" /><stop offset="55%" stopColor="#2F2468" /><stop offset="100%" stopColor="#0E2A4C" /></>)}
            {id === 'ink' && (<><stop offset="0%" stopColor="#F5EFE2" /><stop offset="100%" stopColor="#E4DBC7" /></>)}
            {id === 'laser' && (<><stop offset="0%" stopColor="#FF9DE2" /><stop offset="35%" stopColor="#9BE7FF" /><stop offset="70%" stopColor="#C9F2C7" /><stop offset="100%" stopColor="#FCE7A8" /></>)}
            {id === 'default' && (<><stop offset="0%" stopColor="#263547" /><stop offset="100%" stopColor="#17222E" /></>)}
          </linearGradient>
        </defs>
        <rect width="40" height="40" fill={`url(#${cardId})`} />
        <rect x="6" y="4" width="28" height="32" rx="4" fill="none" stroke={id === 'ink' ? 'rgba(40,36,30,0.35)' : 'rgba(255,255,255,0.45)'} strokeWidth="1.2" />
        {id === 'starry' && (
          <g fill="#FFE9A8">
            <path d="M20 12 L21.8 18.2 L28 20 L21.8 21.8 L20 28 L18.2 21.8 L12 20 L18.2 18.2 Z" />
            <circle cx="11" cy="11" r="1.1" fill="#FFF" />
            <circle cx="29" cy="28" r="1.2" fill="#FFF" />
          </g>
        )}
        {id === 'ink' && (
          <g>
            <path d="M4 34 L14 21 L22 28 L30 18 L36 26 L36 36 L4 36 Z" fill="#2A2A2A" opacity="0.58" />
            <rect x="24" y="10" width="5.5" height="5.5" rx="1" fill="#C43B32" />
          </g>
        )}
        {id === 'laser' && (
          <g>
            <polygon points="20,11 27,20 20,29 13,20" fill="rgba(255,255,255,0.72)" />
            <polygon points="20,15 24,20 20,25 16,20" fill="#FFFFFF" />
          </g>
        )}
        {id === 'default' && <circle cx="20" cy="20" r="5" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />}
      </svg>
    );
  }

  const stageBg: Record<CardBackId, [string, string]> = {
    default: ['#151C2B', '#0B0F1A'],
    starry: ['#141838', '#221A48'],
    ink: ['#24201C', '#131214'],
    laser: ['#1D1730', '#111D2C'],
  };
  const [sb1, sb2] = stageBg[id] ?? stageBg.default;

  return (
    <svg viewBox="0 0 220 120" preserveAspectRatio="xMidYMid slice" className="cos-svg" aria-hidden="true">
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={sb1} />
          <stop offset="100%" stopColor={sb2} />
        </linearGradient>
        <linearGradient id={cardId} x1="0" y1="0" x2="1" y2="1">
          {id === 'starry' && (<><stop offset="0%" stopColor="#141A44" /><stop offset="52%" stopColor="#32246D" /><stop offset="100%" stopColor="#0D2C52" /></>)}
          {id === 'ink' && (<><stop offset="0%" stopColor="#F6F1E4" /><stop offset="100%" stopColor="#E6DEC9" /></>)}
          {id === 'laser' && (<><stop offset="0%" stopColor="#FF9DE2" /><stop offset="30%" stopColor="#9BE7FF" /><stop offset="60%" stopColor="#C4F8B9" /><stop offset="82%" stopColor="#FFF09C" /><stop offset="100%" stopColor="#D1B2FF" /></>)}
          {id === 'default' && (<><stop offset="0%" stopColor="#26374A" /><stop offset="100%" stopColor="#15202B" /></>)}
        </linearGradient>
        <linearGradient id={foilId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="46%" stopColor="#FFFFFF" stopOpacity="0.58" />
          <stop offset="54%" stopColor="#FFFFFF" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="220" height="120" fill={`url(#${bgId})`} />
      {/* Soft shadow under tilted pair of cards */}
      <ellipse cx="110" cy="108" rx="46" ry="6" fill="rgba(10,16,28,0.22)" />

      {/* Back fanned card for collectible depth */}
      <g transform="translate(122 62) rotate(11)" opacity="0.72">
        <rect x="-32" y="-44" width="64" height="88" rx="8" fill={`url(#${cardId})`} stroke={id === 'ink' ? '#B9AE97' : 'rgba(255,255,255,0.35)'} strokeWidth="1.4" />
      </g>

      {/* Hero tilted card (outer g positions center; inner .cos-card-hero animates cleanly in CSS) */}
      <g transform="translate(104 60)">
        <g className="cos-card-hero">
        <rect x="-34" y="-46" width="68" height="92" rx="9" fill={`url(#${cardId})`} stroke={id === 'ink' ? '#B8AC93' : id === 'starry' ? '#E8CF8E' : '#FFFFFF'} strokeWidth="1.8" />
        {/* Ornate inner border */}
        <rect x="-28" y="-40" width="56" height="80" rx="5.5" fill="none" stroke={id === 'ink' ? 'rgba(38,34,28,0.28)' : id === 'starry' ? 'rgba(255,233,168,0.52)' : 'rgba(255,255,255,0.65)'} strokeWidth="1" />

        {id === 'starry' && (
          <g>
            <circle cx="-18" cy="-26" r="1.2" fill="#FFF" />
            <circle cx="19" cy="-28" r="1.5" fill="#FFE9A8" />
            <circle cx="-20" cy="24" r="1.3" fill="#FFE9A8" />
            <circle cx="17" cy="28" r="1.1" fill="#FFF" />
            <circle cx="0" cy="0" r="16" fill="none" stroke="rgba(255,233,168,0.35)" strokeWidth="1" strokeDasharray="2 3" />
            <path d="M0 -13 L3.2 -3.2 L13 0 L3.2 3.2 L0 13 L-3.2 3.2 L-13 0 L-3.2 -3.2 Z" fill="#FFE9A8" />
            <path d="M-8 -20 A6 6 0 1 0 -1 -14 A4.8 4.8 0 1 1 -8 -20 Z" fill="#FFF3C8" opacity="0.85" />
          </g>
        )}
        {id === 'ink' && (
          <g>
            {/* Soft ink wash clouds & layered mountains */}
            <circle cx="-18" cy="-28" r="14" fill="#1A1A1E" opacity="0.16" />
            <path d="M-28 24 L-12 4 L0 16 L14 -2 L28 18 L28 40 L-28 40 Z" fill="#2A2A2E" opacity="0.22" />
            <path d="M-28 32 L-8 14 L6 24 L18 10 L28 26 L28 40 L-28 40 Z" fill="#222226" opacity="0.5" />
            <rect x="11" y="-29" width="10" height="10" rx="1.5" fill="#C43B32" />
            <rect x="13" y="-27" width="6" height="6" rx="0.6" fill="none" stroke="#F6F1E4" strokeWidth="1" />
          </g>
        )}
        {id === 'laser' && (
          <g>
            <rect x="-34" y="-46" width="68" height="92" rx="9" fill={`url(#${foilId})`} />
            <polygon points="0,-18 15,0 0,18 -15,0" fill="rgba(255,255,255,0.45)" stroke="#FFFFFF" strokeWidth="1.2" />
            <polygon points="0,-10 8,0 0,10 -8,0" fill="#FFFFFF" opacity="0.92" />
            <circle cx="-16" cy="-24" r="2" fill="#FFFFFF" opacity="0.9" />
            <circle cx="17" cy="22" r="2.2" fill="#FFFFFF" opacity="0.85" />
          </g>
        )}
        {id === 'default' && (
          <g stroke="rgba(255,255,255,0.42)" fill="none" strokeWidth="1.3">
            <circle cx="0" cy="0" r="13" />
            <polygon points="0,-9 7,0 0,9 -7,0" />
          </g>
        )}
        </g>
      </g>
    </svg>
  );
}

export function CosmeticPreview({ slot, cosmetic, size = 'card', className = '' }: Props) {
  const uid = useId();
  const charId = useCharacter((s) => s.id);
  const custom = useCharacter((s) => s.custom);
  const look = resolveCharacter(charId, custom);
  const compact = size === 'chip';

  return (
    <span className={`cos-prev cos-prev-${size} cos-prev-${slot} ${className}`.trim()} aria-hidden="true">
      {slot === 'theme' && <ThemeArt id={(cosmetic as ThemeId) || 'default'} uid={uid} compact={compact} />}
      {slot === 'outfit' && <OutfitArt id={(cosmetic as OutfitId) || 'default'} look={look} uid={uid} compact={compact} />}
      {slot === 'cardBack' && <CardBackArt id={(cosmetic as CardBackId) || 'default'} uid={uid} compact={compact} />}
    </span>
  );
}
