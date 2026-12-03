// Bespoke precision geometric SVG icons & ending sigils for 人生沙盘.
// Replaces system emojis across the UI with unified 1.65px architectural linework.
import type { ReactNode } from 'react';
import type { StatKey } from '../../content/copy.ts';

interface IconProps {
  size?: number;
  className?: string;
}

const svgProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className: className ? `ui-ico ${className}` : 'ui-ico',
  'aria-hidden': true as const,
});

/** Four core telemetry indicators: wealth, time, mood, security. */
export function StatIcon({ stat, size = 15, className }: IconProps & { stat: StatKey }) {
  switch (stat) {
    case 'wealth':
      return (
        <svg {...svgProps(size, className)}>
          <polygon points="12,2.8 20.2,7.5 20.2,16.5 12,21.2 3.8,16.5 3.8,7.5" fill="currentColor" fillOpacity="0.12" />
          <path d="M9 8.8 L12 12.2 L15 8.8 M12 12.2 V17 M9.2 12.8 H14.8 M9.2 15 H14.8" />
        </svg>
      );
    case 'time':
      return (
        <svg {...svgProps(size, className)}>
          <circle cx="12" cy="12" r="8.6" fill="currentColor" fillOpacity="0.1" />
          <path d="M12 7.2 V12 L15.4 14" />
          <path d="M12 3.4 V4.8 M20.6 12 H19.2 M12 20.6 V19.2 M3.4 12 H4.8" opacity="0.55" />
        </svg>
      );
    case 'mood':
      return (
        <svg {...svgProps(size, className)}>
          <circle cx="12" cy="12" r="8.6" fill="currentColor" fillOpacity="0.1" />
          <path d="M5.6 12.4 H8.5 L10.3 8.8 L13.4 15.2 L15.3 12.4 H18.4" />
        </svg>
      );
    case 'security':
      return (
        <svg {...svgProps(size, className)}>
          <path d="M12 2.8 L19.4 5.8 V11.4 C19.4 16.2 16.2 19.6 12 21.2 C7.8 19.6 4.6 16.2 4.6 11.4 V5.8 Z" fill="currentColor" fillOpacity="0.12" />
          <path d="M9.1 12.1 L11.1 14.1 L15.2 9.8" />
        </svg>
      );
  }
}

export type UiIconName =
  | 'ai' | 'dice' | 'trophy' | 'shop' | 'sliders' | 'edit' | 'play' | 'pause'
  | 'chart' | 'sound' | 'mute' | 'deck' | 'spark' | 'target' | 'briefcase'
  | 'grad' | 'home' | 'compass' | 'rocket' | 'plane' | 'coffee' | 'heart'
  | 'wrench' | 'bulb' | 'car' | 'building' | 'camera' | 'copy' | 'check'
  | 'lock' | 'refresh' | 'glasses' | 'headphones' | 'scarf' | 'beard' | 'cat'
  | 'ban' | 'scale' | 'medal' | 'frame' | 'card' | 'book' | 'arrowRight' | 'alert'
  | 'flame' | 'baby' | 'film' | 'palm' | 'pen';

const UI_PATHS: Record<UiIconName, ReactNode> = {
  ai: (
    <>
      <path d="M12 3 L14.4 9.6 L21 12 L14.4 14.4 L12 21 L9.6 14.4 L3 12 L9.6 9.6 Z" fill="currentColor" fillOpacity="0.16" />
      <circle cx="18.6" cy="5.4" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.5" fill="currentColor" fillOpacity="0.12" />
      <circle cx="9" cy="9" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="15" cy="9" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="9" cy="15" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15" r="1.15" fill="currentColor" stroke="none" />
    </>
  ),
  trophy: (
    <>
      <path d="M7.5 4.5 H16.5 V10.2 C16.5 12.9 14.5 14.8 12 14.8 C9.5 14.8 7.5 12.9 7.5 10.2 Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M7.5 6.5 H4.6 V8.6 C4.6 10.2 5.9 11.4 7.5 11.4 M16.5 6.5 H19.4 V8.6 C19.4 10.2 18.1 11.4 16.5 11.4" />
      <path d="M12 14.8 V18.8 M8.6 19.2 H15.4" />
    </>
  ),
  shop: (
    <>
      <path d="M4.5 9.2 L6 4.8 H18 L19.5 9.2" />
      <rect x="5" y="9.2" width="14" height="10.2" rx="2" fill="currentColor" fillOpacity="0.12" />
      <path d="M9.2 12.4 C9.2 14 10.5 15 12 15 C13.5 15 14.8 14 14.8 12.4" />
    </>
  ),
  sliders: (
    <>
      <path d="M4.5 7 H19.5 M4.5 12 H19.5 M4.5 17 H19.5" opacity="0.45" />
      <circle cx="9" cy="7" r="2.1" fill="var(--surface, #10141D)" />
      <circle cx="15.5" cy="12" r="2.1" fill="var(--surface, #10141D)" />
      <circle cx="10.5" cy="17" r="2.1" fill="var(--surface, #10141D)" />
    </>
  ),
  edit: (
    <>
      <path d="M14.8 5.2 L18.8 9.2 L9.2 18.8 H5.2 V14.8 Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M12.8 7.2 L16.8 11.2" />
    </>
  ),
  pen: (
    <>
      <path d="M15.4 4.6 L19.4 8.6 L8.8 19.2 L4.4 19.6 L4.8 15.2 Z" fill="currentColor" fillOpacity="0.12" />
      <path d="M13.2 6.8 L17.2 10.8" />
    </>
  ),
  play: <polygon points="7.5,5 19,12 7.5,19" fill="currentColor" strokeLinejoin="round" />,
  pause: (
    <>
      <rect x="6.5" y="5" width="3.8" height="14" rx="1" fill="currentColor" />
      <rect x="13.7" y="5" width="3.8" height="14" rx="1" fill="currentColor" />
    </>
  ),
  chart: (
    <>
      <path d="M4.5 19.2 H19.5" opacity="0.5" />
      <path d="M6.2 15.5 L10.2 11.2 L13.8 13.6 L18.2 7.2" />
      <circle cx="18.2" cy="7.2" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  sound: (
    <>
      <path d="M5 9.5 H8.4 L13 5.8 V18.2 L8.4 14.5 H5 Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M16.2 9.2 C17.5 10.6 17.5 13.4 16.2 14.8 M18.6 7 C21 9.6 21 14.4 18.6 17" />
    </>
  ),
  mute: (
    <>
      <path d="M5 9.5 H8.4 L13 5.8 V18.2 L8.4 14.5 H5 Z" fill="currentColor" fillOpacity="0.12" />
      <path d="M16.2 9.5 L20.2 14.5 M20.2 9.5 L16.2 14.5" />
    </>
  ),
  deck: (
    <>
      <rect x="6.5" y="5" width="12.5" height="15" rx="2.2" fill="currentColor" fillOpacity="0.12" />
      <path d="M4.5 8 V17.5 C4.5 18.9 5.6 20 7 20 H15" opacity="0.55" />
      <path d="M10 10 H15.5 M10 13.5 H14" />
    </>
  ),
  spark: <path d="M12 3.5 L13.8 10.2 L20.5 12 L13.8 13.8 L12 20.5 L10.2 13.8 L3.5 12 L10.2 10.2 Z" fill="currentColor" fillOpacity="0.2" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8.2" opacity="0.4" />
      <circle cx="12" cy="12" r="4.6" fill="currentColor" fillOpacity="0.12" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3.8" y="7.8" width="16.4" height="11.6" rx="2.2" fill="currentColor" fillOpacity="0.12" />
      <path d="M9 7.8 V5.6 C9 4.8 9.6 4.2 10.4 4.2 H13.6 C14.4 4.2 15 4.8 15 5.6 V7.8" />
      <path d="M3.8 12.6 H20.2" opacity="0.55" />
    </>
  ),
  grad: (
    <>
      <polygon points="12,5 21,9.5 12,14 3,9.5" fill="currentColor" fillOpacity="0.15" />
      <path d="M6.8 11.6 V16.4 C8.4 17.8 10.1 18.4 12 18.4 C13.9 18.4 15.6 17.8 17.2 16.4 V11.6" />
      <path d="M19.8 10.2 V15.4" />
    </>
  ),
  home: (
    <>
      <path d="M4.2 10.8 L12 4.4 L19.8 10.8 V19 C19.8 19.6 19.3 20 18.7 20 H5.3 C4.7 20 4.2 19.6 4.2 19 Z" fill="currentColor" fillOpacity="0.12" />
      <path d="M9.8 20 V14.2 H14.2 V20" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="8.6" fill="currentColor" fillOpacity="0.1" />
      <polygon points="15.4,8.6 13.4,13.4 8.6,15.4 10.6,10.6" fill="currentColor" fillOpacity="0.24" />
    </>
  ),
  rocket: (
    <>
      <path d="M14.5 4.2 C17.6 4.2 19.8 6.4 19.8 9.5 C19.8 13.2 15.2 17.6 11.4 18.4 L5.6 12.6 C6.4 8.8 10.8 4.2 14.5 4.2 Z" fill="currentColor" fillOpacity="0.14" />
      <circle cx="14.2" cy="9.8" r="1.6" />
      <path d="M6.8 17.2 L4.4 19.6" />
    </>
  ),
  plane: (
    <>
      <path d="M3.8 12.4 L20.2 4.8 L16.2 19.2 L11.4 14.8 Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M20.2 4.8 L11.4 14.8 V19 L13.8 16.8" />
    </>
  ),
  coffee: (
    <>
      <path d="M5 9.5 H16 V15.2 C16 17.6 14 19.4 11.5 19.4 H9.5 C7 19.4 5 17.6 5 15.2 Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M16 10.8 H18.2 C19.4 10.8 20.2 11.7 20.2 12.9 C20.2 14.1 19.4 15 18.2 15 H16" />
      <path d="M8.5 5.4 V7.2 M12.2 4.8 V7.2" opacity="0.6" />
    </>
  ),
  heart: <path d="M12 19.4 C7.2 16 4 12.8 4 9.2 C4 6.7 6 4.8 8.4 4.8 C10 4.8 11.3 5.6 12 6.9 C12.7 5.6 14 4.8 15.6 4.8 C18 4.8 20 6.7 20 9.2 C20 12.8 16.8 16 12 19.4 Z" fill="currentColor" fillOpacity="0.14" />,
  wrench: <path d="M14.8 6.4 C13.2 8 13.1 10.4 14.2 12 L7.2 19 C6.4 19.8 5.2 19.8 4.4 19 C3.6 18.2 3.6 17 4.4 16.2 L11.4 9.2 C13 10.3 15.4 10.2 17 8.6 L19.4 6.2 C20.1 8.4 19.5 10.9 17.7 12.7" />,
  bulb: (
    <>
      <path d="M9.2 15.6 C7.4 14.4 6.4 12.4 6.4 10.2 C6.4 7.1 8.9 4.6 12 4.6 C15.1 4.6 17.6 7.1 17.6 10.2 C17.6 12.4 16.6 14.4 14.8 15.6 V17.4 H9.2 Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M9.8 19.8 H14.2" />
    </>
  ),
  car: (
    <>
      <path d="M4.2 14.2 L5.8 9.2 C6.2 8.1 7.2 7.4 8.4 7.4 H15.6 C16.8 7.4 17.8 8.1 18.2 9.2 L19.8 14.2 V17.4 H4.2 Z" fill="currentColor" fillOpacity="0.13" />
      <circle cx="7.8" cy="17.6" r="1.6" fill="var(--surface, #10141D)" />
      <circle cx="16.2" cy="17.6" r="1.6" fill="var(--surface, #10141D)" />
    </>
  ),
  building: (
    <>
      <rect x="5.2" y="4.2" width="13.6" height="15.6" rx="1.6" fill="currentColor" fillOpacity="0.12" />
      <path d="M9 8.2 H10.5 M13.5 8.2 H15 M9 11.8 H10.5 M13.5 11.8 H15 M10.2 19.8 V15.8 H13.8 V19.8" />
    </>
  ),
  camera: (
    <>
      <path d="M4.5 8.2 H7.8 L9.4 5.8 H14.6 L16.2 8.2 H19.5 V18.6 H4.5 Z" fill="currentColor" fillOpacity="0.12" />
      <circle cx="12" cy="13.2" r="3" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="10.5" height="11" rx="2" fill="currentColor" fillOpacity="0.12" />
      <path d="M15 9 V6.2 C15 5.1 14.1 4.2 13 4.2 H6.5 C5.4 4.2 4.5 5.1 4.5 6.2 V14 C4.5 15.1 5.4 16 6.5 16 H9" />
    </>
  ),
  check: <path d="M5.5 12.6 L10 17 L18.8 7.2" />,
  lock: (
    <>
      <rect x="5.5" y="10.5" width="13" height="9.2" rx="2.2" fill="currentColor" fillOpacity="0.14" />
      <path d="M8.5 10.5 V7.8 C8.5 5.8 10.1 4.2 12 4.2 C13.9 4.2 15.5 5.8 15.5 7.8 V10.5" />
    </>
  ),
  refresh: (
    <>
      <path d="M19.2 11.2 A7.2 7.2 0 1 1 16.8 6.4" />
      <path d="M17.2 3.8 V7 H14" />
    </>
  ),
  glasses: (
    <>
      <rect x="3.4" y="9.2" width="6.8" height="5.4" rx="2.2" fill="currentColor" fillOpacity="0.12" />
      <rect x="13.8" y="9.2" width="6.8" height="5.4" rx="2.2" fill="currentColor" fillOpacity="0.12" />
      <path d="M10.2 11.4 H13.8" />
    </>
  ),
  headphones: (
    <>
      <path d="M4.8 14.2 V12 A7.2 7.2 0 0 1 19.2 12 V14.2" />
      <rect x="4" y="13" width="3.4" height="6" rx="1.6" fill="currentColor" fillOpacity="0.18" />
      <rect x="16.6" y="13" width="3.4" height="6" rx="1.6" fill="currentColor" fillOpacity="0.18" />
    </>
  ),
  scarf: (
    <>
      <rect x="4.5" y="6.8" width="15" height="4.4" rx="2.2" fill="currentColor" fillOpacity="0.14" />
      <path d="M13.5 11.2 V18.6 L15.8 17.2 L18 18.6 V11.2" />
    </>
  ),
  beard: (
    <>
      <path d="M5.4 9.5 C5.4 15.4 8.2 19.2 12 19.2 C15.8 19.2 18.6 15.4 18.6 9.5 C16.6 11.2 14.4 11.8 12 11.8 C9.6 11.8 7.4 11.2 5.4 9.5 Z" fill="currentColor" fillOpacity="0.16" />
      <path d="M9.6 14.2 H14.4" />
    </>
  ),
  cat: (
    <>
      <path d="M5.5 10.6 L6.8 5.2 L10.2 8 H13.8 L17.2 5.2 L18.5 10.6 C19 15.4 16.2 19 12 19 C7.8 19 5 15.4 5.5 10.6 Z" fill="currentColor" fillOpacity="0.14" />
      <circle cx="9.6" cy="12.6" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.4" cy="12.6" r="0.9" fill="currentColor" stroke="none" />
      <path d="M11.2 14.8 H12.8" />
    </>
  ),
  ban: (
    <>
      <circle cx="12" cy="12" r="8.2" opacity="0.55" />
      <path d="M6.4 6.4 L17.6 17.6" />
    </>
  ),
  scale: (
    <>
      <path d="M12 4.5 V19.2 M7.6 19.2 H16.4 M5 8.2 H19" />
      <path d="M6.5 8.2 L4.4 13.6 H8.6 Z M17.5 8.2 L15.4 13.6 H19.6 Z" fill="currentColor" fillOpacity="0.14" />
    </>
  ),
  medal: (
    <>
      <path d="M8.2 4.2 L10.8 9.2 M15.8 4.2 L13.2 9.2" />
      <circle cx="12" cy="14.2" r="5.4" fill="currentColor" fillOpacity="0.16" />
      <path d="M12 11.6 L12.9 13.4 L14.8 13.7 L13.4 15 L13.8 16.9 L12 16 L10.2 16.9 L10.6 15 L9.2 13.7 L11.1 13.4 Z" fill="currentColor" stroke="none" opacity="0.7" />
    </>
  ),
  frame: (
    <>
      <rect x="4.5" y="4.5" width="15" height="15" rx="2.2" fill="currentColor" fillOpacity="0.1" />
      <path d="M4.5 15.4 L9.2 11.2 L12.8 14.4 L15.8 11.8 L19.5 15.2" />
      <circle cx="9.2" cy="8.4" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  card: (
    <>
      <rect x="5.5" y="3.8" width="13" height="16.4" rx="2.4" fill="currentColor" fillOpacity="0.14" />
      <path d="M12 8.2 L13.2 11 L16 12 L13.2 13 L12 15.8 L10.8 13 L8 12 L10.8 11 Z" fill="currentColor" stroke="none" opacity="0.8" />
    </>
  ),
  book: (
    <>
      <path d="M5 5.4 C7.5 4.6 10.2 5 12 6.6 C13.8 5 16.5 4.6 19 5.4 V18.6 C16.5 17.8 13.8 18.2 12 19.6 C10.2 18.2 7.5 17.8 5 18.6 Z" fill="currentColor" fillOpacity="0.12" />
      <path d="M12 6.6 V19.6" />
    </>
  ),
  arrowRight: <path d="M5.5 12 H18.5 M13.5 7 L18.5 12 L13.5 17" />,
  alert: (
    <>
      <path d="M12 4.2 L20.2 18.8 H3.8 Z" fill="currentColor" fillOpacity="0.14" />
      <path d="M12 9.6 V13.6" />
      <circle cx="12" cy="16.2" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  flame: (
    <path d="M12.4 3.8 C15.2 6.8 18.2 9.6 18.2 13.6 C18.2 17 15.4 19.6 12 19.6 C8.6 19.6 5.8 17 5.8 13.6 C5.8 11.2 7.2 9.2 8.6 7.8 C8.8 9.6 9.8 10.6 10.8 10.6 C10.2 8.2 10.8 5.6 12.4 3.8 Z" fill="currentColor" fillOpacity="0.16" />
  ),
  baby: (
    <>
      <circle cx="12" cy="12" r="7.6" fill="currentColor" fillOpacity="0.1" />
      <path d="M12 4.4 C11 6.2 12.8 7 13.6 6.2" />
      <circle cx="9.6" cy="11.6" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="14.4" cy="11.6" r="0.9" fill="currentColor" stroke="none" />
      <path d="M10 14.8 C11 15.8 13 15.8 14 14.8" />
    </>
  ),
  film: (
    <>
      <rect x="4" y="5.5" width="16" height="13" rx="2.2" fill="currentColor" fillOpacity="0.12" />
      <path d="M8.5 5.5 V18.5 M15.5 5.5 V18.5 M4 10 H8.5 M15.5 10 H20 M4 14 H8.5 M15.5 14 H20" opacity="0.65" />
    </>
  ),
  palm: (
    <>
      <path d="M12 19.5 V10.5 M8 19.5 H16" />
      <path d="M12 10.5 C9.2 8.2 6.2 8.5 4.8 10.8 M12 10.5 C14.8 8.2 17.8 8.5 19.2 10.8 M12 10.5 C10 6.8 11.2 4.8 14 4.8 M12 10.5 C10.2 6.2 7.2 5.4 5.5 6.8" />
    </>
  ),
};

export function UiIcon({ name, size = 16, className }: IconProps & { name: UiIconName }) {
  return <svg {...svgProps(size, className)}>{UI_PATHS[name]}</svg>;
}

/**
 * Bespoke architectural geometric sigils for all 29 endings (40×40 coordinate space).
 * Rendered inside EndingMedallion and EndingReveal instead of system emojis.
 */
export function EndingSigil({ id, size = 44, className }: IconProps & { id?: string }) {
  const glyph = (() => {
    switch (id) {
      case 'in_the_red':
        return (
          <>
            <path d="M9 12 L16 19 L22 14 L31 27" />
            <path d="M25.5 27 H31 V21.5" />
            <path d="M9 30 H31" opacity="0.35" strokeDasharray="2.5 2.5" />
          </>
        );
      case 'unconventional':
        return (
          <>
            <circle cx="20" cy="20" r="11.5" opacity="0.35" />
            <polygon points="26.5,13.5 22.5,22.5 13.5,26.5 17.5,17.5" fill="currentColor" fillOpacity="0.22" />
            <circle cx="20" cy="20" r="1.8" fill="currentColor" stroke="none" />
          </>
        );
      case 'thrice_declined':
        return (
          <>
            <polygon points="20,8 31,14.5 31,25.5 20,32 9,25.5 9,14.5" opacity="0.38" />
            <path d="M14.5 14.5 L25.5 25.5 M25.5 14.5 L14.5 25.5" />
          </>
        );
      case 'restless':
        return (
          <>
            <path d="M9 27 C11 16 16 14 20 20 C24 26 29 24 31 13" />
            <circle cx="9" cy="27" r="2.2" fill="currentColor" />
            <circle cx="20" cy="20" r="2.2" fill="currentColor" />
            <circle cx="31" cy="13" r="2.2" fill="currentColor" />
          </>
        );
      case 'autopilot':
        return (
          <>
            <circle cx="20" cy="20" r="10.5" opacity="0.35" />
            <circle cx="20" cy="20" r="5" fill="currentColor" fillOpacity="0.18" />
            <path d="M20 6 V11 M20 29 V34 M6 20 H11 M29 20 H34" />
          </>
        );
      case 'career_rocket':
        return (
          <>
            <path d="M20 7.5 L28 19 L23.2 19 V30.5 H16.8 V19 L12 19 Z" fill="currentColor" fillOpacity="0.2" />
            <path d="M14 26.5 L10 31 M26 26.5 L30 31" opacity="0.5" />
          </>
        );
      case 'big_company_cog':
        return (
          <>
            <circle cx="20" cy="20" r="7.5" fill="currentColor" fillOpacity="0.16" />
            <circle cx="20" cy="20" r="3" />
            <path d="M20 8 V12 M20 28 V32 M8 20 H12 M28 20 H32 M11.5 11.5 L14.3 14.3 M25.7 25.7 L28.5 28.5 M28.5 11.5 L25.7 14.3 M14.3 25.7 L11.5 28.5" />
          </>
        );
      case 'came_back_home':
        return (
          <>
            <path d="M9.5 19.5 L20 10.5 L30.5 19.5 V30 H9.5 Z" fill="currentColor" fillOpacity="0.14" />
            <path d="M16.5 30 V22.5 H23.5 V30" />
            <circle cx="20" cy="16.5" r="1.5" fill="currentColor" stroke="none" />
          </>
        );
      case 'storm_survivor':
        return (
          <>
            <path d="M20 8.5 L30 12.8 V20.5 C30 26.6 25.8 30.8 20 33 C14.2 30.8 10 26.6 10 20.5 V12.8 Z" fill="currentColor" fillOpacity="0.12" />
            <path d="M21.5 13.5 L16.2 20.8 H20.8 L18.5 27.5 L24.5 19.6 H20 Z" fill="currentColor" fillOpacity="0.3" />
          </>
        );
      case 'tightrope':
        return (
          <>
            <path d="M7 25.5 H33" opacity="0.5" />
            <path d="M12 19 H28" />
            <circle cx="20" cy="13.5" r="2.6" fill="currentColor" fillOpacity="0.22" />
            <path d="M20 16.5 V25.5" />
          </>
        );
      case 'comeback':
        return (
          <>
            <path d="M8 26.5 H32" opacity="0.4" />
            <path d="M12.5 26.5 A7.5 7.5 0 0 1 27.5 26.5" fill="currentColor" fillOpacity="0.22" />
            <path d="M20 10.5 V14.5 M11.5 14 L14.2 16.8 M28.5 14 L25.8 16.8" />
          </>
        );
      case 'hair_alert':
        return (
          <>
            <circle cx="20" cy="20" r="10.8" fill="currentColor" fillOpacity="0.1" />
            <path d="M20 12.5 V20.2 L25.8 23.4" />
            <path d="M27.5 8.5 L31.5 12.5 M12.5 8.5 L8.5 12.5" opacity="0.65" />
          </>
        );
      case 'running_on_empty':
        return (
          <>
            <rect x="13" y="10.5" width="14" height="21" rx="2.6" fill="currentColor" fillOpacity="0.1" />
            <path d="M17 7.8 H23" />
            <rect x="16" y="25.2" width="8" height="3.2" rx="1" fill="currentColor" stroke="none" />
            <path d="M16 16.5 H24 M16 21 H24" opacity="0.28" />
          </>
        );
      case 'early_freedom':
        return (
          <>
            <path d="M20 8 L23 16.5 L32 17.5 L25 23 L27.2 31.8 L20 27 L12.8 31.8 L15 23 L8 17.5 L17 16.5 Z" fill="currentColor" fillOpacity="0.22" />
          </>
        );
      case 'lying_flat':
        return (
          <>
            <path d="M8.5 25 C12.5 21 16.5 21 20 23.5 C23.5 26 27.5 26 31.5 22" />
            <path d="M10.5 18 C14 14.5 18 14.5 21 16.8 C24 19 27.5 19 30 16" opacity="0.55" />
            <circle cx="27" cy="11.5" r="2.2" fill="currentColor" fillOpacity="0.25" />
          </>
        );
      case 'small_joys':
        return (
          <>
            <path d="M11 16.5 H25.5 V23.5 C25.5 26.8 22.8 29.5 19.5 29.5 H17 C13.7 29.5 11 26.8 11 23.5 Z" fill="currentColor" fillOpacity="0.18" />
            <path d="M25.5 18.2 H28.4 C30 18.2 31 19.3 31 20.9 C31 22.5 30 23.6 28.4 23.6 H25.5" />
            <path d="M15.5 10.5 C15.5 12 16.8 12.2 16.8 13.6 M20.5 9.8 C20.5 11.4 21.8 11.6 21.8 13.2" opacity="0.65" />
          </>
        );
      case 'steady':
        return (
          <>
            <path d="M20 9.5 V25.5 M20 10.5 L29 22.5 H20 Z" fill="currentColor" fillOpacity="0.22" />
            <path d="M10 26.5 C13.5 29.2 26.5 29.2 30 26.5" />
          </>
        );
      case 'treading_water':
        return (
          <>
            <path d="M8 16.5 Q14 12.5 20 16.5 T32 16.5" />
            <path d="M8 22.5 Q14 18.5 20 22.5 T32 22.5" opacity="0.65" />
            <path d="M11 28 Q15.5 25.2 20 28 T29 28" opacity="0.38" />
          </>
        );
      case 'bought_at_peak':
        return (
          <>
            <path d="M7.5 29 L17.5 12.5 L23.5 22 L27 17.2 L32.5 29 Z" fill="currentColor" fillOpacity="0.16" />
            <path d="M17.5 12.5 V8.5 H22.5 L21 10.5 L22.5 12.5 H17.5" />
          </>
        );
      case 'mortgage_slave':
        return (
          <>
            <rect x="9.5" y="16" width="10" height="7" rx="3.5" transform="rotate(-35 14.5 19.5)" />
            <rect x="20.5" y="16" width="10" height="7" rx="3.5" transform="rotate(-35 25.5 19.5)" />
            <path d="M16.8 22.2 L23.2 17.8" />
          </>
        );
      case 'finally_bought':
        return (
          <>
            <circle cx="14.5" cy="18.5" r="5.2" fill="currentColor" fillOpacity="0.18" />
            <path d="M19.7 18.5 H31 M26.5 18.5 V23 M30 18.5 V22" />
          </>
        );
      case 'cashed_out':
        return (
          <>
            <path d="M10 15.5 H27 M23 11.2 L27.5 15.5 L23 19.8" />
            <path d="M30 24.5 H13 M17 20.2 L12.5 24.5 L17 28.8" opacity="0.65" />
          </>
        );
      case 'home_confident':
        return (
          <>
            <path d="M10 18.5 L20 10 L30 18.5 V29.5 H10 Z" fill="currentColor" fillOpacity="0.16" />
            <path d="M16 21.8 L18.8 24.6 L24.8 18.4" />
          </>
        );
      case 'free_renter':
        return (
          <>
            <circle cx="20" cy="15.5" r="6.8" fill="currentColor" fillOpacity="0.18" />
            <path d="M20 22.3 C18.5 25.5 21.8 27.5 19.5 31.5" />
          </>
        );
      case 'iron_rice_bowl':
        return (
          <>
            <path d="M10 15 H30 M12.5 15 V26.5 M20 15 V26.5 M27.5 15 V26.5 M9 29 H31 M20 9.5 L30.5 15 H9.5 Z" fill="currentColor" fillOpacity="0.14" />
          </>
        );
      case 'second_try':
        return (
          <>
            <path d="M28.5 17.5 A9 9 0 1 0 26.8 25.2" />
            <path d="M29 11.8 V17.5 H23.3" />
            <circle cx="20" cy="20" r="2.2" fill="currentColor" stroke="none" />
          </>
        );
      case 'made_it_in':
        return (
          <>
            <polygon points="20,10.5 32,16.5 20,22.5 8,16.5" fill="currentColor" fillOpacity="0.2" />
            <path d="M13 19.2 V25.6 C15.2 27.4 17.5 28.2 20 28.2 C22.5 28.2 24.8 27.4 27 25.6 V19.2" />
            <path d="M30.2 17.5 V24.5" />
          </>
        );
      case 'eternal_candidate':
        return (
          <>
            <rect x="11" y="10" width="18" height="20" rx="2.2" fill="currentColor" fillOpacity="0.12" />
            <path d="M15 15.5 H25 M15 20 H25 M15 24.5 H21" />
          </>
        );
      case 'early_bird':
        return (
          <>
            <path d="M9 24.5 C12.5 16.5 18 12.5 30.5 11.5 C26.5 16.8 24.5 22 19 25.5 C15.5 27.6 11.5 27.2 9 24.5 Z" fill="currentColor" fillOpacity="0.18" />
            <path d="M15 20.5 L23 15.5" opacity="0.65" />
          </>
        );
      default:
        return (
          <path d="M20 8.5 L22.6 17.4 L31.5 20 L22.6 22.6 L20 31.5 L17.4 22.6 L8.5 20 L17.4 17.4 Z" fill="currentColor" fillOpacity="0.22" />
        );
    }
  })();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `em-sigil ${className}` : 'em-sigil'}
      aria-hidden="true"
    >
      {glyph}
    </svg>
  );
}
