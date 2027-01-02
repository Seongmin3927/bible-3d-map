import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addTreeGroves } from '../../shared/sharedEffects';
import {
  addCertaintyBeacon,
  buildFortification,
  type FortificationResult,
} from '../../shared/sharedFortification';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import {
  createUrbanGroundMaskTexture,
  generateAlleyNetwork,
  populateWalledCityFabric,
  type PlacedHouseRecord,
} from '../../shared/sharedHouseKit';
import { cloneMasonryMaterial, createMasonryMaterial } from '../../shared/sharedMasonry';
import { addSegmentedTerraceWall, createRubbleSkirtInstanced } from '../../shared/sharedRocks';
import { createNaturalQuarryRockMaterial } from '../../jerusalemShaders';
import {
  createAltarSmokeAndEmbers,
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import {
  addGihonSpringFeature,
  addSiloamBasinFeature,
  type SiloamBasinMetrics,
} from '../../shared/sharedWaterFeatures';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  SILOAM_TERRACE_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';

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
 * Nehemiah's 52-day rebuilt Jerusalem (~BC 445 — M27.5 Game-QA Remaster):
 *  - World-UV patched fortification wall, 9 straight-segment gates, timber scaffolding.
 *  - Dense eastern-ridge AA hillside compounds, stepped stone spine street & courtyard trees.
 *  - Carved rock-grotto Gihon Spring + sunken stepped stone Siloam Pool inside southern wall.
 */
export const NEHEMIAH_SILOAM_X = -42;
export const NEHEMIAH_SILOAM_Z = 782;

export const NEHEMIAH_WALL_PATH: ReadonlyArray<[number, number]> = [
  [-76, -135], [88, -135], [94, 40], [84, 240], [74, 540], [42, 645],
  [8, 760], [-42, 824], [-82, 780], [-68, 690], [-56, 610], [-78, 340], [-82, 40], [-76, -135],
];

export const NEHEMIAH_GATES: ReadonlyArray<{ id: string; labelKo: string; x: number; z: number }> = [
  { id: 'sheep', labelKo: '양문', x: 18, z: -135 },
  { id: 'fish', labelKo: '어문', x: -50, z: -135 },
  { id: 'valley', labelKo: '골짜기 문', x: -72, z: 410 },
  { id: 'dung', labelKo: '분문', x: -62, z: 650 },
  { id: 'fountain', labelKo: '샘문', x: -17, z: 792 },
  { id: 'water', labelKo: '수문', x: 75, z: 505 },
  { id: 'horse', labelKo: '마문', x: 87, z: 185 },
  { id: 'east', labelKo: '동문', x: 92, z: -18 },
  { id: 'inspection', labelKo: '함밉갓 문', x: 90, z: -102 },
];

export interface FortifiedJerusalemWorld extends BuiltSceneWorld {
  fortification: FortificationResult;
  placedHouses: PlacedHouseRecord[];
  siloamMetrics: SiloamBasinMetrics;
}

export function buildNehemiahWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  showCertainty = false,
): FortifiedJerusalemWorld {
  const heightfield = createJerusalemHeightfield('nehemiah');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const nehStreets: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [[0, 92], [-4, 295], [4, 475], [-16, 665], [-38, 756]],
    [[-66, 405], [0, 410], [64, 425]],
  ];
  const nehExclusions = [
    { x: 0, z: -25, radiusM: 96 },
    { x: NEHEMIAH_SILOAM_X, z: NEHEMIAH_SILOAM_Z, radiusM: 36 },
  ];
  const nehBounds = { minX: -72, maxX: 78, minZ: 105, maxZ: 630 };
  const nehAlleys = generateAlleyNetwork(NEHEMIAH_WALL_PATH, NEHEMIAH_WALL_PATH, nehBounds, nehStreets, nehExclusions, {
    rowSpacingM: 22.0,
    crossSpacingM: 46.0,
    wallClearanceM: 8.5,
    streetClearanceM: 4.5,
  });
  const segs = quality === 'cinematic' ? 176 : 128;
  const urbanMaskTex = createUrbanGroundMaskTexture(NEHEMIAH_WALL_PATH, nehStreets, nehExclusions, 256, nehAlleys);
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0, urbanMaskTex);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const fortification = buildFortification({
    path: NEHEMIAH_WALL_PATH,
    closed: true,
    getH,
    masonry: 'patched',
    quality,
    wallHeightM: 9.2,
    thicknessM: 4.4,
    batterRatio: 0.22,
    skirtDepthM: 10.0,
    sampleStepM: 5.0,
    tileM: 7.2,
    parapetHeightM: 1.45,
    crenellations: { style: 'jagged-repair', spacingM: 4.4 },
    towerEveryM: 98,
    buttressEveryM: 28,
    gates: NEHEMIAH_GATES.map((g) => ({
      id: g.id,
      labelKo: g.labelKo,
      nearX: g.x,
      nearZ: g.z,
      openingWidthM: 6.2,
      openingHeightM: 5.0,
      towerWidthM: 5.4,
      towerHeightM: 13.4,
      timberDoors: true,
      certainty: 'probable',
    })),
    rubbleSkirt: true,
    scaffolding: { enabled: true, count: 18 },
    certainty: 'probable',
    showCertainty,
    seed: 445,
  });
  group.add(fortification.group);

  const mStone = createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#d0c2a8' });
  const mStonePatch = createMasonryMaterial('patched', quality);
  const mFlagstone = createMasonryMaterial('flagstone', quality);
  mFlagstone.envMapIntensity = 0.32;
  const mBasement = createMasonryMaterial('fieldstone', quality, { tintHex: '#bdb099' });
  // Share ONE flagstone CanvasTexture set AND preserve `onBeforeCompile` world-space weathering!
  const mPave = cloneMasonryMaterial(mFlagstone, '#c4b69c');
  mPave.envMapIntensity = 0.32;
  // Sun-bleached limestone ruins (cloned from warm ashlar, NOT dark chevrons!)
  const mRuin = mStone.clone();
  mRuin.color.set('#cfc2aa');
  const mCedar = new THREE.MeshStandardMaterial({ color: '#704d30', roughness: 0.88 });
  const mPlaster = createMasonryMaterial('plaster', quality, { tintHex: '#cfc0a6' });
  const mPlasterWarm = mPlaster.clone();
  mPlasterWarm.color.set('#c2b196');
  const mRoof = new THREE.MeshStandardMaterial({ color: '#9e886c', roughness: 0.96 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });
  const mJar = new THREE.MeshStandardMaterial({ color: '#a86942', roughness: 0.86 });
  const mRock = new THREE.MeshStandardMaterial({ color: '#8d7e68', roughness: 0.95 });
  const mAwning = new THREE.MeshStandardMaterial({ color: '#9e7b54', roughness: 0.94 });

  // Modest Second Temple platform + textured limestone flagstone court cap + 1.8m sanctuary plinth
  const cx = 0;
  const cz = -25;
  const courtY = Math.max(getH(cx, cz), 144.2);
  batcher.add(group, createWorldScaledBoxGeometry(156, 18, 178, 12), cx, courtY - 9, cz, mStonePatch);
  batcher.add(group, createWorldScaledBoxGeometry(154, 0.35, 176, 7.5), cx, courtY + 0.12, cz, mFlagstone);
  batcher.add(group, createWorldScaledBoxGeometry(92, 1.8, 66, 7.5), cx + 2, courtY + 0.9, cz, mStone);
  const tx = cx - 16;
  const floorY = courtY + 1.8;
  batcher.add(group, createWorldScaledBoxGeometry(27, 13.5, 11.5, 6), tx, floorY + 6.75, cz, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(28.2, 1.1, 12.6, 6), tx, floorY + 14.0, cz, mCedar);
  batcher.add(group, createWorldScaledBoxGeometry(0.8, 7.6, 4.4, 2), tx + 13.4, floorY + 3.8, cz, mDark);
  batcher.add(group, createWorldScaledBoxGeometry(1.4, 0.9, 5.4, 2), tx + 13.7, floorY + 7.9, cz, mCedar);
  // Plain square dressed-stone porch piers (Persian-period Judean style, conjectural — NO anachronistic Doric!)
  for (const pz of [cz - 3.3, cz + 3.3]) {
    batcher.add(group, createWorldScaledBoxGeometry(1.25, 8.6, 1.25, 4), tx + 15.2, floorY + 4.3, pz, mStone);
    batcher.add(group, createWorldScaledBoxGeometry(1.65, 0.45, 1.65, 3), tx + 15.2, floorY + 8.65, pz, mCedar);
    batcher.add(group, createWorldScaledBoxGeometry(1.55, 0.35, 1.55, 3), tx + 15.2, floorY + 0.18, pz, mStonePatch);
  }
  const altarX = tx + 32;
  batcher.add(group, createWorldScaledBoxGeometry(8.8, 3.8, 8.8, 4), altarX, floorY + 1.9, cz, mStonePatch);
  batcher.add(group, createWorldScaledBoxGeometry(6.2, 1.5, 3.4, 3), altarX + 6.8, floorY + 0.75, cz, mStonePatch);

  // Repopulated eastern-ridge lane-and-lot party-wall compounds + stepped street + interior courtyard trees!
  const placedHouses = populateWalledCityFabric(group, batcher, {
    wallPoly: NEHEMIAH_WALL_PATH,
    wallPath: NEHEMIAH_WALL_PATH,
    bounds: nehBounds,
    streetPaths: nehStreets,
    alleyPaths: nehAlleys,
    exclusions: nehExclusions,
    targetHouses: 600,
    heroCompactCap: 180,
    treeCount: 34,
    clearanceM: 11.0,
    lotWidthRange: [7.8, 10.2],
    lotDepthRange: [7.0, 9.2],
    seed: 445,
    getH,
    mats: {
      basement: mBasement,
      wall: mPlaster,
      wallAlt: mPlasterWarm,
      trim: mStone,
      roof: mRoof,
      wood: mCedar,
      dark: mDark,
      jar: mJar,
      awning: mAwning,
    },
    paveMat: mPave,
  });

  // Dry-stone terrace walls, field boulders & olive/cypress groves across Kidron & western slopes
  const rng = mulberry32(446);
  for (const [tx, tz, len, ang] of [
    [135, 390, 36, 1.48],
    [150, 500, 42, 1.52],
    [165, 610, 36, 1.46],
    [205, 455, 38, 1.54],
    [-125, 420, 34, 1.56],
    [-145, 540, 36, 1.48],
  ] as const) {
    addSegmentedTerraceWall(group, batcher, tx, tz, len, ang, getH, mBasement, 6.5);
  }
  const nehBoulders: Array<[number, number]> = [];
  for (let b = 0; b < 32; b += 1) {
    const bx = b < 18 ? 115 + rng() * 195 : -245 + rng() * 145;
    const bz = 220 + rng() * 480;
    nehBoulders.push([bx, bz]);
  }
  const mSlopeRock = createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4');
  group.add(createRubbleSkirtInstanced(nehBoulders, (bx, bz) => getH(bx, bz) - 0.35, mSlopeRock, 44577, [1.2, 2.8]));
  const oliveCoords: Array<[number, number, number]> = [];
  const cypressCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 82; i += 1) {
    const onOlives = i < 58;
    const tx = onOlives ? 310 + rng() * 520 : 120 + rng() * 175;
    const tz = onOlives ? -320 + rng() * 740 : 180 + rng() * 480;
    const sc = 0.82 + rng() * 0.55;
    if (i % 6 === 0) cypressCoords.push([tx, tz, sc]);
    else oliveCoords.push([tx, tz, sc]);
  }
  addTreeGroves(group, oliveCoords, getH, 'olive');
  addTreeGroves(group, cypressCoords, getH, 'cypress');

  // 4-corner grounded broken L-shaped wall stubs & rubble on Western Hill (`disputed` debate!)
  const westRubble: Array<[number, number]> = [];
  for (let i = 0; i < 20; i += 1) {
    const hx = -410 + rng() * 260;
    const hz = 240 + rng() * 390;
    const rot = rng() * Math.PI * 2;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const l1 = 5.5 + rng() * 5.0;
    const l2 = 4.0 + rng() * 4.2;
    const tW = 1.15;
    const stubH = 1.6 + rng() * 1.4;
    // Arm A: 4-corner ground sample
    let minA = getH(hx, hz);
    let maxA = minA;
    for (const sx of [-l1 * 0.5, l1 * 0.5]) {
      for (const sz of [-tW * 0.5, tW * 0.5]) {
        const cy = getH(hx + sx * cs + sz * sn, hz - sx * sn + sz * cs);
        if (cy < minA) minA = cy;
        if (cy > maxA) maxA = cy;
      }
    }
    const baseA = minA - 2.6;
    const hA = Math.max(3.2, maxA + stubH - baseA);
    batcher.add(group, createWorldScaledBoxGeometry(l1, hA, tW, 4), hx, baseA + hA * 0.5, hz, mRuin, rot);
    // Arm B perpendicular L-return: 4-corner ground sample
    const bx = hx + (-l1 * 0.5 + tW * 0.5) * cs + (l2 * 0.5) * sn;
    const bz = hz - (-l1 * 0.5 + tW * 0.5) * sn + (l2 * 0.5) * cs;
    let minB = getH(bx, bz);
    let maxB = minB;
    for (const sx of [-tW * 0.5, tW * 0.5]) {
      for (const sz of [-l2 * 0.5, l2 * 0.5]) {
        const cy = getH(bx + sx * cs + sz * sn, bz - sx * sn + sz * cs);
        if (cy < minB) minB = cy;
        if (cy > maxB) maxB = cy;
      }
    }
    const baseB = minB - 2.6;
    const hB = Math.max(2.8, maxB + stubH * 0.72 - baseB);
    batcher.add(group, createWorldScaledBoxGeometry(tW, hB, l2, 4), bx, baseB + hB * 0.5, bz, mRuin, rot);
    westRubble.push([hx + 2.5, hz + 1.8], [bx - 1.5, bz - 1.5]);
  }
  group.add(createRubbleSkirtInstanced(westRubble, (rx, rz) => getH(rx, rz) - 0.35, mRuin, 44509, [0.75, 1.55]));
  if (showCertainty) {
    addCertaintyBeacon(group, -280, getH(-280, 420), 420, 145, 'disputed', getH);
  }

  // Carved Gihon Spring + sunken stepped stone Siloam Pool strictly inside south wall!
  addGihonSpringFeature(
    group,
    batcher,
    GIHON_SPRING_X,
    GIHON_WATER_Y,
    GIHON_SPRING_Z,
    getH,
    sharedUniforms,
    quality,
    mStonePatch,
    mRock,
  );
  const siloamMetrics = addSiloamBasinFeature(
    group,
    batcher,
    NEHEMIAH_SILOAM_X,
    SILOAM_TERRACE_Y,
    NEHEMIAH_SILOAM_Z,
    getH,
    sharedUniforms,
    mStonePatch,
    mStone,
  );

  const altarPos: [number, number, number] = [altarX, floorY + 4.4, cz];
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
    siloamMetrics,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
    },
  };
}
