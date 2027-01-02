import * as THREE from 'three';
import { createNaturalQuarryRockMaterial } from '../../jerusalemShaders';
import { createFocusedTerrainAxis } from '../../jerusalemHeightfield';
import { addTreeGroves } from '../../shared/sharedEffects';
import { isPointInsidePolygon, minDistToPolyline } from '../../shared/sharedFortification';
import type { LandscapeDetailOptions, ShaderLightingUniforms } from '../../shared/sharedShaders';

type XZ = [number, number];

/** Ground cover shared by the four BC eras (Herod's AD 30 terrain keeps its own look). */
export const BC_LANDSCAPE: LandscapeDetailOptions = {
  terraces: 0.9,
  scrub: 0.62,
  outcrop: 0.62,
  scrubHex: '#5a5f3a',
  stoneHex: '#b3a387',
};

/** Spends most terrain cells on the built-up area so walls and rock meet the rendered ground. */
export function createCityTerrainAxes(segments: number, minX: number, maxX: number, minZ: number, maxZ: number) {
  return {
    x: createFocusedTerrainAxis(segments, minX, maxX, 0.68),
    z: createFocusedTerrainAxis(segments, minZ, maxZ, 0.76),
  };
}

export interface RockLedgeSpec {
  x: number;
  z: number;
  /** Half-length along the contour and half-depth down the slope, metres. */
  length: number;
  depth: number;
  height: number;
  seed: number;
}

/**
 * Bedrock ledges set INTO the slope: each is turned along the contour, tilted back into the
 * hill and buried below its lowest corner, so it reads as fractured strata rather than a disc.
 */
export function addRockLedges(
  group: THREE.Group,
  specs: ReadonlyArray<RockLedgeSpec>,
  getH: (x: number, z: number) => number,
  shared: ShaderLightingUniforms,
): THREE.InstancedMesh | null {
  if (specs.length === 0) return null;
  const blocks: THREE.Matrix4[] = [];
  const d = new THREE.Object3D();
  for (const s of specs) {
    const e = 3;
    const gx = getH(s.x + e, s.z) - getH(s.x - e, s.z);
    const gz = getH(s.x, s.z + e) - getH(s.x, s.z - e);
    const down = Math.atan2(-gx, -gz); // downhill heading
    const [cs, sn] = [Math.cos(down), Math.sin(down)];
    // three broken shelves stepping down the slope, each split into offset blocks
    for (let k = 0; k < 3; k += 1) {
      const along = s.length * (1 - k * 0.2);
      const parts = 2 + ((s.seed + k) % 2);
      for (let p = 0; p < parts; p += 1) {
        const h = Math.abs(Math.sin((s.seed + 1) * 12.9 + k * 7.7 + p * 3.1)) % 1;
        const lx = ((p + 0.5) / parts - 0.5) * along * 2 + (h - 0.5) * 1.6;
        const lz = (k - 0.8) * s.depth * 0.95 + (h - 0.5) * s.depth * 0.5;
        const x = s.x + lx * cs + lz * sn;
        const z = s.z - lx * sn + lz * cs;
        const hw = (along / parts) * (0.95 + h * 0.3);
        const hd = s.depth * (0.62 + h * 0.3);
        let lo = Infinity;
        for (const [qx, qz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) {
          lo = Math.min(lo, getH(x + qx * 0.7 * cs + qz * 0.7 * sn, z - qx * 0.7 * sn + qz * 0.7 * cs));
        }
        const top = getH(x, z) + s.height * (0.12 + h * 0.26);
        const half = (top - lo + 1.2) * 0.5;
        d.position.set(x, top - half, z);
        d.rotation.set(-0.06 - h * 0.05, down + (h - 0.5) * 0.35, (h - 0.5) * 0.1);
        d.scale.set(hw, half * 1.18, hd);
        d.updateMatrix();
        blocks.push(d.matrix.clone());
      }
    }
  }
  // Fractured bed: a box with knocked-off corners and chipped faces, flat shaded
  const box = new THREE.BoxGeometry(2, 2, 2, 3, 2, 3);
  const bp = box.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bp.count; i += 1) {
    const [x, y, z] = [bp.getX(i), bp.getY(i), bp.getZ(i)];
    const n = (a: number) => Math.sin(Math.round(x * 9) * 12.9898 + Math.round(y * 9) * 78.233 + Math.round(z * 9) * 37.719 + a) * 0.5;
    const corner = Number(Math.abs(x) > 0.9) + Number(Math.abs(y) > 0.9) + Number(Math.abs(z) > 0.9);
    const k = corner === 3 ? 0.8 : corner === 2 ? 0.93 : 1.02;
    bp.setXYZ(i, x * k + n(1) * 0.2, y * k + n(2) * 0.12, z * k + n(3) * 0.2);
  }
  const geo = box.toNonIndexed();
  box.dispose();
  geo.computeVertexNormals();
  const im = new THREE.InstancedMesh(geo, createNaturalQuarryRockMaterial(shared, '#eceae4'), blocks.length);
  blocks.forEach((m, i) => im.setMatrixAt(i, m));
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = true;
  im.receiveShadow = true;
  group.add(im);
  return im;
}

export interface BcGroveOptions {
  rng: () => number;
  wallPath: ReadonlyArray<XZ>;
  /** Grove centres: x, z, radius, tree count. */
  groves: ReadonlyArray<[number, number, number, number]>;
  avoid?: (x: number, z: number) => boolean;
  cypressEvery?: number;
}

/** Olive groves planted in clumps on the slopes outside the wall. */
export function addBcGroves(group: THREE.Group, getH: (x: number, z: number) => number, o: BcGroveOptions): void {
  const olives: Array<[number, number, number]> = [];
  const cypresses: Array<[number, number, number]> = [];
  const poly = [...o.wallPath, o.wallPath[0]];
  let n = 0;
  for (const [cx, cz, r, count] of o.groves) {
    for (let i = 0; i < count; i += 1) {
      const a = o.rng() * Math.PI * 2;
      const q = Math.sqrt(o.rng()) * r;
      const x = cx + Math.cos(a) * q;
      const z = cz + Math.sin(a) * q * 0.8;
      if (isPointInsidePolygon(x, z, poly) || minDistToPolyline(x, z, poly) < 11 || o.avoid?.(x, z)) continue;
      n += 1;
      const t: [number, number, number] = [x, z, 0.8 + o.rng() * 0.5];
      if (n % (o.cypressEvery ?? 9) === 0) cypresses.push(t);
      else olives.push(t);
    }
  }
  addTreeGroves(group, olives, getH, 'olive');
  addTreeGroves(group, cypresses, getH, 'cypress');
}
