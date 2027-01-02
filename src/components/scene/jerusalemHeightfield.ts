import * as THREE from 'three';
import {
  TERRAIN_EXTENT_M,
  TERRAIN_HALF_EXTENT_M,
  getTerrainHeight,
} from './jerusalemMath';

export * from './jerusalemMath';

/**
 * Grid lines for `buildTerrainGeometry` that spend `innerShare` of the cells on `[lo, hi]`,
 * so the rendered mesh tracks the analytic heightfield closely where buildings stand.
 */
export function createFocusedTerrainAxis(
  segments: number,
  lo: number,
  hi: number,
  innerShare: number,
): Float64Array {
  const inner = Math.round(segments * innerShare);
  const leftLen = lo + TERRAIN_HALF_EXTENT_M;
  const rightLen = TERRAIN_HALF_EXTENT_M - hi;
  const left = Math.max(1, Math.round(((segments - inner) * leftLen) / (leftLen + rightLen)));
  const right = segments - inner - left;
  const out = new Float64Array(segments + 1);
  for (let i = 0; i <= segments; i += 1) {
    if (i <= left) out[i] = -TERRAIN_HALF_EXTENT_M + (leftLen * i) / left;
    else if (i <= left + inner) out[i] = lo + ((hi - lo) * (i - left)) / inner;
    else out[i] = hi + (rightLen * (i - left - inner)) / right;
  }
  return out;
}

/**
 * Builds the terrain mesh geometry with smooth analytical normals and a deep
 * geological skirt around all 4 diorama edges.
 */
export function buildTerrainGeometry(
  segments = 192,
  heightFn: (x: number, z: number) => number = getTerrainHeight,
  /** Optional non-uniform grid lines (`segments + 1` ascending values spanning the full extent). */
  axes?: { x: ArrayLike<number>; z: ArrayLike<number> },
): THREE.BufferGeometry {
  const n = segments + 1;
  const vertCount = n * n;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let iz = 0; iz < n; iz += 1) {
    const v = iz / segments;
    const z = axes ? axes.z[iz] : -TERRAIN_HALF_EXTENT_M + v * TERRAIN_EXTENT_M;
    for (let ix = 0; ix < n; ix += 1) {
      const u = ix / segments;
      const x = axes ? axes.x[ix] : -TERRAIN_HALF_EXTENT_M + u * TERRAIN_EXTENT_M;
      const idx = iz * n + ix;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = heightFn(x, z);
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  const quadCount = segments * segments;
  const indices = new Uint32Array(quadCount * 6 + segments * 4 * 6);
  let ptr = 0;

  for (let iz = 0; iz < segments; iz += 1) {
    for (let ix = 0; ix < segments; ix += 1) {
      const a = iz * n + ix;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      indices[ptr++] = a;
      indices[ptr++] = c;
      indices[ptr++] = b;
      indices[ptr++] = b;
      indices[ptr++] = c;
      indices[ptr++] = d;
    }
  }

  // Geological skirt walls so the diorama never floats thin from low angles
  const skirtVerts: number[] = [];
  const skirtUvs: number[] = [];
  const skirtY = -45;
  let baseIdx = vertCount;

  const addSkirtEdge = (getVertIndex: (k: number) => number) => {
    const startIdx = baseIdx;
    for (let k = 0; k < n; k += 1) {
      const vi = getVertIndex(k);
      const x = positions[vi * 3];
      const y = positions[vi * 3 + 1];
      const z = positions[vi * 3 + 2];
      // Top seam vertex
      skirtVerts.push(x, y, z);
      skirtUvs.push(k / segments, 1);
      // Bottom skirt vertex
      skirtVerts.push(x, skirtY, z);
      skirtUvs.push(k / segments, 0);
      baseIdx += 2;
    }
    for (let k = 0; k < segments; k += 1) {
      const t0 = startIdx + k * 2;
      const b0 = t0 + 1;
      const t1 = t0 + 2;
      const b1 = t0 + 3;
      indices[ptr++] = t0;
      indices[ptr++] = b0;
      indices[ptr++] = t1;
      indices[ptr++] = t1;
      indices[ptr++] = b0;
      indices[ptr++] = b1;
    }
  };

  addSkirtEdge((k) => k); // north edge
  addSkirtEdge((k) => k * n + segments); // east edge
  addSkirtEdge((k) => segments * n + (segments - k)); // south edge
  addSkirtEdge((k) => (segments - k) * n); // west edge

  const allPositions = new Float32Array(positions.length + skirtVerts.length);
  allPositions.set(positions, 0);
  allPositions.set(skirtVerts, positions.length);

  const allUvs = new Float32Array(uvs.length + skirtUvs.length);
  allUvs.set(uvs, 0);
  allUvs.set(skirtUvs, uvs.length);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(allPositions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(allUvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices.subarray(0, ptr), 1));
  geometry.computeVertexNormals();
  return geometry;
}
