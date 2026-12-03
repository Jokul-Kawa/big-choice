// Shared 3D miniature props, outfit palette tokens, contact shadow, and studio material helpers
// used by Character3D.tsx on the isometric architectural sandtable.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { OutfitId } from '../../shop/cosmetics.ts';

// ---------- outfits (shop decorations, manual 15.2; never map to numbers) ----------
export interface OutfitSpec {
  /** a small cat that keeps the character company */ cat?: boolean;
  colors: Partial<Record<'outer' | 'inner' | 'pants' | 'shoes' | 'sole' | 'cap' | 'tie', string>>;
}
export const OUTFITS: Record<OutfitId, OutfitSpec> = {
  default: { colors: {} },
  street: { colors: { outer: '#C4583B', inner: '#181C24', pants: '#272D3B', shoes: '#E5E7EB', sole: '#99322C', cap: '#2E5A9E' } },
  formal: { colors: { outer: '#1E273B', inner: '#E8ECF2', pants: '#1B2234', shoes: '#18161A', sole: '#2B2830', tie: '#9E2A3B' } },
  cozy: { colors: { inner: '#B87B4B', pants: '#58524C', shoes: '#CFC3B4', sole: '#9C9082' } },
  pet_cat: { cat: true, colors: {} },
};

// ---------- small geometry helpers ----------
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function T<G extends THREE.BufferGeometry>(g: G, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s: number | [number, number, number] = 1): G {
  const sc = typeof s === 'number' ? v3(s, s, s) : v3(...s);
  g.applyMatrix4(new THREE.Matrix4().compose(v3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), sc));
  return g;
}

function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const anyFlat = list.some((g) => !g.index);
  const clean = list.map((g) => {
    let x = anyFlat && g.index ? g.toNonIndexed() : g;
    if (x === g) x = g.clone();
    for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal') x.deleteAttribute(k);
    return x;
  });
  const m = mergeGeometries(clean)!;
  clean.forEach((g) => g.dispose()); list.forEach((g) => g.dispose());
  return m;
}

const ell = (rx: number, ry: number, rz: number, p: [number, number, number], r: [number, number, number] = [0, 0, 0], ws = 16, hs = 12) =>
  T(new THREE.SphereGeometry(1, ws, hs), p, r, [rx, ry, rz]);

function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 6) {
  const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg);
  const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, v3(1, 1, 1)));
  return g;
}

function taperTube(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number, seg = 16, rad = 8) {
  const g = new THREE.TubeGeometry(curve, seg, 1, rad, false);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const c = v3(), p = v3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg; curve.getPointAt(u, c);
    const r = THREE.MathUtils.lerp(r0, r1, u) * (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, u * 1.6 + 0.2)));
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, p.x, p.y, p.z); }
  }
  g.computeVertexNormals();
  return g;
}

// ---------- studio material helper ----------
/** Refined architectural studio matte-satin material with subtle cool rim light. */
export function softMat(color: THREE.ColorRepresentation, rough = 0.56, o: THREE.MeshStandardMaterialParameters = {}, rim = 0.2): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.04, ...o });
  m.onBeforeCompile = (sh) => {
    const body = `{ vec3 N = normalize(normal); vec3 V = normalize(vViewPosition);
      float rimF = pow(1.0 - saturate(dot(N, V)), 2.9);
      outgoingLight += mix(vec3(0.72, 0.88, 1.0), diffuseColor.rgb, 0.42) * rimF * ${rim.toFixed(3)}; }`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <opacity_fragment>', `${body}\n#include <opacity_fragment>`);
  };
  m.customProgramCacheKey = () => `studio_rim_${rim.toFixed(3)}`;
  return m;
}

// ---------- miniature props ----------
let shadowTex: THREE.CanvasTexture | null = null;
/** A soft round contact shadow (radial gradient), shared across worlds. */
export function contactShadowTexture(): THREE.CanvasTexture {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c);
  return shadowTex;
}

/** Hard-shell spinner suitcase: shell + dark parts (handle, wheels). */
export function suitcaseParts() {
  const shell = merge([
    T(new RoundedBoxGeometry(0.17, 0.25, 0.1, 3, 0.03), [0, 0.165, 0]),
    ...[-0.045, 0, 0.045].map((x) => T(new RoundedBoxGeometry(0.018, 0.21, 0.106, 2, 0.008), [x, 0.165, 0])),
  ]);
  const dark = merge([
    ...[-0.035, 0.035].map((x) => rod(v3(x, 0.28, -0.03), v3(x, 0.4, -0.03), 0.006)),
    T(new RoundedBoxGeometry(0.09, 0.022, 0.026, 2, 0.01), [0, 0.405, -0.03]),
    ...[[-0.06, 0.03], [0.06, 0.03], [-0.06, -0.03], [0.06, -0.03]].map(([x, z]) => T(new THREE.CylinderGeometry(0.017, 0.017, 0.014, 12), [x, 0.02, z], [0, 0, Math.PI / 2])),
    T(new RoundedBoxGeometry(0.17, 0.012, 0.104, 2, 0.005), [0, 0.165, 0]),
  ]);
  return { shell, dark };
}

/** A small sitting cat (pet_cat outfit), ~0.24 tall, facing +z. */
export function catParts() {
  const cone = (p: [number, number, number], r: [number, number, number]) => T(new THREE.ConeGeometry(0.022, 0.045, 10), p, r);
  const fur = merge([
    ell(0.068, 0.062, 0.078, [0, 0.062, -0.01]),
    ell(0.052, 0.068, 0.05, [0, 0.12, 0.02], [-0.25, 0, 0]),
    ell(0.058, 0.05, 0.052, [0, 0.198, 0.04]),
    cone([-0.032, 0.245, 0.035], [0, 0, 0.35]), cone([0.032, 0.245, 0.035], [0, 0, -0.35]),
  ]);
  const light = merge([
    ell(0.03, 0.021, 0.016, [0, 0.182, 0.083]),
    ell(0.03, 0.045, 0.02, [0, 0.11, 0.062], [-0.25, 0, 0]),
    ell(0.018, 0.014, 0.026, [-0.026, 0.013, 0.058]), ell(0.018, 0.014, 0.026, [0.026, 0.013, 0.058]),
    ell(0.012, 0.018, 0.006, [-0.032, 0.24, 0.046], [0, 0, 0.35]), ell(0.012, 0.018, 0.006, [0.032, 0.24, 0.046], [0, 0, -0.35]),
  ]);
  const dark = merge([
    ell(0.009, 0.012, 0.006, [-0.021, 0.205, 0.084]), ell(0.009, 0.012, 0.006, [0.021, 0.205, 0.084]),
    ell(0.007, 0.005, 0.005, [0, 0.19, 0.096]),
  ]);
  const tail = taperTube(new THREE.CatmullRomCurve3([v3(0, 0, 0), v3(0.04, -0.01, -0.03), v3(0.09, 0.0, 0.0), v3(0.09, 0.02, 0.06)]), 0.017, 0.011, 16, 8);
  return { fur, light, dark, tail, tailRoot: [0.0, 0.03, -0.08] as [number, number, number] };
}

/** A puffy storm cloud and a bevelled lightning bolt (burnout / high-work-hours indicator). */
export function stormParts() {
  const cloud = merge([[-0.1, 0, 0, 0.09], [0.03, 0.045, 0, 0.12], [0.15, -0.005, 0, 0.085], [-0.02, -0.03, 0.04, 0.08], [0.08, -0.03, -0.03, 0.08]].map(([x, y, z, r]) => ell(r, r * 0.92, r, [x, y, z], [0, 0, 0], 18, 14)));
  const s = new THREE.Shape([new THREE.Vector2(0.02, 0), new THREE.Vector2(-0.035, -0.08), new THREE.Vector2(-0.002, -0.08), new THREE.Vector2(-0.025, -0.16), new THREE.Vector2(0.045, -0.06), new THREE.Vector2(0.01, -0.06), new THREE.Vector2(0.035, 0)]);
  const bolt = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 }).translate(0, 0, -0.006);
  return { cloud, bolt };
}
