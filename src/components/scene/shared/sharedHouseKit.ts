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
  getH: (x: number, z: number) => number;
  mats: HillsideHouseMaterials;
}

/**
 * AA Hillside Compound House Kit v3 (M27.5 Loop #4):
 *  - Door-front grade anchoring guarantees `doorSillY >= doorGroundY + 0.22m` even on >30% slopes!
 *  - Continues warm textured plaster/stone lower wall cleanly down to sampled terrain (NO box-on-crate look!).
 *  - Supports `'hero'` (full compound details) and `'compact'` (~6 boxes / ~72 tris for dense insula blocks).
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

  // Sample ALL 4 rotated footprint corners + center + exact doorway front grade!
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

  const baseBottomY = minY - 3.6;
  // Door-front grade anchoring: NEVER buries uphill doorways on steep City of David slopes!
  const floorY = Math.max(doorGroundY + 0.22, (minY + maxY) * 0.5 + 0.35);
  const doorSillY = floorY + 0.22;
  const kind = ((archetype % 6) + 6) % 6;
  const bodyMat = kind % 2 === 0 ? mats.wall : mats.wallAlt;
  const roofY = doorSillY + h;

  if (detail === 'compact') {
    // Low-poly dense insula unit (~6 boxes = ~72 tris, shared walls, zero crate silhouette!)
    const totalH = Math.max(4.0, roofY - baseBottomY);
    addBox(w, totalH, d, 0, baseBottomY + totalH * 0.5, 0, bodyMat, 0, 5.2);
    // Subtle lower stone foundation skirt ONLY if slope drops steeply (>1.4m)
    if (floorY - minY > 1.4) {
      const skH = Math.max(2.0, floorY - 0.15 - baseBottomY);
      addBox(w + 0.36, skH, d + 0.36, 0, baseBottomY + skH * 0.5, 0, mats.basement, 0, 5.5);
    }
    // Roof earth cap + trim rim cornice
    addBox(w + 0.24, 0.52, d + 0.24, 0, roofY + 0.16, 0, mats.trim, 0, 4.5);
    addBox(w - 0.45, 0.26, d - 0.45, 0, roofY + 0.38, 0, mats.roof, 0, 5);
    // Grounded doorway recess + timber lintel
    const doorH = Math.min(2.15, h * 0.6);
    addBox(1.12, doorH, 0.22, doorX, doorSillY + doorH * 0.5, d * 0.5 + 0.04, mats.dark, 0, 2);
    // Single asymmetric window OR upper roof chamber (aliyah) for rich skyline silhouette!
    if (kind === 2 || kind === 5) {
      const tw = w * 0.54;
      const td = d * 0.56;
      const th = Math.max(2.0, h * 0.56);
      addBox(tw, th, td, -w * 0.16, roofY + 0.25 + th * 0.5, -d * 0.16, mats.wallAlt, 0, 5);
    } else {
      addBox(0.8, 0.78, 0.2, w * 0.24, floorY + h * 0.65, d * 0.5 + 0.04, mats.dark, 0, 2);
    }
    return { x, z, w, d, rot, minCornerY: minY, baseBottomY, doorWX, doorWZ, doorSillY, doorGroundY };
  }

  // HERO compound: continuous warm wall down to ground + optional stepped hillside skirt
  const continuousH = Math.max(4.5, roofY - baseBottomY);
  addBox(w, continuousH, d, 0, baseBottomY + continuousH * 0.5, 0, bodyMat, 0, 5.2);
  if (floorY - minY > 1.4) {
    const skH = Math.max(2.2, floorY - 0.2 - baseBottomY);
    addBox(w + 0.48, skH, d + 0.48, 0, baseBottomY + skH * 0.5, 0, mats.basement, 0, 5.5);
    if (maxY - minY > 2.6) {
      const benchH = Math.max(1.8, skH * 0.48);
      addBox(w + 1.15, benchH, d + 1.15, 0, baseBottomY + benchH * 0.5, 0, mats.basement, 0, 5.5);
    }
    addBox(w + 0.72, 0.28, d + 0.72, 0, floorY + 0.04, 0, mats.trim, 0, 4);
  }

  // 2. Packed-earth roof + raised parapet rim (creates crisp shadow recess!)
  addBox(w - 0.45, 0.32, d - 0.45, 0, roofY + 0.1, 0, mats.roof, 0, 5);
  addBox(w + 0.25, 0.72, 0.45, 0, roofY + 0.36, d * 0.5 - 0.15, mats.trim, 0, 4);
  addBox(w + 0.25, 0.72, 0.45, 0, roofY + 0.36, -d * 0.5 + 0.15, mats.trim, 0, 4);
  addBox(0.45, 0.72, d + 0.25, w * 0.5 - 0.15, roofY + 0.36, 0, mats.trim, 0, 4);
  addBox(0.45, 0.72, d + 0.25, -w * 0.5 + 0.15, roofY + 0.36, 0, mats.trim, 0, 4);

  // 3. Framed recessed doorway (strictly above `doorGroundY`!) + lintel + threshold step
  const doorH = Math.min(2.35, h * 0.62);
  const doorW = 1.2;
  addBox(doorW, doorH, 0.22, doorX, doorSillY + doorH * 0.5, d * 0.5 + 0.04, mats.dark, 0, 2);
  addBox(doorW + 0.52, 0.28, 0.36, doorX, doorSillY + doorH + 0.14, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(0.22, doorH, 0.32, doorX - doorW * 0.5 - 0.1, doorSillY + doorH * 0.5, d * 0.5 + 0.07, mats.trim, 0, 2);
  addBox(0.22, doorH, 0.32, doorX + doorW * 0.5 + 0.1, doorSillY + doorH * 0.5, d * 0.5 + 0.07, mats.trim, 0, 2);
  const stepBot = Math.min(doorGroundY - 0.6, doorSillY - 0.5);
  const stepH = Math.max(0.4, doorSillY - stepBot);
  addBox(doorW + 0.7, stepH, 0.82, doorX, stepBot + stepH * 0.5, d * 0.5 + 0.38, mats.trim, 0, 2);

  // 4. Asymmetric framed shuttered window + side slit window
  const winW = 0.85;
  const winH = 0.82;
  addBox(winW, winH, 0.2, w * 0.24, doorSillY + h * 0.62, d * 0.5 + 0.04, mats.dark, 0, 2);
  addBox(winW + 0.3, 0.18, 0.3, w * 0.24, doorSillY + h * 0.62 - winH * 0.52, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(winW + 0.3, 0.2, 0.3, w * 0.24, doorSillY + h * 0.62 + winH * 0.52, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(0.2, 0.78, 0.68, w * 0.5 + 0.04, doorSillY + h * 0.66, -d * 0.16, mats.dark, 0, 2);

  // 5. Archetype-specific secondary volumes — EVERY annex & forecourt independently 4-corner grounded!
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
    const cd = Math.min(d * 0.36, 3.0);
    const cz = d * 0.5 + cd * 0.5 + 0.15;
    let cMin = getH(...toWorld(0, cz));
    for (const sx of [-cw * 0.52, cw * 0.52]) {
      for (const sz of [cz - cd * 0.52, cz + cd * 0.52]) {
        const cy = getH(...toWorld(sx, sz));
        if (cy < cMin) cMin = cy;
      }
    }
    const cBot = cMin - 2.8;
    const cPadH = Math.max(2.8, floorY + 0.05 - cBot);
    addBox(cw, cPadH, cd, 0, cBot + cPadH * 0.5, cz, mats.roof, 0, 4.5);
    const wTop = floorY + 1.25;
    const wH = Math.max(1.8, wTop - cBot);
    const segW = Math.max(0.8, (cw - 1.8) * 0.5);
    addBox(segW, wH, 0.48, -(cw - segW) * 0.5, cBot + wH * 0.5, cz + cd * 0.5 - 0.24, mats.basement, 0, 4);
    addBox(segW, wH, 0.48, (cw - segW) * 0.5, cBot + wH * 0.5, cz + cd * 0.5 - 0.24, mats.basement, 0, 4);
    addBox(0.48, wH, cd, -cw * 0.5 + 0.24, cBot + wH * 0.5, cz, mats.basement, 0, 4);
    addBox(0.48, wH, cd, cw * 0.5 - 0.24, cBot + wH * 0.5, cz, mats.basement, 0, 4);
  }

  // Wooden roof pergola beam frame (~40% of hero compounds)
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

  return { x, z, w, d, rot, minCornerY: minY, baseBottomY, doorWX, doorWZ, doorSillY, doorGroundY };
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
  treeCount: number;
  clearanceM?: number;
  houseSpacingM?: number;
  seed: number;
  getH: (x: number, z: number) => number;
  mats: HillsideHouseMaterials;
  paveMat: THREE.Material;
}

/**
 * Populates a walled ancient city with:
 *  - Stage A: Contiguous street-lining party-wall row blocks (3–5 houses sharing walls & worn-earth aprons!)
 *  - Stage B: Dense interior merged courtyard insulae (4–7 compact houses around central earth courts!)
 *  - Strictly inside `wallPoly` & `>= clearanceM` from `wallPath` with zero street encroachment.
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
    treeCount,
    clearanceM = 10.5,
    houseSpacingM = 12.0,
    seed,
    getH,
    mats,
    paveMat,
  } = cfg;
  const rng = mulberry32(seed);
  const earthMat =
    mats.earth ??
    new THREE.MeshStandardMaterial({
      color: '#8e7b60',
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.25,
    });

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
  const addTerracePad = (cx: number, cz: number, padW: number, padD: number, rot: number, mat: THREE.Material) => {
    const aCos = Math.cos(rot);
    const aSin = Math.sin(rot);
    let aMin = getH(cx, cz);
    let aMax = aMin;
    for (const sx of [-padW * 0.5, padW * 0.5]) {
      for (const sz of [-padD * 0.5, padD * 0.5]) {
        const cy = getH(cx + sx * aCos + sz * aSin, cz - sx * aSin + sz * aCos);
        if (cy < aMin) aMin = cy;
        if (cy > aMax) aMax = cy;
      }
    }
    const aBot = aMin - 2.6;
    const aTop = Math.min(aMax + 0.04, (aMin + aMax) * 0.5 + 0.14);
    const aH = Math.max(2.4, aTop - aBot);
    // Textured fieldstone retaining wall base (kills smooth untextured pale wedges on steep slopes!)
    batcher.add(group, createWorldScaledBoxGeometry(padW, aH, padD, 5.5), cx, aBot + aH * 0.5, cz, mats.basement, rot);
    // Thin worn-earth courtyard surface cap seated cleanly on the retaining terrace
    batcher.add(group, createWorldScaledBoxGeometry(padW - 0.3, 0.18, padD - 0.3, 5.5), cx, aTop + 0.04, cz, mat, rot);
  };

  const tryPlace = (
    x: number,
    z: number,
    w: number,
    d: number,
    rot: number,
    minSpace: number,
    detail: 'hero' | 'compact' = 'hero',
  ): boolean => {
    const rad = Math.hypot(w, d) * 0.52;
    if (!insideOk(x, z, clearanceM + rad * 0.42)) return false;
    if (nearStreet(x, z, 4.4)) return false;
    if (placed.some((p) => Math.hypot(x - p.x, z - p.z) < minSpace)) return false;
    const h = 3.4 + rng() * 3.2;
    placed.push(
      addHillsideCompoundHouse(group, batcher, {
        x,
        z,
        w,
        d,
        h,
        rot,
        archetype: placed.length + Math.floor(rng() * 3),
        detail,
        getH,
        mats,
      }),
    );
    return true;
  };

  // Stage A: Contiguous street-lining party-wall row blocks (3–5 houses per row!)
  const stageACap = Math.floor(targetHouses * 0.46);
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
      if (segLen < 18) continue;
      const dx = (x1 - x0) / segLen;
      const dz = (z1 - z0) / segLen;
      const nx = -dz;
      const nz = dx;
      for (let dist = 14; dist < segLen - 12; dist += 28) {
        for (const side of [-1, 1]) {
          anchors.push({ bx: x0 + dx * dist, bz: z0 + dz * dist, dx, dz, nx, nz, side });
        }
      }
    }
    // Fisher-Yates shuffle anchors so EVERY street gets contiguous row blocks end-to-end
    for (let k = anchors.length - 1; k > 0; k -= 1) {
      const j = Math.floor(rng() * (k + 1));
      const tmp = anchors[k];
      anchors[k] = anchors[j];
      anchors[j] = tmp;
    }

    let builtHere = 0;
    for (const a of anchors) {
      if (builtHere >= quota || placed.length >= targetHouses) break;
      const rowCount = 3 + Math.floor(rng() * 3); // 3..5 contiguous houses sharing party walls!
      const rot = Math.atan2(-a.nx * a.side, -a.nz * a.side);
      const off = 8.4 + rng() * 1.4;
      let rowPlaced = 0;
      let cursor = -((rowCount - 1) * 0.5) * 6.9;
      let sumX = 0;
      let sumZ = 0;
      for (let r = 0; r < rowCount && builtHere < quota && placed.length < targetHouses; r += 1) {
        const w = 6.4 + rng() * 2.4;
        const d = 6.0 + rng() * 2.6;
        const step = w * 0.9; // shared party walls!
        const cx = a.bx + a.nx * a.side * off + a.dx * (cursor + (rng() - 0.5) * 0.4);
        const cz = a.bz + a.nz * a.side * off + a.dz * (cursor + (rng() - 0.5) * 0.4);
        cursor += step;
        if (tryPlace(cx, cz, w, d, rot + (rng() - 0.5) * 0.08, 5.2, r === 1 ? 'hero' : 'compact')) {
          builtHere += 1;
          rowPlaced += 1;
          sumX += cx;
          sumZ += cz;
        }
      }
      if (rowPlaced >= 2) {
        addTerracePad(sumX / rowPlaced, sumZ / rowPlaced, rowPlaced * 7.1 + 2.8, 11.4, rot, earthMat);
      }
    }
  });

  // Stage B: Dense interior merged courtyard insulae (4–7 compact houses sharing walls around earth court!)
  const insulaTemplates: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    // 6-unit courtyard ring
    [[-7.2, -6.2], [0, -6.2], [7.2, -6.2], [-7.2, 6.2], [0, 6.2], [7.2, 6.2]],
    // 5-unit U-shaped insula
    [[-6.8, -5.8], [0, -5.8], [6.8, -5.8], [-6.8, 5.6], [6.8, 5.6]],
    // 4-unit tight courtyard quad
    [[-4.2, -4.6], [4.2, -4.6], [-4.2, 4.6], [4.2, 4.6]],
  ];

  for (let tries = 0; tries < targetHouses * 8 && placed.length < targetHouses; tries += 1) {
    const x = bounds.minX + rng() * (bounds.maxX - bounds.minX);
    const z = bounds.minZ + rng() * (bounds.maxZ - bounds.minZ);
    if (!insideOk(x, z, clearanceM + 10)) continue;
    if (nearStreet(x, z, 9.5)) continue;
    if (placed.some((p) => Math.hypot(x - p.x, z - p.z) < Math.max(12.5, houseSpacingM * 1.25))) continue;

    const rot = (rng() - 0.5) * 0.55;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const tpl = insulaTemplates[Math.floor(rng() * insulaTemplates.length)];
    let blockPlaced = 0;
    let sumX = 0;
    let sumZ = 0;
    for (let u = 0; u < tpl.length && placed.length < targetHouses; u += 1) {
      const [lx, lz] = tpl[u];
      const ux = x + lx * cs + lz * sn;
      const uz = z - lx * sn + lz * cs;
      const w = 6.2 + rng() * 2.2;
      const d = 5.6 + rng() * 2.0;
      const uRot = rot + (lz < 0 ? 0 : Math.PI); // inward facing toward central shared courtyard!
      if (tryPlace(ux, uz, w, d, uRot, 5.2, u === 0 && rng() < 0.35 ? 'hero' : 'compact')) {
        blockPlaced += 1;
        sumX += ux;
        sumZ += uz;
      }
    }
    if (blockPlaced >= 2) {
      // Shared worn-earth neighborhood courtyard pad underneath the entire insula!
      addTerracePad(sumX / blockPlaced, sumZ / blockPlaced, 22.0, 19.5, rot, earthMat);
    }
  }

  // 3. Interior courtyard olive & cypress trees filling gaps between insula blocks
  const olives: Array<[number, number, number]> = [];
  const cypress: Array<[number, number, number]> = [];
  for (let tries = 0; tries < treeCount * 16 && olives.length + cypress.length < treeCount; tries += 1) {
    const tx = bounds.minX + rng() * (bounds.maxX - bounds.minX);
    const tz = bounds.minZ + rng() * (bounds.maxZ - bounds.minZ);
    if (!insideOk(tx, tz, 6.5)) continue;
    if (nearStreet(tx, tz, 3.8)) continue;
    if (placed.some((p) => Math.hypot(tx - p.x, tz - p.z) < 6.4)) continue;
    const sc = 0.68 + rng() * 0.52;
    if ((olives.length + cypress.length) % 4 === 0) cypress.push([tx, tz, sc]);
    else olives.push([tx, tz, sc]);
  }
  if (olives.length > 0) addTreeGroves(group, olives, getH, 'olive');
  if (cypress.length > 0) addTreeGroves(group, cypress, getH, 'cypress');

  return placed;
}
