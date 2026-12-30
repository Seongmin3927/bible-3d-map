import * as THREE from 'three';
import { addTreeGroves } from './sharedEffects';
import { isPointInsidePolygon, minDistToPolyline } from './sharedFortification';
import { StaticBoxBatcher, createWorldScaledBoxGeometry } from './sharedGeometry';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PlacedHouseRecord {
  x: number;
  z: number;
  w: number;
  d: number;
  rot: number;
  minCornerY: number;
  baseBottomY: number;
  doorWX: number;
  doorWZ: number;
  doorSillY: number;
  doorGroundY: number;
  padTopY: number;
  padExposedM: number;
}

export interface HillsideHouseMaterials {
  basement: THREE.Material;
  wall: THREE.Material;
  wallAlt: THREE.Material;
  trim: THREE.Material;
  roof: THREE.Material;
  wood: THREE.Material;
  dark: THREE.Material;
  jar?: THREE.Material;
  earth?: THREE.Material;
}

export interface HillsideHouseOpts {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rot: number;
  archetype: number; // 0..5
  detail?: 'hero' | 'compact';
  padTopY?: number;
  padExposedM?: number;
  getH: (x: number, z: number) => number;
  mats: HillsideHouseMaterials;
}

/**
 * Generates a 128×128 RGBA trodden-earth urban ground & worn alley cobble mask
 * matching the exact world extent `[-1300..+1300]` (`jerusalemShaders.ts`).
 * - Channel R: compacted courtyard soil inside city walls (excluding temples/pools)
 * - Channel G: worn stone alleyways & streets
 */
export function createUrbanGroundMaskTexture(
  wallPoly: ReadonlyArray<[number, number]>,
  streetPaths: ReadonlyArray<ReadonlyArray<[number, number]>>,
  exclusions: ReadonlyArray<{ x: number; z: number; radiusM: number }> = [],
  size = 96,
): THREE.DataTexture {
  const halfExtent = 1300;
  const rBuf = new Float32Array(size * size);
  const gBuf = new Float32Array(size * size);

  for (let iz = 0; iz < size; iz += 1) {
    const wz = -halfExtent + ((iz + 0.5) / size) * (halfExtent * 2);
    for (let ix = 0; ix < size; ix += 1) {
      const wx = -halfExtent + ((ix + 0.5) / size) * (halfExtent * 2);
      const idx = iz * size + ix;
      if (isPointInsidePolygon(wx, wz, wallPoly)) {
        const excluded = exclusions.some((ex) => Math.hypot(wx - ex.x, wz - ex.z) < ex.radiusM * 0.72);
        if (!excluded) {
          rBuf[idx] = 1.0;
        }
      }
      if (rBuf[idx] > 0) {
        let minS = Infinity;
        for (const sp of streetPaths) {
          const d = minDistToPolyline(wx, wz, sp);
          if (d < minS) minS = d;
        }
        if (minS < 26) {
          gBuf[idx] = Math.max(0, 1 - minS / 26);
        }
      }
    }
  }

  // 2 fast 3×3 box-blur passes to feather wall edges smoothly
  const tmp = new Float32Array(size * size);
  for (let pass = 0; pass < 2; pass += 1) {
    for (let iz = 0; iz < size; iz += 1) {
      for (let ix = 0; ix < size; ix += 1) {
        let sr = 0;
        let cnt = 0;
        for (let dz = -1; dz <= 1; dz += 1) {
          const nz = iz + dz;
          if (nz < 0 || nz >= size) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = ix + dx;
            if (nx < 0 || nx >= size) continue;
            sr += rBuf[nz * size + nx];
            cnt += 1;
          }
        }
        tmp[iz * size + ix] = sr / cnt;
      }
    }
    rBuf.set(tmp);
  }

  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    data[i * 4] = Math.max(0, Math.min(255, Math.round(rBuf[i] * 255)));
    data[i * 4 + 1] = Math.max(0, Math.min(255, Math.round(gBuf[i] * 255)));
    data[i * 4 + 2] = 0;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * AA Hillside Compound House Kit v4 (M27.5 Loop #5):
 *  - Computes door-front grade AND optional contour-following pad height FIRST (`padExposedM <= 1.35m`!)
 *  - Guarantees `doorSillY >= Math.max(doorGroundY, padTopY) + 0.22m` (ZERO buried doors on ANY slope!)
 *  - ZERO rigid inverted-wedge terrace boxes!
 */
export function addHillsideCompoundHouse(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  opts: HillsideHouseOpts,
): PlacedHouseRecord {
  const { x, z, w, d, h, rot, archetype, detail = 'hero', getH, mats } = opts;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const toWorld = (lx: number, lz: number): [number, number] => [
    x + lx * cos + lz * sin,
    z - lx * sin + lz * cos,
  ];
  const addBox = (
    bw: number,
    bh: number,
    bd: number,
    lx: number,
    y: number,
    lz: number,
    mat: THREE.Material,
    localRot = 0,
    tileM = 5,
  ) => {
    const [wx, wz] = toWorld(lx, lz);
    batcher.add(group, createWorldScaledBoxGeometry(bw, bh, bd, tileM), wx, y, wz, mat, rot + localRot);
  };

  let minY = getH(x, z);
  let maxY = minY;
  for (const sx of [-w * 0.56, w * 0.56]) {
    for (const sz of [-d * 0.56, d * 0.56]) {
      const [cx, cz] = toWorld(sx, sz);
      const cy = getH(cx, cz);
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;
    }
  }
  const doorX = -w * 0.18;
  const [doorWX, doorWZ] = toWorld(doorX, d * 0.5 + 0.35);
  const doorGroundY = getH(doorWX, doorWZ);
  const padTopY = opts.padTopY ?? minY;
  const padExposedM = opts.padExposedM ?? Math.max(0, padTopY - minY);

  const baseBottomY = minY - 3.6;
  // Door-front & pad-aware anchoring: NEVER buries uphill OR downhill doorways!
  const effectiveDoorGround = Math.max(doorGroundY, padTopY);
  const floorY = Math.max(effectiveDoorGround + 0.22, (minY + maxY) * 0.5 + 0.25);
  const doorSillY = floorY + 0.22;
  const kind = ((archetype % 6) + 6) % 6;
  const bodyMat = kind % 2 === 0 ? mats.wall : mats.wallAlt;
  const roofY = doorSillY + h;

  if (detail === 'compact') {
    const totalH = Math.max(4.0, roofY - baseBottomY);
    addBox(w, totalH, d, 0, baseBottomY + totalH * 0.5, 0, bodyMat, 0, 5.2);
    if (floorY - minY > 1.5) {
      const skH = Math.max(1.8, Math.min(floorY - 0.15 - baseBottomY, totalH * 0.45));
      addBox(w + 0.34, skH, d + 0.34, 0, baseBottomY + skH * 0.5, 0, mats.basement, 0, 5.5);
    }
    addBox(w + 0.22, 0.48, d + 0.22, 0, roofY + 0.14, 0, mats.trim, 0, 4.5);
    addBox(w - 0.45, 0.24, d - 0.45, 0, roofY + 0.35, 0, mats.roof, 0, 5);
    const doorH = Math.min(2.15, h * 0.6);
    addBox(1.12, doorH, 0.22, doorX, doorSillY + doorH * 0.5, d * 0.5 + 0.04, mats.dark, 0, 2);
    if (kind === 2 || kind === 5) {
      const tw = w * 0.52;
      const td = d * 0.54;
      const th = Math.max(1.9, h * 0.54);
      addBox(tw, th, td, -w * 0.16, roofY + 0.25 + th * 0.5, -d * 0.16, mats.wallAlt, 0, 5);
    } else {
      addBox(0.8, 0.78, 0.2, w * 0.24, doorSillY + h * 0.62, d * 0.5 + 0.04, mats.dark, 0, 2);
    }
    return { x, z, w, d, rot, minCornerY: minY, baseBottomY, doorWX, doorWZ, doorSillY, doorGroundY, padTopY, padExposedM };
  }

  // HERO compound: continuous warm wall down to ground + low stepped stone skirt only on steep slopes
  const continuousH = Math.max(4.5, roofY - baseBottomY);
  addBox(w, continuousH, d, 0, baseBottomY + continuousH * 0.5, 0, bodyMat, 0, 5.2);
  if (floorY - minY > 1.5) {
    const skH = Math.max(2.0, floorY - 0.2 - baseBottomY);
    addBox(w + 0.44, skH, d + 0.44, 0, baseBottomY + skH * 0.5, 0, mats.basement, 0, 5.5);
    addBox(w + 0.64, 0.26, d + 0.64, 0, floorY + 0.04, 0, mats.trim, 0, 4);
  }

  addBox(w - 0.45, 0.32, d - 0.45, 0, roofY + 0.1, 0, mats.roof, 0, 5);
  addBox(w + 0.25, 0.72, 0.45, 0, roofY + 0.36, d * 0.5 - 0.15, mats.trim, 0, 4);
  addBox(w + 0.25, 0.72, 0.45, 0, roofY + 0.36, -d * 0.5 + 0.15, mats.trim, 0, 4);
  addBox(0.45, 0.72, d + 0.25, w * 0.5 - 0.15, roofY + 0.36, 0, mats.trim, 0, 4);
  addBox(0.45, 0.72, d + 0.25, -w * 0.5 + 0.15, roofY + 0.36, 0, mats.trim, 0, 4);

  const doorH = Math.min(2.35, h * 0.62);
  const doorW = 1.2;
  addBox(doorW, doorH, 0.22, doorX, doorSillY + doorH * 0.5, d * 0.5 + 0.04, mats.dark, 0, 2);
  addBox(doorW + 0.52, 0.28, 0.36, doorX, doorSillY + doorH + 0.14, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(0.22, doorH, 0.32, doorX - doorW * 0.5 - 0.1, doorSillY + doorH * 0.5, d * 0.5 + 0.07, mats.trim, 0, 2);
  addBox(0.22, doorH, 0.32, doorX + doorW * 0.5 + 0.1, doorSillY + doorH * 0.5, d * 0.5 + 0.07, mats.trim, 0, 2);
  const stepBot = Math.min(doorGroundY - 0.6, doorSillY - 0.5);
  const stepH = Math.max(0.4, doorSillY - stepBot);
  addBox(doorW + 0.7, stepH, 0.82, doorX, stepBot + stepH * 0.5, d * 0.5 + 0.38, mats.trim, 0, 2);

  const winW = 0.85;
  const winH = 0.82;
  addBox(winW, winH, 0.2, w * 0.24, doorSillY + h * 0.62, d * 0.5 + 0.04, mats.dark, 0, 2);
  addBox(winW + 0.3, 0.18, 0.3, w * 0.24, doorSillY + h * 0.62 - winH * 0.52, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(winW + 0.3, 0.2, 0.3, w * 0.24, doorSillY + h * 0.62 + winH * 0.52, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(0.2, 0.78, 0.68, w * 0.5 + 0.04, doorSillY + h * 0.66, -d * 0.16, mats.dark, 0, 2);

  if (kind === 1 || kind === 4) {
    const aw = w * 0.52;
    const ad = d * 0.56;
    const ah = h * 0.74;
    const ax = w * 0.54;
    const az = -d * 0.18;
    let aMin = getH(...toWorld(ax, az));
    for (const sx of [-aw * 0.52, aw * 0.52]) {
      for (const sz of [-ad * 0.52, ad * 0.52]) {
        const cy = getH(...toWorld(ax + sx, az + sz));
        if (cy < aMin) aMin = cy;
      }
    }
    const aBot = Math.min(baseBottomY, aMin - 3.0);
    const aTotalH = Math.max(4.0, doorSillY + ah - aBot);
    addBox(aw, aTotalH, ad, ax, aBot + aTotalH * 0.5, az, mats.wallAlt, 0, 5);
    addBox(aw + 0.2, 0.42, ad + 0.2, ax, doorSillY + ah + 0.14, az, mats.trim, 0, 4);
  } else if (kind === 2) {
    const tw = w * 0.54;
    const td = d * 0.54;
    const th = Math.max(2.3, h * 0.62);
    addBox(tw, th, td, -w * 0.18, roofY + 0.2 + th * 0.5, -d * 0.18, mats.wallAlt, 0, 5);
    addBox(tw + 0.24, 0.42, td + 0.24, -w * 0.18, roofY + 0.2 + th + 0.18, -d * 0.18, mats.trim, 0, 4);
    addBox(0.68, 1.45, 0.2, -w * 0.18, roofY + 0.92, -d * 0.18 + td * 0.5 + 0.04, mats.dark, 0, 2);
  } else if (kind === 3) {
    const cw = w * 0.92;
    const cd = Math.min(d * 0.34, 2.8);
    const cz = d * 0.5 + cd * 0.5 + 0.15;
    let cMin = getH(...toWorld(0, cz));
    for (const sx of [-cw * 0.52, cw * 0.52]) {
      for (const sz of [cz - cd * 0.52, cz + cd * 0.52]) {
        const cy = getH(...toWorld(sx, sz));
        if (cy < cMin) cMin = cy;
      }
    }
    const cBot = cMin - 2.8;
    const cPadH = Math.max(2.4, Math.min(floorY - 0.15 - cBot, 4.2));
    addBox(cw, cPadH, cd, 0, cBot + cPadH * 0.5, cz, mats.roof, 0, 4.5);
    const wTop = floorY + 1.2;
    const wH = Math.max(1.8, wTop - cBot);
    const segW = Math.max(0.8, (cw - 1.8) * 0.5);
    addBox(segW, wH, 0.48, -(cw - segW) * 0.5, cBot + wH * 0.5, cz + cd * 0.5 - 0.24, mats.basement, 0, 4);
    addBox(segW, wH, 0.48, (cw - segW) * 0.5, cBot + wH * 0.5, cz + cd * 0.5 - 0.24, mats.basement, 0, 4);
    addBox(0.48, wH, cd, -cw * 0.5 + 0.24, cBot + wH * 0.5, cz, mats.basement, 0, 4);
    addBox(0.48, wH, cd, cw * 0.5 - 0.24, cBot + wH * 0.5, cz, mats.basement, 0, 4);
  }

  if (kind === 0 || kind === 3 || kind === 4) {
    const pw = w * 0.56;
    const pd = d * 0.44;
    const px = w * 0.14;
    const py = roofY + 1.9;
    for (const sx of [-pw * 0.44, pw * 0.44]) {
      for (const sz of [-pd * 0.44, pd * 0.44]) {
        addBox(0.18, 1.9, 0.18, px + sx, roofY + 0.95, sz, mats.wood, 0, 2);
      }
    }
    addBox(pw, 0.16, pd, px, py, 0, mats.wood, 0, 3);
  }

  if (mats.jar && (kind === 1 || kind === 3 || kind === 5)) {
    addBox(0.45, 0.85, 0.45, doorX + 1.45, doorSillY + 0.42, d * 0.5 + 0.52, mats.jar, 0.2, 2);
  }

  return { x, z, w, d, rot, minCornerY: minY, baseBottomY, doorWX, doorWZ, doorSillY, doorGroundY, padTopY, padExposedM };
}

/**
 * Continuous terrain-hugging stepped stone spine / alley (recursive subdivision <= 0.35m rise & <= 4m len).
 */
export function addSteppedUrbanStreet(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  waypoints: ReadonlyArray<[number, number]>,
  widthM: number,
  getH: (x: number, z: number) => number,
  paveMat: THREE.Material,
  curbMat: THREE.Material,
): void {
  const pushSeg = (ax: number, az: number, bx: number, bz: number, depth: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const ya = getH(ax, az);
    const yb = getH(bx, bz);
    if (depth < 9 && len > 1.2 && (len > 4.0 || Math.abs(yb - ya) > 0.35)) {
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      pushSeg(ax, az, mx, mz, depth + 1);
      pushSeg(mx, mz, bx, bz, depth + 1);
      return;
    }
    if (len < 0.05) return;
    const dx = bx - ax;
    const dz = bz - az;
    const ang = -Math.atan2(dz, dx);
    const nx = -dz / len;
    const nz = dx / len;
    const sx = (ax + bx) * 0.5;
    const sz = (az + bz) * 0.5;
    const hw = widthM * 0.5;
    const ys = [
      ya,
      yb,
      getH(sx, sz),
      getH(ax + nx * hw, az + nz * hw),
      getH(ax - nx * hw, az - nz * hw),
      getH(bx + nx * hw, bz + nz * hw),
      getH(bx - nx * hw, bz - nz * hw),
    ];
    const minG = Math.min(...ys);
    const maxG = Math.max(...ys);
    const baseBot = minG - 2.6;
    const topY = maxG + 0.3;
    const h = Math.max(2.6, topY - baseBot);
    const treadLen = len + 0.9;
    batcher.add(group, createWorldScaledBoxGeometry(treadLen, h, widthM, 4.5), sx, baseBot + h * 0.5, sz, paveMat, ang);
    for (const side of [-1, 1]) {
      const cH = h + 0.22;
      batcher.add(
        group,
        createWorldScaledBoxGeometry(treadLen, cH, 0.55, 3),
        sx + nx * side * (hw + 0.16),
        baseBot + cH * 0.5,
        sz + nz * side * (hw + 0.16),
        curbMat,
        ang,
      );
    }
  };
  for (let i = 0; i < waypoints.length - 1; i += 1) {
    pushSeg(waypoints[i][0], waypoints[i][1], waypoints[i + 1][0], waypoints[i + 1][1], 0);
  }
}

export interface WalledCityFabricConfig {
  wallPoly: ReadonlyArray<[number, number]>;
  wallPath: ReadonlyArray<[number, number]>;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  streetPaths?: ReadonlyArray<ReadonlyArray<[number, number]>>;
  exclusions?: ReadonlyArray<{ x: number; z: number; radiusM: number }>;
  targetHouses: number;
  instancedInteriorCap?: number;
  treeCount: number;
  clearanceM?: number;
  houseSpacingM?: number;
  seed: number;
  getH: (x: number, z: number) => number;
  mats: HillsideHouseMaterials;
  paveMat: THREE.Material;
}

/**
 * Populates a walled ancient city with TRUE continuous urban fabric:
 *  - Layer A: Contiguous street-lining party-wall rows (3–5 houses + low stone yard walls)
 *  - Layer B: Organic contour-aligned alley grid blocks (3–4 compact houses + yard walls)
 *  - Layer C: Instanced low-detail interior courtyard houses (`InstancedMesh`, 3 draw calls total!)
 *  - Shallow per-unit contour step pads (`padExposedM <= 1.35m`) computed BEFORE placing houses!
 */
export function populateWalledCityFabric(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  cfg: WalledCityFabricConfig,
): PlacedHouseRecord[] {
  const {
    wallPoly,
    wallPath,
    bounds,
    streetPaths = [],
    exclusions = [],
    targetHouses,
    instancedInteriorCap = 120,
    treeCount,
    clearanceM = 10.5,
    seed,
    getH,
    mats,
    paveMat,
  } = cfg;
  const rng = mulberry32(seed);

  // 1. Lay continuous stepped stone streets & alleys first
  for (const sp of streetPaths) {
    addSteppedUrbanStreet(group, batcher, sp, 4.4, getH, paveMat, mats.basement);
  }

  const nearStreet = (px: number, pz: number, pad: number) =>
    streetPaths.some((sp) => minDistToPolyline(px, pz, sp) < pad);
  const insideOk = (px: number, pz: number, pad: number) =>
    isPointInsidePolygon(px, pz, wallPoly) &&
    minDistToPolyline(px, pz, wallPath) >= pad &&
    exclusions.every((ex) => Math.hypot(px - ex.x, pz - ex.z) >= ex.radiusM);

  const placed: PlacedHouseRecord[] = [];

  // Computes a contour-following shallow step pad BEFORE house placement (exposed wall <= 1.35m!)
  const computeShallowStepPad = (
    cx: number,
    cz: number,
    padW: number,
    padD: number,
    rot: number,
    emitMesh: boolean,
  ): { topY: number; exposedM: number } => {
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    let minY = getH(cx, cz);
    let maxY = minY;
    for (const sx of [-padW * 0.5, padW * 0.5]) {
      for (const sz of [-padD * 0.5, padD * 0.5]) {
        const cy = getH(cx + sx * cs + sz * sn, cz - sx * sn + sz * cs);
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
      }
    }
    const exposedM = Math.min(1.35, Math.max(0.08, (maxY - minY) * 0.42 + 0.1));
    const topY = minY + exposedM;
    // Only emit a compact shallow fieldstone footing step when clear of walls/streets & sloped
    if (
      emitMesh &&
      maxY - minY > 0.9 &&
      insideOk(cx, cz, clearanceM + Math.hypot(padW, padD) * 0.35) &&
      !nearStreet(cx, cz, 3.6)
    ) {
      const botY = minY - 2.4;
      const h = Math.max(2.4, topY - botY);
      batcher.add(group, createWorldScaledBoxGeometry(padW, h, padD, 5.0), cx, botY + h * 0.5, cz, mats.basement, rot);
    }
    return { topY, exposedM };
  };

  const addYardWall = (ax: number, az: number, bx: number, bz: number, h = 1.55) => {
    const mx = (ax + bx) * 0.5;
    const mz = (az + bz) * 0.5;
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 2.0 || len > 14.0) return;
    if (!insideOk(mx, mz, clearanceM + 1.0) || nearStreet(mx, mz, 3.2)) return;
    const ang = -Math.atan2(bz - az, bx - ax);
    const minY = Math.min(getH(ax, az), getH(mx, mz), getH(bx, bz));
    const maxY = Math.max(getH(ax, az), getH(mx, mz), getH(bx, bz));
    const botY = minY - 1.8;
    const totalH = Math.max(2.2, maxY + h - botY);
    batcher.add(group, createWorldScaledBoxGeometry(len, totalH, 0.58, 4.0), mx, botY + totalH * 0.5, mz, mats.basement, ang);
  };

  const tryPlaceBatched = (
    x: number,
    z: number,
    w: number,
    d: number,
    rot: number,
    minSpace: number,
    detail: 'hero' | 'compact' = 'hero',
  ): PlacedHouseRecord | null => {
    const rad = Math.hypot(w, d) * 0.52;
    if (!insideOk(x, z, clearanceM + rad * 0.45)) return null;
    if (nearStreet(x, z, 4.4)) return null;
    if (placed.some((p) => Math.hypot(x - p.x, z - p.z) < minSpace)) return null;
    const h = 3.4 + rng() * 3.1;
    const pad = computeShallowStepPad(x, z, w + 1.4, d + 1.2, rot, detail === 'hero');
    const rec = addHillsideCompoundHouse(group, batcher, {
      x,
      z,
      w,
      d,
      h,
      rot,
      archetype: placed.length + Math.floor(rng() * 3),
      detail,
      padTopY: pad.topY,
      padExposedM: pad.exposedM,
      getH,
      mats,
    });
    placed.push(rec);
    return rec;
  };

  // Layer A: Contiguous street-lining party-wall rows (3–5 houses sharing walls + low yard walls!)
  const stageACap = Math.floor(targetHouses * 0.48);
  const streetLengths = streetPaths.map((sp) => {
    let sum = 0;
    for (let i = 0; i < sp.length - 1; i += 1) {
      sum += Math.hypot(sp[i + 1][0] - sp[i][0], sp[i + 1][1] - sp[i][1]);
    }
    return sum;
  });
  const totalStreetLen = Math.max(1, streetLengths.reduce((a, b) => a + b, 0));

  streetPaths.forEach((sp, sIdx) => {
    const quota = Math.max(6, Math.round((streetLengths[sIdx] / totalStreetLen) * stageACap));
    const anchors: Array<{ bx: number; bz: number; dx: number; dz: number; nx: number; nz: number; side: number }> = [];
    for (let i = 0; i < sp.length - 1; i += 1) {
      const [x0, z0] = sp[i];
      const [x1, z1] = sp[i + 1];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      if (segLen < 16) continue;
      const dx = (x1 - x0) / segLen;
      const dz = (z1 - z0) / segLen;
      const nx = -dz;
      const nz = dx;
      for (let dist = 12; dist < segLen - 10; dist += 25) {
        for (const side of [-1, 1]) {
          anchors.push({ bx: x0 + dx * dist, bz: z0 + dz * dist, dx, dz, nx, nz, side });
        }
      }
    }
    for (let k = anchors.length - 1; k > 0; k -= 1) {
      const j = Math.floor(rng() * (k + 1));
      const tmp = anchors[k];
      anchors[k] = anchors[j];
      anchors[j] = tmp;
    }

    let builtHere = 0;
    for (const a of anchors) {
      if (builtHere >= quota || placed.length >= targetHouses) break;
      const rowCount = 3 + Math.floor(rng() * 3);
      const rot = Math.atan2(-a.nx * a.side, -a.nz * a.side);
      const off = 8.2 + rng() * 1.1;
      let cursor = -((rowCount - 1) * 0.5) * 6.5;
      let prev: PlacedHouseRecord | null = null;
      for (let r = 0; r < rowCount && builtHere < quota && placed.length < targetHouses; r += 1) {
        const w = 6.2 + rng() * 2.2;
        const d = 5.8 + rng() * 2.4;
        const step = w * 0.88;
        const cx = a.bx + a.nx * a.side * off + a.dx * (cursor + (rng() - 0.5) * 0.35);
        const cz = a.bz + a.nz * a.side * off + a.dz * (cursor + (rng() - 0.5) * 0.35);
        cursor += step;
        const rec = tryPlaceBatched(cx, cz, w, d, rot + (rng() - 0.5) * 0.06, 4.9, r === 1 ? 'hero' : 'compact');
        if (rec) {
          if (prev) addYardWall(prev.x, prev.z, rec.x, rec.z, 1.45);
          prev = rec;
          builtHere += 1;
        }
      }
    }
  });

  // Layer B: Organic contour-aligned neighborhood alley grid (3–4 house courtyard clusters + linking yard walls!)
  const cellX = 22.0;
  const cellZ = 20.5;
  const gridCenters: Array<[number, number]> = [];
  for (let gx = bounds.minX + 10; gx < bounds.maxX - 10; gx += cellX) {
    for (let gz = bounds.minZ + 10; gz < bounds.maxZ - 10; gz += cellZ) {
      const x = gx + (rng() - 0.5) * 5.0;
      const z = gz + (rng() - 0.5) * 5.0;
      if (insideOk(x, z, clearanceM + 7) && !nearStreet(x, z, 8.2)) {
        gridCenters.push([x, z]);
      }
    }
  }
  for (let k = gridCenters.length - 1; k > 0; k -= 1) {
    const j = Math.floor(rng() * (k + 1));
    const tmp = gridCenters[k];
    gridCenters[k] = gridCenters[j];
    gridCenters[j] = tmp;
  }

  const blockTemplates: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [[-3.6, -3.5], [3.6, -3.5], [-3.6, 3.5], [3.6, 3.5]],
    [[-3.8, -3.2], [3.8, -3.2], [0.0, 3.8]],
    [[-4.0, 0.0], [2.4, -3.4], [2.4, 3.4]],
  ];
  for (const [cx, cz] of gridCenters) {
    if (placed.length >= targetHouses) break;
    const rot = (rng() - 0.5) * 0.4;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const tpl = blockTemplates[Math.floor(rng() * blockTemplates.length)];
    let prev: PlacedHouseRecord | null = null;
    for (let u = 0; u < tpl.length && placed.length < targetHouses; u += 1) {
      const [lx, lz] = tpl[u];
      const ux = cx + lx * cs + lz * sn;
      const uz = cz - lx * sn + lz * cs;
      const w = 6.0 + rng() * 1.9;
      const d = 5.5 + rng() * 1.8;
      const uRot = rot + (lz < 0 ? 0 : Math.PI);
      const rec = tryPlaceBatched(ux, uz, w, d, uRot, 4.9, u === 0 && rng() < 0.25 ? 'hero' : 'compact');
      if (rec) {
        if (prev) addYardWall(prev.x, prev.z, rec.x, rec.z, 1.5);
        prev = rec;
      }
    }
  }

  // Layer C: Instanced low-detail interior courtyard houses (3 draw calls total, 36 tris/unit!)
  // Fills remaining open gaps between blocks into a cohesive ancient city fabric!
  if (instancedInteriorCap > 0) {
    const bodyMats: THREE.Matrix4[] = [];
    const rimMats: THREE.Matrix4[] = [];
    const doorMats: THREE.Matrix4[] = [];
    const yardWallMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const stepX = 11.5;
    const stepZ = 10.5;
    const interiorCandidates: Array<[number, number]> = [];
    for (let ix = bounds.minX + 6; ix < bounds.maxX - 6; ix += stepX) {
      for (let iz = bounds.minZ + 6; iz < bounds.maxZ - 6; iz += stepZ) {
        const px = ix + (rng() - 0.5) * 3.8;
        const pz = iz + (rng() - 0.5) * 3.8;
        interiorCandidates.push([px, pz]);
      }
    }
    for (let k = interiorCandidates.length - 1; k > 0; k -= 1) {
      const j = Math.floor(rng() * (k + 1));
      const tmp = interiorCandidates[k];
      interiorCandidates[k] = interiorCandidates[j];
      interiorCandidates[j] = tmp;
    }

    for (const [px, pz] of interiorCandidates) {
      if (bodyMats.length >= instancedInteriorCap) break;
      const w = 5.8 + rng() * 2.4;
      const d = 5.4 + rng() * 2.2;
      const rad = Math.hypot(w, d) * 0.52;
      if (!insideOk(px, pz, clearanceM + rad * 0.55)) continue;
      if (nearStreet(px, pz, 4.4)) continue;
      if (placed.some((p) => Math.hypot(px - p.x, pz - p.z) < Math.max(6.2, (w + p.w) * 0.48))) continue;

      const rot = (rng() - 0.5) * 0.48;
      const cs = Math.cos(rot);
      const sn = Math.sin(rot);
      const toW = (lx: number, lz: number): [number, number] => [px + lx * cs + lz * sn, pz - lx * sn + lz * cs];

      let minY = getH(px, pz);
      let maxY = minY;
      for (const sx of [-w * 0.52, w * 0.52]) {
        for (const sz of [-d * 0.52, d * 0.52]) {
          const cy = getH(...toW(sx, sz));
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;
        }
      }
      const [doorWX, doorWZ] = toW(-w * 0.16, d * 0.5 + 0.35);
      const doorGroundY = getH(doorWX, doorWZ);
      const baseBottomY = minY - 3.6;
      const padExposedM = Math.min(1.2, Math.max(0.0, (maxY - minY) * 0.35));
      const padTopY = minY + padExposedM;
      const effectiveDoorG = Math.max(doorGroundY, padTopY);
      const floorY = Math.max(effectiveDoorG + 0.22, (minY + maxY) * 0.5 + 0.22);
      const doorSillY = floorY + 0.22;
      const h = 3.2 + rng() * 2.8;
      const roofY = doorSillY + h;
      const bodyH = Math.max(4.0, roofY - baseBottomY);

      dummy.rotation.set(0, rot, 0);
      dummy.position.set(px, baseBottomY + bodyH * 0.5, pz);
      dummy.scale.set(w, bodyH, d);
      dummy.updateMatrix();
      bodyMats.push(dummy.matrix.clone());

      dummy.position.set(px, roofY + 0.24, pz);
      dummy.scale.set(w + 0.26, 0.52, d + 0.26);
      dummy.updateMatrix();
      rimMats.push(dummy.matrix.clone());

      const doorH = Math.min(2.1, h * 0.58);
      const [dx, dz] = toW(-w * 0.16, d * 0.5 + 0.05);
      dummy.position.set(dx, doorSillY + doorH * 0.5, dz);
      dummy.scale.set(1.1, doorH, 0.24);
      dummy.updateMatrix();
      doorMats.push(dummy.matrix.clone());

      // Optional low stone yard wall jutting laterally to visually weave neighbor blocks together
      if (rng() < 0.55) {
        const [wx, wz] = toW(w * 0.5 + 1.8, 0);
        const wy = getH(wx, wz);
        const wBot = Math.min(minY, wy) - 1.6;
        const wH = Math.max(2.0, wy + 1.45 - wBot);
        dummy.position.set(wx, wBot + wH * 0.5, wz);
        dummy.scale.set(3.6, wH, 0.52);
        dummy.updateMatrix();
        yardWallMats.push(dummy.matrix.clone());
      }

      placed.push({
        x: px,
        z: pz,
        w,
        d,
        rot,
        minCornerY: minY,
        baseBottomY,
        doorWX,
        doorWZ,
        doorSillY,
        doorGroundY,
        padTopY,
        padExposedM,
      });
    }

    if (bodyMats.length > 0) {
      const box1 = new THREE.BoxGeometry(1, 1, 1);
      const mkIm = (mat: THREE.Material, list: THREE.Matrix4[], cast: boolean) => {
        const im = new THREE.InstancedMesh(box1.clone(), mat, list.length);
        for (let i = 0; i < list.length; i += 1) im.setMatrixAt(i, list[i]);
        im.instanceMatrix.needsUpdate = true;
        im.castShadow = cast;
        im.receiveShadow = true;
        return im;
      };
      group.add(mkIm(mats.wall, bodyMats, true));
      group.add(mkIm(mats.trim, rimMats, false));
      group.add(mkIm(mats.dark, doorMats, false));
      if (yardWallMats.length > 0) {
        group.add(mkIm(mats.basement, yardWallMats, false));
      }
      box1.dispose();
    }
  }

  // 3. Interior courtyard olive & cypress trees filling remaining breathing pockets
  const olives: Array<[number, number, number]> = [];
  const cypress: Array<[number, number, number]> = [];
  for (let tries = 0; tries < treeCount * 16 && olives.length + cypress.length < treeCount; tries += 1) {
    const tx = bounds.minX + rng() * (bounds.maxX - bounds.minX);
    const tz = bounds.minZ + rng() * (bounds.maxZ - bounds.minZ);
    if (!insideOk(tx, tz, 6.5)) continue;
    if (nearStreet(tx, tz, 3.8)) continue;
    if (placed.some((p) => Math.hypot(tx - p.x, tz - p.z) < 5.6)) continue;
    const sc = 0.68 + rng() * 0.52;
    if ((olives.length + cypress.length) % 4 === 0) cypress.push([tx, tz, sc]);
    else olives.push([tx, tz, sc]);
  }
  if (olives.length > 0) addTreeGroves(group, olives, getH, 'olive');
  if (cypress.length > 0) addTreeGroves(group, cypress, getH, 'cypress');

  return placed;
}
