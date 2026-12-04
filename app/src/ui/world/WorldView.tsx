// One world's picture: the 3D tabletop model (world3d/World3D.tsx, lazy) or, without WebGL, the SVG Diorama.
// Exposes anchor positions as CSS variables (--a-head-x/y, --a-coins-x/y, …, fractions of the picture) so HTML
// overlays passed as children (speech bubble, money pops) follow the character in both renderers.
import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { World } from '../../engine/types.ts';
import type { MonthRecord } from '../../engine/sim.ts';
import type { GuessObject } from '../../content/copy.ts';
import { Diorama } from './Diorama.tsx';
import { overlaySpots } from './geometry.ts';
import { accentOf, worldVisual } from './visuals.ts';
import { avatarUrl, resolveCharacter, useCharacter, type Face } from './characters.ts';
import { useCosmetics } from '../../shop/cosmetics.ts';
import { KICK_EVENT, backdrop, hasWebGL, markNoWebGL, type Drag } from './world3d/shared.ts';

const MOOD_TAG: Record<Face, string> = { joy: '状态极佳', smile: '挺不错', flat: '平平静静', sad: '有点累', cry: '很疲惫' };

const World3D = lazy(() => import('./world3d/World3D.tsx'));

class GLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.warn('3D world failed, using the 2D picture', e); markNoWebGL(); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const TAGS: Array<[GuessObject, string]> = [['house', 'house'], ['office', 'office'], ['route', 'route'], ['coins', 'coins']];
const TAG_LABEL: Record<string, string> = { house: '房子', office: '公司', route: '通勤', coins: '存款' };

export interface WorldViewProps {
  world: World;
  wi: number;
  rec: MonthRecord | null;
  initialCash: number;
  tags: Partial<Record<GuessObject, number>>;
  onTag: (o: GuessObject) => void;
  reducedMotion: boolean;
  /** A key moment is open in this world: switch to the silky 3D-CG cinema portrait stage. */
  focus?: boolean;
  /** Prompt line displayed beside the 3D-CG character portrait while a key moment is open. */
  focusPrompt?: string;
  /** Another world is deciding: stop animating. */
  frozen?: boolean;
  /** Phone layout (D60): one finger swipes between worlds, so the picture turns with two fingers only (a mouse still drags). */
  twoFingerTurn?: boolean;
  /** Mount the live 3D WebGL canvas; when false (e.g. off-screen world in phone swipe), render lightweight 2D Diorama instead to save WebGL contexts. */
  mount3d?: boolean;
  /** Scenario profile hints (city tier & partner) for scenery & companion figure. */
  profile?: { cityTier?: number; hasPartner?: boolean };
  /** HTML overlays (speech bubble, money pop); position them with the --a-* variables. */
  children?: ReactNode;
}

export function WorldView({ world, wi, rec, initialCash, tags, onTag, reducedMotion, focus = false, focusPrompt, frozen = false, twoFingerTurn = false, mount3d = true, profile, children }: WorldViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag>({ yaw: 0, pitch: 0, at: 0 });
  const [onScreen, setOnScreen] = useState(true);
  const [gl, setGl] = useState(hasWebGL);
  const use3d = gl && mount3d;
  const charId = useCharacter((s) => s.id);
  const charCustom = useCharacter((s) => s.custom);
  const theme = useCosmetics((s) => s.theme);
  const vis = useMemo(() => worldVisual(world, rec, initialCash, profile), [world, rec, initialCash, profile]);
  const accent = accentOf(world, wi);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Two-finger turn (phone layout): the page's swipe keeps one finger; two fingers moving sideways turn the model.
  // touch-action on the canvas allows panning (CSS), so the first cancelable two-finger move is claimed here.
  useEffect(() => {
    const el = root.current?.querySelector<HTMLElement>('.wv-canvas');
    if (!twoFingerTurn || !el) return;
    let start: { x: number; yaw: number } | null = null;
    const mid = (e: TouchEvent) => (e.touches[0].clientX + e.touches[1].clientX) / 2;
    const down = (e: TouchEvent) => { start = e.touches.length === 2 ? { x: mid(e), yaw: drag.current.yaw } : null; };
    const move = (e: TouchEvent) => {
      if (!start || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      const d = drag.current;
      d.yaw = Math.max(-0.7, Math.min(0.7, start.yaw - ((mid(e) - start.x) / (el.clientWidth || 300)) * 1.6));
      d.at = performance.now();
      root.current?.dispatchEvent(new Event(KICK_EVENT));
    };
    const end = (e: TouchEvent) => { if (e.touches.length < 2) start = null; };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
    return () => { el.removeEventListener('touchstart', down); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); };
  }, [twoFingerTurn]);

  // SVG fallback: same anchor variables from the isometric geometry.
  const svgSpots = !use3d ? overlaySpots(world, rec) : null;
  const style = {
    '--backdrop': backdrop(vis.day, vis.weather, theme), // behind the 3D model while it loads (the scene paints the same colour)
    ...(svgSpots ? {
      '--a-head-x': `${svgSpots.head.x * 100}%`, '--a-head-y': `${svgSpots.head.y * 100}%`,
      '--a-coins-x': `${svgSpots.coins.x * 100}%`, '--a-coins-y': `${svgSpots.coins.y * 100}%`,
    } : {}),
  } as CSSProperties;

  const fallback = <Diorama world={world} rec={rec} initialCash={initialCash} tags={tags} onTag={onTag} reducedMotion={reducedMotion} />;

  const look = useMemo(() => resolveCharacter(charId, charCustom), [charId, charCustom]);
  const cinemaStage = focus ? (
    <div className={`cg-stage mood-${vis.face}${vis.stressCloud ? ' stress' : ''}`} style={{ '--cg-accent': accent } as CSSProperties}>
      <div className="cg-aura" aria-hidden="true" />
      <div className="cg-bust" aria-hidden="true">
        <img src={avatarUrl(look.id)} alt="" decoding="async" />
        <span className="cg-rim" />
      </div>
      <div className="cg-dialog">
        <div className="cg-meta">
          <b className="cg-name">{look.name}</b>
          <span className="cg-mood">{MOOD_TAG[vis.face]}</span>
          {vis.stressCloud && <span className="cg-stress">高压预警</span>}
        </div>
        {focusPrompt && <p className="cg-prompt" aria-live="polite">{focusPrompt}</p>}
      </div>
    </div>
  ) : null;

  if (!use3d) {
    return <div ref={root} className={`wv svg${focus ? ' focus' : ''}`} style={style} data-side={svgSpots && svgSpots.head.x > 0.62 ? 'left' : 'right'}>{fallback}{cinemaStage}{children}</div>;
  }

  const onDown = (e: ReactPointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (twoFingerTurn && e.pointerType !== 'mouse') return; // one finger swipes between worlds
    const start = { x: e.clientX, y: e.clientY, yaw: drag.current.yaw, pitch: drag.current.pitch };
    const el = e.currentTarget as HTMLElement;
    const w = el.clientWidth || 300;
    const move = (ev: PointerEvent) => {
      const d = drag.current;
      d.yaw = Math.max(-0.7, Math.min(0.7, start.yaw - ((ev.clientX - start.x) / w) * 1.6));
      if (ev.pointerType === 'mouse') d.pitch = Math.max(-0.2, Math.min(0.25, start.pitch + ((ev.clientY - start.y) / w) * 0.8));
      d.at = performance.now();
      root.current?.dispatchEvent(new Event(KICK_EVENT));
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const active = onScreen && !frozen && !reducedMotion;
  const summary = `${world.name}：${vis.employed ? (vis.atHome ? '在找工作' : '在上班') : '在家'}，心情${vis.mood.toFixed(1)}，${{ sun: '晴', cloud: '多云', rain: '下雨', storm: '暴雨' }[vis.weather]}，${vis.coins} 枚金币`;

  return (
    <div ref={root} className={`wv gl${focus ? ' focus' : ''}`} style={style} data-side="right">
      <div className="wv-canvas" onPointerDown={onDown} role="img" aria-label={summary} title={focus || frozen || twoFingerTurn ? undefined : '拖动可以转一转'}>
        <GLBoundary fallback={fallback}>
          <Suspense fallback={<div className="wv-loading" aria-label="正在加载 3D 沙盘"><span>🏙️ 正在搭建 3D 微缩城市…</span></div>}>
            <World3D vis={vis} look={look} accent={accent} focus={focus} active={active} asleep={frozen} reducedMotion={reducedMotion} overlay={root} drag={drag}
              onContextLost={() => { markNoWebGL(); setGl(false); }} />
          </Suspense>
        </GLBoundary>
      </div>
      {!focus && TAGS.map(([o, a]) => (tags[o] ? (
        <button key={o} className="qtag3" style={{ left: `var(--a-${a}-x, -99px)`, top: `var(--a-${a}-y, -99px)` }}
          aria-label={`${TAG_LABEL[o]}：${tags[o]}项估算`} title={`${TAG_LABEL[o]}有 ${tags[o]} 项是先估的，点一下改成你的真实情况`} onClick={() => onTag(o)}>?</button>
      ) : null))}
      {cinemaStage}
      {children}
    </div>
  );
}
