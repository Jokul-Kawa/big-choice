// Unified 3D-CG Character Token on the isometric architectural sandtable:
// A sleek faceted obsidian-and-brushed-metal architectural chess pawn topped with a floating high-resolution
// circular 3D-CG anime portrait medallion (`avatars/<id>.jpg`) and mood-reactive luminous halo ring.
// Preserves 100% of engine visual mappings (5 mood halos & bounce, commute glide, suitcase/books prop,
// rain umbrella dome, burnout storm cloud, pet cat, celebration lift, partner companion).
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { avatarUrl, type CharacterId, type CharacterLook, type Face } from '../characters.ts';
import type { HomeProp } from '../visuals.ts';
import { catParts, contactShadowTexture, OUTFITS, softMat, stormParts, suitcaseParts } from '../figure.ts';
import type { OutfitId } from '../../../shop/cosmetics.ts';

export interface CharacterProps {
  look: CharacterLook;
  face: Face;
  accent: string;
  /** 0 = standing, 1 = walking (glide cadence & forward lean). Read every frame. */
  walk: RefObject<number>;
  /** Legacy boolean prop (true = suitcase). Prefer `prop` for context-aware props ('suitcase' | 'books'). */
  suitcase?: boolean;
  prop?: HomeProp;
  /** Translucent architectural canopy dome when it rains / storms outdoors. */
  umbrella?: boolean;
  stressCloud?: boolean;
  /** Head position in world space is written here every frame (for the HTML speech bubble). */
  headAnchor?: RefObject<THREE.Object3D | null>;
  /** Key-moment focus: keep vertical position steady. */
  still?: boolean;
  /** Play a cheerful celebration lift on milestone / boost events. */
  celebrate?: boolean;
  /** Play a warm friendly sway (used for companion partner greeting). */
  wave?: boolean;
  /** Equipped outfit (shop decoration): tints pawn collar + adds companion cat when pet_cat. */
  outfit?: OutfitId;
}

/** Shared high-DPI circular 3D-CG portrait textures cached per character id (max 12). */
const portraitCache = new Map<CharacterId, { tex: THREE.CanvasTexture; loaded: boolean; listeners: Set<() => void> }>();
function portraitTokenTex(id: CharacterId, onReady?: () => void): THREE.CanvasTexture {
  let entry = portraitCache.get(id);
  if (!entry) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    // Sleek dark obsidian studio fallback while JPEG decodes (~5ms)
    const drawBase = () => {
      g.clearRect(0, 0, 256, 256);
      const bg = g.createRadialGradient(128, 108, 16, 128, 128, 120);
      bg.addColorStop(0, '#1E2A40');
      bg.addColorStop(1, '#0B101D');
      g.beginPath();
      g.arc(128, 128, 114, 0, Math.PI * 2);
      g.fillStyle = bg;
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      g.stroke();
    };
    drawBase();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.userData = { shared: true };
    entry = { tex, loaded: false, listeners: new Set() };
    portraitCache.set(id, entry);

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      g.clearRect(0, 0, 256, 256);
      // Soft ambient drop glow
      g.save();
      g.beginPath();
      g.arc(128, 128, 114, 0, Math.PI * 2);
      g.clip();
      // Zoom slightly toward the upper-center face portrait
      g.drawImage(img, -10, -4, 276, 276);
      // Subtle top rim sheen + lower studio shadow bevel
      const sheen = g.createLinearGradient(0, 14, 0, 242);
      sheen.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
      sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(0.8, 'rgba(8, 12, 22, 0)');
      sheen.addColorStop(1, 'rgba(8, 12, 22, 0.34)');
      g.fillStyle = sheen;
      g.fillRect(0, 0, 256, 256);
      g.restore();

      // Crisp metallic hairline border
      g.beginPath();
      g.arc(128, 128, 113, 0, Math.PI * 2);
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(248, 250, 252, 0.92)';
      g.stroke();

      tex.needsUpdate = true;
      entry!.loaded = true;
      entry!.listeners.forEach((fn) => fn());
      entry!.listeners.clear();
    };
    img.src = avatarUrl(id);
  }
  if (!entry.loaded && onReady) entry.listeners.add(onReady);
  return entry.tex;
}

const MOOD_GLOW: Record<Face, string> = {
  joy: '#FBBF24',
  smile: '#5EEAD4',
  flat: '#94A3B8',
  sad: '#60A5FA',
  cry: '#3B82F6',
};
const haloCache = new Map<string, THREE.CanvasTexture>();
function haloRingTex(accent: string, face: Face): THREE.CanvasTexture {
  const key = `${accent}:${face}`;
  const hit = haloCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const mood = MOOD_GLOW[face];
  const gr = g.createRadialGradient(64, 64, 38, 64, 64, 63);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(0.45, mood + (face === 'joy' ? '88' : face === 'flat' ? '44' : '66'));
  gr.addColorStop(0.75, accent + '36');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  g.beginPath();
  g.arc(64, 64, 48, 0, Math.PI * 2);
  g.lineWidth = 3.5;
  g.strokeStyle = accent;
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: true };
  haloCache.set(key, tex);
  return tex;
}

/** Shared sleek architectural chess-pawn geometry + miniature props. */
interface SharedKit {
  pawnGeo: THREE.LatheGeometry;
  collarGeo: THREE.TorusGeometry;
  baseRingGeo: THREE.RingGeometry;
  stemGeo: THREE.CylinderGeometry;
  suit: ReturnType<typeof suitcaseParts>;
  storm: ReturnType<typeof stormParts>;
  cat: { g: ReturnType<typeof catParts>; m: Record<'fur' | 'light' | 'dark', THREE.Material> };
  bookGeo: THREE.BoxGeometry;
  pageGeo: THREE.BoxGeometry;
  umbCanopy: THREE.SphereGeometry;
  m: Record<'obsidian' | 'chrome' | 'suit' | 'dark' | 'cloud' | 'bolt' | 'shadow' | 'book1' | 'book2' | 'book3' | 'page', THREE.Material>;
}
let shared: SharedKit | null = null;
function kit(): SharedKit {
  if (shared) return shared;
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.145, 0),
    new THREE.Vector2(0.148, 0.025),
    new THREE.Vector2(0.125, 0.065),
    new THREE.Vector2(0.088, 0.16),
    new THREE.Vector2(0.064, 0.32),
    new THREE.Vector2(0.072, 0.41),
    new THREE.Vector2(0.044, 0.49),
    new THREE.Vector2(0, 0.52),
  ];
  shared = {
    pawnGeo: new THREE.LatheGeometry(pts, 28),
    collarGeo: new THREE.TorusGeometry(0.074, 0.015, 10, 28).rotateX(Math.PI / 2),
    baseRingGeo: new THREE.RingGeometry(0.155, 0.2, 32).rotateX(-Math.PI / 2),
    stemGeo: new THREE.CylinderGeometry(0.012, 0.018, 0.16, 10),
    suit: suitcaseParts(),
    storm: stormParts(),
    cat: { g: catParts(), m: { fur: softMat('#F2A65A', 0.8, {}, 0.25), light: softMat('#FFF1DE', 0.8, {}, 0.2), dark: softMat('#2A211D', 0.35, {}, 0.05) } },
    bookGeo: new THREE.BoxGeometry(0.18, 0.048, 0.13),
    pageGeo: new THREE.BoxGeometry(0.165, 0.036, 0.125),
    umbCanopy: new THREE.SphereGeometry(0.38, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.44),
    m: {
      obsidian: new THREE.MeshStandardMaterial({ color: '#1B2436', roughness: 0.28, metalness: 0.52 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.22, metalness: 0.78 }),
      suit: softMat('#D9734E', 0.45),
      dark: softMat('#2E3038', 0.4),
      cloud: softMat('#5E6672', 0.9, {}, 0.3),
      bolt: new THREE.MeshStandardMaterial({ color: '#FFD447', emissive: '#FFB800', emissiveIntensity: 0.9, roughness: 0.4 }),
      shadow: new THREE.MeshBasicMaterial({ map: contactShadowTexture(), color: '#000', transparent: true, opacity: 0.26, depthWrite: false }),
      book1: softMat('#3E6FA6', 0.55),
      book2: softMat('#D96B52', 0.55),
      book3: softMat('#529B73', 0.55),
      page: softMat('#FAF4E6', 0.85),
    },
  };
  return shared;
}

const phaseOf = (id: string) => [...id].reduce((s, ch) => s + ch.charCodeAt(0) * 0.73, 0) % 5.1;

export function Character3D({ look, face, accent, walk, suitcase, prop, umbrella = false, stressCloud, headAnchor, still = false, celebrate = false, wave = false, outfit = 'default' }: CharacterProps) {
  const invalidate = useThree((s) => s.invalidate);
  const root = useRef<THREE.Group>(null);
  const badge = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const cloud = useRef<THREE.Group>(null);
  const boltM = useRef<THREE.Mesh>(null);
  const catG = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);

  const K = kit();
  const phase = useMemo(() => phaseOf(look.id), [look.id]);
  const fit = OUTFITS[outfit] ?? OUTFITS.default;
  const collarColor = fit.colors.outer ?? fit.colors.inner ?? look.top;
  const pet = fit.cat ? K.cat : null;
  const activeProp: HomeProp = prop ?? (suitcase ? 'suitcase' : 'none');

  const portraitTex = useMemo(() => portraitTokenTex(look.id, () => invalidate()), [look.id, invalidate]);
  const haloTex = useMemo(() => haloRingTex(accent, face), [accent, face]);

  const accentMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: accent, emissive: accent, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.35, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
  }), [accent]);
  const collarMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: collarColor, emissive: collarColor, emissiveIntensity: 0.16, roughness: 0.35, metalness: 0.4,
  }), [collarColor]);
  const umbMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: accent, roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.52, side: THREE.DoubleSide,
  }), [accent]);

  useEffect(() => () => { accentMat.dispose(); collarMat.dispose(); umbMat.dispose(); }, [accentMat, collarMat, umbMat]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const kw = walk.current ?? 0;
    const joyful = face === 'joy';
    const down = face === 'sad' || face === 'cry';
    const cadence = joyful ? 9.2 : down ? 5.8 : 7.8;
    const celebPulse = celebrate && !still ? Math.max(0, Math.sin(t * 3.1)) ** 3 : 0;

    if (root.current) {
      const stepBob = Math.abs(Math.sin(t * cadence)) * (joyful ? 0.042 : down ? 0.016 : 0.028) * kw;
      const idleFloat = still ? 0 : Math.sin(t * (down ? 1.4 : 2.1) + phase) * 0.014 * (1 - kw);
      root.current.position.y = stepBob + celebPulse * 0.09 + idleFloat;
      root.current.rotation.x = kw * 0.14;
      root.current.rotation.z = wave && !still ? Math.sin(t * 2.6 + phase) * 0.07 : Math.sin(t * cadence) * 0.04 * kw;
    }

    if (badge.current) {
      const hover = still ? 0 : Math.sin(t * 2.2 + phase) * 0.028;
      badge.current.position.y = (joyful ? 0.96 : down ? 0.88 : 0.92) + hover + celebPulse * 0.08;
    }

    if (ring.current) {
      const sc = 1 + (kw * 0.14 + 0.06) * Math.sin(t * 3.2 + phase);
      ring.current.scale.set(sc, sc, 1);
    }

    if (cloud.current && stressCloud) {
      cloud.current.position.y = 1.42 + Math.sin(t * 2.5) * 0.03;
      if (boltM.current) boltM.current.visible = Math.sin(t * 7.3) > 0.72;
    }

    if (catG.current && pet) {
      const hop = Math.abs(Math.sin(t * 7)) * 0.04 * kw;
      catG.current.position.set(0.32, hop, -0.06 - kw * 0.16);
      catG.current.rotation.y = kw > 0.15 ? 0 : 0.25 + Math.sin(t * 1.1) * 0.18;
      if (tail.current) tail.current.rotation.z = Math.sin(t * 3.2) * (0.28 + kw * 0.2);
    }
  });

  return (
    <group>
      {/* Soft contact shadow + pulsing accent beacon ring */}
      <mesh position-y={0.004} rotation-x={-Math.PI / 2} material={K.m.shadow}>
        <planeGeometry args={[0.52, 0.52]} />
      </mesh>
      <mesh ref={ring} position-y={0.008} geometry={K.baseRingGeo} material={accentMat} />

      {/* Sleek obsidian architectural chess-pawn spire + floating 3D-CG portrait medallion */}
      <group ref={root}>
        <mesh geometry={K.pawnGeo} material={K.m.obsidian} castShadow receiveShadow />
        <mesh position-y={0.39} geometry={K.collarGeo} material={collarMat} castShadow />
        <mesh position-y={0.56} geometry={K.stemGeo} material={K.m.chrome} />

        {/* Billboarded crisp circular 3D-CG portrait medallion + mood/accent halo */}
        <group ref={badge} position-y={0.92}>
          <sprite scale={[0.74, 0.74, 1]}>
            <spriteMaterial map={haloTex} transparent depthWrite={false} />
          </sprite>
          <sprite scale={[0.58, 0.58, 1]} renderOrder={3}>
            <spriteMaterial map={portraitTex} transparent depthWrite={false} />
          </sprite>
        </group>

        {/* Translucent architectural canopy dome in rain / storm */}
        {umbrella && (
          <mesh position={[0, 1.06, 0]} geometry={K.umbCanopy} material={umbMat} castShadow />
        )}
      </group>

      {/* Head anchor for speech bubble projection */}
      <object3D ref={headAnchor} position={[0, 1.32, 0]} />

      {/* Context-aware props at home */}
      {activeProp === 'suitcase' && (
        <group position={[-0.28, 0, 0.08]} rotation-y={0.28}>
          <mesh geometry={K.suit.shell} material={K.m.suit} castShadow />
          <mesh geometry={K.suit.dark} material={K.m.dark} castShadow />
        </group>
      )}
      {activeProp === 'books' && (
        <group position={[-0.28, 0, 0.08]} rotation-y={0.24}>
          <mesh position={[0, 0.024, 0]} geometry={K.bookGeo} material={K.m.book1} castShadow />
          <mesh position={[0.005, 0.072, -0.005]} rotation-y={0.18} geometry={K.bookGeo} material={K.m.book2} castShadow />
          <mesh position={[-0.004, 0.12, 0.004]} rotation-y={-0.14} geometry={K.bookGeo} material={K.m.book3} castShadow />
          <mesh position={[0.006, 0.072, -0.002]} rotation-y={0.18} geometry={K.pageGeo} material={K.m.page} />
        </group>
      )}

      {/* Companion cat (pet_cat outfit) */}
      {pet && (
        <group ref={catG} position={[0.32, 0, -0.06]}>
          <mesh geometry={pet.g.fur} material={pet.m.fur} castShadow />
          <mesh geometry={pet.g.light} material={pet.m.light} />
          <mesh geometry={pet.g.dark} material={pet.m.dark} />
          <group ref={tail} position={pet.g.tailRoot}><mesh geometry={pet.g.tail} material={pet.m.fur} castShadow /></group>
        </group>
      )}

      {/* Burnout / high-work-hours storm cloud */}
      {stressCloud && (
        <group ref={cloud} position={[0, 1.42, 0]}>
          <mesh geometry={K.storm.cloud} material={K.m.cloud} castShadow />
          <mesh ref={boltM} position={[0.02, -0.06, 0.05]} geometry={K.storm.bolt} material={K.m.bolt} />
        </group>
      )}
    </group>
  );
}
