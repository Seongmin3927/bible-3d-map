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
  const floorY = maxY + 0.25;
  const podH = Math.max(3.8, floorY - baseBottomY);
  const kind = ((archetype % 6) + 6) % 6;

  // 1. Darker rough-stone retaining basement podium + crisp projecting cornice band
  addBox(w + 0.65, podH, d + 0.65, 0, baseBottomY + podH * 0.5, 0, mats.basement, 0, 5.5);
  addBox(w + 1.0, 0.36, d + 1.0, 0, floorY + 0.08, 0, mats.trim, 0, 4);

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

  // 5. Archetype-specific secondary volumes (L-wing, 2nd story, courtyard, stairs, pergola!)
  if (kind === 1 || kind === 4) {
    // L-shaped annex wing resting cleanly on matching basement podium
    const aw = w * 0.52;
    const ad = d * 0.56;
    const ah = h * 0.74;
    const ax = w * 0.56;
    const az = -d * 0.2;
    addBox(aw + 0.35, podH, ad + 0.35, ax, baseBottomY + podH * 0.5, az, mats.basement, 0, 5.5);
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
    // Low dry-stone forecourt compound wall
    const cw = w * 0.92;
    const cd = d * 0.48;
    const cz = d * 0.5 + cd * 0.5 + 0.15;
    addBox(cw, 1.9, 0.55, 0, floorY + 0.4, cz + cd * 0.5 - 0.25, mats.basement, 0, 4);
    addBox(0.55, 1.9, cd, -cw * 0.5 + 0.25, floorY + 0.4, cz, mats.basement, 0, 4);
    addBox(0.55, 1.9, cd, cw * 0.5 - 0.25, floorY + 0.4, cz, mats.basement, 0, 4);
  }

  // Exterior stone staircase along side wall (~45% of compounds)
  if (kind === 0 || kind === 2 || kind === 5) {
    const steps = 4;
    for (let s = 0; s < steps; s += 1) {
      const sh = ((s + 1) / steps) * (h + 0.2);
      addBox(0.85, sh, d * 0.22, -w * 0.5 - 0.48, floorY + sh * 0.5, -d * 0.35 + (s / steps) * d * 0.68, mats.trim, 0, 3);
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
 * Continuous terrain-hugging stepped stone spine / alley (short <= 6m overlapping treads + curbs).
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
  for (let i = 0; i < waypoints.length - 1; i += 1) {
    const [x0, z0] = waypoints[i];
    const [x1, z1] = waypoints[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(2, Math.ceil(len / 5.5));
    const dx = x1 - x0;
    const dz = z1 - z0;
    const ang = -Math.atan2(dz, dx);
    const nx = -dz / len;
    const nz = dx / len;
    const treadLen = len / steps + 0.9;

    for (let s = 0; s < steps; s += 1) {
      const t = (s + 0.5) / steps;
      const sx = x0 + dx * t;
      const sz = z0 + dz * t;
      const minG = Math.min(
        getH(sx, sz),
        getH(sx + nx * widthM * 0.5, sz + nz * widthM * 0.5),
        getH(sx - nx * widthM * 0.5, sz - nz * widthM * 0.5),
      );
      const maxG = Math.max(
        getH(sx, sz),
        getH(sx + nx * widthM * 0.5, sz + nz * widthM * 0.5),
        getH(sx - nx * widthM * 0.5, sz - nz * widthM * 0.5),
      );
      const h = Math.max(2.0, maxG - minG + 1.8);
      batcher.add(
        group,
        createWorldScaledBoxGeometry(treadLen, h, widthM, 4.5),
        sx,
        maxG + 0.28 - h * 0.5,
        sz,
        paveMat,
        ang,
      );
      // Low flanking retaining curb lips
      for (const side of [-1, 1]) {
        batcher.add(
          group,
          createWorldScaledBoxGeometry(treadLen, 0.55, 0.55, 3),
          sx + nx * side * (widthM * 0.5 + 0.15),
          maxG + 0.48,
          sz + nz * side * (widthM * 0.5 + 0.15),
          curbMat,
          ang,
        );
      }
    }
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

  // 2. Scatter clustered multi-volume compounds strictly inside walls
  const placed: PlacedHouseRecord[] = [];
  for (let tries = 0; tries < targetHouses * 14 && placed.length < targetHouses; tries += 1) {
    const x = bounds.minX + rng() * (bounds.maxX - bounds.minX);
    const z = bounds.minZ + rng() * (bounds.maxZ - bounds.minZ);
    const w = 6.8 + rng() * 5.2;
    const d = 6.2 + rng() * 4.4;
    const rad = Math.hypot(w, d) * 0.55;
    if (!insideOk(x, z, clearanceM + rad * 0.45)) continue;
    if (nearStreet(x, z, 5.2)) continue;
    if (placed.some((p) => Math.hypot(x - p.x, z - p.z) < houseSpacingM)) continue;
    const h = 3.6 + rng() * 3.2;
    const rot = (rng() - 0.5) * 0.52;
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
