#!/usr/bin/env node
// Offline generator for cryptographically signed 「AI 畅玩卡」 unlock codes (`RSAI-<EXP>-<TAG>-<SIG12>`).
// Matches HMAC-SHA256 verification in `app/functions/api/ai/[[path]].ts` using Cloudflare secret `AI_PRO_SECRET`.
//
// Usage:
//   AI_PRO_SECRET="your-secret" node scripts/make-ai-pass.mjs [days|perm] [count]
// Examples:
//   AI_PRO_SECRET="my-secret" node scripts/make-ai-pass.mjs 30 5     # 5 codes valid for 30 days
//   AI_PRO_SECRET="my-secret" node scripts/make-ai-pass.mjs perm 1   # 1 permanent VIP code
import { createHmac, randomBytes } from 'node:crypto';

const secret = (process.env.AI_PRO_SECRET || '').trim();
if (!secret) {
  console.error('请先设置环境变量 AI_PRO_SECRET（需与 Cloudflare Pages 后台配置的 AI_PRO_SECRET 一致）。');
  process.exit(1);
}

const arg = (process.argv[2] || '30').toLowerCase();
const count = Math.min(100, Math.max(1, Number(process.argv[3] || 1) || 1));

let exp = 'PERM';
if (arg !== 'perm') {
  const days = Math.max(1, Number(arg) || 30);
  const d = new Date(Date.now() + days * 86_400_000);
  exp = d.toISOString().slice(0, 10).replace(/-/g, '');
}

const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const randTag = () => Array.from(randomBytes(6), (b) => ALPHA[b % ALPHA.length]).join('');

for (let i = 0; i < count; i++) {
  const tag = randTag();
  const base = `RSAI-${exp}-${tag}`;
  const sig = createHmac('sha256', secret).update(base).digest('hex').slice(0, 12).toUpperCase();
  console.log(`${base}-${sig}`);
}
