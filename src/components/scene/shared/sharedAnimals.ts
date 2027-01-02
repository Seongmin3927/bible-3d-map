import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { StaticBoxBatcher } from './sharedGeometry';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, sides = 6): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(rb, ra, d.length(), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
}

/** Working animal standing on `y`, facing local +Z. Batched, so a herd costs no extra draw call. */
export function addOx(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  x: number,
  y: number,
  z: number,
  rot: number,
  hide: THREE.Material,
  horn: THREE.Material,
  scale = 1,
): void {
  const put = (g: THREE.BufferGeometry, m: THREE.Material) => {
    g.scale(scale, scale, scale);
    batcher.add(group, g, x, y, z, m, rot);
  };
  const barrel = new THREE.SphereGeometry(0.5, 9, 7);
  barrel.scale(0.72, 0.84, 1.75);
  put(barrel.translate(0, 0.98, -0.05), hide);
  const hump = new THREE.SphereGeometry(0.32, 7, 5);
  hump.scale(0.8, 0.85, 1.1);
  put(hump.translate(0, 1.27, 0.52), hide);
  put(limb(V(0, 1.12, 0.62), V(0, 1.24, 1.12), 0.27, 0.18, 7), hide);
  put(limb(V(0, 1.3, 1.05), V(0, 1.02, 1.5), 0.17, 0.1, 7), hide);
  for (const s of [-1, 1]) {
    put(limb(V(s * 0.12, 1.36, 1.12), V(s * 0.34, 1.52, 1.16), 0.04, 0.03, 5), horn);
    put(limb(V(s * 0.34, 1.52, 1.16), V(s * 0.38, 1.72, 1.2), 0.03, 0.008, 5), horn);
    put(limb(V(s * 0.16, 1.3, 1.06), V(s * 0.36, 1.26, 1.02), 0.06, 0.02, 4), hide);
    for (const lz of [-0.6, 0.5]) put(limb(V(s * 0.2, 0, lz), V(s * 0.22, 0.85, lz), 0.07, 0.13, 5), hide);
  }
  put(limb(V(0, 1.2, -0.9), V(0, 0.45, -1), 0.035, 0.02, 4), hide);
}

/** Flock with fleece, head and legs in one vertex-coloured instanced draw call. Coordinates are [x, z, rot]. */
export function addFlock(
  group: THREE.Group,
  coords: ReadonlyArray<readonly [number, number, number]>,
  getH: (x: number, z: number) => number,
  goatEvery = 0,
): THREE.InstancedMesh {
  const part = (g: THREE.BufferGeometry, hex: string) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    n.deleteAttribute('uv');
    const c = new THREE.Color(hex);
    const col = new Float32Array(n.attributes.position.count * 3);
    for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i);
    n.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return n;
  };
  const body = new THREE.DodecahedronGeometry(0.42, 0);
  body.scale(0.72, 0.72, 1.25);
  body.translate(0, 0.66, 0);
  const head = new THREE.DodecahedronGeometry(0.15, 0);
  head.scale(0.8, 0.9, 1.35);
  head.translate(0, 0.84, 0.6);
  const parts = [part(body, '#ffffff'), part(head, '#8d7c68')];
  for (const x of [-0.16, 0.16]) {
    for (const z of [-0.28, 0.28]) {
      const leg = new THREE.CylinderGeometry(0.035, 0.03, 0.48, 4, 1, true);
      leg.translate(x, 0.24, z);
      parts.push(part(leg, '#8d7c68'));
    }
  }
  const geo = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  const flock = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, flatShading: true }), coords.length);
  flock.name = 'flock';
  const d = new THREE.Object3D();
  const fleece = ['#d8cdb6', '#cabda3', '#e0d7c4'].map((h) => new THREE.Color(h));
  const goat = new THREE.Color('#4a3a2e');
  coords.forEach(([x, z, rot], i) => {
    d.position.set(x, getH(x, z), z);
    d.rotation.set(0, rot, 0);
    d.scale.setScalar(0.92 + ((i * 7) % 5) * 0.045);
    d.updateMatrix();
    flock.setMatrixAt(i, d.matrix);
    flock.setColorAt(i, goatEvery > 0 && i % goatEvery === 0 ? goat : fleece[i % 3]);
  });
  flock.castShadow = true;
  flock.receiveShadow = true;
  group.add(flock);
  return flock;
}
