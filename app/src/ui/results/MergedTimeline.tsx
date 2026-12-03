// One shared time axis for every world (manual 5.3 S5 block 3): net worth, mood, free time and
// "how long the savings last", each world's played path in its world colour, key moments (◆) and
// events (○) as markers, the 100-futures range of a focused world as a faint band. Tap or hover a
// month to see every world that month. Hand-written SVG (no chart library).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useGame } from '../../state/game.ts';
import { CONTENT } from '../../content/index.ts';
import { STAT_META, moodWord } from '../../content/copy.ts';
import { monthLabel, yenShort } from '../../lib/format.ts';
import { runwayText, similar } from '../../lib/debrief.ts';
import type { MonthRecord } from '../../engine/sim.ts';
import { eventTitle, kmTextAt, monthSituation } from '../../content/situation.ts';
import { shortTitle } from '../../content/diary.ts';
import { StatIcon } from '../shared/Icons.tsx';

export type ChartArea = 'money' | 'mood' | 'time' | 'safe';
const TABS: { k: ChartArea; stat: keyof typeof STAT_META; label: string }[] = [
  { k: 'money', stat: 'wealth', label: '净资产' },
  { k: 'mood', stat: 'mood', label: '心情' },
  { k: 'time', stat: 'time', label: '每周空闲' },
  { k: 'safe', stat: 'security', label: '存款够花几个月' },
];
const RUNWAY_CAP = 36;
// The viewBox follows the rendered width (1 unit = 1 css px), so labels stay readable on a phone.
const PL = 52, PR = 12, PT = 12, PB = 26;
const MOOD_ZONES = [
  { from: 4, to: 10, word: '很开心' }, { from: 1.5, to: 4, word: '挺不错' }, { from: -1.5, to: 1.5, word: '平平静静' },
  { from: -4, to: -1.5, word: '有点累' }, { from: -10, to: -4, word: '很疲惫' },
];

function niceTicks(lo: number, hi: number, n = 4): number[] {
  const span = hi - lo || 1;
  const raw = span / n;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(v);
  return out;
}

function valueAt(area: ChartArea, lnw: Float64Array, months: MonthRecord[], runway0: number, t: number): number | null {
  if (area === 'money') return lnw[t];
  if (t === 0) return area === 'safe' ? Math.min(runway0, RUNWAY_CAP) : null;
  const m = months[t - 1];
  if (!m) return null;
  return area === 'mood' ? m.mood : area === 'time' ? m.freeHours : Math.min(m.runway, RUNWAY_CAP);
}

function fmtValue(area: ChartArea, v: number): string {
  if (area === 'money') return yenShort(v);
  if (area === 'mood') return moodWord(v);
  if (area === 'time') return `${Math.round(v)}小时`;
  return v >= RUNWAY_CAP ? '3年以上' : runwayText(v);
}

export interface TimelineProps {
  area: ChartArea; setArea: (a: ChartArea) => void;
  cursor: number; setCursor: (t: number) => void;
  focus: number | null; setFocus: (wi: number | null) => void;
  runway0: number[];
}

export function MergedTimeline({ area, setArea, cursor, setCursor, focus, setFocus, runway0 }: TimelineProps) {
  const { scn, ens, paths } = useGame();
  const svgRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [VBW, setVBW] = useState(640);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const fit = () => setVBW(Math.max(280, Math.round(el.clientWidth)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const VBH = VBW < 520 ? 210 : 240;
  const H = scn!.horizonMonths;
  const W = scn!.options.length;

  const series = useMemo(() => paths.map((p, wi) => {
    const arr: (number | null)[] = [];
    for (let t = 0; t <= H; t++) arr.push(valueAt(area, p.result.series.lnw, p.result.months, runway0[wi], t));
    return arr;
  }), [paths, area, H, runway0]);

  const band = useMemo(() => {
    if (focus === null || area === 'safe' || !ens) return null;
    const b = area === 'money' ? ens.worlds[focus].bands.lnw : area === 'mood' ? ens.worlds[focus].bands.mood : ens.worlds[focus].bands.free;
    return { lo: b.p10, hi: b.p90, from: area === 'money' ? 0 : 1 };
  }, [focus, area, ens]);

  const [lo, hi] = useMemo(() => {
    let a = Infinity, b = -Infinity;
    for (const s of series) for (const v of s) if (v !== null) { a = Math.min(a, v); b = Math.max(b, v); }
    if (band) for (let t = band.from; t <= H; t++) { a = Math.min(a, band.lo[t]); b = Math.max(b, band.hi[t]); }
    if (area === 'mood') { a = Math.min(a - 0.5, -2); b = Math.max(b + 0.5, 2); }
    if (area === 'time' || area === 'safe') a = Math.min(a, 0);
    if (area === 'money') { const pad = (b - a) * 0.06 || 1; a -= pad; b += pad; }
    if (area === 'safe') b = Math.max(b, 6);
    return [a, b];
  }, [series, band, area, H]);

  const x = (t: number) => PL + (t / H) * (VBW - PL - PR);
  const y = (v: number) => PT + (1 - (v - lo) / (hi - lo || 1)) * (VBH - PT - PB);
  const pathD = (s: (number | null)[]) => {
    let d = '', pen = false;
    s.forEach((v, t) => { if (v === null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(t).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
    return d;
  };
  const bandD = band ? (() => {
    let d = '';
    for (let t = band.from; t <= H; t++) d += `${t === band.from ? 'M' : 'L'}${x(t).toFixed(1)},${y(band.hi[t]).toFixed(1)}`;
    for (let t = H; t >= band.from; t--) d += `L${x(t).toFixed(1)},${y(band.lo[t]).toFixed(1)}`;
    return d + 'Z';
  })() : '';

  const ticksY = area === 'mood' ? [] : niceTicks(lo, hi);
  const years = Math.floor(H / 12);
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const r = svgRef.current!.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * VBW;
    setCursor(Math.max(0, Math.min(H, Math.round(((vx - PL) / (VBW - PL - PR)) * H))));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { setCursor(Math.max(0, cursor - 1)); e.preventDefault(); }
    if (e.key === 'ArrowRight') { setCursor(Math.min(H, cursor + 1)); e.preventDefault(); }
  };

  const markers = paths.map((p) => {
    const dec = new Set(p.result.applied.filter((a) => a.fromPlayer).map((a) => a.t));
    const ev = new Set(p.result.months.filter((m) => m.events.some((e) => e.kind === 'risk' || e.kind === 'boost' || e.kind === 'warn')).map((m) => m.t));
    return { dec, ev };
  });
  const meta = TABS.find((tb) => tb.k === area)!;

  return (
    <div className="mt">
      <div className="mt-tabs" role="tablist" aria-label="看哪一样">
        {TABS.map((tb) => (
          <button key={tb.k} role="tab" aria-selected={area === tb.k} className={`mt-tab a-${STAT_META[tb.stat].css}${area === tb.k ? ' on' : ''}`} onClick={() => setArea(tb.k)}>
            <StatIcon stat={tb.stat} size={14} />{tb.label}
          </button>
        ))}
      </div>
      <div className="mt-legend">
        {scn!.options.map((w, wi) => (
          <button key={w.id} className={`mt-world w${wi}${focus === wi ? ' on' : ''}${focus !== null && focus !== wi ? ' dim' : ''}`} aria-pressed={focus === wi}
            onClick={() => setFocus(focus === wi ? null : wi)}>
            <i aria-hidden="true" />{w.name}
          </button>
        ))}
        <span className="mt-key" aria-hidden="true"><b>◆</b> 你做的选择 <b>○</b> 发生的事</span>
      </div>
      <div className="mt-chart" ref={boxRef} tabIndex={0} onKeyDown={onKey} aria-label={`${meta.label}随时间的变化，用左右方向键换月份`}>
        <svg ref={svgRef} viewBox={`0 0 ${VBW} ${VBH}`} className="mt-svg" role="img" aria-label={`${scn!.options.map((w) => w.name).join('、')}的${meta.label}`}
          onPointerDown={pick} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) pick(e); }}>
          {area === 'mood' && MOOD_ZONES.filter((z) => z.to > lo && z.from < hi).map((z) => {
            const top = y(Math.min(z.to, hi)), bot = y(Math.max(z.from, lo));
            return (
              <g key={z.word}>
                <line x1={PL} x2={VBW - PR} y1={bot} y2={bot} className="mt-grid" />
                {bot - top > 12 && <text x={PL - 6} y={(top + bot) / 2 + 3} className="mt-axis" textAnchor="end">{z.word}</text>}
              </g>
            );
          })}
          {ticksY.map((v) => (
            <g key={v}>
              <line x1={PL} x2={VBW - PR} y1={y(v)} y2={y(v)} className="mt-grid" />
              <text x={PL - 6} y={y(v) + 3} className="mt-axis" textAnchor="end">{area === 'money' ? yenShort(v) : area === 'safe' && v >= RUNWAY_CAP ? '36+' : Math.round(v)}</text>
            </g>
          ))}
          {Array.from({ length: years + 1 }, (_, i) => i * 12).map((t) => (
            <text key={t} x={x(t)} y={VBH - 8} className="mt-axis" textAnchor={t === 0 ? 'start' : t === H ? 'end' : 'middle'}>{t === 0 ? (VBW < 520 ? '决定日' : '决定那天') : `${t / 12}年`}</text>
          ))}
          {band && <path d={bandD} className={`mt-band w${focus}`} />}
          {series.map((s, wi) => <path key={wi} d={pathD(s)} className={`mt-line w${wi}${focus !== null && focus !== wi ? ' dim' : ''}`} />)}
          {series.map((s, wi) => (
            <g key={`m${wi}`} className={`mt-marks w${wi}${focus !== null && focus !== wi ? ' dim' : ''}`}>
              {[...markers[wi].ev].filter((t) => !markers[wi].dec.has(t)).map((t) => s[t] !== null && <circle key={`e${t}`} cx={x(t)} cy={y(s[t]!)} r={4} className="mt-ev" />)}
              {[...markers[wi].dec].map((t) => s[t] !== null && <rect key={`d${t}`} x={x(t) - 4.5} y={y(s[t]!) - 4.5} width={9} height={9} transform={`rotate(45 ${x(t)} ${y(s[t]!)})`} className="mt-dec" />)}
            </g>
          ))}
          <line x1={x(cursor)} x2={x(cursor)} y1={PT} y2={VBH - PB} className="mt-cursor" />
          {series.map((s, wi) => s[cursor] !== null && <circle key={`c${wi}`} cx={x(cursor)} cy={y(s[cursor]!)} r={5} className={`mt-dot w${wi}`} />)}
        </svg>
      </div>
      {band && <p className="muted mt-note">浅色带：{scn!.options[focus!].name}这个选择的 100 种未来（全交给自动选择）里，中间 80 种落在这个范围。</p>}
      {area === 'safe' && <p className="muted mt-note">{STAT_META.security.explain} 图上最高画到 3 年。</p>}
      <MonthDetail t={cursor} area={area} series={series} W={W} />
    </div>
  );
}

function MonthDetail({ t, area, series, W }: { t: number; area: ChartArea; series: (number | null)[][]; W: number }) {
  const { scn, paths } = useGame();
  return (
    <div className="mt-detail" aria-live="polite">
      <div className="mt-when">{monthLabel(t, scn!)}{t > 0 && <span className="muted">（第 {t} 个月）</span>}</div>
      <ul>
        {Array.from({ length: W }, (_, wi) => {
          const v = series[wi][t];
          const m = t > 0 ? paths[wi].result.months[t - 1] : undefined;
          const dec = paths[wi].result.applied.find((a) => a.t === t && a.fromPlayer);
          const km = dec ? CONTENT.keyMoments[dec.keyMomentId] : undefined;
          // Wording for this world and month (D58), e.g. 有企业来挖人 rather than 猎头来电 for a 公务员.
          const sit = m ? monthSituation(scn!, wi, paths[wi].result.months, t) : undefined;
          const kt = km ? kmTextAt(km, scn!, wi, paths[wi].result.months, t) : undefined;
          const evs = (m?.events ?? []).map((e) => ({ ...e, title: eventTitle(e, sit) })).filter((e) => e.kind !== 'milestone' && !(kt && similar(e.title, kt.title)));
          return (
            <li key={wi} className={`w${wi}`}>
              <span className="mt-wname"><i aria-hidden="true" />{scn!.options[wi].name}</span>
              <b>{v === null ? '—' : fmtValue(area, v)}</b>
              {(evs.length > 0 || km) && (
                <span className="mt-what">
                  {evs.map((e) => e.title).join('、')}
                  {kt && <>{evs.length ? '，' : ''}◆ {shortTitle(kt.title)} → 你选了「{shortTitle(kt.label(dec!.optionId))}」</>}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
