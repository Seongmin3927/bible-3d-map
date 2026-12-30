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
import {
  populateWalledCityFabric,
  type PlacedHouseRecord,
} from '../../shared/sharedHouseKit';
import { createMasonryMaterial } from '../../shared/sharedMasonry';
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

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const mats = {
    limestone: createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#f0e7d5' }),
    limestoneDark: createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#cab898' }),
    cedar: new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.82, metalness: 0.04 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d8aa43', roughness: 0.3, metalness: 0.86 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#8f6232', roughness: 0.38, metalness: 0.78 }),
    plaster: new THREE.MeshStandardMaterial({ color: '#dcd2be', roughness: 0.9 }),
    flagstone: createMasonryMaterial('flagstone', quality),
  };
  const mBasement = createMasonryMaterial('fieldstone', quality, { tintHex: '#cfc2aa' });
  const mPave = createMasonryMaterial('flagstone', quality, { tintHex: '#c6b89e' });
  const mPlasterWarm = new THREE.MeshStandardMaterial({ color: '#d4c8b1', roughness: 0.92 });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#c2ad8e', roughness: 0.94 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });
  const mJar = new THREE.MeshStandardMaterial({ color: '#b5744a', roughness: 0.84 });
  const mRock = new THREE.MeshStandardMaterial({ color: '#8d7e68', roughness: 0.95 });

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

  // Dense City of David AA hillside compounds + Ophel processional stepped street + trees!
  const placedHouses = populateWalledCityFabric(group, batcher, {
    wallPoly: SOLOMON_WALL_POLY,
    wallPath: SOLOMON_WALL_PATH,
    bounds: { minX: -62, maxX: 62, minZ: 195, maxZ: 645 },
    streetPaths: [
      [[0, 175], [2, 345], [8, 495], [14, 636]],
      [[-45, 345], [2, 345], [62, 342]],
      [[-36, 495], [8, 495], [46, 498]],
    ],
    exclusions: [
      { x: 0, z: 101, radiusM: 62 }, // Solomon Palace & Forest of Lebanon wing!
      { x: 0, z: -25, radiusM: 92 }, // Temple platform!
    ],
    targetHouses: 74,
    treeCount: 36,
    clearanceM: 11.0,
    houseSpacingM: 9.6,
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

  // Olive & cypress groves along Mt. of Olives
  const rng = mulberry32(951);
  const oliveCoords: Array<[number, number, number]> = [];
  const cypressCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 80; i += 1) {
    const tx = 360 + rng() * 520;
    const tz = -340 + rng() * 760;
    const sc = 0.85 + rng() * 0.6;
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
