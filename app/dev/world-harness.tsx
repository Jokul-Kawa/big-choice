// Dev-only harness for the world view (not part of the build): open /dev/world-harness.html on the dev server.
// Renders N world pictures side by side from a hand-set WorldVisual, so every look state can be screenshotted and
// measured. URL params (all optional):
//   n=1..3 worlds  w=<px per picture>  h=<px>  day=0..1  weather=sun|cloud|rain|storm  season=spring|summer|autumn|winter
//   face=joy|smile|flat|sad|cry  coins=0..28  debt=1  lit=<windows>  floors=3..6  jobless=1  home=1  commute=<min>
//   plant=0..5  milestone=1  cloud=1 (stress cloud)  focus=1 (key-moment close-up)  reduced=1  ou/ov=<office u,v>
//   char=ajie|xiaoyu|daxiong|yuanyuan
//   theme=default|sakura|snow|neon|golden  outfit=default|street|formal|cozy|pet_cat  (shop decorations, not saved)
// window.__w3d holds the renderers (renderer.info for draw calls); window.__fps(ms) measures frames per second.
/* oxlint-disable react/only-export-components -- a page entry, not a module */
import { createRoot } from 'react-dom/client';
import { Suspense, lazy, useRef } from 'react';
import { CHARACTERS, type CharacterId, type Face } from '../src/ui/world/characters.ts';
import type { Season, Weather, WorldVisual } from '../src/ui/world/visuals.ts';
import { WORLD_ACCENT } from '../src/ui/world/visuals.ts';
import type { Drag } from '../src/ui/world/world3d/shared.ts';
import '../src/index.css';
import { OUTFIT_IDS, THEME_IDS, useCosmetics, type OutfitId, type ThemeId } from '../src/shop/cosmetics.ts';

const World3D = lazy(() => import('../src/ui/world/world3d/World3D.tsx'));
const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
const n = num('n', 2), W = num('w', 560), H = num('h', Math.round(W * 272 / 400));
// Decorations from the URL go into the store without saving them (setState, not equip).
{
  const th = q.get('theme') as ThemeId | null, of = q.get('outfit') as OutfitId | null;
  if (th && (THEME_IDS as readonly string[]).includes(th)) useCosmetics.setState({ theme: th });
  if (of && (OUTFIT_IDS as readonly string[]).includes(of)) useCosmetics.setState({ outfit: of });
}

function visFor(i: number): WorldVisual {
  const face = (q.get('face') ?? (i === 1 ? 'flat' : 'smile')) as Face;
  const commute = num('commute', [25, 70, 45][i % 3]);
  const d = Math.min(1, Math.max(0.2, commute / 100)); // geometry.ts officeSpot
  const atHome = q.get('home') === '1' || q.get('jobless') === '1';
  return {
    day: num('day', 0.85), season: (q.get('season') ?? 'spring') as Season, weather: (q.get('weather') ?? 'sun') as Weather,
    face, mood: 0, employed: q.get('jobless') !== '1', atHome,
    prop: atHome ? (q.get('books') === '1' ? 'books' : 'suitcase') : 'none',
    burnout: false, stressCloud: q.get('cloud') === '1', coins: num('coins', [10, 16, 6][i % 3]), inDebt: q.get('debt') === '1',
    litWindows: num('lit', [1, 4, 0][i % 3]), floors: num('floors', [4, 6, 3][i % 3]),
    buildingKind: (q.get('kind') ?? ['default', 'big_company', 'startup'][i % 3]) as WorldVisual['buildingKind'],
    scenery: (q.get('scenery') ?? ['city', 'metro', 'hometown'][i % 3]) as WorldVisual['scenery'],
    ownsHome: q.get('own') === '1',
    hasPartner: q.get('partner') === '1',
    commuteMin: commute,
    office: { u: num('ou', 0.3 + 0.5 * d), v: num('ov', 0.62 - 0.42 * d) }, plantStage: num('plant', 2),
    milestone: q.get('milestone') === '1', boost: q.get('boost') === '1', t: 14,
  };
}

function One({ i }: { i: number }) {
  const overlay = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag>({ yaw: 0, pitch: 0, at: 0 });
  const accent = Object.values(WORLD_ACCENT)[i % 3];
  const look = CHARACTERS[(q.get('char') ?? ['ajie', 'xiaoyu', 'daxiong'][i % 3]) as CharacterId];
  return (
    <div ref={overlay} className="wv gl" style={{ width: W, height: H, aspectRatio: 'auto', flex: 'none' }}>
      <div className="wv-canvas">
        <Suspense fallback={null}>
          <World3D vis={visFor(i)} look={look} accent={accent} focus={q.get('focus') === '1'} active reducedMotion={q.get('reduced') === '1'} overlay={overlay} drag={drag} />
        </Suspense>
      </div>
    </div>
  );
}

function App() {
  return <div id="worlds" style={{ display: 'flex', gap: 12, padding: 12, alignItems: 'flex-start' }}>{Array.from({ length: n }, (_, i) => <One key={i} i={i} />)}</div>;
}

(window as unknown as { __fps: (ms: number) => Promise<{ fps: number; p95: number; max: number }> }).__fps = (ms) => new Promise((res) => {
  const t: number[] = [];
  const step = (now: number) => { t.push(now); if (now - t[0] < ms) requestAnimationFrame(step); else {
    const d = t.slice(1).map((v, j) => v - t[j]).sort((a, b) => a - b);
    res({ fps: (t.length - 1) / ((t[t.length - 1] - t[0]) / 1000), p95: d[Math.floor(d.length * 0.95)], max: d[d.length - 1] });
  } };
  requestAnimationFrame(step);
});
createRoot(document.getElementById('root')!).render(<App />);
