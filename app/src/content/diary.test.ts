import { describe, expect, it } from 'vitest';
import { shortTitle } from './diary.ts';
import { buildStory } from '../ui/play/story.ts';
import { simulateWorld } from '../engine/sim.ts';
import { CONTENT } from './index.ts';
import { sampleScenario } from '../ui/setup/sample.ts';

describe('diary', () => {
  it('shortTitle drops only multi-word English glosses, preserving single English words', () => {
    expect(shortTitle('升职机会 Promotion offer')).toBe('升职机会');
    expect(shortTitle("另一半去外地 Partner's job moves cities")).toBe('另一半去外地');
    expect(shortTitle('净资产 +¥10万')).toBe('净资产 +¥10万');
    expect(shortTitle('学 Python')).toBe('学 Python');
  });
  it('a 5-year story never repeats a line within 4 entries and has something most quarters', () => {
    const scn = sampleScenario();
    for (let wi = 0; wi < scn.options.length; wi++) {
      const r = simulateWorld(scn, CONTENT, wi, { run: 7, mode: 'path', record: true, autoMissing: true });
      const lines = buildStory(r.months, r.applied, wi).map((l, i) => l && { i, text: l.text }).filter((x) => x !== null);
      for (let k = 1; k < lines.length; k++) for (let j = Math.max(0, k - 4); j < k; j++) expect(lines[k].text, `${lines[j].i}→${lines[k].i}`).not.toBe(lines[j].text);
      expect(lines.length).toBeGreaterThan(12);
    }
  });
});

describe('key-moment cards', () => {
  it('every option says in plain words what it does', () => {
    for (const km of Object.values(CONTENT.keyMoments)) for (const o of km.options) expect(o.hint, `${km.id}.${o.id}`).toBeTruthy();
  });
});
