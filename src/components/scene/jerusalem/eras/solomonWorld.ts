import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addTreeGroves } from '../../shared/sharedEffects';
import {
  buildFortification,
  type FortificationResult,
} from '../../shared/sharedFortification';
import {
  StaticBoxBatcher,
  computeMeshStats,
} from '../../shared/sharedGeometry';
import { addSegmentedTerraceWall, createRubbleSkirtInstanced } from '../../shared/sharedRocks';
import { createNaturalQuarryRockMaterial } from '../../jerusalemShaders';
import {
  createUrbanGroundMaskTexture,
  generateAlleyNetwork,
  populateWalledCityFabric,
  type PlacedHouseRecord,
} from '../../shared/sharedHouseKit';
import { cloneMasonryMaterial, createMasonryMaterial } from '../../shared/sharedMasonry';
import {
  createAltarSmokeAndEmbers,
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import { addGihonSpringFeature } from '../../shared/sharedWaterFeatures';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';
import { addFirstTempleComplex } from './solomonTemple';

export const SOLOMON_WALL_PATH: ReadonlyArray<[number, number]> = [
  [-76, 62], [-66, 210], [-72, 390], [-56, 560], [-14, 670],
  [48, 635], [64, 520], [72, 360], [76, 200], [76, 62],
];

const SOLOMON_WALL_POLY: ReadonlyArray<[number, number]> = [
  ...SOLOMON_WALL_PATH,
  [-76, 62],
];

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

export interface SolomonWorldResult extends BuiltSceneWorld {
  fortification: FortificationResult;
  placedHouses: PlacedHouseRecord[];
}

export function buildSolomonWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  showCertainty = false,
): SolomonWorldResult {
  const heightfield = createJerusalemHeightfield('solomon');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const solStreets: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [[0, 175], [2, 345], [8, 495], [14, 636]],
    [[-45, 345], [2, 345], [62, 342]],
    [[-36, 495], [8, 495], [46, 498]],
  ];
  const solExclusions = [
    { x: 0, z: 101, radiusM: 62 },
    { x: 0, z: -25, radiusM: 92 },
  ];
  const solBounds = { minX: -62, maxX: 62, minZ: 195, maxZ: 645 };
  const solAlleys = generateAlleyNetwork(SOLOMON_WALL_POLY, SOLOMON_WALL_PATH, solBounds, solStreets, solExclusions, {
    rowSpacingM: 21.5,
    crossSpacingM: 44.0,
    wallClearanceM: 8.5,
    streetClearanceM: 4.5,
  });
  const segs = quality === 'cinematic' ? 176 : 128;
  const urbanMaskTex = createUrbanGroundMaskTexture(SOLOMON_WALL_POLY, solStreets, solExclusions, 256, solAlleys);
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0, urbanMaskTex);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const mPlaster = createMasonryMaterial('plaster', quality, { tintHex: '#cfc0a6' });
  const mPlasterWarm = mPlaster.clone();
  mPlasterWarm.color.set('#c2b196');
  const mFlagstone = createMasonryMaterial('flagstone', quality);
  mFlagstone.envMapIntensity = 0.32;
  const mats = {
    limestone: createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#e4dac5' }),
    limestoneDark: createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#c2b091' }),
    cedar: new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.82, metalness: 0.04 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d8aa43', roughness: 0.3, metalness: 0.86 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#8f6232', roughness: 0.38, metalness: 0.78 }),
    plaster: mPlaster,
    flagstone: mFlagstone,
  };
  const mBasement = createMasonryMaterial('fieldstone', quality, { tintHex: '#bdb099' });
  // Share ONE flagstone CanvasTexture set AND preserve `onBeforeCompile` world-space weathering!
  const mPave = cloneMasonryMaterial(mFlagstone, '#c4b69c');
  mPave.envMapIntensity = 0.32;
  const mRoof = new THREE.MeshStandardMaterial({ color: '#a08b6e', roughness: 0.96 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });
  const mJar = new THREE.MeshStandardMaterial({ color: '#a86942', roughness: 0.86 });
  const mRock = new THREE.MeshStandardMaterial({ color: '#8d7e68', roughness: 0.95 });
  const mAwning = new THREE.MeshStandardMaterial({ color: '#9e7b54', roughness: 0.94 });

  const { altarPos } = addFirstTempleComplex(group, batcher, getH, mats, {
    includeSolomonPalace: true,
    includeCourtWall: true,
    quality,
    sharedUniforms,
  });

  // Terrain-following ashlar-quoin Solomonic ridge wall (world-scaled tower/merlon UVs!)
  const fortification = buildFortification({
    path: SOLOMON_WALL_PATH,
    closed: false,
    getH,
    masonry: 'ashlar-quoin',
    quality,
    wallHeightM: 9.8,
    thicknessM: 4.6,
    batterRatio: 0.18,
    skirtDepthM: 10.0,
    sampleStepM: 5.0,
    tileM: 7.4,
    parapetHeightM: 1.45,
    crenellations: { style: 'merlon', spacingM: 4.2 },
    towerEveryM: 84,
    buttressEveryM: 24,
    gates: [
      { id: 'sol-east', labelKo: '동편 성문', nearX: 72.5, nearZ: 340, openingWidthM: 6.4, timberDoors: true, certainty: 'disputed' },
      { id: 'sol-south', labelKo: '남쪽 문', nearX: 17, nearZ: 652.5, openingWidthM: 6.2, timberDoors: true, certainty: 'disputed' },
    ],
    rubbleSkirt: true,
    certainty: 'disputed',
    showCertainty,
    seed: 950,
  });
  group.add(fortification.group);

  // Dense City of David lane-and-lot party-wall compounds + Ophel processional stepped street + trees!
  const placedHouses = populateWalledCityFabric(group, batcher, {
    wallPoly: SOLOMON_WALL_POLY,
    wallPath: SOLOMON_WALL_PATH,
    bounds: solBounds,
    streetPaths: solStreets,
    alleyPaths: solAlleys,
    exclusions: solExclusions,
    targetHouses: 430,
    heroCompactCap: 195,
    treeCount: 36,
    clearanceM: 11.0,
    lotWidthRange: [7.4, 9.8],
    lotDepthRange: [6.8, 8.8],
    seed: 950,
    getH,
    mats: {
      basement: mBasement,
      wall: mats.plaster,
      wallAlt: mPlasterWarm,
      trim: mats.limestone,
      roof: mRoof,
      wood: mats.cedar,
      dark: mDark,
      jar: mJar,
      awning: mAwning,
    },
    paveMat: mPave,
  });

  // Carved rock-grotto Gihon Spring feature at historical Kidron floor (80, 555)
  addGihonSpringFeature(
    group,
    batcher,
    GIHON_SPRING_X,
    GIHON_WATER_Y,
    GIHON_SPRING_Z,
    getH,
    sharedUniforms,
    quality,
    mats.limestoneDark,
    mRock,
  );

  // Dry-stone agricultural terrace walls & field boulders along Kidron / western slopes
  const solSlopeRng = mulberry32(9509);
  const solBoulders: Array<[number, number]> = [];
  for (const [tx, tz, len, ang] of [
    [135, 380, 38, 1.5],
    [148, 495, 42, 1.48],
    [164, 600, 36, 1.52],
    [210, 445, 40, 1.54],
    [-118, 390, 32, 1.56],
    [-132, 520, 34, 1.49],
  ] as const) {
    addSegmentedTerraceWall(group, batcher, tx, tz, len, ang, getH, mBasement, 6.5);
  }
  for (let b = 0; b < 32; b += 1) {
    const bx = b < 18 ? 112 + solSlopeRng() * 210 : -230 + solSlopeRng() * 145;
    const bz = 220 + solSlopeRng() * 490;
    solBoulders.push([bx, bz]);
  }
  const mSlopeRock = createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4');
  group.add(createRubbleSkirtInstanced(solBoulders, (bx, bz) => getH(bx, bz) - 0.35, mSlopeRock, 95077, [1.2, 2.8]));

  // Olive & cypress groves along Mt. of Olives & Kidron slopes
  const rng = mulberry32(951);
  const oliveCoords: Array<[number, number, number]> = [];
  const cypressCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 108; i += 1) {
    const onOlives = i < 76;
    const tx = onOlives ? 310 + rng() * 540 : 112 + rng() * 185;
    const tz = onOlives ? -340 + rng() * 780 : 210 + rng() * 460;
    const sc = 0.8 + rng() * 0.58;
    if (i % 5 === 0) cypressCoords.push([tx, tz, sc]);
    else oliveCoords.push([tx, tz, sc]);
  }
  addTreeGroves(group, oliveCoords, getH, 'olive');
  addTreeGroves(group, cypressCoords, getH, 'cypress');

  const { points: smokePoints, material: altarParticleMat } = createAltarSmokeAndEmbers(
    new THREE.Vector3(...altarPos),
  );
  altarParticleMat.uniforms.uNightFactor = sharedUniforms.uNightFactor;
  group.add(smokePoints);

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    altarLightPos: altarPos,
    altarParticleMat,
    fortification,
    placedHouses,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
    },
  };
}
