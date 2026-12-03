// Redeem-code generator for the shop (D55, manual 15.3). Codes are checked offline in the game (src/shop/redeem.ts).
// Usage (in app/):  node scripts/make-code.ts <itemId> [count]
//                   node scripts/make-code.ts --list            (items that can have codes)
//                   node scripts/make-code.ts --check RS-XXXX-XXXX-XXXX
// Node 24 runs this .ts file directly. Keep a list of the codes you hand out: the game cannot tell whether a code
// was used on another device (no server), so each code is effectively reusable.
import { randomBytes } from 'node:crypto';
import { CATALOG } from '../src/shop/catalog.ts';
import { CODE_ALPHABET, checkCode, makeCode, redeemable } from '../src/shop/redeem.ts';

function randomNonce(): string {
  const b = randomBytes(4);
  return `${CODE_ALPHABET[b[0] & 31]}${CODE_ALPHABET[b[1] & 31]}${CODE_ALPHABET[b[2] & 31]}${CODE_ALPHABET[b[3] & 31]}`;
}

const [arg, n] = process.argv.slice(2);
if (!arg || arg === '--list') {
  for (const i of CATALOG.filter(redeemable)) console.log(`${i.id.padEnd(18)} ${i.name}  (¥${i.priceCny})`);
  if (!arg) console.log('\nusage: node scripts/make-code.ts <itemId> [count] | --list | --check <code>');
} else if (arg === '--check') {
  console.log(checkCode(n ?? ''));
} else {
  const count = Math.max(1, Math.min(500, Number(n ?? 1) || 1));
  const seen = new Set<string>();
  while (seen.size < count) {
    const code = makeCode(arg, randomNonce());
    if (!seen.has(code)) { seen.add(code); console.log(code); }
  }
}
