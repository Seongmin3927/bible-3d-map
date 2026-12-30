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
}

export interface HillsideHouseOpts {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rot: number;
  archetype: number; // 0..5
  getH: (x: number, z: number) => number;
  mats: HillsideHouseMaterials;
}

/**
 * AA Hillside Compound House Kit v2 (kills diagonal mud wedges & cartoon `· ▭ ·` faces!).
 *  - Separate darker rough-stone basement retaining podium (4-corner grounded below `minCornerY - 3.5m`)
 *  - Crisp horizontal cornice ledge separating basement from upper plaster/stone living tier
 *  - 6 architectural archetypes: single-terrace, L-shaped, 2-story stepped, courtyard-walled,
 *    portico-house, and workshop-terrace with exterior stone stairs, framed recessed doors,
 *    asymmetric shuttered windows, wooden lintels, roof parapets & pergolas.
 */
export function addHillsideCompoundHouse(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  opts: HillsideHouseOpts,
): PlacedHouseRecord {
  const { x, z, w, d, h, rot, archetype, getH, mats } = opts;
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

  // Sample ALL 4 rotated footprint corners (plus center!) for rock-solid grounding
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

  const baseBottomY = minY - 3.6;
  // Mid-slope split-level terrace cut halves exposed downhill plinth height (kills tall dark crate look!)
  const floorY = (minY + maxY) * 0.5 + 0.35;
  const podH = Math.max(3.6, floorY - baseBottomY);
  const kind = ((archetype % 6) + 6) % 6;

  // 1. Stone retaining basement podium + lower terrace bench on steep slopes + cornice band
  addBox(w + 0.65, podH, d + 0.65, 0, baseBottomY + podH * 0.5, 0, mats.basement, 0, 5.5);
  if (maxY - minY > 1.8) {
    const benchH = Math.max(2.0, podH * 0.45);
    addBox(w + 1.8, benchH, d + 1.8, 0, baseBottomY + benchH * 0.5, 0, mats.basement, 0, 5.5);
  }
  addBox(w + 1.0, 0.34, d + 1.0, 0, floorY + 0.08, 0, mats.trim, 0, 4);

  // 2. Main upper living volume + packed-earth roof + raised parapet rim
  const bodyMat = kind % 2 === 0 ? mats.wall : mats.wallAlt;
  addBox(w, h, d, 0, floorY + 0.22 + h * 0.5, 0, bodyMat, 0, 5.2);
  const roofY = floorY + 0.22 + h;
  addBox(w - 0.5, 0.35, d - 0.5, 0, roofY + 0.1, 0, mats.roof, 0, 5);
  // 4 separate raised parapet rim walls (creates real roof recess shadows!)
  addBox(w + 0.25, 0.72, 0.45, 0, roofY + 0.36, d * 0.5 - 0.15, mats.trim, 0, 4);
  addBox(w + 0.25, 0.72, 0.45, 0, roofY + 0.36, -d * 0.5 + 0.15, mats.trim, 0, 4);
  addBox(0.45, 0.72, d + 0.25, w * 0.5 - 0.15, roofY + 0.36, 0, mats.trim, 0, 4);
  addBox(0.45, 0.72, d + 0.25, -w * 0.5 + 0.15, roofY + 0.36, 0, mats.trim, 0, 4);

  // 3. Framed recessed doorway (offset off-center to break symmetry!) + lintel + threshold step
  const doorX = -w * 0.18;
  const doorH = Math.min(2.35, h * 0.62);
  const doorW = 1.2;
  addBox(doorW, doorH, 0.22, doorX, floorY + 0.22 + doorH * 0.5, d * 0.5 + 0.04, mats.dark, 0, 2);
  addBox(doorW + 0.52, 0.28, 0.36, doorX, floorY + 0.22 + doorH + 0.14, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(0.22, doorH, 0.32, doorX - doorW * 0.5 - 0.1, floorY + 0.22 + doorH * 0.5, d * 0.5 + 0.07, mats.trim, 0, 2);
  addBox(0.22, doorH, 0.32, doorX + doorW * 0.5 + 0.1, floorY + 0.22 + doorH * 0.5, d * 0.5 + 0.07, mats.trim, 0, 2);
  addBox(doorW + 0.65, 0.32, 0.75, doorX, floorY + 0.16, d * 0.5 + 0.35, mats.trim, 0, 2);

  // 4. Asymmetric framed shuttered window (never 2 symmetric eyes!)
  const winW = 0.85;
  const winH = 0.82;
  addBox(winW, winH, 0.2, w * 0.24, floorY + h * 0.64, d * 0.5 + 0.04, mats.dark, 0, 2);
  addBox(winW + 0.3, 0.18, 0.3, w * 0.24, floorY + h * 0.64 - winH * 0.52, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(winW + 0.3, 0.2, 0.3, w * 0.24, floorY + h * 0.64 + winH * 0.52, d * 0.5 + 0.08, mats.wood, 0, 2);
  // Side slit window
  addBox(0.2, 0.78, 0.68, w * 0.5 + 0.04, floorY + h * 0.68, -d * 0.16, mats.dark, 0, 2);

  // 5. Archetype-specific secondary volumes — EVERY annex, forecourt & stair independently 4-corner grounded!
  if (kind === 1 || kind === 4) {
    const aw = w * 0.52;
    const ad = d * 0.56;
    const ah = h * 0.74;
    const ax = w * 0.56;
    const az = -d * 0.2;
    let aMin = getH(...toWorld(ax, az));
    for (const sx of [-aw * 0.52, aw * 0.52]) {
      for (const sz of [-ad * 0.52, ad * 0.52]) {
        const cy = getH(...toWorld(ax + sx, az + sz));
        if (cy < aMin) aMin = cy;
      }
    }
    const aBot = Math.min(baseBottomY, aMin - 3.0);
    const aPodH = Math.max(3.8, floorY - aBot);
    addBox(aw + 0.35, aPodH, ad + 0.35, ax, aBot + aPodH * 0.5, az, mats.basement, 0, 5.5);
    addBox(aw, ah, ad, ax, floorY + 0.22 + ah * 0.5, az, mats.wallAlt, 0, 5);
    addBox(aw + 0.2, 0.45, ad + 0.2, ax, floorY + 0.22 + ah + 0.15, az, mats.trim, 0, 4);
  } else if (kind === 2) {
    // Stepped 2-story upper tower room (traditional Levantine roof chamber / aliyah!)
    const tw = w * 0.54;
    const td = d * 0.54;
    const th = Math.max(2.3, h * 0.62);
    addBox(tw, th, td, -w * 0.18, roofY + 0.2 + th * 0.5, -d * 0.18, mats.wallAlt, 0, 5);
    addBox(tw + 0.24, 0.42, td + 0.24, -w * 0.18, roofY + 0.2 + th + 0.18, -d * 0.18, mats.trim, 0, 4);
    addBox(0.68, 1.45, 0.2, -w * 0.18, roofY + 0.92, -d * 0.18 + td * 0.5 + 0.04, mats.dark, 0, 2);
  } else if (kind === 3) {
    // Open-entrance compact forecourt compound pad (never sealed, never intrudes into streets!)
    const cw = w * 0.92;
    const cd = Math.min(d * 0.38, 3.2);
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
    const wTop = floorY + 1.3;
    const wH = Math.max(1.8, wTop - cBot);
    // Split front wall around a 1.8m wide open entrance gap!
    const segW = Math.max(0.8, (cw - 1.8) * 0.5);
    addBox(segW, wH, 0.52, -(cw - segW) * 0.5, cBot + wH * 0.5, cz + cd * 0.5 - 0.25, mats.basement, 0, 4);
    addBox(segW, wH, 0.52, (cw - segW) * 0.5, cBot + wH * 0.5, cz + cd * 0.5 - 0.25, mats.basement, 0, 4);
    addBox(0.52, wH, cd, -cw * 0.5 + 0.25, cBot + wH * 0.5, cz, mats.basement, 0, 4);
    addBox(0.52, wH, cd, cw * 0.5 - 0.25, cBot + wH * 0.5, cz, mats.basement, 0, 4);
  }

  // Exterior stone staircase along side wall grounded cleanly down to sampled terrain
  if (kind === 0 || kind === 2 || kind === 5) {
    const steps = 4;
    for (let s = 0; s < steps; s += 1) {
      const sz = -d * 0.35 + (s / steps) * d * 0.68;
      const sx = -w * 0.5 - 0.48;
      const sg = getH(...toWorld(sx - 0.42, sz)) - 2.6;
      const sTop = floorY + ((s + 1) / steps) * (h + 0.2);
      const sH = Math.max(2.0, sTop - sg);
      addBox(0.9, sH, d * 0.24, sx, sg + sH * 0.5, sz, mats.trim, 0, 3);
    }
  }

  // Wooden roof pergola beam frame (~40% of compounds)
  if (kind === 0 || kind === 3 || kind === 4) {
    const pw = w * 0.58;
    const pd = d * 0.46;
    const px = w * 0.14;
    const py = roofY + 1.95;
    for (const sx of [-pw * 0.44, pw * 0.44]) {
      for (const sz of [-pd * 0.44, pd * 0.44]) {
        addBox(0.18, 1.95, 0.18, px + sx, roofY + 0.98, sz, mats.wood, 0, 2);
      }
    }
    addBox(pw, 0.16, pd, px, py, 0, mats.wood, 0, 3);
  }

  // Tiny clay storage jars near doorway if provided
  if (mats.jar && (kind === 1 || kind === 3 || kind === 5)) {
    addBox(0.45, 0.85, 0.45, doorX + 1.45, floorY + 0.6, d * 0.5 + 0.55, mats.jar, 0.2, 2);
  }

  return { x, z, w, d, rot, minCornerY: minY, baseBottomY };
}

/**
 * Continuous terrain-hugging stepped stone spine / alley (recursive subdivision <= 0.35m rise & <= 4m len,
 * 4-corner terrain sampling so zero uphill treads get buried and zero downhill edges float!).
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
 * Populates a walled ancient city with stepped streets, clustered AA hillside compounds
 * (strictly INSIDE `wallPoly` & `>= clearanceM` from `wallPath`!), and courtyard trees.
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
    houseSpacingM = 13.5,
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

  // 2. Street-aligned dense compound clusters + shared terrace pads (reads like a real ancient city!)
  const placed: PlacedHouseRecord[] = [];
  const tryPlace = (x: number, z: number, w: number, d: number, rot: number, minSpace: number): boolean => {
    const rad = Math.hypot(w, d) * 0.55;
    if (!insideOk(x, z, clearanceM + rad * 0.45)) return false;
    if (nearStreet(x, z, 4.6)) return false;
    if (placed.some((p) => Math.hypot(x - p.x, z - p.z) < minSpace)) return false;
    const h = 3.6 + rng() * 3.0;
    placed.push(
      addHillsideCompoundHouse(group, batcher, {
        x,
        z,
        w,
        d,
        h,
        rot,
        archetype: placed.length + Math.floor(rng() * 3),
        getH,
        mats,
      }),
    );
    return true;
  };

  // Stage A: Allocate street-lining quota PROPORTIONALLY by street length across ALL streets (shuffled lots!)
  // Houses on BOTH sides face inward toward the street (`atan2(-nx*side, -nz*side)`).
  const stageACap = Math.floor(targetHouses * 0.68);
  const streetLengths = streetPaths.map((sp) => {
    let sum = 0;
    for (let i = 0; i < sp.length - 1; i += 1) {
      sum += Math.hypot(sp[i + 1][0] - sp[i][0], sp[i + 1][1] - sp[i][1]);
    }
    return sum;
  });
  const totalStreetLen = Math.max(1, streetLengths.reduce((a, b) => a + b, 0));

  streetPaths.forEach((sp, sIdx) => {
    const quota = Math.max(4, Math.round((streetLengths[sIdx] / totalStreetLen) * stageACap));
    const candidates: Array<{ cx: number; cz: number; rot: number; side: number }> = [];
    for (let i = 0; i < sp.length - 1; i += 1) {
      const [x0, z0] = sp[i];
      const [x1, z1] = sp[i + 1];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      if (segLen < 10) continue;
      const dx = (x1 - x0) / segLen;
      const dz = (z1 - z0) / segLen;
      const nx = -dz;
      const nz = dx;
      for (let dist = 9; dist < segLen - 6; dist += 11.5) {
        const bx = x0 + dx * dist;
        const bz = z0 + dz * dist;
        for (const side of [-1, 1]) {
          const off = 9.4 + rng() * 1.8;
          const cx = bx + nx * side * off;
          const cz = bz + nz * side * off;
          // Three.js +Z facade faces street when rotation.y = atan2(-nx*side, -nz*side)!
          const rot = Math.atan2(-nx * side, -nz * side) + (rng() - 0.5) * 0.14;
          candidates.push({ cx, cz, rot, side });
        }
      }
    }
    // Fisher-Yates shuffle so every street populates evenly from end to end (no starving cross-lanes!)
    for (let k = candidates.length - 1; k > 0; k -= 1) {
      const j = Math.floor(rng() * (k + 1));
      const tmp = candidates[k];
      candidates[k] = candidates[j];
      candidates[j] = tmp;
    }
    let builtHere = 0;
    for (const c of candidates) {
      if (builtHere >= quota || placed.length >= targetHouses) break;
      const w = 6.6 + rng() * 4.0;
      const d = 5.8 + rng() * 3.4;
      if (tryPlace(c.cx, c.cz, w, d, c.rot, Math.max(8.0, houseSpacingM * 0.78))) {
        builtHere += 1;
        // 4-corner grounded terrace apron (ZERO downhill floating or pale jutting edges!)
        const aW = w + 4.2;
        const aD = d + 3.6;
        const aCos = Math.cos(c.rot);
        const aSin = Math.sin(c.rot);
        let aMin = getH(c.cx, c.cz);
        let aMax = aMin;
        for (const sx of [-aW * 0.5, aW * 0.5]) {
          for (const sz of [-aD * 0.5, aD * 0.5]) {
            const cy = getH(c.cx + sx * aCos + sz * aSin, c.cz - sx * aSin + sz * aCos);
            if (cy < aMin) aMin = cy;
            if (cy > aMax) aMax = cy;
          }
        }
        const aBot = aMin - 2.8;
        const aTop = Math.min(aMax + 0.08, (aMin + aMax) * 0.5 + 0.2);
        const aH = Math.max(2.6, aTop - aBot);
        batcher.add(group, createWorldScaledBoxGeometry(aW, aH, aD, 5.5), c.cx, aBot + aH * 0.5, c.cz, paveMat, c.rot);
      }
    }
  });

  // Stage B: Fill inner neighborhood blocks with tighter clustered compounds
  for (let tries = 0; tries < targetHouses * 18 && placed.length < targetHouses; tries += 1) {
    const x = bounds.minX + rng() * (bounds.maxX - bounds.minX);
    const z = bounds.minZ + rng() * (bounds.maxZ - bounds.minZ);
    const w = 6.6 + rng() * 4.8;
    const d = 6.0 + rng() * 4.0;
    const rot = (rng() - 0.5) * 0.45;
    if (tryPlace(x, z, w, d, rot, houseSpacingM)) {
      // Optional paired neighbor house sharing a tight courtyard cluster
      if (placed.length < targetHouses && rng() < 0.65) {
        const nxOff = (rng() < 0.5 ? -1 : 1) * (w * 0.85 + 2.0);
        const nzOff = (rng() - 0.5) * 4.0;
        tryPlace(x + nxOff, z + nzOff, 6.0 + rng() * 3.6, 5.6 + rng() * 3.2, rot, 8.0);
      }
    }
  }

  // 3. Interior courtyard olive & cypress trees filling gaps between compounds
  const olives: Array<[number, number, number]> = [];
  const cypress: Array<[number, number, number]> = [];
  for (let tries = 0; tries < treeCount * 16 && olives.length + cypress.length < treeCount; tries += 1) {
    const tx = bounds.minX + rng() * (bounds.maxX - bounds.minX);
    const tz = bounds.minZ + rng() * (bounds.maxZ - bounds.minZ);
    if (!insideOk(tx, tz, 6.5)) continue;
    if (nearStreet(tx, tz, 3.8)) continue;
    if (placed.some((p) => Math.hypot(tx - p.x, tz - p.z) < 7.2)) continue;
    const sc = 0.68 + rng() * 0.52;
    if ((olives.length + cypress.length) % 4 === 0) cypress.push([tx, tz, sc]);
    else olives.push([tx, tz, sc]);
  }
  if (olives.length > 0) addTreeGroves(group, olives, getH, 'olive');
  if (cypress.length > 0) addTreeGroves(group, cypress, getH, 'cypress');

  return placed;
}
