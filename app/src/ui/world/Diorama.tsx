// Isometric miniature world (manual 9.1–9.2). Every visual maps to an engine number.
import { memo } from 'react';
import { clamp } from '../../engine/math.ts';
import type { World } from '../../engine/types.ts';
import type { MonthRecord } from '../../engine/sim.ts';
import type { GuessObject } from '../../content/copy.ts';

import { P, officeSpot, personAt, type Pt } from './geometry.ts';
import { avatarUrl, useCharacter } from './characters.ts';
import { useCosmetics } from '../../shop/cosmetics.ts';
import { themeOf } from './themes.ts';
const pts = (a: Pt[]) => a.map((p) => p.join(',')).join(' ');
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (c1: string, c2: string, t: number) => {
  const a = hex(c1), b = hex(c2);
  return 'rgb(' + a.map((x, i) => Math.round(lerp(x, b[i], t))).join(',') + ')';
};

function Box({ u, v, s, h, cls }: { u: number; v: number; s: number; h: number; cls: string }) {
  const B = P(u + s / 2, v - s / 2), C = P(u + s / 2, v + s / 2), D = P(u - s / 2, v + s / 2);
  const A2 = P(u - s / 2, v - s / 2, h), B2 = P(u + s / 2, v - s / 2, h), C2 = P(u + s / 2, v + s / 2, h), D2 = P(u - s / 2, v + s / 2, h);
  return (
    <>
      <polygon className={`${cls}-l`} points={pts([D, C, C2, D2])} />
      <polygon className={`${cls}-r`} points={pts([C, B, B2, C2])} />
      <polygon className={`${cls}-t`} points={pts([A2, B2, C2, D2])} />
    </>
  );
}

function faceQuad(u: number, v: number, s: number, side: 'l' | 'r', f1: number, f2: number, h1: number, h2: number): string {
  const Q = side === 'r' ? (f: number, h: number) => P(u + s / 2, v + s / 2 - f * s, h) : (f: number, h: number) => P(u - s / 2 + f * s, v + s / 2, h);
  return pts([Q(f1, h1), Q(f2, h1), Q(f2, h2), Q(f1, h2)]);
}

const TREES: Pt[] = [[0.08, 0.2], [0.3, 0.08], [0.62, 0.92], [0.9, 0.86], [0.14, 0.9], [0.95, 0.12]];

function Tree({ u, v, season, snow = false }: { u: number; v: number; season: string; snow?: boolean }) {
  const [x, y] = P(u, v);
  return (
    <g className={`tree-g s-${season}`}>
      <rect className="trunk" x={x - 1.5} y={y - 10} width={3} height={10} />
      <circle className="tree" cx={x} cy={y - 18} r={9} />
      <circle className="tree-hi" cx={x - 3} cy={y - 21} r={4} />
      {(season === 'winter' || snow) && <ellipse className="snowcap" cx={x} cy={y - 25} rx={7} ry={3} />}
    </g>
  );
}

function Cloud({ x, y, sc, dark }: { x: number; y: number; sc: number; dark?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${sc})`} className={`cloud${dark ? ' dark' : ''}`}>
      <circle cx={0} cy={8} r={11} /><circle cx={15} cy={0} r={15} /><circle cx={31} cy={8} r={11} />
      <rect x={0} y={6} width={31} height={13} rx={6.5} />
    </g>
  );
}

function Weather({ mood, burnout }: { mood: number; burnout: boolean }) {
  if (mood > 2 && !burnout) return null;
  if (mood >= -2 && !burnout) return <><Cloud x={60} y={34} sc={1} /><Cloud x={230} y={22} sc={0.8} /></>;
  const storm = mood < -5;
  return (
    <>
      <Cloud x={70} y={30} sc={1.25} dark /><Cloud x={240} y={20} sc={1.05} dark /><Cloud x={160} y={44} sc={0.9} dark />
      <g>{Array.from({ length: storm ? 28 : 18 }, (_, i) => {
        const x = 50 + i * (storm ? 11 : 16), y = 62 + (i % 3) * 10;
        return <line key={i} className="rain" style={{ animationDelay: `${(i % 5) * 0.13}s` }} x1={x} y1={y} x2={x - 5} y2={y + 12} />;
      })}</g>
      {storm && <polyline className="bolt" points="300,60 290,82 300,82 288,108" />}
    </>
  );
}

function Coins({ cash }: { cash: number }) {
  const n = cash <= 0 ? 0 : clamp(Math.round((Math.log10(Math.max(cash, 1)) - 3) * 6), 0, 28);
  const stacks: Pt[] = [[0.36, 0.8], [0.44, 0.8], [0.36, 0.88], [0.44, 0.88]];
  const out = [];
  let left = n;
  for (let k = 0; k < stacks.length && left > 0; k++) {
    const c = Math.min(7, left); left -= c;
    const [x, y] = P(stacks[k][0], stacks[k][1]);
    for (let i = 0; i < c; i++) {
      const yy = y - i * 4;
      out.push(<g key={`${k}-${i}`}><rect className="coin-edge" x={x - 8} y={yy - 1} width={16} height={4} /><ellipse className="coin-edge" cx={x} cy={yy + 3} rx={8} ry={4} /><ellipse className="coin" cx={x} cy={yy - 1} rx={8} ry={4} /></g>);
    }
  }
  return <g className={cash < 0 ? 'coins debt' : 'coins'}>{out}</g>;
}

/** Unified 3D-CG circular portrait token + sleek pawn marker for the 2D SVG fallback. */
function Person({ x, y, mood, suitcase, burnout }: { x: number; y: number; mood: number; suitcase: boolean; burnout: boolean }) {
  const charId = useCharacter((s) => s.id);
  const face = mood > 4 ? 'joy' : mood > 1 ? 'smile' : mood >= -1 ? 'flat' : mood >= -4 ? 'sad' : 'cry';
  const ring = { joy: '#FBBF24', smile: '#5EEAD4', flat: '#94A3B8', sad: '#60A5FA', cry: '#3B82F6' }[face];
  const clipId = `dio-av-${charId}-${Math.round(x)}-${Math.round(y)}`;
  return (
    <g transform={`translate(${x} ${y})`} className={`person face-${face}`}>
      <ellipse className="p-shadow" cx={0} cy={1} rx={9} ry={3.2} />
      <path d="M-5.5 0 L-3 -13 L3 -13 L5.5 0 Z" fill="#1B2436" stroke="rgba(255,255,255,0.22)" strokeWidth={0.7} />
      <g transform="translate(0 -25)">
        <defs><clipPath id={clipId}><circle cx={0} cy={0} r={11.5} /></clipPath></defs>
        <circle r={13} fill={ring} opacity={0.28} />
        <circle r={11.8} fill="#0D1322" stroke={ring} strokeWidth={1.6} />
        <image href={avatarUrl(charId)} x={-12} y={-12} width={24} height={24} preserveAspectRatio="xMidYMin slice" clipPath={`url(#${clipId})`} />
        {burnout && <text className="p-zzz" x={10} y={-10}>⚡</text>}
      </g>
      {suitcase && <g transform="translate(10 -9)"><rect className="suitcase" x={0} y={0} width={9} height={8} rx={1.5} /><rect className="suitcase-h" x={3} y={-2} width={3} height={2} /></g>}
    </g>
  );
}

function Tag({ x, y, label, onClick }: { x: number; y: number; label: string; onClick: () => void }) {
  return (
    <g className="qtag" transform={`translate(${x} ${y})`} role="button" tabIndex={0} aria-label={label}
      onClick={onClick} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}>
      <circle r={9} /><text y={4} textAnchor="middle">?</text>
    </g>
  );
}

export interface DioramaProps {
  world: World;
  rec: MonthRecord | null;
  initialCash: number;
  tags: Partial<Record<GuessObject, number>>;
  onTag: (o: GuessObject) => void;
  reducedMotion: boolean;
}

function DioramaImpl({ world, rec, initialCash, tags, onTag, reducedMotion }: DioramaProps) {
  const id = world.id;
  const theme = useCosmetics((s) => s.theme);
  const { commuteMin, ou, ov } = officeSpot(world);
  const os = 0.14;
  const oh = world.traits.includes('big_company') ? 80 : world.traits.includes('state_job') ? 56 : world.traits.includes('startup') ? 46 : 52;
  const route: Pt[] = [[0.3, 0.62], [ou, 0.62], [ou, ov + 0.08]];
  const routeD = 'M' + route.map(([u, v]) => P(u, v).join(' ')).join(' L');

  const employed = rec ? rec.employed : true;
  const free = rec ? rec.freeHours : 40;
  const mood = rec ? rec.mood : 0;
  const cash = rec ? rec.cash : initialCash;
  const work = rec ? rec.workHours : world.employment?.workHoursPerWeek.value ?? 40;
  const burnout = !!rec?.flags.includes('burnout');
  const cal = rec?.calMonth ?? 1;
  const season = cal >= 3 && cal <= 5 ? 'spring' : cal >= 6 && cal <= 8 ? 'summer' : cal >= 9 && cal <= 11 ? 'autumn' : 'winter';
  const day = clamp((free - 5) / 35, 0, 1);
  const sunY = 30 + (1 - day) * 70;
  const milestone = !!rec?.events.some((e) => e.kind === 'milestone');
  // World theme (shop decoration): sky colours and tree tints only (themes.ts); every mapping above is unchanged.
  const sky = themeOf(theme).svgSky, snow = !!themeOf(theme).roofSnow;

  const floors = Math.floor((oh - 10) / 13);
  const lit = employed ? clamp(Math.round((work - 40) / 5), 0, floors * 6) : 0;
  const windows: { side: 'l' | 'r'; f1: number; f2: number; h1: number; h2: number }[] = [];
  for (let k = 0; k < floors; k++) for (let j = 0; j < 3; j++) for (const side of ['r', 'l'] as const)
    windows.push({ side, f1: j / 3 + 0.07, f2: (j + 1) / 3 - 0.07, h1: 8 + k * 13, h2: 15 + k * 13 });

  const T = P(0, 0), R = P(1, 0), B = P(1, 1), L = P(0, 1);
  const [hu, hv] = [0.22, 0.62];
  const hs = 0.14, hh = 26;
  const hA2 = P(hu - hs / 2, hv - hs / 2, hh), hB2 = P(hu + hs / 2, hv - hs / 2, hh), hC2 = P(hu + hs / 2, hv + hs / 2, hh), hD2 = P(hu - hs / 2, hv + hs / 2, hh);
  const apex = P(hu, hv, hh + 22);
  const person = personAt(world, rec);
  const ft = P(ou, ov, oh);
  const routeMid = P(ou, 0.62);

  return (
    <svg viewBox="0 0 400 272" className={`dio th-${theme}`} role="img"
      aria-label={`${world.name}: ${employed ? '在上班' : '在家找工作'}，心情${mood.toFixed(1)}，每周空闲${Math.round(free)}小时`}>
      <defs>
        <linearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix(sky.duskTop, sky.dayTop, day)} />
          <stop offset="1" stopColor={mix(sky.duskHor, sky.dayHor, day)} />
        </linearGradient>
      </defs>
      <rect width="400" height="272" fill={`url(#sky-${id})`} />
      <g opacity={clamp((0.55 - day) * 2.4, 0, 1)}>
        {[[30, 20], [70, 44], [118, 16], [170, 36], [228, 14], [280, 48], [320, 22], [372, 40]].map(([x, y]) => <circle key={x} className="star" cx={x} cy={y} r={1.3} />)}
      </g>
      {day >= 0.3 ? <circle className="sun" cx={336} cy={sunY} r={15} style={{ fill: mix('#FF8A4C', '#FFD45C', day) }} />
        : <circle className="moon" cx={336} cy={40} r={13} />}
      <Weather mood={mood} burnout={burnout} />

      <polygon className="g-l" points={pts([L, B, [B[0], B[1] + 12], [L[0], L[1] + 12]])} />
      <polygon className="g-r" points={pts([B, R, [R[0], R[1] + 12], [B[0], B[1] + 12]])} />
      <polygon className={`g-t s-${season}`} points={pts([T, R, B, L])} />
      {Array.from({ length: 7 }, (_, i) => {
        const t = (i + 1) / 8, a = P(t, 0), b = P(t, 1), c = P(0, t), e = P(1, t);
        return <g key={i}><line className="grid" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} /><line className="grid" x1={c[0]} y1={c[1]} x2={e[0]} y2={e[1]} /></g>;
      })}
      {cash < 0 && <polyline className="crack" points={pts([P(0.5, 0.75), P(0.56, 0.8), P(0.53, 0.86), P(0.6, 0.92)])} />}
      <path className="route-bed" d={routeD} />
      <path id={`route-${id}`} className="route" d={routeD} />

      {TREES.filter(([u, v]) => u + v < 0.8).map(([u, v]) => <Tree key={`${u}${v}`} u={u} v={v} season={season} snow={snow} />)}

      <Box u={ou} v={ov} s={os} h={oh} cls="wall" />
      <g className={employed ? 'wins' : 'wins off'}>
        {windows.map((w, i) => <polygon key={i} className={i < lit ? 'win lit' : 'win'} points={faceQuad(ou, ov, os, w.side, w.f1, w.f2, w.h1, w.h2)} />)}
      </g>
      <line x1={ft[0]} y1={ft[1]} x2={ft[0]} y2={ft[1] - 16} className="pole" />
      <polygon className="flag" points={`${ft[0]},${ft[1] - 16} ${ft[0] + 12},${ft[1] - 12.5} ${ft[0]},${ft[1] - 9}`} />

      <Box u={hu} v={hv} s={hs} h={hh} cls="wall" />
      <polygon className="door" points={faceQuad(hu, hv, hs, 'l', 0.4, 0.62, 0, 14)} />
      <polygon className="win" points={faceQuad(hu, hv, hs, 'r', 0.3, 0.7, 9, 18)} />
      <polygon className="roof-back" points={pts([hA2, hB2, apex])} />
      <polygon className="roof-back" points={pts([hD2, hA2, apex])} />
      <polygon className="roof" points={pts([hD2, hC2, apex])} />
      <polygon className="roof" points={pts([hC2, hB2, apex])} />
      <polygon className="shade" points={pts([hC2, hB2, apex])} />

      <Coins cash={cash} />
      {TREES.filter(([u, v]) => u + v >= 0.8).map(([u, v]) => <Tree key={`${u}${v}`} u={u} v={v} season={season} snow={snow} />)}

      {employed && !reducedMotion && (
        <g className="walker-g">
          <circle className="walker" cy={-5} r={4} />
          <animateMotion dur={`${(commuteMin / 15).toFixed(1)}s`} repeatCount="indefinite" keyPoints="0;1;0" keyTimes="0;0.5;1" calcMode="linear">
            <mpath href={`#route-${id}`} />
          </animateMotion>
        </g>
      )}
      <Person x={person[0]} y={person[1]} mood={mood} suitcase={!employed} burnout={burnout} />
      {milestone && !reducedMotion && <g className="sparkle">{[0, 1, 2, 3].map((i) => <text key={i} x={140 + i * 18} y={150 - (i % 2) * 12}>✦</text>)}</g>}

      {tags.house ? <Tag x={P(hu, hv, 58)[0]} y={P(hu, hv, 58)[1]} label={`房子：${tags.house}个猜测值`} onClick={() => onTag('house')} /> : null}
      {tags.office ? <Tag x={ft[0] + 16} y={ft[1] - 4} label={`公司：${tags.office}个猜测值`} onClick={() => onTag('office')} /> : null}
      {tags.route ? <Tag x={routeMid[0]} y={routeMid[1] - 12} label="通勤：猜测值" onClick={() => onTag('route')} /> : null}
      {tags.coins ? <Tag x={P(0.4, 0.84, 44)[0]} y={P(0.4, 0.84, 44)[1]} label="存款：猜测值" onClick={() => onTag('coins')} /> : null}
    </svg>
  );
}

export const Diorama = memo(DioramaImpl);
