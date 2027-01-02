import * as THREE from 'three';

export interface TerrainFocus {
  x: [number, number];
  z: [number, number];
  /** Share of the grid cells spent inside the focus window. */
  share: number;
}

/** Ascending grid lines across [-half, half] that spend `share` of the cells on [lo, hi]. */
export function focusedAxis(half: number, segments: number, lo: number, hi: number, share: number): Float64Array {
  const inner = Math.round(segments * share);
  const leftLen = lo + half;
  const rightLen = half - hi;
  const left = Math.max(1, Math.round(((segments - inner) * leftLen) / (leftLen + rightLen)));
  const right = segments - inner - left;
  return Float64Array.from({ length: segments + 1 }, (_, i) => {
    if (i <= left) return -half + (leftLen * i) / left;
    if (i <= left + inner) return lo + ((hi - lo) * (i - left)) / inner;
    return hi + (rightLen * (i - left - inner)) / right;
  });
}

/** Square heightfield mesh whose density can follow the built-up area. */
export function buildFocusedTerrain(
  half: number,
  segments: number,
  heightFn: (x: number, z: number) => number,
  focus?: TerrainFocus,
): THREE.BufferGeometry {
  const xs = focus ? focusedAxis(half, segments, ...focus.x, focus.share) : focusedAxis(half, segments, -half / 3, half / 3, 1 / 3);
  const zs = focus ? focusedAxis(half, segments, ...focus.z, focus.share) : xs;
  const n = segments + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  const idx = new Uint32Array(segments * segments * 6);
  for (let iz = 0; iz < n; iz += 1) {
    for (let ix = 0; ix < n; ix += 1) {
      const k = iz * n + ix;
      pos.set([xs[ix], heightFn(xs[ix], zs[iz]), zs[iz]], k * 3);
      uv.set([(xs[ix] + half) / (2 * half), (zs[iz] + half) / (2 * half)], k * 2);
    }
  }
  let p = 0;
  for (let iz = 0; iz < segments; iz += 1) {
    for (let ix = 0; ix < segments; ix += 1) {
      const a = iz * n + ix;
      idx.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], p);
      p += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

/** Paved or trodden road draped over the ground, resampled every `step` metres. */
export function buildRoadRibbon(
  path: ReadonlyArray<[number, number]>,
  halfWidth: number,
  getH: (x: number, z: number) => number,
  lift = 0.16,
  step = 4,
  tileM = 5,
): THREE.BufferGeometry {
  const pts: Array<[number, number]> = [path[0]];
  for (let i = 1; i < path.length; i += 1) {
    const [ax, az] = path[i - 1];
    const [bx, bz] = path[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 1; k <= n; k += 1) pts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let s = 0;
  pts.forEach(([x, z], i) => {
    const [ax, az] = pts[Math.max(0, i - 2)];
    const [bx, bz] = pts[Math.min(pts.length - 1, i + 2)];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const nx = -(bz - az) / len;
    const nz = (bx - ax) / len;
    if (i > 0) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    for (const e of [1, 0, -1]) {
      const px = x + nx * halfWidth * e;
      const pz = z + nz * halfWidth * e;
      pos.push(px, getH(px, pz) + lift, pz);
      uv.push((e * halfWidth) / tileM, s / tileM);
    }
    if (i > 0) {
      for (const o of [0, 1]) {
        const a = (i - 1) * 3 + o;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Thin water surface following a stream bed: level across, falling along its course. */
export function buildStreamRibbon(
  path: ReadonlyArray<[number, number]>,
  halfWidth: number,
  levelAt: (x: number, z: number) => number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let s = 0;
  path.forEach(([x, z], i) => {
    const [ax, az] = path[Math.max(0, i - 1)];
    const [bx, bz] = path[Math.min(path.length - 1, i + 1)];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const nx = -(bz - az) / len;
    const nz = (bx - ax) / len;
    if (i > 0) s += Math.hypot(x - path[i - 1][0], z - path[i - 1][1]);
    const y = levelAt(x, z);
    pos.push(x + nx * halfWidth, y, z + nz * halfWidth, x - nx * halfWidth, y, z - nz * halfWidth);
    nor.push(0, 1, 0, 0, 1, 0);
    uv.push(0, s / 8, 1, s / 8);
    if (i > 0) {
      const b = (i - 1) * 2;
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}
