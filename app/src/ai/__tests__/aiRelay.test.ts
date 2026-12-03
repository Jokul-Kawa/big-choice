import { describe, expect, it } from 'vitest';
import { onRequest } from '../../../functions/api/ai/[[path]].ts';

const PROD_ORIGIN = 'https://rensheng-shapan.pages.dev';

function req(path: string, init: RequestInit & { ip?: string; origin?: string | null } = {}) {
  const headers = new Headers(init.headers);
  if (init.ip) headers.set('CF-Connecting-IP', init.ip);
  if (init.origin !== null) headers.set('Origin', init.origin ?? PROD_ORIGIN);
  return new Request(`${PROD_ORIGIN}/api/ai/${path}`, { ...init, headers });
}

describe('Cloudflare AI relay security & quota guards', () => {
  it('blocks POST without Origin/Sec-Fetch-Site and blocks localhost Origin in production', async () => {
    const noOrigin = await onRequest({
      request: req('chat/completions', { method: 'POST', origin: null, body: '{}' }),
      env: {},
      params: { path: ['chat', 'completions'] },
    });
    expect(noOrigin.status).toBe(403);

    const localOrigin = await onRequest({
      request: req('chat/completions', { method: 'POST', origin: 'http://localhost:5173', body: '{}' }),
      env: {},
      params: { path: ['chat', 'completions'] },
    });
    expect(localOrigin.status).toBe(403);

    const statusGet = await onRequest({
      request: req('status', { method: 'GET', origin: null }),
      env: {},
      params: { path: 'status' },
    });
    expect(statusGet.status).toBe(200);
  });

  it('rate-limits brute-force attempts on POST /verify-pass', async () => {
    const ip = '198.51.100.77';
    const env = { AI_PRO_CODES: 'VIP2026-ALPHA' };
    for (let i = 0; i < 10; i++) {
      const r = await onRequest({
        request: req('verify-pass', { method: 'POST', ip, body: JSON.stringify({ code: `WRONG${i}` }) }),
        env,
        params: { path: 'verify-pass' },
      });
      expect(r.status).toBe(401);
    }
    const blocked = await onRequest({
      request: req('verify-pass', { method: 'POST', ip, body: JSON.stringify({ code: 'VIP2026-ALPHA' }) }),
      env,
      params: { path: 'verify-pass' },
    });
    expect(blocked.status).toBe(429);
  });

  it('does not burn a free trial when upstream Workers AI fails (502), and separates static pass buckets', async () => {
    const ip = '198.51.100.88';
    const failingAi = { run: async () => { throw new Error('busy'); } };
    const payload = JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] });

    const failRes = await onRequest({
      request: req('chat/completions', { method: 'POST', ip, body: payload }),
      env: { AI: failingAi, AI_DAILY_LIMIT: '1' },
      params: { path: ['chat', 'completions'] },
    });
    expect(failRes.status).toBe(502);

    const okAi = { run: async () => ({ response: '{"ok":true}' }) };
    const okRes = await onRequest({
      request: req('chat/completions', { method: 'POST', ip, body: payload }),
      env: { AI: okAi, AI_DAILY_LIMIT: '1' },
      params: { path: ['chat', 'completions'] },
    });
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('X-RateLimit-Remaining')).toBe('0');

    // Two static codes sharing the same first 8 characters get independent daily buckets
    const envPro = { AI: okAi, AI_PRO_CODES: 'VIP20260001,VIP20260002', AI_PRO_DAILY_LIMIT: '10' };
    const r1 = await onRequest({
      request: req('chat/completions', { method: 'POST', ip, headers: { Authorization: 'Bearer VIP20260001' }, body: payload }),
      env: envPro,
      params: { path: ['chat', 'completions'] },
    });
    const r2 = await onRequest({
      request: req('chat/completions', { method: 'POST', ip, headers: { Authorization: 'Bearer VIP20260002' }, body: payload }),
      env: envPro,
      params: { path: ['chat', 'completions'] },
    });
    expect(r1.headers.get('X-RateLimit-Remaining')).toBe('9');
    expect(r2.headers.get('X-RateLimit-Remaining')).toBe('9');
  });

  it('verifies 12-hex and legacy 8-hex HMAC pass codes, and rejects tampered or expired codes', async () => {
    const secret = 'test-pro-secret-2026';
    const ip = '198.51.100.99';
    const sign = async (payload: string, len: number) => {
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
      return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, len).toUpperCase();
    };

    const code12 = `RSAI-PERM-VIP12-${await sign('RSAI-PERM-VIP12', 12)}`;
    const code8 = `RSAI-PERM-OLD08-${await sign('RSAI-PERM-OLD08', 8)}`;
    const expired = `RSAI-20200101-EXP01-${await sign('RSAI-20200101-EXP01', 12)}`;
    const tampered = `RSAI-PERM-VIP12-${'0'.repeat(12)}`;

    const env = { AI_PRO_SECRET: secret, AI_PRO_DAILY_LIMIT: '50' };

    const res12 = await onRequest({
      request: req('verify-pass', { method: 'POST', ip, body: JSON.stringify({ code: code12 }) }),
      env,
      params: { path: 'verify-pass' },
    });
    expect(res12.status).toBe(200);
    expect((await res12.json() as { ok: boolean; expiresAt: string })).toMatchObject({ ok: true, expiresAt: '长期有效' });

    const res8 = await onRequest({
      request: req('verify-pass', { method: 'POST', ip, body: JSON.stringify({ code: code8 }) }),
      env,
      params: { path: 'verify-pass' },
    });
    expect(res8.status).toBe(200);

    const resExp = await onRequest({
      request: req('verify-pass', { method: 'POST', ip, body: JSON.stringify({ code: expired }) }),
      env,
      params: { path: 'verify-pass' },
    });
    expect(resExp.status).toBe(401);

    const resBad = await onRequest({
      request: req('verify-pass', { method: 'POST', ip, body: JSON.stringify({ code: tampered }) }),
      env,
      params: { path: 'verify-pass' },
    });
    expect(resBad.status).toBe(401);
  });
});
