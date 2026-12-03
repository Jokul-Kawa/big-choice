import { describe, expect, it } from 'vitest';
import { isJobSentence, readCustomSentence } from './customSentence.ts';

describe('isJobSentence', () => {
  it('recognises job-change sentences', () => {
    expect(isJobSentence('要不要跳去大厂，工资多25%但通勤90分钟')).toBe(true);
    expect(isJobSentence('留在国企还是去创业公司')).toBe(true);
    expect(isJobSentence('拿到一个北京offer，涨薪三成')).toBe(true);
  });

  it('does not swallow general non-job life decisions', () => {
    expect(isJobSentence('去上海陪对象还是留在成都？')).toBe(false);
    expect(isJobSentence('要不要花20万环游世界半年')).toBe(false);
    expect(isJobSentence('读博还是直接进研究所')).toBe(false);
  });
});

describe('readCustomSentence', () => {
  it('splits A还是B and detects different city tiers per world', () => {
    const r = readCustomSentence('去上海陪对象还是留在成都，攒了30万？');
    expect(r.worlds.map((w) => w.name)).toEqual(['去上海陪对象', '留在成都']);
    expect(r.worlds[0].tier).toBe(1);
    expect(r.worlds[1].tier).toBe(2);
    expect(r.cityTier).toBe(1);
  });

  it('supports 3-way choices and vs separator', () => {
    const r = readCustomSentence('读博 vs 进研究所 vs 直接做自媒体');
    expect(r.worlds.map((w) => w.name)).toEqual(['读博', '进研究所', '直接做自媒体']);
  });

  it('parses 要不要 binary decisions plus spend and gap hints', () => {
    const r = readCustomSentence('要不要花20万去环游世界，半年没收入，看3年');
    expect(r.worlds.map((w) => w.name)).toEqual(['保持现状', '花20万去环游世界']);
    expect(r.worlds[1].oneOff).toBe(-200000);
    expect(r.worlds[1].startAfter).toBe(6);
    expect(r.worlds[1].outKind).toBe('rest');
    expect(r.horizonYears).toBe(3);
  });

  it('returns safe default options on empty input', () => {
    const r = readCustomSentence('   ');
    expect(r.worlds.map((w) => w.name)).toEqual(['选项一', '选项二']);
  });
});
