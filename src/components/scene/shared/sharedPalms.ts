import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Date palm about 10 m tall: leaning trunk and a full crown of arching, V-folded fronds. */
function createPalmGeometries(): { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [];
  const bend = (y: number) => 0.9 * (y / 8.4) ** 2;
  for (let i = 0; i < 5; i += 1) {
    const g = new THREE.CylinderGeometry(0.2 + (i === 4 ? 0.07 : 0), 0.29 - i * 0.012, 1.72, 6, 1, true);
    g.rotateZ(-0.05 * i);
    g.translate(bend(i * 1.68 + 0.84), i * 1.68 + 0.5, 0);
    parts.push(g);
  }
  const trunk = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  const pos: number[] = [];
  const top = new THREE.Vector3(bend(8.2), 8.05, 0);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (let f = 0; f < 19; f += 1) {
    const a = f * 2.39996;
    const lift = 1.25 - (f / 19) * 1.55;
    const len = 3.5 + (f % 4) * 0.28;
    const spine = [0, 1, 2, 3].map((k) => {
      const t = k / 3;
      return V(Math.cos(a) * len * t * Math.cos(lift * 0.6), len * (lift * 0.62 * t - 0.78 * t * t), Math.sin(a) * len * t * Math.cos(lift * 0.6)).add(top);
    });
    const side = V(-Math.sin(a), 0, Math.cos(a));
    const half = [0.12, 0.52, 0.44, 0.03];
    for (let k = 0; k < 3; k += 1) {
      for (const e of [-1, 1]) {
        const p0 = spine[k].clone().addScaledVector(side, e * half[k]).add(V(0, -half[k] * 0.55, 0));
        const p1 = spine[k + 1].clone().addScaledVector(side, e * half[k + 1]).add(V(0, -half[k + 1] * 0.55, 0));
        for (const p of [spine[k], spine[k + 1], p0, p0, spine[k + 1], p1]) pos.push(p.x, p.y, p.z);
      }
    }
  }
  const crown = new THREE.BufferGeometry();
  crown.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  crown.computeVertexNormals();
  return { trunk, crown };
}

/** Two draw calls for the whole grove. */
export function addDatePalms(
  group: THREE.Group,
  coords: ReadonlyArray<readonly [number, number, number]>,
  getH: (x: number, z: number) => number,
): void {
  if (coords.length === 0) return;
  const { trunk, crown } = createPalmGeometries();
  const mTrunk = new THREE.MeshStandardMaterial({ color: '#77614a', roughness: 0.97 });
  const mCrown = new THREE.MeshStandardMaterial({ color: '#5b6e35', roughness: 0.85, side: THREE.DoubleSide });
  const d = new THREE.Object3D();
  const c = new THREE.Color();
  const a = new THREE.InstancedMesh(trunk, mTrunk, coords.length);
  const b = new THREE.InstancedMesh(crown, mCrown, coords.length);
  coords.forEach(([x, z, s], i) => {
    d.position.set(x, getH(x, z) - 0.25, z);
    d.rotation.set(0, i * 2.1, 0);
    d.scale.set(s, s * (0.88 + ((i * 7) % 5) * 0.07), s);
    d.updateMatrix();
    a.setMatrixAt(i, d.matrix);
    b.setMatrixAt(i, d.matrix);
    b.setColorAt(i, c.setHSL(0.21 + ((i * 3) % 5) * 0.008, 0.25, 0.8 + ((i * 5) % 7) * 0.03));
  });
  a.castShadow = true;
  b.castShadow = true;
  group.add(a, b);
}
