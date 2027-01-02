/**
 * Pure TypeScript 1st-century Jerusalem topographic heightfield & layout constants.
 * Zero Three.js imports so initial map bundles never pull in Three.js core.
 *
 * Coordinate contract (Three.js Y-up, 1 unit = 1 meter, baseElevation = 600 m):
 * - Origin (0, 0) = Temple Mount center (31.7780°N, 35.2355°E)
 * - +X = East, -Z = North, +Z = South, +Y = elevationMeters - 600
 * - Extent: 2,600 m × 2,600 m (halfExtent = 1,300 m)
 */

export type JerusalemEraId = 'david' | 'solomon' | 'hezekiah' | 'nehemiah' | 'herod';

export const TERRAIN_EXTENT_M = 2600;
export const TERRAIN_HALF_EXTENT_M = TERRAIN_EXTENT_M / 2;
export const BASE_ELEVATION_M = 600;

/**
 * Historical Temple Mount orientation: walls skew ~8° WEST of true north
 * (azimuth ~352° / 172°). In Three.js right-handed Y-up (-Z = North, +X = East),
 * positive rotation.y tilts the north end (-Z) toward -X (West) and south toward +X (East).
 */
export const TEMPLE_MOUNT_SKEW_RAD = (8 * Math.PI) / 180;

export const SILOAM_TERRACE_Y = 22.0;
export const SILOAM_ROT_Y = -0.21;
export const SILOAM_CENTER_X = -40;
export const SILOAM_CENTER_Z = 815;

// Shared Temple Mount local layout constants (single source of truth)
export const TEMPLE_WIDTH = 280;
export const TEMPLE_LENGTH = 448;
export const TEMPLE_COURT_X = -8;
export const TEMPLE_COURT_Z = -18;
export const TEMPLE_SANCT_X = TEMPLE_COURT_X - 28; // -36
export const TEMPLE_ALTAR_X = TEMPLE_SANCT_X + 64; // +28
export const TEMPLE_ALTAR_HEIGHT = 5.0; // Middot 3:1-4 whitewashed stone altar (~5 m to horn tips)

// Shared Antonia Fortress local Temple Mount coordinates (astride NW corner: lx -140..-48, lz -284..-224)
export const ANTONIA_LOCAL_X = -94;
export const ANTONIA_LOCAL_Z = -254;

// Outer Jerusalem historical landmarks (M24b)
export const BETHESDA_CENTER_X = 12;
export const BETHESDA_CENTER_Z = -410;
export const BETHESDA_TERRACE_Y = 130.0;

export const HEROD_PALACE_MIN_X = -690;
export const HEROD_PALACE_MAX_X = -580;
export const HEROD_PALACE_MIN_Z = 215;
export const HEROD_PALACE_MAX_Z = 460;
export const HEROD_PALACE_CENTER_X = (HEROD_PALACE_MIN_X + HEROD_PALACE_MAX_X) * 0.5;
export const HEROD_PALACE_CENTER_Z = (HEROD_PALACE_MIN_Z + HEROD_PALACE_MAX_Z) * 0.5;

/**
 * Level building pads cut into the AD 30 hillside so both Upper City plazas sit flush with
 * the ground instead of standing on tall podiums. `rot` follows Three.js rotation.y.
 */
export interface HerodPlazaPad {
  x: number;
  z: number;
  w: number;
  d: number;
  rot: number;
  /** Levelled terrain height; paving sits `HEROD_PLAZA_FLOOR_LIFT_M` above it. */
  groundY: number;
  blendM: number;
}
export const HEROD_PLAZA_FLOOR_LIFT_M = 0.6;
/** Flush with the palace's southern terrace (146 + 1.2 m paving) across the east face x = -581. */
export const HEROD_FORECOURT: HerodPlazaPad = {
  x: -548, z: 335, w: 64, d: 86, rot: 0, groundY: 146.6, blendM: 17,
};
export const HEROD_MARKET: HerodPlazaPad = {
  x: -220, z: 360, w: 30, d: 30, rot: TEMPLE_MOUNT_SKEW_RAD, groundY: 98.6, blendM: 14,
};

export const KIDRON_TOMBS_X = 336;
export const KIDRON_TOMBS_Z = 138;

// Gihon Spring true historical position along the shifted Kidron floor
// (matches Hezekiah's Tunnel ~0.34m drop down to Siloam water Y = 23.96)
export const GIHON_SPRING_X = 80;
export const GIHON_SPRING_Z = 555;
export const GIHON_WATER_Y = 24.3;

/**
 * Shared Kidron Valley thalweg curve (all 5 Jerusalem eras).
 * Runs east of Temple Mount (x ≈ 252 at z=0), curving SSW directly through
 * the historical Gihon Spring at (80, 555).
 */
export function getKidronCenterX(z: number): number {
  const southCurve = smoothstep(80, 620, z) * 168;
  return 252 - 0.05 * z - southCurve + 18 * Math.sin(z * 0.0032);
}

/**
 * Matches Three.js right-handed rotation.y(TEMPLE_MOUNT_SKEW_RAD):
 * worldX = lx * cos + lz * sin, worldZ = -lx * sin + lz * cos
 */
export function templeMountToWorld(
  lx: number,
  ly: number,
  lz: number,
): [number, number, number] {
  const cosR = Math.cos(TEMPLE_MOUNT_SKEW_RAD);
  const sinR = Math.sin(TEMPLE_MOUNT_SKEW_RAD);
  return [lx * cosR + lz * sinR, ly, -lx * sinR + lz * cosR];
}

/**
 * Exact inverse of templeMountToWorld: maps world (x, z) into Temple Mount local (lx, lz).
 */
export function worldToTempleMount(x: number, z: number): [number, number] {
  const cosR = Math.cos(TEMPLE_MOUNT_SKEW_RAD);
  const sinR = Math.sin(TEMPLE_MOUNT_SKEW_RAD);
  return [x * cosR - z * sinR, x * sinR + z * cosR];
}

const [ANTONIA_WORLD_X, , ANTONIA_WORLD_Z] = templeMountToWorld(
  ANTONIA_LOCAL_X,
  0,
  ANTONIA_LOCAL_Z,
);
export { ANTONIA_WORLD_X, ANTONIA_WORLD_Z };

const [HULDA_TRIPLE_FOOT_X, , HULDA_TRIPLE_FOOT_Z] = templeMountToWorld(70, 0, 256);
export { HULDA_TRIPLE_FOOT_X, HULDA_TRIPLE_FOOT_Z };

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    norm += amp;
    freq *= 2.07;
    amp *= 0.49;
  }
  return sum / norm;
}

/**
 * Shared natural Jerusalem topography (base plateau, Kidron Valley, Mt. of Olives,
 * Tyropoeon Valley, Upper City/Zion, southern slope, Hinnom Valley, north ridge, fBM).
 * Zero artificial era-specific terraces/quarries.
 */
export function getNaturalJerusalemHeight(x: number, z: number): number {
  // Base Judean plateau around 738 m ASL (Y = 138)
  let h = 138;

  // Deep Kidron Valley curving N->S along eastern side of Temple Mount & through Gihon Spring (80, 555)
  const kidronCenterX = getKidronCenterX(z);
  const kidronDist = (x - kidronCenterX) / 145;
  h -= 92 * Math.exp(-kidronDist * kidronDist);

  // Narrow steep inner gorge inside Kidron floor for dramatic shadow depth
  const kidronGorge = (x - kidronCenterX) / 48;
  h -= 22 * Math.exp(-kidronGorge * kidronGorge);

  // Mount of Olives rising prominently east of Kidron
  const olivesDist = (x - 860) / 380;
  const olivesZMod = 1 - 0.14 * Math.pow((z + 40) / 900, 2);
  h += 96 * Math.exp(-olivesDist * olivesDist) * Math.max(0.45, olivesZMod);

  // Central (Tyropoeon) Valley separating Temple Mount/City of David from Upper City
  const tyroCenterX = -172 - 0.03 * z;
  const tyroDist = (x - tyroCenterX) / 108;
  h -= 44 * Math.exp(-tyroDist * tyroDist);

  // Upper City / Mount Zion western ridge
  const westX = (x + 420) / 350;
  const westZ = (z - 250) / 540;
  h += 48 * Math.exp(-(westX * westX + westZ * westZ));

  // Southern slope descending along City of David toward Pool of Siloam
  const southSlope = Math.max(0, z - 160);
  h -= southSlope * 0.118;

  // Hinnom Valley wrapping SW -> S of Mount Zion
  const hinnomCenterZ = 895 - 0.16 * Math.min(0, x + 150) + 0.08 * Math.max(0, x + 150);
  const hinnomDist = (z - hinnomCenterZ) / 160;
  const hinnomMask = smoothstep(500, -100, x);
  h -= 46 * Math.exp(-hinnomDist * hinnomDist) * hinnomMask;

  // Broad surrounding Judean hills beyond the city for infinite horizon framing
  const northRidge = smoothstep(-320, -1100, z);
  h += northRidge * 44;

  // Organic multi-octave limestone rock & hill variation
  const ridgeNoise = fbm2D(x * 0.0022 + 3.1, z * 0.0022 - 1.7, 5);
  const detailNoise = fbm2D(x * 0.0085 - 5.2, z * 0.0085 + 2.4, 3);
  h += ridgeNoise * 24 + detailNoise * 5.2;

  // Grade Kidron floor smoothly south of z=260 through Gihon Spring (eliminates 18m dirt knoll!)
  if (z > 260) {
    const kOff = Math.abs(x - kidronCenterX);
    const kValleyMask = (1 - smoothstep(42, 128, kOff)) * smoothstep(260, 420, z);
    const kTargetY = Math.max(
      15.5,
      GIHON_WATER_Y - Math.max(0, z - GIHON_SPRING_Z) * 0.022 + Math.max(0, GIHON_SPRING_Z - z) * 0.055,
    );
    if (h < kTargetY) {
      h = h * (1 - kValleyMask) + kTargetY * kValleyMask;
    }
  }

  // Shared Gihon Spring floor alignment (exact Y = 24.3, +0.34m above Siloam water Y=23.96)
  const gihDx = x - GIHON_SPRING_X;
  const gihDz = z - GIHON_SPRING_Z;
  const gihDist = Math.sqrt(gihDx * gihDx + gihDz * gihDz);
  const gihBlend = 1 - smoothstep(22, 68, gihDist);
  h = h * (1 - gihBlend) + GIHON_WATER_Y * gihBlend;

  return h;
}

/**
 * Era-parameterized heightfield factory (Wave 1a-1).
 * Modifiers are applied strictly in the legacy AD 30 sequence so `'herod'`
 * matches the pre-refactor golden snapshot within 1e-9 m.
 */
export function createJerusalemHeightfield(era: JerusalemEraId) {
  const getHeight = (x: number, z: number): number => {
    let h = getNaturalJerusalemHeight(x, z);

    if (era === 'herod') {
      // Temple Mount esplanade flattening (exact inverse of templeMountToWorld, rotated +8 deg)
      const [rx, rz] = worldToTempleMount(x, z);
      const tmBox = Math.max(Math.abs(rx) - 135, Math.abs(rz) - 220);
      const tmBlend = 1 - smoothstep(0, 75, tmBox);
      h = h * (1 - tmBlend * 0.72) + 144 * (tmBlend * 0.72);

      // Golgotha / Calvary sculpted stepped limestone quarry hill (OUTSIDE west wall!)
      const gx = x - -545;
      const gz = z - -55;
      const gDist = Math.sqrt(gx * gx + gz * gz);
      const gCore = Math.exp(-(gDist / 92) * (gDist / 92));
      const gRockStep =
        Math.tanh((gDist - 36) * -0.14) * 5.5 + fbm2D(x * 0.025, z * 0.025, 3) * 7.5;
      h += gCore * 42 + Math.exp(-(gDist / 72) * (gDist / 72)) * Math.max(-2, gRockStep);

      // Pool of Siloam gentle terraced basin at southern tip of City of David
      const sx = x - SILOAM_CENTER_X;
      const sz = z - SILOAM_CENTER_Z;
      const sDist = Math.sqrt(sx * sx + sz * sz);
      const sBlend = 1 - smoothstep(64, 136, sDist);
      h = h * (1 - sBlend * 0.98) + SILOAM_TERRACE_Y * (sBlend * 0.98);

      // Carve inner Pool of Siloam basin cavity (-2.6 m) so wet floor & lower steps never clip terrain
      if (sDist < 90) {
        const cosS = Math.cos(SILOAM_ROT_Y);
        const sinS = Math.sin(SILOAM_ROT_Y);
        const slx = sx * cosS - sz * sinS;
        const slz = sx * sinS + sz * cosS;
        const vt = Math.max(0, Math.min(1, (slz + 28) / 56));
        const halfPoolW = 37 + vt * 6;
        const poolBox = Math.max(Math.abs(slx) - (halfPoolW + 2), Math.abs(slz) - 29);
        const cavity = 1 - smoothstep(0, 7, poolBox);
        h -= cavity * 2.6;
      }

      // Gethsemane natural olive-grove terrace shoulder on lower Mount of Olives flank
      const gethDx = x - 395;
      const gethDz = z - -145;
      const gethDist = Math.sqrt(gethDx * gethDx + gethDz * gethDz);
      const gethBlend = 1 - smoothstep(54, 130, gethDist);
      h = h * (1 - gethBlend * 0.62) + 134 * (gethBlend * 0.62);

      // Pool of Bethesda gentle northern terrace (compact radius <= 92 m so Temple Mount is untouched)
      const bDx = x - BETHESDA_CENTER_X;
      const bDz = z - BETHESDA_CENTER_Z;
      const bDist = Math.sqrt(bDx * bDx + bDz * bDz);
      const bBlend = 1 - smoothstep(50, 92, bDist);
      h = h * (1 - bBlend * 0.88) + BETHESDA_TERRACE_Y * (bBlend * 0.88);

      // Upper City plaza pads (local footprint + blend only; every golden sample stays untouched)
      for (const pad of [HEROD_FORECOURT, HEROD_MARKET]) {
        const pdx = x - pad.x;
        const pdz = z - pad.z;
        const reach = (pad.w + pad.d) * 0.5 + pad.blendM + 8;
        if (Math.abs(pdx) > reach || Math.abs(pdz) > reach) continue;
        const pc = Math.cos(pad.rot);
        const ps = Math.sin(pad.rot);
        const plx = pdx * pc - pdz * ps;
        const plz = pdx * ps + pdz * pc;
        const box = Math.max(Math.abs(plx) - pad.w * 0.5 - 2, Math.abs(plz) - pad.d * 0.5 - 2);
        const padBlend = 1 - smoothstep(0, pad.blendM, box);
        h = h * (1 - padBlend) + pad.groundY * padBlend;
      }
    } else if (era === 'solomon' || era === 'hezekiah' || era === 'nehemiah') {
      // Smaller pre-Herodian Temple Mount platform (no +8 deg Herod southern/western extension)
      const halfW = era === 'solomon' ? 90 : 95;
      const halfL = era === 'solomon' ? 100 : 105;
      const tmBox = Math.max(Math.abs(x) - halfW, Math.abs(z + 25) - halfL);
      const tmBlend = 1 - smoothstep(0, 58, tmBox);
      h = h * (1 - tmBlend * 0.72) + 144 * (tmBlend * 0.72);

      if (era === 'hezekiah' || era === 'nehemiah') {
        // Early quarry scar (reduced height relative to AD 30)
        const gx = x - -545;
        const gz = z - -55;
        const gDist = Math.sqrt(gx * gx + gz * gz);
        h += Math.exp(-(gDist / 92) * (gDist / 92)) * (era === 'hezekiah' ? 24 : 32);

        // Early Siloam / Shelah reservoir basin
        const sx = x - SILOAM_CENTER_X;
        const sz = z - SILOAM_CENTER_Z;
        const sDist = Math.sqrt(sx * sx + sz * sz);
        const sBlend = 1 - smoothstep(38, 86, sDist);
        h = h * (1 - sBlend * 0.92) + SILOAM_TERRACE_Y * (sBlend * 0.92);

        // Unified historical Siloam Pool terrace pad + inner basin cavity (shared by Hezekiah & Nehemiah!)
        const pDist = Math.hypot(x - -42, z - 782);
        if (pDist < 52) {
          const padBlend = 1 - smoothstep(24, 52, pDist);
          h = h * (1 - padBlend * 0.94) + 22.0 * (padBlend * 0.94);
          if (pDist < 20) {
            const carve = 1 - smoothstep(12, 20, pDist);
            h -= carve * 4.2;
          }
        }
      }
    }
    // 'david': pure natural Mt. Moriah hilltop (no artificial Temple Mount, Golgotha, Siloam, or Bethesda)

    if (era !== 'herod') {
      // All BC eras (including David): ensure flat Gihon spring basin shelf (Herod snapshot untouched!)
      const gx = x - GIHON_SPRING_X;
      const gz = z - GIHON_SPRING_Z;
      const gDist = Math.hypot(gx, gz);
      if (gDist < 46) {
        const shelf = 1 - smoothstep(20, 46, gDist);
        h = h * (1 - shelf) + GIHON_WATER_Y * shelf;
      }
    }

    return Math.max(6, Math.min(310, h));
  };

  return { era, getHeight };
}

const HEROD_HEIGHTFIELD = createJerusalemHeightfield('herod');

/**
 * Returns terrain Y height in scene meters (elevationMeters - 600).
 * Deterministic and continuous everywhere so architecture never floats or sinks.
 */
export function getTerrainHeight(x: number, z: number): number {
  return HEROD_HEIGHTFIELD.getHeight(x, z);
}

export interface RoadPoint {
  x: number;
  y: number;
  z: number;
}

/**
 * Recursively subdivides a 2D polyline so consecutive terrain samples never exceed
 * `maxStepRise` vertically (guarding at `minHorizStep` against vertical discontinuities).
 */
function subdividePathByMaxRise(
  waypoints: Array<[number, number]>,
  maxStepRise = 0.45,
  maxHorizLen = 10.0,
  minHorizStep = 0.35,
): RoadPoint[] {
  const out: RoadPoint[] = [];

  const pushSub = (ax: number, az: number, bx: number, bz: number, depth: number) => {
    const ya = getTerrainHeight(ax, az);
    const yb = getTerrainHeight(bx, bz);
    const mx = (ax + bx) * 0.5;
    const mz = (az + bz) * 0.5;
    const ym = getTerrainHeight(mx, mz);
    const dist = Math.hypot(bx - ax, bz - az);
    const dy = Math.abs(yb - ya);
    const midDev = Math.abs(ym - (ya + yb) * 0.5);
    const needsSplit =
      depth < 9 &&
      dist > minHorizStep &&
      (dy > maxStepRise || dist > maxHorizLen || midDev > maxStepRise * 0.65);

    if (needsSplit) {
      pushSub(ax, az, mx, mz, depth + 1);
      pushSub(mx, mz, bx, bz, depth + 1);
    } else {
      out.push({ x: bx, y: yb, z: bz });
    }
  };

  if (waypoints.length === 0) return out;
  const [x0, z0] = waypoints[0];
  out.push({ x: x0, y: getTerrainHeight(x0, z0), z: z0 });
  for (let i = 0; i < waypoints.length - 1; i += 1) {
    pushSub(waypoints[i][0], waypoints[i][1], waypoints[i + 1][0], waypoints[i + 1][1], 0);
  }
  return out;
}

/**
 * Shared centerline X coordinate of the 1st-century Pilgrimage Road climbing
 * from the Pool of Siloam north portico (-40, 770) to the Southern Hulda Triple Gate foot.
 */
export function getPilgrimageRoadX(z: number): number {
  const startZ = 770;
  const endZ = HULDA_TRIPLE_FOOT_Z;
  const t = Math.max(0, Math.min(1, (startZ - z) / (startZ - endZ)));
  const linear = SILOAM_CENTER_X + t * (HULDA_TRIPLE_FOOT_X - SILOAM_CENTER_X);
  const bend = Math.sin(t * Math.PI) * 18;
  return linear + bend;
}

/**
 * Height-adaptive Pilgrimage Road centerline from Siloam north portico (z=768)
 * to Southern Hulda Triple Gate foot, with step rise <= 0.45 m.
 */
export function samplePilgrimageRoadPoints(): RoadPoint[] {
  const waypoints: Array<[number, number]> = [];
  const baseSegs = 28;
  const startZ = 768;
  const endZ = HULDA_TRIPLE_FOOT_Z;
  for (let i = 0; i <= baseSegs; i += 1) {
    const z = startZ - (i / baseSegs) * (startZ - endZ);
    waypoints.push([getPilgrimageRoadX(z), z]);
  }
  return subdividePathByMaxRise(waypoints, 0.45, 11.0);
}

/**
 * Multi-switchback Kidron Valley path descending from the Eastern Gate
 * lower stair landing to the Kidron floor and climbing to Gethsemane's west entrance.
 * Uses beveled corners for a natural ancient hillside trail silhouette.
 */
export function sampleKidronPathPoints(): RoadPoint[] {
  const [startX, , startZ] = templeMountToWorld(163, 0, -6);
  const raw: Array<[number, number]> = [
    [startX, startZ], // Eastern Gate switchback stair foot (~160.6, -28.6)
    [182, 24],        // Descent leg 1 (south-east along upper west slope)
    [202, -48],       // Switchback leg 2 (north-east across mid-west slope)
    [232, 18],        // Switchback leg 3 (south-east toward lower gorge)
    [244, -32],       // Switchback leg 4 (north-east into Kidron floor)
    [252, -8],        // Kidron floor crossing (aligned with shifted getKidronCenterX)
    [282, -76],       // Ascent leg 1 (north-east along lower east slope)
    [324, -44],       // Switchback leg 2 (south-east across mid-east slope)
    [340, -104],      // Ascent leg 3 (north-east toward Gethsemane terrace)
    [347, -145],      // Gethsemane west entrance gate
  ];
  // Chaikin-like single corner bevel pass so hairpins turn gently
  const waypoints: Array<[number, number]> = [raw[0]];
  for (let i = 1; i < raw.length - 1; i += 1) {
    const [px, pz] = raw[i - 1];
    const [cx, cz] = raw[i];
    const [nx, nz] = raw[i + 1];
    waypoints.push([cx * 0.8 + px * 0.2, cz * 0.8 + pz * 0.2]);
    waypoints.push([cx * 0.8 + nx * 0.2, cz * 0.8 + nz * 0.2]);
  }
  waypoints.push(raw[raw.length - 1]);
  return subdividePathByMaxRise(waypoints, 0.45, 10.0);
}

export interface JerusalemLandmarkCoords {
  temple: [number, number, number];
  templeTopY: number;
  courtY: number;
  altarOrigin: [number, number, number];
  altarLight: [number, number, number];
  antonia: [number, number, number];
  golgotha: [number, number, number];
  golgothaCrestY: number;
  tomb: [number, number, number];
  siloam: [number, number, number];
  siloamWaterY: number;
  david: [number, number, number];
  kidron: [number, number, number];
  gethsemane: [number, number, number];
  olives: [number, number, number];
  bethesda: [number, number, number];
  herodPalace: [number, number, number];
  kidronTombs: [number, number, number];
}

export function computeJerusalemLandmarks(): JerusalemLandmarkCoords {
  const tmGround = getTerrainHeight(0, 0);
  const templeTopY = tmGround + 28; // monumental retaining wall height
  const courtY = templeTopY + 6.5;

  const golgothaY = getTerrainHeight(-545, -55);
  const siloamBaseY = SILOAM_TERRACE_Y;
  const davidY = getTerrainHeight(-15, 480);
  const kidronY = getTerrainHeight(265, 110);
  const gethY = getTerrainHeight(395, -145);
  const antoniaY = Math.max(templeTopY - 2, getTerrainHeight(ANTONIA_WORLD_X, ANTONIA_WORLD_Z));
  const olivesY = getTerrainHeight(840, 10);
  const bethesdaY = BETHESDA_TERRACE_Y;
  const palaceY = Math.max(
    getTerrainHeight(HEROD_PALACE_CENTER_X, HEROD_PALACE_MIN_Z + 20),
    162,
  );
  const tombsY = getTerrainHeight(KIDRON_TOMBS_X, KIDRON_TOMBS_Z);

  return {
    temple: templeMountToWorld(TEMPLE_SANCT_X + 12, courtY + 34, TEMPLE_COURT_Z),
    templeTopY,
    courtY,
    altarOrigin: templeMountToWorld(
      TEMPLE_ALTAR_X,
      courtY + TEMPLE_ALTAR_HEIGHT + 1.7,
      TEMPLE_COURT_Z,
    ),
    altarLight: templeMountToWorld(
      TEMPLE_ALTAR_X,
      courtY + TEMPLE_ALTAR_HEIGHT + 8.0,
      TEMPLE_COURT_Z,
    ),
    antonia: [ANTONIA_WORLD_X, antoniaY + 34, ANTONIA_WORLD_Z],
    golgotha: [-545, golgothaY + 26, -55],
    golgothaCrestY: golgothaY,
    tomb: [-587, getTerrainHeight(-587, -17) + 8, -17],
    siloam: [SILOAM_CENTER_X, siloamBaseY + 16, SILOAM_CENTER_Z],
    siloamWaterY: siloamBaseY + 1.96,
    david: [-15, davidY + 24, 480],
    kidron: [265, kidronY + 18, 110],
    gethsemane: [395, gethY + 22, -145],
    olives: [840, olivesY + 24, 10],
    bethesda: [BETHESDA_CENTER_X, bethesdaY + 16, BETHESDA_CENTER_Z],
    herodPalace: [HEROD_PALACE_CENTER_X, palaceY + 28, HEROD_PALACE_CENTER_Z - 40],
    kidronTombs: [KIDRON_TOMBS_X, tombsY + 16, KIDRON_TOMBS_Z],
  };
}

export const JERUSALEM_LANDMARKS: JerusalemLandmarkCoords = computeJerusalemLandmarks();
