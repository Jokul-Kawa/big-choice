// Analysis drawer (manual S2): net-worth fan chart with the player's path, this month's ledger
// and the mood breakdown. Charts have a plain-number alternative in the ledger table.
import { useEffect } from 'react';
import { useGame } from '../../state/game.ts';
import { yen, yenShort, monthLabel } from '../../lib/format.ts';
import { moodPartLabel } from '../../content/copy.ts';
import type { LedgerCategory } from '../../engine/types.ts';

const CAT: Record<LedgerCategory, string> = {
  salary: '工资', bonus: '年终奖', other_income: '其他收入', si_hf: '五险一金', iit: '个税', rent: '房租', living: '生活费', commute: '通勤',
  housing_costs: '住房开支', one_off: '一次性', event: '事件', cash_yield: '存款利息', debt_interest: '欠款利息', severance: '补偿金', tuition: '学费和备考',
  home_price: '房款', loan_draw: '贷款到账', mortgage_interest: '房贷利息', mortgage_principal: '还本金', home_sale: '卖房款',
  transaction: '交易税费', renovation: '装修', moving: '搬家',
};

function Fan({ wi }: { wi: number }) {
  const { ens, paths, clocks, scn } = useGame();
  if (!ens || !scn) return null;
  const month = clocks[wi] ?? 0;
  const b = ens.worlds[wi].bands.lnw;
  const path = paths[wi].result.series.lnw;
  const H = scn.horizonMonths;
  const W = 360, Hh = 170, ml = 48, mr = 10, mt = 10, mb = 22;
  let lo = Infinity, hi = -Infinity;
  for (let t = 0; t <= H; t++) { lo = Math.min(lo, b.p10[t], path[t]); hi = Math.max(hi, b.p90[t], path[t]); }
  if (hi - lo < 1) hi = lo + 1;
  const X = (t: number) => ml + (t / H) * (W - ml - mr);
  const Y = (v: number) => mt + (1 - (v - lo) / (hi - lo)) * (Hh - mt - mb);
  const band = (a: Float64Array, c: Float64Array) => {
    const up = Array.from({ length: H + 1 }, (_, t) => `${X(t)},${Y(c[t])}`);
    const dn = Array.from({ length: H + 1 }, (_, t) => `${X(H - t)},${Y(a[H - t])}`);
    return up.concat(dn).join(' ');
  };
  const reach = paths[wi].result.months.length;
  const line = Array.from({ length: Math.min(reach, month) + 1 }, (_, t) => `${X(t)},${Y(path[t])}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${Hh}`} className="fan" role="img" aria-label={`${scn.options[wi].name} 净资产：500种未来的范围和你的这一条`}>
      <polygon className={`band80 w${wi}`} points={band(b.p10, b.p90)} />
      <polygon className={`band50 w${wi}`} points={band(b.p25, b.p75)} />
      <polyline className="median" points={Array.from({ length: H + 1 }, (_, t) => `${X(t)},${Y(b.p50[t])}`).join(' ')} />
      <polyline className={`mine w${wi}`} points={line} />
      <line className="cursor" x1={X(month)} x2={X(month)} y1={mt} y2={Hh - mb} />
      {[lo, (lo + hi) / 2, hi].map((v) => <text key={v} className="axis" x={ml - 4} y={Y(v) + 3} textAnchor="end">{yenShort(v)}</text>)}
      {Array.from({ length: Math.floor(H / 12) + 1 }, (_, y) => <text key={y} className="axis" x={X(y * 12)} y={Hh - 6} textAnchor="middle">{y}年</text>)}
    </svg>
  );
}

export function AnalysisDrawer({ onClose }: { onClose: () => void }) {
  const { scn, paths, clocks } = useGame();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  if (!scn) return null;
  return (
    <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="数字和图表" onClick={onClose}>
      <div className="sheet wide" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head"><h2>数字和图表</h2><button className="link" onClick={onClose}>关闭</button></div>
        <p className="muted">色带 = 500 种未来里中间 50% / 80% 的净资产范围；实线 = 你正在玩的这一条。</p>
        <div className="drawer-grid">
          {scn.options.map((w, wi) => {
            const month = clocks[wi] ?? 0;
            const rec = month > 0 ? paths[wi].result.months[month - 1] : undefined;
            return (
              <div key={w.id} className="drawer-col">
                <h3>{w.name} <span className="muted">{monthLabel(month, scn!)}</span></h3>
                <Fan wi={wi} />
                {rec ? (
                  <>
                    <table className="ledger">
                      <caption>本月收支 · 合计 {yen(rec.ledger.reduce((s, l) => s + l.amount, 0))}</caption>
                      <tbody>
                        {Object.entries(rec.ledger.reduce<Record<string, number>>((acc, l) => { acc[l.cat] = (acc[l.cat] ?? 0) + l.amount; return acc; }, {}))
                          .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
                          .map(([c, v]) => <tr key={c}><th>{CAT[c as LedgerCategory] ?? c}</th><td className={v < 0 ? 'neg' : 'pos'}>{yen(v)}</td></tr>)}
                      </tbody>
                    </table>
                    <table className="ledger">
                      <caption>心情构成 · 合计 {rec.mood.toFixed(1)}</caption>
                      <tbody>
                        {Object.entries(rec.moodParts.reduce<Record<string, number>>((acc, m) => { acc[m.id] = (acc[m.id] ?? 0) + m.value; return acc; }, {}))
                          .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6).map(([id, v]) => (
                            <tr key={id}><th>{moodPartLabel(id)}</th>
                              <td className={v < 0 ? 'neg' : 'pos'}>{v > 0 ? '+' : ''}{v.toFixed(1)}</td></tr>
                          ))}
                      </tbody>
                    </table>
                  </>
                ) : <p className="muted">按播放后这里会显示每个月的明细。</p>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
