// Machined metallic/obsidian collectible trophy medallion for Results ending heroes, Album cards, and EndingReveal.
// Pure CSS + bespoke geometric SVG sigils (zero system emojis, reduced-motion safe).
import { useId } from 'react';
import type { EndingRarity } from '../../engine/endings.ts';
import { EndingSigil } from './Icons.tsx';

interface Props {
  /** Ending id (selects bespoke geometric vector emblem). */
  endingId?: string;
  /** Legacy fallback glyph (unused when endingId is provided, kept for prop compatibility). */
  icon?: string;
  rarity?: EndingRarity;
  locked?: boolean;
  size?: 'hero' | 'card' | 'reveal';
}

export function EndingMedallion({ endingId, rarity = 'common', locked = false, size = 'hero' }: Props) {
  const uid = useId();
  const showRays = !locked && (rarity === 'rare' || rarity === 'legendary' || rarity === 'hidden');
  const sigilSize = size === 'hero' ? 46 : size === 'reveal' ? 38 : 30;

  return (
    <div className={`em em-${size} em-${locked ? 'locked' : rarity}${locked && rarity === 'hidden' ? ' em-secret' : ''}`} aria-hidden="true">
      {showRays && (
        <svg className="em-rays" viewBox="0 0 120 120">
          <defs>
            <radialGradient id={`${uid}-r`} cx="50%" cy="50%" r="50%">
              <stop offset="28%" stopColor="currentColor" stopOpacity="0.45" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g fill={`url(#${uid}-r)`}>
            {Array.from({ length: 12 }, (_, i) => (
              <polygon key={i} points="60,60 56,4 64,4" transform={`rotate(${i * 30} 60 60)`} />
            ))}
          </g>
        </svg>
      )}
      <span className="em-ring">
        <span className="em-inner">
          {locked ? (
            <svg className="em-lock-svg" viewBox="0 0 48 48">
              <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2.5 3.5" opacity="0.4" />
              {rarity === 'hidden' ? (
                <g fill="currentColor" opacity="0.72">
                  <path d="M24 12 L26.2 18.8 L33 21 L26.2 23.2 L24 30 L21.8 23.2 L15 21 L21.8 18.8 Z" />
                  <circle cx="32.5" cy="32.5" r="1.4" />
                  <circle cx="15.5" cy="30.5" r="1.1" />
                </g>
              ) : (
                <g fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" opacity="0.55">
                  <path d="M19 19.4 C19 16.2 21.2 14.2 24.2 14.2 C27.2 14.2 29.4 16.2 29.4 18.8 C29.4 21.4 27 22.6 25.1 23.9 C24.3 24.5 24 25.3 24 26.8" />
                  <circle cx="24" cy="32.2" r="1.25" fill="currentColor" stroke="none" />
                </g>
              )}
            </svg>
          ) : (
            <span className="em-glyph">
              <EndingSigil id={endingId} size={sigilSize} />
            </span>
          )}
        </span>
      </span>
      {!locked && (rarity === 'legendary' || rarity === 'hidden') && (
        <span className="em-sparks">
          <i className="sp1">✦</i>
          <i className="sp2">✦</i>
        </span>
      )}
    </div>
  );
}
