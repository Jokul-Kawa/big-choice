// Geometry kit for the modern world set (ModernSet.tsx): bakes many small static pieces into ONE mesh per material, with
// the colour in a vertex attribute, so a detailed set costs a handful of draw calls. Optional baked "ambient occlusion":
// walls darken toward the ground (absolute world height), which grounds buildings without a post pass.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type P3 = [number, number, number];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Collects pieces for one material; build() merges them (position, normal, color). */
export class Builder {
  private list: THREE.BufferGeometry[] = [];
  /**
   * Add a copy of `g` (never disposed here; pass shared shapes freely) at p, rotated r (number = yaw), scaled s.
   * ao > 0 darkens wall vertices near the ground by up to `ao` (fades out by 0.5 units up).
   */
  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: P3 = [0, 0, 0], r: P3 | number = 0, s: P3 | number = 1, ao = 0): this {
    const x = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal') x.deleteAttribute(k);
    // order YXZ: tilt about the piece's own x axis, then turn (yaw)
    if (typeof r === 'number') _e.set(0, r, 0, 'YXZ'); else _e.set(r[0], r[1], r[2], 'YXZ');
    if (typeof s === 'number') _s.set(s, s, s); else _s.set(s[0], s[1], s[2]);
    x.applyMatrix4(_m.compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e), _s));
    const pos = x.attributes.position, nrm = x.attributes.normal, n = pos.count;
    const col = new Float32Array(n * 3);
    _c.set(color);
    for (let i = 0; i < n; i++) {
      let k = 1;
      if (ao) {
        const y = pos.getY(i);
        k = Math.abs(nrm.getY(i)) < 0.6 ? 1 - ao * (1 - smooth(0, 0.5, y)) : 1 - ao * 0.5 * (1 - smooth(0, 0.08, y));
      }
      col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k;
    }
    x.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.list.push(x);
    return this;
  }
  get empty() { return this.list.length === 0; }
  build(): THREE.BufferGeometry {
    if (!this.list.length) return new THREE.BufferGeometry();
    const m = mergeGeometries(this.list)!;
    this.list.forEach((g) => g.dispose());
    this.list = [];
    m.computeBoundingSphere();
    return m;
  }
}

// ---------- shared shapes (module-level, reused by every world) ----------
const rcache = new Map<string, THREE.BufferGeometry>();
/** Rounded box, cached by size (rounded to mm). */
export function rbox(w: number, h: number, d: number, r: number, seg = 2): THREE.BufferGeometry {
  const key = [w, h, d, r, seg].map((v) => v.toFixed(3)).join(',');
  let g = rcache.get(key);
  if (!g) { g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)); rcache.set(key, g); }
  return g;
}
export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
export const CYL8 = new THREE.CylinderGeometry(1, 1, 1, 8);
export const CONE = new THREE.ConeGeometry(1, 1, 12);
export const SPH = new THREE.SphereGeometry(1, 14, 10);
export const SPH_LO = new THREE.IcosahedronGeometry(1, 1);
export const TORUS = new THREE.TorusGeometry(1, 0.24, 6, 20);

/** A soft, fluffy tree crown: three overlapping blobs, unit size (radius ~1). */
export const CROWN = (() => {
  const parts = [[0, 0, 0, 1], [0.5, -0.18, 0.2, 0.72], [-0.42, -0.12, -0.25, 0.75], [0.05, 0.42, -0.1, 0.66]].map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, 2); g.translate(x, y, z); return g;
  });
  const m = mergeGeometries(parts)!; parts.forEach((g) => g.dispose());
  return m;
})();
/** A two-tier pine, unit height 1 (base at 0). */
export const PINE = (() => {
  const a = new THREE.ConeGeometry(0.42, 0.62, 10); a.translate(0, 0.36, 0);
  const b = new THREE.ConeGeometry(0.32, 0.5, 10); b.translate(0, 0.72, 0);
  const m = mergeGeometries([a.toNonIndexed(), b.toNonIndexed()])!; a.dispose(); b.dispose();
  return m;
})();
/** A gold ingot (trapezoid with a flat top), 0.28 × 0.065 × 0.13 like the old bar. */
export const INGOT = (() => {
  const g = new THREE.BoxGeometry(0.28, 0.065, 0.13).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.8); p.setZ(i, p.getZ(i) * 0.72); }
  g.computeVertexNormals();
  return g;
})();

// ---------- materials ----------
/** Vertex-coloured clay paint. */
export const clay = (rough = 0.72, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, ...extra });

/** Vertex-coloured paint that glows its own colour by `glow.value` (lamps, signs, shop fronts at dusk). */
export function glowMat(glow: { value: number }, rough = 0.45) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.glow = glow;
    sh.fragmentShader = 'uniform float glow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * glow;');
  };
  m.customProgramCacheKey = () => 'glowMat';
  return m;
}

/** Soft radial dark spot (contact shadow / drop shadow), cached. */
let blobTex: THREE.CanvasTexture | null = null;
export function blobTexture() {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(28,34,62,0.6)'); grd.addColorStop(0.5, 'rgba(28,34,62,0.25)'); grd.addColorStop(1, 'rgba(28,34,62,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  blobTex = new THREE.CanvasTexture(c);
  return blobTex;
}
