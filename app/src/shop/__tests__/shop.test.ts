// Shop (D55): entitlements, redeem codes, earned-item proof, feedback summary, catalogue rules, keepsake model.
import { describe, expect, it } from 'vitest';
import { CATALOG, ITEM_BY_ID, priceLabel } from '../catalog.ts';
import { CARD_BACK_IDS, OUTFIT_IDS, THEME_IDS } from '../cosmetics.ts';
import { grantTo, ownsIn, parseEntitlements, type Entitlement } from '../entitlements.ts';
import { checkCode, itemTag, makeCode, normaliseCode, redeemable } from '../redeem.ts';
import { decisionHash, makeProof, verifyProof } from '../proof.ts';
import { EMPTY_FEEDBACK, feedbackSummary, parseFeedback } from '../feedback.ts';
import { sampleScenario } from '../../ui/setup/sample.ts';
import { CONTENT } from '../../content/index.ts';
import { runEnsemble, simulatePath } from '../../engine/ensemble.ts';
import type { Decision, Scenario } from '../../engine/types.ts';
import { buildKeepsake, keepsakeTexts } from '../../ui/shop/keepsakeModel.ts';
import { wrap } from '../../ui/shop/svgText.ts';

function play(scn: Scenario, wi: number, run: number, pick: number, note?: string) {
  const decisions: Decision[] = [];
  let r = simulatePath(scn, CONTENT, wi, run, decisions);
  while (r.pending) {
    const p = r.pending;
    decisions.push({ id: `d${decisions.length}-${Math.random()}`, worldId: p.worldId, keyMomentId: p.keyMomentId, occurrence: p.occurrence, t: p.t,
      note: note && decisions.length === 0 ? note : undefined,
      pick: { kind: 'option', optionId: p.options[Math.min(pick, p.options.length - 1)].id } });
    r = simulatePath(scn, CONTENT, wi, run, decisions);
  }
  return { r, decisions };
}

describe('catalogue', () => {
  it('ids are unique, every cosmetic id exists in the cosmetics contract, and every cosmetic is listed', () => {
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(CATALOG.length);
    const valid = { theme: THEME_IDS, outfit: OUTFIT_IDS, cardBack: CARD_BACK_IDS } as Record<string, readonly string[]>;
    for (const i of CATALOG.filter((x) => valid[x.kind])) expect(valid[i.kind], i.id).toContain(i.cosmetic);
    for (const [kind, ids] of Object.entries(valid)) for (const id of ids.filter((x) => x !== 'default')) expect(CATALOG.some((i) => i.kind === kind && i.cosmetic === id), id).toBe(true);
  });
  it('never sells odds, results, options, endings or medals (manual 15.1)', () => {
    const banned = /运气更好|提高概率|更准|多一个选项|解锁结局|买结局|买勋章|限时|抽奖|盲盒/;
    for (const i of CATALOG) expect(`${i.name}${i.blurb}`, i.id).not.toMatch(banned);
    expect(CATALOG.every((i) => ['keepsake', 'theme', 'outfit', 'cardBack', 'physical', 'support', 'badgeFrame', 'soon'].includes(i.kind))).toBe(true);
  });
  it('beta price labels say the planned price and that it is free', () => {
    expect(priceLabel(ITEM_BY_ID.keepsake_book, true)).toBe('正式版 ¥12 · 内测免费');
    expect(priceLabel(ITEM_BY_ID.keepsake_book, false)).toBe('¥12');
    expect(priceLabel(ITEM_BY_ID.medal_pin, true)).toContain('还不能下单');
  });
});

describe('entitlements', () => {
  const now = '2026-11-26T10:00:00.000Z';
  it('grant is idempotent and keeps the first grant', () => {
    let l: Entitlement[] = [];
    l = grantTo(l, 'theme_snow', 'beta', now);
    const same = grantTo(l, 'theme_snow', 'code', '2027-01-01T00:00:00.000Z');
    expect(same).toBe(l);
    expect(l).toEqual([{ itemId: 'theme_snow', source: 'beta', grantedAt: now }]);
    expect(ownsIn(l, 'theme_snow')).toBe(true);
    expect(ownsIn(l, 'theme_neon')).toBe(false);
  });
  it('parse drops malformed entries and duplicates', () => {
    const raw = [
      { itemId: 'a', source: 'beta', grantedAt: now }, { itemId: 'a', source: 'code', grantedAt: now },
      { itemId: 'b', source: 'stolen', grantedAt: now }, { itemId: 3 }, null, 'x', { itemId: 'c', source: 'gift', grantedAt: now },
    ];
    expect(parseEntitlements(raw).map((e) => `${e.itemId}:${e.source}`)).toEqual(['a:beta', 'c:gift']);
    expect(parseEntitlements('nope')).toEqual([]);
    expect(parseEntitlements(JSON.parse(JSON.stringify(parseEntitlements(raw))))).toHaveLength(2);
  });
});

describe('redeem codes', () => {
  it('a generated code checks out offline for its item', () => {
    for (const i of CATALOG.filter(redeemable)) {
      const c = makeCode(i.id, 'AB23');
      expect(c).toMatch(/^RS-[2-9A-HJ-NP-Z]{4}-AB23-[2-9A-HJ-NP-Z]{4}$/);
      expect(checkCode(c)).toEqual({ ok: true, itemId: i.id, code: c });
    }
  });
  it('item tags are unique', () => {
    const tags = CATALOG.filter(redeemable).map((i) => itemTag(i.id));
    expect(new Set(tags).size).toBe(tags.length);
  });
  it('typing variations are accepted; typos and unknown items give a reason', () => {
    const c = makeCode('keepsake_book', 'Q7WX');
    expect(checkCode(c.toLowerCase().replace(/-/g, ' ')).ok).toBe(true);
    expect(checkCode(` ${c.slice(3)} `).ok).toBe(true);
    expect(normaliseCode('ｒｓ-abcd-efgh-jkmn')).toBe('ABCDEFGHJKMN');
    const typo = c.slice(0, -1) + (c.endsWith('Z') ? 'Y' : 'Z');
    expect(checkCode(typo)).toEqual({ ok: false, reason: 'checksum' });
    expect(checkCode('hello')).toEqual({ ok: false, reason: 'format' });
    expect(checkCode('RS-0000-1111-OOOO')).toEqual({ ok: false, reason: 'format' });
  });
  it('fake doors and gifted items have no codes', () => {
    expect(() => makeCode('soon_abroad')).toThrow();
    expect(() => makeCode('tip_frame')).toThrow();
    expect(() => makeCode('medal_pin')).toThrow();
    expect(() => makeCode('tip_milktea')).toThrow();
    expect(() => makeCode('nope')).toThrow();
  });
});

describe('earned-item proof', () => {
  const scn = sampleScenario();
  scn.runs = 60;
  const run = 7;
  const a = play(scn, 1, run, 0, '先试试看');
  const endingId = a.r.summary!.endingId;

  it('replaying the playthrough gives the same ending and the same code', () => {
    const p1 = makeProof(scn, 1, run, a.decisions, endingId);
    const again = play(scn, 1, run, 0); // new decision ids, no notes: same choices
    expect(again.r.summary!.endingId).toBe(endingId);
    const p2 = makeProof(scn, 1, run, again.decisions, again.r.summary!.endingId);
    expect(p2.code).toBe(p1.code);
    expect(p1.code).toMatch(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(verifyProof(scn, CONTENT, p1, again.decisions)).toBe(true);
  });
  it('a different run, world or choice gives a different code or fails verification', () => {
    const p1 = makeProof(scn, 1, run, a.decisions, endingId);
    expect(makeProof(scn, 1, run + 1, a.decisions, endingId).code).not.toBe(p1.code);
    expect(makeProof(scn, 0, run, a.decisions, endingId).code).not.toBe(p1.code);
    expect(verifyProof(scn, CONTENT, { ...p1, endingId: `${endingId}_other` }, a.decisions)).toBe(false);
    expect(verifyProof(scn, CONTENT, { ...p1, code: 'AAAA-AAAA' }, a.decisions)).toBe(false);
    const b = play(scn, 1, run, 1);
    if (decisionHash(b.decisions) !== decisionHash(a.decisions)) expect(verifyProof(scn, CONTENT, p1, b.decisions)).toBe(false);
  });
  it('the decision hash ignores notes and ids', () => {
    const stripped = a.decisions.map((d) => ({ ...d, id: 'x', note: undefined }));
    expect(decisionHash(stripped)).toBe(decisionHash(a.decisions));
  });
});

describe('feedback summary', () => {
  it('plain Chinese with items tried, answers, games finished and wants', () => {
    const fb = parseFeedback({ wtp: { keepsake_book: 'yes', theme_snow: 'maybe', bad: 'perhaps' }, wants: { soon_abroad: true, medal_pin: true, soon_move_city: true }, tips: 2 });
    expect(fb.wtp).toEqual({ keepsake_book: 'yes', theme_snow: 'maybe' });
    const text = feedbackSummary({
      feedback: fb, gamesFinished: 3, endingsFound: 5, endingsTotal: 30,
      entitlements: [
        { itemId: 'keepsake_book', source: 'beta', grantedAt: 'x' }, { itemId: 'theme_snow', source: 'beta', grantedAt: 'x' },
        { itemId: 'tip_frame', source: 'gift', grantedAt: 'x' },
      ],
    });
    expect(text).toContain('玩完的决定：3 个');
    expect(text).toContain('解锁的结局：5/30');
    expect(text).toContain('试用了：人生纪念册、雪夜');
    expect(text).not.toContain('感谢徽章框');
    expect(text).toContain('人生纪念册（¥12）：会');
    expect(text).toContain('雪夜（¥6）：也许，便宜点会');
    expect(text).toContain('想要实物：实体勋章');
    expect(text).toContain('想玩的新决定：出国定居、换城市');
    expect(text).toContain('喝奶茶：2 次');
    expect(text).toContain('「想要」一共点了 3 个');
    expect(text).not.toMatch(/[A-Za-z]{3,}/); // no English
  });
  it('empty feedback still reads fine', () => {
    const text = feedbackSummary({ feedback: EMPTY_FEEDBACK, entitlements: [], gamesFinished: 0, endingsFound: 0, endingsTotal: 30 });
    expect(text).toContain('还没领过');
    expect(parseFeedback(null)).toEqual(EMPTY_FEEDBACK);
    expect(parseFeedback({ tips: Number.NaN }).tips).toBe(0);
    expect(parseFeedback({ tips: Number.POSITIVE_INFINITY }).tips).toBe(0);
  });
});

describe('keepsake book model', () => {
  const scn = sampleScenario();
  scn.runs = 60;
  const ens = runEnsemble(scn, CONTENT);
  const played = [0, 1].map((wi) => ({ run: ens.worlds[wi].typicalRun, ...play(scn, wi, ens.worlds[wi].typicalRun, 0, '给未来的自己') }));
  const paths = played.map((p) => ({ run: p.run, decisions: p.decisions, result: p.r }));

  it('has every world, its ending, life map and the player notes', () => {
    const m = buildKeepsake(scn, ens, paths, scn.weights, { hideAmounts: true, showSentence: true }, '还挺轻松的');
    expect(m.worlds).toHaveLength(2);
    expect(m.worlds[1].endingId).toBe(played[1].r.summary!.endingId);
    expect(m.worlds[0].moodBands).toHaveLength(scn.horizonMonths);
    expect(m.notes.length).toBeGreaterThan(0);
    expect(m.notes[0].note).toBe('给未来的自己');
    expect(m.reflection).toBe('还挺轻松的');
    expect(m.sentence).toBe(scn.sentence);
  });
  it('hide amounts leaves no ¥ figure anywhere in the book', () => {
    const hidden = buildKeepsake(scn, ens, paths, scn.weights, { hideAmounts: true, showSentence: false });
    expect(keepsakeTexts(hidden).join('\n')).not.toContain('¥');
    expect(hidden.sentence).toBeUndefined();
    const shown = buildKeepsake(scn, ens, paths, scn.weights, { hideAmounts: false, showSentence: false });
    expect(keepsakeTexts(shown).join('\n')).toContain('¥');
  });
  it('text wrap respects width and line limits', () => {
    expect(wrap('一二三四五六七八九十', 4)).toEqual(['一二三四', '五六七八', '九十']);
    expect(wrap('一二三四五六七八九十', 4, 2)).toEqual(['一二三四', '五六七…']);
  });
});
