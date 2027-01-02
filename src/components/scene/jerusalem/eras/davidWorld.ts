import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import {
  addCertaintyBeacon,
  buildFortification,
  type FortificationResult,
} from '../../shared/sharedFortification';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createClassicalColumnGeometry,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import {
  createUrbanGroundMaskTexture,
  generateAlleyNetwork,
  populateWalledCityFabric,
  type PlacedHouseRecord,
} from '../../shared/sharedHouseKit';
import { createMasonryMaterial } from '../../shared/sharedMasonry';
import {
  addSegmentedTerraceWall,
  createRubbleSkirtInstanced,
  createSteppedStoneTerraceMesh,
} from '../../shared/sharedRocks';
import {
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import { createNaturalQuarryRockMaterial } from '../../jerusalemShaders';
import { addGihonSpringFeature } from '../../shared/sharedWaterFeatures';
import { createSteadyFires } from '../../shared/sharedFire';
import { addFigures } from '../../shared/sharedPeople';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import { BC_LANDSCAPE, addBcGroves, addRockLedges, createCityTerrainAxes } from './bcLandscape';
import { PALACE_TERRACE, THRESHING_FLOOR, addDavidPalace, addThreshingFloor, createDavidHeightfield } from './davidSite';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
} from '../../jerusalemMath';

export const DAVID_WALL_PATH: ReadonlyArray<[number, number]> = [
  [-58, 255], [-64, 395], [-52, 545], [-16, 635],
  [40, 608], [60, 515], [64, 385], [58, 255], [-58, 255],
];

export interface DavidWorldResult extends BuiltSceneWorld {
  fortification: FortificationResult;
  placedHouses: PlacedHouseRecord[];
  palaceBounds: { minCornerY: number; baseBottomY: number };
  palaceStairMetrics: { maxGapM: number; maxRiseM: number; maxPitchDeg: number };
  feet: Array<[number, number, number]>;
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

/**
 * Late reign of David (about 1000 BC): a 4-5 ha town on the eastern ridge, no temple and no
 * western hill. Palace site, stepped mantle and wall line are all debated and marked so.
 */
export function buildDavidWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  showCertainty = false,
): DavidWorldResult {
  const getH = createDavidHeightfield();
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const davidStreets: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [[3, 334], [2, 376], [0, 465], [6, 545], [12, 608]],
    [[-32, 470], [4, 465], [48, 468]],
  ];
  const davidExclusions = [
    { x: PALACE_TERRACE.x, z: PALACE_TERRACE.z, radiusM: 36 },
    { x: 64, z: 315, radiusM: 20 },
  ];
  const davidBounds = { minX: -56, maxX: 56, minZ: 268, maxZ: 625 };
  const davidAlleys = generateAlleyNetwork(DAVID_WALL_PATH, DAVID_WALL_PATH, davidBounds, davidStreets, davidExclusions, {
    rowSpacingM: 21.0,
    crossSpacingM: 42.0,
    wallClearanceM: 8.5,
    streetClearanceM: 4.5,
  });
  const segs = quality === 'cinematic' ? 176 : 128;
  const urbanMaskTex = createUrbanGroundMaskTexture(DAVID_WALL_PATH, davidStreets, davidExclusions, 256, davidAlleys);
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0, urbanMaskTex, {
    landscape: { ...BC_LANDSCAPE, clear: [[THRESHING_FLOOR.x, THRESHING_FLOOR.z, 27, 25], [0, 440, 60, 180]] },
    valleyFill: 0.22,
  });
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH, createCityTerrainAxes(segs, -150, 170, -70, 660)), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Share ONE generated fieldstone CanvasTexture set across all 4 material tints (zero duplicate baking!)
  const mFieldstone = createMasonryMaterial('fieldstone', quality, { tintHex: '#cabb9b' });
  const mAshlar = createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#cfc0a2' });
  const mFieldstoneAO = mFieldstone.clone();
  mFieldstoneAO.vertexColors = true;
  const mStoneLight = mFieldstone.clone();
  mStoneLight.color.set('#e2d4ba');
  const mBasement = mFieldstone.clone();
  mBasement.color.set('#bdb099');
  const mPave = createMasonryMaterial('flagstone', quality, { tintHex: '#c6b89e' });
  const mCedar = new THREE.MeshStandardMaterial({ color: '#4a3120', roughness: 0.9, metalness: 0.02 });
  // Share ONE textured weathered plaster CanvasTexture set across both wall variants (kills blinding white cubes!)
  const mPlaster = createMasonryMaterial('plaster', quality, { tintHex: '#cfc0a6' });
  const mPlasterWarm = mPlaster.clone();
  mPlasterWarm.color.set('#c2b196');
  const mRoof = new THREE.MeshStandardMaterial({ color: '#9e886c', roughness: 0.96 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });
  const mJar = new THREE.MeshStandardMaterial({ color: '#a86942', roughness: 0.86 });
  const mRock = new THREE.MeshStandardMaterial({ color: '#8d7e68', roughness: 0.95 });
  const mAwning = new THREE.MeshStandardMaterial({ color: '#9e7b54', roughness: 0.94 });

  // Rugged cyclopean fieldstone defensive circuit around the 4-5ha ridge
  const fortification = buildFortification({
    path: DAVID_WALL_PATH,
    closed: true,
    getH,
    masonry: 'fieldstone',
    tintHex: '#cabb9b',
    quality,
    wallHeightM: 8.4,
    thicknessM: 4.2,
    batterRatio: 0.26,
    skirtDepthM: 10.0,
    sampleStepM: 5.0,
    tileM: 7.0,
    parapetHeightM: 1.3,
    crenellations: { style: 'merlon', spacingM: 4.8 },
    towerEveryM: 76,
    gates: [
      { id: 'dav-gihon', labelKo: '기혼 수구 문', nearX: 61.4, nearZ: 469.5, openingWidthM: 5.6, timberDoors: true, certainty: 'disputed' },
      { id: 'dav-south', labelKo: '남문', nearX: 12, nearZ: 621.5, openingWidthM: 5.8, timberDoors: true, certainty: 'disputed' },
    ],
    rubbleSkirt: true,
    certainty: 'disputed',
    showCertainty,
    seed: 1000,
  });
  group.add(fortification.group);

  // Stepped Stone Structure: a mantle of rough courses against the east slope, carrying the
  // palace terrace above it. Fractured strata on both flanks run into the same hillside.
  group.add(createSteppedStoneTerraceMesh(308, 48, 51, 96, 17, getH, mFieldstoneAO));
  addRockLedges(
    group,
    [
      [88, 278, 9, 3, 3.4, 1], [99, 290, 8, 3, 3, 2], [104, 306, 9, 3, 3, 3], [101, 324, 8, 3, 3, 4], [88, 340, 9, 3, 3.4, 5],
      [74, 346, 7, 2.6, 2.8, 6], [78, 270, 8, 2.8, 3, 7], [112, 352, 8, 3, 2.6, 8], [114, 270, 9, 3, 2.8, 9],
      [86, 430, 8, 2.6, 2.6, 10], [-84, 330, 9, 3, 3, 11], [-90, 450, 9, 3, 3, 12], [-74, 590, 8, 2.8, 2.8, 13],
      [-26, -52, 8, 2.8, 2.4, 14], [30, 4, 8, 2.8, 2.4, 15], [26, -48, 8, 2.6, 2.4, 16], [-28, 8, 7, 2.6, 2.2, 17],
    ].map(([x, z, length, depth, height, seed]) => ({ x, z, length, depth, height, seed })),
    getH,
    sharedUniforms,
  );
  const scree: Array<[number, number]> = [];
  const screeRng = mulberry32(10042);
  for (let i = 0; i < 44; i += 1) scree.push([92 + screeRng() * 24, 276 + screeRng() * 70]);
  const sssRockMat = createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4');
  group.add(createRubbleSkirtInstanced(scree, (rx, rz) => getH(rx, rz) - 0.3, sssRockMat, 10042, [0.45, 1.2]));
  if (showCertainty) {
    addCertaintyBeacon(group, 68, getH(68, 315), 315, 24, 'disputed', getH);
  }

  // Retaining walls stepping down from the palace terrace to the mantle
  for (const [x, z, len] of [[31, 306, 46], [36.5, 307, 44], [42, 308, 40], [47.5, 309, 36], [-29, 306, 40]] as const) {
    addSegmentedTerraceWall(group, batcher, x, z, len, Math.PI / 2, getH, mBasement, 5);
  }

  // David's palace on the levelled terrace (`disputed` site and plan)
  const palX = PALACE_TERRACE.x;
  const palZ = PALACE_TERRACE.z;
  const palColH = 5.6;
  const palace = addDavidPalace(
    group, batcher, getH,
    { ashlar: mAshlar, ashlarLight: mStoneLight, rubble: mBasement, plaster: mPlaster, plasterWarm: mPlasterWarm, roof: mRoof, cedar: mCedar, dark: mDark, pave: mPave },
    createClassicalColumnGeometry('proto-aeolic', 0.46, palColH, quality),
    palColH,
  );
  if (showCertainty) {
    addCertaintyBeacon(group, palX, PALACE_TERRACE.y, palZ, 28, 'disputed', getH);
  }

  // Dense City of David lane-and-lot party-wall compounds + stepped ridge spine street + courtyard trees!
  const placedHouses = populateWalledCityFabric(group, batcher, {
    wallPoly: DAVID_WALL_PATH,
    wallPath: DAVID_WALL_PATH,
    bounds: davidBounds,
    streetPaths: davidStreets,
    alleyPaths: davidAlleys,
    exclusions: davidExclusions,
    extraExclude: (x, z) =>
      Math.hypot(
        Math.max(0, Math.abs(x - PALACE_TERRACE.x) - PALACE_TERRACE.halfW),
        Math.max(0, Math.abs(z - PALACE_TERRACE.z) - PALACE_TERRACE.halfD),
      ) < 17,
    targetHouses: 230,
    heroCompactCap: 150,
    treeCount: 24,
    clearanceM: 10.5,
    lotWidthRange: [7.0, 9.4],
    lotDepthRange: [6.4, 8.6],
    seed: 1000,
    getH,
    mats: {
      basement: mBasement,
      wall: mPlaster,
      wallAlt: mPlasterWarm,
      trim: mStoneLight,
      roof: mRoof,
      wood: mCedar,
      dark: mDark,
      jar: mJar,
      awning: mAwning,
    },
    paveMat: mPave,
  });

  // Carved rock-grotto Gihon Spring + fortified bastion tower at Kidron floor (80, 555)
  addGihonSpringFeature(
    group,
    batcher,
    GIHON_SPRING_X,
    GIHON_WATER_Y,
    GIHON_SPRING_Z,
    getH,
    sharedUniforms,
    quality,
    mFieldstone,
    mRock,
  );
  // Battered bastion tower west-north of the spring basin (clear of water!)
  batcher.add(group, createWorldScaledBoxGeometry(15.5, 9.0, 15.5, 6), GIHON_SPRING_X - 18, GIHON_WATER_Y + 0.5, GIHON_SPRING_Z - 12, mFieldstone);
  batcher.add(group, createWorldScaledBoxGeometry(12.5, 9.5, 12.5, 5), GIHON_SPRING_X - 18, GIHON_WATER_Y + 9.2, GIHON_SPRING_Z - 12, mFieldstone);
  batcher.add(group, createWorldScaledBoxGeometry(13.5, 1.1, 13.5, 4), GIHON_SPRING_X - 18, GIHON_WATER_Y + 14.2, GIHON_SPRING_Z - 12, mStoneLight);
  if (showCertainty) {
    addCertaintyBeacon(group, GIHON_SPRING_X - 18, GIHON_WATER_Y, GIHON_SPRING_Z - 12, 18, 'disputed', getH);
  }

  // Araunah's threshing floor on the bare northern summit
  const moriah = addThreshingFloor(group, batcher, getH, sharedUniforms, { rubble: mBasement, wood: mCedar, rng: mulberry32(2418) });
  const altarFire = createSteadyFires(
    [{ x: moriah.altarTop[0], y: moriah.altarTop[1], z: moriah.altarTop[2], radius: 0.85, height: 2.2, tongues: 9 }],
    sharedUniforms,
    20,
  );
  group.add(altarFire.group);

  // Agricultural dry-stone terrace walls & field boulders along Kidron / western slopes (0 extra dc!)
  const slopeRng = mulberry32(10099);
  const terraceBoulders: Array<[number, number]> = [];
  for (const [tx, tz, len, ang] of [
    [138, 415, 34, 1.48],
    [152, 505, 42, 1.52],
    [168, 605, 36, 1.44],
    [205, 470, 38, 1.55],
    [-118, 410, 30, 1.58],
    [-132, 515, 32, 1.50],
  ] as const) {
    addSegmentedTerraceWall(group, batcher, tx, tz, len, ang, getH, mBasement, 6.5);
    for (let b = 0; b < 5; b += 1) {
      terraceBoulders.push([tx + (slopeRng() - 0.5) * 46, tz + (slopeRng() - 0.5) * 38]);
    }
  }
  for (let b = 0; b < 28; b += 1) {
    const bx = b < 16 ? 115 + slopeRng() * 195 : -240 + slopeRng() * 150;
    const bz = 240 + slopeRng() * 480;
    terraceBoulders.push([bx, bz]);
  }
  group.add(createRubbleSkirtInstanced(terraceBoulders, (bx, bz) => getH(bx, bz) - 0.35, sssRockMat, 10077, [0.7, 1.9]));

  const rng = mulberry32(1001);
  addBcGroves(group, getH, {
    rng,
    wallPath: DAVID_WALL_PATH,
    groves: [
      [205, 470, 60, 11], [215, 600, 60, 9], [150, 300, 44, 6], [-150, 420, 62, 10], [-175, 560, 60, 8], [60, 60, 55, 8],
      [-90, 90, 60, 8], [330, 250, 95, 10], [420, 20, 110, 9], [-60, -130, 60, 6],
    ],
    avoid: (x, z) =>
      Math.hypot(x - GIHON_SPRING_X, z - GIHON_SPRING_Z) < 26 || Math.hypot(x - THRESHING_FLOOR.x, z - THRESHING_FLOOR.z) < 30,
  });
  const feet = addFigures(
    group,
    [
      ...moriah.figures,
      { x: palX - 2, z: palZ + 8, rot: 0, lift: palace.floorY - getH(palX - 2, palZ + 8) },
      { x: palX + 6, z: palZ + 10, rot: -1.2, lift: palace.floorY - getH(palX + 6, palZ + 10) },
      { x: palX + 3, z: palZ + 27, rot: Math.PI, pose: 'carry' },
      { x: palX - 4, z: palZ + 30, rot: 0.4 },
      { x: GIHON_SPRING_X + 13, z: GIHON_SPRING_Z + 4, rot: -1.5, pose: 'carry' },
      { x: GIHON_SPRING_X + 16, z: GIHON_SPRING_Z + 8, rot: -2.2 },
    ],
    getH,
  );

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    altarLightPos: [moriah.altarTop[0], moriah.altarTop[1] + 10, moriah.altarTop[2]],
    fortification,
    placedHouses,
    palaceBounds: palace.bounds,
    palaceStairMetrics: palace.stair,
    feet,
    onFrame: (t) => altarFire.update(t),
  };
}
