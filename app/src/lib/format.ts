export const yen = (v: number): string => {
  const r = Math.round(v);
  return (r < 0 ? '−' : '') + '¥' + Math.abs(r).toLocaleString('en-US');
};

export function yenShort(v: number): string {
  const r = Math.round(v);
  const a = Math.abs(r);
  const s = a >= 99950000 ? (a / 1e8).toFixed(1) + '亿' : a >= 1e4 ? (a / 1e4).toFixed(a >= 1e6 ? 0 : 1) + '万' : a.toString();
  return (r < 0 ? '−' : '') + '¥' + s.replace(/\.0(?=[万亿])/, '');
}

export interface CalendarStart { startCalendarMonth: number; createdAt: string }
/**
 * Month t (1 = first month after the decision) as a real calendar date, e.g. "2027年10月", so festivals,
 * bonus months and seasons line up with what the player sees. Without a start it falls back to "第2年 3个月".
 */
export function monthLabel(t: number, start?: CalendarStart): string {
  if (t <= 0) return '决定日';
  if (!start) return `第${Math.floor((t - 1) / 12) + 1}年 第${((t - 1) % 12) + 1}个月`;
  const year = /^\d{4}/.test(start.createdAt) ? parseInt(start.createdAt.slice(0, 4), 10) : new Date(start.createdAt).getFullYear();
  const idx = year * 12 + start.startCalendarMonth - 1 + t - 1;
  return `${Math.floor(idx / 12)}年${(idx % 12) + 1}月`;
}

export const pct = (v: number, digits = 0): string => `${(v * 100).toFixed(digits)}%`;

/** RFC 4122 UUID v4 (works even on non-HTTPS LAN dev origins where crypto.randomUUID is unavailable). */
export function uuid(): string {
  const c = globalThis.crypto as (Partial<Crypto> & { randomUUID?: () => string }) | undefined;
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof c?.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
