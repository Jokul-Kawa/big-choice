// Desktop-only postprocessing pass for World3D (lazy-loaded only when desktop bloom/MSAA is enabled).
import { useEffect, useMemo, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export interface PostView { focusDist: number }

/** 4× MSAA + restrained bloom that dials way down in close-ups so windows never wash out characters. */
export default function WorldPost({ view }: { view: RefObject<PostView> }) {
  const { gl, scene, camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);
  const post = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(gl, target);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.2, 0.28, 1.38);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    return { composer, target, bloom };
  }, [gl, scene, camera]);
  useEffect(() => {
    post.composer.setPixelRatio(dpr);
    post.composer.setSize(size.width, size.height);
    post.bloom.setSize(Math.round((size.width * dpr) / 2), Math.round((size.height * dpr) / 2));
  }, [post, dpr, size]);
  useEffect(() => () => { post.composer.dispose(); post.target.dispose(); post.bloom.dispose(); }, [post]);
  useFrame(() => {
    const closeUp = (view.current?.focusDist ?? 20) < 6;
    const goal = closeUp ? 0.06 : 0.2;
    // Mutating the Three.js bloom pass strength per-frame without React re-renders.
    // oxlint-disable-next-line react/immutability
    post.bloom.strength += (goal - post.bloom.strength) * 0.16;
    post.composer.render();
  }, 1);
  return null;
}
