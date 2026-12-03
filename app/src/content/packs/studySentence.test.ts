import { describe, expect, it } from 'vitest';
import { readStudySentence } from './studySentence.ts';

describe('readStudySentence', () => {
  it.each([
    ['大三，考研还是考公还是直接工作？', true, ['postgrad', 'civil', 'work'], 'junior'],
    ['考研还是直接工作，大四了', true, ['postgrad', 'work'], 'senior'],
    ['要不要考公', true, ['postgrad', 'civil', 'work'], undefined],
    ['应届生要不要考公', true, ['postgrad', 'civil', 'work'], 'senior'],
    ['毕业两年了，想考编还是继续工作', true, ['civil', 'work'], 'graduated'],
    ['要不要跳去大厂，工资多25%', false, ['postgrad', 'civil', 'work'], undefined],
    ['在大厂干了3年，想去考公务员', false, ['postgrad', 'civil', 'work'], undefined],
  ])('%s', (s, isStudy, kinds, stage) => {
    const r = readStudySentence(s);
    expect(r.isStudy).toBe(isStudy);
    expect(r.kinds).toEqual(kinds);
    expect(r.stage?.value).toBe(stage);
  });
  it('keeps only stated facts, each with its quote', () => {
    const r = readStudySentence('成都大四，家里条件一般，考研还是工作');
    expect(r.stage).toEqual({ value: 'senior', quote: '大四' });
    expect(r.family).toEqual({ value: 'none', quote: '家里条件一般' });
    expect(r.cityTier).toBe(2);
  });
  it('handles Arabic digits for years and explicit family phrases', () => {
    expect(readStudySentence('工作2年想考研，家里不给钱').stage?.value).toBe('graduated');
    expect(readStudySentence('工作2年想考研，家里不给钱').family?.value).toBe('none');
    expect(readStudySentence('大二考研，家里有点钱').stage?.value).toBe('junior');
    expect(readStudySentence('大二考研，家里有点钱').family?.value).toBe('yes');
  });
});
