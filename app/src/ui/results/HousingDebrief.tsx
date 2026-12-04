// Housing debrief (manual 5.2 Journey C, 6.14): where the 10-year difference between renting and
// buying comes from, as an exact waterfall, plus the 100-futures range. SVG, no chart library.
import { useMemo } from 'react';
import { useGame } from '../../state/game.ts';
import { debrief, DEBRIEF_LABEL, DEBRIEF_ORDER } from '../../lib/housingDebrief.ts';
import { yenShort } from '../../lib/format.ts';

const W = 360, ROW = 30, LABEL = 118, PAD_R = 62, TOP = 6;

export function HousingDebrief() {
  const { scn, ens, paths } = useGame();
  const data = useMemo(() => {
    if (!scn || !ens || paths.length < 2) return null;
    const rentWi = scn.options.findIndex((w) => w.housing?.mode === 'rent');
    const buyWi = scn.options.findIndex((w) => w.housing?.mode === 'own');
    if (rentWi < 0 || buyWi < 0) return null;
    const a = paths[rentWi].result, b = paths[buyWi].result;
    const d = debrief({ months: a.months, lnw0: a.series.lnw[0] }, { months: b.months, lnw0: b.series.lnw[0] });
    const ra = ens.worlds[rentWi].summaries, rb = ens.worlds[buyWi].summaries;
    let ahead = 0;
    for (let i = 0; i < ra.length; i++) if (rb[i].endLnw > ra[i].endLnw) ahead++; // same luck in both worlds (CRN)
    return { d, rentWi, buyWi, ahead: Math.round((100 * ahead) / ra.length) };
  }, [scn, ens, paths]);
  if (!scn || !ens || !data) return null;
  const { d, rentWi, buyWi, ahead } = data;
  const H = scn.horizonMonths;
  const years = Math.round(H / 12);
  const nameA = scn.options[rentWi].name, nameB = scn.options[buyWi].name;

  // waterfall geometry: running total from 0, one row per part, then the total
  const rows = DEBRIEF_ORDER.map((k) => ({ k, v: d.parts[k] })).filter((r) => Math.abs(r.v) >= 1);
  const bars: Array<(typeof rows)[number] & { from: number; to: number }> = [];
  for (const r of rows) {
    const from = bars.length ? bars[bars.length - 1].to : 0;
    bars.push({ ...r, from, to: from + r.v });
  }
  const ext = [0, d.total, ...bars.flatMap((b) => [b.from, b.to])];
  const lo = Math.min(...ext), hi = Math.max(...ext);
  const span = Math.max(hi - lo, 1);
  const X = (v: number) => LABEL + ((v - lo) / span) * (W - LABEL - PAD_R);
  const height = TOP + (bars.length + 1) * ROW + 4;
  const band = (wi: number) => ens.worlds[wi].bands.lnw;

  return (
    <section className="panel debrief">
      <h2>{years}年算总账</h2>
      <p>
        你玩的这两条路上，{years}年后<b>{nameB}</b>比<b>{nameA}</b>的变现净资产
        {d.total >= 0 ? '多' : '少'} <b className={d.total >= 0 ? 'pos' : 'neg'}>{yenShort(Math.abs(d.total))}</b>。拆开看：
      </p>
      <svg viewBox={`0 0 ${W} ${height}`} className="waterfall" role="img"
        aria-label={`瀑布图：${rows.map((r) => `${DEBRIEF_LABEL[r.k].split(' ')[0]} ${r.v >= 0 ? '+' : '−'}${yenShort(Math.abs(r.v))}`).join('，')}，合计 ${yenShort(d.total)}`}>
        <line x1={X(0)} x2={X(0)} y1={TOP - 4} y2={height} className="wf-zero" />
        {bars.map((b, i) => {
          const y = TOP + i * ROW;
          const x0 = X(Math.min(b.from, b.to)), x1 = X(Math.max(b.from, b.to));
          return (
            <g key={b.k}>
              <text x={0} y={y + ROW / 2 + 4} className="wf-label">{DEBRIEF_LABEL[b.k].split(' ')[0].replace(/\(.*\)/, '')}</text>
              <rect x={x0} y={y + 5} width={Math.max(x1 - x0, 1.5)} height={ROW - 10} rx={3} className={b.v >= 0 ? 'wf-up' : 'wf-down'} />
              {i < bars.length - 1 && <line x1={X(b.to)} x2={X(b.to)} y1={y + ROW - 5} y2={y + ROW + 5} className="wf-link" />}
              <text x={W} y={y + ROW / 2 + 4} className={`wf-val ${b.v >= 0 ? 'pos' : 'neg'}`} textAnchor="end">{b.v >= 0 ? '+' : '−'}{yenShort(Math.abs(b.v))}</text>
            </g>
          );
        })}
        {(() => {
          const y = TOP + bars.length * ROW;
          const x0 = X(Math.min(0, d.total)), x1 = X(Math.max(0, d.total));
          return (
            <g>
              <text x={0} y={y + ROW / 2 + 4} className="wf-label wf-total-l">合计</text>
              <rect x={x0} y={y + 4} width={Math.max(x1 - x0, 1.5)} height={ROW - 8} rx={3} className={d.total >= 0 ? 'wf-total w1' : 'wf-total w0'} />
              <text x={W} y={y + ROW / 2 + 4} className="wf-val wf-total-v" textAnchor="end">{d.total >= 0 ? '+' : '−'}{yenShort(Math.abs(d.total))}</text>
            </g>
          );
        })()}
      </svg>
      <p className="muted">绿色帮了{nameB}，红色帮了{nameA}。"房价涨跌"按买入价和{years}年后的市价算；还在手里的房子按卖掉要付3%税费算（计入交易税费）。"其他"是工资个税、生活费、你做的选择和意外事件的差别。</p>
      <p>
        换成 500 种运气：100 种未来里有 <b>{ahead}</b> 种是{nameB}的净资产更多。
        {years}年后净资产（坏运气 / 一般 / 好运气）：{nameA} {yenShort(band(rentWi).p10[H])} / <b>{yenShort(band(rentWi).p50[H])}</b> / {yenShort(band(rentWi).p90[H])}，
        {nameB} {yenShort(band(buyWi).p10[H])} / <b>{yenShort(band(buyWi).p50[H])}</b> / {yenShort(band(buyWi).p90[H])}。
      </p>
      <p className="muted">房价走势目前按估算算的：每年跌 6% 到涨 3%，常见按微跌 1% 算（参考统计局 2026 年二手房走势）。觉得不对？点上面「改真实情况重新算」或回到沙盘点右上角「⚙ 调整 → 填真实情况」改「每年房价涨跌」。</p>
    </section>
  );
}
