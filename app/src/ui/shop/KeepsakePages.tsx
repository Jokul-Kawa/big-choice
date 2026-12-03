// The four A4 pages of 人生纪念册 as self-contained SVGs (inline attributes only), so the same element is shown on
// screen, printed with window.print() and serialised to a 300 dpi PNG (2480×3508 px) like the poster (posterPng.ts).
import { forwardRef, useId, type ReactNode } from 'react';
import { PAGE_TITLES, type KeepsakeModel, type KsWorld } from './keepsakeModel.ts';
import { EMOJI, KAI, SANS, clip, wrap } from './svgText.ts';

export const PAGE_W = 1240, PAGE_H = 1754; // A4 at 150 units per inch
export const PRINT_W = 2480, PRINT_H = 3508; // A4 at 300 dpi

const PAPER = '#F7F1E6', INK = '#2B2420', MUTED = '#7D6D5D', CARD = '#FFFAF0', STROKE = '#E3D5BE';
const WORLD = ['#117C70', '#C2561A', '#5B4FC4'];
const MOOD = ['', '#4F6389', '#7389B0', '#A9BAD3', '#DCDCCB', '#F5D98A', '#F2B354', '#EA8634'];
const wc = (wi: number) => WORLD[wi % 3];

function Frame({ children, label, page, m, uid }: { children: ReactNode; label: string; page: number; m: KeepsakeModel; uid: string }) {
  const grainId = `ks-grain-${uid}-${page}`;
  return (
    <>
      <defs>
        <pattern id={grainId} width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2.5" r="0.9" fill="#8A6F4D" opacity="0.08" /><circle cx="6.5" cy="7" r="0.7" fill="#8A6F4D" opacity="0.06" />
        </pattern>
      </defs>
      <rect width={PAGE_W} height={PAGE_H} fill={PAPER} />
      <rect width={PAGE_W} height={PAGE_H} fill={`url(#${grainId})`} />
      <rect x={40} y={40} width={PAGE_W - 80} height={PAGE_H - 80} rx={18} fill="none" stroke="#CDBB9C" strokeWidth={2.5} />
      <rect x={54} y={54} width={PAGE_W - 108} height={PAGE_H - 108} rx={12} fill="none" stroke="#CDBB9C" strokeWidth={1} />
      {page > 1 && (
        <>
          <text x={90} y={118} fontSize={22} fill={MUTED} letterSpacing={3}>人生纪念册 · {clip(m.title, 26)}</text>
          <text x={PAGE_W - 90} y={118} fontSize={22} fill={MUTED} textAnchor="end">{page} / 4</text>
          <text x={90} y={210} fontSize={54} fontWeight={800} fill={INK}>{label}</text>
          <rect x={90} y={232} width={120} height={6} rx={3} fill="#D9A441" />
        </>
      )}
      {children}
      <text x={PAGE_W / 2} y={PAGE_H - 88} fontSize={20} fill={MUTED} textAnchor="middle" letterSpacing={2}>{m.footer}</text>
    </>
  );
}

function Lines({ lines, x, y, size, lh = 1.45, anchor, fill = INK, font = SANS, weight }: { lines: string[]; x: number; y: number; size: number; lh?: number; anchor?: 'middle' | 'end'; fill?: string; font?: string; weight?: number }) {
  return <>{lines.map((l, i) => <text key={i} x={x} y={y + i * size * lh} fontSize={size} fill={fill} fontFamily={font} fontWeight={weight} textAnchor={anchor}>{l}</text>)}</>;
}

function Cover({ m }: { m: KeepsakeModel }) {
  const n = m.worlds.length;
  const title = wrap(m.title, 22, 2);
  const sentence = m.sentence ? wrap(`「${m.sentence}」`, 26, 3) : [];
  const step = (PAGE_W - 180) / n;
  const r = n === 3 ? 115 : 135;
  return (
    <>
      <circle cx={PAGE_W / 2} cy={1010} r={520} fill="#F3D9A0" opacity={0.28} />
      <text x={PAGE_W / 2} y={230} fontSize={30} fill={MUTED} textAnchor="middle" letterSpacing={14}>人生沙盘</text>
      <text x={PAGE_W / 2} y={350} fontSize={100} fontWeight={800} fill={INK} textAnchor="middle" letterSpacing={10}>人生纪念册</text>
      <path d={`M${PAGE_W / 2 - 180} 400 H${PAGE_W / 2 - 30} M${PAGE_W / 2 + 30} 400 H${PAGE_W / 2 + 180}`} stroke="#D9A441" strokeWidth={3} />
      <circle cx={PAGE_W / 2} cy={400} r={7} fill="#D9A441" />
      <Lines lines={title} x={PAGE_W / 2} y={500} size={46} weight={700} anchor="middle" />
      <Lines lines={sentence} x={PAGE_W / 2} y={500 + title.length * 66 + 30} size={34} anchor="middle" fill={MUTED} font={KAI} />
      {m.worlds.map((w, i) => {
        const cx = 90 + step * (i + 0.5), cy = 1000;
        return (
          <g key={w.wi}>
            <circle cx={cx} cy={cy} r={r + 14} fill="none" stroke={wc(w.wi)} strokeWidth={2} opacity={0.5} />
            <circle cx={cx} cy={cy} r={r} fill={CARD} stroke={wc(w.wi)} strokeWidth={8} />
            <text x={cx} y={cy + r * 0.36} fontSize={r * 0.95} textAnchor="middle" fontFamily={EMOJI}>{w.icon}</text>
            <text x={cx} y={cy + r + 70} fontSize={34} fontWeight={800} fill={wc(w.wi)} textAnchor="middle">{clip(w.name, n === 3 ? 9 : 13)}</text>
            <text x={cx} y={cy + r + 118} fontSize={32} fill={INK} textAnchor="middle">{clip(w.endingName, n === 3 ? 10 : 14)}</text>
            <text x={cx} y={cy + r + 160} fontSize={22} fill={MUTED} textAnchor="middle">{w.rarityText}结局{w.badLuck ? ' · 倒霉年' : ''}</text>
          </g>
        );
      })}
      <text x={PAGE_W / 2} y={1500} fontSize={32} fill={INK} textAnchor="middle">{m.years} 年 · {n} 个平行世界</text>
      <text x={PAGE_W / 2} y={1550} fontSize={26} fill={MUTED} textAnchor="middle">{m.dateLabel} 推演</text>
    </>
  );
}

function WorldColumn({ w, x, colW }: { w: KsWorld; x: number; colW: number }) {
  const em = (size: number) => (colW - 56) / size;
  const c = wc(w.wi);
  const out: ReactNode[] = [];
  let y = 300;
  out.push(<rect key="card" x={x} y={y} width={colW} height={1330} rx={24} fill={CARD} stroke={STROKE} strokeWidth={2} />);
  out.push(<path key="band" d={`M${x} ${y + 24} Q${x} ${y} ${x + 24} ${y} H${x + colW - 24} Q${x + colW} ${y} ${x + colW} ${y + 24} V${y + 84} H${x} Z`} fill={c} />);
  out.push(<text key="name" x={x + colW / 2} y={y + 56} fontSize={32} fontWeight={800} fill="#FFFFFF" textAnchor="middle">{clip(w.name, em(32))}</text>);
  y += 200;
  out.push(<text key="icon" x={x + colW / 2} y={y} fontSize={90} textAnchor="middle" fontFamily={EMOJI}>{w.icon}</text>);
  y += 70;
  const name = wrap(w.endingName, em(38), 2);
  out.push(<Lines key="en" lines={name} x={x + colW / 2} y={y} size={38} weight={800} anchor="middle" />);
  y += name.length * 54 + 6;
  const line = wrap(w.endingLine, em(26), 3);
  out.push(<Lines key="el" lines={line} x={x + colW / 2} y={y} size={26} anchor="middle" fill={MUTED} font={KAI} />);
  y += line.length * 38 + 40;
  for (const s of w.stats) {
    out.push(<text key={`l${s.label}`} x={x + 28} y={y} fontSize={22} fill={MUTED}>{clip(s.label, em(22))}</text>);
    y += 50;
    out.push(<text key={`v${s.label}`} x={x + 28} y={y} fontSize={40} fontWeight={800} fill={c}>{clip(s.value, em(40))}{s.sub ? <tspan fontSize={22} fill={MUTED} fontWeight={400}>  {s.sub}</tspan> : null}</text>);
    y += 36;
    out.push(<text key={`r${s.label}`} x={x + 28} y={y} fontSize={20} fill={MUTED}>{clip(`100种未来：${s.range}`, em(20))}</text>);
    y += 56;
  }
  out.push(<line key="sep" x1={x + 28} x2={x + colW - 28} y1={y - 16} y2={y - 16} stroke={STROKE} strokeWidth={2} />);
  y += 20;
  for (const [k, t] of [['f', w.futuresLine], ['b', w.betterLine], ['l', w.luckLine]] as const) {
    const ls = wrap(t, em(23), 3);
    out.push(<Lines key={k} lines={ls} x={x + 28} y={y} size={23} />);
    y += ls.length * 34 + 16;
  }
  return <g>{out}</g>;
}

function Worlds({ m }: { m: KeepsakeModel }) {
  const n = m.worlds.length, gap = 30;
  const colW = (PAGE_W - 180 - gap * (n - 1)) / n;
  return <>{m.worlds.map((w, i) => <WorldColumn key={w.wi} w={w} x={90 + i * (colW + gap)} colW={colW} />)}</>;
}

function MapsAndTurns({ m }: { m: KeepsakeModel }) {
  const n = m.worlds.length;
  const top = 290, bottom = PAGE_H - 240;
  const h = (bottom - top) / n;
  return (
    <>
      {m.worlds.map((w, i) => {
        const y0 = top + i * h;
        const rows = Math.ceil(w.moodBands.length / 12);
        const cell = Math.max(12, Math.min(44, Math.floor((h - 100) / rows) - 4));
        const gridW = 12 * (cell + 4);
        const tx = 90 + gridW + 50, tw = PAGE_W - 90 - tx;
        const maxTurns = Math.max(1, Math.floor((h - 70) / 76));
        const turns = w.turns.slice(0, maxTurns);
        const last = w.moodBands.length - 1;
        return (
          <g key={w.wi}>
            <rect x={90} y={y0 + 10} width={10} height={36} rx={5} fill={wc(w.wi)} />
            <text x={112} y={y0 + 40} fontSize={32} fontWeight={800} fill={INK}>{clip(w.name, 14)}<tspan fill={MUTED} fontWeight={400} fontSize={24}>  →  {w.icon} {w.endingName}</tspan></text>
            {w.moodBands.map((b, k) => {
              const cx = 90 + (k % 12) * (cell + 4), cy = y0 + 70 + Math.floor(k / 12) * (cell + 4);
              return (
                <g key={k}>
                  <rect x={cx} y={cy} width={cell} height={cell} rx={cell * 0.18} fill={MOOD[b]} stroke={w.kmMonths.includes(k) ? INK : 'none'} strokeWidth={w.kmMonths.includes(k) ? 2.5 : 0} />
                  {k === last && <text x={cx + cell / 2} y={cy + cell * 0.78} fontSize={cell * 0.8} textAnchor="middle" fontFamily={EMOJI}>{w.icon}</text>}
                </g>
              );
            })}
            {turns.length === 0 && <Lines lines={wrap('这条路上没有特别大的转折，日子是慢慢过出来的。', Math.max(10, Math.floor(tw / 24)), 3)} x={tx} y={y0 + 100} size={24} fill={MUTED} />}
            {turns.map((t, k) => {
              const ty = y0 + 92 + k * 76;
              const what = t.decision && t.picked ? `${t.title} → ${t.auto ? '交给自动选择：' : '你选了'}「${t.picked}」` : t.title;
              return (
                <g key={k}>
                  <circle cx={tx + 10} cy={ty - 8} r={8} fill={t.level === 3 ? '#D9A441' : t.decision ? wc(w.wi) : '#B9A78C'} />
                  <text x={tx + 30} y={ty} fontSize={20} fill={MUTED}>{t.when}  {'●'.repeat(t.level)}{'○'.repeat(3 - t.level)}</text>
                  <text x={tx + 30} y={ty + 32} fontSize={24} fill={INK} fontWeight={t.decision ? 700 : 400}>{clip(what, (tw - 30) / 24)}</text>
                </g>
              );
            })}
            {i < n - 1 && <line x1={90} x2={PAGE_W - 90} y1={y0 + h - 14} y2={y0 + h - 14} stroke={STROKE} strokeWidth={2} strokeDasharray="8 8" />}
          </g>
        );
      })}
      <g transform={`translate(90 ${PAGE_H - 205})`}>
        <text x={0} y={22} fontSize={20} fill={MUTED}>一格一个月，一行一年，颜色是那个月的心情：</text>
        {[1, 2, 3, 4, 5, 6, 7].map((b, k) => <rect key={b} x={470 + k * 34} y={2} width={26} height={26} rx={5} fill={MOOD[b]} />)}
        <text x={460} y={56} fontSize={18} fill={MUTED}>很累</text>
        <text x={470 + 6 * 34 + 26} y={56} fontSize={18} fill={MUTED} textAnchor="end">开心</text>
        <rect x={740} y={2} width={26} height={26} rx={5} fill="none" stroke={INK} strokeWidth={2.5} />
        <text x={776} y={22} fontSize={20} fill={MUTED}>关键时刻</text>
      </g>
    </>
  );
}

function EndingsAndNotes({ m }: { m: KeepsakeModel }) {
  const out: ReactNode[] = [];
  const compact = m.worlds.length >= 3;
  let y = 300;
  for (const w of m.worlds) {
    out.push(<text key={`i${w.wi}`} x={90} y={y + 52} fontSize={compact ? 56 : 64} fontFamily={EMOJI}>{w.icon}</text>);
    out.push(<text key={`n${w.wi}`} x={180} y={y + 22} fontSize={24} fontWeight={700} fill={wc(w.wi)}>{clip(w.name, 30)}</text>);
    out.push(<text key={`e${w.wi}`} x={180} y={y + 60} fontSize={compact ? 32 : 34} fontWeight={800} fill={INK}>{clip(w.endingName, 28)}</text>);
    const why = wrap(w.why ? `为什么是这个结局：${w.why}` : w.endingLine, 38, compact ? 2 : 3);
    out.push(<Lines key={`w${w.wi}`} lines={why} x={180} y={y + 98} size={23} fill={MUTED} />);
    y += (compact ? 104 : 118) + why.length * 34 + (compact ? 10 : 18);
  }
  y += 14;
  const reflBody = m.reflection ? wrap(m.reflection, 40, 3) : [];
  const reflH = m.reflection ? 60 + reflBody.length * 40 : 0;
  const room = PAGE_H - 240 - (m.reflection ? reflH + 36 : 0);
  if (y + 56 < room) {
    out.push(<text key="nh" x={90} y={y} fontSize={34} fontWeight={800} fill={INK}>你在关键时刻写下的话</text>);
    y += 52;
    if (m.notes.length === 0) {
      out.push(<text key="nn" x={90} y={y} fontSize={24} fill={MUTED}>这一局你没在关键时刻留下话。下次可以写一句给未来的自己。</text>);
      y += 46;
    }
    let shown = 0;
    for (const nt of m.notes) {
      const body = wrap(`「${nt.note}」`, 34, 2);
      const need = 34 + body.length * 42 + 16;
      if (y + need > room) break;
      out.push(<circle key={`d${shown}`} cx={100} cy={y - 8} r={9} fill={wc(nt.wi)} />);
      out.push(<text key={`t${shown}`} x={122} y={y} fontSize={20} fill={MUTED}>{nt.when}{nt.moment ? ` · ${nt.moment}` : ''}</text>);
      out.push(<Lines key={`b${shown}`} lines={body} x={122} y={y + 42} size={30} font={KAI} />);
      y += need;
      shown++;
    }
    if (shown < m.notes.length && y + 36 <= room) {
      out.push(<text key="more" x={122} y={y} fontSize={20} fill={MUTED}>……还有 {m.notes.length - shown} 句，写不下了</text>);
      y += 36;
    }
  }
  if (m.reflection) {
    const ry = Math.min(Math.max(y + 12, PAGE_H - 220 - reflH - 20), PAGE_H - 210 - reflH);
    out.push(<rect key="rb" x={90} y={ry} width={PAGE_W - 180} height={reflH} rx={16} fill={CARD} stroke={STROKE} strokeWidth={2} />);
    out.push(<text key="rt" x={120} y={ry + 40} fontSize={22} fill={MUTED}>看完结局后，你写下：</text>);
    out.push(<Lines key="rl" lines={reflBody} x={120} y={ry + 84} size={28} font={KAI} />);
  }
  out.push(<text key="end" x={PAGE_W / 2} y={PAGE_H - 160} fontSize={32} fill={INK} fontFamily={KAI} textAnchor="middle">这只是许多种未来里的一种。真正的那一种，由你来过。</text>);
  return <>{out}</>;
}

export const KeepsakePage = forwardRef<SVGSVGElement, { m: KeepsakeModel; page: number; className?: string }>(function KeepsakePage({ m, page, className }, ref) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${PAGE_W} ${PAGE_H}`} width={PRINT_W} height={PRINT_H} className={className}
      role="img" aria-label={`人生纪念册第${page}页：${PAGE_TITLES[page - 1]}`} fontFamily={SANS}>
      <Frame m={m} page={page} label={PAGE_TITLES[page - 1]} uid={uid}>
        {page === 1 && <Cover m={m} />}
        {page === 2 && <Worlds m={m} />}
        {page === 3 && <MapsAndTurns m={m} />}
        {page === 4 && <EndingsAndNotes m={m} />}
      </Frame>
    </svg>
  );
});
