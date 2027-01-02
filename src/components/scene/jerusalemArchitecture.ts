import * as THREE from 'three';
import {
  ANTONIA_WORLD_X,
  ANTONIA_WORLD_Z,
  BETHESDA_CENTER_X,
  BETHESDA_CENTER_Z,
  BETHESDA_TERRACE_Y,
  HEROD_FORECOURT,
  HEROD_MARKET,
  HEROD_PALACE_CENTER_X,
  HEROD_PALACE_MAX_X,
  HEROD_PALACE_MAX_Z,
  HEROD_PALACE_MIN_X,
  HEROD_PALACE_MIN_Z,
  JERUSALEM_LANDMARKS,
  KIDRON_TOMBS_X,
  KIDRON_TOMBS_Z,
  SILOAM_CENTER_X,
  SILOAM_CENTER_Z,
  SILOAM_ROT_Y,
  SILOAM_TERRACE_Y,
  TEMPLE_ALTAR_X,
  TEMPLE_ALTAR_HEIGHT,
  TEMPLE_COURT_X,
  TEMPLE_COURT_Z,
  TEMPLE_MOUNT_SKEW_RAD,
  TEMPLE_SANCT_X,
  buildTerrainGeometry,
  createFocusedTerrainAxis,
  fbm2D,
  getTerrainHeight,
  sampleKidronPathPoints,
  samplePilgrimageRoadPoints,
  templeMountToWorld,
  worldToTempleMount,
} from './jerusalemHeightfield';
import {
  createMarbleTextureSet,
  createTempleVeilTexture,
  createTerracottaTextureSet,
} from './jerusalemTextures';
import {
  HEROD_STREETS,
  HEROD_STREET_HALF_WIDTH_M,
  addHerodPalaceDetails,
  addHerodPlazas,
  addOuterLandscape,
  addWesternWallShops,
  fillCityPockets,
  getHerodTreeGroundY,
  isInsidePad,
  subdivideStreet,
  type CityPocket,
  type HerodDetailContext,
  type PlazaRecord,
} from './jerusalem/herodCityDetails';
import { addTreeGroves } from './shared/sharedEffects';
import { createWorldScaledBoxGeometry as createOpenBottomBoxGeometry } from './shared/sharedGeometry';
import { StaticBoxBatcher } from './shared/sharedGeometry';
import {
  createUrbanGroundMaskTexture,
  generateAlleyNetwork,
  populateWalledCityFabric,
  type PlacedHouseRecord,
} from './shared/sharedHouseKit';
import { createMasonryMaterial } from './shared/sharedMasonry';
import {
  createAltarSmokeAndEmbers,
  createAtmosphericSkyMaterial,
  createHerodianAshlarMaterial,
  createLimestoneTerrainMaterial,
  createNaturalQuarryRockMaterial,
  createSharedUniforms,
  createSiloamWaterMaterial,
  type SceneAtmosphereParams,
  type ShaderLightingUniforms,
} from './jerusalemShaders';

export type SceneQuality = 'standard' | 'cinematic';

const [HEROD_TM_NW_X, , HEROD_TM_NW_Z] = templeMountToWorld(-140, 0, -224);
const [HEROD_TM_SE_X, , HEROD_TM_SE_Z] = templeMountToWorld(140, 0, 224);
export const HEROD_WALL_PATH: [number, number][] = [
  [HEROD_TM_NW_X, HEROD_TM_NW_Z],
  [-295, -195],
  [-395, -95],
  [-440, 110],
  [-730, 175],
  [-745, 520],
  [-660, 700],
  [-245, 780],
  [-115, 905],
  [55, 885],
  [138, 620],
  [HEROD_TM_SE_X, HEROD_TM_SE_Z],
];

export interface HuldaApproachMetrics {
  doubleFootY: number;
  doubleFootMaxTerrainY: number;
  tripleFootY: number;
  t4TopY: number;
  tripleFootMaxTerrainY: number;
  roadPortalGapM: number;
  t4LeftParapetRightEdgeX: number;
  t4RightParapetLeftEdgeX: number;
  roadStairEndY: number;
  roadStairFootX: number;
  roadStairFootZ: number;
  northRoadSlabTopY: number;
  northRoadSlabDistToTripleGateM: number;
  roadStairHorizGapM: number;
}

export interface JerusalemWorld {
  /** Emitted plaza shells and the use given to every leftover pocket (read by the AD 30 gates). */
  urban: { plazas: PlazaRecord[]; pockets: CityPocket[] };
  group: THREE.Group;
  sharedUniforms: ShaderLightingUniforms;
  skyMat: THREE.ShaderMaterial;
  altarParticleMat: THREE.ShaderMaterial;
  huldaMetrics: HuldaApproachMetrics;
  placedHouses: PlacedHouseRecord[];
  stats: {
    triangles: number;
    drawCalls: number;
  };
}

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

/** Scales BoxGeometry face UVs by metric dimensions so textures never stretch across long roofs/walls. */
function createWorldScaledBoxGeometry(
  w: number,
  h: number,
  d: number,
  tileSizeM: number,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  // Three.js BoxGeometry face order (4 verts each): +X, -X, +Y, -Y, +Z, -Z
  const faceDims: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let face = 0; face < 6; face += 1) {
    const [su, sv] = faceDims[face];
    const uScale = su / tileSizeM;
    const vScale = sv / tileSizeM;
    const base = face * 4;
    for (let k = 0; k < 4; k += 1) {
      uv.setXY(base + k, uv.getX(base + k) * uScale, uv.getY(base + k) * vScale);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Fluted column with entasis. 28 radial segments land exactly on the 14 flute ridges and hollows,
 * so the profile stays crisp at a sixth of the former 1,008 triangles; ends are hidden by plinth/capital.
 */
function createFlutedColumnGeometry(
  radius = 1.15,
  height = 16,
  radialSegments = 28,
  heightSegments = 3,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius * 0.87, radius, height, radialSegments, heightSegments, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const r = Math.hypot(px, pz);
    if (r < 1e-4) continue;
    const t = Math.min(1, Math.max(0, (py + height * 0.5) / height));
    const entasis = 1 + Math.sin(t * Math.PI) * 0.048;
    const ang = Math.atan2(pz, px);
    const flute = 1 - Math.pow(Math.abs(Math.sin(ang * 7)), 0.72) * 0.068 * Math.sin(t * Math.PI);
    pos.setX(i, px * entasis * flute);
    pos.setZ(i, pz * entasis * flute);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCorinthianCapitalGeometry(radius = 1.15): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius * 1.48, radius * 0.88, radius * 1.65, 10, 1);
  geo.computeVertexNormals();
  return geo;
}

/** Builds sculpted layered limestone quarry bluff for Golgotha (NOT a smooth egg!). */
function createQuarryRockGeometry(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  detail = 3,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const n1 = fbm2D(px * 1.8 + seed, pz * 1.8 - seed * 0.7, 4);
    const n2 = fbm2D(py * 2.5 - seed * 0.3, (px + pz) * 1.6, 3);
    // Horizontal sedimentary limestone quarry ledges!
    const strataStep = Math.sin(py * 7.5 + n1 * 2.0) * 0.065;
    const disp = 0.88 + n1 * 0.24 + n2 * 0.14 + strataStep;
    // Flatten crest gently so the 3 crosses sit naturally on solid stone
    const yShape = py > 0.42 ? 0.42 + (py - 0.42) * 0.46 : py;
    pos.setXYZ(i, px * rx * disp, yShape * ry * disp, pz * rz * disp);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Helper to build a subdivided trapezoidal horizontal plane (water surface / basin bed). */
function createTrapezoidPlaneGeometry(
  northWidth: number,
  southWidth: number,
  length: number,
  segX = 28,
  segZ = 20,
): THREE.BufferGeometry {
  const cols = segX + 1;
  const rows = segZ + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  for (let iz = 0; iz < rows; iz += 1) {
    const vz = iz / segZ; // 0 = north (-length/2), 1 = south (+length/2)
    const z = -length * 0.5 + vz * length;
    const w = northWidth + (southWidth - northWidth) * vz;
    for (let ix = 0; ix < cols; ix += 1) {
      const ux = ix / segX;
      const x = -w * 0.5 + ux * w;
      const idx = iz * cols + ix;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = 0;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = ux;
      uvs[idx * 2 + 1] = vz;
    }
  }

  for (let iz = 0; iz < segZ; iz += 1) {
    for (let ix = 0; ix < segX; ix += 1) {
      const a = iz * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Helper to populate an InstancedMesh from an array of Matrix4 transforms. */
function makeInstanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  matrices: THREE.Matrix4[],
  castShadow = true,
  receiveShadow = true,
): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, matrices.length);
  for (let i = 0; i < matrices.length; i += 1) {
    im.setMatrixAt(i, matrices[i]);
  }
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = castShadow;
  im.receiveShadow = receiveShadow;
  return im;
}

export function buildJerusalemWorld(
  quality: SceneQuality,
  initialAtmosphere: SceneAtmosphereParams,
  externalShared?: ShaderLightingUniforms,
  skipSkyDome = false,
  showCertainty = false,
): JerusalemWorld {
  const rng = mulberry32(70);
  const group = new THREE.Group();
  const shared = externalShared ?? createSharedUniforms(initialAtmosphere);

  // 1. Physical Sky Dome (Rayleigh/Mie + Clouds + Night Stars)
  const skyMat = createAtmosphericSkyMaterial(initialAtmosphere, shared);
  if (!skipSkyDome) {
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(5400, 32, 20), skyMat);
    skyDome.frustumCulled = false;
    group.add(skyDome);
  }

  // 2. Infinite-Detail Triplanar Judean Limestone Terrain
  const terrainSegs = quality === 'cinematic' ? 200 : 160;
  // ~10 m cells across the city and Kidron so rendered ground matches the heights used for seating
  const terrainGeo = buildTerrainGeometry(terrainSegs, getTerrainHeight, {
    x: createFocusedTerrainAxis(terrainSegs, -780, 480, 0.77),
    z: createFocusedTerrainAxis(terrainSegs, -500, 920, 0.8),
  });
  const terrainMat = createLimestoneTerrainMaterial(shared, 1.0, undefined, { valleyFill: 0.34, urbanPale: 0.62 });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  // 3. Shared Procedural Masonry & Architecture Materials (realistic Herodian block scale!)
  const mAshlar = createHerodianAshlarMaterial('#cbb694', '#86745b', 4.2, 1.65, shared, 115, 0.56, 0.7);
  const mWhitewash = createHerodianAshlarMaterial('#ebe4d6', '#c8bfa8', 3.2, 1.6, shared, 175, 0.2);
  const mWall = createHerodianAshlarMaterial('#a89578', '#6f604b', 3.6, 1.45, shared, 65, 0.48, 0.7);
  const mCourtyard = createHerodianAshlarMaterial('#d5c7af', '#ab9b82', 3.2, 3.2, shared, 165, 0.28, 0.45);
  const marbleTex = createMarbleTextureSet(1, 1);
  const mMarble = new THREE.MeshStandardMaterial({
    color: '#f3ede0',
    ...marbleTex,
    bumpScale: 0.14,
    roughness: 0.85,
    metalness: 0.04,
    envMapIntensity: 0.85,
  });
  const mGold = new THREE.MeshStandardMaterial({
    color: '#ebc04a',
    roughness: 0.22,
    metalness: 0.9,
    envMapIntensity: 1.35,
  });
  const mBronze = new THREE.MeshStandardMaterial({
    color: '#78512e',
    roughness: 0.36,
    metalness: 0.8,
    envMapIntensity: 1.15,
  });
  const terracottaTex = createTerracottaTextureSet(1, 1);
  const mTerracotta = new THREE.MeshStandardMaterial({
    color: terracottaTex.map ? '#ffffff' : '#8f442a',
    ...terracottaTex,
    bumpScale: 0.22,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.65,
  });

  // Batches static boxes by (parent, material, shadow flags) with metric world-space UVs
  const batcher = new StaticBoxBatcher();
  const addBoxMesh = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rotY = 0,
    castShadow = true,
    receiveShadow = true,
  ): void => {
    const tileSizeM =
      mat === mTerracotta ? 6.0 : mat === mMarble ? 8.0 : 10.0;
    const geo = createWorldScaledBoxGeometry(w, h, d, tileSizeM);
    batcher.add(parent, geo, x, y, z, mat, rotY, castShadow, receiveShadow);
  };
  const mPoolBed = new THREE.MeshStandardMaterial({
    color: '#3b4a4b',
    roughness: 0.88,
    metalness: 0.02,
  });
  const veilTex = createTempleVeilTexture();
  const mVeil = new THREE.MeshStandardMaterial({
    color: veilTex.map ? '#ffffff' : '#5e2348',
    ...veilTex,
    bumpScale: 0.16,
    roughness: 0.86,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const mDarkInterior = new THREE.MeshStandardMaterial({
    color: '#1e150e',
    roughness: 0.95,
  });
  const mAwning = new THREE.MeshStandardMaterial({
    color: '#9c7853',
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const mRomanRed = new THREE.MeshStandardMaterial({
    color: '#8f2220',
    roughness: 0.75,
  });
  const mCrossWood = new THREE.MeshStandardMaterial({
    color: '#3b2312',
    roughness: 0.93,
  });
  const mTitulus = new THREE.MeshStandardMaterial({
    color: '#d9c8a2',
    roughness: 0.88,
  });
  const mRock = createNaturalQuarryRockMaterial(shared, '#eceae4');
  const mWater = createSiloamWaterMaterial(shared);
  const mEmber = new THREE.MeshStandardMaterial({
    color: '#ff962e',
    emissive: '#ff5d08',
    emissiveIntensity: 3.4,
    roughness: 0.5,
  });

  // Shared Reusable Helper Matrices
  const dummy = new THREE.Object3D();
  const colMatrices: THREE.Matrix4[] = [];
  const capMatrices: THREE.Matrix4[] = [];
  const baseMatrices: THREE.Matrix4[] = [];
  const tmStepMatrices: THREE.Matrix4[] = [];
  const extStepMatrices: THREE.Matrix4[] = [];
  const siloamStepMatrices: THREE.Matrix4[] = [];
  const roadSlabMatrices: THREE.Matrix4[] = [];
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  // Walls and paving sink into the ground, so their undersides are never drawn
  const groundedBoxGeo = createOpenBottomBoxGeometry(1, 1, 1, 1, true);

  const pushColumn = (
    worldX: number,
    worldBaseY: number,
    worldZ: number,
    height: number,
    radius = 1.15,
    rotY = 0,
  ) => {
    dummy.rotation.set(0, rotY, 0);
    // Plinth base
    dummy.position.set(worldX, worldBaseY + 0.9, worldZ);
    dummy.scale.set(radius * 1.1, 1, radius * 1.1);
    dummy.updateMatrix();
    baseMatrices.push(dummy.matrix.clone());
    // Fluted shaft
    dummy.position.set(worldX, worldBaseY + height * 0.5, worldZ);
    dummy.scale.set(radius / 1.15, height / 16, radius / 1.15);
    dummy.updateMatrix();
    colMatrices.push(dummy.matrix.clone());
    // Corinthian capital
    dummy.position.set(worldX, worldBaseY + height - 0.5, worldZ);
    dummy.scale.set(radius / 1.15, radius / 1.15, radius / 1.15);
    dummy.updateMatrix();
    capMatrices.push(dummy.matrix.clone());
  };

  // =========================================================================
  // A. TEMPLE MOUNT & HEROD'S TEMPLE (Hero Architectural Showcase)
  // =========================================================================
  const tmGroup = new THREE.Group();
  tmGroup.rotation.y = TEMPLE_MOUNT_SKEW_RAD;
  const tmGround = getTerrainHeight(0, 0);
  const tmTop = JERUSALEM_LANDMARKS.templeTopY;
  const tmBase = tmGround - 70;
  const tmH = tmTop - tmBase;
  const tmW = 280;
  const tmL = 448;
  group.add(tmGroup);

  // Massive bossed Herodian retaining wall platform
  addBoxMesh(tmGroup, tmW, tmH, tmL, 0, (tmTop + tmBase) * 0.5, 0, mAshlar, 0, true, true);
  // Courtyard stone paving slab
  addBoxMesh(tmGroup, tmW - 8, 1.4, tmL - 8, 0, tmTop + 0.7, 0, mCourtyard, 0, false, true);

  // Monumental buttress pilasters & upper cornice along all retaining walls
  for (let lz = -212; lz <= 212; lz += 26) {
    addBoxMesh(tmGroup, 3.8, tmH, 4.4, tmW * 0.5 + 1.5, (tmTop + tmBase) * 0.5, lz, mAshlar);
    addBoxMesh(tmGroup, 3.8, tmH, 4.4, -tmW * 0.5 - 1.5, (tmTop + tmBase) * 0.5, lz, mAshlar);
  }
  // South retaining wall buttress pilasters placed STRICTLY CLEAR of all 5 Hulda gate portals [-48,-24,54,70,86]!
  for (const lx of [-126, -100, -74, -36, -8, 20, 42, 62, 78, 98, 124]) {
    addBoxMesh(tmGroup, 4.0, tmH, 3.6, lx, (tmTop + tmBase) * 0.5, tmL * 0.5 + 1.5, mAshlar);
  }
  addBoxMesh(tmGroup, tmW + 6, 3.2, tmL + 6, 0, tmTop - 1.2, 0, mMarble, 0, false, true);

  // Outer crenellated parapet battlements
  addBoxMesh(tmGroup, 3.2, 4.2, tmL, tmW * 0.5 - 1.6, tmTop + 2.8, 0, mAshlar);
  addBoxMesh(tmGroup, 3.2, 4.2, tmL, -tmW * 0.5 + 1.6, tmTop + 2.8, 0, mAshlar);
  addBoxMesh(tmGroup, tmW, 4.2, 3.2, 0, tmTop + 2.8, -tmL * 0.5 + 1.6, mAshlar);

  // Robinson's Arch monumental bridge stub on SW retaining wall (w=28, centered at -152 -> overlaps pier)
  addBoxMesh(tmGroup, 28, 22, 18, -tmW * 0.5 - 12, tmTop - 14, 178, mAshlar);
  addBoxMesh(tmGroup, 14, 48, 18, -tmW * 0.5 - 32, tmTop - 32, 178, mAshlar);

  // Shared Hulda Terraces & Main Stair Elevations (single source of truth -> ZERO dirt strips or sand cuts!)
  const terraceDefs: Array<[number, number]> = [
    [-78, -40], // T1 West Double Gate
    [-32, 4],   // T2 East Double Gate
    [12, 36],   // T3 Mid Terrace
    [44, 98],   // T4 Triple Gate
  ];
  const terraceStartZ = 254.8;
  const terraceEndZ = 268.0;
  const terraceDepth = terraceEndZ - terraceStartZ; // 13.2m
  const terraceZ = (terraceStartZ + terraceEndZ) * 0.5; // 261.4m
  const maxTerrainOverGrid = (xs: ReadonlyArray<number>, zs: ReadonlyArray<number>) => {
    let maxY = -Infinity;
    for (const lx of xs) {
      for (const lz of zs) {
        const [wx, , wz] = templeMountToWorld(lx, 0, lz);
        const cy = getTerrainHeight(wx, wz);
        if (cy > maxY) maxY = cy;
      }
    }
    return maxY;
  };
  const terraceTops = terraceDefs.map(([lx0, lx1]) =>
    maxTerrainOverGrid([lx0, (lx0 + lx1) * 0.5, lx1], [terraceStartZ, terraceZ, terraceEndZ]) + 0.45,
  );
  const doubleFootMaxTerrainY = maxTerrainOverGrid([-72, -54, -36, -18, 0], [254.5, 256.5, 258.5]);
  const tripleFootMaxTerrainY = maxTerrainOverGrid([43, 56, 70, 84, 97], [254.5, 256.5, 258.5]);
  const doubleFootY = Math.max(terraceTops[0], terraceTops[1], doubleFootMaxTerrainY + 0.45);
  terraceTops[1] = doubleFootY;
  const tripleFootY = Math.max(terraceTops[3], tripleFootMaxTerrainY + 0.45);
  terraceTops[3] = tripleFootY;
  const roadPortalGapM = 11.0;
  // Measured directly from emitted geometry (updated inside the emitting loops below!)
  let measuredLeftParapetEndX = 0;
  let measuredRightParapetStartX = 0;
  let measuredT4DeckTopY = 0;
  let measuredTripleBottomStepTopY = 0;

  // Southern Hulda Steps: upper landing aligned to gate sill (tmTop - 22.5) so all 5 portals stay open,
  // descending continuously (stepRise <= 0.45 m) directly onto the shared Hulda terraces at lz=256!
  const huldaZStart = tmL * 0.5;
  const huldaSillY = tmTop - 22.5;
  const huldaRunStart = huldaZStart + 5; // 229 (leaves 5 m flat upper landing before portals)
  const huldaRunEnd = huldaZStart + 32;  // 256 (overlaps terraceStartZ=254.8 by 1.2m!)
  const huldaSpecs = [
    { cx: -36, width: 72, footY: doubleFootY }, // Double Gate -> T1/T2 shared apron
    { cx: 70, width: 54, footY: tripleFootY },  // Triple Gate -> T4 exact shared elevation
  ];
  for (const spec of huldaSpecs) {
    const footY = spec.footY;
    const baseBot = footY - 16;

    // Flat upper landing directly below portals (top = huldaSillY)
    const landH = huldaSillY - baseBot;
    dummy.position.set(spec.cx, baseBot + landH * 0.5, huldaZStart + 2.5);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(spec.width, landH, 5.4);
    dummy.updateMatrix();
    extStepMatrices.push(dummy.matrix.clone());

    const drop = Math.max(2, huldaSillY - footY);
    const count = Math.ceil(drop / 0.45);
    const rise = drop / count;
    const tread = (huldaRunEnd - huldaRunStart) / count;
    for (let s = 0; s < count; s += 1) {
      const topY = huldaSillY - (s + 1) * rise;
      if (spec.cx === 70 && s === count - 1) measuredTripleBottomStepTopY = topY;
      const h = Math.max(0.5, topY - baseBot);
      const sz = huldaRunStart + (s + 0.5) * tread;
      dummy.position.set(spec.cx, baseBot + h * 0.5, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(spec.width, h, tread + 0.28);
      dummy.updateMatrix();
      extStepMatrices.push(dummy.matrix.clone());
      // Contrasting pale marble tread nosing band on every 2nd step so stairs read crisply!
      if (s % 2 === 0) {
        addBoxMesh(tmGroup, spec.width + 0.2, 0.14, tread + 0.18, spec.cx, topY + 0.04, sz + 0.06, mMarble, 0, false, true);
      }
    }
    // Stepped ashlar cheek parapet walls framing both edges of each monumental Hulda stairway
    for (const side of [-1, 1]) {
      const cheekX = spec.cx + side * (spec.width * 0.5 + 0.7);
      const upperH = huldaSillY + 1.4 - baseBot;
      addBoxMesh(tmGroup, 1.4, upperH, 9.0, cheekX, baseBot + upperH * 0.5, huldaRunStart + 2.0, mAshlar, 0, true, true);
      const lowerH = (huldaSillY + footY) * 0.5 + 1.2 - baseBot;
      addBoxMesh(tmGroup, 1.4, lowerH, 18.0, cheekX, baseBot + lowerH * 0.5, huldaRunStart + 15.0, mAshlar, 0, true, true);
    }
  }
  // Hulda arched gate dark portals in southern retaining wall (fully visible above upper landing!)
  for (const gx of [-48, -24, 54, 70, 86]) {
    addBoxMesh(tmGroup, 9.5, 13, 2.5, gx, tmTop - 16, tmL * 0.5 + 0.8, mDarkInterior, 0, false, false);
  }

  // Royal Stoa (3-tier Southern Basilica with fluted colonnade & roof extending north to z=163 over outer columns)
  const stoaZ = tmL * 0.5 - 24; // 200
  const stoaH = 22;
  addBoxMesh(tmGroup, tmW - 8, stoaH, 36, 0, tmTop + stoaH * 0.5, stoaZ, mAshlar);
  addBoxMesh(tmGroup, tmW - 2, 3.2, 58, 0, tmTop + stoaH + 1.5, stoaZ - 8, mMarble);
  addBoxMesh(tmGroup, tmW - 4, 4.8, 58, 0, tmTop + stoaH + 4.8, stoaZ - 8, mTerracotta);
  // Clerestory upper nave
  addBoxMesh(tmGroup, tmW * 0.72, 9.5, 16, 0, tmTop + stoaH + 10.5, stoaZ, mMarble);
  addBoxMesh(tmGroup, tmW * 0.75, 4.2, 19, 0, tmTop + stoaH + 16.5, stoaZ, mTerracotta);
  for (let lx = -126; lx <= 126; lx += 14) {
    const [wx, wy, wz] = templeMountToWorld(lx, tmTop + 1.2, stoaZ - 20);
    pushColumn(wx, wy, wz, 21, 1.45, TEMPLE_MOUNT_SKEW_RAD);
    const [wx2, wy2, wz2] = templeMountToWorld(lx, tmTop + 1.2, stoaZ - 32);
    pushColumn(wx2, wy2, wz2, 21, 1.35, TEMPLE_MOUNT_SKEW_RAD);
  }

  // Solomon's Portico (East Colonnade — leave clearance directly before Beautiful Gate steps)
  for (let lz = -196; lz <= 168; lz += 15) {
    const [wx2, wy2, wz2] = templeMountToWorld(tmW * 0.5 - 9, tmTop + 1.2, lz);
    pushColumn(wx2, wy2, wz2, 16.5, 1.15, TEMPLE_MOUNT_SKEW_RAD);
    if (Math.abs(lz - TEMPLE_COURT_Z) < 11) continue;
    const [wx, wy, wz] = templeMountToWorld(tmW * 0.5 - 20, tmTop + 1.2, lz);
    pushColumn(wx, wy, wz, 16.5, 1.22, TEMPLE_MOUNT_SKEW_RAD);
  }
  addBoxMesh(tmGroup, 20, 2.4, 386, tmW * 0.5 - 12, tmTop + 18.2, -14, mAshlar);
  addBoxMesh(tmGroup, 22, 2.0, 388, tmW * 0.5 - 12, tmTop + 20.1, -14, mTerracotta);

  // West & North Porticoes (outer parapet support walls + trimmed corner roof to prevent overlap)
  for (let lz = -196; lz <= 168; lz += 17) {
    const [wx, wy, wz] = templeMountToWorld(-tmW * 0.5 + 17, tmTop + 1.2, lz);
    pushColumn(wx, wy, wz, 15, 1.15, TEMPLE_MOUNT_SKEW_RAD);
  }
  addBoxMesh(tmGroup, 3.2, 15.4, 386, -tmW * 0.5 + 3.2, tmTop + 8.9, -14, mAshlar);
  const westRoofStart = -tmL * 0.5 + 19.5; // -204.5 (clears North portico roof edge)
  const westRoofEnd = 179;
  const westRoofLen = westRoofEnd - westRoofStart;
  const westRoofMidZ = (westRoofStart + westRoofEnd) * 0.5;
  addBoxMesh(tmGroup, 17, 2.2, westRoofLen, -tmW * 0.5 + 10.5, tmTop + 16.6, westRoofMidZ, mAshlar);
  addBoxMesh(tmGroup, 19, 1.8, westRoofLen, -tmW * 0.5 + 10.5, tmTop + 18.3, westRoofMidZ, mTerracotta);

  for (let lx = -120; lx <= 120; lx += 18) {
    const [wx, wy, wz] = templeMountToWorld(lx, tmTop + 1.2, -tmL * 0.5 + 18);
    pushColumn(wx, wy, wz, 15, 1.15, TEMPLE_MOUNT_SKEW_RAD);
  }
  addBoxMesh(tmGroup, tmW - 8, 15.4, 3.2, 0, tmTop + 8.9, -tmL * 0.5 + 3.2, mAshlar);
  addBoxMesh(tmGroup, tmW - 8, 2.2, 17, 0, tmTop + 16.6, -tmL * 0.5 + 11, mAshlar);
  addBoxMesh(tmGroup, tmW - 6, 1.8, 19, 0, tmTop + 18.3, -tmL * 0.5 + 11, mTerracotta);

  // Two-Tier Inner Sacred Precinct: Court of Priests/Israel + Court of Women (여인의 뜰)
  const courtX = TEMPLE_COURT_X; // -8 (x: -83 .. +67)
  const courtZ = TEMPLE_COURT_Z; // -18 (z: -72 .. +36)
  const courtY = JERUSALEM_LANDMARKS.courtY; // tmTop + 6.5
  const womenY = tmTop + 2.8;
  const womenMinX = courtX + 75; // +67
  const womenMaxX = 112; // clear of Solomon's Portico columns at +120 & +131
  const womenW = womenMaxX - womenMinX; // 45
  const womenCenterX = (womenMinX + womenMaxX) * 0.5; // +89.5

  // Inner Court platform
  addBoxMesh(tmGroup, 154, 6.5, 108, courtX, tmTop + 3.25, courtZ, mCourtyard);
  // Court of Women lower terrace platform
  addBoxMesh(tmGroup, womenW, 2.8, 108, womenCenterX, tmTop + 1.4, courtZ, mCourtyard);

  // Soreg outer low marble balustrade enclosing all 4 sides of both courts
  const soregMinX = courtX - 80; // -88
  const soregMaxX = womenMaxX + 6; // +118
  const soregW = soregMaxX - soregMinX;
  const soregCenterX = (soregMinX + soregMaxX) * 0.5;
  addBoxMesh(tmGroup, soregW, 2.6, 1.4, soregCenterX, tmTop + 2.5, courtZ - 60, mMarble);
  addBoxMesh(tmGroup, soregW, 2.6, 1.4, soregCenterX, tmTop + 2.5, courtZ + 60, mMarble);
  addBoxMesh(tmGroup, 1.4, 2.6, 120, soregMinX, tmTop + 2.5, courtZ, mMarble);
  // East Soreg split cleanly around Beautiful Gate opening
  addBoxMesh(tmGroup, 1.4, 2.6, 50, soregMaxX, tmTop + 2.5, courtZ - 35, mMarble);
  addBoxMesh(tmGroup, 1.4, 2.6, 50, soregMaxX, tmTop + 2.5, courtZ + 35, mMarble);

  // Inner Court walls with marble coping
  addBoxMesh(tmGroup, 154, 19, 4.5, courtX, tmTop + 13, courtZ - 52, mAshlar);
  addBoxMesh(tmGroup, 154, 19, 4.5, courtX, tmTop + 13, courtZ + 52, mAshlar);
  addBoxMesh(tmGroup, 4.5, 19, 108, courtX - 75, tmTop + 13, courtZ, mAshlar);
  addBoxMesh(tmGroup, 4.5, 19, 108, womenMinX, tmTop + 13, courtZ, mAshlar);
  addBoxMesh(tmGroup, 156, 2.0, 5.5, courtX, tmTop + 23, courtZ - 52, mMarble);
  addBoxMesh(tmGroup, 156, 2.0, 5.5, courtX, tmTop + 23, courtZ + 52, mMarble);

  // Court of Women perimeter walls (N, S, and split East wall flush with Beautiful Gate jambs)
  addBoxMesh(tmGroup, womenW, 16, 3.8, womenCenterX, tmTop + 10.8, courtZ - 52, mAshlar);
  addBoxMesh(tmGroup, womenW, 16, 3.8, womenCenterX, tmTop + 10.8, courtZ + 52, mAshlar);
  addBoxMesh(tmGroup, 3.8, 16, 43, womenMaxX, tmTop + 10.8, courtZ - 32.5, mAshlar);
  addBoxMesh(tmGroup, 3.8, 16, 43, womenMaxX, tmTop + 10.8, courtZ + 32.5, mAshlar);
  addBoxMesh(tmGroup, womenW + 1.5, 1.6, 4.8, womenCenterX, tmTop + 19.2, courtZ - 52, mMarble);
  addBoxMesh(tmGroup, womenW + 1.5, 1.6, 4.8, womenCenterX, tmTop + 19.2, courtZ + 52, mMarble);

  // Gilded inner-court gates, three on each long side (Josephus, War 5.201-206)
  for (const gxLocal of [courtX - 48, courtX - 8, courtX + 32]) {
    for (const side of [-1, 1]) {
      const fz = courtZ + side * 54.4;
      addBoxMesh(tmGroup, 13, 21, 2.2, gxLocal, tmTop + 12, fz, mMarble);
      addBoxMesh(tmGroup, 7.2, 13, 0.8, gxLocal, tmTop + 8.6, fz + side * 1.2, mGold, 0, false, true);
      addBoxMesh(tmGroup, 9.4, 1.1, 1.0, gxLocal, tmTop + 15.8, fz + side * 1.2, mGold, 0, false, true);
      addBoxMesh(tmGroup, 14.4, 1.6, 3.4, gxLocal, tmTop + 23.2, fz, mMarble);
    }
  }
  // Sanctuary flank pilasters, high windows and roof parapet
  for (let b = 0; b <= 6; b += 1) {
    for (const side of [-1, 1]) {
      const pxLocal = TEMPLE_SANCT_X - 26 + b * 7.8;
      addBoxMesh(tmGroup, 1.5, 21, 1.0, pxLocal, courtY + 41.8, courtZ + side * 18.3, mMarble);
      addBoxMesh(tmGroup, 1.5, 24, 1.0, pxLocal, courtY + 17.4, courtZ + side * 22.3, mAshlar);
      if (b < 6) addBoxMesh(tmGroup, 1.7, 5.5, 0.4, pxLocal + 3.9, courtY + 42, courtZ + side * 18.1, mDarkInterior, 0, false, false);
    }
  }
  // Royal Stoa: outer pilaster order and clerestory windows
  for (let lx = -129; lx <= 129; lx += 12.9) {
    addBoxMesh(tmGroup, 2.2, 20, 1.0, lx, tmTop + 11, stoaZ + 18.4, mMarble);
    if (Math.abs(lx) < 96) {
      for (const side of [-1, 1]) addBoxMesh(tmGroup, 3.2, 4.6, 0.4, lx + 3, tmTop + stoaH + 11.5, stoaZ + side * 8.1, mDarkInterior, 0, false, false);
    }
    if (lx < 125) addBoxMesh(tmGroup, 2.6, 6, 0.4, lx + 6.45, tmTop + 12.5, stoaZ + 18.1, mDarkInterior, 0, false, false);
  }

  // 4 Corner Chambers inside the Court of Women (Nazarites, Wood, Lepers, Oils)
  for (const [cx, cz] of [
    [womenMinX + 7, courtZ - 46],
    [womenMinX + 7, courtZ + 46],
    [womenMaxX - 7, courtZ - 46],
    [womenMaxX - 7, courtZ + 46],
  ]) {
    addBoxMesh(tmGroup, 13, 13, 13, cx, womenY + 6.5, cz, mAshlar);
    addBoxMesh(tmGroup, 14, 1.4, 14, cx, womenY + 13.7, cz, mMarble);
  }

  // Nicanor Gatehouse (between Court of Women and Inner Court)
  addBoxMesh(tmGroup, 14, 28, 26, womenMinX, tmTop + 17, courtZ, mMarble);
  addBoxMesh(tmGroup, 15.2, 2.4, 27.4, womenMinX, tmTop + 31.4, courtZ, mGold);
  addBoxMesh(tmGroup, 1.8, 17, 11, womenMinX + 7.2, tmTop + 14.5, courtZ, mGold);

  // 15 Semicircular Levitical Steps descending from Nicanor Gate to Court of Women (instanced)
  const nicanorCount = 15;
  const nicanorRise = (courtY - womenY) / nicanorCount;
  for (let s = 0; s < nicanorCount; s += 1) {
    const t = (s + 1) / nicanorCount; // 0 = top near gate, 1 = bottom in Court of Women
    const topY = courtY - s * nicanorRise;
    const h = Math.max(0.25, topY - womenY);
    const stepX = womenMinX + 7.8 + s * 0.85;
    const stepW = 18 + Math.sin(t * Math.PI * 0.5) * 16;
    dummy.position.set(stepX, womenY + h * 0.5, courtZ);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.05, h, stepW);
    dummy.updateMatrix();
    tmStepMatrices.push(dummy.matrix.clone());
  }

  // Beautiful Gate (East entrance to Court of Women) + doors seated flush on womenY + 4 outer steps
  addBoxMesh(tmGroup, 10, 24, 22, womenMaxX, tmTop + 14.8, courtZ, mMarble);
  addBoxMesh(tmGroup, 11.2, 2.2, 23.4, womenMaxX, tmTop + 27.6, courtZ, mGold);
  addBoxMesh(tmGroup, 1.6, 16, 10, womenMaxX + 5.2, womenY + 8.0, courtZ, mGold);
  for (let s = 0; s < 4; s += 1) {
    const topY = womenY - s * 0.35;
    const h = Math.max(0.2, topY - (tmTop + 1.4));
    dummy.position.set(womenMaxX + 5.8 + s * 1.1, tmTop + 1.4 + h * 0.5, courtZ);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1.2, h, 16);
    dummy.updateMatrix();
    tmStepMatrices.push(dummy.matrix.clone());
  }

  // Eastern Gate / Shushan Gate (Golden Gate) — towers grounded to tmBase, threshold at tmTop - 20,
  // solid outer landing + 2-flight switchback stairs descending cleanly to Kidron Valley path!
  const gateSillY = tmTop - 20;
  const egTowerTop = tmTop + 18;
  const egTowerH = egTowerTop - tmBase;
  addBoxMesh(tmGroup, 10, egTowerH, 9, tmW * 0.5 + 3.2, tmBase + egTowerH * 0.5, courtZ - 11, mAshlar);
  addBoxMesh(tmGroup, 10, egTowerH, 9, tmW * 0.5 + 3.2, tmBase + egTowerH * 0.5, courtZ + 11, mAshlar);
  addBoxMesh(tmGroup, 12, 3.6, 30, tmW * 0.5 + 3.2, tmTop + 19.2, courtZ, mMarble);
  addBoxMesh(tmGroup, 2.6, 14, 6.2, tmW * 0.5 + 1.8, gateSillY + 7.0, courtZ - 4.4, mDarkInterior, 0, false, false);
  addBoxMesh(tmGroup, 2.6, 14, 6.2, tmW * 0.5 + 1.8, gateSillY + 7.0, courtZ + 4.4, mDarkInterior, 0, false, false);

  const [egFootX, , egFootZ] = templeMountToWorld(163, 0, -6);
  const egFootY = getTerrainHeight(egFootX, egFootZ) + 0.45;
  const egBaseBot = Math.min(tmBase, egFootY - 12);
  const egTotalDrop = Math.max(4, gateSillY - egFootY);
  const egHalfDrop = egTotalDrop * 0.5;
  const egMidY = gateSillY - egHalfDrop;
  const egStepsPerFlight = Math.ceil(egHalfDrop / 0.44);
  const egRise = egHalfDrop / egStepsPerFlight;
  const egTread = 18 / egStepsPerFlight;

  // Solid upper landing outside Eastern Gate (lx 148.2..160.2, lz -27..-9)
  const egUpperLandH = gateSillY - egBaseBot;
  addBoxMesh(tmGroup, 12, egUpperLandH, 18, 154.2, egBaseBot + egUpperLandH * 0.5, courtZ, mAshlar);

  // Upper flight descending southward (lx 148.2..154.2, lz -9 -> +9)
  for (let s = 0; s < egStepsPerFlight; s += 1) {
    const topY = gateSillY - (s + 1) * egRise;
    const h = Math.max(0.5, topY - egBaseBot);
    dummy.position.set(151.2, egBaseBot + h * 0.5, -9 + (s + 0.5) * egTread);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(6.0, h, egTread + 0.18);
    dummy.updateMatrix();
    extStepMatrices.push(dummy.matrix.clone());
  }
  // Intermediate landing (lx 148.2..160.2, lz +9..+15)
  const egMidLandH = egMidY - egBaseBot;
  addBoxMesh(tmGroup, 12, egMidLandH, 6, 154.2, egBaseBot + egMidLandH * 0.5, 12, mAshlar);

  // Lower flight descending northward (lx 154.2..160.2, lz +9 -> -9)
  for (let s = 0; s < egStepsPerFlight; s += 1) {
    const topY = egMidY - (s + 1) * egRise;
    const h = Math.max(0.5, topY - egBaseBot);
    dummy.position.set(157.2, egBaseBot + h * 0.5, 9 - (s + 0.5) * egTread);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(6.0, h, egTread + 0.18);
    dummy.updateMatrix();
    extStepMatrices.push(dummy.matrix.clone());
  }
  // Lower landing pad joining Kidron switchback path start at local (163, -6)
  const egLowPadH = egFootY - egBaseBot;
  addBoxMesh(tmGroup, 12, egLowPadH, 8, 160.2, egBaseBot + egLowPadH * 0.5, -6, mAshlar);

  // HERO: Herod's Temple Sanctuary (12 steps, recessed porch, Babylonian outer veil, fluted columns!)
  const sanctX = TEMPLE_SANCT_X;
  const sanctZ = courtZ;
  // Stepped white marble podium trimmed slightly east so 12 steps sit cleanly before Bronze Altar
  addBoxMesh(tmGroup, 74, 5.2, 64, sanctX + 8, courtY + 2.6, sanctZ, mMarble);
  // 12 monumental marble Sanctuary steps ascending from courtY to courtY + 5.2
  const sanctSteps = 12;
  const sanctStepRise = 5.2 / sanctSteps;
  for (let s = 0; s < sanctSteps; s += 1) {
    const topY = courtY + (s + 1) * sanctStepRise;
    const h = topY - courtY;
    const sxLocal = sanctX + 45 + (sanctSteps - 1 - s) * 0.88 + 0.44;
    dummy.position.set(sxLocal, courtY + h * 0.5, sanctZ);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.95, h, 34);
    dummy.updateMatrix();
    tmStepMatrices.push(dummy.matrix.clone());
  }
  // Main Nave (Holy Place & Holy of Holies)
  addBoxMesh(tmGroup, 56, 48, 36, sanctX, courtY + 29.2, sanctZ, mMarble);
  // Side treasury chambers (tza'la'ot)
  addBoxMesh(tmGroup, 54, 26, 44, sanctX, courtY + 18.2, sanctZ, mAshlar);
  // Towering Ulam East Façade
  addBoxMesh(tmGroup, 18, 58, 60, sanctX + 30, courtY + 34.2, sanctZ, mMarble);
  // Recessed porch alcove piers + deep dark sanctuary doorway + gilded jambs
  addBoxMesh(tmGroup, 3.2, 30, 4.2, sanctX + 39.2, courtY + 20.2, sanctZ - 9.6, mMarble);
  addBoxMesh(tmGroup, 3.2, 30, 4.2, sanctX + 39.2, courtY + 20.2, sanctZ + 9.6, mMarble);
  addBoxMesh(tmGroup, 2.6, 28, 13.5, sanctX + 37.8, courtY + 19.2, sanctZ, mDarkInterior, 0, false, false);
  addBoxMesh(tmGroup, 2.2, 30, 1.8, sanctX + 39.2, courtY + 20.2, sanctZ - 7.4, mGold);
  addBoxMesh(tmGroup, 2.2, 30, 1.8, sanctX + 39.2, courtY + 20.2, sanctZ + 7.4, mGold);
  // Woven Babylonian Outer Veil (Josephus Wars 5.212) seated flush on marble podium (h=27.4, y=courtY+18.9)
  const veilGeo = new THREE.PlaneGeometry(12.2, 27.4, 10, 6);
  const veilPos = veilGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < veilPos.count; i += 1) {
    const vx = veilPos.getX(i);
    const vy = veilPos.getY(i);
    const drape = Math.sin(vx * 1.45) * 0.24 + (1 - (vy + 13.7) / 27.4) * 0.14;
    veilPos.setZ(i, drape);
  }
  veilGeo.computeVertexNormals();
  const veilMesh = new THREE.Mesh(veilGeo, mVeil);
  veilMesh.position.set(sanctX + 39.3, courtY + 18.9, sanctZ);
  veilMesh.rotation.y = Math.PI / 2;
  veilMesh.receiveShadow = true;
  tmGroup.add(veilMesh);
  // Golden lintel & ornate grapevine relief frieze above portal (instanced to save 8 draw calls!)
  addBoxMesh(tmGroup, 3.4, 2.2, 28, sanctX + 39.6, courtY + 38.8, sanctZ, mGold);
  addBoxMesh(tmGroup, 3.4, 1.8, 25, sanctX + 39.6, courtY + 33.8, sanctZ, mGold);
  addBoxMesh(tmGroup, 2.6, 4.2, 26, sanctX + 39.2, courtY + 36.2, sanctZ, mBronze);
  const grapeMatrices: THREE.Matrix4[] = [];
  for (let gz = -11; gz <= 11; gz += 2.75) {
    dummy.position.set(sanctX + 41.0, courtY + 36.3 + Math.sin(gz * 0.9) * 0.85, sanctZ + gz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    grapeMatrices.push(dummy.matrix.clone());
  }
  tmGroup.add(makeInstanced(new THREE.DodecahedronGeometry(0.95, 0), mGold, grapeMatrices, false, true));
  // 4 engaged monumental fluted façade columns (inner columns at ±16 clear of golden lintel/grapevine!)
  for (const dz of [-22, -16, 16, 22]) {
    const [wx, wy, wz] = templeMountToWorld(sanctX + 40.4, courtY + 5.2, sanctZ + dz);
    pushColumn(wx, wy, wz, 46, 2.05, TEMPLE_MOUNT_SKEW_RAD);
  }
  // Upper entablature connecting column capitals (+51.2) smoothly to upper gold cornice (+61.6)
  addBoxMesh(tmGroup, 5.2, 10.4, 54, sanctX + 40.4, courtY + 56.4, sanctZ, mMarble);
  // Gleaming Gold Cornices & Roof Crown Spikes (instanced to save 6 draw calls!)
  addBoxMesh(tmGroup, 19.4, 3.6, 62, sanctX + 30, courtY + 63.4, sanctZ, mGold);
  addBoxMesh(tmGroup, 19.0, 1.8, 61.2, sanctX + 30, courtY + 46.5, sanctZ, mGold);
  addBoxMesh(tmGroup, 57, 2.8, 37.5, sanctX, courtY + 53.8, sanctZ, mGold);
  const spikeMatrices: THREE.Matrix4[] = [];
  for (let dz = -27; dz <= 27; dz += 9) {
    dummy.position.set(sanctX + 30, courtY + 68.5, sanctZ + dz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    spikeMatrices.push(dummy.matrix.clone());
  }
  tmGroup.add(makeInstanced(new THREE.ConeGeometry(1.15, 7.2, 6), mGold, spikeMatrices, false, true));

  // Monumental Four-Horned Whitewashed Unhewn Stone Altar (Middot 3:1-4: 16×16m, 5.0m to horn tips)
  const altarX = TEMPLE_ALTAR_X;
  const altarTopY = TEMPLE_ALTAR_HEIGHT - 0.8; // 4.2m stone deck + 0.8m horns = 5.0m
  addBoxMesh(tmGroup, 16.0, 1.2, 16.0, altarX, courtY + 0.6, sanctZ, mWhitewash);
  addBoxMesh(tmGroup, 14.6, 1.6, 14.6, altarX, courtY + 2.0, sanctZ, mWhitewash);
  addBoxMesh(tmGroup, 13.2, 1.4, 13.2, altarX, courtY + 3.5, sanctZ, mWhitewash);
  // 4 Whitewashed Stone Altar Horns reaching TEMPLE_ALTAR_HEIGHT (5.0m)
  for (const [dx, dz] of [[-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]]) {
    addBoxMesh(tmGroup, 2.0, 0.8, 2.0, altarX + dx, courtY + altarTopY + 0.4, sanctZ + dz, mWhitewash);
  }
  // Solid stepped limestone ramp descending south from altar top (4.2m) to courtY (rise = 0.42m <= 0.45m)
  const rampSteps = 10;
  const rampStartZ = sanctZ + 8.0;
  const rampEndZ = sanctZ + 22.0;
  const rampTread = (rampEndZ - rampStartZ) / rampSteps;
  for (let s = 0; s < rampSteps; s += 1) {
    const topH = altarTopY * (1 - (s + 0.5) / rampSteps);
    const h = Math.max(0.45, topH);
    dummy.position.set(altarX, courtY + h * 0.5, rampStartZ + (s + 0.5) * rampTread);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(6.4, h, rampTread + 0.2);
    dummy.updateMatrix();
    tmStepMatrices.push(dummy.matrix.clone());
  }
  // Glowing ember bed on top of whitewashed stone altar
  addBoxMesh(tmGroup, 10.2, 0.5, 10.2, altarX, courtY + altarTopY + 0.25, sanctZ, mEmber, 0, false, false);

  // Antonia Fortress -> Temple Courtyard Stairs (Acts 21:35-40, War 5.243)
  // Positioned in clear bay between north portico columns lx=-66 and lx=-48
  const antStairX = -57;
  const antStairTop = tmTop + 10.4;
  const antStairBot = tmTop + 1.4;
  const antLandH = antStairTop - tmTop;
  addBoxMesh(tmGroup, 8.6, antLandH, 7.6, antStairX, tmTop + antLandH * 0.5, -217.8, mAshlar);
  const antSteps = 20;
  const antRise = (antStairTop - antStairBot) / antSteps; // 0.45m exact
  const antTread = 20.0 / antSteps;
  for (let s = 0; s < antSteps; s += 1) {
    const topY = antStairTop - (s + 1) * antRise;
    const h = Math.max(0.45, topY - tmTop);
    dummy.position.set(antStairX, tmTop + h * 0.5, -214.0 + (s + 0.5) * antTread);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(7.6, h, antTread + 0.2);
    dummy.updateMatrix();
    extStepMatrices.push(dummy.matrix.clone());
  }
  // Subtle stair side parapet curbs
  addBoxMesh(tmGroup, 0.8, antLandH + 1.2, 7.6, antStairX - 4.3, tmTop + (antLandH + 1.2) * 0.5, -217.8, mAshlar);
  addBoxMesh(tmGroup, 0.8, antLandH + 1.2, 7.6, antStairX + 4.3, tmTop + (antLandH + 1.2) * 0.5, -217.8, mAshlar);

  // Southern Mikvaot (Ritual Immersion Pools between Double & Triple Hulda staircases: lx 8..40, lz 230..248)
  const mikvehWaterMats: THREE.Matrix4[] = [];
  for (const [mx, mz] of [
    [16, 234],
    [32, 234],
    [16, 244],
    [32, 244],
  ]) {
    const [wx, , wz] = templeMountToWorld(mx, 0, mz);
    let mMinY = getTerrainHeight(wx, wz);
    for (const [ox, oz] of [[-5.5, -3.7], [5.5, -3.7], [5.5, 3.7], [-5.5, 3.7]]) {
      const [cx, , cz] = templeMountToWorld(mx + ox, 0, mz + oz);
      const cy = getTerrainHeight(cx, cz);
      if (cy < mMinY) mMinY = cy;
    }
    const baseBot = mMinY - 6;
    const rimTop = getTerrainHeight(wx, wz) + 2.4;
    const wallH = rimTop - baseBot;
    // Solid sunken basin floor/walls
    addBoxMesh(tmGroup, 11.4, wallH - 1.2, 7.8, mx, baseBot + (wallH - 1.2) * 0.5, mz, mAshlar);
    addBoxMesh(tmGroup, 11.4, 1.4, 1.0, mx, rimTop - 0.7, mz - 3.4, mAshlar);
    addBoxMesh(tmGroup, 11.4, 1.4, 1.0, mx, rimTop - 0.7, mz + 3.4, mAshlar);
    addBoxMesh(tmGroup, 1.0, 1.4, 6.8, mx - 5.2, rimTop - 0.7, mz, mAshlar);
    addBoxMesh(tmGroup, 1.0, 1.4, 6.8, mx + 5.2, rimTop - 0.7, mz, mAshlar);
    // 3 stone immersion steps descending into each mikveh
    for (let ms = 0; ms < 3; ms += 1) {
      const sTop = rimTop - 0.3 - ms * 0.32;
      const sh = Math.max(0.25, sTop - (rimTop - 1.2));
      dummy.position.set(mx - 3.6 + ms * 0.9, rimTop - 1.2 + sh * 0.5, mz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.95, sh, 5.6);
      dummy.updateMatrix();
      extStepMatrices.push(dummy.matrix.clone());
    }
    // Instanced mikveh water sheet
    dummy.position.set(mx + 0.5, rimTop - 0.55, mz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(8.6, 0.12, 5.8);
    dummy.updateMatrix();
    mikvehWaterMats.push(dummy.matrix.clone());
  }
  tmGroup.add(makeInstanced(unitBoxGeo, mWater, mikvehWaterMats, false, false));

  // Finalize inner marble steps (Sanctuary 12 + Nicanor 15 + Beautiful Gate 4 + Altar Ramp) & exterior ashlar steps (Hulda + Eastern Gate + Antonia + Mikvaot)
  tmGroup.add(makeInstanced(unitBoxGeo, mMarble, tmStepMatrices, true, true));
  tmGroup.add(makeInstanced(unitBoxGeo, mAshlar, extStepMatrices, true, true));

  // Live GPU rising incense/smoke plume + glowing embers directly above ember bed
  const altarPosWorld = new THREE.Vector3(...JERUSALEM_LANDMARKS.altarOrigin);
  const altarParticles = createAltarSmokeAndEmbers(altarPosWorld);
  group.add(altarParticles.points);

  // =========================================================================
  // B. ANTONIA FORTRESS (NW Corner — rotated +8° with Temple Mount, sunk below lowest corner)
  // =========================================================================
  const afX = ANTONIA_WORLD_X;
  const afZ = ANTONIA_WORLD_Z;
  const afY = Math.max(tmTop - 2, getTerrainHeight(afX, afZ));
  const antoniaGroup = new THREE.Group();
  antoniaGroup.position.set(afX, 0, afZ);
  antoniaGroup.rotation.y = TEMPLE_MOUNT_SKEW_RAD;
  group.add(antoniaGroup);

  const afCos = Math.cos(TEMPLE_MOUNT_SKEW_RAD);
  const afSin = Math.sin(TEMPLE_MOUNT_SKEW_RAD);
  let afMinY = getTerrainHeight(afX, afZ);
  for (const [cdx, cdz] of [[-46, -30], [46, -30], [46, 30], [-46, 30]]) {
    const wx = afX + cdx * afCos + cdz * afSin;
    const wz = afZ - cdx * afSin + cdz * afCos;
    const cy = getTerrainHeight(wx, wz);
    if (cy < afMinY) afMinY = cy;
  }
  const afBottom = afMinY - 6;
  const afBodyTop = afY + 22;
  const afBodyH = afBodyTop - afBottom;
  addBoxMesh(antoniaGroup, 92, afBodyH, 60, 0, afBottom + afBodyH * 0.5, 0, mAshlar);
  for (const [dx, dz, h] of [
    [-40, -24, 36],
    [40, -24, 36],
    [-40, 24, 36],
    [40, 24, 48],
  ]) {
    const towerTop = afY + h + 3;
    const towerH = towerTop - afBottom;
    addBoxMesh(antoniaGroup, 17, towerH, 17, dx, afBottom + towerH * 0.5, dz, mAshlar);
    addBoxMesh(antoniaGroup, 19, 2.4, 19, dx, towerTop + 1.2, dz, mTerracotta);
    // Crimson Roman banner standard
    addBoxMesh(antoniaGroup, 0.5, 11, 0.5, dx, towerTop + 7.0, dz, mBronze);
    addBoxMesh(antoniaGroup, 4.6, 3.2, 0.4, dx + 2.3, towerTop + 10.5, dz, mRomanRed);
  }

  // String courses, loopholes and battlements give the garrison fortress human scale
  for (const k of [0, 11]) addBoxMesh(antoniaGroup, 93.2, 1.1, 61.2, 0, afBodyTop - 1.2 - k, 0, mMarble, 0, false, true);
  const afMerlon = (x: number, y: number, z: number, along: boolean) =>
    addBoxMesh(antoniaGroup, along ? 2.2 : 1.3, 1.9, along ? 1.3 : 2.2, x, y + 0.95, z, mAshlar);
  for (let x = -28; x <= 28; x += 4) {
    afMerlon(x, afBodyTop, -29.2, true);
    afMerlon(x, afBodyTop, 29.2, true);
    if (x % 8 === 0) {
      for (const side of [-1, 1]) addBoxMesh(antoniaGroup, 1.1, 3.4, 0.4, x, afBodyTop - 6.4, side * 30.05, mDarkInterior, 0, false, false);
    }
  }
  for (let z = -12; z <= 12; z += 4) {
    afMerlon(-45.2, afBodyTop, z, false);
    afMerlon(45.2, afBodyTop, z, false);
    if (z % 8 === 0) {
      for (const side of [-1, 1]) addBoxMesh(antoniaGroup, 0.4, 3.4, 1.1, side * 46.05, afBodyTop - 6.4, z, mDarkInterior, 0, false, false);
    }
  }

  // =========================================================================
  // C. 1ST-CENTURY CITY WALLS (Golgotha clearly OUTSIDE the western wall!)
  // =========================================================================
  const wallMatrices: THREE.Matrix4[] = [];
  const towerMatrices: THREE.Matrix4[] = [];
  const merlonMatrices: THREE.Matrix4[] = [];

  const [tmSeX, , tmSeZ] = templeMountToWorld(140, 0, 224);
  const wallPath: [number, number][] = HEROD_WALL_PATH;

  // Smooth consecutive outer AD 30 wall segment top heights (16-pass smoothing + pitched coping cap!)
  interface WallSeg {
    mx: number;
    mz: number;
    ang: number;
    segLen: number;
    minY: number;
    rawMaxY: number;
    wallTop: number;
    hasTower: boolean;
  }
  const wallSegs: WallSeg[] = [];
  let cumWallArcM = 0;
  let lastTowerBucket = -1;
  for (let i = 0; i < wallPath.length - 1; i += 1) {
    const [x1, z1] = wallPath[i];
    const [x2, z2] = wallPath[i + 1];
    const segLenReal = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(6, Math.ceil(segLenReal / 6.5));
    const ang = -Math.atan2(z2 - z1, x2 - x1);
    const stepLen = segLenReal / steps;
    const segLen = stepLen + 1.8;
    const nx = Math.sin(ang);
    const nz = Math.cos(ang);
    for (let s = 0; s < steps; s += 1) {
      const t0 = s / steps;
      const tMid = (s + 0.5) / steps;
      const t1 = (s + 1) / steps;
      const ax = x1 + (x2 - x1) * t0;
      const az = z1 + (z2 - z1) * t0;
      const mx = x1 + (x2 - x1) * tMid;
      const mz = z1 + (z2 - z1) * tMid;
      const bx = x1 + (x2 - x1) * t1;
      const bz = z1 + (z2 - z1) * t1;
      const ys = [
        getTerrainHeight(ax, az),
        getTerrainHeight(mx, mz),
        getTerrainHeight(bx, bz),
        getTerrainHeight(mx + nx * 3.6, mz + nz * 3.6),
        getTerrainHeight(mx - nx * 3.6, mz - nz * 3.6),
      ];
      const minY = Math.min(...ys);
      const rawMaxY = Math.max(...ys);
      // Cumulative arc-length tower spacing (~72m) across the entire wall — zero corner crowding!
      const towerBucket = Math.floor(cumWallArcM / 72);
      const hasTower = towerBucket > lastTowerBucket;
      if (hasTower) lastTowerBucket = towerBucket;
      cumWallArcM += stepLen;
      wallSegs.push({ mx, mz, ang, segLen, minY, rawMaxY, wallTop: rawMaxY + 19.5, hasTower });
    }
  }
  // Smooth outer AD 30 wall crest continuously: clamp minimum height during first 10 passes,
  // then run 6 pure smoothing passes so zero abrupt step jumps remain!
  for (let pass = 0; pass < 16; pass += 1) {
    const next = wallSegs.map((seg, i) => {
      const p = wallSegs[Math.max(0, i - 1)].wallTop;
      const q = wallSegs[Math.min(wallSegs.length - 1, i + 1)].wallTop;
      const avg = p * 0.25 + seg.wallTop * 0.5 + q * 0.25;
      return pass < 10 ? Math.max(seg.rawMaxY + 12.5, avg) : avg;
    });
    for (let i = 0; i < wallSegs.length; i += 1) wallSegs[i].wallTop = next[i];
  }
  // Build continuous slope-following outer AD 30 wall RIBBON BufferGeometry (ZERO faceting / ZERO center-rotation offset!)
  {
    const halfThick = 3.3;
    const rPos: number[] = [];
    const rUv: number[] = [];
    const rIdx: number[] = [];
    const segStations: Array<{ mx: number; mz: number; nx: number; nz: number; botY: number; topY: number; arcS: number }> = [];
    let arcAcc = 0;
    for (let si = 0; si < wallSegs.length; si += 1) {
      const seg = wallSegs[si];
      const nx = Math.sin(seg.ang);
      const nz = Math.cos(seg.ang);
      if (si > 0) {
        arcAcc += Math.hypot(seg.mx - wallSegs[si - 1].mx, seg.mz - wallSegs[si - 1].mz);
      }
      segStations.push({
        mx: seg.mx,
        mz: seg.mz,
        nx,
        nz,
        botY: seg.minY - 14,
        topY: seg.wallTop,
        arcS: arcAcc,
      });
    }
    const pushQuad = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      d: [number, number, number],
      ua: number,
      ub: number,
      va: number,
      vb: number,
    ) => {
      const base = rPos.length / 3;
      rPos.push(...a, ...b, ...c, ...d);
      rUv.push(ua, va, ub, va, ub, vb, ua, vb);
      rIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const tileM = 8.0;
    for (let si = 0; si < segStations.length - 1; si += 1) {
      const s0 = segStations[si];
      const s1 = segStations[si + 1];
      // Skip giant diagonal jumps across Temple Mount gap (none exist in open path, guard >= 90m)
      if (Math.hypot(s1.mx - s0.mx, s1.mz - s0.mz) > 90) continue;
      const o0B: [number, number, number] = [s0.mx + s0.nx * halfThick, s0.botY, s0.mz + s0.nz * halfThick];
      const o0T: [number, number, number] = [s0.mx + s0.nx * halfThick, s0.topY, s0.mz + s0.nz * halfThick];
      const o1B: [number, number, number] = [s1.mx + s1.nx * halfThick, s1.botY, s1.mz + s1.nz * halfThick];
      const o1T: [number, number, number] = [s1.mx + s1.nx * halfThick, s1.topY, s1.mz + s1.nz * halfThick];
      const i0B: [number, number, number] = [s0.mx - s0.nx * halfThick, s0.botY, s0.mz - s0.nz * halfThick];
      const i0T: [number, number, number] = [s0.mx - s0.nx * halfThick, s0.topY, s0.mz - s0.nz * halfThick];
      const i1B: [number, number, number] = [s1.mx - s1.nx * halfThick, s1.botY, s1.mz - s1.nz * halfThick];
      const i1T: [number, number, number] = [s1.mx - s1.nx * halfThick, s1.topY, s1.mz - s1.nz * halfThick];
      const u0 = s0.arcS / tileM;
      const u1 = s1.arcS / tileM;
      const vTop = (s0.topY - s0.botY) / tileM;
      const vTop1 = (s1.topY - s1.botY) / tileM;
      // Outer face (+N), Inner face (-N), Top walkway (+Y)
      pushQuad(o0B, o1B, o1T, o0T, u0, u1, 0, Math.max(vTop, vTop1));
      pushQuad(i1B, i0B, i0T, i1T, u1, u0, 0, Math.max(vTop, vTop1));
      pushQuad(o0T, o1T, i1T, i0T, u0, u1, 0, (halfThick * 2) / tileM);
    }
    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    ribbonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
    ribbonGeo.setIndex(rIdx);
    ribbonGeo.computeVertexNormals();
    // Fresh material linked to `shared` uniforms (clone() would deep-copy and freeze daytime lighting!)
    const ribbonMat = createHerodianAshlarMaterial('#a89578', '#6f604b', 3.6, 1.45, shared, 65, 0.48, 0.7);
    ribbonMat.side = THREE.DoubleSide;
    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbonMesh.castShadow = true;
    ribbonMesh.receiveShadow = true;
    group.add(ribbonMesh);
  }
  const copingMatrices: THREE.Matrix4[] = [];
  for (let si = 0; si < wallSegs.length; si += 1) {
    const seg = wallSegs[si];
    const prevSeg = wallSegs[Math.max(0, si - 1)];
    const nextSeg = wallSegs[Math.min(wallSegs.length - 1, si + 1)];
    const realSpan = Math.max(4, Math.hypot(nextSeg.mx - prevSeg.mx, nextSeg.mz - prevSeg.mz));
    const slopePitch = Math.max(-0.42, Math.min(0.42, Math.atan2(nextSeg.wallTop - prevSeg.wallTop, realSpan)));

    // Continuous sloped ashlar coping cap united into merlonMatrices (same unitBoxGeo + mAshlar -> -1 dc!)
    dummy.position.set(seg.mx, seg.wallTop + 0.45, seg.mz);
    dummy.rotation.set(0, seg.ang, slopePitch);
    dummy.scale.set(seg.segLen + 1.2, 1.4, 7.2);
    dummy.updateMatrix();
    merlonMatrices.push(dummy.matrix.clone());

    for (const mo of [-seg.segLen * 0.28, seg.segLen * 0.28]) {
      const mY = seg.wallTop + Math.tan(slopePitch) * mo + 1.85;
      dummy.position.set(
        seg.mx + Math.cos(seg.ang) * mo,
        mY,
        seg.mz - Math.sin(seg.ang) * mo,
      );
      dummy.rotation.set(0, seg.ang, slopePitch);
      dummy.scale.set(3.2, 3.0, 6.9);
      dummy.updateMatrix();
      merlonMatrices.push(dummy.matrix.clone());
    }
    dummy.rotation.set(0, seg.ang, 0);

    if (seg.hasTower) {
      const towBot = seg.minY - 16;
      const towTop = seg.wallTop + 5.0;
      const towH = Math.max(38, towTop - towBot);
      // Anchor strictly vertical & top-flush to `towTop`!
      dummy.position.set(seg.mx, towTop - towH * 0.5, seg.mz);
      dummy.scale.set(11.8, towH, 11.8);
      dummy.updateMatrix();
      wallMatrices.push(dummy.matrix.clone());
    }
  }
  void copingMatrices;
  // Seamless SE corner junction bastion tying outer AD 30 wall into the Herodian Temple Mount wall
  {
    const seGy = getTerrainHeight(tmSeX, tmSeZ);
    const seBot = Math.min(tmBase, seGy - 20);
    const seTop = Math.max(seGy + 24, tmTop - 1.5);
    const seH = seTop - seBot;
    dummy.position.set(tmSeX, seBot + seH * 0.5, tmSeZ);
    dummy.rotation.set(0, TEMPLE_MOUNT_SKEW_RAD, 0);
    dummy.scale.set(16.5, seH, 16.5);
    dummy.updateMatrix();
    wallMatrices.push(dummy.matrix.clone());
  }
  // Articulated AD 30 Exterior City-Wall Gatehouses (Gennath/West, Siloam/Fountain, North)
  const gateOpenMatrices: THREE.Matrix4[] = [];
  const ad30Gates: ReadonlyArray<[number, number, number]> = [
    [-416, 8, -Math.atan2(205, -45)], // West Gate facing Golgotha exit road
    [-55, 898, -Math.atan2(-20, 170)], // Fountain / Siloam Gate south
    [-335, -155, -Math.atan2(100, -100)], // Northern Second-Wall Gate
  ];
  for (const [ggx, ggz, gAng] of ad30Gates) {
    const ggy = getTerrainHeight(ggx, ggz);
    const tx = Math.cos(gAng);
    const tz = -Math.sin(gAng);
    for (const side of [-1, 1]) {
      dummy.position.set(ggx + tx * side * 9.5, ggy + 7.5, ggz + tz * side * 9.5);
      dummy.rotation.set(0, gAng, 0);
      dummy.scale.set(9.5, 38, 12.5);
      dummy.updateMatrix();
      wallMatrices.push(dummy.matrix.clone());
    }
    // Dark recessed arch opening shadow on outer & inner faces
    dummy.position.set(ggx, ggy + 5.2, ggz);
    dummy.rotation.set(0, gAng, 0);
    dummy.scale.set(9.2, 13.5, 8.6);
    dummy.updateMatrix();
    gateOpenMatrices.push(dummy.matrix.clone());
    // Overhead gate lintel / coping bridge
    dummy.position.set(ggx, ggy + 16.5, ggz);
    dummy.rotation.set(0, gAng, 0);
    dummy.scale.set(16.0, 4.2, 9.8);
    dummy.updateMatrix();
    merlonMatrices.push(dummy.matrix.clone());
  }

  // wallMatrices is finalized after Gethsemane adds its slope-hugging segments (0 extra draw calls)
  // Merge towerMatrices (empty) & gateOpenMatrices directly into existing batches (-2 dc!)
  void towerMatrices;
  group.add(makeInstanced(groundedBoxGeo, mAshlar, merlonMatrices, false, true));
  if (gateOpenMatrices.length > 0) {
    for (const gm of gateOpenMatrices) {
      const gBox = unitBoxGeo.clone();
      gBox.applyMatrix4(gm);
      batcher.add(group, gBox, 0, 0, 0, mDarkInterior, 0, false, false);
    }
  }

  // Optional [고증 보기] certainty outlines for Herod AD 30 key landmarks (exact Temple Mount rectangular frame!)
  if (showCertainty) {
    const ox = tmW * 0.5 + 3.0;
    const oz = tmL * 0.5 + 3.0;
    const ix = tmW * 0.5 - 2.0;
    const iz = tmL * 0.5 - 2.0;
    const fy = tmTop + 1.2;
    const fPos: number[] = [
      // North
      -ox, fy, -oz, ox, fy, -oz, ox, fy, -iz, -ox, fy, -iz,
      // South
      -ox, fy, iz, ox, fy, iz, ox, fy, oz, -ox, fy, oz,
      // West
      -ox, fy, -iz, -ix, fy, -iz, -ix, fy, iz, -ox, fy, iz,
      // East
      ix, fy, -iz, ox, fy, -iz, ox, fy, iz, ix, fy, iz,
    ];
    const fIdx: number[] = [];
    for (let q = 0; q < 4; q += 1) {
      const b = q * 4;
      fIdx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
    fGeo.setIndex(fIdx);
    tmGroup.add(
      new THREE.Mesh(
        fGeo,
        new THREE.MeshBasicMaterial({
          color: '#10b981',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );

    const gSegs = 32;
    const gPos: number[] = [];
    const gIdx: number[] = [];
    for (let i = 0; i <= gSegs; i += 1) {
      const a = (i / gSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x0 = -545 + ca * 54;
      const z0 = -55 + sa * 54;
      const x1 = -545 + ca * 58;
      const z1 = -55 + sa * 58;
      gPos.push(x0, getTerrainHeight(x0, z0) + 1.2, z0, x1, getTerrainHeight(x1, z1) + 1.2, z1);
      if (i < gSegs) {
        const b = i * 2;
        gIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
    gGeo.setIndex(gIdx);
    group.add(
      new THREE.Mesh(
        gGeo,
        new THREE.MeshBasicMaterial({
          color: '#f59e0b',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  }

  // =========================================================================
  // D. GOLGOTHA (Calvary — Sculpted Quarry Cliff + 3 Crosses + Garden Tomb)
  // =========================================================================
  const gx = -545;
  const gz = -55;
  const gy = getTerrainHeight(gx, gz);
  const golgDetail = quality === 'cinematic' ? 6 : 5;

  // All rock shares one static batch (same material, single draw call)
  batcher.add(group, createQuarryRockGeometry(46, 22, 38, 1.3, golgDetail), gx, gy - 6.5, gz, mRock);
  batcher.add(group, createQuarryRockGeometry(30, 15, 25, 4.7, 3), gx - 28, gy - 9, gz - 14, mRock);
  batcher.add(group, createQuarryRockGeometry(26, 13, 22, 9.2, 3), gx + 26, gy - 10, gz + 12, mRock);

  // Three detailed timber crosses with mortised wedges & inscribed titulus
  const crossSpecs = [
    { dx: 0, dz: 0, h: 21.5, arm: 11.4, rot: 0.22, isCenter: true },
    { dx: -13.5, dz: 5.5, h: 16.0, arm: 8.6, rot: -0.18, isCenter: false },
    { dx: 13.0, dz: -6.0, h: 16.0, arm: 8.6, rot: 0.42, isCenter: false },
  ];
  for (const cs of crossSpecs) {
    const cx = gx + cs.dx;
    const cz = gz + cs.dz;
    const cy = getTerrainHeight(cx, cz) + 7.5;
    const addCrossBox = (w: number, h: number, d: number, ly: number, lz: number, mat: THREE.Material) => {
      const geo = createWorldScaledBoxGeometry(w, h, d, 10);
      geo.translate(0, ly, lz);
      batcher.add(group, geo, cx, cy, cz, mat, cs.rot);
    };
    // Vertical beam
    addCrossBox(1.35, cs.h + 8, 1.35, cs.h * 0.5 - 4, 0, mCrossWood);
    // Horizontal crossbeam (patibulum)
    addCrossBox(cs.arm, 1.35, 1.15, cs.h * 0.72, 0.85, mCrossWood);
    // Stone base wedge mound
    addCrossBox(4.4, 2.2, 4.4, -0.2, 0, mRock);
    // Titulus signboard on the center cross
    if (cs.isCenter) {
      addCrossBox(4.0, 1.5, 0.35, cs.h * 0.89, 0.82, mTitulus);
    }
  }

  // Rock-cut Garden Tomb nearby with arched alcove & circular rolling stone!
  const tx = gx - 42;
  const tz = gz + 38;
  const ty = getTerrainHeight(tx, tz);
  batcher.add(group, createQuarryRockGeometry(16, 10.5, 13, 15.6, 4), tx, ty + 3.0, tz, mRock);
  // Recessed dark arched doorway facing SW toward camera
  addBoxMesh(group, 5.4, 6.8, 3.2, tx - 3.5, ty + 2.8, tz + 10.4, mDarkInterior, -0.45, false, false);
  const stoneY = getTerrainHeight(tx + 2.2, tz + 11.4);
  const rollingGeo = new THREE.CylinderGeometry(3.4, 3.4, 1.4, 20);
  rollingGeo.rotateX(Math.PI / 2);
  // Yaw matches the doorway (-0.45 rad)
  batcher.add(group, rollingGeo, tx + 2.2, stoneY + 3.2, tz + 11.4, mAshlar, -0.45);

  // =========================================================================
  // E. POOL OF SILOAM (Trapezoidal 5-Step + Esplanade + 5-Step + Gihon Spillway!)
  // =========================================================================
  const sx = SILOAM_CENTER_X;
  const sz = SILOAM_CENTER_Z;
  const sBaseY = SILOAM_TERRACE_Y;
  const poolGroup = new THREE.Group();
  poolGroup.position.set(sx, sBaseY, sz);
  poolGroup.rotation.y = SILOAM_ROT_Y;
  group.add(poolGroup);

  const northW = 74;
  const southW = 86;
  const poolL = 56;
  const halfL = poolL * 0.5;
  const slopeAngle = Math.atan2((southW - northW) * 0.5, poolL);
  const edgeHalfLen = Math.hypot((southW - northW) * 0.5, poolL) * 0.5;

  // Raised limestone outer plaza deck (+3.6 top) built as 4 framing aprons leaving the inner basin open!
  const apronBot = -16;
  const apronTop = 3.6;
  const apronH = apronTop - apronBot;
  const apronCenterY = apronBot + apronH * 0.5;
  addBoxMesh(poolGroup, 124, apronH, 20, 0, apronCenterY, -halfL - 10, mCourtyard, 0, false, true); // North apron
  addBoxMesh(poolGroup, 124, apronH, 16, 0, apronCenterY, halfL + 8, mCourtyard, 0, false, true);   // South apron
  for (const side of [-1, 1]) {
    addBoxMesh(
      poolGroup,
      20,
      apronH,
      edgeHalfLen * 2 + 6,
      side * ((northW + southW) * 0.25 + 10.6),
      apronCenterY,
      0,
      mCourtyard,
      side * slopeAngle,
      false,
      true,
    );
  }

  // NE Hezekiah's Tunnel spillway channel cuts cleanly through all 10 north steps
  const gihonX = northW * 0.5 - 5;
  const gihonZ = -halfL - 2.2;
  const channelHalfW = 2.3;
  const chMinX = gihonX - channelHalfW;
  const chMaxX = gihonX + channelHalfW;

  // 3-sided (North, East, West) alternating 5 steps + flat esplanade landing + 5 steps (1 draw call!)
  // Upper 5 steps: st=0..4 (topY 3.60 -> 2.24, dry above 1.96m water)
  // Esplanade landing: flat 4.2m promenade at y=2.24 between upper & lower flights
  // Lower 5 steps: st=5..9 (topY 1.72 -> 0.44, cleanly submerged below 1.96±0.16m wave band)
  let inset = 0;
  for (let st = 0; st < 10; st += 1) {
    const isLanding = st === 4;
    const stepTopY = st === 0 ? 3.5 : st < 5 ? 3.6 - st * 0.34 : 1.72 - (st - 5) * 0.32;
    const stepH = Math.max(0.4, stepTopY - -0.2);
    const stepCenterY = -0.2 + stepH * 0.5;
    const tread = isLanding ? 4.2 : 1.9;
    const northEdgeZ = -halfL + inset;
    const fullNorthW = northW + (southW - northW) * (inset / poolL) + 12 - inset * 1.4;
    const nMinX = -fullNorthW * 0.5;
    const nMaxX = fullNorthW * 0.5;

    // North horizontal step split around NE Gihon spillway channel
    const leftLen = Math.min(chMinX, nMaxX) - nMinX;
    if (leftLen > 0.4) {
      dummy.position.set(nMinX + leftLen * 0.5, stepCenterY, northEdgeZ - 2.0 + tread * 0.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(leftLen, stepH, tread + 0.5);
      dummy.updateMatrix();
      siloamStepMatrices.push(dummy.matrix.clone());
    }
    const rightLen = nMaxX - Math.max(chMaxX, nMinX);
    if (rightLen > 0.4) {
      dummy.position.set(Math.max(chMaxX, nMinX) + rightLen * 0.5, stepCenterY, northEdgeZ - 2.0 + tread * 0.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(rightLen, stepH, tread + 0.5);
      dummy.updateMatrix();
      siloamStepMatrices.push(dummy.matrix.clone());
    }

    // Angled East & West trapezoidal step beams (Three.js +rotation.y moves +Z -> +X)
    const avgHalfW = (northW + southW) * 0.25 - inset + 1.4;
    const sideLen = edgeHalfLen * 2 + 4 - inset * 0.4;
    for (const side of [-1, 1]) {
      dummy.position.set(side * avgHalfW, stepCenterY, 0);
      dummy.rotation.set(0, side * slopeAngle, 0);
      dummy.scale.set(tread + 0.6, stepH, sideLen);
      dummy.updateMatrix();
      siloamStepMatrices.push(dummy.matrix.clone());
    }

    inset += isLanding ? 3.8 : 1.55;
  }
  poolGroup.add(makeInstanced(unitBoxGeo, mMarble, siloamStepMatrices, true, true));

  // South retaining parapet dam wall closing the trapezoidal basin
  addBoxMesh(poolGroup, southW + 18, 4.5, 4.2, 0, 2.05, halfL + 1.8, mAshlar, 0, true, true);

  // Matching trapezoidal wet stone basin floor & GLSL animated water (terrain carved -2.6m below -> 0 clipping!)
  const bedGeo = createTrapezoidPlaneGeometry(northW + 2, southW + 2, poolL + 2, 16, 12);
  const bedMesh = new THREE.Mesh(bedGeo, mPoolBed);
  bedMesh.position.set(0, 0.05, 0);
  bedMesh.receiveShadow = true;
  poolGroup.add(bedMesh);

  const waterGeo = createTrapezoidPlaneGeometry(northW + 2, southW + 2, poolL + 2, 28, 20);
  const waterMesh = new THREE.Mesh(waterGeo, mWater);
  waterMesh.position.set(0, 1.96, 0);
  poolGroup.add(waterMesh);

  // NE Corner Hezekiah's Tunnel / Gihon Spring Outflow Archway & Carved Open Spillway Channel
  addBoxMesh(poolGroup, 11, 8.5, 5.5, gihonX, 6.2, gihonZ, mAshlar, 0, true, true);
  addBoxMesh(poolGroup, 4.6, 5.4, 2.8, gihonX, 5.2, gihonZ + 1.8, mDarkInterior, 0, false, false);
  // Carved stone spillway trough descending from tunnel mouth to pool basin
  addBoxMesh(poolGroup, 4.8, 1.6, 13.5, gihonX, 0.85, gihonZ + 7.2, mAshlar, 0, false, true);
  addBoxMesh(poolGroup, 0.7, 3.2, 13.5, gihonX - 2.45, 2.6, gihonZ + 7.2, mMarble, 0, false, true);
  addBoxMesh(poolGroup, 0.7, 3.2, 13.5, gihonX + 2.45, 2.6, gihonZ + 7.2, mMarble, 0, false, true);
  // Angled flowing water strip down the open spillway into Siloam water (no z-fighting!)
  const spillWaterGeo = new THREE.PlaneGeometry(4.2, 11.2, 4, 8);
  spillWaterGeo.rotateX(-Math.PI / 2);
  const spillWater = new THREE.Mesh(spillWaterGeo, mWater);
  spillWater.position.set(gihonX, 2.38, gihonZ + 6.4);
  spillWater.rotation.x = 0.085;
  poolGroup.add(spillWater);

  // North fluted-column portico along Pool of Siloam seated cleanly on raised +3.6m north apron
  const porticoZ = -halfL - 11.5;
  addBoxMesh(poolGroup, northW + 14, 0.8, 9.5, 0, 4.0, porticoZ, mAshlar, 0, true, true);
  const silCos = Math.cos(SILOAM_ROT_Y);
  const silSin = Math.sin(SILOAM_ROT_Y);
  for (let lx = -32; lx <= 32; lx += 10.6) {
    const wx = sx + lx * silCos + porticoZ * silSin;
    const wz = sz - lx * silSin + porticoZ * silCos;
    pushColumn(wx, sBaseY + 4.4, wz, 13.5, 0.95, SILOAM_ROT_Y);
  }
  addBoxMesh(poolGroup, northW + 10, 1.8, 9, 0, 18.8, porticoZ, mAshlar);
  addBoxMesh(poolGroup, northW + 12, 2.0, 10.5, 0, 20.6, porticoZ, mTerracotta);

  // Helper to push a terrain-grounded stepped stone road slab into roadSlabMatrices
  const pushRoadSlab = (
    xA: number,
    zA: number,
    xB: number,
    zB: number,
    width: number,
    lenPad = 1.2,
    topOffset = 0.55,
  ) => {
    const mx = (xA + xB) * 0.5;
    const mz = (zA + zB) * 0.5;
    const segLen = Math.hypot(xB - xA, zB - zA) + lenPad;
    const yaw = -Math.atan2(zB - zA, xB - xA);
    const rCos = Math.cos(yaw);
    const rSin = Math.sin(yaw);
    let minY = getTerrainHeight(mx, mz);
    let maxY = minY;
    for (const sxOff of [-segLen * 0.5, segLen * 0.5]) {
      for (const szOff of [-width * 0.5, width * 0.5]) {
        const cx = mx + sxOff * rCos + szOff * rSin;
        const cz = mz - sxOff * rSin + szOff * rCos;
        const cy = getTerrainHeight(cx, cz);
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
      }
    }
    const baseY = minY - 3.5;
    const topY = maxY + topOffset;
    const slabH = topY - baseY;
    dummy.position.set(mx, baseY + slabH * 0.5, mz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(segLen, slabH, width);
    dummy.updateMatrix();
    roadSlabMatrices.push(dummy.matrix.clone());
    return { topY, mx, mz };
  };

  // Continuous Height-Adaptive Stepped Pilgrimage Road (순례의 길, width 8.8m, stopping cleanly at lz >= 278!)
  const roadCurbMatrices: THREE.Matrix4[] = [];
  const pilgrimPts = samplePilgrimageRoadPoints().filter((p) => worldToTempleMount(p.x, p.z)[1] >= 278);
  let lastEmittedRoadSlab: { topY: number; mx: number; mz: number } | null = null;
  for (let i = 0; i < pilgrimPts.length - 1; i += 1) {
    const a = pilgrimPts[i];
    const b = pilgrimPts[i + 1];
    const emitted = pushRoadSlab(a.x, a.z, b.x, b.z, 8.8, 1.4, 0.55);
    if (i === pilgrimPts.length - 2) lastEmittedRoadSlab = emitted;
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;
    const segLen = Math.hypot(b.x - a.x, b.z - a.z) + 1.4;
    const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
    const nx = Math.sin(yaw);
    const nz = Math.cos(yaw);
    const curbTop = Math.max(getTerrainHeight(a.x, a.z), getTerrainHeight(b.x, b.z)) + 1.25;
    const curbBot = Math.min(getTerrainHeight(a.x, a.z), getTerrainHeight(b.x, b.z)) - 3.0;
    const curbH = curbTop - curbBot;
    for (const side of [-1, 1]) {
      const cx = mx + nx * side * 4.7;
      const cz = mz + nz * side * 4.7;
      addBoxMesh(group, segLen, curbH, 0.9, cx, curbBot + curbH * 0.5, cz, mAshlar, yaw, true, true);
    }
  }
  // 4 strictly non-overlapping Hulda Forecourt Terraces using EXACT shared stair-foot elevations!
  for (let ti = 0; ti < terraceDefs.length; ti += 1) {
    const [lx0, lx1] = terraceDefs[ti];
    let minY = Infinity;
    for (const lx of [lx0, (lx0 + lx1) * 0.5, lx1]) {
      for (const lz of [terraceStartZ, terraceEndZ]) {
        const [wx, , wz] = templeMountToWorld(lx, 0, lz);
        const cy = getTerrainHeight(wx, wz);
        if (cy < minY) minY = cy;
      }
    }
    const topY = terraceTops[ti];
    const botY = minY - 16;
    const h = topY - botY;
    const w = lx1 - lx0;
    const [cx, , cz] = templeMountToWorld((lx0 + lx1) * 0.5, 0, terraceZ);
    addBoxMesh(group, w, h, terraceDepth, cx, botY + h * 0.5, cz, mAshlar, TEMPLE_MOUNT_SKEW_RAD, true, true);
    addBoxMesh(group, w - 0.5, 0.3, terraceDepth - 0.5, cx, topY + 0.15, cz, mCourtyard, TEMPLE_MOUNT_SKEW_RAD, false, true);
    if (ti === 3) measuredT4DeckTopY = topY + 0.15 + 0.15;
    // Split southern parapet on T4 around the 11.0m Pilgrimage Road portal centered at lx=70!
    if (ti === 3) {
      const pLeft0 = lx0;
      const pLeft1 = 70 - roadPortalGapM * 0.5;
      const pRight0 = 70 + roadPortalGapM * 0.5;
      const pRight1 = lx1;
      for (let pi = 0; pi < 2; pi += 1) {
        const [px0, px1] = pi === 0 ? [pLeft0, pLeft1] : [pRight0, pRight1];
        const pw = px1 - px0;
        const pCenterLocalX = (px0 + px1) * 0.5;
        const [sx, , sz] = templeMountToWorld(pCenterLocalX, 0, terraceEndZ - 0.35);
        addBoxMesh(group, pw, 0.72, 0.65, sx, topY + 0.36, sz, mAshlar, TEMPLE_MOUNT_SKEW_RAD, true, true);
        if (pi === 0) measuredLeftParapetEndX = pCenterLocalX + pw * 0.5;
        else measuredRightParapetStartX = pCenterLocalX - pw * 0.5;
      }
    } else {
      const [sx, , sz] = templeMountToWorld((lx0 + lx1) * 0.5, 0, terraceEndZ - 0.35);
      addBoxMesh(group, w, 0.68, 0.65, sx, topY + 0.36, sz, mAshlar, TEMPLE_MOUNT_SKEW_RAD, true, true);
    }
  }
  // Continuous paved upper apron beneath Double Gate stair foot spanning T1/T2 gap (kills diagonal sand cut!)
  {
    const aW = 76;
    const aD = 6.8;
    const [ax, , az] = templeMountToWorld(-36, 0, 257.8);
    const aBot = doubleFootY - 14;
    const aH = doubleFootY - aBot;
    addBoxMesh(group, aW, aH, aD, ax, aBot + aH * 0.5, az, mAshlar, TEMPLE_MOUNT_SKEW_RAD, true, true);
    addBoxMesh(group, aW - 0.4, 0.28, aD - 0.4, ax, doubleFootY + 0.14, az, mCourtyard, TEMPLE_MOUNT_SKEW_RAD, false, true);
  }
  // 10.4m-wide paved Pilgrimage Road approach stair connecting T4 portal (lx=70, lz=268) seamlessly to NORTH end of road!
  // NOTE: pilgrimPts runs south (Siloam z=768, index 0) -> north (Temple Mount, index length-1)!
  let measuredRoadStairEndY = 0;
  let measuredRoadStairFootX = 0;
  let measuredRoadStairFootZ = 0;
  let measuredNorthRoadSlabTopY = 0;
  let measuredNorthRoadSlabDistToTripleGateM = 999;
  let measuredRoadStairHorizGapM = 999;
  {
    const northRoadEnd = pilgrimPts[pilgrimPts.length - 1];
    const [endLx, endLz] = northRoadEnd ? worldToTempleMount(northRoadEnd.x, northRoadEnd.z) : [70, 281.5];
    // Read ACTUAL 4-corner emitted topY & position of the final northern Pilgrimage Road slab!
    const [tripleGateWX, , tripleGateWZ] = templeMountToWorld(70, 0, terraceEndZ);
    const northSlabTopY = lastEmittedRoadSlab
      ? lastEmittedRoadSlab.topY
      : getTerrainHeight(tripleGateWX, tripleGateWZ) + 0.55;
    measuredNorthRoadSlabTopY = northSlabTopY;
    measuredNorthRoadSlabDistToTripleGateM = lastEmittedRoadSlab
      ? Math.hypot(lastEmittedRoadSlab.mx - tripleGateWX, lastEmittedRoadSlab.mz - tripleGateWZ)
      : 999;

    const pStartZ = terraceEndZ;
    const pEndZ = Math.max(terraceEndZ + 10.0, Math.min(290.0, endLz));
    const pW = 10.4;
    const pTopY = terraceTops[3];
    const pDrop = pTopY - northSlabTopY;
    const pSteps = Math.max(6, Math.ceil(Math.abs(pDrop) / 0.35));
    const pLen = pEndZ - pStartZ;
    const pTread = pLen / pSteps;
    const pBot = Math.min(pTopY, northSlabTopY) - 6.0;
    for (let s = 0; s < pSteps; s += 1) {
      const szLocal = pStartZ + (s + 0.5) * pTread;
      const stepTop = pTopY - ((s + 1) / pSteps) * pDrop;
      const sH = Math.max(2.0, stepTop - pBot);
      const [wx, , wz] = templeMountToWorld(70, 0, szLocal);
      if (s === pSteps - 1) {
        measuredRoadStairEndY = stepTop;
        measuredRoadStairFootX = wx;
        measuredRoadStairFootZ = wz;
      }
      addBoxMesh(group, pW, sH, pTread + 0.34, wx, pBot + sH * 0.5, wz, mCourtyard, TEMPLE_MOUNT_SKEW_RAD, false, true);
      // High-contrast marble tread nosing + recessed riser shadow band on EVERY step!
      const [nx, , nz] = templeMountToWorld(70, 0, szLocal + pTread * 0.42);
      addBoxMesh(group, pW + 0.08, 0.14, 0.36, nx, stepTop + 0.04, nz, mMarble, TEMPLE_MOUNT_SKEW_RAD, false, true);
      addBoxMesh(group, pW - 0.1, 0.24, 0.16, nx, stepTop - 0.12, nz, mDarkInterior, TEMPLE_MOUNT_SKEW_RAD, false, true);
      // Stepped ashlar cheek curbs descending per tread (eliminates tall dark slot!)
      const cheekH = Math.max(2.5, stepTop + 0.72 - pBot);
      for (const side of [-1, 1]) {
        const [cx, , cz] = templeMountToWorld(70 + side * (pW * 0.5 + 0.55), 0, szLocal);
        addBoxMesh(group, 1.1, cheekH, pTread + 0.36, cx, pBot + cheekH * 0.5, cz, mAshlar, TEMPLE_MOUNT_SKEW_RAD, true, true);
      }
    }
    // Seamless horizontal paved connector plaza joining final step directly onto emitted north road slab!
    if (lastEmittedRoadSlab) {
      const targetX = northRoadEnd ? northRoadEnd.x : lastEmittedRoadSlab.mx;
      const targetZ = northRoadEnd ? northRoadEnd.z : lastEmittedRoadSlab.mz;
      const rawDist = Math.hypot(targetX - measuredRoadStairFootX, targetZ - measuredRoadStairFootZ);
      const bridgeLen = rawDist + 3.2;
      const bridgeYaw = -Math.atan2(targetZ - measuredRoadStairFootZ, targetX - measuredRoadStairFootX);
      const bmx = (measuredRoadStairFootX + targetX) * 0.5;
      const bmz = (measuredRoadStairFootZ + targetZ) * 0.5;
      const bBot = Math.min(getTerrainHeight(measuredRoadStairFootX, measuredRoadStairFootZ), getTerrainHeight(targetX, targetZ)) - 4.0;
      const bH = Math.max(2.0, northSlabTopY - bBot);
      addBoxMesh(group, bridgeLen, bH, pW, bmx, bBot + bH * 0.5, bmz, mCourtyard, bridgeYaw, false, true);
      // Real horizontal gap between stair-foot/bridge edge and emitted last road slab center
      measuredRoadStairHorizGapM = Math.max(
        0,
        Math.hypot(lastEmittedRoadSlab.mx - bmx, lastEmittedRoadSlab.mz - bmz) - bridgeLen * 0.5,
      );
      void endLx;
    }
    // 2-step masonry end-return flank at east edge of T4 (lx=98..105) so terrace never ends as a sheer wedge!
    for (let e = 0; e < 2; e += 1) {
      const ew = 3.6;
      const elx = 98 + e * 3.5 + ew * 0.5;
      const eTop = terraceTops[3] - (e + 1) * 1.4;
      const [ex, , ez] = templeMountToWorld(elx, 0, terraceZ);
      const eBot = eTop - 10;
      addBoxMesh(group, ew, eTop - eBot, terraceDepth - e * 1.4, ex, eBot + (eTop - eBot) * 0.5, ez, mAshlar, TEMPLE_MOUNT_SKEW_RAD, true, true);
    }
  }
  // 3 exact edge-to-edge stair flights strictly inside the 8m gaps (ZERO overlap!)
  for (let i = 0; i < terraceDefs.length - 1; i += 1) {
    const gx0 = terraceDefs[i][1];
    const gx1 = terraceDefs[i + 1][0];
    const y0 = terraceTops[i];
    const y1 = terraceTops[i + 1];
    const steps = Math.max(5, Math.ceil(Math.abs(y1 - y0) / 0.35));
    const stepW = (gx1 - gx0) / steps;
    for (let s = 0; s < steps; s += 1) {
      const t = (s + 0.5) / steps;
      const lx = gx0 + (gx1 - gx0) * t;
      const [wx, , wz] = templeMountToWorld(lx, 0, terraceZ);
      const top = y0 + (y1 - y0) * t;
      const h = Math.max(3.0, top - (Math.min(y0, y1) - 12));
      addBoxMesh(group, stepW + 0.12, h, terraceDepth - 1.2, wx, top - h * 0.5, wz, mCourtyard, TEMPLE_MOUNT_SKEW_RAD, false, true);
    }
  }

  // Multi-Switchback Kidron Valley Trail: rendered seamlessly via city-fitted `uUrbanMaskTex` dirt path (no hard-edged 3D strip!)
  const kidronPts = sampleKidronPathPoints();
  const kidronPairs: Array<[number, number]> = kidronPts.map((p) => [p.x, p.z]);
  // Secondary Herodian streets: terrain-stepped paving in the same slab batch (0 extra draw calls)
  for (const street of HEROD_STREETS) {
    const pts = subdivideStreet(street);
    for (let i = 0; i < pts.length - 1; i += 1) {
      pushRoadSlab(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], HEROD_STREET_HALF_WIDTH_M * 2, 0.9, 0.16);
    }
  }
  // Finalize Pilgrimage Road (road curbs merged into extStepMatrices -> -1 dc!)
  group.add(makeInstanced(groundedBoxGeo, mCourtyard, roadSlabMatrices, false, true));
  void roadCurbMatrices;

  // =========================================================================
  // E2. POOL OF BETHESDA (John 5 — Twin Pools + 5 Porticoes, OUTSIDE AD 30 wall!)
  // =========================================================================
  const bx = BETHESDA_CENTER_X;
  const bz = BETHESDA_CENTER_Z;
  const by = BETHESDA_TERRACE_Y;
  const bBot = by - 14;
  // Perimeter courtyard deck (top = by + 3.4) built around open twin basins
  addBoxMesh(group, 86, 17.4, 10, bx, bBot + 8.7, bz - 33, mCourtyard, 0, false, true); // North edge
  addBoxMesh(group, 86, 17.4, 10, bx, bBot + 8.7, bz + 33, mCourtyard, 0, false, true); // South edge
  addBoxMesh(group, 12, 17.4, 56, bx - 37, bBot + 8.7, bz, mCourtyard, 0, false, true); // West edge
  addBoxMesh(group, 12, 17.4, 56, bx + 37, bBot + 8.7, bz, mCourtyard, 0, false, true); // East edge
  // Central dam wall dividing North & South twin pools (6.5m wide)
  addBoxMesh(group, 62, 17.4, 6.5, bx, bBot + 8.7, bz, mAshlar, 0, true, true);
  // Twin pool floors + water sheets
  addBoxMesh(group, 62, 1.0, 25.5, bx, by - 0.5, bz - 15.8, mPoolBed, 0, false, true);
  addBoxMesh(group, 62, 1.0, 25.5, bx, by - 0.5, bz + 15.8, mPoolBed, 0, false, true);
  // Merge twin Bethesda water sheets into 1 InstancedMesh (-1 dc!)
  const bWaterGeo = new THREE.PlaneGeometry(62, 25.5, 8, 6);
  bWaterGeo.rotateX(-Math.PI / 2);
  const bWaterMats = [-15.8, 15.8].map((zOff) => {
    const m = new THREE.Matrix4();
    m.setPosition(bx, by + 1.85, bz + zOff);
    return m;
  });
  group.add(makeInstanced(bWaterGeo, mWater, bWaterMats, false, false));
  // 5 Covered Porticoes (4 outer + central dam portico; columns pushed before instancing!)
  const bColY = by + 3.4;
  for (let px = -30; px <= 30; px += 15) {
    pushColumn(bx + px, bColY, bz - 31, 12.5, 0.85, 0);
    pushColumn(bx + px, bColY, bz + 31, 12.5, 0.85, 0);
    pushColumn(bx + px, bColY, bz, 12.5, 0.85, 0);
  }
  for (let pz = -18; pz <= 18; pz += 18) {
    pushColumn(bx - 35, bColY, bz + pz, 12.5, 0.85, 0);
    pushColumn(bx + 35, bColY, bz + pz, 12.5, 0.85, 0);
  }
  for (const rZ of [bz - 32, bz, bz + 32]) {
    addBoxMesh(group, 80, 1.6, 8.2, bx, bColY + 13.3, rZ, mAshlar);
    addBoxMesh(group, 82, 1.6, 9.2, bx, bColY + 14.9, rZ, mTerracotta);
  }
  for (const rX of [bx - 36, bx + 36]) {
    addBoxMesh(group, 8.2, 1.6, 70, rX, bColY + 13.3, bz, mAshlar);
    addBoxMesh(group, 9.2, 1.6, 72, rX, bColY + 14.9, bz, mTerracotta);
  }

  // =========================================================================
  // E3. HEROD'S PALACE & THREE TOWERS (Hippicus, Phasael, Mariamne)
  // =========================================================================
  const hpCx = HEROD_PALACE_CENTER_X; // -635
  // 2 stepped monumental foundation terraces absorb the ~40m north-south hillside slope
  const hpNorthTop = 164;
  const hpNorthBot = 132; // well below min corner ~139.6 - 6
  const hpSouthTop = 146;
  const hpSouthBot = 114; // well below min corner ~122.1 - 6
  addBoxMesh(group, 108, hpNorthTop - hpNorthBot, 120, hpCx, (hpNorthTop + hpNorthBot) * 0.5, 275, mAshlar);
  addBoxMesh(group, 108, hpSouthTop - hpSouthBot, 125, hpCx, (hpSouthTop + hpSouthBot) * 0.5, 397.5, mAshlar);
  addBoxMesh(group, 102, 1.2, 114, hpCx, hpNorthTop + 0.6, 275, mCourtyard, 0, false, true);
  addBoxMesh(group, 102, 1.2, 118, hpCx, hpSouthTop + 0.6, 397.5, mCourtyard, 0, false, true);
  // North Grand Palace Wing (marble façade + terracotta roof)
  addBoxMesh(group, 88, 22, 34, hpCx, hpNorthTop + 11.6, 294, mMarble);
  addBoxMesh(group, 92, 3.2, 38, hpCx, hpNorthTop + 24.2, 294, mTerracotta);
  // South Grand Palace Wing (Caesareum / Agrippium)
  addBoxMesh(group, 86, 20, 32, hpCx, hpSouthTop + 10.6, 422, mMarble);
  addBoxMesh(group, 90, 3.0, 36, hpCx, hpSouthTop + 22.1, 422, mTerracotta);
  // Central reflecting garden pool between wings
  addBoxMesh(group, 46, 0.8, 34, hpCx, hpSouthTop + 1.0, 372, mPoolBed, 0, false, true);
  const hpPoolGeo = new THREE.PlaneGeometry(42, 30, 4, 4);
  hpPoolGeo.rotateX(-Math.PI / 2);
  const hpPool = new THREE.Mesh(hpPoolGeo, mWater);
  hpPool.position.set(hpCx, hpSouthTop + 1.55, 372);
  group.add(hpPool);
  // Three Named Towers along north flank: Hippicus (W), Phasael (center tallest), Mariamne (E)
  const palaceTowers: Array<[number, number, number, number]> = [
    [-676, 16, 42, 16], // Hippicus
    [-635, 18, 52, 18], // Phasael
    [-594, 14, 36, 14], // Mariamne
  ];
  for (const [txp, tw, th, td] of palaceTowers) {
    addBoxMesh(group, tw, th, td, txp, hpNorthTop + th * 0.5, 228, mAshlar);
    addBoxMesh(group, tw + 2.0, 2.6, td + 2.0, txp, hpNorthTop + th + 1.3, 228, mMarble);
  }
  // Colonnaded courtyard front piers (push before column InstancedMesh finalization!)
  for (let px = -34; px <= 34; px += 17) {
    pushColumn(hpCx + px, hpNorthTop + 1.2, 315, 18, 1.15, 0);
    pushColumn(hpCx + px, hpSouthTop + 1.2, 402, 16, 1.1, 0);
  }

  const oliveCoords: Array<[number, number, number]> = [];
  const cypressCoords: Array<[number, number, number]> = [];
  const detailCtx: HerodDetailContext = {
    group,
    batcher,
    mats: {
      ashlar: mAshlar,
      courtyard: mCourtyard,
      marble: mMarble,
      terracotta: mTerracotta,
      dark: mDarkInterior,
      wood: mCrossWood,
      awning: mAwning,
      earth: mAwning,
      poolBed: mPoolBed,
      rock: mRock,
    },
    rng: mulberry32(3030),
    wallMatrices,
    olives: oliveCoords,
    cypresses: cypressCoords,
  };
  addHerodPalaceDetails(detailCtx, hpNorthTop, hpSouthTop, pushColumn);
  addWesternWallShops(detailCtx);
  const plazas = addHerodPlazas(detailCtx);

  // =========================================================================
  // E4. KIDRON VALLEY TOMBS (Monument of Absalom & Tomb of Benei Hezir, Mt 23:29)
  // =========================================================================
  const absX = 335;
  const absZ = 120;
  const absBot = getTerrainHeight(absX - 10, absZ) - 8;
  const absTop = getTerrainHeight(absX, absZ) + 12;
  addBoxMesh(group, 10.5, absTop - absBot, 10.5, absX, (absTop + absBot) * 0.5, absZ, mMarble);
  addBoxMesh(group, 11.4, 1.8, 11.4, absX, absTop + 0.9, absZ, mAshlar);
  batcher.add(group, new THREE.CylinderGeometry(4.2, 4.6, 5.5, 16), absX, absTop + 4.5, absZ, mMarble);
  batcher.add(group, new THREE.ConeGeometry(4.4, 10.5, 16), absX, absTop + 12.5, absZ, mMarble);

  // Tomb of Benei Hezir rock-cut façade (columns stand clearly in front of dark porch recess)
  const bhX = 338;
  const bhZ = 155;
  const bhBot = getTerrainHeight(bhX - 10, bhZ) - 8;
  const bhTop = getTerrainHeight(bhX, bhZ) + 12;
  addBoxMesh(group, 10, bhTop - bhBot, 14, bhX, (bhTop + bhBot) * 0.5, bhZ, mAshlar);
  addBoxMesh(group, 1.2, 8.5, 9.5, bhX - 4.5, bhTop - 5.2, bhZ, mDarkInterior, 0, false, false);
  pushColumn(bhX - 5.8, bhTop - 9.4, bhZ - 2.6, 8.5, 0.72, 0);
  pushColumn(bhX - 5.8, bhTop - 9.4, bhZ + 2.6, 8.5, 0.72, 0);

  // Finalize all fluted columns, plinth bases & Corinthian capitals (3 draw calls total!)
  group.add(makeInstanced(createFlutedColumnGeometry(1.15, 16, 28, quality === 'cinematic' ? 6 : 3), mMarble, colMatrices, true, true));
  group.add(makeInstanced(createCorinthianCapitalGeometry(1.15), mMarble, capMatrices, false, true));
  group.add(makeInstanced(new THREE.BoxGeometry(2.8, 1.8, 2.8), mMarble, baseMatrices, false, true));

  // =========================================================================
  // F. 1ST-CENTURY LANE-AND-LOT CONTIGUOUS URBAN FABRIC (shared with BC eras!)
  // =========================================================================
  const herodWallPoly: ReadonlyArray<[number, number]> = [...wallPath, wallPath[0]];
  // Coarse centre line (every 8th sample) keeps lot clearance checks fast; deviation stays < 0.3 m
  const pilgrimLine = pilgrimPts
    .filter((_, i) => i % 8 === 0 || i === pilgrimPts.length - 1)
    .map((p): [number, number] => [p.x, p.z]);
  const herodStreets: ReadonlyArray<ReadonlyArray<[number, number]>> = [pilgrimLine, ...HEROD_STREETS];
  // Circles hug each landmark (exact oriented footprints are enforced in `isReserved`), so lots and
  // lanes reach right up to the precincts instead of leaving broad bare halos around them.
  const herodExclusions = [
    ...[-125, 0, 125].map((lz) => {
      const [x, , z] = templeMountToWorld(0, 0, lz);
      return { x, z, radiusM: 126 };
    }),
    { x: sx, z: sz, radiusM: 62 },
    ...[250, 295, 340, 385, 425].map((z) => ({ x: HEROD_PALACE_CENTER_X, z, radiusM: 60 })),
    { x: HEROD_FORECOURT.x, z: HEROD_FORECOURT.z - 22, radiusM: 34 },
    { x: HEROD_FORECOURT.x, z: HEROD_FORECOURT.z + 22, radiusM: 34 },
    { x: HEROD_MARKET.x, z: HEROD_MARKET.z, radiusM: 20 },
  ];
  const siloamCos = Math.cos(SILOAM_ROT_Y);
  const siloamSin = Math.sin(SILOAM_ROT_Y);
  const isReserved = (hx: number, hz: number, pad: number): boolean => {
    const [lx, lz] = worldToTempleMount(hx, hz);
    // Temple Mount + western-wall shops, Robinson's Arch pier, Hulda forecourt terraces
    if (lx > -151 - pad && lx < 152 + pad && lz > -300 - pad && lz < 232 + pad) return true;
    if (lx > -181 - pad && lx < -138 && lz > 166 - pad && lz < 190 + pad) return true;
    if (lx > -84 - pad && lx < 108 + pad && lz > 220 && lz < 270 + pad) return true;
    if (
      hx > HEROD_PALACE_MIN_X - 4 - pad && hx < HEROD_PALACE_MAX_X + 4 + pad &&
      hz > HEROD_PALACE_MIN_Z - 4 - pad && hz < HEROD_PALACE_MAX_Z + 4 + pad
    ) return true;
    const px = hx - sx;
    const pz = hz - sz;
    if (
      Math.abs(px * siloamCos - pz * siloamSin) < 62 + pad &&
      px * siloamSin + pz * siloamCos > -52 - pad && px * siloamSin + pz * siloamCos < 46 + pad
    ) return true;
    return isInsidePad(HEROD_FORECOURT, hx, hz, 1.5 + pad) || isInsidePad(HEROD_MARKET, hx, hz, 1.5 + pad);
  };
  const isUpperCity = (x: number, z: number) => z > 196 && x < -212 - (z - 196) * 0.03;

  // Limewashed Upper City walls, warmer mud plaster below; matte roofs (ZERO cobbled roofs!)
  const mHerodPlaster = createMasonryMaterial('plaster', quality, { tintHex: '#d3c5ab' });
  const mHerodPlasterAlt = mHerodPlaster.clone();
  mHerodPlasterAlt.color.set('#bfad90');
  const mVillaPlaster = mHerodPlaster.clone();
  // Linear values above 1 lift the tan plaster map to fresh limewash
  mVillaPlaster.color.setRGB(1.5, 1.45, 1.32);
  const mHerodRoof = new THREE.MeshStandardMaterial({
    color: '#a8937a',
    roughness: 0.96,
    metalness: 0.01,
    envMapIntensity: 0.25,
  });

  const herodAlleys: Array<Array<[number, number]>> = [];
  const placedHouses: PlacedHouseRecord[] = [];
  const houseBudget = quality === 'cinematic' ? 2300 : 2180;
  const districts = [
    {
      // Upper City: broad courtyard villas with tiled reception wings
      inDistrict: isUpperCity,
      bounds: { minX: -745, maxX: -205, minZ: 196, maxZ: 800 },
      rowSpacingM: 29.5,
      crossSpacingM: 52,
      lotWidthRange: [13, 18.5] as [number, number],
      lotDepthRange: [10.6, 12.6] as [number, number],
      heightRange: [5.6, 9.4] as [number, number],
      heroShare: 0.5,
      priorityCenters: [[-480, 335], [-330, 362], [-240, 480]] as Array<[number, number]>,
      wall: mVillaPlaster,
      wallAlt: mHerodPlaster,
      tiled: true,
      seed: 2002,
    },
    {
      // Lower City, Tyropoeon and the northern quarter: tight party-wall rows
      inDistrict: (x: number, z: number) => !isUpperCity(x, z),
      bounds: { minX: -450, maxX: 142, minZ: -265, maxZ: 900 },
      rowSpacingM: 24.4,
      crossSpacingM: 58,
      lotWidthRange: [9.8, 14.2] as [number, number],
      lotDepthRange: [8.8, 10.4] as [number, number],
      heightRange: [4.4, 7.6] as [number, number],
      heroShare: 0.5,
      priorityCenters: [[92, 560], [-20, 560], [-40, 680], [-160, 410], [-166, 520], [-230, 20]] as Array<[number, number]>,
      wall: mHerodPlaster,
      wallAlt: mHerodPlasterAlt,
      tiled: false,
      seed: 2033,
    },
  ];
  const detailedCap = quality === 'cinematic' ? 300 : 150;
  for (const dist of districts) {
    const lanes: Array<Array<[number, number]>> = [];
    for (const lane of generateAlleyNetwork(herodWallPoly, wallPath, dist.bounds, herodStreets, herodExclusions, {
      gridAngle: TEMPLE_MOUNT_SKEW_RAD,
      rowSpacingM: dist.rowSpacingM,
      crossSpacingM: dist.crossSpacingM,
      wallClearanceM: 10.5,
      streetClearanceM: 8.5,
    })) {
      // Clip each lane to its own district so the two street grids meet instead of overlapping
      let run: Array<[number, number]> = [];
      for (const pt of [...lane, null]) {
        if (pt && dist.inDistrict(pt[0], pt[1]) && !isReserved(pt[0], pt[1], 1)) run.push(pt);
        else {
          if (run.length >= 2) lanes.push(run);
          run = [];
        }
      }
    }
    herodAlleys.push(...lanes);
    placedHouses.push(
      ...populateWalledCityFabric(group, batcher, {
        wallPoly: herodWallPoly,
        wallPath,
        bounds: dist.bounds,
        streetPaths: herodStreets,
        alleyPaths: lanes,
        streetHalfWidthM: 4.8,
        exclusions: herodExclusions,
        extraExclude: (hx, hz, pad) => {
          if (isReserved(hx, hz, pad * 0.78)) return true;
          // Royal park west and north of the palace stays planted, not built over (War 5.180-181)
          if (hz > 150 && hx < -455 && (hz < 214 || (hx < HEROD_PALACE_MIN_X && hz < 470))) return true;
          // Keep the full footprint on this side of the district line
          return !dist.inDistrict(hx - pad, hz) || !dist.inDistrict(hx + pad, hz) || !dist.inDistrict(hx, hz - pad) || !dist.inDistrict(hx, hz + pad);
        },
        targetHouses: houseBudget - placedHouses.length,
        heroCompactCap: Math.round(detailedCap * dist.heroShare),
        priorityCenters: dist.priorityCenters,
        treeCount: 0,
        clearanceM: 11.5,
        gridAngle: TEMPLE_MOUNT_SKEW_RAD,
        lotWidthRange: dist.lotWidthRange,
        lotDepthRange: dist.lotDepthRange,
        heightRange: dist.heightRange,
        style: 'herodian',
        emitStreets: false,
        emitTrees: false,
        seed: dist.seed,
        getH: getTerrainHeight,
        mats: {
          basement: mWall,
          wall: dist.wall,
          wallAlt: dist.wallAlt,
          trim: mAshlar,
          roof: mHerodRoof,
          wood: mCrossWood,
          dark: mDarkInterior,
          awning: mAwning,
          // Roof tiles mark elite villas; ordinary homes keep flat parapeted roofs (Deut 22:8)
          terracotta: dist.tiled ? mTerracotta : undefined,
        },
        paveMat: mCourtyard,
      }),
    );
  }

  const pockets = fillCityPockets(detailCtx, {
    wallPoly: herodWallPoly,
    wallPath,
    houses: placedHouses,
    streets: [
      { path: pilgrimLine, halfWidthM: 5.2 },
      ...HEROD_STREETS.map((path) => ({ path, halfWidthM: HEROD_STREET_HALF_WIDTH_M + 0.4 })),
    ],
    isReserved: (x, z) => isReserved(x, z, 0),
    maxTrees: quality === 'cinematic' ? 120 : 84,
  });

  // Apply crisp city-fitted 256×256 trodden-earth urban ground & alley + Kidron trail mask (0 extra draw calls!)
  const oldMask = terrainMat.uniforms.uUrbanMaskTex?.value as THREE.Texture | undefined;
  const herodUrbanMask = createUrbanGroundMaskTexture(
    herodWallPoly,
    herodStreets,
    herodExclusions,
    256,
    herodAlleys,
    [kidronPairs],
  );
  terrainMat.uniforms.uUrbanMaskTex.value = herodUrbanMask;
  if (herodUrbanMask.userData.bounds) {
    terrainMat.uniforms.uUrbanMaskBounds.value.copy(herodUrbanMask.userData.bounds as THREE.Vector4);
  }
  if (oldMask && oldMask !== herodUrbanMask) oldMask.dispose();

  // =========================================================================
  // G. UNIFIED MEDITERRANEAN OLIVE & CYPRESS GROVES (ez-tree GLB + fallback)
  // =========================================================================
  // Gethsemane 4-sided slope-hugging walled olive garden (merged into wallMatrices -> 0 extra draw calls!)
  const [gethX, , gethZ] = JERUSALEM_LANDMARKS.gethsemane;
  const gethHalf = 48;
  const gethYaw = 0.12;
  const gCos = Math.cos(gethYaw);
  const gSin = Math.sin(gethYaw);
  const gethToWorld = (lx: number, lz: number): [number, number] => [
    gethX + lx * gCos + lz * gSin,
    gethZ - lx * gSin + lz * gCos,
  ];
  const gethSides: Array<[[number, number], [number, number]]> = [
    [[-gethHalf, -gethHalf], [gethHalf, -gethHalf]], // North
    [[gethHalf, -gethHalf], [gethHalf, gethHalf]],   // East
    [[gethHalf, gethHalf], [-gethHalf, gethHalf]],   // South
    [[-gethHalf, gethHalf], [-gethHalf, -gethHalf]], // West (faces Kidron/Temple)
  ];
  const gethSegs = 8;
  for (let side = 0; side < gethSides.length; side += 1) {
    const [[lx1, lz1], [lx2, lz2]] = gethSides[side];
    for (let s = 0; s < gethSegs; s += 1) {
      if (side === 3 && (s === 3 || s === 4)) continue;
      const t0 = s / gethSegs;
      const t1 = (s + 1) / gethSegs;
      const [xA, zA] = gethToWorld(lx1 + (lx2 - lx1) * t0, lz1 + (lz2 - lz1) * t0);
      const [xB, zB] = gethToWorld(lx1 + (lx2 - lx1) * t1, lz1 + (lz2 - lz1) * t1);
      const mx = (xA + xB) * 0.5;
      const mz = (zA + zB) * 0.5;
      const yA = getTerrainHeight(xA, zA);
      const yB = getTerrainHeight(xB, zB);
      const yMid = getTerrainHeight(mx, mz);
      const minY = Math.min(yA, yB, yMid);
      const maxY = Math.max(yA, yB, yMid);
      const baseY = minY - 6.0;
      const topY = maxY + 3.6;
      const segH = topY - baseY;
      const segLen = Math.hypot(xB - xA, zB - zA);
      dummy.position.set(mx, baseY + segH * 0.5, mz);
      dummy.rotation.set(0, -Math.atan2(zB - zA, xB - xA), 0);
      dummy.scale.set(segLen + 0.8, segH, 2.6);
      dummy.updateMatrix();
      wallMatrices.push(dummy.matrix.clone());
    }
  }
  addOuterLandscape(detailCtx, {
    wallPoly: herodWallPoly,
    kidronPath: kidronPairs,
    gethsemane: [gethX, gethZ],
    golgotha: [gx, gz],
    rockGeometry: (rx, ry, rz, seed) => createQuarryRockGeometry(rx, ry, rz, seed, 1),
    terraceRuns: quality === 'cinematic' ? 84 : 66,
    slopeTrees: quality === 'cinematic' ? 90 : 46,
    ledges: 22,
  });
  // Finalize city + Gethsemane walls in a single InstancedMesh draw call
  group.add(makeInstanced(groundedBoxGeo, mWall, wallMatrices, true, true));

  // Ancient stone olive press basin & millstone wheel grounded to exact local terrain height
  const pressX = gethX - 10;
  const pressZ = gethZ + 6;
  const pressGroundY = getTerrainHeight(pressX, pressZ);
  const pressMinY = Math.min(
    pressGroundY,
    getTerrainHeight(pressX - 3.8, pressZ),
    getTerrainHeight(pressX + 3.8, pressZ),
    getTerrainHeight(pressX, pressZ - 3.8),
    getTerrainHeight(pressX, pressZ + 3.8),
  );
  const pressBaseBottom = pressMinY - 2.0;
  const pressTopY = pressGroundY + 1.4;
  const pressBaseH = pressTopY - pressBaseBottom;
  batcher.add(group, new THREE.CylinderGeometry(4.2, 4.5, pressBaseH, 16), pressX, pressBaseBottom + pressBaseH * 0.5, pressZ, mAshlar);
  batcher.add(group, new THREE.CylinderGeometry(2.6, 2.6, 1.3, 16), pressX, pressTopY + 0.65, pressZ, mAshlar);

  let gethTreesPlaced = 0;
  let gethAttempts = 0;
  while (gethTreesPlaced < 42 && gethAttempts < 240) {
    gethAttempts += 1;
    const lx = (rng() - 0.5) * 80;
    const lz = (rng() - 0.5) * 80;
    if (lx < -26 && Math.abs(lz) < 10) continue;
    const [ox, oz] = gethToWorld(lx, lz);
    if (Math.hypot(ox - pressX, oz - pressZ) < 9.5) continue;
    oliveCoords.push([ox, oz, 1.15 + rng() * 0.45]);
    gethTreesPlaced += 1;
  }
  // Mount of Olives ridge groves (calibrated for ez-tree GLB 324 tris/olive within <=450k budget!)
  const ridgeTrees = quality === 'cinematic' ? 80 : 30;
  for (let i = 0; i < ridgeTrees; i += 1) {
    const ox = 330 + rng() * 760;
    const oz = -820 + rng() * 1640;
    if (Math.hypot(ox - gethX, oz - gethZ) < 62) continue;
    if (Math.hypot(ox - KIDRON_TOMBS_X, oz - KIDRON_TOMBS_Z) < 34) continue;
    const sc = 1.0 + rng() * 0.65;
    if (i % 7 === 0) cypressCoords.push([ox, oz, sc]);
    else oliveCoords.push([ox, oz, sc]);
  }
  // Garden Tomb cypress/olive cluster near Golgotha
  for (let i = 0; i < 24; i += 1) {
    const tx = gx - 38 - rng() * 72;
    const tz = gz - 20 - rng() * 75;
    const sc = 0.95 + rng() * 0.4;
    if (i % 3 === 0) cypressCoords.push([tx, tz, sc]);
    else oliveCoords.push([tx, tz, sc]);
  }
  addTreeGroves(group, oliveCoords, getHerodTreeGroundY, 'olive');
  addTreeGroves(group, cypressCoords, getHerodTreeGroundY, 'cypress');

  // Flush all batched static box geometries into single draw calls per (parent, material, shadow)
  batcher.flush();

  // Calculate accurate rendered triangle & draw-call counts
  let triangles = 0;
  let drawCalls = 0;
  group.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      drawCalls += 1;
      const idxCount = obj.geometry.index
        ? obj.geometry.index.count
        : obj.geometry.attributes.position.count;
      triangles += (idxCount / 3) * obj.count;
    } else if (obj instanceof THREE.Mesh) {
      drawCalls += 1;
      const idxCount = obj.geometry.index
        ? obj.geometry.index.count
        : obj.geometry.attributes.position.count;
      triangles += idxCount / 3;
    }
  });

  return {
    group,
    sharedUniforms: shared,
    skyMat,
    altarParticleMat: altarParticles.material,
    placedHouses,
    urban: { plazas, pockets },
    huldaMetrics: {
      doubleFootY,
      doubleFootMaxTerrainY,
      tripleFootY: measuredTripleBottomStepTopY,
      t4TopY: measuredT4DeckTopY,
      tripleFootMaxTerrainY,
      roadPortalGapM: measuredRightParapetStartX - measuredLeftParapetEndX,
      t4LeftParapetRightEdgeX: measuredLeftParapetEndX,
      t4RightParapetLeftEdgeX: measuredRightParapetStartX,
      roadStairEndY: measuredRoadStairEndY,
      roadStairFootX: measuredRoadStairFootX,
      roadStairFootZ: measuredRoadStairFootZ,
      northRoadSlabTopY: measuredNorthRoadSlabTopY,
      northRoadSlabDistToTripleGateM: measuredNorthRoadSlabDistToTripleGateM,
      roadStairHorizGapM: measuredRoadStairHorizGapM,
    },
    stats: {
      triangles: Math.round(triangles),
      drawCalls,
    },
  };
}
