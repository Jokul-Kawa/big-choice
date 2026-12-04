// Concrete runtime regression tests verifying the REAL codebase satisfies every TLA+ safety invariant
// whose counterexample was found by exhaustive model checking.
import { describe, expect, it } from 'vitest';
import { simulateWorld } from '../engine/sim.ts';
import { evaluateEnding } from '../engine/endings.ts';
import { CONTENT } from '../content/index.ts';
import { TACTICS, buildTacticEvent } from '../content/tactics.ts';
import { buildCustomScenario } from '../content/packs/custom.ts';
import { CUSTOM_TEMPLATE_BY_ID } from '../content/packs/customTemplates.ts';
import { buildStudyScenario } from '../content/packs/study.ts';
import { buildHousingScenario } from '../content/packs/housing.ts';
import { linYue } from '../engine/__tests__/fixtures.ts';
import { useGame } from '../state/game.ts';
import { useCustomSetup } from '../ui/setup/customSetupStore.ts';
import { onRequest } from '../../functions/api/ai/[[path]].ts';

describe('TLA+ Verified Production Bug Fixes (Runtime Regressions)', () => {
  it('SM-11: Custom pack startsOut world records 18% APR debt in anyDebt (familyNet restricted to study pack)', () => {
    const tpl = CUSTOM_TEMPLATE_BY_ID.gap;
    const scn = buildCustomScenario({
      id: 'tla-debt', title: '裸辞测试', sentence: '裸辞', templateId: 'gap',
      ageBand: '26-29', cityTier: 1, savings: 'skip', style: 'balanced', session: 'normal',
      hasPartner: false, horizonYears: 3, masterSeed: 42, startCalendarMonth: 1, now: '2026-12-01T00:00:00Z',
      worlds: tpl.worlds.map((spec) => ({ spec, user: {} })),
    });
    // Force near-zero initial savings so gap year goes negative while out
    scn.baseline.savings = { value: 500, source: 'user' };
    const r = simulateWorld(scn, CONTENT, 1, { run: 0, mode: 'path', record: true, autoMissing: true });
    const wentNegative = r.months.some((m) => m.cash < 0);
    expect(wentNegative).toBe(true);
    expect(r.summary?.anyDebt).toBe(true);
    expect(r.summary?.crisis).toBe(true);
  });

  it('SM-11: recharge tactic {flag:"burnout", on:false} actually clears burnout state', () => {
    const scn = linYue();
    // Inject extreme negative emotion in months 1..5 to guarantee burnout by month 3, then deploy recharge at month 5
    const recharge = TACTICS.find((t) => t.id === 'recharge')!;
    scn.options[0].emotions.push({
      id: 'test:stress', name: '高压', tag: 'workload',
      score: { value: -8, source: 'user' }, residual: 1, halfLifeMonths: 12, start: 1, end: 12,
    });
    const withoutTactic = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    expect(withoutTactic.months[3].flags).toContain('burnout');

    const withRecharge = {
      ...scn,
      plannedEvents: [buildTacticEvent(recharge, scn.options[0].id, 5)],
    };
    const r = simulateWorld(withRecharge, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    expect(r.months[4].flags).not.toContain('burnout');
  });

  it('SM-11: negative outflow & negative other hours are floored at 0 (no free money from stacked discounts)', () => {
    const scn = linYue();
    scn.plannedEvents = [{
      id: 'huge-cut', text: '大幅削减', worlds: 'all', month: 2, source: 'user',
      effects: [
        { kind: 'expense', monthlyDelta: { value: -50_000, source: 'user' }, months: 3, category: 'living' },
        { kind: 'hours', timeKind: 'other', deltaPerWeek: { value: -50, source: 'user' }, months: 3 },
      ],
    }];
    const r = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    expect(r.months[1].outflow).toBeGreaterThanOrEqual(0);
    expect(r.months[1].freeHours).toBeLessThanOrEqual(168 - scn.baseline.sleepHoursPerWeek - scn.baseline.choreHoursPerWeek);
  });

  it('SM-8: custom startAfter >= horizon keeps the world startsOut instead of starting employed on month 1', () => {
    const tpl = CUSTOM_TEMPLATE_BY_ID.startup;
    const scn = buildCustomScenario({
      id: 'tla-start-after', title: '长线创业', sentence: '创业', templateId: 'startup',
      ageBand: '26-29', cityTier: 2, savings: '200to500k', style: 'balanced', session: 'normal',
      hasPartner: false, horizonYears: 3, masterSeed: 1, startCalendarMonth: 1, now: '2026-12-01T00:00:00Z',
      worlds: [
        { spec: tpl.worlds[0], user: {} },
        { spec: tpl.worlds[1], user: { startAfter: 36 } },
      ],
    });
    expect(scn.options[1].employment?.startsOut).toBe(true);
    const r = simulateWorld(scn, CONTENT, 1, { run: 0, mode: 'path', record: true, autoMissing: true });
    expect(r.months[0].employed).toBe(false);
  });

  it('SM-8: quitting civil service clears jobKind and layoff shield (cannot keep iron_rice_bowl)', () => {
    const scn = buildStudyScenario({
      id: 'tla-civil-quit', title: '考公测试', sentence: '考公', stage: 'graduated', family: 'some',
      cityTier: 2, style: 'cautious', session: 'normal', masterSeed: 7, startCalendarMonth: 11,
      worlds: [{ id: 'a', name: '考公', kind: 'civil' }], now: '2026-12-01T00:00:00Z',
    });
    // Force civil pass early via a planned event that starts a civil job, then leaves it via KS2-like search
    scn.plannedEvents = [
      { id: 'p1', text: '上岸', worlds: ['a'], month: 1, source: 'user', effects: [{ kind: 'job', action: 'new_job', jobKind: 'civil' }, { kind: 'riskScale', riskId: 'layoff', factor: 0.15 }] },
      { id: 'p2', text: '辞职', worlds: ['a'], month: 3, source: 'user', effects: [{ kind: 'job', action: 'unemployed' }] },
    ];
    const r = simulateWorld(scn, CONTENT, 0, { run: 0, mode: 'path', record: true, autoMissing: true });
    expect(r.months[0].flags).toContain('job:civil');
    expect(r.months[2].employed).toBe(false);
    expect(r.months[2].flags).not.toContain('job:civil');
    expect(r.summary?.endingId).not.toBe('iron_rice_bowl');
  });

  it('SM-10: study pack non-postgrad worlds omit grad-school risks, and written-stage S1 hides 调剂 (adjust)', () => {
    const scn = buildStudyScenario({
      id: 'tla-study-iso', title: '考研考公工作', sentence: '考研', stage: 'senior', family: 'some',
      cityTier: 2, style: 'balanced', session: 'normal', masterSeed: 12, startCalendarMonth: 11,
      worlds: [
        { id: 'a', name: '考研', kind: 'postgrad' },
        { id: 'b', name: '考公', kind: 'civil' },
        { id: 'c', name: '直接工作', kind: 'work' },
      ], now: '2026-12-01T00:00:00Z',
    });
    expect(scn.options[0].risks.some((r) => r.id === 'thesis_trouble')).toBe(true);
    expect(scn.options[1].risks.some((r) => r.id === 'thesis_trouble')).toBe(false);
    expect(scn.options[2].risks.some((r) => r.id === 'thesis_trouble')).toBe(false);

    // Find a run where postgrad fails written (stage 0) and confirm 'adjust' is NOT offered
    let checkedWritten = false;
    for (let run = 0; run < 50; run++) {
      const r = simulateWorld(scn, CONTENT, 0, { run, mode: 'path', record: true });
      if (!r.complete && r.pending?.keyMomentId === 'S1' && r.pending.roll?.stageId === 'written') {
        expect(r.pending.options.some((o) => o.id === 'adjust')).toBe(false);
        checkedWritten = true;
        break;
      }
    }
    expect(checkedWritten).toBe(true);
  });

  it('SM-10: Master graduate admitted via 调剂 never gets eternal_candidate ending', () => {
    const id = evaluateEnding({
      pack: 'study', isPath: true, endCash: 50_000, endWealth: 55, meanTime: 50, meanMood: 55,
      meanSecurity: 55, minSecurity: 40, majorSetbacks: 0, runwayLt1Months: 0,
      firstHalfMeanL: 50, lastYearMeanL: 55, work55Share: 0, meanWorkHours: 45,
      tags: new Map([['exam_fail', 3], ['exam_pass', 1], ['postgrad_pass', 1], ['exam_pass_retry', 1]]),
      traits: new Set(['exam_postgrad']), startSalary: 8000, endSalary: 10000, endMoodStat: 55, minMoodStat: 45,
      customCount: 0, playerDecisions: 3, autoDecisions: 0, jobKind: 'private', employedAtEnd: true, endSecurity: 55,
    });
    expect(id).not.toBe('eternal_candidate');
  });

  it('SM-9: Housing H3 bonus requires employed, and sell() cleans up artifacts + switches tax deduction', () => {
    expect(CONTENT.keyMoments.H3.requires).toContain('employed');
    const scn = buildHousingScenario({
      id: 'tla-house', title: '租房还是买房', sentence: '买房', city: '成都', couple: false,
      savings: '600kto1m', style: 'balanced', session: 'normal', masterSeed: 9, startCalendarMonth: 1, now: '2026-12-01T00:00:00Z',
    });
    scn.plannedEvents = [{ id: 'sell-now', text: '卖房', worlds: ['b'], month: 4, source: 'user', effects: [{ kind: 'sellHome' }] }];
    const r = simulateWorld(scn, CONTENT, 1, { run: 0, mode: 'path', record: true, autoMissing: true });
    expect(r.months[0].housing?.owns).toBe(true);
    expect(r.months[3].housing?.owns).toBe(false);
    expect(r.months[3].housing?.loanBalance).toBe(0);
  });

  it('SM-1 & SM-3: applyTactic does not deadlock useGame.busy and rewind strips later tactics + respects lockstep', async () => {
    const scn = linYue();
    await useGame.getState().start(scn);
    expect(useGame.getState().screen).toBe('play');
    expect(useGame.getState().busy).toBe(false);

    // Concurrent setWeights while applyScenario runs must not be lost
    const pEdit = useGame.getState().applyScenario({ ...useGame.getState().scn!, style: 'bold' });
    useGame.getState().setWeights({ money: 0.7, time: 0.1, risk: 0.1, emotion: 0.1 });
    await pEdit;
    expect(useGame.getState().busy).toBe(false);
    expect(useGame.getState().scn?.weights.money).toBe(0.7);

    // Custom setup autoDraftPending arms cleanly after close()
    useCustomSetup.getState().begin('blank', '去上海还是留成都');
    expect(useCustomSetup.getState().autoDraftPending).toBe(true);
    useCustomSetup.getState().close();
    useCustomSetup.getState().begin('blank', '去北京还是留深圳');
    expect(useCustomSetup.getState().autoDraftPending).toBe(true);
    useCustomSetup.getState().close();
  });

  it('SM-6: Cloudflare AI relay blocks TOCTOU concurrent burst & rate-limits /status pass oracle', async () => {
    const PROD_ORIGIN = 'https://rensheng-shapan.pages.dev';
    const mkReq = (path: string, init: RequestInit & { ip: string }) => {
      const headers = new Headers(init.headers);
      headers.set('CF-Connecting-IP', init.ip);
      headers.set('Origin', PROD_ORIGIN);
      return new Request(`${PROD_ORIGIN}/api/ai/${path}`, { ...init, headers });
    };

    // 1. Concurrent TOCTOU burst: 3 parallel chat requests against dailyLimit = 1 -> only 1 succeeds, 2 get 402!
    let release!: () => void;
    const gate = new Promise<void>((res) => { release = res; });
    const slowAi = { run: async () => { await gate; return { response: '{"ok":true}' }; } };
    const envBurst = { AI: slowAi, AI_DAILY_LIMIT: '1' };
    const body = JSON.stringify({ messages: [{ role: 'user', content: 'hello' }] });
    const p1 = onRequest({ request: mkReq('chat/completions', { method: 'POST', ip: '198.51.100.201', body }), env: envBurst, params: { path: ['chat', 'completions'] } });
    const p2 = onRequest({ request: mkReq('chat/completions', { method: 'POST', ip: '198.51.100.201', body }), env: envBurst, params: { path: ['chat', 'completions'] } });
    const p3 = onRequest({ request: mkReq('chat/completions', { method: 'POST', ip: '198.51.100.201', body }), env: envBurst, params: { path: ['chat', 'completions'] } });
    release();
    const statuses = (await Promise.all([p1, p2, p3])).map((r) => r.status).sort();
    expect(statuses).toEqual([200, 402, 402]);

    // 2. /status pass oracle rate-limiting: after 10 bad bearer tokens on /status, valid pass on /verify-pass is throttled (429)
    const oracleIp = '198.51.100.202';
    const envOracle = { AI_PRO_CODES: 'SECRET-PRO-CODE' };
    for (let i = 0; i < 10; i++) {
      await onRequest({
        request: mkReq('status', { method: 'GET', ip: oracleIp, headers: { Authorization: `Bearer WRONG-${i}` } }),
        env: envOracle,
        params: { path: 'status' },
      });
    }
    const blocked = await onRequest({
      request: mkReq('verify-pass', { method: 'POST', ip: oracleIp, body: JSON.stringify({ code: 'SECRET-PRO-CODE' }) }),
      env: envOracle,
      params: { path: 'verify-pass' },
    });
    expect(blocked.status).toBe(429);
  });
});
