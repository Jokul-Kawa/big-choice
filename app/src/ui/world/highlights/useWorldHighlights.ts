// When a world's clock steps forward while playing, which highlight scenes play, in what order, and whether the
// clock must wait (a scene is playing, or waiting for the single highlight canvas another world holds).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MonthRecord, PendingKeyMoment } from '../../../engine/sim.ts';
import type { World } from '../../../engine/types.ts';
import { highlightKey, planHighlights, playsAt, type Highlight } from './pick.ts';
import { useHighlightLock, useHighlightSettings } from './store.ts';
import { hasWebGL } from '../world3d/shared.ts';

interface WorldHighlightArgs {
  wi: number;
  world: World;
  months: MonthRecord[];
  pending?: PendingKeyMoment;
  clock: number;
  on: boolean;
  horizon: number;
  initialCash: number;
  /** The world is on screen. Phone layout (D60): worlds off screen skip their scenes instead of queueing them, so a
   *  scene never holds a clock the player cannot see; one swiped away mid-scene drops it and goes on. Default true. */
  visible?: boolean;
}

/**
 * When this world's clock steps forward while playing, queues the highlights due at the new month (the month's
 * scene, the year-end recap, then a pending key moment's scene before its card). Returns the scene to show now
 * (only when this world holds the single canvas) and whether the clock must wait.
 */
export function useWorldHighlights({ wi, world, months, pending, clock, on, horizon, initialCash, visible = true }: WorldHighlightArgs) {
  const enabled = useHighlightSettings((s) => s.on);
  const [gl] = useState(hasWebGL); // the SVG fallback skips highlights entirely
  const plan = useMemo(() => (enabled && gl ? planHighlights(world, months, { horizon, initialCash, pending }) : []), [enabled, gl, world, months, horizon, initialCash, pending]);
  const [queue, setQueue] = useState<Highlight[]>([]);
  const active = enabled && visible;
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (!active && queue.length) setQueue([]);
  }
  const prev = useRef({ clock, on, world });
  const playedPre = useRef(new Set<number>());
  const { request, release } = useHighlightLock.getState();
  const first = useHighlightLock((s) => s.line[0]);

  useEffect(() => {
    const p = prev.current;
    prev.current = { clock, on, world };
    if (world !== p.world) playedPre.current.clear();
    if (clock === p.clock) return;
    if (clock < p.clock) for (const t of [...playedPre.current]) if (t > clock) playedPre.current.delete(t);
    if (clock !== p.clock + 1 || !p.on) { setQueue((q) => (q.length ? [] : q)); release(wi); return; } // a seek or restart: nothing plays
    // If this world is off-screen on phone (or highlights are disabled), skip scenes without queueing,
    // but still record any due preCard months so a skipped pre-decision highlight never plays after deciding.
    if (!active) {
      for (const h of plan) if (h.preCard && playsAt(h) === clock) playedPre.current.add(h.t);
      release(wi);
      return;
    }
    // A scene already played before a key-moment card isn't played again when its month is shown.
    const due = plan.filter((h) => playsAt(h) === clock && !(h.tier !== 'Y' && !h.preCard && playedPre.current.has(h.t)));
    const rank = (h: Highlight) => (h.preCard ? 2 : h.tier === 'Y' ? 1 : 0);
    due.sort((a, b) => rank(a) - rank(b));
    for (const h of due) if (h.preCard) playedPre.current.add(h.t);
    // Take a place in the canvas line now, not after the re-render: the clock's timer checks it when it fires
    // (on a busy main thread React may run that timer before re-rendering with the new queue).
    if (due.length) request(wi);
    setQueue((q) => (due.length || q.length ? due : q));
  }, [clock, on, world, plan, wi, request, release, active]);
  // Swiped away or disabled while a scene plays or waits: queue is cleared above and lock is released below.
  const waiting = active && queue.length > 0;
  useEffect(() => { if (waiting) request(wi); else release(wi); }, [waiting, wi, request, release]);
  useEffect(() => () => release(wi), [wi, release]);

  const current = waiting && first === wi ? queue[0] : null;
  const next = useCallback(() => setQueue((q) => q.slice(1)), []);
  return { current, currentKey: current ? highlightKey(current) : '', waiting, next };
}
