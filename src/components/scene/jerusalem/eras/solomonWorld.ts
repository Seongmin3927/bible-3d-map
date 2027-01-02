import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addFlock, addOx } from '../../shared/sharedAnimals';
import { addFigures, type FigureSpec } from '../../shared/sharedPeople';
import { BC_LANDSCAPE, addBcGroves, addRockLedges, createCityTerrainAxes } from './bcLandscape';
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
  feet: Array<[number, number, number]>;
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
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0, urbanMaskTex, { landscape: BC_LANDSCAPE, valleyFill: 0.22 });
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH, createCityTerrainAxes(segs, -170, 190, -140, 690)), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const mPlaster = createMasonryMaterial('plaster', quality, { tintHex: '#cfc0a6' });
  const mPlasterWarm = mPlaster.clone();
  mPlasterWarm.color.set('#c2b196');
  const mFlagstone = createMasonryMaterial('flagstone', quality);
  mFlagstone.envMapIntensity = 0.32;
  const mats = {
    limestone: createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#d2c4a6' }),
    limestoneDark: createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#b5a482' }),
    cedar: new THREE.MeshStandardMaterial({ color: '#4d3320', roughness: 0.88, metalness: 0.04 }),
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

  const { altarPos, courtY } = addFirstTempleComplex(group, batcher, getH, mats, {
    includeSolomonPalace: true,
    includeCourtWall: true,
    courtLife: true,
    quality,
    sharedUniforms,
  });

  // Terrain-following ashlar-quoin Solomonic ridge wall (world-scaled tower/merlon UVs!)
  const fortification = buildFortification({
    path: SOLOMON_WALL_PATH,
    closed: false,
    getH,
    masonry: 'ashlar-quoin',
    tintHex: '#c9ba9a',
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
  group.add(createRubbleSkirtInstanced(solBoulders, (bx, bz) => getH(bx, bz) - 0.35, mSlopeRock, 95077, [0.7, 1.9]));

  const rng = mulberry32(951);
  addRockLedges(
    group,
    [
      [104, 70, 9, 3, 3, 1], [112, 150, 9, 3, 3, 2], [110, 250, 8, 3, 3, 3], [106, 430, 8, 2.8, 2.6, 4], [98, -60, 9, 3, 3, 5],
      [-104, 300, 9, 3, 3, 6], [-106, 450, 8, 3, 2.8, 7], [-100, 90, 9, 3, 2.8, 8], [140, 10, 10, 3.2, 3.2, 9],
    ].map(([x, z, length, depth, height, seed]) => ({ x, z, length, depth, height, seed })),
    getH,
    sharedUniforms,
  );
  addBcGroves(group, getH, {
    rng,
    wallPath: SOLOMON_WALL_PATH,
    groves: [
      [205, 470, 62, 11], [215, 600, 60, 9], [170, 250, 50, 8], [-160, 420, 62, 10], [-175, 240, 60, 9], [170, 90, 46, 7],
      [330, 220, 95, 11], [420, 10, 110, 10], [-140, 30, 50, 7], [0, -190, 90, 9],
    ],
    avoid: (x, z) => Math.hypot(x - GIHON_SPRING_X, z - GIHON_SPRING_Z) < 24 || (Math.abs(x) < 84 && z < 70 && z > -122),
  });

  // Dedication assembly (1 Kgs 8:22): the king before the altar, priests, people, offerings
  const people: FigureSpec[] = [];
  const at = (x: number, z: number, rot: number, color: string | undefined, pose: FigureSpec['pose'] = 'stand', lift = 0) =>
    people.push({ x, z, rot, color, pose, lift: courtY + lift - getH(x, z) });
  at(37, -25, -Math.PI / 2, '#5d3a63', 'raise');
  for (let i = 0; i < 8; i += 1) at(38.5 + (i % 2) * 1.6, -32 + i * 2, -Math.PI / 2, '#b49a6c');
  for (const [x, z, r, p] of [[13, -33, 1.2, 'raise'], [13, -17, 1.9, 'carry'], [27, -38, 0.2, 'stand'], [30, -49, 3, 'carry'], [37, -49, 3.1, 'stand'], [34, 3, 0.4, 'carry']] as const) {
    at(x, z, r, '#e6decb', p);
  }
  for (let i = 0; i < 84; i += 1) {
    const e = i % 2 ? 1 : -1;
    at(40 + rng() * 24, -25 + e * (11 + rng() * 36), -Math.PI / 2 + (rng() - 0.5) * 0.5, undefined, i % 9 === 0 ? 'bow' : i % 7 === 0 ? 'raise' : 'stand');
  }
  const feet = addFigures(group, people, getH);
  const mHide = new THREE.MeshStandardMaterial({ color: '#6d4a30', roughness: 0.95 });
  for (let i = 0; i < 4; i += 1) addOx(group, batcher, 23 + i * 4, courtY, -71.2, 0.15 * (i - 1.5), mHide, mats.plaster);
  addFlock(group, Array.from({ length: 9 }, (_, i) => [24 + (i % 5) * 2.4, -76 - Math.floor(i / 5) * 2.2, i * 1.7] as [number, number, number]), () => courtY);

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
    feet,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
    },
  };
}
