import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Low-poly robed figures for scale and storytelling at middle distance.
 * One instanced draw call per pose; faces are deliberately left plain.
 */
export type FigurePose = 'stand' | 'raise' | 'carry' | 'bow' | 'crowd' | 'crowdRaise';

export interface FigureSpec {
  x: number;
  z: number;
  /** Facing; 0 looks toward +Z. */
  rot: number;
  pose?: FigurePose;
  /** Robe colour. */
  color?: string;
  scale?: number;
  /** Extra height above `getH` (platforms, steps). */
  lift?: number;
}

const ROBES = ['#8c7355', '#a58a66', '#6f5b45', '#b7a583', '#7a4a3a', '#5d6670', '#94764e', '#c2b495'];

function paint(geo: THREE.BufferGeometry, hex: string | null): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex ?? '#ffffff');
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function limb(from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number): THREE.BufferGeometry {
  const dir = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r1, r0, dir.length(), 5, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  const mid = from.clone().add(to).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

/** Kneeling with the face to the ground (1 Kgs 18:39). */
function createBowingGeometry(): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const hips = new THREE.SphereGeometry(0.3, 8, 5);
  hips.scale(0.95, 0.95, 1.15);
  hips.translate(0, 0.3, -0.32);
  const back = limb(V(0, 0.4, -0.3), V(0, 0.24, 0.3), 0.27, 0.19);
  const head = new THREE.SphereGeometry(0.14, 7, 5);
  head.translate(0, 0.16, 0.47);
  const parts = [paint(hips, null), paint(back, null), paint(head, '#d9ccb0')];
  for (const s of [-1, 1]) {
    parts.push(paint(limb(V(s * 0.17, 0.26, 0.24), V(s * 0.2, 0.06, 0.72), 0.08, 0.05), null));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error('createBowingGeometry failed to merge');
  return merged;
}

/** About 45 triangles, for hundreds of people seen from across a theatre. */
function createCrowdGeometry(raise: boolean): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const robe = new THREE.LatheGeometry([[0.29, 0], [0.22, 1.25], [0.07, 1.47]].map(([r, y]) => new THREE.Vector2(r, y)), 6);
  const head = new THREE.OctahedronGeometry(0.15, 0);
  head.translate(0, 1.6, 0);
  const parts = [paint(robe, null), paint(head, '#8a6a4c')];
  for (const s of [-1, 1]) {
    const g = new THREE.ConeGeometry(0.08, 0.62, 3, 1, true);
    if (!raise) g.rotateX(Math.PI);
    const at = raise ? V(s * 0.28, 1.64, 0.1) : V(s * 0.27, 1.06, 0.06);
    g.rotateZ(raise ? -s * 0.25 : s * 0.12);
    g.translate(at.x, at.y, at.z);
    parts.push(paint(g, null));
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error('createCrowdGeometry failed to merge');
  return merged;
}

export function createFigureGeometry(pose: FigurePose): THREE.BufferGeometry {
  if (pose === 'crowd' || pose === 'crowdRaise') return createCrowdGeometry(pose === 'crowdRaise');
  if (pose === 'bow') return createBowingGeometry();
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const robe = new THREE.LatheGeometry(
    [[0.3, 0], [0.27, 0.35], [0.2, 0.95], [0.235, 1.25], [0.2, 1.4], [0.07, 1.47]].map(([r, y]) => new THREE.Vector2(r, y)),
    8,
  );
  robe.scale(1.08, 1, 0.82);
  const head = new THREE.SphereGeometry(0.115, 7, 5);
  head.translate(0, 1.58, 0.02);
  const cloth = new THREE.SphereGeometry(0.145, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.55);
  cloth.translate(0, 1.58, -0.015);
  const fall = new THREE.CylinderGeometry(0.11, 0.17, 0.26, 6, 1, true, Math.PI * 0.5, Math.PI);
  fall.translate(0, 1.48, -0.03);
  const parts = [paint(robe, null), paint(head, '#8a5d3e'), paint(cloth, '#d9ccb0'), paint(fall, '#d9ccb0')];
  const hands: THREE.Vector3[] = [];
  for (const s of [-1, 1]) {
    const shoulder = V(s * 0.2, 1.36, 0);
    const elbow = pose === 'raise' ? V(s * 0.36, 1.5, 0.12) : V(s * 0.3, 1.08, pose === 'carry' ? 0.12 : 0.03);
    const hand = pose === 'raise' ? V(s * 0.34, 1.86, 0.16) : pose === 'carry' ? V(s * 0.17, 1.08, 0.36) : V(s * 0.24, 0.84, 0.13);
    parts.push(paint(limb(shoulder, elbow, 0.085, 0.09), null), paint(limb(elbow, hand, 0.08, 0.055), null));
    hands.push(hand);
  }
  if (pose === 'carry') {
    const load = new THREE.BoxGeometry(0.44, 0.28, 0.3);
    load.translate(0, 1.16, 0.42);
    parts.push(paint(load, '#b9a98b'));
  } else {
    for (const h of hands) {
      const g = new THREE.OctahedronGeometry(0.055, 0);
      g.translate(h.x, h.y, h.z);
      parts.push(paint(g, '#8a5d3e'));
    }
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error('createFigureGeometry failed to merge');
  return merged;
}

/** Adds the figures and returns their world foot positions (used by grounding tests). */
export function addFigures(
  group: THREE.Group,
  figures: ReadonlyArray<FigureSpec>,
  getH: (x: number, z: number) => number,
): Array<[number, number, number]> {
  const feet: Array<[number, number, number]> = [];
  if (figures.length === 0) return feet;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, envMapIntensity: 0.4 });
  const d = new THREE.Object3D();
  const c = new THREE.Color();
  for (const pose of ['stand', 'raise', 'carry', 'bow', 'crowd', 'crowdRaise'] as const) {
    const list = figures.filter((f) => (f.pose ?? 'stand') === pose);
    if (list.length === 0) continue;
    const im = new THREE.InstancedMesh(createFigureGeometry(pose), mat, list.length);
    im.castShadow = true;
    im.receiveShadow = true;
    list.forEach((f, i) => {
      const y = getH(f.x, f.z) + (f.lift ?? 0);
      const s = f.scale ?? 0.94 + ((i * 37) % 11) * 0.012;
      d.position.set(f.x, y, f.z);
      d.rotation.set(0, f.rot, 0);
      d.scale.setScalar(s);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
      im.setColorAt(i, c.set(f.color ?? ROBES[(i * 5 + 3) % ROBES.length]));
      feet.push([f.x, y, f.z]);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    group.add(im);
  }
  return feet;
}
