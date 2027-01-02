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
  /** Emitted pad height above minCornerY (0 when no pad emitted). */
  rawPadExposedM: number;
  /** True un-clamped terrain slope across the pad/footprint corners (maxY - minY). */
  unclampedSlopeM: number;
  detail: 'hero' | 'compact' | 'lot';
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
  dome?: THREE.Material;
  terracotta?: THREE.Material;
  awning?: THREE.Material;
}

export interface HillsideHouseOpts {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rot: number;
  archetype: number; // 0..5
  detail?: 'hero' | 'compact' | 'lot';
  style?: 'iron-age' | 'herodian';
  padTopY?: number;
  padExposedM?: number;
  rawPadExposedM?: number;
  getH: (x: number, z: number) => number;
  mats: HillsideHouseMaterials;
  /** Optional Herodian rooftop dome matrices collector (rendered in 1 InstancedMesh). */
  domeMatrices?: THREE.Matrix4[];
}

export interface AlleyNetworkOptions {
  gridAngle?: number;
  rowSpacingM?: number;
  crossSpacingM?: number;
  wallClearanceM?: number;
  streetClearanceM?: number;
}

/**
 * Generates a contour-aligned secondary pedestrian alley network clipped strictly inside
 * `wallPoly` and clear of `exclusions` so ground mask & lot subdivision share exact geometry.
 */
export function generateAlleyNetwork(
  wallPoly: ReadonlyArray<[number, number]>,
  wallPath: ReadonlyArray<[number, number]>,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  streetPaths: ReadonlyArray<ReadonlyArray<[number, number]>>,
  exclusions: ReadonlyArray<{ x: number; z: number; radiusM: number }> = [],
  opts: AlleyNetworkOptions = {},
): Array<Array<[number, number]>> {
  const angle = opts.gridAngle ?? 0;
  const rowStep = opts.rowSpacingM ?? 23.0;
  const crossStep = opts.crossSpacingM ?? 54.0;
  const wallClr = opts.wallClearanceM ?? 9.0;
  const streetClr = opts.streetClearanceM ?? 4.0;
  const sampleStep = 10.0;

  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const toWorld = (lx: number, lz: number): [number, number] => [
    cx + lx * cos + lz * sin,
    cz - lx * sin + lz * cos,
  ];
  const halfDiag = Math.hypot(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) * 0.55;
  const validPt = (wx: number, wz: number) =>
    isPointInsidePolygon(wx, wz, wallPoly) &&
    minDistToPolyline(wx, wz, wallPath) >= wallClr &&
    exclusions.every((ex) => Math.hypot(wx - ex.x, wz - ex.z) >= ex.radiusM) &&
    streetPaths.every((sp) => minDistToPolyline(wx, wz, sp) >= streetClr);

  const alleys: Array<Array<[number, number]>> = [];

  const emitLine = (isCross: boolean, coord: number) => {
    let seg: Array<[number, number]> = [];
    for (let s = -halfDiag; s <= halfDiag; s += sampleStep) {
      const [wx, wz] = isCross ? toWorld(coord, s) : toWorld(s, coord);
      if (validPt(wx, wz)) {
        seg.push([wx, wz]);
      } else {
        if (seg.length >= 2) alleys.push(seg);
        seg = [];
      }
    }
    if (seg.length >= 2) alleys.push(seg);
  };

  for (let lz = -halfDiag; lz <= halfDiag; lz += rowStep) {
    emitLine(false, lz);
  }
  for (let lx = -halfDiag; lx <= halfDiag; lx += crossStep) {
    emitLine(true, lx);
  }
  return alleys;
}

/**
 * Generates a crisp high-resolution RGBA trodden-earth urban ground & worn alley cobble mask
 * fitted tightly to the padded city bounding box (`size = 256` default: ~0.75–1.7m David, ~0.84–2.6m Solomon,
 * ~2.4–3.3m Hezekiah, ~0.94–4.0m Nehemiah, ~4.5m Herod).
 * Bounds are stored in `tex.userData.bounds = new THREE.Vector4(bbMinX, bbMinZ, bbMaxX, bbMaxZ)`.
 * - Channel R: compacted courtyard soil inside city walls (excluding temples/pools)
 * - Channel G: crisp worn stone primary streets (`halfW=7.5m`), secondary alleys (`halfW=4.8m`),
 *   and optional extra footpaths (e.g., Kidron trail).
 */
export function createUrbanGroundMaskTexture(
  wallPoly: ReadonlyArray<[number, number]>,
  streetPaths: ReadonlyArray<ReadonlyArray<[number, number]>>,
  exclusions: ReadonlyArray<{ x: number; z: number; radiusM: number }> = [],
  size = 256,
  secondaryAlleyPaths: ReadonlyArray<ReadonlyArray<[number, number]>> = [],
  extraDirtPaths: ReadonlyArray<ReadonlyArray<[number, number]>> = [],
): THREE.DataTexture {
  const rBuf = new Float32Array(size * size);
  const gBuf = new Float32Array(size * size);

  let bbMinX = Infinity;
  let bbMaxX = -Infinity;
  let bbMinZ = Infinity;
  let bbMaxZ = -Infinity;
  for (const [px, pz] of wallPoly) {
    if (px < bbMinX) bbMinX = px;
    if (px > bbMaxX) bbMaxX = px;
    if (pz < bbMinZ) bbMinZ = pz;
    if (pz > bbMaxZ) bbMaxZ = pz;
  }
  for (const dp of extraDirtPaths) {
    for (const [px, pz] of dp) {
      if (px < bbMinX) bbMinX = px;
      if (px > bbMaxX) bbMaxX = px;
      if (pz < bbMinZ) bbMinZ = pz;
      if (pz > bbMaxZ) bbMaxZ = pz;
    }
  }
  bbMinX -= 32;
  bbMaxX += 32;
  bbMinZ -= 32;
  bbMaxZ += 32;
  if (bbMaxX - bbMinX < 120) {
    const cx = (bbMinX + bbMaxX) * 0.5;
    bbMinX = cx - 60;
    bbMaxX = cx + 60;
  }
  if (bbMaxZ - bbMinZ < 120) {
    const cz = (bbMinZ + bbMaxZ) * 0.5;
    bbMinZ = cz - 60;
    bbMaxZ = cz + 60;
  }
  const spanX = bbMaxX - bbMinX;
  const spanZ = bbMaxZ - bbMinZ;
  const ix0 = 0;
  const ix1 = size - 1;
  const iz0 = 0;
  const iz1 = size - 1;

  // Precompute polyline bounding boxes for fast distance rejection
  const makeBoxes = (paths: ReadonlyArray<ReadonlyArray<[number, number]>>, pad: number) =>
    paths.map((p) => {
      let x0 = Infinity;
      let x1 = -Infinity;
      let z0 = Infinity;
      let z1 = -Infinity;
      for (const [x, z] of p) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (z < z0) z0 = z;
        if (z > z1) z1 = z;
      }
      return { p, x0: x0 - pad, x1: x1 + pad, z0: z0 - pad, z1: z1 + pad };
    });

  const streetBoxes = makeBoxes(streetPaths, 8.5);
  const alleyBoxes = makeBoxes(secondaryAlleyPaths, 5.5);
  const dirtBoxes = makeBoxes(extraDirtPaths, 5.0);

  for (let iz = iz0; iz <= iz1; iz += 1) {
    const wz = bbMinZ + ((iz + 0.5) / size) * spanZ;
    for (let ix = ix0; ix <= ix1; ix += 1) {
      const wx = bbMinX + ((ix + 0.5) / size) * spanX;
      const idx = iz * size + ix;

      const inside = isPointInsidePolygon(wx, wz, wallPoly);
      if (inside) {
        const excluded = exclusions.some((ex) => Math.hypot(wx - ex.x, wz - ex.z) < ex.radiusM * 0.78);
        if (!excluded) {
          rBuf[idx] = 1.0;
        }
      }

      if (rBuf[idx] > 0) {
        let laneVal = 0;
        for (const sb of streetBoxes) {
          if (wx < sb.x0 || wx > sb.x1 || wz < sb.z0 || wz > sb.z1) continue;
          const d = minDistToPolyline(wx, wz, sb.p);
          if (d < 7.8) laneVal = Math.max(laneVal, 1.0 - d / 7.8);
        }
        if (laneVal < 0.85) {
          for (const ab of alleyBoxes) {
            if (wx < ab.x0 || wx > ab.x1 || wz < ab.z0 || wz > ab.z1) continue;
            const d = minDistToPolyline(wx, wz, ab.p);
            if (d < 4.9) laneVal = Math.max(laneVal, (1.0 - d / 4.9) * 0.82);
          }
        }
        gBuf[idx] = laneVal;
      }

      // Soft worn-earth external footpaths (e.g., Kidron trail) blend cleanly into terrain
      for (const db of dirtBoxes) {
        if (wx < db.x0 || wx > db.x1 || wz < db.z0 || wz > db.z1) continue;
        const d = minDistToPolyline(wx, wz, db.p);
        if (d < 3.4) {
          gBuf[idx] = Math.max(gBuf[idx], (1.0 - d / 3.4) * 0.52);
        }
      }
    }
  }

  // 1 gentle 3×3 blur pass ONLY to feather wall border while keeping alleys crisp!
  const tmp = new Float32Array(size * size);
  for (let iz = 1; iz <= size - 2; iz += 1) {
    for (let ix = 1; ix <= size - 2; ix += 1) {
      let sr = 0;
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          sr += rBuf[(iz + dz) * size + (ix + dx)];
        }
      }
      tmp[iz * size + ix] = sr / 9;
    }
  }
  for (let iz = 1; iz <= size - 2; iz += 1) {
    for (let ix = 1; ix <= size - 2; ix += 1) {
      rBuf[iz * size + ix] = tmp[iz * size + ix];
    }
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
  tex.userData.bounds = new THREE.Vector4(bbMinX, bbMinZ, bbMaxX, bbMaxZ);
  tex.needsUpdate = true;
  return tex;
}

/**
 * AA Hillside Compound House Kit v5 (M27.5 Loop #6):
 *  - Anchors door sill RIGHT at front grade (`floorY = max(doorGroundY + 0.14, padTopY + 0.10)`)
 *    NEVER lifts downhill doors up to mid-slope! Back wall rises cleanly above uphill grade.
 *  - Emits grounded threshold step(s) on ALL 3 detail tiers (`hero`, `compact`, `lot`).
 *  - Places warm mud-plaster `mats.roof` slab cleanly ABOVE cornice trim on ALL 3 detail tiers
 *    (ZERO wall-cobble roofs!).
 *  - Uses `createWorldScaledBoxGeometry` through `StaticBoxBatcher` on ALL tiers (ZERO stretched unit boxes!).
 */
export function addHillsideCompoundHouse(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  opts: HillsideHouseOpts,
): PlacedHouseRecord {
  const {
    x,
    z,
    w,
    d,
    h,
    rot,
    archetype,
    detail = 'hero',
    style = 'iron-age',
    getH,
    mats,
    domeMatrices,
  } = opts;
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
    omitBottom = false,
  ) => {
    const [wx, wz] = toWorld(lx, lz);
    batcher.add(group, createWorldScaledBoxGeometry(bw, bh, bd, tileM, omitBottom), wx, y, wz, mat, rot + localRot);
  };

  let minY = getH(x, z);
  let maxY = minY;
  for (const sx of [-w * 0.52, w * 0.52]) {
    for (const sz of [-d * 0.52, d * 0.52]) {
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
  const rawPadExposedM = opts.rawPadExposedM ?? 0;

  const baseBottomY = minY - 3.6;
  // Front-grade anchored sill: keeps downhill doors right at street level (never hanging!)
  const effectiveDoorGround = Math.max(doorGroundY, padTopY);
  const floorY = effectiveDoorGround + 0.14;
  const doorSillY = floorY + 0.16;
  const kind = ((archetype % 6) + 6) % 6;
  const bodyMat = kind % 2 === 0 ? mats.wall : mats.wallAlt;
  const roofY = Math.max(doorSillY + h, maxY + 2.5);

  const emitDoorSteps = (doorW: number, omitBottom = false) => {
    const rise = doorSillY - doorGroundY;
    const stepBot = Math.min(doorGroundY - 0.55, doorSillY - 0.65);
    if (rise > 0.48) {
      // 2-step grounded threshold flight
      const midY = (doorSillY + doorGroundY) * 0.5;
      addBox(doorW + 0.65, Math.max(0.35, doorSillY - stepBot), 0.55, doorX, (doorSillY + stepBot) * 0.5, d * 0.5 + 0.28, mats.trim, 0, 3, omitBottom);
      addBox(doorW + 0.75, Math.max(0.35, midY - stepBot), 0.62, doorX, (midY + stepBot) * 0.5, d * 0.5 + 0.72, mats.trim, 0, 3, omitBottom);
    } else {
      const sH = Math.max(0.35, doorSillY - stepBot);
      addBox(doorW + 0.65, sH, 0.76, doorX, stepBot + sH * 0.5, d * 0.5 + 0.36, mats.trim, 0, 3, omitBottom);
    }
  };

  const emitRoofAndTrim = () => {
    // Cornice band sits BELOW rooftop; warm mud-plaster roof slab ALWAYS caps the top (zero cobbled roofs!)
    addBox(w + 0.22, 0.36, d + 0.22, 0, roofY - 0.12, 0, mats.trim, 0, 4.5);
    addBox(w - 0.18, 0.26, d - 0.18, 0, roofY + 0.16, 0, mats.roof, 0, 5.2);
  };

  const maybeEmitHerodianDome = (chanceRoll: number) => {
    if (style !== 'herodian' || !domeMatrices || chanceRoll > 0.2) return;
    const rad = Math.min(w, d) * 0.34;
    const dummy = new THREE.Object3D();
    dummy.position.set(x, roofY + 0.24, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(rad, rad * 0.6, rad);
    dummy.updateMatrix();
    domeMatrices.push(dummy.matrix.clone());
  };

  if (detail === 'lot') {
    const doorH = Math.min(2.1, Math.max(1.75, h * 0.58));
    if (kind === 0) {
      // L-shaped 2-mass Mediterranean compound (breaks rectangular cube monotony!)
      const mainW = w * 0.62;
      const wingW = w * 0.46;
      const wingD = d * 0.58;
      const mainH = Math.max(4.0, roofY - baseBottomY);
      const wingTopY = Math.max(doorSillY + h * 0.70, maxY + 2.0);
      const wingH = Math.max(3.4, wingTopY - baseBottomY);
      addBox(mainW, mainH, d, -w * 0.19, baseBottomY + mainH * 0.5, 0, bodyMat, 0, 5.2, true);
      addBox(mainW + 0.16, 0.34, d + 0.16, -w * 0.19, roofY + 0.12, 0, mats.roof, 0, 5.2, true);
      addBox(wingW, wingH, wingD, w * 0.27, baseBottomY + wingH * 0.5, -d * 0.21, mats.wallAlt, 0, 5.2, true);
      addBox(wingW + 0.16, 0.32, wingD + 0.16, w * 0.27, wingTopY + 0.12, -d * 0.21, mats.roof, 0, 5.2, true);
      addBox(1.1, doorH, 0.22, -w * 0.19, doorSillY + doorH * 0.5, d * 0.5 + 0.04, mats.dark, 0, 2, true);
      emitDoorSteps(1.1, true);
    } else if (kind === 3) {
      // Stepped twin-tier block (low front veranda + taller rear living volume!)
      const frontD = d * 0.44;
      const rearD = d * 0.62;
      const frontTopY = Math.max(doorSillY + h * 0.72, maxY + 1.9);
      const rearTopY = Math.max(doorSillY + h * 1.12, maxY + 3.0);
      const fH = Math.max(3.4, frontTopY - baseBottomY);
      const rH = Math.max(4.4, rearTopY - baseBottomY);
      addBox(w, fH, frontD, 0, baseBottomY + fH * 0.5, d * 0.28, mats.wallAlt, 0, 5.2, true);
      addBox(w + 0.14, 0.32, frontD + 0.14, 0, frontTopY + 0.12, d * 0.28, mats.roof, 0, 5.2, true);
      addBox(w, rH, rearD, 0, baseBottomY + rH * 0.5, -d * 0.19, bodyMat, 0, 5.2, true);
      addBox(w + 0.16, 0.34, rearD + 0.16, 0, rearTopY + 0.12, -d * 0.19, mats.roof, 0, 5.2, true);
      addBox(1.1, doorH, 0.22, doorX, doorSillY + doorH * 0.5, d * 0.5 + 0.04, mats.dark, 0, 2, true);
      emitDoorSteps(1.1, true);
    } else {
      const totalH = Math.max(4.0, roofY - baseBottomY);
      addBox(w, totalH, d, 0, baseBottomY + totalH * 0.5, 0, bodyMat, 0, 5.2, true);
      addBox(w + 0.16, 0.34, d + 0.16, 0, roofY + 0.12, 0, mats.roof, 0, 5.2, true);
      addBox(1.1, doorH, 0.22, doorX, doorSillY + doorH * 0.5, d * 0.5 + 0.04, mats.dark, 0, 2, true);
      emitDoorSteps(1.1, true);
      if (style === 'herodian' && kind === 5 && mats.terracotta) {
        addBox(w * 0.9, 0.55, d * 0.9, 0, roofY + 0.54, 0, mats.terracotta, 0, 5.0, true);
      } else if (kind === 5) {
        // BC era high parapet + rear roof wing
        addBox(w + 0.18, 0.65, 0.42, 0, roofY + 0.5, d * 0.5 - 0.18, mats.trim, 0, 4, true);
        addBox(w * 0.44, Math.max(1.6, h * 0.38), d * 0.44, -w * 0.2, roofY + Math.max(0.8, h * 0.19) + 0.2, -d * 0.2, mats.wallAlt, 0, 5, true);
      } else if (style === 'herodian' && kind === 2 && domeMatrices) {
        maybeEmitHerodianDome(0.1);
      } else if (kind === 2) {
        // 3-sided walled rooftop terrace parapet (BC eras)
        addBox(w + 0.16, 0.65, 0.36, 0, roofY + 0.5, d * 0.5 - 0.16, mats.trim, 0, 4, true);
        addBox(0.36, 0.65, d, w * 0.5 - 0.16, roofY + 0.5, 0, mats.trim, 0, 4, true);
        addBox(0.36, 0.65, d, -w * 0.5 + 0.16, roofY + 0.5, 0, mats.trim, 0, 4, true);
      } else if (kind === 1) {
        // Offset rooftop stairhouse / upper chamber breaking silhouette flatness
        const tw = w * 0.48;
        const td = d * 0.46;
        const th = Math.max(1.7, h * 0.42);
        addBox(tw, th, td, w * 0.16, roofY + 0.2 + th * 0.5, -d * 0.16, mats.wallAlt, 0, 5, true);
        addBox(tw + 0.16, 0.26, td + 0.16, w * 0.16, roofY + 0.2 + th + 0.1, -d * 0.16, mats.roof, 0, 5, true);
      } else if (kind === 4 && mats.awning) {
        // Grounded rooftop awning keeping underside face (`omitBottom = false`) so visible from below!
        addBox(w * 0.56, 0.14, d * 0.46, -w * 0.08, roofY + 1.75, 0, mats.awning, 0, 3, false);
        addBox(0.16, 1.65, 0.16, -w * 0.08 - w * 0.24, roofY + 0.92, d * 0.18, mats.wood, 0, 2, true);
        addBox(0.16, 1.65, 0.16, -w * 0.08 + w * 0.24, roofY + 0.92, -d * 0.18, mats.wood, 0, 2, true);
      }
    }
    return {
      x,
      z,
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
      rawPadExposedM,
      unclampedSlopeM: maxY - minY,
      detail,
    };
  }

  if (detail === 'compact') {
    const totalH = Math.max(4.0, roofY - baseBottomY);
    addBox(w, totalH, d, 0, baseBottomY + totalH * 0.5, 0, bodyMat, 0, 5.2, true);
    if (floorY - minY > 1.8) {
      const skH = Math.max(1.8, Math.min(floorY - 0.15 - baseBottomY, totalH * 0.44));
      addBox(w + 0.34, skH, d + 0.34, 0, baseBottomY + skH * 0.5, 0, mats.basement, 0, 5.5, true);
    }
    emitRoofAndTrim();
    const doorH = Math.min(2.15, Math.max(1.8, h * 0.6));
    addBox(1.12, doorH, 0.22, doorX, doorSillY + doorH * 0.5, d * 0.5 + 0.04, mats.dark, 0, 2, true);
    emitDoorSteps(1.12, true);
    if (kind === 2 || kind === 5) {
      const tw = w * 0.52;
      const td = d * 0.54;
      const th = Math.max(1.9, h * 0.5);
      addBox(tw, th, td, -w * 0.16, roofY + 0.25 + th * 0.5, -d * 0.16, mats.wallAlt, 0, 5, true);
      addBox(tw + 0.2, 0.26, td + 0.2, -w * 0.16, roofY + 0.25 + th + 0.12, -d * 0.16, mats.roof, 0, 5, true);
    } else if (style === 'herodian' && kind === 3 && domeMatrices) {
      maybeEmitHerodianDome(0.1);
    } else if (style === 'herodian' && kind === 4 && mats.awning) {
      addBox(w * 0.66, 0.14, d * 0.58, 0.1 * w, roofY + 1.9, 0, mats.awning, 0, 3, false);
      addBox(0.18, 1.75, 0.18, 0.1 * w - w * 0.28, roofY + 1.0, d * 0.24, mats.wood, 0, 2, true);
      addBox(0.18, 1.75, 0.18, 0.1 * w + w * 0.28, roofY + 1.0, -d * 0.24, mats.wood, 0, 2, true);
    } else {
      addBox(0.8, 0.78, 0.2, w * 0.24, doorSillY + Math.min(h * 0.62, roofY - doorSillY - 0.8), d * 0.5 + 0.04, mats.dark, 0, 2, true);
    }
    return {
      x,
      z,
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
      rawPadExposedM,
      unclampedSlopeM: maxY - minY,
      detail,
    };
  }

  // HERO compound: continuous warm wall down to ground + low stepped stone skirt only on steep slopes
  const continuousH = Math.max(4.5, roofY - baseBottomY);
  addBox(w, continuousH, d, 0, baseBottomY + continuousH * 0.5, 0, bodyMat, 0, 5.2);
  if (floorY - minY > 1.8) {
    const skH = Math.max(2.0, floorY - 0.2 - baseBottomY);
    addBox(w + 0.44, skH, d + 0.44, 0, baseBottomY + skH * 0.5, 0, mats.basement, 0, 5.5);
    addBox(w + 0.64, 0.26, d + 0.64, 0, floorY + 0.04, 0, mats.trim, 0, 4);
  }

  // Mud-plaster roof deck framed by crisp parapet walls (NEVER wall-cobble top!)
  addBox(w - 0.35, 0.32, d - 0.35, 0, roofY + 0.16, 0, mats.roof, 0, 5.2);
  addBox(w + 0.24, 0.68, 0.42, 0, roofY + 0.34, d * 0.5 - 0.15, mats.trim, 0, 4);
  addBox(w + 0.24, 0.68, 0.42, 0, roofY + 0.34, -d * 0.5 + 0.15, mats.trim, 0, 4);
  addBox(0.42, 0.68, d + 0.24, w * 0.5 - 0.15, roofY + 0.34, 0, mats.trim, 0, 4);
  addBox(0.42, 0.68, d + 0.24, -w * 0.5 + 0.15, roofY + 0.34, 0, mats.trim, 0, 4);

  const doorH = Math.min(2.35, Math.max(1.9, h * 0.62));
  const doorW = 1.2;
  addBox(doorW, doorH, 0.22, doorX, doorSillY + doorH * 0.5, d * 0.5 + 0.04, mats.dark, 0, 2);
  addBox(doorW + 0.52, 0.28, 0.36, doorX, doorSillY + doorH + 0.14, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(0.22, doorH, 0.32, doorX - doorW * 0.5 - 0.1, doorSillY + doorH * 0.5, d * 0.5 + 0.07, mats.trim, 0, 2);
  addBox(0.22, doorH, 0.32, doorX + doorW * 0.5 + 0.1, doorSillY + doorH * 0.5, d * 0.5 + 0.07, mats.trim, 0, 2);
  emitDoorSteps(doorW);

  const winW = 0.85;
  const winH = 0.82;
  const winY = doorSillY + Math.min(h * 0.62, roofY - doorSillY - 0.9);
  addBox(winW, winH, 0.2, w * 0.24, winY, d * 0.5 + 0.04, mats.dark, 0, 2);
  addBox(winW + 0.3, 0.18, 0.3, w * 0.24, winY - winH * 0.52, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(winW + 0.3, 0.2, 0.3, w * 0.24, winY + winH * 0.52, d * 0.5 + 0.08, mats.wood, 0, 2);
  addBox(0.2, 0.78, 0.68, w * 0.5 + 0.04, winY, -d * 0.16, mats.dark, 0, 2);

  if (kind === 1 || kind === 4) {
    const aw = w * 0.5;
    const ad = d * 0.54;
    const ah = h * 0.72;
    const ax = w * 0.52;
    const az = -d * 0.16;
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
    addBox(aw + 0.2, 0.3, ad + 0.2, ax, doorSillY + ah + 0.08, az, mats.trim, 0, 4);
    addBox(aw - 0.15, 0.24, ad - 0.15, ax, doorSillY + ah + 0.28, az, mats.roof, 0, 5);
  } else if (kind === 2) {
    const tw = w * 0.54;
    const td = d * 0.54;
    const th = Math.max(2.3, h * 0.58);
    addBox(tw, th, td, -w * 0.18, roofY + 0.22 + th * 0.5, -d * 0.18, mats.wallAlt, 0, 5);
    addBox(tw + 0.24, 0.32, td + 0.24, -w * 0.18, roofY + 0.22 + th + 0.08, -d * 0.18, mats.trim, 0, 4);
    addBox(tw - 0.12, 0.22, td - 0.12, -w * 0.18, roofY + 0.22 + th + 0.28, -d * 0.18, mats.roof, 0, 5);
    addBox(0.68, 1.45, 0.2, -w * 0.18, roofY + 0.94, -d * 0.18 + td * 0.5 + 0.04, mats.dark, 0, 2);
  } else if (kind === 3 && style === 'herodian') {
    maybeEmitHerodianDome(0.05);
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
    addBox(pw, 0.16, pd, px, py, 0, mats.awning ?? mats.wood, 0, 3);
  }

  if (mats.jar && (kind === 1 || kind === 3 || kind === 5)) {
    addBox(0.45, 0.85, 0.45, doorX + 1.45, doorSillY + 0.42, d * 0.5 + 0.52, mats.jar, 0.2, 2);
  }

  return {
    x,
    z,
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
    rawPadExposedM,
    unclampedSlopeM: maxY - minY,
    detail,
  };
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
  /** Optional pre-generated secondary lanes (matches `createUrbanGroundMaskTexture`). */
  alleyPaths?: ReadonlyArray<ReadonlyArray<[number, number]>>;
  /** Half-width of primary paved streets (default 2.2m for BC, 4.4m+ for Herod Pilgrimage Road). */
  streetHalfWidthM?: number;
  exclusions?: ReadonlyArray<{ x: number; z: number; radiusM: number }>;
  /** Optional polygon/custom exclusion callback (e.g., Herod Hulda stair buffer). */
  extraExclude?: (x: number, z: number, pad: number) => boolean;
  /** Target total house count across attached street rows + alley-subdivided lots. */
  targetHouses: number;
  /** Maximum detailed `hero`/`compact` houses (remainder use lean batched world-UV `lot` houses!). */
  heroCompactCap?: number;
  /** Optional priority focal centers for district-first alley filling (avoids random bare lanes!). */
  priorityCenters?: ReadonlyArray<[number, number]>;
  treeCount: number;
  clearanceM?: number;
  gridAngle?: number;
  lotWidthRange?: [number, number];
  lotDepthRange?: [number, number];
  heightRange?: [number, number];
  style?: 'iron-age' | 'herodian';
  emitStreets?: boolean;
  emitTrees?: boolean;
  seed: number;
  getH: (x: number, z: number) => number;
  mats: HillsideHouseMaterials;
  paveMat: THREE.Material;
  domeMatrices?: THREE.Matrix4[];
  /** Replaces the flat-roofed Levantine house with a region-specific one (e.g. tiled roofs). */
  houseBuilder?: (group: THREE.Group, batcher: StaticBoxBatcher, opts: HillsideHouseOpts) => PlacedHouseRecord;
}

/**
 * Lane-First → Lot-Subdivision → Party-Wall Attached Urban Fabric Generator v5 (M27.5 Loop #6):
 *  1. Uses/generates a contour-aligned secondary alley network clipped inside city walls.
 *  2. Walks BOTH sides of every primary street AND secondary alley, subdividing frontages into
 *     contiguous party-wall attached lots (`cursor += lotW - 0.15m`) with varied heights & setbacks.
 *  3. Enforces FULL 4-corner rotated footprint clearance against walls, streets, and exclusions
 *     for pads, houses, AND edge-to-edge courtyard walls.
 *  4. Emits ALL houses (`hero`, `compact`, AND lean `lot`) via `StaticBoxBatcher` +
 *     `createWorldScaledBoxGeometry` -> ZERO stretched unit boxes, ZERO cobbled roofs, ZERO extra dc!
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
    streetHalfWidthM = 2.2,
    exclusions = [],
    extraExclude,
    targetHouses,
    heroCompactCap = Math.min(220, Math.round(targetHouses * 0.25)),
    priorityCenters,
    treeCount,
    clearanceM = 10.5,
    gridAngle = 0,
    lotWidthRange = [7.6, 10.2],
    lotDepthRange = [6.8, 9.2],
    heightRange = [3.6, 6.6],
    style = 'iron-age',
    emitStreets = true,
    emitTrees = true,
    seed,
    getH,
    mats,
    paveMat,
    domeMatrices,
    houseBuilder = addHillsideCompoundHouse,
  } = cfg;
  const rng = mulberry32(seed);

  // 1. Continuous stepped stone primary streets
  if (emitStreets) {
    for (const sp of streetPaths) {
      addSteppedUrbanStreet(group, batcher, sp, streetHalfWidthM * 2, getH, paveMat, mats.basement);
    }
  }

  // 2. Secondary pedestrian alley network
  const alleyPaths =
    cfg.alleyPaths ??
    generateAlleyNetwork(wallPoly, wallPath, bounds, streetPaths, exclusions, {
      gridAngle,
      rowSpacingM: 22.0,
      crossSpacingM: 52.0,
      wallClearanceM: clearanceM - 1.5,
      streetClearanceM: streetHalfWidthM + 3.5,
    });

  // Fast spatial hash for placed house overlap checks
  const cellSize = 20.0;
  const grid = new Map<string, PlacedHouseRecord[]>();
  const placed: PlacedHouseRecord[] = [];
  const registerPlaced = (rec: PlacedHouseRecord) => {
    placed.push(rec);
    const gx = Math.floor(rec.x / cellSize);
    const gz = Math.floor(rec.z / cellSize);
    const key = `${gx},${gz}`;
    let list = grid.get(key);
    if (!list) {
      list = [];
      grid.set(key, list);
    }
    list.push(rec);
  };
  // Exact 4-axis 2D Oriented Bounding Box (SAT) overlap test!
  // Shrunk by party-wall touch tolerance (`shrinkM`) so adjacent row houses touch cleanly without false rejections.
  const obbOverlaps = (
    ax: number,
    az: number,
    aw: number,
    ad: number,
    aRot: number,
    bx: number,
    bz: number,
    bw: number,
    bd: number,
    bRot: number,
    shrinkM = 0.25,
  ): boolean => {
    const hwA = Math.max(0.4, aw * 0.5 - shrinkM);
    const hdA = Math.max(0.4, ad * 0.5 - shrinkM);
    const hwB = Math.max(0.4, bw * 0.5 - shrinkM);
    const hdB = Math.max(0.4, bd * 0.5 - shrinkM);
    const aX = Math.cos(aRot);
    const aZ = -Math.sin(aRot);
    const aYx = Math.sin(aRot);
    const aYz = Math.cos(aRot);
    const bX = Math.cos(bRot);
    const bZ = -Math.sin(bRot);
    const bYx = Math.sin(bRot);
    const bYz = Math.cos(bRot);
    const tx = bx - ax;
    const tz = bz - az;
    const axes: Array<[number, number]> = [
      [aX, aZ],
      [aYx, aYz],
      [bX, bZ],
      [bYx, bYz],
    ];
    for (const [ux, uz] of axes) {
      const dist = Math.abs(tx * ux + tz * uz);
      const rA = hwA * Math.abs(aX * ux + aZ * uz) + hdA * Math.abs(aYx * ux + aYz * uz);
      const rB = hwB * Math.abs(bX * ux + bZ * uz) + hdB * Math.abs(bYx * ux + bYz * uz);
      if (dist >= rA + rB) return false;
    }
    return true;
  };

  const overlapsExisting = (cx: number, cz: number, w: number, d: number, rot: number, shrinkM = 0.25) => {
    const gx = Math.floor(cx / cellSize);
    const gz = Math.floor(cz / cellSize);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const bucket = grid.get(`${gx + dx},${gz + dz}`);
        if (!bucket) continue;
        for (const p of bucket) {
          if (obbOverlaps(cx, cz, w, d, rot, p.x, p.z, p.w, p.d, p.rot, shrinkM)) return true;
        }
      }
    }
    return false;
  };

  // Full 4-corner rotated footprint clearance helper (P2 #4: NO center-only overlap!)
  const footprintClearsAll = (
    cx: number,
    cz: number,
    fw: number,
    fd: number,
    rot: number,
    wallPad: number,
    streetClearDist: number,
  ): boolean => {
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const pts: Array<[number, number]> = [[cx, cz]];
    for (const sx of [-fw * 0.52, fw * 0.52]) {
      for (const sz of [-fd * 0.52, fd * 0.52]) {
        pts.push([cx + sx * cs + sz * sn, cz - sx * sn + sz * cs]);
      }
    }
    if (extraExclude && extraExclude(cx, cz, Math.hypot(fw, fd) * 0.5)) return false;
    for (const [px, pz] of pts) {
      if (!isPointInsidePolygon(px, pz, wallPoly)) return false;
      if (minDistToPolyline(px, pz, wallPath) < wallPad) return false;
      for (const ex of exclusions) {
        if (Math.hypot(px - ex.x, pz - ex.z) < ex.radiusM) return false;
      }
      for (const sp of streetPaths) {
        if (minDistToPolyline(px, pz, sp) < streetClearDist) return false;
      }
    }
    return true;
  };

  const streetEdgeClear = streetHalfWidthM + 0.65;
  const alleyBBoxes = alleyPaths.map((ap) => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const [ax, az] of ap) {
      if (ax < x0) x0 = ax;
      if (ax > x1) x1 = ax;
      if (az < z0) z0 = az;
      if (az > z1) z1 = az;
    }
    return { ap, x0, x1, z0, z1 };
  });
  let heroCompactCount = 0;

  const computeShallowStepPad = (
    cx: number,
    cz: number,
    padW: number,
    padD: number,
    rot: number,
    emitMesh: boolean,
  ): { topY: number; exposedM: number; rawPadExposedM: number } => {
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
    const estDoorX = cx + (-padW * 0.16) * cs + (padD * 0.5 + 0.1) * sn;
    const estDoorZ = cz - (-padW * 0.16) * sn + (padD * 0.5 + 0.1) * cs;
    const estDoorG = getH(estDoorX, estDoorZ);
    const maxAllowedExposed = Math.max(0, estDoorG - minY + 1.35);
    if (emitMesh && maxY - minY > 1.1 && maxAllowedExposed > 0.12 && footprintClearsAll(cx, cz, padW, padD, rot, clearanceM - 0.5, streetEdgeClear)) {
      const exposedM = Math.min(1.25, maxAllowedExposed, Math.max(0.1, (maxY - minY) * 0.36));
      const topY = minY + exposedM;
      const botY = minY - 2.4;
      const h = Math.max(2.4, topY - botY);
      batcher.add(group, createWorldScaledBoxGeometry(padW, h, padD, 5.0), cx, botY + h * 0.5, cz, mats.basement, rot);
      return { topY, exposedM, rawPadExposedM: topY - minY };
    }
    return { topY: minY, exposedM: 0, rawPadExposedM: 0 };
  };

  // Edge-to-edge courtyard wall strictly spanning outer wall of A → outer wall of B (never hidden inside houses!)
  const addEdgeToEdgeYardWall = (a: PlacedHouseRecord, b: PlacedHouseRecord, h = 1.65) => {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const centerDist = Math.hypot(dx, dz);
    if (centerDist < 1.0) return;
    const ux = dx / centerDist;
    const uz = dz / centerDist;
    const radA = (Math.abs(ux * Math.cos(a.rot) - uz * Math.sin(a.rot)) * a.w + Math.abs(ux * Math.sin(a.rot) + uz * Math.cos(a.rot)) * a.d) * 0.5;
    const radB = (Math.abs(ux * Math.cos(b.rot) - uz * Math.sin(b.rot)) * b.w + Math.abs(ux * Math.sin(b.rot) + uz * Math.cos(b.rot)) * b.d) * 0.5;
    const edgeGap = centerDist - radA - radB;
    if (edgeGap < 0.7 || edgeGap > 9.0) return;
    const ax = a.x + ux * (radA - 0.15);
    const az = a.z + uz * (radA - 0.15);
    const bx = b.x - ux * (radB - 0.15);
    const bz = b.z - uz * (radB - 0.15);
    const mx = (ax + bx) * 0.5;
    const mz = (az + bz) * 0.5;
    // Check wall endpoints & midpoint clear walls, exclusions, and streets!
    for (const [px, pz] of [[ax, az], [mx, mz], [bx, bz]]) {
      if (!isPointInsidePolygon(px, pz, wallPoly)) return;
      if (minDistToPolyline(px, pz, wallPath) < clearanceM - 2.0) return;
      if (streetPaths.some((sp) => minDistToPolyline(px, pz, sp) < streetHalfWidthM + 0.5)) return;
      if (exclusions.some((ex) => Math.hypot(px - ex.x, pz - ex.z) < ex.radiusM)) return;
    }
    const len = edgeGap + 0.3;
    const ang = -Math.atan2(bz - az, bx - ax);
    const minY = Math.min(getH(ax, az), getH(mx, mz), getH(bx, bz));
    const maxY = Math.max(getH(ax, az), getH(mx, mz), getH(bx, bz));
    const botY = minY - 1.8;
    const totalH = Math.max(2.2, maxY + h - botY);
    batcher.add(group, createWorldScaledBoxGeometry(len, totalH, 0.58, 4.0), mx, botY + totalH * 0.5, mz, mats.basement, ang);
  };

  const tryPlaceLot = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    rot: number,
    preferDetail: 'hero' | 'compact' | 'lot',
    shrinkM = 0.25,
    checkAlleys = false,
    selfAlleyIdx = -1,
  ): PlacedHouseRecord | null => {
    if (placed.length >= targetHouses) return null;
    if (!footprintClearsAll(cx, cz, w, d, rot, clearanceM, streetEdgeClear)) return null;
    if (checkAlleys) {
      // Full 4-corner rotated footprint + center clearance against cross-alleys (prevents wide lots intruding!)
      const cs = Math.cos(rot);
      const sn = Math.sin(rot);
      const halfSpan = Math.hypot(w, d) * 0.5 + 2.2;
      const samplePts: Array<[number, number]> = [
        [cx, cz],
        [cx + (-w * 0.5) * cs + (-d * 0.5) * sn, cz - (-w * 0.5) * sn + (-d * 0.5) * cs],
        [cx + (w * 0.5) * cs + (-d * 0.5) * sn, cz - (w * 0.5) * sn + (-d * 0.5) * cs],
        [cx + (-w * 0.5) * cs + (d * 0.5) * sn, cz - (-w * 0.5) * sn + (d * 0.5) * cs],
        [cx + (w * 0.5) * cs + (d * 0.5) * sn, cz - (w * 0.5) * sn + (d * 0.5) * cs],
      ];
      for (let idx = 0; idx < alleyBBoxes.length; idx += 1) {
        if (idx === selfAlleyIdx) continue;
        const ab = alleyBBoxes[idx];
        if (cx < ab.x0 - halfSpan || cx > ab.x1 + halfSpan || cz < ab.z0 - halfSpan || cz > ab.z1 + halfSpan) {
          continue;
        }
        for (const [px, pz] of samplePts) {
          if (minDistToPolyline(px, pz, ab.ap) < 2.15) return null;
        }
      }
    }
    if (overlapsExisting(cx, cz, w, d, rot, shrinkM)) return null;

    let detail: 'hero' | 'compact' | 'lot' = preferDetail;
    if (detail !== 'lot' && heroCompactCount >= heroCompactCap) detail = 'lot';
    if (detail !== 'lot') heroCompactCount += 1;

    const h = heightRange[0] + rng() * (heightRange[1] - heightRange[0]);
    const pad = computeShallowStepPad(cx, cz, w + 0.9, d + 0.8, rot, detail === 'hero');
    const rec = houseBuilder(group, batcher, {
      x: cx,
      z: cz,
      w,
      d,
      h,
      rot,
      archetype: placed.length + Math.floor(rng() * 5),
      detail,
      style,
      padTopY: pad.topY,
      padExposedM: pad.exposedM,
      rawPadExposedM: pad.rawPadExposedM,
      getH,
      mats,
      domeMatrices,
    });
    registerPlaced(rec);
    return rec;
  };

  // Helper: walk ENTIRE lane polyline by cumulative arc length (never resets every 10m segment!)
  const subdivideLane = (
    lane: ReadonlyArray<[number, number]>,
    sideOffsetBase: number,
    isPrimary: boolean,
    selfAlleyIdx = -1,
  ) => {
    if (lane.length < 2 || placed.length >= targetHouses) return;
    const cumLen: number[] = [0];
    for (let i = 0; i < lane.length - 1; i += 1) {
      const seg = Math.hypot(lane[i + 1][0] - lane[i][0], lane[i + 1][1] - lane[i][1]);
      cumLen.push(cumLen[i] + seg);
    }
    const totalLen = cumLen[cumLen.length - 1];
    if (totalLen < lotWidthRange[0] * 0.8) return;

    const sampleAt = (sDist: number): { x: number; z: number; dx: number; dz: number; nx: number; nz: number } => {
      const sClamped = Math.max(0, Math.min(totalLen, sDist));
      let segIdx = 0;
      while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < sClamped) segIdx += 1;
      const segStart = cumLen[segIdx];
      const segLen = Math.max(1e-4, cumLen[segIdx + 1] - segStart);
      const t = (sClamped - segStart) / segLen;
      const x0 = lane[segIdx][0];
      const z0 = lane[segIdx][1];
      const x1 = lane[segIdx + 1][0];
      const z1 = lane[segIdx + 1][1];
      const dx = (x1 - x0) / segLen;
      const dz = (z1 - z0) / segLen;
      return {
        x: x0 + (x1 - x0) * t,
        z: z0 + (z1 - z0) * t,
        dx,
        dz,
        nx: -dz,
        nz: dx,
      };
    };

    for (const side of [-1, 1]) {
      let cursor = 1.0;
      let prev: PlacedHouseRecord | null = null;
      while (cursor + lotWidthRange[0] * 0.5 < totalLen - 0.8 && placed.length < targetHouses) {
        const w = lotWidthRange[0] + rng() * (lotWidthRange[1] - lotWidthRange[0]);
        const d = lotDepthRange[0] + rng() * (lotDepthRange[1] - lotDepthRange[0]);
        const pt = sampleAt(cursor + w * 0.5);
        // Front door faces inward toward the lane
        const rot = Math.atan2(-pt.nx * side, -pt.nz * side) + (rng() - 0.5) * 0.04;
        const setback = rng() * 0.55;
        const off = sideOffsetBase + d * 0.5 + setback;
        const lx = pt.x + pt.nx * side * off;
        const lz = pt.z + pt.nz * side * off;
        const detail: 'hero' | 'compact' | 'lot' = isPrimary
          ? (rng() < 0.34 ? 'hero' : 'compact')
          : (rng() < 0.2 ? 'compact' : 'lot');
        let rec = tryPlaceLot(lx, lz, w, d, rot, detail, 0.28, selfAlleyIdx >= 0, selfAlleyIdx);
        if (!rec) {
          // Resample lane at `cursor + rw * 0.5` so retry packs flush without cascading overlaps!
          const rw = w * 0.86;
          const rd = d * 0.80;
          const rPt = sampleAt(cursor + rw * 0.5);
          const rRot = Math.atan2(-rPt.nx * side, -rPt.nz * side) + (rng() - 0.5) * 0.04;
          const rOff = sideOffsetBase + rd * 0.5 + setback * 0.5;
          const rx = rPt.x + rPt.nx * side * rOff;
          const rz = rPt.z + rPt.nz * side * rOff;
          rec = tryPlaceLot(rx, rz, rw, rd, rRot, detail, 0.28, selfAlleyIdx >= 0, selfAlleyIdx);
        }
        if (rec) {
          if (prev) addEdgeToEdgeYardWall(prev, rec, 1.65);
          prev = rec;
          cursor += rec.w + (rng() < 0.78 ? -0.18 : 1.25);
        } else {
          // Half-step cursor on rejection so gaps don't widen to a full missed lot
          cursor += w * 0.45;
        }
      }
    }
  };

  // Phase A: Primary street frontages (highest visual priority — contiguous hero/compact rows!)
  for (const sp of streetPaths) {
    subdivideLane(sp, streetHalfWidthM + 1.05, true, -1);
  }

  // Phase B: District-first secondary alley frontages (radiating outward from focal streets/centers!)
  const focalPts: ReadonlyArray<[number, number]> =
    priorityCenters && priorityCenters.length > 0
      ? priorityCenters
      : streetPaths.map((sp) => sp[Math.floor(sp.length * 0.5)]).filter(Boolean);
  const indexedAlleys = alleyPaths.map((ap, idx) => {
    let bestD = Infinity;
    for (const [fx, fz] of focalPts) {
      const d = minDistToPolyline(fx, fz, ap);
      if (d < bestD) bestD = d;
    }
    return { ap, idx, dist: focalPts.length > 0 ? bestD : idx };
  });
  indexedAlleys.sort((a, b) => a.dist - b.dist);
  for (const entry of indexedAlleys) {
    if (placed.length >= targetHouses) break;
    subdivideLane(entry.ap, 2.0, false, entry.idx);
  }

  // Phase C: Dense courtyard infill pass (closes remaining diagonal voids near curved walls)
  if (placed.length < targetHouses) {
    const cs = Math.cos(gridAngle);
    const sn = Math.sin(gridAngle);
    const cxMid = (bounds.minX + bounds.maxX) * 0.5;
    const czMid = (bounds.minZ + bounds.maxZ) * 0.5;
    const halfW = (bounds.maxX - bounds.minX) * 0.55;
    const halfD = (bounds.maxZ - bounds.minZ) * 0.55;
    const stepX = (lotWidthRange[0] + lotWidthRange[1]) * 0.48;
    const stepZ = (lotDepthRange[0] + lotDepthRange[1]) * 0.54;
    const candidates: Array<[number, number, number]> = [];
    for (let lx = -halfW; lx <= halfW; lx += stepX) {
      for (let lz = -halfD; lz <= halfD; lz += stepZ) {
        const wx = cxMid + lx * cs + lz * sn + (rng() - 0.5) * 1.4;
        const wz = czMid - lx * sn + lz * cs + (rng() - 0.5) * 1.4;
        candidates.push([wx, wz, gridAngle + (lz > 0 ? 0 : Math.PI) + (rng() - 0.5) * 0.14]);
      }
    }
    for (let k = candidates.length - 1; k > 0; k -= 1) {
      const j = Math.floor(rng() * (k + 1));
      const tmp = candidates[k];
      candidates[k] = candidates[j];
      candidates[j] = tmp;
    }
    for (const [wx, wz, rot] of candidates) {
      if (placed.length >= targetHouses) break;
      const w = lotWidthRange[0] + rng() * (lotWidthRange[1] - lotWidthRange[0]);
      const d = lotDepthRange[0] + rng() * (lotDepthRange[1] - lotDepthRange[0]);
      const rec = tryPlaceLot(wx, wz, w, d, rot, 'lot', 0.22, true);
      if (rec) {
        // Connect to one close neighbor via edge-to-edge courtyard wall if gap in [0.7, 8.0]m
        const gx = Math.floor(rec.x / cellSize);
        const gz = Math.floor(rec.z / cellSize);
        const bucket = grid.get(`${gx},${gz}`);
        if (bucket) {
          for (const other of bucket) {
            if (other === rec) continue;
            const dist = Math.hypot(rec.x - other.x, rec.z - other.z);
            if (dist > 7.5 && dist < 16.5) {
              addEdgeToEdgeYardWall(rec, other, 1.55);
              break;
            }
          }
        }
      }
    }
  }

  // 3. Courtyard olive & cypress trees tucked into breathing pockets
  if (emitTrees && treeCount > 0) {
    const olives: Array<[number, number, number]> = [];
    const cypress: Array<[number, number, number]> = [];
    for (let tries = 0; tries < treeCount * 22 && olives.length + cypress.length < treeCount; tries += 1) {
      const tx = bounds.minX + rng() * (bounds.maxX - bounds.minX);
      const tz = bounds.minZ + rng() * (bounds.maxZ - bounds.minZ);
      if (!isPointInsidePolygon(tx, tz, wallPoly)) continue;
      if (minDistToPolyline(tx, tz, wallPath) < 6.5) continue;
      if (exclusions.some((ex) => Math.hypot(tx - ex.x, tz - ex.z) < ex.radiusM)) continue;
      if (streetPaths.some((sp) => minDistToPolyline(tx, tz, sp) < streetHalfWidthM + 2.0)) continue;
      if (overlapsExisting(tx, tz, 4.8, 4.8, 0, -0.5)) continue;
      const sc = 0.68 + rng() * 0.48;
      if ((olives.length + cypress.length) % 4 === 0) cypress.push([tx, tz, sc]);
      else olives.push([tx, tz, sc]);
    }
    if (olives.length > 0) addTreeGroves(group, olives, getH, 'olive');
    if (cypress.length > 0) addTreeGroves(group, cypress, getH, 'cypress');
  }

  return placed;
}
