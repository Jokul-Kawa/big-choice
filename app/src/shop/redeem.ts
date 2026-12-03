// Redeem codes (manual §15.3, D55): checked offline, no accounts, no server.
// Format: RS-TTTT-NNNN-CCCC
//   TTTT  item tag: 4 symbols of a hash of the item id (looked up in the catalogue)
//   NNNN  nonce: 4 free symbols, so one item can have many different codes
//   CCCC  checksum over (tag, nonce) with a salt
// Symbols come from a 32-letter alphabet without 0/O/1/I. This is a light check against typos and casual guessing,
// not real security: the salt ships in the page. Generate codes with `node scripts/make-code.ts <itemId> [count]`.
import { hashKey, mix32 } from '../engine/rng.ts';
import { CATALOG, type CatalogItem } from './catalog.ts';

export const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const SALT = 'renshengshapan-2026';

/** n symbols from a 32-bit number (5 bits each, n ≤ 6). */
function enc(h: number, n: number): string {
  let s = '';
  for (let i = 0; i < n; i++) s += CODE_ALPHABET[(h >>> (i * 5)) & 31];
  return s;
}

export const itemTag = (itemId: string): string => enc(mix32(hashKey(`item:${itemId}`)), 4);
const checksum = (tag: string, nonce: string): string => enc(mix32(hashKey(`${SALT}|${tag}|${nonce}`) ^ 0x5bd1e995), 4);

/** Items a code may unlock: sold digital items (keepsakes and decorations). Never fake doors, physical items, the tip
 *  jar or things granted by something else. */
export const redeemable = (i: CatalogItem): boolean => i.priceCny > 0 && !i.hidden && ['keepsake', 'theme', 'outfit', 'cardBack'].includes(i.kind);

/** Makes a code for `itemId`; `nonce` is 4 symbols from CODE_ALPHABET (random when omitted). */
export function makeCode(itemId: string, nonce?: string): string {
  const item = CATALOG.find((i) => i.id === itemId);
  if (!item || !redeemable(item)) throw new Error(`not a redeemable item: ${itemId}`);
  const n = nonce ?? Array.from({ length: 4 }, () => CODE_ALPHABET[Math.floor(Math.random() * 32)]).join('');
  if (!/^[23456789A-HJ-NP-Z]{4}$/.test(n)) throw new Error(`bad nonce: ${n}`);
  const tag = itemTag(itemId);
  return `RS-${tag}-${n}-${checksum(tag, n)}`;
}

/** Upper case, no spaces or dashes, full-width letters folded; the optional "RS" prefix removed. */
export function normaliseCode(input: string): string {
  const s = input.normalize('NFKC').toUpperCase().replace(/[\s\-_－—·.]/g, '');
  return s.startsWith('RS') && s.length === 14 ? s.slice(2) : s;
}

export type RedeemCheck = { ok: true; itemId: string; code: string } | { ok: false; reason: 'format' | 'checksum' | 'unknown' };

/** Checks a code offline. On success returns the item id and the code in canonical form. */
export function checkCode(input: string): RedeemCheck {
  const s = normaliseCode(input);
  if (!/^[23456789A-HJ-NP-Z]{12}$/.test(s)) return { ok: false, reason: 'format' };
  const tag = s.slice(0, 4), nonce = s.slice(4, 8), chk = s.slice(8, 12);
  if (checksum(tag, nonce) !== chk) return { ok: false, reason: 'checksum' };
  const item = CATALOG.find((i) => redeemable(i) && itemTag(i.id) === tag);
  if (!item) return { ok: false, reason: 'unknown' };
  return { ok: true, itemId: item.id, code: `RS-${tag}-${nonce}-${chk}` };
}

/** Friendly message for a failed check (shown under the 兑换码 field). */
export const REDEEM_ERROR: Record<'format' | 'checksum' | 'unknown', string> = {
  format: '兑换码的格式不太对，应该像 RS-XXXX-XXXX-XXXX 这样（注意没有数字 0 和 1、字母 O 和 I），再核对一下？',
  checksum: '这个兑换码对不上，可能有一两个字抄错了（注意没有数字 0 和 1、字母 O 和 I）。',
  unknown: '这个兑换码对应的东西已经下架了，或者是新版本才有的。',
};
