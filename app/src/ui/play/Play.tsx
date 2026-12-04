// Sand table (manual 5.3 S2), reworked 2026-11-19 after the first playtest:
// - every world has its own clock and play button (a key moment pauses only its own world);
// - the four areas are big colour-coded tiles at the top of each world, with changes and causes;
// - a same-month comparison board says who is ahead in each area;
// - a start overlay on each world, key-moment cards over the world's picture, an ending reveal when a world finishes,
//   and a "all done → see endings" banner.
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useGame, decisionQueue, isDeciding, isFinished, isStarted, type WorldPath } from '../../state/game.ts';
import { WorldView } from '../world/WorldView.tsx';
import { StatTiles } from '../world/StatTiles.tsx';
import { MasterControls, SharedProgress, WorldTimeline } from '../world/Timeline.tsx';
import { KeyMomentCard } from './KeyMomentCard.tsx';
import { ActionDeckButton } from './ActionDeck.tsx';
import { challengeOfScenario } from '../../content/packs/challenges.ts';
import { enrichmentCounts } from '../../lib/enrichment.ts';

const GuessEditor = lazy(() => import('./GuessEditor.tsx').then((m) => ({ default: m.GuessEditor })));
const WorldGuessPanel = lazy(() => import('./GuessEditor.tsx').then((m) => ({ default: m.WorldGuessPanel })));
const AnalysisDrawer = lazy(() => import('./AnalysisDrawer.tsx').then((m) => ({ default: m.AnalysisDrawer })));
const PlannedEventsSheet = lazy(() => import('./PlannedEvents.tsx').then((m) => ({ default: m.PlannedEventsSheet })));
const EnrichSheet = lazy(() => import('./EnrichSheet.tsx').then((m) => ({ default: m.EnrichSheet })));
import { ReplayBanner } from './ReplayBanner.tsx';
import { buildStory, yearRecap } from './story.ts';
import { ENDING_COPY, STAT_META, STYLE_LABEL, moodEmoji, moodWord, type GuessObject, type StatKey } from '../../content/copy.ts';
import { CONTENT } from '../../content/index.ts';
import { ENDING_BY_ID } from '../../engine/endings.ts';
import { shortTitle } from '../../content/diary.ts';
import { eventTitle, kmText, situationForKeyMoment, situations, stateLabel, worldCtx } from '../../content/situation.ts';
import { allGuessRefs, getGuess, guessCount, realness } from '../../lib/guesses.ts';
import { monthLabel, yen, yenShort } from '../../lib/format.ts';
import type { MonthRecord } from '../../engine/sim.ts';
import type { Scenario, Style } from '../../engine/types.ts';
import { HighlightOverlay } from '../world/highlights/HighlightOverlay.tsx';
import { useWorldHighlights } from '../world/highlights/useWorldHighlights.ts';
import { highlightHolds, useHighlightSettings } from '../world/highlights/store.ts';
import { usePhoneLayout } from './usePhoneLayout.ts';
import { PhoneCoach } from './PhoneCoach.tsx';
import { playSfx, useSfx } from '../../lib/sfx.ts';
import { EndingMedallion } from '../shared/EndingMedallion.tsx';
import { EndingSigil, StatIcon, UiIcon } from '../shared/Icons.tsx';
import './play.css';
import './play-phone.css';

const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// Dev only: the store, for headless checks (scripts drive worlds with seek/play).
if (import.meta.env.DEV) (globalThis as unknown as { __game: typeof useGame }).__game = useGame;
const letter = (wi: number) => String.fromCharCode(65 + wi);
/** Key-moment card footprint on a desktop (D57): share of the picture left visible above it, its least and largest height, the least strip of picture. */
const CARD_PICTURE_SHOWN = 0.42, CARD_MIN_HEIGHT = 290, CARD_MAX_HEIGHT = 560, CARD_MIN_PICTURE = 72;
/** Phone layout (D60): a little less card, so a strip of picture with the face stays above it on a 640 px screen. */
const PHONE_CARD_PICTURE_SHOWN = 0.34, PHONE_CARD_MIN_HEIGHT = 260, PHONE_CARD_MIN_PICTURE = 96;

function Meter() {
  const scn = useGame((s) => s.scn)!;
  const r = realness(scn);
  return (
    <div className="meter" title="真实度：你自己填的真实情况占比（按重要程度加权）">
      <span className="meter-bar"><span style={{ width: `${Math.round(r.ratio * 100)}%` }} /></span>
      <span className="meter-text">
        {r.guesses === 0
          ? '真实度：已全按你的实际情况算'
          : <>真实度：已填 <b>{r.mine}</b> 项，<b>{r.guesses}</b> 项是估算的</>}
      </span>
    </div>
  );
}

/** Ending reveal over a world's picture once its clock reaches the horizon. */
function EndingReveal({ wi }: { wi: number }) {
  const { scn, paths, play } = useGame();
  const id = paths[wi].result.summary?.endingId;
  if (!scn || !id) return null;
  const d = ENDING_BY_ID[id], c = ENDING_COPY[id];
  const months = paths[wi].result.months;
  const last = months[months.length - 1];
  const cash0 = paths[wi].result.series.cash[0];
  return (
    <div className="reveal" role="status">
      <div className="reveal-card">
        <span className="reveal-kicker">{Math.round(scn.horizonMonths / 12)} 年后 · 这个世界的结局</span>
        <span className="reveal-icon" aria-hidden="true">
          <EndingMedallion endingId={id} rarity={d?.group === 'hidden' ? 'hidden' : d?.group === 'pack' ? 'rare' : 'common'} size="reveal" />
        </span>
        <b className="reveal-name">{d?.zh}</b>
        <span className="reveal-line">{c?.line}</span>
        <span className="reveal-nums">
          <span className="c-money"><StatIcon stat="wealth" size={14} /> {yenShort(last.cash)} <small>({last.cash - cash0 >= 0 ? '+' : '−'}{yenShort(Math.abs(last.cash - cash0))})</small></span>
          <span className="c-mood"><StatIcon stat="mood" size={14} /> {moodWord(last.mood)}</span>
        </span>
        <button className="link" onClick={() => play(wi)}><UiIcon name="refresh" size={13} /> 再看一遍</button>
      </div>
    </div>
  );
}

const NO_TAGS: Partial<Record<GuessObject, number>> = {};

/** `phone`: the one-world-at-a-time layout (D60); `visible`: this world is the one on screen there; `turn`: the phone's
 *  shared clock is stopped for this world's answer (D61), with its place in the line ("决定 1/2", or "" for one). */
function WorldPanel({ wi, phone = false, visible = true, turn }: { wi: number; phone?: boolean; visible?: boolean; turn?: string }) {
  const { scn, paths, clocks, playing, resume, speed, tick, tickAll, lockstep, play, pause } = useGame();
  // "Change a guessed number" for this world only, opened from its map's ? markers or its ✏️ button; the world pauses.
  const [tune, setTune] = useState<GuessObject | 'all' | null>(null);
  const openTune = (o: GuessObject | 'all') => { if (lockstep ? playing.some(Boolean) : playing[wi]) pause(lockstep ? undefined : wi); setTune(o); };
  const guesses = guessCount(scn!, wi);
  const ref = useRef<HTMLElement>(null);
  const world = scn!.options[wi];
  const H = scn!.horizonMonths;
  const path = paths[wi].result;
  const months = path.months;
  const initialCash = path.series.cash[0];
  const clock = clocks[wi] ?? 0;
  const shown = Math.min(clock, months.length);
  const rec = shown > 0 ? months[shown - 1] : null;
  const on = !!playing[wi];
  // A world whose first key moment falls in month 1 still waits for ▶ (it used to show its card before the start).
  const started = isStarted({ clocks, playing, resume }, wi);
  const deciding = started && isDeciding(paths, clocks, wi);
  const finished = isFinished(paths, clocks, wi, H);
  const newJobWorlds = scn!.pack === 'job';
  const aiLines = scn!.ai?.lines;
  // What this world is (考研 / 考公 / 直接工作, 租房 / 买房, a template's option…) and each month's situation, so text fits (D58).
  const ctx = useMemo(() => worldCtx(scn!, wi), [scn, wi]);
  const sits = useMemo(() => situations(months, ctx), [months, ctx]);
  const story = useMemo(() => buildStory(months, path.applied, wi, newJobWorlds, aiLines?.filter((l) => l.worldIndex === wi), ctx), [months, path.applied, wi, newJobWorlds, aiLines, ctx]);
  // Highlight scenes: while one plays (or waits for the single canvas), this world's clock waits.
  const hl = useWorldHighlights({ wi, world, months, pending: started ? path.pending : undefined, clock, on, horizon: H, initialCash, visible });
  const still = useHighlightSettings((s) => s.still) || reduced;
  const busy = hl.waiting;
  const card = deciding && !busy;

  // This world's own clock: quiet months pass quickly, months with something to read (and year ends) linger.
  useEffect(() => {
    if (lockstep || !on || busy) return;
    const next = clock + 1;
    const notable = !!story[next - 1]?.notable || path.pending?.t === next + 1;
    const yearEnd = clock > 0 && clock % 12 === 0;
    const factor = yearEnd ? 3 : notable ? 2.2 : story[clock - 1] ? 1.3 : 0.6;
    const h = setTimeout(() => { if (!highlightHolds(wi)) tick(wi); }, (800 / speed) * factor);
    return () => clearTimeout(h);
  }, [lockstep, on, busy, speed, tick, wi, clock, story, path.pending]);

  // Shared clock (phone, D61): the world on screen sets the pace for all of them (its lines are the ones being read)
  // and a highlight playing in it holds every world. `clocks` changes on every step, also while this world waits.
  const groupOn = lockstep && playing.some(Boolean);
  useEffect(() => {
    if (!groupOn || !visible || busy) return;
    const next = clock + 1;
    const notable = !finished && (!!story[next - 1]?.notable || path.pending?.t === next + 1);
    const yearEnd = clock > 0 && clock % 12 === 0;
    const factor = finished ? 0.6 : yearEnd ? 3 : notable ? 2.2 : story[clock - 1] ? 1.3 : 0.6;
    const h = setTimeout(() => { if (!highlightHolds(wi)) tickAll(); }, (800 / speed) * factor);
    return () => clearTimeout(h);
  }, [groupOn, visible, busy, speed, tickAll, wi, clock, clocks, finished, story, path.pending]);

  const tags = useMemo(() => {
    const t: Partial<Record<GuessObject, number>> = {};
    for (const r of allGuessRefs(scn!)) {
      if (r.worldIndex !== null && r.worldIndex !== wi) continue;
      if (r.worldIndex === null && wi !== 0) continue; // shared values tagged on the first world only
      const v = getGuess(scn!, r);
      if (v && v.source !== 'user') t[r.input.object] = (t[r.input.object] ?? 0) + 1;
    }
    return t;
  }, [scn, wi]);
  const lowRunwayStreak = useMemo(() => {
    let n = 0;
    for (let i = shown - 1; i >= 0 && months[i].runway < 3; i--) n++;
    return n;
  }, [months, shown]);

  // Desktop (D57): the key-moment card and the ✏️ 改数字 panel always cover the same part of the world, whatever their
  // content (an exam-roll line, the help line, the 为什么？ side…), and scroll inside. Their top edge sits at a fixed
  // share of the picture, so every world shows the same strip of picture above its card. Depends only on the column's
  // geometry, which is the same in every world (header, tiles and picture have fixed heights).
  useLayoutEffect(() => {
    const sec = ref.current, stage = sec?.querySelector<HTMLElement>('.stage');
    if (!sec || !stage || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      let top = 0;
      for (let e: HTMLElement | null = stage; e && e !== sec; e = e.offsetParent as HTMLElement | null) top += e.offsetTop;
      const h = stage.offsetHeight, H = sec.clientHeight;
      let y = top + h * (phone ? PHONE_CARD_PICTURE_SHOWN : CARD_PICTURE_SHOWN); // about the top 40 % (phone: a third) of the picture stays visible
      y = Math.max(y, H - CARD_MAX_HEIGHT);                            // tall windows: no taller than a card needs, more picture
      y = Math.min(y, H - (phone ? PHONE_CARD_MIN_HEIGHT : CARD_MIN_HEIGHT)); // short windows: the card still gets room for its options
      y = Math.max(y, top + Math.min(phone ? PHONE_CARD_MIN_PICTURE : CARD_MIN_PICTURE, h * 0.4)); // …but a strip of picture (the face) always shows
      sec.style.setProperty('--km-top', `${Math.round(y)}px`);
      sec.style.setProperty('--km-strip', `${Math.max(82, Math.round(y - top))}px`);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(sec); ro.observe(stage);
    return () => ro.disconnect();
  }, [phone]);

  useEffect(() => {
    // Not on the phone layout: the world is already on screen there, and scrolling would swipe to it (never auto-switch).
    if (card && !phone) ref.current?.querySelector('.slot')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  }, [card, phone]);

  useEffect(() => {
    if (!hl.current || !visible) return;
    playSfx(hl.current.heavy ? 'bad' : hl.current.scene === 'bonus' || hl.current.scene === 'keys' ? 'coin' : 'good');
  }, [hl.currentKey, visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const glow = lowRunwayStreak >= 3 ? 'danger' : lowRunwayStreak > 0 ? 'warn' : '';
  const pending = card ? path.pending : undefined;
  let bubble: { text: string; tone: string; key: string } | null = null;
  if (pending) bubble = { text: `${shortTitle(kmText(CONTENT.keyMoments[pending.keyMomentId], situationForKeyMoment(months, ctx, pending.t, pending.view, pending.roll?.stageId, pending.cause)).title).replace(/[？?！!。，]+$/, '')}！怎么办？`, tone: 'alert', key: `km-${pending.t}` };
  else for (let i = shown - 1; i >= Math.max(0, shown - 2); i--) {
    const l = story[i];
    if (l) { bubble = { text: l.text, tone: l.tone, key: `${i}` }; break; }
  }
  const diary = [];
  for (let i = shown - 1; i >= 0 && diary.length < 8; i--) if (story[i]) diary.push({ t: i + 1, ...story[i]! });
  const delta = rec ? rec.cash - (shown > 1 ? months[shown - 2].cash : initialCash) : 0;
  const recapYear = shown >= 12 && shown % 12 <= 1 ? Math.floor(shown / 12) : 0;
  const recap = recapYear && !deciding && !finished ? yearRecap(months, initialCash, recapYear) : null;
  const events = rec?.events.slice(0, 2) ?? [];
  const sit = shown > 0 ? sits[shown - 1] : undefined;
  const status = !rec || !sit ? '决定那天' : rec.searching ? '找工作中' : stateLabel(sit);

  return (
    <section ref={ref} className={`world w${wi} ${glow}${deciding ? ' deciding' : ''}${finished ? ' finished' : ''}${visible ? '' : ' off'}`} aria-label={world.name} inert={!visible}>
      <header className="w-head">
        <div className="w-head-main">
          <span className="w-tag">世界 {letter(wi)}</span>
          <h2 title={world.name}>{world.name}</h2>
        </div>
        <div className="w-head-tools">
          <span className="w-status">{busy ? '高光时刻' : deciding ? '⏸ 等你做决定' : finished ? '已走完' : on ? '▶ 推演中' : status}</span>
          <span className="w-head-btns">
            {started && !finished && <ActionDeckButton wi={wi} clock={clock} disabled={deciding || busy} />}
            {guesses > 0 && (
              <button className={`w-tune${tune ? ' on' : ''}`} onClick={() => (tune ? setTune(null) : openTune('all'))} title={`有 ${guesses} 项是先按你的城市和年龄大概估的，点这里可以改成你的真实情况`}>
                <UiIcon name="edit" size={12} />
                <span>填真实情况</span>
                <span className="w-tune-more">· <b>{guesses}</b> 项估算</span>
              </button>
            )}
          </span>
        </div>
      </header>
      <StatTiles result={path} clock={clock} housing={scn!.pack === 'housing'} compact={phone} />
      <div className="slot">
        <div className={`stage${card ? ' deciding' : ''}`}>
          <WorldView world={world} wi={wi} rec={rec} initialCash={initialCash} tags={hl.current ? NO_TAGS : tags} onTag={(o) => openTune(o)} reducedMotion={reduced} focus={card} focusPrompt={card ? bubble?.text : undefined} frozen={!visible || !!hl.current} twoFingerTurn={phone} mount3d={!phone || visible} profile={scn!.profile}>
            {!hl.current && !card && bubble && !finished && <div key={bubble.key} className={`bubble tone-${bubble.tone}`} aria-live="polite">{bubble.text}</div>}
            {!hl.current && !phone && rec && Math.abs(delta) >= 100 && !deciding && !finished && (
              <div key={`pop-${shown}`} className={`pop ${delta > 0 ? 'up' : 'down'}`} aria-hidden="true">
                {delta > 0 ? '+' : ''}{Math.abs(delta) >= 10000 ? yenShort(delta) : yen(delta)}
              </div>
            )}
          </WorldView>
          {!hl.current && !phone && !deciding && !finished && (
            <div className="cards">
              {events.map((e) => <div key={`${clock}-${e.id}`} className={`ev ev-${e.kind}`}>{shortTitle(eventTitle(e, sit))}{e.amount ? ` · ${yen(e.amount)}` : ''}</div>)}
            </div>
          )}
          {!hl.current && recap && (
            <div key={`recap-${recapYear}`} className="recap" role="status">
              <b>第 {recap.year} 年总结</b>
              <span><StatIcon stat="wealth" size={13} /> 存款 <em className={recap.saved >= 0 ? 'pos' : 'neg'}>{recap.saved >= 0 ? '+' : ''}{yenShort(recap.saved)}</em></span>
              {recap.workMonths >= 6 ? <span><StatIcon stat="time" size={13} /> 加班 <em>{Math.round(recap.overtimeHours)}</em> 小时 · 通勤 <em>{Math.round(recap.commuteHours)}</em> 小时</span>
                : recap.studyHours > 0 ? <span><StatIcon stat="time" size={13} /> 学习 <em>{Math.round(recap.studyHours)}</em> 小时</span>
                : <span><StatIcon stat="time" size={13} /> 平均每周空闲 <em>{Math.round(recap.freeAvg)}</em> 小时</span>}
              <span><StatIcon stat="mood" size={13} /> 最开心是 {recap.bestMonth} 月，最难是 {recap.worstMonth} 月</span>
            </div>
          )}
          {!started && (lockstep ? (
            <button className="start-over" onClick={() => play()} aria-label="开始推演">
              <span className="start-btn" aria-hidden="true">▶</span>
              <span className="start-text">开始</span>
              <span className="start-sub">{scn!.options.length} 种人生一起，一个月一个月地过完 {Math.round(H / 12)} 年</span>
            </button>
          ) : (
            <button className="start-over" onClick={() => play(wi)} aria-label={`开始推演${world.name}`}>
              <span className="start-btn" aria-hidden="true">▶</span>
              <span className="start-text">开始这段人生</span>
              <span className="start-sub">一个月一个月地过完 {Math.round(H / 12)} 年</span>
            </button>
          ))}
          {finished && <EndingReveal wi={wi} />}
          {hl.current && <HighlightOverlay key={hl.currentKey} hl={hl.current} speed={speed} still={still} onDone={hl.next} who={`世界 ${letter(wi)} · ${world.name}`} accent={`var(--w${wi})`} />}
        </div>
      </div>
      {card && !tune && (
        <KeyMomentCard
          key={path.pending ? `${path.pending.keyMomentId}:${path.pending.occurrence}:${path.pending.t}` : 'none'}
          wi={wi}
          turn={turn}
        />
      )}
      {tune && <Suspense fallback={null}><WorldGuessPanel worldIndex={wi} object={tune} onClose={() => setTune(null)} onAll={() => setTune('all')} /></Suspense>}
      {/* phone (D61): one shared progress bar in the dock instead of a timeline per world; the bubble is the diary line */}
      {!phone && <WorldTimeline wi={wi} />}
      {!phone && (
        <ol className="diary" aria-label="生活日记">
          {diary.length ? diary.map((d) => <li key={d.t} className={`tone-${d.tone}`}><span className="d-t">{monthLabel(d.t, scn!)}</span>{d.ai && <span className="d-ai" title="AI 写的日记" aria-label="AI 写的">🤖</span>}{d.text}</li>)
            : <li className="muted">还没开始。点上面的 ▶，看这个世界的日子怎么过。</li>}
        </ol>
      )}
    </section>
  );
}

interface CompareRow { k: StatKey; vals: number[]; texts: string[]; top: number; lo: number; close: boolean; better: string }
/** Same-month comparison rows: at month `month` (every world has reached it), each area's values and who leads. */
function compareRows(scn: Scenario, paths: WorldPath[], month: number): CompareRow[] {
  const at = paths.map((p) => (month > 0 ? p.result.months[Math.min(month, p.result.months.length) - 1] : undefined));
  const housing = scn.pack === 'housing';
  const rows: Array<{ k: StatKey; val: (r: MonthRecord | undefined, wi: number) => number; fmt: (v: number, r?: MonthRecord) => string; better: string }> = [
    { k: 'wealth', val: (r, wi) => (r ? (housing ? r.netWorth : r.cash) : housing ? paths[wi].result.series.lnw[0] : paths[wi].result.series.cash[0]), fmt: (v) => yenShort(v), better: '多' },
    { k: 'time', val: (r) => r?.freeHours ?? NaN, fmt: (v) => `${Math.round(v)}h/周`, better: '闲' },
    // Mood is −10..+10: compare on the 0–100 stat so a longer bar always means better.
    { k: 'mood', val: (r) => r?.stats.mood ?? NaN, fmt: (_v, r) => (r ? moodWord(r.mood) : '—'), better: '开心' },
    { k: 'security', val: (r) => r?.stats.security ?? NaN, fmt: (_v, r) => (r ? (r.runway >= 12 ? `撑${Math.floor(r.runway / 12)}年+` : `撑${r.runway.toFixed(1)}月`) : '—'), better: '稳' },
  ];
  return rows.map((row) => {
    const vals = at.map((r, wi) => row.val(r, wi));
    const finite = vals.filter(Number.isFinite);
    const top = finite.length ? Math.max(...finite) : NaN;
    const lo = finite.length ? Math.min(...finite) : NaN;
    const close = !Number.isFinite(top) || (row.k === 'wealth' ? top - lo < Math.max(2000, Math.abs(top) * 0.03) : row.k === 'time' ? top - lo < 1 : row.k === 'mood' ? top - lo < 2.5 : top - lo < 3);
    return { k: row.k, vals, texts: vals.map((v, wi) => (Number.isFinite(v) ? row.fmt(v, at[wi]) : '—')), top, lo, close, better: row.better };
  });
}
/** The world ahead in a comparison row, or −1 when they are about even (or there is nothing to compare yet). */
const leaderOf = (r: CompareRow) => (!Number.isFinite(r.top) || r.close ? -1 : r.vals.indexOf(r.top));

/** Same-month comparison: at the latest month every world has reached, who is ahead in each area. */
function CompareBoard() {
  const { scn, paths, month } = useGame();
  if (!scn || paths.length < 2) return null;
  const rows = compareRows(scn, paths, month);
  return (
    <section className="compare" aria-label="同一时间对比">
      <div className="cmp-title">
        <b>{month === 0 ? '决定那天' : `第 ${month} 个月`}</b>
        <span className="muted">{month === 0 ? '还没开始，大家起点一样' : '同期对比 · 眼下谁占优'}</span>
      </div>
      <div className="cmp-grid">
        {rows.map((row) => {
          const { vals, top, lo, close } = row;
          const m = STAT_META[row.k];
          return (
            <div key={row.k} className={`cmp-cell c-${m.css}`}>
              <span className="cmp-head"><StatIcon stat={row.k} size={13} /> {m.label}</span>
              {vals.map((v, wi) => {
                const span = Math.max(Math.abs(top), Math.abs(lo), 1e-9);
                const w = Number.isFinite(v) ? Math.max(4, (Math.abs(v) / span) * 100) : 0;
                return (
                  <span key={wi} className={`cmp-row${!close && v === top ? ' best' : ''}`}>
                    <span className={`lead-w w${wi}`}>{letter(wi)}</span>
                    <span className="cmp-bar"><span className={`w${wi}${v < 0 ? ' neg' : ''}`} style={{ width: `${w}%` }} /></span>
                    <span className="cmp-val">{row.texts[wi]}</span>
                  </span>
                );
              })}
              <span className="cmp-verdict">{!Number.isFinite(top) ? '' : close ? '差不多' : `${letter(vals.indexOf(top))} 更${row.better}`}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SfxToggle() {
  const { on, toggle } = useSfx();
  return (
    <label className="tune-item">
      <span>{on ? '🔊' : '🔇'} 轻柔音效<span className="muted">点小人、金条、小船或关键选择时响一下</span></span>
      <input type="checkbox" checked={on} onChange={() => toggle()} />
    </label>
  );
}

/** 高光动画 on/off and the still-frame option (saved on this device). */
function HighlightToggles() {
  const { on, still, set } = useHighlightSettings();
  return (
    <>
      <label className="tune-item">
        <span>🎬 高光动画<span className="muted">大事发生时切进一段小动画</span></span>
        <input type="checkbox" checked={on} onChange={(e) => set({ on: e.target.checked })} />
      </label>
      {on && (
        <label className="tune-item">
          <span>🖼️ 只看静止画面<span className="muted">不播动画，停一下就回来</span></span>
          <input type="checkbox" checked={still || reduced} disabled={reduced} onChange={(e) => set({ still: e.target.checked })} />
        </label>
      )}
    </>
  );
}

const enrichedText = (scn: Parameters<typeof enrichmentCounts>[0]) => {
  const c = enrichmentCounts(scn);
  return [c.values && `${c.values} 个数字`, c.events && `${c.events} 件事`, c.lines && `${c.lines} 句日记`].filter(Boolean).join('、');
};

/** Settings that used to crowd the top bar: guesses, planned events, AI enrichment, background style. */
function TuneMenu({ onGuesses, onPlans, onEnrich, meter = false }: { onGuesses: () => void; onPlans: () => void; onEnrich: () => void; meter?: boolean }) {
  const { scn, changeStyle } = useGame();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);
  if (!scn) return null;
  return (
    <div className="tune" ref={wrap}>
      <button className="btn ghost" aria-expanded={open} aria-label="调整" onClick={() => setOpen(!open)}><UiIcon name="sliders" size={15} /><span className="tune-t"> 调整</span></button>
      {open && (
        <div className="tune-pop" role="menu">
          {meter && <div className="tune-meter"><Meter /></div>}
          <button className="tune-item" onClick={() => { setOpen(false); onGuesses(); }}>✏️ 填真实情况<span className="muted">把估算的数改成你自己的</span></button>
          <button className="tune-item" onClick={() => { setOpen(false); onPlans(); }}>📌 加一个计划{scn.plannedEvents.length ? `（已有 ${scn.plannedEvents.length}）` : ''}<span className="muted">比如第2年结婚</span></button>
          <button className="tune-item" onClick={() => { setOpen(false); onEnrich(); }}>🤖 AI 细化剧情{scn.ai ? '（已用）' : ''}<span className="muted">{scn.ai ? enrichedText(scn) : '细化数字、意外和日记'}</span></button>
          <HighlightToggles />
          <SfxToggle />
          <label className="tune-item">
            <span>🎲 自动决策风格<span className="muted">遇到岔路时默认怎么替你选</span></span>
            <select value={scn.style} onChange={(e) => void changeStyle(e.target.value as Style)}>
              {(Object.keys(STYLE_LABEL) as Style[]).map((s) => <option key={s} value={s}>{STYLE_LABEL[s]}</option>)}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}

// ---------- phone layout (D60): one world at a time ----------

/** World tabs: name, a tiny live summary (money, mood face, progress) and a red ! while the world waits for a decision. */
function PhoneTabs({ cur, waiting, onPick }: { cur: number; waiting: boolean[]; onPick: (wi: number) => void }) {
  const { scn, paths, clocks, playing } = useGame();
  if (!scn) return null;
  const H = scn.horizonMonths;
  const housing = scn.pack === 'housing';
  return (
    <nav className="ph-tabs" role="tablist" aria-label="切换世界">
      {scn.options.map((w, wi) => {
        const p = paths[wi].result;
        const c = clocks[wi] ?? 0;
        const shown = Math.min(c, p.months.length);
        const rec = shown > 0 ? p.months[shown - 1] : null;
        const cash = rec ? (housing ? rec.netWorth : rec.cash) : housing ? p.series.lnw[0] : p.series.cash[0];
        const fin = isFinished(paths, clocks, wi, H);
        const state = waiting[wi] ? '，等你做决定' : fin ? '，走完了' : playing[wi] ? '，推演中' : '';
        return (
          <button key={wi} role="tab" aria-selected={wi === cur} className={`ph-tab w${wi}${wi === cur ? ' on' : ''}${waiting[wi] ? ' wait' : ''}`} onClick={() => onPick(wi)}
            aria-label={`世界 ${letter(wi)} ${w.name}：${housing ? '净资产' : '存款'} ${yenShort(cash)}，心情${rec ? moodWord(rec.mood) : '还没开始'}${state}`}>
            <span className="ph-tab-top"><span className="ph-letter">{letter(wi)}</span><span className="ph-name">{w.name}</span></span>
            <span className="ph-tab-sum" aria-hidden="true">
              <span className="ph-cash">{yenShort(cash)}</span>
              <span>{rec ? moodEmoji(rec.mood) : '🙂'}</span>
              {fin ? <span>🏁</span> : playing[wi] ? <span className="ph-on">▶</span> : null}
            </span>
            <span className="ph-prog" aria-hidden="true"><span style={{ width: `${(Math.min(c, H) / H) * 100}%` }} /></span>
            {waiting[wi] && <span className="ph-badge" aria-hidden="true">!</span>}
          </button>
        );
      })}
    </nav>
  );
}

/** The comparison board in one line: who leads in each area at the month every world has reached. Tap for the full board. */
function CompareStrip({ onOpen }: { onOpen: () => void }) {
  const { scn, paths, month } = useGame();
  if (!scn || paths.length < 2) return null;
  const rows = compareRows(scn, paths, month);
  return (
    <button className="ph-cmp" onClick={onOpen} aria-haspopup="dialog"
      aria-label={`眼下谁占优（${month === 0 ? '决定那天' : `第 ${month} 个月`}）：${rows.map((r) => `${STAT_META[r.k].label}${leaderOf(r) < 0 ? '差不多' : `${letter(leaderOf(r))} 更${r.better}`}`).join('，')}。点开看详细对比`}>
      <span className="ph-cmp-t">谁占优<small>{month === 0 ? '决定那天' : `第${month}月`}</small></span>
      <span className="ph-cmp-items" aria-hidden="true">
        {rows.map((r) => {
          const m = STAT_META[r.k], l = leaderOf(r);
          return <span key={r.k} className={`ph-cmp-i c-${m.css}`}><StatIcon stat={r.k} size={13} />{l < 0 ? <span className="ph-even">≈</span> : <span className={`lead-w w${l}`}>{letter(l)}</span>}</span>;
        })}
      </span>
      <span className="ph-cmp-more" aria-hidden="true">▾</span>
    </button>
  );
}

/** A bottom sheet over the play screen (comparison board). Esc, the backdrop and 收起 close it. */
function PhoneSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="sheet-overlay ph-sheet-bg" onClick={onClose}>
      <div className="ph-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ph-sheet-head"><b>{title}</b><button className="link" autoFocus onClick={onClose}>收起 ▾</button></div>
        {children}
      </div>
    </div>
  );
}

/** Which world is on screen in the swipe row, and a way to go to another (smooth, or instant with reduced motion). */
function useSwipe(n: number, on: boolean) {
  const ref = useRef<HTMLElement>(null);
  const [cur, setCur] = useState(0);
  const curRef = useRef(0);
  const at = Math.min(cur, Math.max(0, n - 1));
  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el || !el.clientWidth) return;
    const i = Math.max(0, Math.min(n - 1, Math.round(el.scrollLeft / el.clientWidth)));
    if (i !== curRef.current) { curRef.current = i; setCur(i); }
  }, [n]);
  const goTo = useCallback((i: number) => {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: reduced ? 'auto' : 'smooth' });
  }, []);
  // A rotation or resize keeps the same world on screen.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => { el.scrollLeft = curRef.current * el.clientWidth; });
    ro.observe(el);
    return () => ro.disconnect();
  }, [on]);
  return { ref, cur: at, onScroll, goTo };
}

export function Play() {
  const { scn, paths, clocks, playing, resume, busy, go, setLockstep } = useGame();
  const [editor, setEditor] = useState<{ wi: number | null; o: GuessObject | 'all' } | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [plans, setPlans] = useState(false);
  const [enrich, setEnrich] = useState(false);
  const phone = usePhoneLayout();
  const n = scn?.options.length ?? 0;
  const { ref: swipeRef, cur: shown, onScroll, goTo } = useSwipe(n, phone);
  const { on: sfxOn, toggle: toggleSfx } = useSfx();
  const [cmpOpen, setCmpOpen] = useState(false);
  const closeCmp = useCallback(() => setCmpOpen(false), []);
  // Phone layout (D61): one shared clock. A key moment in any world stops every world; the waiting worlds are asked
  // one after another (the screen moves to each, the one exception to "never switch by itself": it is the player's
  // turn), and the group goes on by itself after the last answer. The desktop keeps a clock per world.
  useEffect(() => { setLockstep(phone); }, [phone, setLockstep]);
  const waiting = paths.map((_, wi) => isStarted({ clocks, playing, resume }, wi) && isDeciding(paths, clocks, wi));
  const queue = phone && scn ? decisionQueue({ paths, clocks, playing, resume }, scn.horizonMonths) : [];
  const head = queue.includes(shown) ? shown : queue[0];
  const headKey = head === undefined ? '' : `${head}:${paths[head].result.pending?.keyMomentId}:${paths[head].result.pending?.t}`;
  useEffect(() => {
    if (head === undefined || head === shown) return;
    // a beat after the last card closes, so the answer lands before the screen moves on
    const h = setTimeout(() => goTo(head), 380);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headKey]);
  // Place in the line of questions at this stop: worlds answered at this month (their last decision is the key moment
  // right after it) and those still waiting.
  const answered = phone && queue.length ? paths.filter((p, wi) => !queue.includes(wi) && p.decisions[p.decisions.length - 1]?.t === (clocks[wi] ?? 0) + 1).length : 0;
  const turnOf = (wi: number) => (!queue.includes(wi) ? undefined : answered + queue.length > 1 ? `决定 ${answered + 1}/${answered + queue.length}` : '');

  if (!scn) return null;
  const H = scn.horizonMonths;
  const finished = paths.map((_, wi) => isFinished(paths, clocks, wi, H));
  const done = finished.every(Boolean);
  const left = finished.filter((f) => !f).length;
  const chal = challengeOfScenario(scn);
  const chalProg = chal ? chal.liveProgress(paths.map((p) => p.result), clocks) : '';

  const dock = (
    <footer className="dock">
      <ReplayBanner />
      {phone && <SharedProgress />}
      <div className="dock-row">
        <MasterControls phone={phone} />
        <span className="dock-hint muted">{done ? '' : `还有 ${left} 个世界没走完 · 每个世界可以单独播放`}</span>
        <span className="tl-extra">
          <button className="btn ghost" onClick={toggleSfx} aria-label={sfxOn ? '关闭音效' : '开启音效'} title={sfxOn ? '轻柔音效：开（点击关闭）' : '轻柔音效：关（点击开启）'}><UiIcon name={sfxOn ? 'sound' : 'mute'} size={16} /></button>
          <button className="btn ghost" onClick={() => setDrawer(true)} aria-label="数字和图表"><UiIcon name="chart" size={16} /><span className="hide-sm"> 数字和图表</span></button>
          {done && <button className="btn primary pulse" onClick={() => go('results')}>看结局 →</button>}
        </span>
      </div>
    </footer>
  );
  const sheets = (
    <Suspense fallback={null}>
      {editor && <GuessEditor worldIndex={editor.wi} object={editor.o} onClose={() => setEditor(null)} />}
      {drawer && <AnalysisDrawer onClose={() => setDrawer(false)} />}
      {plans && <PlannedEventsSheet onClose={() => setPlans(false)} />}
      {enrich && <EnrichSheet onClose={() => setEnrich(false)} />}
    </Suspense>
  );

  if (phone) {
    const cur = shown;
    // swiped away from the question: one way back to it
    const away = head !== undefined && !queue.includes(cur);
    const kmFocus = waiting[cur];
    return (
      <div className={`play phone n${n}${kmFocus ? ' km-focus' : ''}`}>
        <div className="ph-head">
          <header className="ph-top">
            <button className="link ph-home" onClick={() => go('home')} aria-label="首页">←<span className="ph-home-t"> 首页</span></button>
            <h1 className="title" title={scn.title}>{scn.title}</h1>
            <TuneMenu meter onGuesses={() => setEditor({ wi: null, o: 'all' })} onPlans={() => setPlans(true)} onEnrich={() => setEnrich(true)} />
          </header>
          <PhoneTabs cur={cur} waiting={waiting} onPick={goTo} />
          <CompareStrip onOpen={() => setCmpOpen(true)} />
          {chal && <div className="chal-bar" role="note" title={chal.goalText}><UiIcon name="target" size={13} /> {chalProg}</div>}
        </div>
        {busy && <div className="busy">重新推演 500 个平行人生…</div>}
        <div className="ph-main">
          <main ref={swipeRef} className={`worlds swipe n${n}`} onScroll={onScroll}>
            {scn.options.map((_, wi) => <WorldPanel key={wi} wi={wi} phone visible={wi === cur} turn={turnOf(wi)} />)}
          </main>
          {away && (
            <div className="ph-notice big" role="status">
              <button className="ph-notice-go" onClick={() => goTo(head)}>
                <span className="ph-badge" aria-hidden="true">!</span>
                都停下了，等你给{scn.options[head].name}做决定 →
              </button>
            </div>
          )}
          {done && (
            <div className="all-done ph-done" role="status">
              <span className="ad-icons" aria-hidden="true">{paths.map((p, i) => <EndingSigil key={i} id={p.result.summary?.endingId} size={22} />)}</span>
              <span><b>{paths.length} 个世界都走完了！</b></span>
              <button className="btn primary pulse" onClick={() => go('results')}>看结局对比 →</button>
            </div>
          )}
        </div>
        {dock}
        {cmpOpen && <PhoneSheet title="眼下谁占优" onClose={closeCmp}><CompareBoard /></PhoneSheet>}
        {sheets}
        <PhoneCoach worldName={scn.options[cur].name} n={n} />
      </div>
    );
  }

  return (
    <div className="play">
      <header className="topbar">
        <button className="link" onClick={() => go('home')}>← 首页</button>
        <h1 className="title" title={scn.title}>{scn.title}</h1>
        <Meter />
        <TuneMenu onGuesses={() => setEditor({ wi: null, o: 'all' })} onPlans={() => setPlans(true)} onEnrich={() => setEnrich(true)} />
      </header>
      {busy && <div className="busy">重新推演 500 个平行人生…</div>}
      {chal && <div className="chal-bar desk" role="note"><UiIcon name="target" size={14} /> 挑战目标：{chal.goalText}　<span className="chal-prog">（{chalProg}）</span></div>}
      <CompareBoard />
      {done && (
        <div className="all-done" role="status">
          <span className="ad-icons" aria-hidden="true">{paths.map((p, i) => <EndingSigil key={i} id={p.result.summary?.endingId} size={26} />)}</span>
          <span><b>{paths.length} 个世界都走完了！</b> 结局：{paths.map((p, wi) => `${letter(wi)}「${ENDING_BY_ID[p.result.summary?.endingId ?? '']?.zh ?? ''}」`).join('，')}</span>
          <button className="btn primary big pulse" onClick={() => go('results')}>看结局对比 →</button>
        </div>
      )}
      <main className={`worlds n${scn.options.length}`}>
        {scn.options.map((_, wi) => <WorldPanel key={wi} wi={wi} />)}
      </main>
      {dock}
      {sheets}
    </div>
  );
}
