// Modern world set (default look since 2026-11-25; v2 detail pass 2026-11-26, manual D52): a stylised isometric
// city-builder diorama. A thick layered base (grass, earth with stones, white display plinth with the world's accent
// band), a sky gradient with a soft sun glow and a room environment for reflections, candy-pastel buildings of three
// kinds (towers with balconies and rooftop tanks, mid-rise with shops, low shops with awnings, vertical shop signs and
// lanterns), window grids that light up at dusk, tiled pavements, a bus stop, shared bikes, a park with a pond and a
// little boat, swaying trees, rooftop steam and a few birds.
//
// Every engine-number mapping is the same as in World3D.tsx's table; this file only changes how those things look and
// reads the same inputs (lit window count, floors, debt, season, day, weather, accent). Decoration with no number:
// shop signs, lanterns, bikes, boat, birds, steam, tree sway, city windows switching at dusk.
//
// Draw calls: static pieces are baked into one mesh per material (kit.ts Builder, colour per vertex, baked ground
// occlusion on walls), moving and recoloured pieces are instanced. No coplanar surfaces: every layer sits ≥ 2 mm above
// the one below it, and nothing thinner than ~0.04 units is drawn with strong contrast (it would shimmer when small).
import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BuildingKind, SceneryKind, Season, Weather } from '../visuals.ts';
import { playSfx } from '../../../lib/sfx.ts';
import { BARS, CROSS_X, DOOR_X, FLOOR_H, HD, HH, HOME, HW, LOBBY, OFFICE_W, PL, ROAD_W, ROAD_Z, SEASON_M, WALK_Z, hash, lerp } from './layout.ts';
import { mix, modernSky } from './shared.ts';
import { BOX, Builder, CONE, CROWN, CYL, CYL8, PINE, SPH, SPH_LO, TORUS, blobTexture, clay, glowMat, rbox, type P3 } from './kit.ts';
import type { ThemeId } from '../../../shop/cosmetics.ts';
import { themeOf, type WorldTheme } from '../themes.ts';

/** Ground colour for a season under a world theme (the season colour always shows through; themes.ts). */
const groundOf = (season: Season, th: WorldTheme) => (th.ground ? mix(SEASON_M[season].ground, th.ground.color, th.ground.amount) : SEASON_M[season].ground);

type Item = { p: P3; s?: P3; r?: number; c?: string };
function useInst(ref: RefObject<THREE.InstancedMesh | null>, items: Item[]) {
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
/** Dispose geometries / materials when they are replaced or the world unmounts. */
function useDispose(...xs: Array<{ dispose(): void } | Record<string, { dispose(): void }>>) {
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => xs.forEach((x) => ('dispose' in x && typeof x.dispose === 'function' ? (x as { dispose(): void }).dispose() : Object.values(x as Record<string, { dispose(): void }>).forEach((v) => v.dispose()))), xs);
}
/** Eases a shared glow uniform toward its target (lamps and signs fade on over half a second instead of popping). */
function useGlow(target: number, reduced = false) {
  const u = useMemo(() => ({ value: target }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => {
    // A shader uniform, updated in place.
    // oxlint-disable-next-line react/immutability
    u.value = reduced ? target : u.value + (target - u.value) * Math.min(1, dt * 4);
  });
  return u;
}

// ---------- contact shadows (blurred dark spots under things; a cheap stand-in for ambient occlusion) ----------
function Contact({ spots, y = 0.004 }: { spots: Array<[number, number, number, number]>; y?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => spots.map(([x, z, sx, sz]) => ({ p: [x, y, z] as P3, s: [sx, 1, sz] as P3 })), [spots, y]);
  useInst(ref, items);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  useDispose(geo);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, Math.max(1, spots.length)]} renderOrder={1}>
      <meshBasicMaterial map={blobTexture()} transparent depthWrite={false} />
    </instancedMesh>
  );
}

// ---------- sky + environment ----------
/** Sky gradient (three stops and a soft sun glow) as the scene background, fog in the horizon colour, and a soft room
 *  environment so glass, water, cars and gold catch reflections. */
export function ModernSky({ day, weather, theme = 'default' }: { day: number; weather: Weather; theme?: ThemeId }) {
  const { scene, gl } = useThree();
  // Quantise day to 5% steps so smooth transitions don't rebuild a 256² CanvasTexture on tiny floats.
  const dayStep = Math.round(day * 20) / 20;
  const [top, hor] = modernSky(dayStep, weather, theme);
  const th = themeOf(theme);
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 0, 256);
    const mid = mix(top, hor, 0.62);
    grd.addColorStop(0, top); grd.addColorStop(0.55, mid); grd.addColorStop(1, hor);
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    // soft sun glow upper left (warmer at dusk), stronger in clear weather
    const clear = { sun: 1, cloud: 0.7, rain: 0.25, storm: 0.1 }[weather];
    const glow = g.createRadialGradient(30, 20, 0, 30, 20, 170);
    const gc = dayStep < 0.45 ? th.glow[0] : th.glow[1];
    glow.addColorStop(0, `rgba(${gc},${0.4 * clear})`); glow.addColorStop(0.45, `rgba(${gc},${0.12 * clear})`); glow.addColorStop(1, `rgba(${gc},0)`);
    g.fillStyle = glow; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [top, hor, dayStep, weather, th]);
  useEffect(() => {
    // The background is scene state owned by this component.
    // oxlint-disable-next-line react/immutability
    scene.background = tex;
    return () => { tex.dispose(); };
  }, [scene, tex]);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    // oxlint-disable-next-line react/immutability
    scene.environment = env;
    scene.environmentIntensity = 0.54;
    return () => { scene.environment = null; env.dispose(); pmrem.dispose(); room.dispose(); };
  }, [scene, gl]);
  return <fog attach="fog" args={[hor, 26, 52]} />;
}

// ---------- base, ground, roads, pavements ----------
const CRACKS: Array<[number, number, number, number]> = [
  [0.05, -0.5, 0.8, 0.35], [0.62, -0.62, 0.6, -0.5], [1.05, -0.45, 0.5, 0.7], [1.45, -0.62, 0.5, -0.4],
  [-0.55, -0.35, 0.7, -0.45], [-0.25, 0.25, 0.6, 1.2], [0.55, 0.3, 0.7, -0.2], [1.0, 0.45, 0.45, 0.6], [0.3, -0.15, 0.35, 1.9],
];
/** Front pavement (far side of the road) and the park strip in front of it. */
const FRONT_WALK_Z = ROAD_Z + ROAD_W / 2 + 0.24; // 3.69
const POND: [number, number, number, number] = [1.0, 4.02, 3.95, 4.74]; // x0, z0, x1, z1

/** Architectural botanical terrain with subtle organic tonal variation per season. */
function Grass({ season, th }: { season: Season; th: WorldTheme }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(PL * 2 - 0.02, PL * 2 - 0.02, 40, 40).rotateX(-Math.PI / 2);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    return g;
  }, []);
  useDispose(geo);
  useEffect(() => {
    const p = geo.attributes.position, c = geo.attributes.color as THREE.BufferAttribute;
    const base = new THREE.Color(groundOf(season, th)), warm = new THREE.Color(season === 'winter' ? '#A4B4C4' : '#647258'), deep = new THREE.Color(season === 'winter' ? '#4C5B6B' : '#263730');
    const col = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const n = Math.sin(x * 0.9 + 1.3) * Math.sin(z * 0.8 - 0.4) + 0.6 * Math.sin(x * 2.1 - z * 1.7 + 2.0) * Math.sin(z * 1.3 + x * 0.4);
      col.copy(base);
      if (n > 0) col.lerp(warm, Math.min(0.28, n * 0.18)); else col.lerp(deep, Math.min(0.32, -n * 0.22));
      c.setXYZ(i, col.r, col.g, col.b);
    }
    // Recolouring the buffer in place is the point (three.js attributes are mutable by design).
    // oxlint-disable-next-line react/immutability
    c.needsUpdate = true;
  }, [geo, season, th]);
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial vertexColors roughness={0.94} /></mesh>;
}

export function ModernBase({ season, accent, inDebt, weather, theme = 'default' }: { season: Season; accent: string; inDebt: boolean; weather: Weather; theme?: ThemeId }) {
  const th = themeOf(theme);
  const wet = weather === 'rain' || weather === 'storm';
  const mats = useMemo(() => ({
    clay: clay(0.68, { metalness: 0.08 }),
    tile: clay(0.76, { metalness: 0.05 }),
    road: new THREE.MeshStandardMaterial({ color: '#29303E', roughness: 0.82, metalness: 0.08 }),
    plinthRim: new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.95, roughness: 0.3, metalness: 0.4 }),
  }), [accent]);
  useDispose(mats);
  // wet road: dark mirror-gloss asphalt catching studio & window reflections while it rains
  // oxlint-disable-next-line react/immutability
  useEffect(() => { mats.road.roughness = wet ? 0.16 : 0.82; mats.road.metalness = wet ? 0.28 : 0.08; mats.road.color.set(wet ? '#181E2B' : '#29303E'); }, [mats, wet]);
  const geo = useMemo(() => {
    // Machined multi-tier obsidian architectural plinth: terrain edge → dark basalt strata → graphite display plinth.
    const b = new Builder();
    const S = PL * 2;
    b.add(rbox(S, 0.12, S, 0.04), mix(groundOf(season, th), '#1F2A26', 0.45), [0, -0.072, 0]);
    b.add(rbox(S - 0.02, 0.2, S - 0.02, 0.04), '#2B3240', [0, -0.215, 0]);
    b.add(rbox(S - 0.04, 0.2, S - 0.04, 0.05), '#1D232F', [0, -0.395, 0]);
    // subtle machined architectural slate aggregate accents along plinth edges
    for (let i = 0; i < 32; i++) {
      const side = i % 4, u = (hash(i, 61) - 0.5) * (S - 0.8), y = -0.18 - hash(i, 62) * 0.26, r = 0.04 + hash(i, 63) * 0.04;
      const e = S / 2 - 0.01;
      const p: P3 = side === 0 ? [u, y, e] : side === 1 ? [e, y, u] : side === 2 ? [u, y, -e] : [-e, y, u];
      b.add(SPH_LO, hash(i, 64) < 0.5 ? '#3C4556' : '#262D3B', p, [hash(i, 65) * 3, hash(i, 66) * 3, 0], [r * 1.3, r, r]);
    }
    // deep obsidian display plinth
    b.add(rbox(S + 0.5, 0.32, S + 0.5, 0.14, 4), '#111622', [0, -0.64, 0]);
    // brushed limestone kerbs & architectural slate pavement bed
    for (const z of [ROAD_Z - ROAD_W / 2 - 0.04, ROAD_Z + ROAD_W / 2 + 0.04]) b.add(rbox(S - 0.06, 0.07, 0.08, 0.02), '#667082', [0, 0.01, z]);
    b.add(BOX, '#363E4E', [0, -0.002, WALK_Z], 0, [S - 0.06, 0.02, 0.62]);
    b.add(BOX, '#363E4E', [0, -0.002, FRONT_WALK_Z], 0, [S - 0.06, 0.02, 0.36]);
    // crisp architectural road markings
    for (let i = 0; i < 12; i++) { const x = -PL + 0.45 + i * 0.83; if (Math.abs(x - CROSS_X) > 0.45) b.add(BOX, '#8D98AC', [x, 0.008, ROAD_Z], 0, [0.36, 0.008, 0.055]); }
    for (let i = 0; i < 5; i++) b.add(BOX, '#9AA6BA', [CROSS_X - 0.3 + i * 0.15, 0.008, ROAD_Z], 0, [0.085, 0.008, ROAD_W * 0.78]);
    // dark travertine reflecting-pool rim
    const [x0, z0, x1, z1] = POND;
    b.add(rbox(x1 - x0 + 0.16, 0.1, 0.1, 0.025), '#555E6F', [(x0 + x1) / 2, 0.05, z0]);
    b.add(rbox(x1 - x0 + 0.16, 0.1, 0.1, 0.025), '#555E6F', [(x0 + x1) / 2, 0.05, z1]);
    b.add(rbox(0.1, 0.1, z1 - z0, 0.025), '#555E6F', [x0, 0.05, (z0 + z1) / 2]);
    b.add(rbox(0.1, 0.1, z1 - z0, 0.025), '#555E6F', [x1, 0.05, (z0 + z1) / 2]);
    b.add(BOX, '#142636', [(x0 + x1) / 2, 0.01, (z0 + z1) / 2], 0, [x1 - x0, 0.02, z1 - z0]);
    const tiles = new Builder();
    // architectural slate paving slabs
    for (let i = 0; i < 33; i++) {
      const x = -PL + 0.2 + i * 0.3;
      for (const [z, n] of [[WALK_Z - 0.15, 0], [WALK_Z + 0.15, 1], [FRONT_WALK_Z, 2]] as const) tiles.add(rbox(0.285, 0.02, 0.285, 0.01, 1), (i + n) % 2 ? '#4C5566' : '#434C5C', [x, 0.01, z]);
    }
    return { base: b.build(), tiles: tiles.build() };
  }, [season, th]);
  useDispose(geo);
  const [x0, z0, x1, z1] = POND;
  return (
    <group>
      <mesh geometry={geo.base} material={mats.clay} receiveShadow castShadow />
      {/* luminous architectural world accent band around the obsidian plinth */}
      <mesh position={[0, -0.55, 0]} geometry={rbox(PL * 2 + 0.54, 0.045, PL * 2 + 0.54, 0.15, 4)} material={mats.plinthRim} />
      <mesh geometry={geo.tiles} material={mats.tile} receiveShadow />
      <Grass season={season} th={th} />
      <mesh position={[0, -0.004, ROAD_Z]} material={mats.road} receiveShadow><boxGeometry args={[PL * 2 - 0.06, 0.02, ROAD_W]} /></mesh>
      {/* reflecting pool water */}
      <mesh position={[(x0 + x1) / 2, 0.06, (z0 + z1) / 2]} receiveShadow>
        <boxGeometry args={[x1 - x0 - 0.02, 0.02, z1 - z0 - 0.02]} />
        <meshStandardMaterial color="#1C506B" roughness={0.05} metalness={0.42} envMapIntensity={1.9} />
      </mesh>
      {inDebt && (
        <group position={[BARS[0] + 0.2, 0.004, BARS[1] - 0.05]}>
          <mesh rotation-x={-Math.PI / 2} position={[0.35, 0.002, 0]} scale={[1.5, 1, 1]}><circleGeometry args={[0.85, 32]} /><meshBasicMaterial color="#1F1218" transparent opacity={0.5} depthWrite={false} /></mesh>
          <group position={[-0.05, 0, 0.1]} rotation-y={0.5}>
            <mesh position-y={0.32} castShadow><cylinderGeometry args={[0.018, 0.018, 0.64, 8]} /><meshStandardMaterial color="#464E5E" roughness={0.4} metalness={0.5} /></mesh>
            <mesh position-y={0.6} castShadow geometry={rbox(0.46, 0.28, 0.04, 0.025)}><meshStandardMaterial color="#E04848" emissive="#B91C1C" emissiveIntensity={0.45} roughness={0.35} /></mesh>
          </group>
          {CRACKS.map(([x, z, l, r]) => (
            <mesh key={`${x}${z}`} position={[x, 0.004, z]} rotation={[-Math.PI / 2, 0, r]}><planeGeometry args={[l, 0.08]} /><meshBasicMaterial color="#120A0E" /></mesh>
          ))}
        </group>
      )}
    </group>
  );
}

// ---------- background city ----------
// Building, awning and sign colours come from the world theme (themes.ts; the default theme keeps the original ones).
type Kind = 'tower' | 'mid' | 'shop';
interface Bld { x: number; z: number; w: number; d: number; h: number; kind: Kind; i: number }
interface Tree { p: P3; s: number; pine: boolean }

/** Keep-clear test for the background city: house lot, both pavements, road, park strip, the commute leg, the office. */
function clearAt(ox: number, oz: number) {
  return (x: number, z: number, r: number) =>
    (x < -1.5 && z > -0.2 && z < 2.5 + r) ||
    (z > WALK_Z - 0.45 - r) ||
    (Math.abs(x - ox) < 0.6 + r && z > oz && z < WALK_Z) ||
    (Math.abs(x - ox) < 1.2 + r && Math.abs(z - oz) < 1.2 + r) ||
    Math.abs(x) > PL - 0.2 - r || Math.abs(z) > PL - 0.2 - r;
}

function cityLayout(ox: number, oz: number) {
  const clear = clearAt(ox, oz);
  const bl: Bld[] = [];
  for (let i = 0; i < 140 && bl.length < 24; i++) {
    const x = (hash(i, 1) - 0.5) * 2 * PL, z = (hash(i, 2) - 0.5) * 2 * PL;
    const w = 0.65 + hash(i, 3) * 0.7, d = 0.65 + hash(i, 4) * 0.7;
    if (clear(x, z, Math.max(w, d) / 2)) continue;
    if (bl.some((b) => Math.abs(b.x - x) < (b.w + w) / 2 + 0.2 && Math.abs(b.z - z) < (b.d + d) / 2 + 0.2)) continue;
    // Tall at the back, low in front and in front of the office (so they never hide what matters).
    const depth = x + z;
    const inFrontOfOffice = x - ox + (z - oz) > 0 && Math.abs(x - ox - (z - oz)) < 2.2;
    const max = depth > 2 || inFrontOfOffice ? 0.45 : depth > -2 ? 1.3 : 2.9;
    const h = 0.38 + hash(i, 5) * max;
    bl.push({ x, z, w, d, h, kind: h > 1.55 ? 'tower' : h > 0.72 ? 'mid' : 'shop', i });
  }
  const tr: Tree[] = [];
  for (let i = 0; i < 90 && tr.length < 18; i++) {
    const x = (hash(i, 11) - 0.5) * 2 * PL, z = (hash(i, 12) - 0.5) * 2 * PL;
    if (clear(x, z, 0.3)) continue;
    if (bl.some((b) => Math.abs(b.x - x) < b.w / 2 + 0.35 && Math.abs(b.z - z) < b.d / 2 + 0.35)) continue;
    if (tr.some((t) => Math.hypot(t.p[0] - x, t.p[2] - z) < 0.7)) continue;
    tr.push({ p: [x, 0, z], s: 0.8 + hash(i, 13) * 0.45, pine: hash(i, 18) < 0.3 });
  }
  // park trees in front of the road (not over the pond or the bus stop), and two in the home's back garden
  for (const x of [-4.45, -3.15, -0.35, 0.55, 4.45]) tr.push({ p: [x, 0, 4.4], s: 0.85, pine: false });
  tr.push({ p: [-4.45, 0, 0.1], s: 0.95, pine: false });
  return { bl, tr };
}

/** One face of a building: maps (u along the face, y, n outward) to the world. side 0 = +z face, 1 = +x face. */
function onFace(b: Bld, side: 0 | 1, u: number, y: number, n: number): { p: P3; r: number } {
  return side === 0 ? { p: [b.x + u, y, b.z + b.d / 2 + n], r: 0 } : { p: [b.x + b.w / 2 + n, y, b.z - u], r: Math.PI / 2 };
}

const WIN_MAX = 560;
export function ModernCity({ ox, oz, season, dusk, reduced, theme = 'default' }: { ox: number; oz: number; season: Season; dusk: number; reduced: boolean; theme?: ThemeId }) {
  const layout = useMemo(() => cityLayout(ox, oz), [ox, oz]);
  const th = themeOf(theme);
  const { pal: PAL, awning: AWNING, sign: SIGN } = th;
  const mats = useMemo(() => ({ clay: clay(0.62, { metalness: 0.12 }), gloss: clay(0.24, { metalness: 0.35, envMapIntensity: 1.5 }), seasonal: clay(0.78) }), []);
  const glowU = useGlow(dusk > 0.55 ? 2.1 : 0.45, reduced);
  const glowM = useMemo(() => glowMat(glowU), [glowU]);
  useDispose(mats, glowM);

  // ----- static buildings, baked -----
  const built = useMemo(() => {
    const B = new Builder(), G = new Builder(), L = new Builder();
    const wins: Array<{ p: P3; r: number }> = [];
    const vents: P3[] = [];
    const ao: Array<[number, number, number, number]> = [];
    for (const b of layout.bl) {
      const { x, z, w, d, h, kind, i } = b;
      const col = PAL[i % PAL.length], dark = mix(col, '#1E2432', 0.45), lite = mix(col, '#C6D0E0', 0.35);
      const body = rbox(w, h, d, 0.045);
      B.add(body, col, [x, h / 2, z], 0, 1, 0.32);
      ao.push([x, z, w * 1.7, d * 1.7]);
      const shopSide: 0 | 1 = hash(i, 30) < 0.5 ? 0 : 1;
      const faceW = (s: 0 | 1) => (s === 0 ? w : d);
      if (kind !== 'shop') B.add(rbox(w + 0.04, 0.3, d + 0.04, 0.035), dark, [x, 0.15, z], 0, 1, 0.25);
      // floor ledges, windows, balconies
      if (kind !== 'shop') {
        for (let k = 0, y = 0.3; y + 0.28 < h - 0.06 && wins.length < WIN_MAX; k++, y += 0.32) {
          if (k > 0) B.add(BOX, mix(col, '#B4C0D2', 0.34), [x, y, z], 0, [w + 0.045, 0.045, d + 0.045]);
          for (const s of [0, 1] as const) {
            const fw = faceW(s), cols = Math.max(1, Math.floor((fw - 0.1) / 0.24));
            for (let j = 0; j < cols && wins.length < WIN_MAX; j++) {
              const f = onFace(b, s, (j - (cols - 1) / 2) * 0.24, y + 0.165, 0.012);
              wins.push(f);
            }
            // balconies on towers: every other floor, alternating faces
            if (kind === 'tower' && k > 0 && (k + s) % 2 === 0) {
              const slab = onFace(b, s, 0, y + 0.01, 0.06), rail = onFace(b, s, 0, y + 0.07, 0.105);
              const bw = fw * 0.72;
              B.add(BOX, '#758094', slab.p, slab.r, [bw, 0.038, 0.12]);
              B.add(BOX, lite, rail.p, rail.r, [bw, 0.085, 0.025]);
            }
          }
        }
      }
      // shop front on the ground floor: warm architectural glazing, awning, sconces, vertical sign
      if (kind !== 'tower') {
        const fw = faceW(shopSide);
        const glass = onFace(b, shopSide, 0, 0.14, 0.014);
        G.add(BOX, '#FFDFA8', glass.p, glass.r, [fw * 0.7, 0.2, 0.02]);
        const aw = onFace(b, shopSide, 0, 0.29, 0.1);
        B.add(rbox(fw * 0.82, 0.04, 0.2, 0.016), AWNING[i % AWNING.length], aw.p, [0.22, aw.r, 0]);
        if (hash(i, 31) < 0.6) for (const s of [-1, 1]) { const l = onFace(b, shopSide, s * fw * 0.3, 0.2, 0.2); G.add(SPH, '#F5B056', l.p, 0, [0.034, 0.044, 0.034]); }
        if (kind === 'mid' || hash(i, 32) < 0.5) {
          const sy = kind === 'mid' ? 0.62 : Math.min(h - 0.1, 0.5);
          const sg = onFace(b, shopSide, fw / 2 - 0.1, sy, 0.08), sc = SIGN[i % SIGN.length];
          G.add(rbox(0.06, 0.36, 0.14, 0.015), sc, sg.p, sg.r);
          for (let k = 0; k < 3; k++) { const ch = onFace(b, shopSide, fw / 2 - 0.1, sy + 0.11 - k * 0.11, 0.08); G.add(BOX, '#FFE7A8', ch.p, ch.r, [0.068, 0.065, 0.075]); }
        } else {
          // low shop: a board on the roof edge with three gold blocks
          const bd = onFace(b, shopSide, 0, h + 0.09, -0.04);
          G.add(rbox(fw * 0.6, 0.15, 0.04, 0.015), SIGN[(i + 1) % SIGN.length], bd.p, bd.r);
          for (let k = -1; k <= 1; k++) { const ch = onFace(b, shopSide, k * fw * 0.15, h + 0.09, -0.015); G.add(BOX, '#FFE7A8', ch.p, ch.r, [0.07, 0.07, 0.02]); }
        }
      }
      // rooftop
      const rx = (k: number) => x + (hash(i, k) - 0.5) * w * 0.5, rz = (k: number) => z + (hash(i, k + 1) - 0.5) * d * 0.5;
      if (kind === 'tower') {
        const tx = rx(40), tz = rz(40);
        B.add(CYL, '#EEF1F5', [tx, h + 0.17, tz], 0, [0.11, 0.2, 0.11]);
        B.add(CONE, '#D8DDE6', [tx, h + 0.31, tz], 0, [0.12, 0.08, 0.12]);
        for (const [a, c] of [[-1, -1], [1, 1]]) B.add(CYL8, '#9AA3B5', [tx + a * 0.07, h + 0.05, tz + c * 0.07], 0, [0.018, 0.1, 0.018]);
        B.add(rbox(0.2, 0.12, 0.15, 0.03), '#E6E9EE', [rx(44), h + 0.09, rz(44)]);
        if (hash(i, 46) < 0.7) { const vx = x - w * 0.3, vz = z - d * 0.3; B.add(CYL8, '#B8BFCC', [vx, h + 0.12, vz], 0, [0.035, 0.2, 0.035]); vents.push([vx, h + 0.24, vz]); }
      } else if (hash(i, 47) < 0.5) {
        // solar panels
        for (const k of [-1, 1]) B.add(BOX, '#2C4370', [x + k * w * 0.18, h + 0.07 + d * 0.1, z], [-0.5, 0, 0], [w * 0.3, 0.025, d * 0.42]);
      } else {
        L.add(rbox(w * 0.55, 0.07, d * 0.5, 0.03), '#7A5A44', [x, h + 0.035, z]); // planter box: soil/wood (seasonal mesh holds the plants)
      }
      if (hash(i, 48) < 0.5) B.add(rbox(0.18, 0.1, 0.13, 0.025), '#F2F4F7', [rx(49), h + 0.08, rz(49)]);
      // AC units on the visible walls of mid-rises
      if (kind === 'mid') for (let k = 0; k < 2; k++) { const a = onFace(b, (k % 2) as 0 | 1, (hash(i, 50 + k) - 0.5) * 0.4, 0.5 + k * 0.32, 0.05); B.add(rbox(0.14, 0.1, 0.08, 0.02), '#F4F5F7', a.p, a.r); }
    }
    return { body: B.build(), glow: G.build(), planters: L.build(), wins, vents, ao };
  }, [layout, PAL, AWNING, SIGN]);
  useDispose(built.body, built.glow, built.planters);

  // ----- seasonal: roof caps (snow in winter), roof gardens, bushes by the walls -----
  const seasonal = useMemo(() => {
    const S = new Builder(), c = SEASON_M[season];
    for (const b of layout.bl) {
      const { x, z, w, d, h, i } = b;
      S.add(rbox(w * 0.9, 0.06, d * 0.9, 0.025), season === 'winter' || th.roofSnow ? '#F7FAFC' : mix(PAL[i % PAL.length], '#59607A', 0.28), [x, h + 0.02, z]);
      if (b.kind !== 'tower' && hash(i, 47) >= 0.5) for (let k = 0; k < 3; k++) S.add(SPH_LO, k % 2 ? c.leaf2 : c.pine, [x + (k - 1) * w * 0.17, h + 0.11, z], 0, [0.1, 0.08, 0.1]);
      // two bushes along the visible walls
      for (let k = 0; k < 2; k++) {
        const s = (k % 2) as 0 | 1, f = onFace(b, s, (hash(i, 70 + k) - 0.5) * 0.5, 0.07, 0.12);
        if (b.kind === 'tower' || s !== (hash(i, 30) < 0.5 ? 0 : 1)) S.add(SPH_LO, k ? c.leaf2 : c.pine, f.p, 0, [0.15, 0.11, 0.12]);
      }
    }
    return S.build();
  }, [layout, season, th, PAL]);
  useDispose(seasonal);

  // ----- windows (instanced: colour changes at dusk) -----
  const wins = useRef<THREE.InstancedMesh>(null);
  const winItems = useMemo(() => built.wins.map((w) => ({ p: w.p, r: w.r })), [built]);
  useInst(wins, winItems);
  const bucket = useRef(-1);
  // A new theme recolours the windows on the next frame.
  // oxlint-disable-next-line react/immutability
  useEffect(() => { bucket.current = -1; }, [th]);
  const col = useMemo(() => new THREE.Color(), []);
  useFrame(({ clock }) => {
    const m = wins.current;
    if (!m) return;
    const b = reduced ? 0 : Math.floor(clock.elapsedTime / 1.7);
    const key = b * 10 + Math.round(dusk * 9) + winItems.length * 1000;
    if (key === bucket.current) return;
    bucket.current = key;
    const share = THREE.MathUtils.clamp((0.62 - (1 - dusk)) * 1.6, 0, 0.85);
    for (let i = 0; i < winItems.length; i++) {
      // Windows of the same row light in small runs (an apartment), and a few switch now and then.
      const on = hash(Math.floor(i / 2), 20 + Math.floor((b + i * 3) / 7)) < share;
      if (on) m.setColorAt(i, col.setRGB(...th.winLit[i % th.winLit.length])); else m.setColorAt(i, col.set(dusk > 0.55 ? th.winDusk : th.winDay));
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  // ----- trees (instanced: season colours, gentle sway) -----
  const trunks = useRef<THREE.InstancedMesh>(null), crowns = useRef<THREE.InstancedMesh>(null), pines = useRef<THREE.InstancedMesh>(null);
  const round = useMemo(() => layout.tr.filter((t) => !t.pine), [layout]), pine = useMemo(() => layout.tr.filter((t) => t.pine), [layout]);
  const trunkItems = useMemo(() => layout.tr.map((t) => ({ p: [t.p[0], 0.17 * t.s, t.p[2]] as P3, s: [t.s, t.s, t.s] as P3 })), [layout]);
  useInst(trunks, trunkItems);
  useEffect(() => {
    const c = SEASON_M[season], cc = new THREE.Color(), tint = th.crown ? new THREE.Color(th.crown.color) : null;
    const put = (hex: string, k = 1) => (tint ? cc.set(hex).lerp(tint, th.crown!.amount * k) : cc.set(hex));
    round.forEach((_, i) => crowns.current?.setColorAt(i, put(i % 3 ? c.leaf2 : c.leaf, th.crown?.alternate && i % 2 ? 0 : 1)));
    pine.forEach((_, i) => pines.current?.setColorAt(i, put(c.pine, th.crown && th.crown.amount ? th.crown.pine / th.crown.amount : 0)));
    for (const m of [crowns.current, pines.current]) if (m?.instanceColor) m.instanceColor.needsUpdate = true;
  }, [season, round, pine, th]);
  const o = useMemo(() => new THREE.Object3D(), []);
  const swayed = useRef(-1);
  useFrame(({ clock }) => {
    const t = reduced ? 0 : clock.elapsedTime;
    if (reduced && swayed.current === round.length + pine.length) return;
    swayed.current = round.length + pine.length;
    const put = (m: THREE.InstancedMesh | null, list: Tree[], y: number, sc: (s: number) => P3) => {
      if (!m) return;
      list.forEach((tr, i) => {
        const ph = tr.p[0] * 1.3 + tr.p[2] * 0.7;
        o.position.set(tr.p[0], y * tr.s, tr.p[2]);
        o.rotation.set(Math.sin(t * 0.9 + ph) * 0.03, 0, Math.cos(t * 0.7 + ph) * 0.03);
        o.scale.set(...sc(tr.s));
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.count = list.length;
      m.instanceMatrix.needsUpdate = true;
    };
    put(crowns.current, round, 0.62, (s) => [0.3 * s, 0.31 * s, 0.3 * s]);
    put(pines.current, pine, 0.12, (s) => [s, s * 1.05, s]);
  });

  const spots = useMemo(() => [...built.ao, ...layout.tr.map((t) => [t.p[0], t.p[2], 0.95 * t.s, 0.95 * t.s] as [number, number, number, number])], [built, layout]);
  return (
    <group>
      <mesh geometry={built.body} material={mats.clay} castShadow receiveShadow />
      <mesh geometry={built.planters} material={mats.clay} castShadow receiveShadow />
      <mesh geometry={built.glow} material={glowM} castShadow />
      <mesh geometry={seasonal} material={mats.seasonal} castShadow receiveShadow />
      <instancedMesh ref={wins} args={[undefined, undefined, WIN_MAX]}><planeGeometry args={[0.13, 0.17]} /><meshBasicMaterial toneMapped /></instancedMesh>
      <instancedMesh ref={trunks} args={[undefined, undefined, 32]} castShadow><cylinderGeometry args={[0.035, 0.05, 0.34, 8]} /><meshStandardMaterial color="#9A7458" roughness={0.8} /></instancedMesh>
      <instancedMesh ref={crowns} args={[CROWN, undefined, 32]} castShadow receiveShadow frustumCulled={false}><meshStandardMaterial color="#FFFFFF" roughness={0.78} /></instancedMesh>
      <instancedMesh ref={pines} args={[PINE, undefined, 32]} castShadow receiveShadow frustumCulled={false}><meshStandardMaterial color="#FFFFFF" roughness={0.78} /></instancedMesh>
      <Contact spots={spots} />
      <Steam vents={built.vents} reduced={reduced} />
    </group>
  );
}

/** Soft steam puffs rising from rooftop vents (decoration). Each puff grows and shrinks away; never pops. */
const PUFFS = 5;
function Steam({ vents, reduced, color = '#FFFFFF' }: { vents: P3[]; reduced: boolean; color?: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const o = useMemo(() => new THREE.Object3D(), []);
  const n = Math.min(vents.length, 2) * PUFFS;
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = reduced ? 1.3 : clock.elapsedTime;
    for (let v = 0; v < n / PUFFS; v++) for (let k = 0; k < PUFFS; k++) {
      const u = (t * 0.22 + k / PUFFS + v * 0.37) % 1, [x, y, z] = vents[v];
      o.position.set(x + u * 0.25, y + u * 0.7, z - u * 0.1);
      o.scale.setScalar(Math.sin(u * Math.PI) * (0.04 + u * 0.06));
      o.updateMatrix();
      m.setMatrixAt(v * PUFFS + k, o.matrix);
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  });
  return n ? <instancedMesh ref={ref} args={[SPH_LO, undefined, 20]} frustumCulled={false}><meshStandardMaterial color={color} roughness={1} transparent opacity={0.55} depthWrite={false} /></instancedMesh> : null;
}

// ---------- home (modernist concrete & walnut residence) ----------
export function ModernHouse({ accent, warm, season, reduced, theme = 'default', ownsHome = false }: { accent: string; warm: boolean; season: Season; reduced: boolean; theme?: ThemeId; ownsHome?: boolean }) {
  const roofSnow = themeOf(theme).roofSnow ?? false;
  const roofC = mix(accent, '#222A3A', 0.34), roofDark = mix(accent, '#141926', 0.56);
  const fz = HD / 2, dx = DOOR_X - HOME[0];
  const mats = useMemo(() => ({ clay: clay(0.62, { metalness: 0.06 }), gloss: clay(0.2, { metalness: 0.35, envMapIntensity: 1.6 }) }), []);
  const glowU = useGlow(warm ? 2.4 : 0.35, reduced);
  const glowM = useMemo(() => glowMat(glowU), [glowU]);
  useDispose(mats, glowM);
  const geo = useMemo(() => {
    const B = new Builder(), Gl = new Builder(), Lg = new Builder();
    const s = new THREE.Shape();
    s.moveTo(-HD / 2 - 0.14, 0); s.lineTo(HD / 2 + 0.14, 0); s.lineTo(0, 0.6); s.closePath();
    const roof = new THREE.ExtrudeGeometry(s, { depth: HW + 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 });
    roof.translate(0, 0, -(HW + 0.14) / 2); roof.rotateY(Math.PI / 2);
    B.add(rbox(HW, HH, HD, 0.05), '#C2BCB2', [0, HH / 2, 0], 0, 1, 0.28);
    B.add(rbox(HW + 0.05, 0.14, HD + 0.05, 0.025), '#3E4554', [0, 0.07, 0]);
    // smoked-walnut architectural slat cladding on the right half
    B.add(rbox(0.62, HH - 0.2, 0.03, 0.012), '#73533D', [0.33, HH / 2 + 0.06, fz + 0.005]);
    B.add(roof, roofC, [0, HH, 0]);
    roof.dispose();
    B.add(rbox(HW + 0.22, 0.07, 0.1, 0.025), roofDark, [0, HH + 0.62, 0]); // ridge cap
    B.add(rbox(0.18, 0.46, 0.18, 0.03), '#8E8A82', [0.42, HH + 0.45, -0.18]);
    B.add(rbox(0.22, 0.05, 0.22, 0.02), '#3D4555', [0.42, HH + 0.69, -0.18]);
    // matte-black monocrystalline solar panels on the front slope
    for (const x of [-0.42, 0.05]) Gl.add(rbox(0.4, 0.03, 0.34, 0.01), '#1B2A48', [x, HH + 0.31, 0.39], [0.682, 0, 0]);
    // architectural dark-frame entrance door with brass handle & sconce
    B.add(BOX, '#2B3242', [dx, 0.38, fz + 0.012], 0, [0.38, 0.76, 0.024]);
    B.add(BOX, '#4C392C', [dx, 0.36, fz + 0.03], 0, [0.28, 0.66, 0.016]);
    Gl.add(SPH, '#E6BC5C', [dx + 0.09, 0.35, fz + 0.045], 0, 0.02);
    B.add(rbox(0.5, 0.045, 0.24, 0.012), roofDark, [dx, 0.81, fz + 0.11]);
    B.add(rbox(0.48, 0.06, 0.3, 0.018), '#586070', [dx, 0.03, fz + 0.15]);
    Lg.add(SPH, '#FFD690', [dx + 0.28, 0.62, fz + 0.05], 0, 0.036);
    // dark anodized-steel window mullions
    const W: Array<[number, number, number, number, number]> = [[0.3, 0.45, fz, 0.28, 0], [0.3, 0.9, fz, 0.28, 0], [-0.3, 0.9, fz, 0.28, 0], [HW / 2, 0.72, -0.25, 0.26, 1], [HW / 2, 0.72, 0.25, 0.26, 1]];
    const glass = new Builder();
    for (const [x, y, z, w, side] of W) {
      const r = side ? Math.PI / 2 : 0, out = (n: number): P3 => side ? [x + n, y, z] : [x, y, z + n];
      const sc = (a: number, b: number, c: number): P3 => side ? [c, b, a] : [a, b, c];
      B.add(BOX, '#2C3444', out(0.012), 0, sc(w + 0.07, 0.33, 0.024));
      glass.add(BOX, '#FFFFFF', out(0.028), 0, sc(w, 0.26, 0.01));
      B.add(BOX, '#2C3444', out(0.036), 0, sc(0.028, 0.26, 0.01));
      B.add(BOX, '#464F5E', side ? [x + 0.05, y - 0.18, z] : [x, y - 0.18, z + 0.05], r, [w + 0.1, 0.036, 0.085]);
    }
    // stone planter under the lower window
    B.add(rbox(0.32, 0.1, 0.1, 0.018), '#434B5A', [0.3, 0.19, fz + 0.08]);
    // minimalist matte-graphite AC unit on side wall
    B.add(rbox(0.12, 0.2, 0.3, 0.02), '#6D7686', [HW / 2 + 0.06, 0.3, -0.38]);
    B.add(CYL, '#2D3442', [HW / 2 + 0.125, 0.3, -0.38], [0, 0, Math.PI / 2], [0.07, 0.01, 0.07]);
    // matte-black commuter bicycle
    for (const zz of [0.12, 0.5]) B.add(TORUS, '#232834', [HW / 2 + 0.2, 0.09, zz], Math.PI / 2, 0.08);
    B.add(CYL8, '#2D8A82', [HW / 2 + 0.2, 0.15, 0.31], [Math.PI / 2 - 0.15, 0, 0], [0.018, 0.36, 0.018]);
    B.add(CYL8, '#2D8A82', [HW / 2 + 0.2, 0.2, 0.47], [0.2, 0, 0], [0.018, 0.22, 0.018]);
    B.add(rbox(0.05, 0.03, 0.1, 0.012), '#1E2330', [HW / 2 + 0.2, 0.26, 0.22]);
    // architectural steel mailbox
    B.add(CYL8, '#4A5364', [0.92, 0.17, fz + 0.06], 0, [0.016, 0.34, 0.016]);
    B.add(rbox(0.12, 0.14, 0.16, 0.02), roofC, [0.92, 0.38, fz + 0.06]);
    // Homeowner upgrade (housing pack): warm walnut terrace deck, architectural eave uplights & brass wreath
    if (ownsHome) {
      B.add(rbox(0.86, 0.05, 0.56, 0.018), '#6B4E3B', [0.34, 0.025, fz + 0.28]);
      B.add(rbox(0.32, 0.035, 0.2, 0.01), '#B4ACA2', [0.46, 0.14, fz + 0.34]);
      for (const sx of [0.34, 0.58]) B.add(CYL8, '#3B4250', [sx, 0.08, fz + 0.34], 0, [0.016, 0.12, 0.016]);
      Gl.add(TORUS, '#E6BC5C', [dx, 0.62, fz + 0.042], 0, 0.055);
      for (let k = 0; k < 6; k++) {
        const lx = -HW / 2 + 0.14 + (k * (HW - 0.28)) / 5;
        Lg.add(SPH_LO, '#FFD892', [lx, HH - 0.02, fz + 0.06], 0, 0.022);
      }
    }
    return { b: B.build(), gl: Gl.build(), lg: Lg.build(), glass: glass.build() };
  }, [roofC, roofDark, fz, dx, ownsHome]);
  useDispose(geo);
  // flowers and the garden: refined botanical palette
  const garden = useMemo(() => {
    const S = new Builder(), c = SEASON_M[season];
    const fl = season === 'winter' ? ['#C8D4E0', '#9FB0C2'] : season === 'autumn' ? ['#C97B3E', '#D9A44E', '#A8574A'] : ['#D88DA4', '#D9B166', '#C98A68', '#8B7EC8'];
    for (let k = 0; k < 4; k++) S.add(SPH_LO, fl[k % fl.length], [0.19 + k * 0.075, 0.27, fz + 0.08], 0, 0.038);
    S.add(rbox(0.26, 0.08, 0.9, 0.025), '#4E443E', [HW / 2 + 0.2, 0.04, -0.25 - 0.5]);
    for (let k = 0; k < 6; k++) S.add(SPH_LO, k % 2 ? c.leaf2 : fl[k % fl.length], [HW / 2 + 0.2 + (k % 2 ? 0.04 : -0.04), 0.12, -0.38 - k * 0.14], 0, [0.07, 0.06, 0.07]);
    if (roofSnow) for (const sd of [1, -1]) S.add(rbox(HW + 0.12, 0.045, 0.86, 0.02), '#C8D6E4', [0, HH + 0.3 + 0.034 * Math.cos(0.682), sd * (0.37 + 0.034 * Math.sin(0.682))], [sd * 0.682, 0, 0]);
    return S.build();
  }, [season, fz, roofSnow]);
  useDispose(garden);
  const glassMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.45, envMapIntensity: 1.5 }), []);
  useDispose(glassMat);
  useEffect(() => { glassMat.color.set(warm ? '#3B2A1E' : '#2E4966'); glassMat.emissive.set('#FFB052'); }, [glassMat, warm]);
  useFrame(() => {
    // oxlint-disable-next-line react/immutability
    glassMat.emissiveIntensity = glowU.value * 1.15;
  });
  return (
    <group position={[HOME[0], 0, HOME[1]]}>
      <mesh geometry={geo.b} material={mats.clay} castShadow receiveShadow />
      <mesh geometry={geo.gl} material={mats.gloss} castShadow receiveShadow />
      <mesh geometry={geo.lg} material={glowM} />
      <mesh geometry={geo.glass} material={glassMat} />
      <mesh geometry={garden} material={mats.clay} castShadow receiveShadow />
      {warm && <pointLight position={[0.4, 0.6, 1.0]} color="#FFB058" intensity={2.1} distance={3.0} decay={2} />}
      <Contact spots={[[0, 0, HW * 1.5, HD * 1.6]]} y={0.003} />
      {season === 'winter' && <Steam vents={[[0.42, HH + 0.75, -0.18]]} reduced={reduced} color="#B8C4D4" />}
    </group>
  );
}

// ---------- office / pack landmark (contemporary glass & titanium tower) ----------
export function ModernOffice({ x, z, floors, lit, employed, accent, dusk, flag, reduced, kind = 'default' }: { x: number; z: number; floors: number; lit: number; employed: boolean; accent: string; dusk: boolean; flag: ReactNode; reduced: boolean; kind?: BuildingKind }) {
  const h = floors * FLOOR_H + LOBBY;
  const wins = useRef<THREE.InstancedMesh>(null);
  const n = floors * 8;
  useEffect(() => {
    const m = wins.current;
    if (!m) return;
    const o = new THREE.Object3D(), c = new THREE.Color();
    let i = 0;
    for (let f = 0; f < floors; f++) for (let j = 0; j < 4; j++) for (const side of [0, 1]) {
      const y = LOBBY + f * FLOOR_H + FLOOR_H * 0.5, a = (j - 1.5) * 0.36;
      if (side === 0) { o.position.set(a, y, OFFICE_W / 2 + 0.012); o.rotation.set(0, 0, 0); }
      else { o.position.set(OFFICE_W / 2 + 0.012, y, -a); o.rotation.set(0, Math.PI / 2, 0); }
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      // Same rule as the engine contract: fill bottom-up, alternating faces; lit = overtime hours.
      const on = employed && i < lit;
      if (on) c.setRGB(2.9, 1.95, 0.88); else c.set(!employed ? '#1C222E' : dusk ? '#162238' : '#2C4966');
      m.setColorAt(i, c);
      i++;
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [floors, lit, employed, dusk]);
  const acc = mix(accent, '#1B2230', 0.28);
  const mats = useMemo(() => ({
    clay: clay(0.42, { metalness: 0.24, envMapIntensity: 1.15 }),
    glass: clay(0.08, { metalness: 0.62, envMapIntensity: 2.0 }),
  }), []);
  const glowU = useGlow(dusk ? 2.4 : 0.75, reduced);
  const glowM = useMemo(() => glowMat(glowU), [glowU]);
  useDispose(mats, glowM);
  const geo = useMemo(() => {
    const B = new Builder(), Gs = new Builder(), Lg = new Builder();
    const P = 1.1;
    // dark-stone plaza around the tower, architectural concrete planters
    B.add(rbox(P * 2, 0.03, P * 2, 0.03), '#3A4252', [0, 0.007, 0]);
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1]]) {
      B.add(rbox(0.34, 0.16, 0.34, 0.03), '#4D5668', [a * 0.9, 0.08, c * 0.9], 0, 1, 0.24);
      B.add(SPH_LO, '#3C6650', [a * 0.9, 0.21, c * 0.9], 0, [0.15, 0.11, 0.15]);
    }
    // deep reflective architectural curtain-wall glass core, wrapped by brushed titanium slabs & graphite mullions
    Gs.add(rbox(OFFICE_W - 0.08, h - LOBBY, OFFICE_W - 0.08, 0.03), '#1E3652', [0, LOBBY + (h - LOBBY) / 2, 0]);
    for (let f = 1; f <= floors; f++) B.add(rbox(OFFICE_W + 0.04, 0.055, OFFICE_W + 0.04, 0.015), '#687386', [0, LOBBY + f * FLOOR_H - 0.01, 0]);
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.add(rbox(0.11, h - LOBBY, 0.11, 0.025), '#4E586B', [a * (OFFICE_W / 2 - 0.04), LOBBY + (h - LOBBY) / 2, c * (OFFICE_W / 2 - 0.04)], 0, 1, 0.2);
    for (const a of [-0.54, -0.18, 0.18, 0.54]) {
      B.add(BOX, '#5E687B', [a, LOBBY + (h - LOBBY) / 2, OFFICE_W / 2 + 0.035], 0, [0.035, h - LOBBY - 0.04, 0.055]);
      B.add(BOX, '#5E687B', [OFFICE_W / 2 + 0.035, LOBBY + (h - LOBBY) / 2, -a], 0, [0.055, h - LOBBY - 0.04, 0.035]);
    }
    // brushed obsidian lobby with glowing entrance & cantilevered metal canopy
    B.add(rbox(OFFICE_W + 0.1, LOBBY, OFFICE_W + 0.1, 0.04), acc, [0, LOBBY / 2, 0], 0, 1, 0.25);
    Lg.add(BOX, '#FFE1AE', [0, LOBBY * 0.42, OFFICE_W / 2 + 0.055], 0, [0.62, LOBBY * 0.7, 0.02]);
    Lg.add(BOX, '#FFE1AE', [OFFICE_W / 2 + 0.055, LOBBY * 0.42, 0], 0, [0.02, LOBBY * 0.7, 0.9]);
    B.add(rbox(0.86, 0.045, 0.34, 0.015), '#6E798C', [0, LOBBY + 0.03, OFFICE_W / 2 + 0.17]);
    // crown: brushed titanium band with luminous accent light strip
    B.add(rbox(OFFICE_W + 0.1, 0.16, OFFICE_W + 0.1, 0.04), '#4A5466', [0, h + 0.06, 0]);
    Lg.add(BOX, accent, [0, h + 0.03, 0], 0, [OFFICE_W + 0.12, 0.04, OFFICE_W + 0.12]);
    // rooftop mechanical penthouse & landscape terrace
    B.add(rbox(0.5, 0.22, 0.4, 0.035), '#556072', [-0.25, h + 0.25, -0.2]);
    B.add(CYL, '#687385', [0.25, h + 0.24, -0.38], 0, [0.12, 0.2, 0.12]);
    B.add(rbox(0.5, 0.06, 0.4, 0.02), '#4D3D34', [0.18, h + 0.16, 0.15]);
    for (let k = 0; k < 3; k++) B.add(SPH_LO, k % 2 ? '#4D7C5F' : '#39634E', [0.04 + k * 0.14, h + 0.23, 0.15], 0, [0.08, 0.07, 0.08]);

    if (kind === 'big_company') {
      Gs.add(rbox(OFFICE_W * 0.62, 0.34, OFFICE_W * 0.62, 0.04), '#2B5B8A', [0, h + 0.31, 0]);
      Lg.add(TORUS, accent, [0, h + 0.5, 0], [Math.PI / 2, 0, 0], [0.46, 0.46, 0.16]);
      B.add(CYL, '#475368', [0, h + 0.49, 0], 0, [0.36, 0.02, 0.36]);
    } else if (kind === 'state_job') {
      for (const cx of [-0.56, -0.28, 0.28, 0.56]) B.add(CYL8, '#9A958C', [cx, LOBBY * 0.5, OFFICE_W / 2 + 0.14], 0, [0.05, LOBBY, 0.05]);
      B.add(rbox(OFFICE_W + 0.26, 0.1, OFFICE_W + 0.26, 0.025), '#8C433B', [0, h + 0.18, 0]);
      B.add(rbox(OFFICE_W * 0.72, 0.12, OFFICE_W * 0.72, 0.025), '#A35248', [0, h + 0.28, 0]);
      Lg.add(SPH_LO, '#EAB308', [0, LOBBY + 0.16, OFFICE_W / 2 + 0.09], 0, 0.075);
    } else if (kind === 'startup') {
      B.add(CYL8, '#3B4354', [-0.28, h + 0.36, 0.26], 0, [0.018, 0.42, 0.018]);
      B.add(CONE, '#B86242', [-0.28, h + 0.57, 0.26], 0, [0.34, 0.14, 0.34]);
      B.add(rbox(0.84, 0.05, 0.32, 0.018), '#C2783C', [0, LOBBY + 0.04, OFFICE_W / 2 + 0.16], [0.18, 0, 0]);
      for (let k = 0; k < 4; k++) Lg.add(SPH_LO, '#FDE090', [-0.45 + k * 0.3, h + 0.48, -0.02], 0, 0.028);
    } else if (kind === 'study') {
      B.add(rbox(0.56, 0.56, 0.56, 0.04), '#9C968B', [0, h + 0.42, 0]);
      B.add(CONE, '#3A6660', [0, h + 0.86, 0], 0, [0.42, 0.34, 0.42]);
      Lg.add(CYL, '#FFE1A0', [0, h + 0.48, 0.29], [Math.PI / 2, 0, 0], [0.16, 0.02, 0.16]);
      Lg.add(CYL, '#FFE1A0', [0.29, h + 0.48, 0], [0, 0, Math.PI / 2], [0.16, 0.02, 0.16]);
    }
    return { b: B.build(), gs: Gs.build(), lg: Lg.build() };
  }, [h, floors, acc, accent, kind]);
  useDispose(geo);
  // red beacon on the antenna: a slow, smooth pulse (never a hard blink)
  const beacon = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => { if (beacon.current) beacon.current.emissiveIntensity = reduced ? 1.5 : 1.0 + 1.2 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 2.2)); });
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={geo.b} material={mats.clay} castShadow receiveShadow />
      <mesh geometry={geo.gs} material={mats.glass} receiveShadow />
      <mesh geometry={geo.lg} material={glowM} />
      <instancedMesh ref={wins} args={[undefined, undefined, n]} key={n}><planeGeometry args={[0.3, 0.42]} /><meshBasicMaterial /></instancedMesh>
      <mesh position={[0.55, h + 0.42, 0.55]}><cylinderGeometry args={[0.016, 0.02, 0.8, 8]} /><meshStandardMaterial color="#8A93A3" roughness={0.4} /></mesh>
      <mesh position={[0.55, h + 0.84, 0.55]}><sphereGeometry args={[0.035, 12, 8]} /><meshStandardMaterial ref={beacon} color="#FF5A4A" emissive="#FF3020" roughness={0.4} /></mesh>
      {flag}
      {dusk && employed && lit > 0 && <pointLight position={[OFFICE_W, h * 0.5, OFFICE_W]} color="#FFD27A" intensity={Math.min(3, lit * 0.4)} distance={3.2} decay={2} />}
      <Contact spots={[[0, 0, OFFICE_W * 1.8, OFFICE_W * 1.8]]} y={0.026} />
    </group>
  );
}

// ---------- street furniture, bus stop, bikes, park (decoration, no number) ----------
const LAMPS_X = [-1.2, 0.3, 2.4, 4.3]; // none by the house lot (pallet, plant, mailbox)
const FRONT_LAMPS_X = [-3.8, -2.1, 0.9, 4.3];
export function StreetProps({ dusk, ox, season, reduced }: { dusk: boolean; ox: number; season: Season; reduced: boolean }) {
  const mats = useMemo(() => ({ clay: clay(0.55), glass: clay(0.1, { metalness: 0.1, envMapIntensity: 1.4, transparent: true, opacity: 0.55 }) }), []);
  const glowU = useGlow(dusk ? 3.0 : 0, reduced);
  const glowM = useMemo(() => glowMat(glowU, 0.3), [glowU]);
  useDispose(mats, glowM);
  const geo = useMemo(() => {
    const B = new Builder(), Lg = new Builder(), Gs = new Builder();
    const lamp = (x: number, z: number, face: 1 | -1) => {
      B.add(CYL8, '#4E5870', [x, 0.5, z], 0, [0.022, 1.0, 0.022]);
      B.add(CYL8, '#4E5870', [x, 0.06, z], 0, [0.045, 0.1, 0.045]);
      B.add(rbox(0.06, 0.035, 0.2, 0.012), '#4E5870', [x, 1.0, z + face * 0.08]);
      Lg.add(BOX, '#FFE6B5', [x, 0.975, z + face * 0.14], 0, [0.07, 0.02, 0.09]);
    };
    // on the house side of the walk, so they stand behind the character (never between the camera and the face)
    for (const x of LAMPS_X) if (Math.abs(x - ox) > 0.35) lamp(x, WALK_Z - 0.27, 1);
    for (const x of FRONT_LAMPS_X) lamp(x, FRONT_WALK_Z - 0.12, -1);
    const bench = (x: number, z: number, r: number, c: string) => {
      const R = (a: number, b: number): P3 => [x + Math.cos(r) * a + Math.sin(r) * b, 0, z - Math.sin(r) * a + Math.cos(r) * b];
      const p = R(0, 0); B.add(rbox(0.5, 0.045, 0.17, 0.015), c, [p[0], 0.17, p[2]], r);
      const q = R(0, -0.075); B.add(rbox(0.5, 0.13, 0.035, 0.012), c, [q[0], 0.26, q[2]], r);
      for (const s of [-0.2, 0.2]) { const l = R(s, 0); B.add(BOX, '#4E5870', [l[0], 0.08, l[2]], r, [0.035, 0.16, 0.13]); }
    };
    for (const x of [-0.8, 3.2]) if (Math.abs(x - ox) > 0.6 && Math.abs(x - CROSS_X) > 0.5) bench(x, WALK_Z + 0.2, Math.PI, '#F2A65A');
    B.add(CYL, '#4CB98A', [1.6, 0.1, WALK_Z + 0.24], 0, [0.06, 0.2, 0.06]);
    B.add(CYL, '#E8453C', [-2.2, 0.08, WALK_Z + 0.24], 0, [0.045, 0.16, 0.045]);
    // bus stop on the far pavement, beside the pond (kept off the line from the camera to the house door, so the
    // key-moment close-up stays clear): coral roof, glass back, bench, a glowing ad panel and a round stop sign
    const bx = 2.5, bz = FRONT_WALK_Z + 0.06;
    B.add(rbox(0.95, 0.05, 0.34, 0.02), '#FF7F6E', [bx, 0.55, bz]);
    for (const s of [-0.42, 0.42]) B.add(CYL8, '#4E5870', [bx + s, 0.27, bz + 0.12], 0, [0.022, 0.55, 0.022]);
    Gs.add(BOX, '#BFE6F5', [bx, 0.3, bz + 0.14], 0, [0.82, 0.4, 0.02]);
    B.add(rbox(0.6, 0.04, 0.14, 0.015), '#F4F2EE', [bx, 0.16, bz + 0.07]);
    Lg.add(rbox(0.03, 0.34, 0.26, 0.012), '#8E7DFF', [bx + 0.47, 0.27, bz + 0.02]);
    B.add(CYL8, '#4E5870', [bx - 0.6, 0.3, bz - 0.06], 0, [0.016, 0.6, 0.016]);
    Lg.add(CYL, '#22B5A6', [bx - 0.6, 0.62, bz - 0.06], [Math.PI / 2, 0, 0], [0.08, 0.02, 0.08]);
    // shared bikes (bright frames), parked side by side
    for (let k = 0; k < 3; k++) {
      const x = 3.45 + k * 0.17, z = FRONT_WALK_Z + 0.02, c = k === 1 ? '#7ED957' : '#FFC93C';
      for (const dz of [-0.13, 0.13]) B.add(TORUS, '#2E3445', [x, 0.085, z + dz], Math.PI / 2, 0.075);
      B.add(CYL8, c, [x, 0.14, z], [Math.PI / 2 - 0.2, 0, 0], [0.018, 0.28, 0.018]);
      B.add(CYL8, c, [x, 0.17, z + 0.1], [0.25, 0, 0], [0.016, 0.18, 0.016]);
      B.add(rbox(0.1, 0.05, 0.08, 0.015), c, [x, 0.22, z + 0.16]);
    }
    // park: flower beds and a few lily pads in the pond
    for (const [x, z, w] of [[-4.0, 4.65, 0.9], [-1.8, 4.6, 1.0], [-2.65, 4.15, 0.5]] as const) B.add(rbox(w, 0.08, 0.3, 0.035), '#FFFFFF', [x, 0.04, z], 0, 1, 0.15);
    const [x0, z0, x1, z1] = POND;
    for (let k = 0; k < 5; k++) B.add(CYL, '#58B368', [x0 + 0.3 + hash(k, 81) * (x1 - x0 - 0.6), 0.078, z0 + 0.15 + hash(k, 82) * (z1 - z0 - 0.3)], 0, [0.07 + hash(k, 83) * 0.04, 0.008, 0.07 + hash(k, 83) * 0.04]);
    return { b: B.build(), lg: Lg.build(), gs: Gs.build() };
  }, [ox]);
  useDispose(geo);
  const flowers = useMemo(() => {
    const S = new Builder(), c = SEASON_M[season];
    const fl = season === 'winter' ? ['#F4F8FB', '#DCE7EE'] : season === 'autumn' ? ['#FF9A3D', '#FFC94A', '#E8664A'] : ['#FF6F91', '#FFD166', '#FF9F6E', '#B58BFF', '#FFFFFF'];
    let k = 0;
    for (const [x, z, w] of [[-4.0, 4.65, 0.9], [-1.8, 4.6, 1.0], [-2.65, 4.15, 0.5]] as const) for (let u = -w / 2 + 0.09; u < w / 2 - 0.05; u += 0.11, k++) {
      S.add(SPH_LO, k % 3 === 0 ? c.leaf2 : fl[k % fl.length], [x + u, 0.12, z + (k % 2 ? 0.05 : -0.05)], 0, [0.06, 0.05, 0.06]);
    }
    // bushes around the pond and along the house lot
    for (const [x, z, s] of [[0.8, 4.2, 0.16], [0.75, 4.6, 0.13], [4.15, 4.1, 0.15], [-1.62, 1.35, 0.14], [-4.75, 0.9, 0.16], [-4.7, -0.1, 0.13]] as const) S.add(SPH_LO, c.pine, [x, s * 0.7, z], 0, [s, s * 0.8, s]);
    return S.build();
  }, [season]);
  useDispose(flowers);
  return (
    <group>
      <mesh geometry={geo.b} material={mats.clay} castShadow receiveShadow />
      <mesh geometry={geo.lg} material={glowM} />
      <mesh geometry={geo.gs} material={mats.glass} />
      <mesh geometry={flowers} material={mats.clay} castShadow receiveShadow />
      <LampHalos ox={ox} glowU={glowU} />
      <Boat reduced={reduced} />
    </group>
  );
}

/** Soft warm dusk glow pools under street lamps (1 instanced draw, fades smoothly with glowU). */
let haloTex: THREE.CanvasTexture | null = null;
function lampHaloTex(): THREE.CanvasTexture {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,224,150,0.42)');
  grd.addColorStop(0.5, 'rgba(255,205,120,0.16)');
  grd.addColorStop(1, 'rgba(255,190,100,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  return haloTex;
}

function LampHalos({ ox, glowU }: { ox: number; glowU: { value: number } }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const items = useMemo(() => {
    const out: Item[] = [];
    for (const x of LAMPS_X) if (Math.abs(x - ox) > 0.35) out.push({ p: [x, 0.028, WALK_Z - 0.13], s: [0.95, 1, 0.95] });
    for (const x of FRONT_LAMPS_X) out.push({ p: [x, 0.028, FRONT_WALK_Z - 0.24], s: [0.95, 1, 0.95] });
    return out;
  }, [ox]);
  useInst(ref, items);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);
  useDispose(geo);
  useFrame(() => {
    const m = matRef.current;
    if (!m) return;
    const k = THREE.MathUtils.clamp(glowU.value / 3, 0, 1);
    m.opacity = k * 0.72;
    m.visible = k > 0.02;
  });
  return (
    <instancedMesh ref={ref} args={[geo, undefined, Math.max(1, items.length)]} renderOrder={2}>
      <meshBasicMaterial ref={matRef} map={lampHaloTex()} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </instancedMesh>
  );
}

/** A little paddle boat drifting slowly around the pond with gentle water ripples (tap for a playful speed boost!). */
function Boat({ reduced }: { reduced: boolean }) {
  const g = useRef<THREE.Group>(null);
  const rip1 = useRef<THREE.Mesh>(null);
  const rip2 = useRef<THREE.Mesh>(null);
  const ripMat1 = useRef<THREE.MeshBasicMaterial>(null);
  const ripMat2 = useRef<THREE.MeshBasicMaterial>(null);
  const angleRef = useRef(1);
  const boostRef = useRef(0);
  const [x0, z0, x1, z1] = POND;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) / 2 - 0.35, rz = (z1 - z0) / 2 - 0.17;
  useFrame(({ clock }, dt) => {
    const o = g.current;
    if (!o) return;
    const et = reduced ? 1 : clock.elapsedTime;
    boostRef.current = Math.max(0, boostRef.current - dt * 1.6);
    if (!reduced) angleRef.current += Math.min(dt, 0.1) * (0.12 + boostRef.current * 1.45);
    const t = reduced ? 1 : angleRef.current;
    const bx = cx + Math.cos(t) * rx, bz = cz + Math.sin(t) * rz;
    o.position.set(bx, 0.075 + Math.sin(et * 1.5) * 0.005 + boostRef.current * 0.02, bz);
    o.rotation.y = Math.atan2(-Math.cos(t) * rz, -Math.sin(t) * rx) + Math.PI / 2;
    o.rotation.z = reduced ? 0 : Math.sin(et * (1.9 + boostRef.current * 4)) * (0.045 + boostRef.current * 0.09);
    for (const [mesh, mat, phase] of [[rip1.current, ripMat1.current, 0], [rip2.current, ripMat2.current, 0.5]] as const) {
      if (!mesh || !mat) continue;
      const u = (et * (0.36 + boostRef.current * 0.4) + phase) % 1;
      mesh.position.set(bx, 0.073, bz);
      mesh.scale.setScalar(0.65 + u * (1.5 + boostRef.current * 0.6));
      mat.opacity = (1 - u) * (0.32 + boostRef.current * 0.25);
    }
  });
  const hull = useMemo(() => rbox(0.26, 0.07, 0.15, 0.04, 3), []);
  const ring = useMemo(() => new THREE.RingGeometry(0.11, 0.135, 24).rotateX(-Math.PI / 2), []);
  useDispose(hull, ring);
  return (
    <group>
      <mesh ref={rip1} geometry={ring} renderOrder={2}><meshBasicMaterial ref={ripMat1} color="#E6F8FF" transparent opacity={0.22} depthWrite={false} /></mesh>
      <mesh ref={rip2} geometry={ring} renderOrder={2}><meshBasicMaterial ref={ripMat2} color="#E6F8FF" transparent opacity={0.14} depthWrite={false} /></mesh>
      <group ref={g} onClick={(e) => { if (e.delta > 5) return; e.stopPropagation(); boostRef.current = 1; playSfx('water'); }}>
        <mesh geometry={hull} castShadow><meshStandardMaterial color="#FFFFFF" roughness={0.4} /></mesh>
        <mesh position={[0.02, 0.08, 0]} castShadow><sphereGeometry args={[0.065, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#FFB020" roughness={0.35} /></mesh>
      </group>
    </group>
  );
}

// ---------- differentiated city scenery (tier-1 metro, hometown hills & bridge, abroad double-decker bus) ----------
export function SceneryProps({ scenery, season, accent, dusk, paused, reduced }: { scenery: SceneryKind; season: Season; accent: string; dusk: boolean; paused: boolean; reduced: boolean }) {
  if (scenery === 'metro') return <MetroSkyline accent={accent} dusk={dusk} paused={paused} reduced={reduced} />;
  if (scenery === 'hometown') return <HometownScenery season={season} dusk={dusk} reduced={reduced} />;
  if (scenery === 'abroad') return <AbroadScenery dusk={dusk} paused={paused} reduced={reduced} />;
  return null;
}

/** Tier-1 cities (北上广深): elevated viaduct + gliding sleek 3-car metro train along the rear skyline. */
function MetroSkyline({ accent, dusk, paused, reduced }: { accent: string; dusk: boolean; paused: boolean; reduced: boolean }) {
  const trainRef = useRef<THREE.Group>(null);
  const clockRef = useRef(0);
  const mats = useMemo(() => ({ clay: clay(0.55) }), []);
  const glowU = useGlow(dusk ? 2.4 : 0.25, reduced);
  const glowM = useMemo(() => glowMat(glowU), [glowU]);
  useDispose(mats, glowM);
  const viaduct = useMemo(() => {
    const B = new Builder();
    const z = -4.22, y = 1.68;
    B.add(rbox(PL * 2 - 0.1, 0.13, 0.44, 0.03), '#E5E9F0', [0, y, z]);
    B.add(rbox(PL * 2 - 0.1, 0.05, 0.04, 0.015), '#B8C1D1', [0, y + 0.09, z + 0.2]);
    B.add(rbox(PL * 2 - 0.1, 0.05, 0.04, 0.015), '#B8C1D1', [0, y + 0.09, z - 0.2]);
    for (const px of [-3.9, -1.3, 1.3, 3.9]) {
      B.add(rbox(0.24, y, 0.24, 0.04), '#D2D8E2', [px, y / 2, z]);
      B.add(rbox(0.36, 0.12, 0.36, 0.03), '#BCC4D2', [px, 0.06, z]);
    }
    return B.build();
  }, []);
  const trainGeo = useMemo(() => {
    const B = new Builder(), Lg = new Builder();
    const stripe = mix(accent, '#FFFFFF', 0.12);
    for (const cx of [-0.72, 0, 0.72]) {
      B.add(rbox(0.66, 0.24, 0.24, 0.05), '#F8FAFC', [cx, 0.15, 0]);
      B.add(BOX, stripe, [cx, 0.11, 0.122], 0, [0.64, 0.035, 0.008]);
      for (const wx of [-0.2, 0, 0.2]) Lg.add(BOX, '#FFE5A8', [cx + wx, 0.18, 0.122], 0, [0.12, 0.075, 0.008]);
    }
    Lg.add(BOX, '#FFF3C4', [1.055, 0.13, 0], 0, [0.02, 0.05, 0.16]);
    return { b: B.build(), lg: Lg.build() };
  }, [accent]);
  useDispose(viaduct, trainGeo);
  useFrame((_, dt) => {
    if (!paused) clockRef.current += Math.min(dt, 0.1);
    const g = trainRef.current;
    if (!g) return;
    const t = reduced ? 3.5 : clockRef.current;
    const L = PL * 2 + 2.4;
    const x = ((t * 1.45) % L) - L / 2;
    const edge = THREE.MathUtils.clamp((PL - 0.65 - Math.abs(x)) / 0.85, 0, 1);
    g.position.set(x, 1.75, -4.22);
    g.scale.set(edge, edge, edge);
  });
  return (
    <group>
      <mesh geometry={viaduct} material={mats.clay} castShadow receiveShadow />
      <group ref={trainRef}>
        <mesh geometry={trainGeo.b} material={mats.clay} castShadow />
        <mesh geometry={trainGeo.lg} material={glowM} />
      </group>
    </group>
  );
}

/** Hometown / small-city scenery: rolling seasonal hills behind the town + arched wooden pond footbridge & lanterns. */
function HometownScenery({ season, dusk, reduced }: { season: Season; dusk: boolean; reduced: boolean }) {
  const mats = useMemo(() => ({ clay: clay(0.75) }), []);
  const glowU = useGlow(dusk ? 2.8 : 0.4, reduced);
  const glowM = useMemo(() => glowMat(glowU), [glowU]);
  useDispose(mats, glowM);
  const geo = useMemo(() => {
    const B = new Builder(), Lg = new Builder();
    const hillC = season === 'winter' ? '#E4EDF4' : season === 'autumn' ? '#D6A65C' : season === 'spring' ? '#79C484' : '#58A86C';
    const hillC2 = season === 'winter' ? '#CEDBE6' : season === 'autumn' ? '#C4844C' : '#4D9668';
    // Soft rolling background hills along the far edge
    B.add(SPH_LO, hillC, [-3.3, 0.1, -4.35], 0, [1.75, 1.05, 0.85]);
    B.add(SPH_LO, hillC2, [-1.4, 0.05, -4.45], 0, [1.55, 1.32, 0.8]);
    B.add(SPH_LO, hillC, [3.2, 0.08, -4.38], 0, [1.8, 1.15, 0.82]);
    // Charming arched wooden footbridge across the pond + red-gold hanging lanterns
    const [x0, z0, x1, z1] = POND;
    const bx = (x0 + x1) / 2 - 0.45, bz = (z0 + z1) / 2;
    for (let k = -3; k <= 3; k++) {
      const dz = k * 0.125;
      const arch = Math.cos((k / 3.2) * (Math.PI / 2)) * 0.16;
      B.add(rbox(0.42, 0.03, 0.11, 0.01), '#B87B4B', [bx, 0.1 + arch, bz + dz]);
      for (const sx of [-0.19, 0.19]) B.add(CYL8, '#8B5A34', [bx + sx, 0.21 + arch, bz + dz], 0, [0.014, 0.18, 0.014]);
    }
    for (const side of [-1, 1]) {
      const pz = bz + side * 0.44;
      B.add(CYL8, '#6B462B', [bx + 0.22, 0.28, pz], 0, [0.016, 0.56, 0.016]);
      Lg.add(SPH_LO, '#FF8C52', [bx + 0.22, 0.5, pz], 0, [0.055, 0.075, 0.055]);
    }
    return { b: B.build(), lg: Lg.build() };
  }, [season]);
  useDispose(geo);
  return (
    <group>
      <mesh geometry={geo.b} material={mats.clay} castShadow receiveShadow />
      <mesh geometry={geo.lg} material={glowM} />
    </group>
  );
}

/** Study abroad scenery: classic red phone booth by the park + animated red double-decker bus on the road. */
function AbroadScenery({ dusk, paused, reduced }: { dusk: boolean; paused: boolean; reduced: boolean }) {
  const busRef = useRef<THREE.Group>(null);
  const clockRef = useRef(2.2);
  const mats = useMemo(() => ({ clay: clay(0.42), glass: clay(0.12, { metalness: 0.1, envMapIntensity: 1.4 }) }), []);
  const glowU = useGlow(dusk ? 2.4 : 0.2, reduced);
  const glowM = useMemo(() => glowMat(glowU), [glowU]);
  useDispose(mats, glowM);
  const booth = useMemo(() => {
    const B = new Builder(), Lg = new Builder();
    const x = -0.35, z = FRONT_WALK_Z + 0.08;
    B.add(rbox(0.24, 0.56, 0.24, 0.03), '#D83B35', [x, 0.28, z]);
    B.add(SPH_LO, '#D83B35', [x, 0.56, z], 0, [0.13, 0.06, 0.13]);
    Lg.add(BOX, '#FFF0C2', [x, 0.34, z + 0.122], 0, [0.16, 0.26, 0.01]);
    return { b: B.build(), lg: Lg.build() };
  }, []);
  const bus = useMemo(() => {
    const B = new Builder(), Lg = new Builder();
    B.add(rbox(1.06, 0.38, 0.38, 0.05), '#DC3B36', [0, 0.26, 0]);
    B.add(BOX, '#F7F3EA', [0, 0.24, 0.194], 0, [1.02, 0.035, 0.008]);
    for (const wy of [0.17, 0.34]) for (const wx of [-0.34, -0.11, 0.12, 0.35]) {
      Lg.add(BOX, '#FFE5A6', [wx, wy, 0.194], 0, [0.16, 0.09, 0.008]);
    }
    for (const wx of [-0.34, 0.34]) for (const wz of [-0.17, 0.17]) {
      B.add(CYL8, '#2A2F3C', [wx, 0.075, wz], [Math.PI / 2, 0, 0], [0.075, 0.05, 0.075]);
    }
    return { b: B.build(), lg: Lg.build() };
  }, []);
  useDispose(booth, bus);
  useFrame((_, dt) => {
    if (!paused) clockRef.current += Math.min(dt, 0.1);
    const g = busRef.current;
    if (!g) return;
    const t = reduced ? 2.4 : clockRef.current;
    const L = PL * 2 + 1.8;
    const x = -(((t * 0.52) % L) - L / 2);
    const edge = THREE.MathUtils.clamp((PL - 0.45 - Math.abs(x)) / 0.55, 0, 1);
    g.position.set(x, 0, ROAD_Z - 0.28);
    g.rotation.y = Math.PI;
    g.scale.setScalar(edge);
  });
  return (
    <group>
      <mesh geometry={booth.b} material={mats.clay} castShadow receiveShadow />
      <mesh geometry={booth.lg} material={glowM} />
      <group ref={busRef}>
        <mesh geometry={bus.b} material={mats.clay} castShadow />
        <mesh geometry={bus.lg} material={glowM} />
      </group>
    </group>
  );
}

/** A few birds gliding in slow loops high over the city; wings beat slowly (decoration). */
const BIRDS = 5;
export function Birds({ reduced }: { reduced: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    // a soft "V": two thin wedges
    const g = new THREE.BufferGeometry();
    const v = [0, 0, 0.03, -0.16, 0.04, -0.03, 0, 0, -0.04, 0, 0, 0.03, 0.16, 0.04, -0.03, 0, 0, -0.04];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  useDispose(geo);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = reduced ? 3 : clock.elapsedTime;
    for (let i = 0; i < BIRDS; i++) {
      const a = t * 0.16 + i * 0.35, r = 3.2 + (i % 2) * 0.4;
      o.position.set(-0.8 + Math.cos(a) * r - i * 0.12, 4.1 + Math.sin(t * 0.5 + i) * 0.12 + (i % 3) * 0.15, -1.2 + Math.sin(a) * r * 0.6);
      o.rotation.set(0, -a, 0);
      o.scale.set(1, 0.6 + Math.sin(t * 2.6 + i * 1.7) * 0.5, 1); // slow wing beats, mostly gliding
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, undefined, BIRDS]} frustumCulled={false}><meshBasicMaterial color="#4A5068" side={THREE.DoubleSide} /></instancedMesh>;
}

// ---------- light ----------
/** Clean daylight: a white-warm sun high in the sky by day, a low peach sun at dusk; cool sky fill and a soft rim light
 *  from behind so edges separate from the sky. Same `day` input. */
export function ModernLights({ day, weather, theme = 'default', low = false }: { day: number; weather: Weather; theme?: ThemeId; low?: boolean }) {
  const th = themeOf(theme);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const smoothDay = useRef(day);
  const smoothCover = useRef({ sun: 1, cloud: 0.8, rain: 0.5, storm: 0.35 }[weather]);
  const flash = useRef(0);
  const sunC = useMemo(() => new THREE.Color(), []);
  const skyC = useMemo(() => new THREE.Color(), []);
  const gndC = useMemo(() => new THREE.Color(), []);
  const rimC = useMemo(() => new THREE.Color(), []);
  const sun0 = useMemo(() => new THREE.Color(th.sun[0]), [th]);
  const sun1 = useMemo(() => new THREE.Color(th.sun[1]), [th]);
  const sky0 = useMemo(() => new THREE.Color(th.hemiSky[0]), [th]);
  const sky1 = useMemo(() => new THREE.Color(th.hemiSky[1]), [th]);
  const gnd0 = useMemo(() => new THREE.Color(th.hemiGround[0]), [th]);
  const gnd1 = useMemo(() => new THREE.Color(th.hemiGround[1]), [th]);
  const rim0 = useMemo(() => new THREE.Color(th.rim[0]), [th]);
  const rim1 = useMemo(() => new THREE.Color(th.rim[1]), [th]);
  const targetCover = { sun: 1, cloud: 0.8, rain: 0.5, storm: 0.35 }[weather];
  const mapDim = low ? 1024 : 2048;

  useFrame(({ clock }, dt) => {
    const k = Math.min(1, dt * 3.5);
    smoothDay.current += (day - smoothDay.current) * k;
    smoothCover.current += (targetCover - smoothCover.current) * k;
    const d = smoothDay.current;
    const cov = smoothCover.current;
    const elev = lerp(0.3, 0.95, d);
    const R = 16;
    if (sunRef.current) {
      sunRef.current.position.set(-Math.cos(elev) * R * 0.75, Math.sin(elev) * R, Math.cos(elev) * R * 0.65);
      sunRef.current.color.copy(sun0).lerp(sun1, d);
      sunRef.current.intensity = lerp(1.75, 2.7, d) * cov;
    }
    if (rimRef.current) {
      rimRef.current.color.copy(rim0).lerp(rim1, d);
      rimRef.current.intensity = lerp(th.rimI[0], th.rimI[1], d);
    }
    if (hemi.current) {
      const baseHemi = lerp(0.55, 0.92, d) * (weather === 'sun' ? 1 : 1.08);
      if (weather === 'storm') {
        const t = clock.elapsedTime % 3.4;
        flash.current = t > 3.1 && t < 3.2 ? 1 : Math.max(0, flash.current - dt * 6);
      } else {
        flash.current = Math.max(0, flash.current - dt * 6);
      }
      hemi.current.color.copy(sky0).lerp(sky1, d);
      hemi.current.groundColor.copy(gnd0).lerp(gnd1, d);
      hemi.current.intensity = baseHemi + flash.current * 3;
    }
  });

  const initElev = lerp(0.3, 0.95, day);
  const initPos: [number, number, number] = [-Math.cos(initElev) * 12, Math.sin(initElev) * 16, Math.cos(initElev) * 10.4];
  sunC.copy(sun0).lerp(sun1, day);
  skyC.copy(sky0).lerp(sky1, day);
  gndC.copy(gnd0).lerp(gnd1, day);
  rimC.copy(rim0).lerp(rim1, day);

  return (
    <>
      <hemisphereLight ref={hemi} color={skyC} groundColor={gndC} intensity={lerp(0.85, 1.25, day)} />
      <directionalLight ref={sunRef} position={initPos} color={sunC} intensity={lerp(1.5, 2.5, day) * targetCover} castShadow
        shadow-mapSize={[mapDim, mapDim]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={3}
        shadow-camera-left={-7.5} shadow-camera-right={7.5} shadow-camera-top={7.5} shadow-camera-bottom={-7.5} shadow-camera-near={2} shadow-camera-far={36} />
      <directionalLight ref={rimRef} position={[-10, 6, -12]} color={rimC} intensity={lerp(th.rimI[0], th.rimI[1], day)} />
      {th.fill && <directionalLight position={[12, 3, 4]} color={th.fill.color} intensity={lerp(th.fill.i[0], th.fill.i[1], day)} />}
    </>
  );
}
