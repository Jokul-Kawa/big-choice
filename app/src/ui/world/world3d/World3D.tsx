// 3D miniature world (manual 9.1–9.2): architectural tabletop city model on a sleek plinth, warm sunlight with soft
// shadows, bevelled buildings, street furniture, and bloom + 4× MSAA on desktop. Drawn in code with three.js; loaded
// lazily by WorldView.tsx, and the SVG Diorama stays as the fallback when WebGL is unavailable.
//
// Every visual is driven by an engine number (manual 9.2). Inputs come from worldVisual() in ../visuals.ts.
// ┌──────────────────────────────────────┬────────────────────────────────────┬──────────────────────────────────────────────┐
// │ Visual                               │ Engine number                      │ Rule                                         │
// ├──────────────────────────────────────┼────────────────────────────────────┼──────────────────────────────────────────────┤
// │ Character face (5 expressions)       │ rec.mood                           │ > 4 / 1..4 / −1..1 / −4..−1 / < −4           │
// │ Character posture                    │ rec.mood (same 5 bands)            │ chest up when > 4, slumped when < −1         │
// │ Character look (4 presets)           │ save.character (player's pick)     │ characters.ts; not a number, a choice        │
// │ Character walks the commute          │ rec.employed && !rec.searching     │ loops home ⇄ office; speed ∝ commute minutes │
// │ Character at home with a suitcase    │ !rec.employed or rec.searching     │ stands at the door                           │
// │ Stress cloud over the head           │ 'burnout' flag, rec.workHours      │ burnout, or ≥ 55 work h/week                 │
// │ Office tower floors                  │ world.traits (company type)        │ 大厂 6, 国企 4, 创业 3, other 4               │
// │ Office distance + paving slabs       │ commuteMinutesOneWay               │ distance ∝ minutes (20–100 → near–far)       │
// │ Lit office windows (overtime)        │ rec.workHours                      │ 1 window per 5 h/week above 40; dark if jobless│
// │ Gold bars on the pallet              │ rec.cash                           │ (log10(cash) − 3) × 6, 0–28 bars             │
// │ Cracked ground + red board by pallet │ rec.cash < 0                       │ while in debt (the pallet is empty then)     │
// │ Sun angle (shadow length), light     │ rec.freeHours                      │ 40+ h/week = high warm sun, 5 h = low dusk   │
// │   colour and sky                     │                                    │   sun, darker evening sky                    │
// │ Warm house windows, lit city windows │ rec.freeHours (dusk)               │ lit when day < 0.45 (city windows also       │
// │                                      │                                    │   flicker at random: decoration, no number)  │
// │ Weather: clouds / rain / storm       │ rec.mood, 'burnout' flag           │ > 2 sun · −2..2 cloud · < −2 rain · < −5 storm│
// │ Ground, trees, snow, chimney smoke   │ rec.calMonth                       │ spring blossom, summer, autumn, winter snow  │
// │ Wet, glossy road                     │ weather (mood, 'burnout')          │ rain or storm                                │
// │ Lamps, shop signs, car lights        │ rec.freeHours (dusk)               │ glow when day < 0.45 (fade in over ~0.5 s)   │
// │ Potted tree by the door              │ rec.t (months since the decision)  │ grows one stage per year (0–5)               │
// │ Gold sparkles                        │ milestone event this month         │ 1 month                                      │
// │ Roof, flag, badge, plinth band colour│ world index (A/B/C)                │ accent colour                                │
// │ Camera zooms to the scene backdrop   │ pending key moment in this world   │ while the key-moment CG card is open         │
// │ "?" tags (HTML, in WorldView)        │ guessed inputs (manual 6.22)       │ anchored to house / office / path / coins    │
// │ Cars, birds, boat, steam, tree sway  │ —                                  │ decoration only (birds hide in the close-up) │
// └──────────────────────────────────────┴────────────────────────────────────┴──────────────────────────────────────────────┘
// Decorations (shop, D55): world theme = colour tokens + optional falling-particle layer (../themes.ts, ThemeFX.tsx),
// outfit = clothes / cap / tie / knit / a cat (../figure.ts OUTFITS). Neither changes any row above.
// Performance: baked static pieces per material (kit.ts), instancing for blocks/trees/windows/slabs/cars/bars, one
// 1024² shadow map, dpr ≤ 2. Phones / touch screens (D61): dpr ≤ 1.5 and 30 fps (FpsCap). Postprocessing (bloom + 4×
// MSAA) runs only on fine-pointer screens ≥ 700 px wide (`?nodof` / `?dof` override); frameloop is 'demand' off-screen.
import { Suspense, lazy, useEffect, useMemo, useRef, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Character3D } from './Character3D.tsx';
import { partnerLookFor, type CharacterLook } from '../characters.ts';
import type { Weather, WorldVisual } from '../visuals.ts';
import { KICK_EVENT, type Drag } from './shared.ts';
import { Birds, ModernBase, ModernCity, ModernHouse, ModernLights, ModernOffice, ModernSky, SceneryProps, StreetProps } from './ModernSet.tsx';
import { ThemeFX } from './ThemeFX.tsx';
import { useCosmetics, type OutfitId, type ThemeId } from '../../../shop/cosmetics.ts';
import { playSfx } from '../../../lib/sfx.ts';
import { INGOT, rbox } from './kit.ts';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const WorldPost = lazy(() => import('./WorldPost.tsx'));

import { BARS, BAR_S, DOOR_X, DOOR_Z, FIG, FLOOR_H, HH, HOME, LOBBY, OFFICE_W, PL, PLANT, ROAD_Z, WALK_Z, CAR_COLORS_M, hash, xz } from './layout.ts';

export interface World3DProps {
  vis: WorldVisual;
  look: CharacterLook;
  accent: string;
  /** Key moment open in this world: zoom to the character and stop walking. */
  focus: boolean;
  /** Render continuously (on screen, not frozen, motion allowed). */
  active: boolean;
  /** Hidden from view (a phone world swiped away, or a highlight covering it, D61): skip the redraw on each month change;
   *  it redraws once when it comes back. */
  asleep?: boolean;
  reducedMotion: boolean;
  /** Element that receives the CSS variables --a-<anchor>-x/y (fractions of the picture) for HTML overlays. */
  overlay: RefObject<HTMLElement | null>;
  /** Fired if the browser evicts this canvas's WebGL context, so WorldView can fall back to 2D. */
  onContextLost?: () => void;
}

/** Matte model paint. */
function Mat({ color, rough = 0.85, emissive, ei }: { color: string; rough?: number; emissive?: string; ei?: number }) {
  return <meshStandardMaterial color={color} roughness={rough} metalness={0} emissive={emissive ?? '#000'} emissiveIntensity={ei ?? 1} />;
}

/** Fill an instanced mesh once from a list of transforms (and optional colours). */
function useInstances(ref: RefObject<THREE.InstancedMesh | null>, items: Array<{ p: [number, number, number]; s?: [number, number, number]; r?: number; c?: string }>) {
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D(), col = new THREE.Color();
    items.forEach((it, i) => {
      o.position.set(...it.p); o.rotation.set(0, it.r ?? 0, 0); o.scale.set(...(it.s ?? [1, 1, 1])); o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (it.c) m.setColorAt(i, col.set(it.c));
    });
    m.count = items.length;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [ref, items]);
}

// ---------- the model ----------

function Flag({ accent, y }: { accent: string; y: number }) {
  const r = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (r.current) r.current.rotation.y = Math.sin(clock.elapsedTime * 2.5) * 0.2; });
  return <mesh ref={r} position={[0.55, y, 0.55]}><boxGeometry args={[0.012, 0.16, 0.28]} /><Mat color={accent} /></mesh>;
}

const SLAB_GEO = rbox(0.29, 0.024, 0.38, 0.01);
/** Paving slabs along the commute; the walk loop reads the same polyline, so their length is the commute. */
function Slabs({ route }: { route: THREE.Vector3[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => {
    const out: Array<{ p: [number, number, number]; r: number }> = [];
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i], b = route[i + 1], len = a.distanceTo(b), k = Math.max(1, Math.round(len / 0.34));
      const r = Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? 0 : Math.PI / 2;
      for (let j = 0; j < k; j++) { const p = a.clone().lerp(b, j / k); out.push({ p: [p.x, 0.012, p.z], r }); }
    }
    const e = route[route.length - 1];
    out.push({ p: [e.x, 0.012, e.z], r: 0 });
    return out.slice(0, 64);
  }, [route]);
  useInstances(ref, items);
  return (
    // Raised above the pavement tiles (top 0.038 vs the tiles' 0.02), so the commute path reads on the tiled pavement too.
    <instancedMesh ref={ref} args={[SLAB_GEO, undefined, 64]} receiveShadow position-y={0.014}>
      <meshStandardMaterial color="#7C8596" roughness={0.55} metalness={0.18} />
    </instancedMesh>
  );
}

/** Constant traffic on the road. Decoration only: it never changes with any number. It stops while the world waits at a
 *  key moment (time is paused then, and in the close-up a passing car fills the corner of the picture and pops). */
const CARS = 6;
/** Soft rounded car bodies (unit box, scaled per car). */
const CAR_GEO = new RoundedBoxGeometry(1, 1, 1, 3, 0.22);
const WHEEL_GEO = new THREE.CylinderGeometry(0.065, 0.065, 0.05, 14);
function Cars({ reduced, paused, dusk = false }: { reduced: boolean; paused: boolean; dusk?: boolean }) {
  const clock = useRef(0);
  const body = useRef<THREE.InstancedMesh>(null), cab = useRef<THREE.InstancedMesh>(null);
  const wheels = useRef<THREE.InstancedMesh>(null), lights = useRef<THREE.InstancedMesh>(null);
  // Same speed per lane and evenly spaced, so cars never drive through each other.
  const cars = useMemo(() => Array.from({ length: CARS }, (_, i) => ({ lane: i % 2 ? 1 : -1, speed: i % 2 ? 0.75 : 0.62, off: Math.floor(i / 2) / (CARS / 2) + (i % 2) * 0.17 })), []);
  const o = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    const c = new THREE.Color();
    for (let i = 0; i < CARS; i++) { body.current?.setColorAt(i, c.set(CAR_COLORS_M[i])); cab.current?.setColorAt(i, c.set('#3B4658')); }
    if (body.current?.instanceColor) body.current.instanceColor.needsUpdate = true;
    if (cab.current?.instanceColor) cab.current.instanceColor.needsUpdate = true;
  }, []);
  useFrame((_, dt) => {
    if (!paused) clock.current += Math.min(dt, 0.1);
    const t = reduced ? 0 : clock.current;
    const L = PL * 2 + 1.2;
    cars.forEach((c, i) => {
      const u = (t * c.speed / L + c.off) % 1;
      const x = (u * L - L / 2) * c.lane;
      const edge = THREE.MathUtils.clamp((PL - 0.1 - Math.abs(x)) / 0.4, 0, 1); // shrink away at the plinth edge
      for (const [m, y, dx, sx, sy, sz] of [[body.current, 0.1, 0, 0.82, 0.15, 0.36], [cab.current, 0.235, -0.06, 0.44, 0.13, 0.32]] as const) {
        if (!m) continue;
        o.position.set(x + dx * c.lane, y * edge, ROAD_Z + c.lane * 0.28);
        o.rotation.set(0, c.lane > 0 ? 0 : Math.PI, 0);
        o.scale.set(sx * edge, sy * edge, sz * edge);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
    });
    if (body.current) body.current.instanceMatrix.needsUpdate = true;
    if (cab.current) cab.current.instanceMatrix.needsUpdate = true;
    // Four wheels and front/rear lights per car (lights glow at dusk), same motion as the body.
    const wm = wheels.current, lm = lights.current;
    if (wm && lm) {
      cars.forEach((c, i) => {
        const u = (t * c.speed / L + c.off) % 1, x = (u * L - L / 2) * c.lane;
        const edge = THREE.MathUtils.clamp((PL - 0.1 - Math.abs(x)) / 0.4, 0, 1);
        for (let k = 0; k < 4; k++) {
          o.position.set(x + (k < 2 ? 0.25 : -0.25) * c.lane * edge, 0.065 * edge, ROAD_Z + c.lane * 0.28 + (k % 2 ? 0.16 : -0.16) * edge);
          o.rotation.set(Math.PI / 2, 0, 0);
          o.scale.setScalar(edge);
          o.updateMatrix();
          wm.setMatrixAt(i * 4 + k, o.matrix);
        }
        for (let k = 0; k < 2; k++) {
          o.position.set(x + (k ? -0.405 : 0.405) * c.lane * edge, 0.12 * edge, ROAD_Z + c.lane * 0.28);
          o.rotation.set(0, 0, 0);
          o.scale.set(0.03 * edge, 0.045 * edge, 0.28 * edge);
          o.updateMatrix();
          lm.setMatrixAt(i * 2 + k, o.matrix);
        }
      });
      wm.instanceMatrix.needsUpdate = true;
      lm.instanceMatrix.needsUpdate = true;
    }
  });
  useEffect(() => {
    const m = lights.current;
    if (!m) return;
    const c = new THREE.Color();
    for (let i = 0; i < CARS; i++) for (let k = 0; k < 2; k++) m.setColorAt(i * 2 + k, k ? (dusk ? c.setRGB(1.6, 0.18, 0.12) : c.set('#C8453C')) : (dusk ? c.setRGB(2.2, 2.0, 1.5) : c.set('#F2F4F8')));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [dusk]);
  return (
    <group>
      <instancedMesh ref={body} args={[CAR_GEO, undefined, CARS]} castShadow frustumCulled={false}><meshStandardMaterial color="#FFFFFF" roughness={0.2} metalness={0.45} envMapIntensity={1.5} /></instancedMesh>
      <instancedMesh ref={cab} args={[CAR_GEO, undefined, CARS]} castShadow frustumCulled={false}><meshStandardMaterial color="#FFFFFF" roughness={0.08} metalness={0.6} envMapIntensity={1.8} /></instancedMesh>
      <instancedMesh ref={wheels} args={[WHEEL_GEO, undefined, CARS * 4]} frustumCulled={false}><meshStandardMaterial color="#2A2F3C" roughness={0.6} /></instancedMesh>
      <instancedMesh ref={lights} args={[undefined, undefined, CARS * 2]} frustumCulled={false}><boxGeometry /><meshBasicMaterial toneMapped /></instancedMesh>
    </group>
  );
}

/** Gold bars stack on a pallet as savings grow (one bar = one old coin); they drop in one by one. */
const BAR_MAX = 28;
function GoldBars({ n, reduced }: { n: number; reduced: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const shown = useRef<number[]>(Array(BAR_MAX).fill(0)); // 0..1 drop progress per bar
  const jingle = useRef(0);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    if (jingle.current > 0) jingle.current = Math.max(0, jingle.current - dt * 2.2);
    const jg = reduced ? 0 : jingle.current;
    for (let i = 0; i < BAR_MAX; i++) {
      const target = i < n ? 1 : 0;
      const cur = shown.current[i];
      // Move toward the target and stop there (a landed bar used to sink back every other frame, so the stack jittered).
      shown.current[i] = reduced || target === cur ? target : target > cur ? Math.min(1, cur + dt * 3.2) : Math.max(0, cur - dt * 4);
      const k = shown.current[i];
      // Snappy tactile landing bounce as new gold bars drop onto the pallet (plus click-to-jingle easter egg).
      const drop = k < 1 ? (1 - k) * (1 - k) * 0.95 + Math.sin(k * Math.PI * 2.5) * (1 - k) * 0.08 : 0;
      const hop = jg > 0 && k >= 0.99 ? Math.abs(Math.sin(jg * Math.PI * 2.4 + i * 0.28)) * jg * 0.085 : 0;
      const layer = Math.floor(i / 4), j = i % 4, turn = layer % 2;
      const a = (j % 2 - 0.5) * 0.15, b = (Math.floor(j / 2) - 0.5) * 0.3;
      o.position.set(BARS[0] + (turn ? b : a), 0.09 + layer * 0.07 + Math.max(0, drop) + hop, BARS[1] + (turn ? a : b));
      o.rotation.set(0, turn ? 0 : Math.PI / 2, 0);
      o.scale.setScalar(k < 0.02 ? 0 : Math.min(1, k * 1.4));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group onClick={(e) => {
      if (e.delta > 5 || n <= 0) return;
      e.stopPropagation();
      jingle.current = 1;
      playSfx('coin');
    }}>
      {/* machined dark-titanium architectural vault tray */}
      <group position={[BARS[0], 0, BARS[1]]} scale={BAR_S}>
        {[-0.26, 0, 0.26].map((z) => <mesh key={z} position={[0, 0.018, z]} castShadow receiveShadow geometry={rbox(0.66, 0.036, 0.1, 0.01)}><meshStandardMaterial color="#232936" roughness={0.42} metalness={0.55} /></mesh>)}
        {[-0.26, -0.13, 0, 0.13, 0.26].map((x) => <mesh key={x} position={[x, 0.047, 0]} castShadow receiveShadow geometry={rbox(0.11, 0.022, 0.66, 0.008)}><meshStandardMaterial color="#343D4F" roughness={0.36} metalness={0.62} /></mesh>)}
      </group>
      <instancedMesh ref={ref} args={[INGOT, undefined, BAR_MAX]} castShadow frustumCulled={false} scale={BAR_S} position={[BARS[0] * (1 - BAR_S), 0, BARS[1] * (1 - BAR_S)]}>
        <meshStandardMaterial color="#E8BE5E" metalness={0.86} roughness={0.2} emissive="#6E4A08" emissiveIntensity={0.28} envMapIntensity={2.0} />
      </instancedMesh>
    </group>
  );
}

/** Potted tree by the door: one growth stage per year since the decision. */
function Plant({ stage }: { stage: number }) {
  const h = 0.06 + stage * 0.11;
  const r = 0.06 + stage * 0.035;
  return (
    <group position={[PLANT[0], 0, PLANT[1]]}>
      <mesh position-y={0.07} castShadow><cylinderGeometry args={[0.1, 0.075, 0.14, 12]} /><Mat color="#B0603C" /></mesh>
      <mesh position-y={0.14 + h / 2} castShadow><cylinderGeometry args={[0.012 + stage * 0.003, 0.016 + stage * 0.004, h, 6]} /><Mat color="#6B5442" /></mesh>
      <mesh position-y={0.14 + h + r * 0.6} castShadow scale={[1, 0.9, 1]}><icosahedronGeometry args={[r, 1]} /><Mat color="#5E8A4E" rough={0.95} /></mesh>
      {stage >= 2 && <mesh position={[r * 0.6, 0.14 + h + r * 0.1, r * 0.3]} castShadow><icosahedronGeometry args={[r * 0.6, 1]} /><Mat color="#6F9A5A" rough={0.95} /></mesh>}
      {stage >= 3 && Array.from({ length: stage - 2 }, (_, i) => (
        <mesh key={i} position={[Math.sin(i * 2.4) * r * 0.8, 0.14 + h + r * (0.7 + 0.2 * Math.cos(i)), Math.cos(i * 2.4) * r * 0.8]}>
          <sphereGeometry args={[0.03, 8, 6]} /><Mat color="#E8B84A" emissive="#5A3E00" ei={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/** Flat-bottomed cluster of seven soft puffs per cloud. */
const CLOUD_PUFFS = [[0, 0.05, 0, 0.5], [0.5, -0.05, 0.08, 0.4], [-0.5, -0.06, 0, 0.38], [0.15, 0.3, -0.08, 0.36], [-0.25, 0.22, 0.12, 0.32], [0.88, -0.12, 0, 0.27], [-0.86, -0.13, -0.05, 0.26]];
const CLOUD_BASES = [[-4.6, 3.3, 0.6], [1.4, 4.1, -3.9], [-1.8, 4.2, -3.0], [3.8, 3.5, -0.8]];
/** Soft cotton clouds hung over the model; more and darker with worse weather. */
function Clouds({ weather, reduced }: { weather: Weather; reduced: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const n = weather === 'sun' ? 1 : weather === 'cloud' ? 3 : 4;
  const color = { sun: '#CBD5E1', cloud: '#94A3B8', rain: '#64748B', storm: '#475569' }[weather];
  const o = useMemo(() => new THREE.Object3D(), []);
  const NP = CLOUD_PUFFS.length;
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = reduced ? 0 : clock.elapsedTime;
    const s = weather === 'sun' ? 0.5 : 0.7;
    for (let c = 0; c < 4; c++) for (let p = 0; p < NP; p++) {
      const i = c * NP + p, [bx, by, bz] = CLOUD_BASES[c], [px, py, pz, r] = CLOUD_PUFFS[p];
      o.position.set(bx + Math.sin(t * (0.12 + c * 0.04) + bz) * 0.7 + px * s, by + py * s, bz + pz * s);
      o.scale.set(c < n ? r * s : 0, c < n ? r * s * 0.78 : 0, c < n ? r * s : 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 4 * NP]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 2]} />
      <meshStandardMaterial color={color} roughness={1} emissive={color} emissiveIntensity={0.18} />
    </instancedMesh>
  );
}

const DROPS = 320;
function Rain({ heavy }: { heavy: boolean }) {
  const { geo, arr } = useMemo(() => {
    const a = new Float32Array(DROPS * 6);
    for (let i = 0; i < DROPS; i++) {
      const x = (hash(i, 40) - 0.5) * PL * 2, y = hash(i, 41) * 6, z = (hash(i, 42) - 0.5) * PL * 2;
      a.set([x, y, z, x - 0.03, y - 0.3, z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    return { geo: g, arr: a };
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, dt) => {
    const v = dt * (heavy ? 9 : 6.5);
    // Moving the drops in place each frame is the point (three.js buffers are mutable by design).
    // oxlint-disable-next-line react/immutability
    for (let i = 0; i < DROPS; i++) { let y = arr[i * 6 + 1] - v; if (y < 0) y += 6; arr[i * 6 + 1] = y; arr[i * 6 + 4] = y - 0.3; }
    // oxlint-disable-next-line react/immutability
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <lineSegments geometry={geo} frustumCulled={false}>
      <lineBasicMaterial color="#A8B4C0" transparent opacity={heavy ? 0.6 : 0.45} />
    </lineSegments>
  );
}

const SPARKLE_COLORS = ['#FFD447', '#FFF0A6', '#FF9F6E', '#6BE5C8'];
function Sparkles({ y, rich = false }: { y: number; rich?: boolean }) {
  const r = useRef<THREE.Group>(null);
  const n = rich ? 10 : 6;
  useFrame(({ clock }) => {
    const g = r.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.rotation.y = t * 1.7;
    g.children.forEach((c, i) => {
      const u = (t * 0.65 + i / n) % 1;
      const rad = 0.28 + u * 0.26;
      const a = (i / n) * Math.PI * 2;
      c.position.set(Math.cos(a) * rad, y + u * 1.15, Math.sin(a) * rad);
      c.rotation.set(t * 3 + i, t * 2, i);
      c.scale.setScalar(Math.sin(u * Math.PI) * 1.15);
    });
  });
  return (
    <group ref={r}>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i}><octahedronGeometry args={[0.048, 0]} /><meshBasicMaterial color={SPARKLE_COLORS[i % SPARKLE_COLORS.length]} /></mesh>
      ))}
    </group>
  );
}

// ---------- camera, depth of field, overlays ----------

const CAM_YAW = Math.PI / 4, CAM_PITCH = 0.6, CAM_DIST = 23;
/** The picture's designed shape (width / height); the camera keeps the board's full width at narrower shapes. */
const BASE_ASPECT = 400 / 272;
/** The D52 board with its deep plinth is taller than the old one: step back a little at every shape so its top and base stay in frame. */
const WIDE_FIT = 1.15;
/** Key-moment atmospheric establishing shot: softly frames the architectural district behind the silky 3D-CG character stage. */
const FOCUS_PITCH = 0.28, FOCUS_DIST = 6.8;
const focusDist = (width: number, height: number) => {
  const aspect = width / Math.max(1, height);
  return THREE.MathUtils.clamp(FOCUS_DIST * Math.max(0.92, aspect * 0.78), 6.2, 8.6);
};
const LOOK_HOME = new THREE.Vector3(0.2, 0.2, 0.3);
/** Offset gently upward into the illuminated skyline/street atmosphere behind the CG stage. */
const FACE_OFFSET = new THREE.Vector3(0, 0.25, 0);

/** Shared between the camera rig and the depth-of-field pass: distance from the camera to what it looks at. */
interface View { focusDist: number }

/** Gentle idle sway, a little drag to rotate (springs back), and a zoom onto the character's face during a key moment. */
function CameraRig({ focus, drag, focusTarget, reduced, view, overlay }: { focus: boolean; drag: RefObject<Drag>; focusTarget: RefObject<THREE.Object3D | null>; reduced: boolean; view: RefObject<View>; overlay: RefObject<HTMLElement | null> }) {
  const look = useRef(LOOK_HOME.clone());
  // Key moment on a desktop: the card slides up over the lower part of the picture. Lift the face into the middle of
  // the part that stays visible (shift of the image as a fraction of its height; measured every few frames).
  const lift = useRef({ cur: 0, goal: 0, n: 0, wasFocus: false });
  const cur = useRef({ yaw: CAM_YAW, pitch: CAM_PITCH, dist: CAM_DIST });
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, clock, scene, size, invalidate }, dt) => {
    const d = drag.current!;
    const t = clock.elapsedTime;
    // Spring back after letting go. The drag state is a mutable ref shared with WorldView's pointer handlers.
    // oxlint-disable-next-line react/immutability
    if (performance.now() - d.at > 2500) { d.yaw *= 0.97; d.pitch *= 0.97; }
    // The idle sway is cut to a fifth in the key-moment close-up (moving edges read as flicker while reading the card).
    const calm = focus ? 0.2 : 1;
    const idle = reduced ? 0 : Math.sin(t * 0.25) * 0.07 * calm;
    const goal = {
      yaw: CAM_YAW + d.yaw + idle,
      pitch: (focus ? FOCUS_PITCH : CAM_PITCH) + d.pitch + (reduced ? 0 : Math.sin(t * 0.18) * 0.02 * calm),
      // The picture's shape follows the free height (play screen fits the window): narrower than the designed 400:272,
      // step back so the whole board still fits side to side; wider shows more around it at the same size.
      dist: focus ? focusDist(size.width, size.height) : CAM_DIST * Math.max(WIDE_FIT, BASE_ASPECT / Math.max(0.3, size.width / Math.max(1, size.height))),
    };
    const k = reduced ? 1 : 1 - Math.exp(-dt * 3);
    cur.current.yaw += (goal.yaw - cur.current.yaw) * k;
    cur.current.pitch += (goal.pitch - cur.current.pitch) * k;
    // Zoom in log space so the long way in (21 → 2.3) feels even.
    cur.current.dist = Math.exp(Math.log(cur.current.dist) + (Math.log(goal.dist) - Math.log(cur.current.dist)) * k);
    if (focus && focusTarget.current) focusTarget.current.getWorldPosition(tmp).add(FACE_OFFSET); else tmp.copy(LOOK_HOME);
    // With frameloop 'demand' (off-screen, reduced motion) keep asking for frames until the camera has settled; the
    // walker may also have moved the head after this frame's camera update.
    if (look.current.distanceToSquared(tmp) > 1e-5 || Math.abs(goal.dist - cur.current.dist) > 1e-3) invalidate();
    look.current.lerp(tmp, k);
    const { yaw, pitch, dist } = cur.current;
    camera.position.set(look.current.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.current.y + Math.sin(pitch) * dist, look.current.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(look.current);
    // Keep the depth range tight around the model (better depth precision for the blur), and the haze just behind it.
    const cam = camera as THREE.PerspectiveCamera;
    const near = Math.max(0.05, dist * 0.08), far = dist + 32;
    if (Math.abs(cam.near - near) > 1e-3 || Math.abs(cam.far - far) > 1e-3) { cam.near = near; cam.far = far; cam.updateProjectionMatrix(); }
    if (scene.fog instanceof THREE.Fog) { scene.fog.near = dist + 5; scene.fog.far = dist + 30; }
    // The view ref is a mutable channel to the depth-of-field pass.
    // oxlint-disable-next-line react/immutability
    view.current!.focusDist = dist;

    const L = lift.current;
    if (L.wasFocus !== focus) { L.wasFocus = focus; L.n = 0; }
    if (L.n++ % 4 === 0) {
      L.goal = 0;
      const wv = overlay.current, card = focus ? wv?.closest('.world')?.querySelector('.km-card') : null;
      const c = card?.getBoundingClientRect(), a = wv?.getBoundingClientRect();
      // Only a card over the picture lifts it (phone landscape, D60: the card sits beside the picture).
      if (a && c && c.left < a.right - 1 && c.right > a.left + 1) {
        const top = c.top;
        const visible = THREE.MathUtils.clamp((top - a.top) / Math.max(1, a.height), 0, 1);
        if (visible < 0.95) L.goal = THREE.MathUtils.clamp(0.5 - visible * 0.42, 0, 0.44);
      }
    }
    const lk = reduced ? 1 : 1 - Math.exp(-dt * 5.5);
    L.cur += (L.goal - L.cur) * lk;
    if (Math.abs(L.goal - L.cur) < 1e-4) L.cur = L.goal;
    else invalidate();
    if (L.cur > 1e-4) {
      const w = size.width, h = size.height, oy = L.cur * h;
      if (!cam.view || Math.abs(cam.view.offsetY - oy) > 0.01 || cam.view.fullWidth !== w || cam.view.fullHeight !== h) { cam.setViewOffset(w, h, 0, oy, w, h); invalidate(); }
    } else if (cam.view?.enabled) cam.clearViewOffset();
  });
  return null;
}

/** Handles WebGL context loss and cleans up dev debug handles on unmount. */
function GlLifecycle({ onContextLost }: { onContextLost?: () => void }) {
  const { gl, scene } = useThree();
  const cbRef = useRef(onContextLost);
  useEffect(() => { cbRef.current = onContextLost; }, [onContextLost]);
  useEffect(() => {
    const dom = gl.domElement;
    const onLost = (e: Event) => { e.preventDefault(); cbRef.current?.(); };
    dom.addEventListener('webglcontextlost', onLost, false);
    const g = import.meta.env.DEV ? (globalThis as unknown as { __w3d?: THREE.WebGLRenderer[]; __w3dScenes?: THREE.Scene[] }) : null;
    if (g) { (g.__w3d ??= []).push(gl); (g.__w3dScenes ??= []).push(scene); }
    return () => {
      dom.removeEventListener('webglcontextlost', onLost, false);
      if (g?.__w3d) g.__w3d = g.__w3d.filter((x) => x !== gl);
      if (g?.__w3dScenes) g.__w3dScenes = g.__w3dScenes.filter((x) => x !== scene);
    };
  }, [gl, scene]);
  return null;
}

/** Depth of field costs a second render of the scene: only on wide fine-pointer screens (URL ?dof / ?nodof override). */
function wantDof(): boolean {
  if (typeof window === 'undefined') return false;
  const q = window.location.search;
  if (/[?&]nodof\b/.test(q)) return false;
  if (/[?&]dof\b/.test(q)) return true;
  return window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 700;
}

const ANCHORS = ['head', 'coins', 'house', 'office', 'route'] as const;
export type AnchorName = (typeof ANCHORS)[number];

/** Projects anchors to the picture and writes --a-<name>-x / -y (0..1) on the overlay element; flips bubbles near the right edge. */
function Projector({ anchors, overlay }: { anchors: Record<AnchorName, RefObject<THREE.Object3D | null>>; overlay: RefObject<HTMLElement | null> }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  const last = useRef<Record<string, number>>({});
  useFrame(({ camera }) => {
    const el = overlay.current;
    if (!el) return;
    for (const name of ANCHORS) {
      const o = anchors[name].current;
      if (!o) continue;
      o.getWorldPosition(v).project(camera);
      const x = (v.x + 1) / 2, y = (1 - v.y) / 2;
      for (const [k, val] of [[`--a-${name}-x`, x], [`--a-${name}-y`, y]] as const) {
        if (Math.abs((last.current[k] ?? -1) - val) > 0.0004) { el.style.setProperty(k, `${(val * 100).toFixed(3)}%`); last.current[k] = val; }
      }
      // Writing to the overlay DOM node each frame is the point (no React re-render per frame).
      // oxlint-disable-next-line react/immutability
      if (name === 'head') el.dataset.side = x > 0.62 ? 'left' : 'right';
    }
  });
  return null;
}

/** Walks the commute loop: home → office, pause, back, pause. Freezes while a key moment is open. */
function Walker(props: { route: THREE.Vector3[]; atHome: boolean; commuteMin: number; focus: boolean; reduced: boolean; look: CharacterLook; vis: WorldVisual; accent: string; head: RefObject<THREE.Object3D | null>; outfit: OutfitId }) {
  const { route, atHome, commuteMin, focus, reduced, look, vis, accent, head, outfit } = props;
  const g = useRef<THREE.Group>(null);
  const spark = useRef<THREE.Group>(null);
  const walk = useRef(0);
  const clock = useRef(0.6);
  const hop = useRef(0);
  const lens = useMemo(() => {
    const l = [0];
    for (let i = 1; i < route.length; i++) l.push(l[i - 1] + route[i].distanceTo(route[i - 1]));
    return l;
  }, [route]);
  const at = (s: number, out: THREE.Vector3) => {
    const L = lens[lens.length - 1], d = THREE.MathUtils.clamp(s, 0, 1) * L;
    let i = 1;
    while (i < lens.length - 1 && lens[i] < d) i++;
    const f = (d - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1]);
    return out.copy(route[i - 1]).lerp(route[i], f);
  };
  const p = useMemo(() => new THREE.Vector3(), []), q = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }, dt) => {
    const o = g.current;
    if (!o) return;
    if (hop.current > 0) hop.current = Math.max(0, hop.current - dt * 1.25);
    const hp = reduced ? 0 : hop.current;
    const hopY = hp > 0 ? Math.sin(hp * Math.PI) * 0.34 : 0;
    const hopSpin = hp > 0 ? (1 - hp) * Math.PI * 2 : 0;
    const hopStretch = hp > 0 ? (hp < 0.22 ? 1 - Math.sin((hp / 0.22) * Math.PI) * 0.16 : 1 + Math.sin(hp * Math.PI) * 0.12) : 1;
    o.scale.set(FIG / Math.sqrt(hopStretch), FIG * hopStretch, FIG / Math.sqrt(hopStretch));
    if (spark.current) {
      spark.current.visible = hp > 0.02;
      if (hp > 0.02) {
        spark.current.rotation.y = (1 - hp) * 5;
        spark.current.scale.setScalar(Math.sin(hp * Math.PI) * 1.1);
      }
    }
    const camYaw = Math.atan2(camera.position.x - o.position.x, camera.position.z - o.position.z);
    // Editorial 3/4 stance when standing/focused (head turns back gently toward lens inside Character3D)
    const poiseYaw = camYaw - 0.34;
    if (atHome) {
      o.position.set(DOOR_X + 0.38, hopY, DOOR_Z + 0.2);
      walk.current = 0;
      o.rotation.y = poiseYaw + hopSpin;
      return;
    }
    const legT = 2.6 + commuteMin / 20, pause = 1.4, period = 2 * (legT + pause);
    if (!focus && !reduced) clock.current = (clock.current + dt) % period;
    const c = reduced ? legT + pause * 0.5 : clock.current;
    let s: number, moving: boolean, dir = 1;
    if (c < legT) { s = c / legT; moving = true; }
    else if (c < legT + pause) { s = 1; moving = false; }
    else if (c < 2 * legT + pause) { s = 1 - (c - legT - pause) / legT; moving = true; dir = -1; }
    else { s = 0; moving = false; }
    if (focus) moving = false;
    at(s, p);
    at(s + 0.02 * dir, q);
    o.position.set(p.x, hopY, p.z);
    walk.current += ((moving ? 1 : 0) - walk.current) * Math.min(1, dt * 8);
    const heading = Math.atan2(q.x - p.x, q.z - p.z);
    const goal = (moving ? heading : poiseYaw) + hopSpin;
    const diff = Math.atan2(Math.sin(goal - o.rotation.y), Math.cos(goal - o.rotation.y));
    o.rotation.y += diff * (reduced || hp > 0 ? 1 : Math.min(1, dt * 7));
  });
  return (
    <group ref={g} visible={!focus} scale={FIG} onClick={(e) => {
      if (e.delta > 5 || focus) return;
      e.stopPropagation();
      hop.current = 1;
      playSfx('good');
    }}>
      <Character3D look={look} face={vis.face} accent={accent} walk={walk} prop={vis.prop} umbrella={(vis.weather === 'rain' || vis.weather === 'storm') && !focus} stressCloud={vis.stressCloud} headAnchor={head} still={focus} celebrate={(vis.milestone || vis.boost) && !focus} outfit={outfit} />
      {/* Gentle close-up studio sculpt lighting (subtle side fill + crisp cyan rim) so skin never washes out white */}
      {focus && (
        <>
          <pointLight position={[-0.88, 1.24, 0.85]} color="#FFEBD4" intensity={0.42} distance={3.4} decay={2} />
          <pointLight position={[0.76, 1.1, -0.74]} color="#67D4F5" intensity={1.55} distance={2.8} decay={2} />
        </>
      )}
      {(vis.milestone || vis.boost) && <Sparkles y={0.28} rich={vis.milestone} />}
      <group ref={spark} visible={false} position-y={0.95}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.cos((i / 5) * Math.PI * 2) * 0.34, 0.14, Math.sin((i / 5) * Math.PI * 2) * 0.34]}>
            <octahedronGeometry args={[0.045, 0]} />
            <meshBasicMaterial color={SPARKLE_COLORS[i % SPARKLE_COLORS.length]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Companion standing by the garden when the player's profile has a partner (dual-figure miniature storytelling). */
function PartnerFigure({ look, vis, accent, reduced }: { look: CharacterLook; vis: WorldVisual; accent: string; reduced: boolean }) {
  const g = useRef<THREE.Group>(null);
  const walk = useRef(0);
  const hop = useRef(0);
  const partner = useMemo(() => partnerLookFor(look.id), [look.id]);
  const face = vis.face === 'cry' ? 'sad' : vis.face === 'sad' ? 'flat' : 'smile';
  useFrame(({ clock }, dt) => {
    const o = g.current;
    if (!o) return;
    if (hop.current > 0) hop.current = Math.max(0, hop.current - dt * 1.4);
    const hp = reduced ? 0 : hop.current;
    o.position.y = hp > 0 ? Math.sin(hp * Math.PI) * 0.24 : 0;
    o.rotation.y = 0.42 + (reduced ? 0 : Math.sin(clock.elapsedTime * 0.9) * 0.12) + (hp > 0 ? (1 - hp) * Math.PI * 2 : 0);
  });
  return (
    <group ref={g} position={[HOME[0] + 1.12, 0, DOOR_Z + 0.18]} scale={FIG * 0.96} onClick={(e) => {
      if (e.delta > 5) return;
      e.stopPropagation();
      hop.current = 1;
      playSfx('good');
    }}>
      <Character3D look={partner} face={face} accent={accent} walk={walk} umbrella={vis.weather === 'rain' || vis.weather === 'storm'} wave={!vis.inDebt} celebrate={vis.milestone} />
    </group>
  );
}

function Scene({ vis, look, accent, focus, reducedMotion, overlay, drag, dof, low, theme, outfit }: Omit<World3DProps, 'active' | 'onContextLost'> & { drag: RefObject<Drag>; dof: boolean; low: boolean; theme: ThemeId; outfit: OutfitId }) {
  const head = useRef<THREE.Object3D>(null), coins = useRef<THREE.Object3D>(null), house = useRef<THREE.Object3D>(null);
  const office = useRef<THREE.Object3D>(null), routeA = useRef<THREE.Object3D>(null);
  const anchors = useMemo(() => ({ head, coins, house, office, route: routeA }), []);
  const view = useRef<View>({ focusDist: CAM_DIST });
  const [ox, oz] = xz(vis.office.u, vis.office.v);
  const officeH = vis.floors * FLOOR_H + LOBBY;
  const route = useMemo(() => {
    const endZ = oz + OFFICE_W / 2 + 0.3;
    return [new THREE.Vector3(DOOR_X, 0, DOOR_Z + 0.25), new THREE.Vector3(DOOR_X, 0, WALK_Z), new THREE.Vector3(ox, 0, WALK_Z), new THREE.Vector3(ox, 0, Math.min(endZ, WALK_Z - 0.01))];
  }, [ox, oz]);
  const routeMid = route[2];
  const dusk = vis.day < 0.45;
  const wet = vis.weather === 'rain' || vis.weather === 'storm';

  return (
    <>
      <ModernSky day={vis.day} weather={vis.weather} theme={theme} />
      <CameraRig focus={focus} drag={drag} focusTarget={head} reduced={reducedMotion} view={view} overlay={overlay} />
      {dof && <Suspense fallback={null}><WorldPost view={view} /></Suspense>}
      <Projector anchors={anchors} overlay={overlay} />
      <ModernLights day={vis.day} weather={vis.weather} theme={theme} low={low} />
      <ModernBase season={vis.season} accent={accent} inDebt={vis.inDebt} weather={vis.weather} theme={theme} />
      <ModernCity ox={ox} oz={oz} season={vis.season} dusk={1 - vis.day} reduced={reducedMotion} theme={theme} />
      <ModernHouse accent={accent} warm={dusk} season={vis.season} reduced={reducedMotion} theme={theme} ownsHome={vis.ownsHome} />
      <ModernOffice x={ox} z={oz} floors={vis.floors} lit={vis.litWindows} employed={vis.employed} accent={accent} dusk={dusk} reduced={reducedMotion} kind={vis.buildingKind}
        flag={<Flag accent={accent} y={vis.floors * FLOOR_H + LOBBY + 0.66} />} />
      <StreetProps dusk={dusk} ox={ox} season={vis.season} reduced={reducedMotion} />
      <SceneryProps scenery={vis.scenery} season={vis.season} accent={accent} dusk={dusk} paused={focus} reduced={reducedMotion} />
      {!focus && <Birds reduced={reducedMotion} />}
      <ThemeFX theme={theme} season={vis.season} dusk={dusk} reduced={reducedMotion} />
      <Slabs route={route} />
      <Cars reduced={reducedMotion} paused={focus} dusk={dusk} />
      <GoldBars n={vis.coins} reduced={reducedMotion} />
      <Plant stage={vis.plantStage} />
      <Walker route={route} atHome={vis.atHome} commuteMin={vis.commuteMin} focus={focus} reduced={reducedMotion} look={look} vis={vis} accent={accent} head={head} outfit={outfit} />
      {vis.hasPartner && !focus && <PartnerFigure look={look} vis={vis} accent={accent} reduced={reducedMotion} />}
      {/* anchors for HTML overlays */}
      <object3D ref={coins} position={[BARS[0], 0.95, BARS[1]]} />
      <object3D ref={house} position={[HOME[0], HH + 0.9, HOME[1]]} />
      <object3D ref={office} position={[ox + 0.85, officeH + 0.2, oz + 0.85]} />
      <object3D ref={routeA} position={[routeMid.x, 0.4, routeMid.z]} />
      <Clouds weather={vis.weather} reduced={reducedMotion} />
      {wet && !reducedMotion && <Rain heavy={vis.weather === 'storm'} />}
    </>
  );
}

/** Invalidate on demand-mode changes (so a frozen/off-screen world still redraws once when its month changes); an asleep
 *  world (hidden, D61) skips those redraws and catches up once when it wakes. */
function Kick({ deps, overlay, asleep = false }: { deps: unknown[]; overlay: RefObject<HTMLElement | null>; asleep?: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const el = overlay.current;
    if (!el) return;
    const on = () => invalidate();
    el.addEventListener(KICK_EVENT, on);
    return () => el.removeEventListener(KICK_EVENT, on);
  }, [overlay, invalidate]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!asleep) invalidate(); }, [...deps, asleep]);
  return null;
}

/** Phone layout and touch screens (D61): fewer pixels (dpr ≤ 1.5) and 30 frames a second, so phones stay cool and smooth. */
function lowPower(): boolean {
  if (typeof window === 'undefined' || typeof matchMedia === 'undefined') return false;
  return matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
}

/** With frameloop 'demand', asks for a frame `fps` times a second (animations step by elapsed time, so they keep their speed). */
function FpsCap({ fps }: { fps: number }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let raf = 0, last = 0;
    const step = (now: number) => {
      if (now - last >= 1000 / fps - 2) { last = now; invalidate(); }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [fps, invalidate]);
  return null;
}

export default function World3D(props: World3DProps & { drag: RefObject<Drag> }) {
  const { active, vis } = props;
  const dof = useMemo(() => wantDof(), []);
  const low = useMemo(() => lowPower(), []);
  // Equipped decorations (shop/cosmetics.ts, D55): look only, never what the world shows.
  const theme = useCosmetics((s) => s.theme), outfit = useCosmetics((s) => s.outfit);
  return (
    <Canvas className="w3d-canvas" shadows="percentage" dpr={low ? [1, 1.5] : [1, 2]} frameloop={active && !low ? 'always' : 'demand'}
      gl={{ antialias: true, alpha: false, powerPreference: 'low-power' }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.08; props.overlay.current?.classList.add('modern'); }}
      camera={{ fov: 26, near: 1, far: 60, position: [14, 12, 14] }}>
      <GlLifecycle onContextLost={props.onContextLost} />
      <Kick deps={[vis, props.focus, theme, outfit]} overlay={props.overlay} asleep={props.asleep} />
      {active && low && <FpsCap fps={30} />}
      <Scene {...props} dof={dof} low={low} theme={theme} outfit={outfit} />
    </Canvas>
  );
}
