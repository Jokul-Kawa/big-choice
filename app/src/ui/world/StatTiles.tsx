// The four areas of one world, big and colour-coded (STAT_META): value in plain units, change since
// decision day or recent trend, what moved it this month, and a sparkline of the months played so far.
// Replaces the four thin 0–100 gauges (2026-11-19: players couldn't tell the areas apart or see changes).
import { useState } from 'react';
import type { MonthRecord, RunResult } from '../../engine/sim.ts';
import { DANGER, STAT_META, moodPartLabel, moodWord, type StatKey } from '../../content/copy.ts';
import { shortTitle } from '../../content/diary.ts';
import { yen, yenShort } from '../../lib/format.ts';
import { timeTileLine } from '../../content/situation.ts';
import { StatIcon } from '../shared/Icons.tsx';

const signed = (v: number, f: (x: number) => string) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${f(Math.abs(v))}`;

/** `range` fixes the scale (time, mood, 抗风险) so small wobbles look small; without it the scale fits the data and includes 0. */
function Spark({ values, cls, range }: { values: number[]; cls: string; range?: [number, number] }) {
  if (values.length < 2) return <svg className={`spark ${cls}`} viewBox="0 0 100 24" aria-hidden="true" />;
  let [lo, hi] = range ?? [Math.min(0, ...values), Math.max(0, ...values)];
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${22 - ((v - lo) / (hi - lo)) * 20}`).join(' ');
  const last = pts.split(' ').pop()!.split(',');
  return (
    <svg className={`spark ${cls}`} viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={`0,24 ${pts} 100,24`} className="spark-area" />
      <polyline points={pts} className="spark-line" />
      <circle cx={last[0]} cy={last[1]} r="2.2" className="spark-dot" />
    </svg>
  );
}

/** The biggest single reason for this month's mood, in plain words. */
function moodDriver(rec: MonthRecord): string | null {
  const parts = new Map<string, number>();
  for (const p of rec.moodParts) parts.set(p.id, (parts.get(p.id) ?? 0) + p.value);
  let best: [string, number] | null = null;
  for (const [k, v] of parts) if (!best || Math.abs(v) > Math.abs(best[1])) best = [k, v];
  if (!best || Math.abs(best[1]) < 0.3) return null;
  return `${moodPartLabel(best[0])} ${best[1] > 0 ? '+' : '−'}${Math.abs(best[1]).toFixed(1)}`;
}

/** This month's biggest one-off money item (event, bonus, purchase), if any stands out. */
function moneyDriver(rec: MonthRecord): string | null {
  const regular = new Set(['salary', 'si_hf', 'iit', 'rent', 'living', 'commute', 'cash_yield', 'mortgage_interest', 'mortgage_principal', 'housing_costs']);
  const ev = rec.events.find((e) => e.amount && Math.abs(e.amount) >= 1000);
  if (ev) return `${shortTitle(ev.title)} ${signed(ev.amount!, yenShort)}`;
  let best: { cat: string; amount: number } | null = null;
  for (const l of rec.ledger) if (!regular.has(l.cat) && Math.abs(l.amount) >= 1000 && (!best || Math.abs(l.amount) > Math.abs(best.amount))) best = l;
  if (!best) return null;
  const name = ({ bonus: '年终奖', severance: '补偿金', tuition: '学费', one_off: '一次性', event: '意外', home_price: '买房', home_sale: '卖房', renovation: '装修', moving: '搬家', transaction: '税费', loan_draw: '贷款到账', other_income: '其他收入', debt_interest: '欠款利息' } as Record<string, string>)[best.cat] ?? '其他';
  return `${name} ${signed(best.amount, yenShort)}`;
}

/** Short units for the phone's one-line stat row (D61). */
const SHORT_UNIT: Record<string, string> = { '小时/周': 'h/周', '个月': '个月' };

/** `compact` (phone layout, D61): one row of four small chips (label, value), tap to open the full tiles over the
 *  picture; the month's money change floats up from the 💰 chip instead of over the picture (it collided with the bubble). */
export function StatTiles({ result, clock, housing, compact = false }: { result: RunResult; clock: number; housing: boolean; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const months = result.months;
  const shown = Math.min(clock, months.length);
  const rec = shown > 0 ? months[shown - 1] : null;
  const prev = shown > 3 ? months[shown - 4] : null;
  const s = result.series;
  const upto = (a: Float64Array, from = 0) => Array.from(a.subarray(from, shown + 1));

  // Money: savings (net worth for the housing pack, where a home turns cash into equity) vs decision day.
  const cash0 = housing ? s.lnw[0] : s.cash[0];
  const cashNow = rec ? (housing ? rec.netWorth : rec.cash) : cash0;
  const monthNet = rec ? rec.ledger.reduce((a, l) => a + l.amount, 0) : 0;
  const trend = (k: 'time' | 'mood' | 'security') => {
    if (!rec || !prev) return 0;
    const d = rec.stats[k] - prev.stats[k];
    return d > 2 ? 1 : d < -2 ? -1 : 0;
  };
  const arrow = (t: number) => (t > 0 ? '↗' : t < 0 ? '↘' : '→');

  const tiles: Array<{ k: StatKey; big: string; unit?: string; sub: string; sub2?: string | null; tone: 'up' | 'down' | ''; spark: number[]; range?: [number, number]; low: boolean }> = [
    {
      k: 'wealth', big: yenShort(cashNow), sub: shown ? `比决定那天 ${signed(cashNow - cash0, yenShort)}` : housing ? '决定那天的净资产' : '决定那天的存款',
      sub2: rec ? moneyDriver(rec) ?? `本月 ${signed(monthNet, yen)}` : null,
      tone: cashNow - cash0 > 500 ? 'up' : cashNow - cash0 < -500 ? 'down' : '', spark: upto(housing ? s.lnw : s.cash), low: cashNow < 0,
    },
    {
      k: 'time', big: rec ? `${Math.round(rec.freeHours)}` : '—', unit: rec ? '小时/周' : undefined, sub: rec ? `空闲 ${arrow(trend('time'))}` : '每周空闲',
      sub2: rec ? timeTileLine(rec) : null, // work + commute while working, study hours while studying (D58)
      tone: trend('time') > 0 ? 'up' : trend('time') < 0 ? 'down' : '', spark: upto(s.free, 1), range: [0, 60], low: !!rec && rec.stats.time < DANGER.time,
    },
    {
      k: 'mood', big: rec ? moodWord(rec.mood) : '—', sub: rec ? `心情 ${rec.mood > 0 ? '+' : ''}${rec.mood.toFixed(1)} ${arrow(trend('mood'))}` : '这个月过得怎样',
      sub2: rec ? moodDriver(rec) : null,
      tone: trend('mood') > 0 ? 'up' : trend('mood') < 0 ? 'down' : '', spark: upto(s.mood, 1), range: [-10, 10], low: !!rec && rec.stats.mood < DANGER.mood,
    },
    {
      k: 'security', big: rec ? (rec.runway >= 60 ? '5年+' : rec.runway >= 12 ? `${Math.floor(rec.runway / 12)}年+` : `${rec.runway.toFixed(1)}`) : '—',
      unit: rec && rec.runway < 12 ? '个月' : undefined, sub: rec ? `没收入也能撑 ${arrow(trend('security'))}` : '没收入能撑多久',
      sub2: rec ? `抗风险 ${Math.round(rec.stats.security)}/100` : null,
      tone: trend('security') > 0 ? 'up' : trend('security') < 0 ? 'down' : '', spark: upto(s.security, 1), range: [0, 100], low: !!rec && rec.stats.security < DANGER.security,
    },
  ];

  const full = (
    <div className={`tiles${compact ? ' tiles-pop' : ''}`} onClick={compact ? () => setOpen(false) : undefined}>
      {tiles.map((t) => {
        const m = STAT_META[t.k];
        return (
          <div key={t.k} className={`tile c-${m.css}${t.low ? ' low' : ''}`} title={m.explain}>
            <div className="tile-head"><span className="tile-icon" aria-hidden="true"><StatIcon stat={t.k} size={14} /></span>{m.label}<span className="tile-i" aria-label={m.explain}>?</span></div>
            <div className="tile-big" key={`v-${t.big}`}>{t.big}{t.unit && <small>{t.unit}</small>}</div>
            <div className={`tile-sub ${t.tone}`}>{t.sub}</div>
            {/* always present (empty = an invisible line), so the tiles and the picture below never jump when it fills in */}
            <div className="tile-sub2" key={`m-${shown}`}>{t.sub2 || ''}</div>
            <Spark values={t.spark} cls={m.css} range={t.range} />
          </div>
        );
      })}
      {compact && <button className="tiles-pop-close link" onClick={() => setOpen(false)}>收起 ▴</button>}
    </div>
  );
  if (!compact) return full;
  const prevCash = shown > 1 ? months[shown - 2].cash : s.cash[0];
  const delta = rec ? rec.cash - prevCash : 0;
  return (
    <div className="schips-wrap">
      <button className="schips" aria-expanded={open} onClick={() => setOpen(!open)}
        aria-label={`${tiles.map((t) => `${STAT_META[t.k].label} ${t.big}${t.unit ?? ''}`).join('，')}。点开看详细`}>
        {tiles.map((t) => {
          const m = STAT_META[t.k];
          return (
            <span key={t.k} className={`schip c-${m.css}${t.low ? ' low' : ''}`} aria-hidden="true">
              <span className="schip-l"><StatIcon stat={t.k} size={12} /> {m.label}</span>
              <b className={`schip-v ${t.tone}`}>{t.big}{t.unit && <small>{SHORT_UNIT[t.unit] ?? t.unit}</small>}</b>
            </span>
          );
        })}
        <span className="schip-more" aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {rec && Math.abs(delta) >= 100 && (
        <span key={`pop-${shown}`} className={`schip-pop ${delta > 0 ? 'up' : 'down'}`} aria-hidden="true">
          {delta > 0 ? '+' : '−'}{Math.abs(delta) >= 10000 ? yenShort(Math.abs(delta)) : yen(Math.abs(delta))}
        </span>
      )}
      {open && full}
    </div>
  );
}
