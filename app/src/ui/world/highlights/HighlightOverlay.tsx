// A highlight over one world's stage: silky 3D-CG cinema cutscene, protagonist 3D-CG portrait cameo,
// real-number caption, a 跳过 button, and smooth fade in/out. When scenes play is decided by useWorldHighlights.ts.
import { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SCENE_META, sceneDuration, type Highlight } from './pick.ts';
import { avatarUrl, useCharacter } from '../characters.ts';
import './highlights.css';

const HighlightCanvas = lazy(() => import('./HighlightCanvas.tsx'));
const DARK = new Set(['overtime', 'layoff', 'sidejob', 'newyear']);
const STILL_MS = 2500;

/** A scene that fails to draw is skipped instead of taking the play screen down. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.warn('highlight scene failed, skipping it', e); this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** `who` names the world the scene belongs to ("世界 A · 留下"); `accent` is that world's colour. */
export function HighlightOverlay({ hl, speed, still, onDone, who, accent }: { hl: Highlight; speed: number; still: boolean; onDone: () => void; who: string; accent: string }) {
  const meta = SCENE_META[hl.scene];
  const dur = sceneDuration(hl);
  const charId = useCharacter((s) => s.id);
  // Faster playback shortens scenes (÷ min(speed, 2)); heavy scenes run a little slower.
  const rate = Math.min(speed, 2) * (hl.heavy ? 0.85 : 1);
  const [caption, setCaption] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [skip, setSkip] = useState(hl.heavy);
  const done = useRef(onDone);
  useLayoutEffect(() => { done.current = onDone; }, [onDone]);
  const left = useRef(false);
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finish = useCallback(() => {
    if (left.current) return;
    left.current = true;
    setLeaving(true);
    fadeTimer.current = setTimeout(() => {
      fadeTimer.current = null;
      done.current();
    }, 450);
  }, []);
  useEffect(() => () => {
    if (fadeTimer.current !== null) {
      clearTimeout(fadeTimer.current);
      fadeTimer.current = null;
    }
  }, []);
  useEffect(() => {
    if (hl.heavy) return;
    const h = setTimeout(() => setSkip(true), 1200);
    return () => clearTimeout(h);
  }, [hl.heavy]);
  useEffect(() => {
    if (!still) return;
    const h = setTimeout(finish, STILL_MS);
    return () => clearTimeout(h);
  }, [still, finish]);

  // Plays inside its own world's picture and covers exactly the world view (same size, so nothing on the page moves).
  return (
    <div className={`hl${leaving ? ' leaving' : ''}${hl.heavy ? ' heavy' : ''}${DARK.has(hl.scene) ? ' dark' : ''}`} role="status" aria-label={`${who}，${hl.title}：${caption}`} style={{ '--hl-accent': accent } as CSSProperties}>
      <SceneBoundary onError={finish}>
        <Suspense fallback={null}>
          <HighlightCanvas hl={hl} dur={dur} rate={rate} still={still} onCaption={setCaption} onEnd={finish} />
        </Suspense>
      </SceneBoundary>
      <div className="hl-cap">
        <span className="hl-actor" aria-hidden="true">
          <img src={avatarUrl(charId)} alt="" decoding="async" />
        </span>
        <div className="hl-cap-txt">
          <span className="hl-tag">{meta.group}</span>
          <b className="hl-title">{hl.title}</b>
        </div>
      </div>
      {caption && (
        <div className="hl-num">
          {caption.split(' · ').map((seg, i) => <span key={i} className="hl-seg">{i > 0 && ' · '}{seg}</span>)}
        </div>
      )}
      {skip && <button className="hl-skip" onClick={finish}>跳过</button>}
    </div>
  );
}
