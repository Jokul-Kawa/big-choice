// Dev-only harness for the world-view character (not part of the build): open /dev/char-harness.html on the dev server.
// Shows the 4 preset characters side by side under the modern-look lights. URL params:
//   face=joy|smile|flat|sad|cry (or a comma list, one per character)  yaw=<rad, figure turn>  pitch=<camera pitch>
//   dist=<camera distance>  walk=0|1  suitcase=1  cloud=1  only=<character id>  y=<look-at height>
/* oxlint-disable react/only-export-components -- a page entry, not a module */
import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { Character3D } from '../src/ui/world/world3d/Character3D.tsx';
import { ModernLights } from '../src/ui/world/world3d/ModernSet.tsx';
import { CHARACTERS, CHARACTER_IDS, type Face } from '../src/ui/world/characters.ts';

const q = new URLSearchParams(location.search);
const faces = (q.get('face') ?? 'smile').split(',') as Face[];
const yaw = Number(q.get('yaw') ?? 0), pitch = Number(q.get('pitch') ?? 0.3), walkK = Number(q.get('walk') ?? 0);
const only = q.get('only');
const ids = only ? only.split(',') : CHARACTER_IDS;
const gap = 0.62;
const dist = Number(q.get('dist') ?? (ids.length > 1 ? 4.6 : 2.3));
const lookY = Number(q.get('y') ?? (ids.length > 1 ? 0.55 : 0.85));
const ACCENTS = ['#E8743B', '#3B8BE8', '#4BB37A', '#C64BE8'];

function Fig({ i, id }: { i: number; id: string }) {
  const walk = useRef(walkK);
  const head = useRef<THREE.Object3D | null>(null);
  const x = (i - (ids.length - 1) / 2) * gap;
  return (
    <group position={[x, 0, 0]} rotation-y={yaw} scale={0.95}>
      <Character3D look={CHARACTERS[id as keyof typeof CHARACTERS]} face={faces[i % faces.length]} accent={ACCENTS[i % 4]} walk={walk}
        suitcase={q.get('suitcase') === '1'} stressCloud={q.get('cloud') === '1'} headAnchor={head} />
      <mesh ref={(m) => { if (m && head.current) { head.current.updateWorldMatrix(true, false); head.current.getWorldPosition(m.position); m.position.x -= x; m.position.y /= 0.95; } }} visible={q.get('anchor') === '1'}>
        <sphereGeometry args={[0.01, 8, 6]} /><meshBasicMaterial color="red" />
      </mesh>
    </group>
  );
}

function App() {
  return (
    <Canvas shadows="percentage" dpr={1} gl={{ antialias: true }} onCreated={({ gl, camera }) => {
      gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1;
      camera.position.set(Math.sin(0.25) * Math.cos(pitch) * dist, lookY + Math.sin(pitch) * dist, Math.cos(0.25) * Math.cos(pitch) * dist);
      camera.lookAt(0, lookY, 0);
      (window as unknown as { ready: boolean }).ready = true;
    }} camera={{ fov: 26, near: 0.05, far: 60 }}>
      <color attach="background" args={['#cfdced']} />
      <ModernLights day={0.8} weather="sun" />
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[20, 20]} /><meshStandardMaterial color="#d9d3c8" roughness={0.9} /></mesh>
      {ids.map((id, i) => <Fig key={id} i={i} id={id} />)}
    </Canvas>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
