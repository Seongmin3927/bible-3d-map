import * as THREE from 'three';

/**
 * Pure-code 1st-century Jerusalem topographic heightfield.
 * - Coordinate contract (Three.js Y-up, 1 unit = 1 meter, baseElevation = 600 m):
 *   - Origin (0, 0) = Temple Mount center (31.7780°N, 35.2355°E)
 *   - +X = East, +Z = South, +Y = elevationMeters - 600
 *   - Extent: 2,600 m × 2,600 m (halfExtent = 1,300 m)
 */

export const TERRAIN_EXTENT_M = 2600;
export const TERRAIN_HALF_EXTENT_M = TERRAIN_EXTENT_M / 2;
export const BASE_ELEVATION_M = 600;
export const TEMPLE_MOUNT_SKEW_RAD = (-8 * Math.PI) / 180; // historical -8 deg skew

// Shared Temple Mount local layout constants (single source of truth with jerusalemArchitecture.ts)
export const TEMPLE_COURT_X = -8;
export const TEMPLE_COURT_Z = -18;
export const TEMPLE_SANCT_X = TEMPLE_COURT_X - 28; // -36
export const TEMPLE_ALTAR_X = TEMPLE_SANCT_X + 64; // +28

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
 * Returns terrain Y height in scene meters (elevationMeters - 600).
 * Deterministic and continuous everywhere so architecture never floats or sinks.
 */
export function getTerrainHeight(x: number, z: number): number {
  // Base Judean plateau around 738 m ASL (Y = 138)
  let h = 138;

  // Deep Kidron Valley curving N->S along eastern side of Temple Mount & City of David
  const kidronCenterX = 278 - 0.08 * z + 28 * Math.sin(z * 0.0032);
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

  // Temple Mount esplanade flattening (rotated -8 deg) so retaining walls sit crisply
  const cosA = Math.cos(-TEMPLE_MOUNT_SKEW_RAD);
  const sinA = Math.sin(-TEMPLE_MOUNT_SKEW_RAD);
  const rx = x * cosA - z * sinA;
  const rz = x * sinA + z * cosA;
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
  const sx = x - -40;
  const sz = z - 815;
  const sDist = Math.sqrt(sx * sx + sz * sz);
  const sBlend = 1 - smoothstep(64, 136, sDist);
  h = h * (1 - sBlend * 0.98) + 22 * (sBlend * 0.98);

  // Gethsemane natural olive-grove terrace shoulder on lower Mount of Olives flank
  // Calibrates elevation closer to Temple Mount bedrock while preserving dramatic Kidron gorge below
  const gethDx = x - 395;
  const gethDz = z - -145;
  const gethDist = Math.sqrt(gethDx * gethDx + gethDz * gethDz);
  const gethBlend = 1 - smoothstep(54, 130, gethDist);
  h = h * (1 - gethBlend * 0.62) + 134 * (gethBlend * 0.62);

  // Ensure northern Golgotha garden tomb shelf stays balanced
  return Math.max(6, Math.min(310, h));
}

/**
 * Shared centerline X coordinate of the 1st-century Pilgrimage Road climbing
 * from the Pool of Siloam north portico (-40, 770) to the Southern Hulda Steps (18, 250).
 * Shared by road slab generation and City of David house-clearance culling.
 */
export function getPilgrimageRoadX(z: number): number {
  const t = Math.max(0, Math.min(1, (770 - z) / (770 - 250)));
  // Smooth gentle eastward curve ascending the Tyropoeon/City of David ridge
  const linear = -40 + t * 58;
  const bend = Math.sin(t * Math.PI) * 14;
  return linear + bend;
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
}

export function computeJerusalemLandmarks(): JerusalemLandmarkCoords {
  const tmGround = getTerrainHeight(0, 0);
  const templeTopY = tmGround + 28; // monumental retaining wall height
  const courtY = templeTopY + 6.5;

  const golgothaY = getTerrainHeight(-545, -55);
  const siloamBaseY = getTerrainHeight(-40, 815);
  const davidY = getTerrainHeight(-15, 480);
  const kidronY = getTerrainHeight(265, 110);
  const gethY = getTerrainHeight(395, -145);
  const antoniaY = Math.max(templeTopY - 2, getTerrainHeight(-115, -245));
  const olivesY = getTerrainHeight(840, 10);

  return {
    temple: templeMountToWorld(TEMPLE_SANCT_X + 12, courtY + 34, TEMPLE_COURT_Z),
    templeTopY,
    courtY,
    altarOrigin: templeMountToWorld(TEMPLE_ALTAR_X, courtY + 11.2, TEMPLE_COURT_Z),
    altarLight: templeMountToWorld(TEMPLE_ALTAR_X, courtY + 17.5, TEMPLE_COURT_Z),
    antonia: [-115, antoniaY + 34, -245],
    golgotha: [-545, golgothaY + 26, -55],
    golgothaCrestY: golgothaY,
    tomb: [-592, getTerrainHeight(-592, -92) + 8, -92],
    siloam: [-40, siloamBaseY + 16, 815],
    siloamWaterY: siloamBaseY + 1.96,
    david: [-15, davidY + 24, 480],
    kidron: [265, kidronY + 18, 110],
    gethsemane: [395, gethY + 22, -145],
    olives: [840, olivesY + 24, 10],
  };
}

export const JERUSALEM_LANDMARKS: JerusalemLandmarkCoords = computeJerusalemLandmarks();

/**
 * Builds the terrain mesh geometry with smooth analytical normals and a deep
 * geological skirt around all 4 diorama edges.
 */
export function buildTerrainGeometry(segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const vertCount = n * n;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let iz = 0; iz < n; iz += 1) {
    const v = iz / segments;
    const z = -TERRAIN_HALF_EXTENT_M + v * TERRAIN_EXTENT_M;
    for (let ix = 0; ix < n; ix += 1) {
      const u = ix / segments;
      const x = -TERRAIN_HALF_EXTENT_M + u * TERRAIN_EXTENT_M;
      const idx = iz * n + ix;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = getTerrainHeight(x, z);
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
