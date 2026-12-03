// "和现在比" (manual 5.3 S5 block 2), redesigned 2026-11-25 as one side-by-side table: a row per area, a column per
// world, so the same number sits at the same place in every column. Each cell: the end value (big), where it started
// and the change. The world that is clearly ahead in a row is marked; the verdict closes the row. Icons, colours and
// meanings from STAT_META.
import type { CSSProperties } from 'react';
import { STAT_META, moodWord } from '../../content/copy.ts';
import { useGame } from '../../state/game.ts';
import { yenShort } from '../../lib/format.ts';
import { areaVerdict, areaWinner, MEANINGFUL, runwayText, type Area, type WorldFacts } from '../../lib/debrief.ts';
import { StatIcon } from '../shared/Icons.tsx';

interface Row { area: Area; stat: keyof typeof STAT_META; title: string; from: string; to: string; start: (f: WorldFacts) => number; end: (f: WorldFacts) => number; fmt: (v: number) => string; delta?: (d: number) => string }

export function VsToday({ facts }: { facts: WorldFacts[] }) {
  const scn = useGame((s) => s.scn)!;
  const years = Math.round(scn.horizonMonths / 12);
  const names = scn.options.map((w) => w.name);
  const rows: Row[] = [
    { area: 'money', stat: 'wealth', title: scn.pack === 'housing' ? '净资产（房子按扣掉税费后能卖的钱算）' : '净资产（存款加公积金）', from: '决定那天', to: `${years}年后`,
      start: (f) => f.lnw0, end: (f) => f.lnwEnd, fmt: yenShort, delta: (d) => `${d >= 0 ? '+' : '−'}${yenShort(Math.abs(d))}` },
    { area: 'time', stat: 'time', title: '每周空闲', from: '第1个月', to: '最后一年平均',
      start: (f) => f.free1, end: (f) => f.freeEnd, fmt: (v) => `${Math.round(v)}小时`, delta: (d) => `${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d))}小时` },
    { area: 'mood', stat: 'mood', title: '心情', from: '第1个月', to: '最后一年平均',
      start: (f) => f.mood1, end: (f) => f.moodEnd, fmt: moodWord },
    { area: 'safe', stat: 'security', title: '存款够花几个月（万一没了收入）', from: '决定那天', to: '最后',
      start: (f) => f.runway0, end: (f) => f.runwayEnd, fmt: runwayText },
  ];
  const n = facts.length;
  return (
    <div className={`vt n${n}`} role="table" aria-label="和现在比" style={{ '--n': n } as CSSProperties}>
      <div className="vt-head" role="row">
        <span className="vt-corner" role="columnheader">方面</span>
        {names.slice(0, n).map((nm, wi) => <span key={wi} className={`vt-col w${wi}`} role="columnheader"><i aria-hidden="true" />{nm}</span>)}
      </div>
      {rows.map((r) => {
        const m = STAT_META[r.stat];
        const win = areaWinner(facts, r.area);
        return (
          <div key={r.area} className={`vt-row a-${m.css}`} role="row">
            <div className="vt-label" role="rowheader">
              <b><StatIcon stat={r.stat} size={15} />{m.label}</b>
              <small>{r.title}</small>
              <small className="vt-span">{r.from} → {r.to}</small>
            </div>
            {facts.map((f, wi) => {
              const a = r.start(f), b = r.end(f);
              const moved = MEANINGFUL[r.area](a, b) && r.fmt(a) !== r.fmt(b);
              const dir = !moved ? 'flat' : b > a ? 'up' : 'down';
              return (
                <div key={wi} className={`vt-cell w${wi}${win === wi ? ' win' : ''}`} role="cell">
                  <span className="vt-cname"><i aria-hidden="true" />{names[wi]}</span>
                  <b className="vt-end">{r.fmt(b)}</b>
                  <span className="vt-change">
                    <span className="vt-from">从 {r.fmt(a)}</span>
                    <span className={`vt-delta ${dir}`}>{dir === 'up' ? '↑' : dir === 'down' ? '↓' : '→'}{r.delta && moved ? ` ${r.delta(b - a)}` : dir === 'flat' ? ' 差不多' : dir === 'up' ? ' 变好了' : ' 变差了'}</span>
                  </span>
                  {win === wi && <span className="vt-win">更好</span>}
                </div>
              );
            })}
            {n > 1 && <p className="vt-verdict">{areaVerdict(facts, names, r.area)}</p>}
          </div>
        );
      })}
      <p className="vt-note">“{STAT_META.security.label}”：{STAT_META.security.explain}</p>
    </div>
  );
}
