// World atmosphere particle layer:
//   - Equipped shop theme `drift` (樱花季 dense petals / 雪夜 dense snow) when active;
//   - Natural seasonal drift on the default theme: gentle spring blossoms, autumn falling leaves,
//     winter snowflakes, or warm golden fireflies on summer dusks.
// Cost: ONE THREE.Points draw per world; positions animate entirely in the vertex shader (zero CPU loop).
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { ThemeId } from '../../../shop/cosmetics.ts';
import type { Season } from '../visuals.ts';
import { themeOf } from '../themes.ts';
import { PL, hash } from './layout.ts';

const H = 5.5; // fall height (world units above the base)

const VERT = /* glsl */ `
uniform float uTime, uFall, uSway, uSize, uScale, uMaxPx, uH, uRise;
attribute float aSeed;
attribute vec3 aColor;
varying vec3 vC;
varying float vRot;
varying float vPulse;
void main() {
  vec3 p = position;
  float sp = 0.7 + 0.6 * fract(aSeed * 7.13);
  if (uRise > 0.5) {
    // gentle fireflies floating low above the park and pond
    p.y = 0.25 + mod(position.y * 0.28 + uTime * uFall * sp, 1.85);
    p.x += sin(uTime * 1.1 * sp + aSeed * 6.283) * uSway;
    p.z += cos(uTime * 0.9 * sp + aSeed * 4.1) * uSway;
  } else {
    p.y = mod(position.y - uTime * uFall * sp, uH) + 0.04;
    p.x += sin(uTime * 0.8 * sp + aSeed * 6.283) * uSway;
    p.z += cos(uTime * 0.6 * sp + aSeed * 4.1) * uSway * 0.7;
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(uSize * (0.75 + 0.5 * fract(aSeed * 3.7)) * uScale / max(0.1, -mv.z), uMaxPx);
  vC = aColor;
  vRot = uTime * (0.6 + aSeed) + aSeed * 10.0;
  vPulse = uRise > 0.5 ? (0.45 + 0.55 * sin(uTime * (2.2 + aSeed * 2.0) + aSeed * 12.0)) : 1.0;
}`;

const FRAG = (petal: boolean) => /* glsl */ `
varying vec3 vC;
varying float vRot;
varying float vPulse;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float a = 0.0;
  ${petal ? `
  float c = cos(vRot), s = sin(vRot);
  q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  // a petal or leaf: an ellipse with a small notch at one end
  float e = (q.x * q.x) / 0.16 + (q.y * q.y) / 0.045;
  float notch = smoothstep(0.06, 0.0, length(q - vec2(0.36, 0.0)));
  a = (1.0 - smoothstep(0.75, 1.0, e)) * (1.0 - notch);
  vec3 col = mix(vC, vec3(1.0), 0.22 * (1.0 - smoothstep(0.0, 0.8, e)));` : `
  float d = length(q) * 2.0;
  a = 1.0 - smoothstep(0.35, 1.0, d);
  vec3 col = vC;`}
  if (a < 0.02) discard;
  gl_FragColor = vec4(col, a * 0.9 * vPulse);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface DriftSpec { key: string; kind: 'petal' | 'snow' | 'firefly'; count: number; colors: string[]; size: number; fall: number; sway: number }

function seasonalDrift(season: Season, dusk: boolean): DriftSpec | null {
  if (season === 'spring') return { key: 's-spring', kind: 'petal', count: 42, colors: ['#FFB8CD', '#FFD6E3', '#FFF0F5'], size: 0.11, fall: 0.38, sway: 0.48 };
  if (season === 'autumn') return { key: 's-autumn', kind: 'petal', count: 44, colors: ['#F29E38', '#E06B3C', '#FFD05B'], size: 0.125, fall: 0.45, sway: 0.55 };
  if (season === 'winter') return { key: 's-winter', kind: 'snow', count: 64, colors: ['#FFFFFF', '#E6F1FB'], size: 0.09, fall: 0.42, sway: 0.32 };
  if (season === 'summer' && dusk) return { key: 's-firefly', kind: 'firefly', count: 28, colors: ['#FFE875', '#C8FF7A'], size: 0.11, fall: 0.18, sway: 0.45 };
  return null;
}

export function ThemeFX({ theme, season = 'summer', dusk = false, reduced }: { theme: ThemeId; season?: Season; dusk?: boolean; reduced: boolean }) {
  const td = themeOf(theme).drift;
  const spec: DriftSpec | null = td
    ? { key: `th-${theme}`, kind: td.kind, count: td.count, colors: td.colors, size: td.size, fall: td.fall, sway: td.sway }
    : seasonalDrift(season, dusk);
  return spec ? <Drift key={spec.key} spec={spec} reduced={reduced} /> : null;
}

function Drift({ spec, reduced }: { spec: DriftSpec; reduced: boolean }) {
  const { kind, count, colors, size, fall, sway } = spec;
  const { size: view, viewport, camera } = useThree();
  const { geo, mat } = useMemo(() => {
    const pos = new Float32Array(count * 3), seed = new Float32Array(count), col = new Float32Array(count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      pos.set([(hash(i, 90) - 0.5) * 2 * (PL + 0.6), hash(i, 91) * H, (hash(i, 92) - 0.5) * 2 * (PL + 0.6)], i * 3);
      seed[i] = hash(i, 93);
      c.set(colors[i % colors.length]); // sRGB hex → linear working colour
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, H / 2, 0), PL * 2);
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG(kind === 'petal'), transparent: true, depthWrite: false,
      blending: kind === 'firefly' ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 }, uFall: { value: fall }, uSway: { value: sway }, uSize: { value: size },
        uScale: { value: 300 }, uMaxPx: { value: 14 }, uH: { value: H }, uRise: { value: kind === 'firefly' ? 1 : 0 },
      },
    });
    return { geo: g, mat: m };
  }, [kind, count, colors, size, fall, sway]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  useEffect(() => {
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 26;
    // Shader uniforms, updated in place.
    // oxlint-disable-next-line react/immutability
    mat.uniforms.uScale.value = (view.height * viewport.dpr * 0.5) / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    // oxlint-disable-next-line react/immutability
    mat.uniforms.uMaxPx.value = 14 * viewport.dpr;
  }, [mat, view.height, viewport.dpr, camera]);
  useFrame(({ clock }) => {
    // oxlint-disable-next-line react/immutability
    mat.uniforms.uTime.value = reduced ? 7.3 : clock.elapsedTime;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={2} />;
}
