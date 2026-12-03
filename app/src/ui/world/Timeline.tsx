import { useGame, decisionQueue, isDeciding, isFinished, reachableOf, type Speed } from '../../state/game.ts';
import { CONTENT } from '../../content/index.ts';
import { monthLabel } from '../../lib/format.ts';

/** One world's own clock (worlds play on separate timelines): play/pause, drag, year marks, key moments. */
export function WorldTimeline({ wi }: { wi: number }) {
  const { scn, paths, clocks, playing, resume, play, pause, seek } = useGame();
  if (!scn) return null;
  const H = scn.horizonMonths;
  const p = paths[wi];
  const clock = clocks[wi] ?? 0;
  const reach = reachableOf(p, H);
  // not started yet: ▶ starts it (and shows a month-1 key moment) instead of being disabled
  const deciding = (clock > 0 || playing[wi] || !!resume[wi]) && isDeciding(paths, clocks, wi);
  const done = isFinished(paths, clocks, wi, H);
  const on = playing[wi];
  const name = scn.options[wi].name;
  return (
    <div className={`wtl w${wi}`}>
      <button className={`wtl-play${on ? ' on' : ''}`} onClick={() => (on ? pause(wi) : play(wi))} disabled={deciding}
        aria-label={on ? `暂停${name}` : done ? `重看${name}` : `播放${name}`}>{on ? '❚❚' : done ? '↺' : '▶'}</button>
      <div className="wtl-track">
        <input type="range" min={0} max={H} value={clock} aria-label={`${name}的时间轴`}
          onChange={(e) => seek(wi, Number(e.target.value))} style={{ ['--pos' as string]: `${(clock / H) * 100}%`, ['--reach' as string]: `${(reach / H) * 100}%` }} />
        <div className="wtl-marks" aria-hidden="true">
          {Array.from({ length: Math.floor(H / 12) + 1 }, (_, y) => <span key={y} className="wtl-year" style={{ left: `${(y * 12 / H) * 100}%` }}>{y === 0 ? '现在' : `${y}年`}</span>)}
          {p.result.applied.filter((a) => a.fromPlayer || a.capped).map((a) => (
            <span key={`${a.keyMomentId}-${a.occurrence}`} className={`wtl-km${a.t <= clock ? ' past' : ''}`} style={{ left: `${(a.t / H) * 100}%` }}
              title={`${monthLabel(a.t, scn)} ${CONTENT.keyMoments[a.keyMomentId]?.title ?? ''}`} />
          ))}
          {p.result.pending && <span className="wtl-km pending" style={{ left: `${(p.result.pending.t / H) * 100}%` }} title="下一个关键时刻" />}
        </div>
      </div>
      <span className="wtl-month">{clock === 0 ? '决定那天' : monthLabel(clock, scn)}<small>{clock > 0 ? ` · 第${clock}个月` : ''}</small></span>
    </div>
  );
}

/** Shared clock (phone layout, D61): the month all unfinished worlds stand on, as one progress bar with year marks. */
export function SharedProgress() {
  const { scn, paths, clocks } = useGame();
  if (!scn) return null;
  const H = scn.horizonMonths;
  const open = clocks.filter((_, wi) => !isFinished(paths, clocks, wi, H));
  const m = open.length ? Math.min(...open) : H;
  const years = Math.round(H / 12);
  return (
    <div className="sprog" role="progressbar" aria-valuemin={0} aria-valuemax={H} aria-valuenow={m} aria-label={`进度：第 ${m} 个月，共 ${years} 年`}>
      <span className="sprog-bar" aria-hidden="true">
        <span className="sprog-fill" style={{ width: `${(m / H) * 100}%` }} />
        {Array.from({ length: years - 1 }, (_, y) => <span key={y} className="sprog-year" style={{ left: `${((y + 1) * 12 / H) * 100}%` }} />)}
      </span>
      <span className="sprog-t">{m === 0 ? '决定那天' : monthLabel(m, scn)}<small> · 第 {Math.min(years, Math.floor(m / 12) + 1)}/{years} 年</small></span>
    </div>
  );
}

/** Controls for every world at once: play all / pause all and speed. `phone` (D61): the shared clock's labels say
 *  what the button does next, and it is off while a world waits for an answer (该你选了). */
export function MasterControls({ phone = false }: { phone?: boolean }) {
  const { scn, paths, clocks, playing, resume, speed, play, pause, setSpeed } = useGame();
  if (!scn) return null;
  const H = scn.horizonMonths;
  const any = playing.some(Boolean);
  const fresh = clocks.every((c) => c === 0) && !(phone && resume.some(Boolean));
  const allDone = paths.every((_, wi) => isFinished(paths, clocks, wi, H));
  const asking = phone && decisionQueue({ paths, clocks, playing, resume }, H).length > 0;
  const label = phone
    ? asking ? '👉 该你选了' : any ? '❚❚ 暂停' : fresh ? '▶ 开始' : allDone ? '↺ 重看' : '▶ 继续'
    : any ? '❚❚ 全部暂停' : fresh ? '▶ 开始推演' : allDone ? '↺ 全部重看' : '▶ 全部继续';
  return (
    <div className="master">
      <button className={`btn primary master-play${fresh && !any ? ' pulse' : ''}${asking ? ' asking' : ''}`} disabled={asking} onClick={() => (any ? pause() : play())}>{label}</button>
      <div className="seg" role="group" aria-label="速度">
        {([1, 2, 4] as Speed[]).map((s) => (
          <button key={s} className={speed === s ? 'on' : ''} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}×</button>
        ))}
      </div>
    </div>
  );
}
