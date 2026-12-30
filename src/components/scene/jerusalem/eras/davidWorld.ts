import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addDetailedHouse, addTreeGroves } from '../../shared/sharedEffects';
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
import { createMasonryMaterial } from '../../shared/sharedMasonry';
import {
  createQuarryRockGeometry,
  createSteppedStoneTerraceMesh,
} from '../../shared/sharedRocks';
import {
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';

export const DAVID_WALL_PATH: ReadonlyArray<[number, number]> = [
  [-58, 255], [-64, 395], [-52, 545], [-16, 635],
  [40, 608], [60, 515], [64, 385], [58, 255], [-58, 255],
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

export interface DavidWorldResult extends BuiltSceneWorld {
  fortification: FortificationResult;
}

/**
 * Late Reign of David (~BC 1000):
 *  - Compact 4-5ha City of David fortified by rough cyclopean fieldstone sweep wall (`disputed`)
 *  - Slope-hugging Stepped Stone Structure (Millo candidate — `disputed`)
 *  - Fortified Gihon Spring bastion at Kidron floor (80, 555) Y=24.3 (`disputed`)
 *  - Bare sculpted Mt. Moriah limestone bedrock with Araunah's Threshing Floor & stone altar
 */
export function buildDavidWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  showCertainty = false,
): DavidWorldResult {
  const heightfield = createJerusalemHeightfield('david');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const mFieldstone = createMasonryMaterial('fieldstone', quality);
  const mFieldstoneAO = createMasonryMaterial('fieldstone', quality, { vertexColors: true });
  const mStoneLight = createMasonryMaterial('fieldstone', quality, { tintHex: '#dfd0b4' });
  const mCedar = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.85, metalness: 0.02 });
  const mPlaster = new THREE.MeshStandardMaterial({ color: '#d7cab2', roughness: 0.92 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1f1914', roughness: 0.96 });
  const mRock = new THREE.MeshStandardMaterial({ color: '#b5a892', roughness: 0.96 });
  const mWater = new THREE.MeshStandardMaterial({ color: '#2b7b94', roughness: 0.25, metalness: 0.15 });

  // Rugged cyclopean fieldstone defensive circuit around the 4-5ha ridge
  const fortification = buildFortification({
    path: DAVID_WALL_PATH,
    closed: true,
    getH,
    masonry: 'fieldstone',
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

  // Slope-hugging Stepped Stone Structure (Millo candidate — `disputed`!)
  const steppedMesh = createSteppedStoneTerraceMesh(315, 36, 52, 86, 6, getH, mFieldstoneAO);
  group.add(steppedMesh);
  if (showCertainty) {
    addCertaintyBeacon(group, 68, getH(68, 315), 315, 24, 'disputed', getH);
  }

  // David's Cedar Palace (upper City of David, `disputed` identification)
  const palX = 4;
  const palZ = 310;
  const palY = getH(palX, palZ);
  batcher.add(group, createWorldScaledBoxGeometry(36, 18, 28, 8), palX, palY + 2, palZ, mStoneLight);
  batcher.add(group, createWorldScaledBoxGeometry(38, 1.4, 30, 8), palX, palY + 11.4, palZ, mCedar);
  for (let i = 0; i < 4; i += 1) {
    batcher.add(group, createWorldScaledBoxGeometry(1.15, 15.5, 1.15, 2), palX - 11 + i * 7.3, palY + 3.2, palZ + 15.2, mCedar);
  }
  if (showCertainty) {
    addCertaintyBeacon(group, palX, palY, palZ, 28, 'disputed', getH);
  }

  // Compact 4-5ha terraced mudbrick/fieldstone houses inside City of David ONLY
  const rng = mulberry32(1000);
  for (let i = 0; i < 46; i += 1) {
    const hz = 340 + rng() * 270;
    const hx = -40 + rng() * 82;
    const hy = getH(hx, hz);
    addDetailedHouse(
      group,
      batcher,
      hx,
      hy,
      hz,
      7 + rng() * 6,
      7 + rng() * 5,
      3.8 + rng() * 3.0,
      (rng() - 0.5) * 0.35,
      rng() > 0.35 ? mPlaster : mFieldstone,
      mStoneLight,
      mFieldstone,
      mDark,
      { pergola: i % 4 === 0, woodMat: mCedar, skirtDepth: 10 },
    );
  }

  // Fortified Gihon Spring Tower (`disputed`) at Kidron floor (80, 555) Y=24.3
  const gihonWater = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 1.2, 18), mWater);
  gihonWater.position.set(GIHON_SPRING_X, GIHON_WATER_Y - 0.4, GIHON_SPRING_Z);
  group.add(gihonWater);
  // Battered stone bastion plinth + upper watchtower + coping
  batcher.add(group, createWorldScaledBoxGeometry(16.5, 8.5, 16.5, 6), GIHON_SPRING_X - 12, GIHON_WATER_Y + 0.5, GIHON_SPRING_Z - 6, mFieldstone);
  batcher.add(group, createWorldScaledBoxGeometry(13.5, 9.5, 13.5, 5), GIHON_SPRING_X - 12, GIHON_WATER_Y + 9.2, GIHON_SPRING_Z - 6, mFieldstone);
  batcher.add(group, createWorldScaledBoxGeometry(14.5, 1.1, 14.5, 4), GIHON_SPRING_X - 12, GIHON_WATER_Y + 14.2, GIHON_SPRING_Z - 6, mStoneLight);
  if (showCertainty) {
    addCertaintyBeacon(group, GIHON_SPRING_X - 12, GIHON_WATER_Y, GIHON_SPRING_Z - 6, 18, 'disputed', getH);
  }

  // Araunah's Threshing Floor & sculpted bare Mt. Moriah limestone bedrock (2 Sam 24:18-25)
  const morX = 0;
  const morZ = -25;
  const morY = getH(morX, morZ);
  const bedrock = new THREE.Mesh(
    createQuarryRockGeometry(24, 5.2, 22, 2.4, quality === 'cinematic' ? 3 : 2, true),
    mRock,
  );
  bedrock.position.set(morX, morY + 0.2, morZ);
  bedrock.castShadow = true;
  bedrock.receiveShadow = true;
  group.add(bedrock);
  batcher.add(group, createWorldScaledBoxGeometry(4.2, 2.2, 3.6, 2), morX, morY + 3.2, morZ, mStoneLight);
  batcher.add(group, createWorldScaledBoxGeometry(2.6, 1.1, 2.6, 2), morX + 8.5, morY + 2.6, morZ + 4, mPlaster);

  // Multi-lobe olive & cypress groves across bare Mt. Moriah north & Mt. of Olives
  const oliveCoords: Array<[number, number, number]> = [];
  const cypressCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 84; i += 1) {
    const onOlives = i < 60;
    const tx = onOlives ? 320 + rng() * 540 : -360 + rng() * 680;
    const tz = onOlives ? -360 + rng() * 780 : -320 + rng() * 200;
    const sc = 0.8 + rng() * 0.6;
    if (i % 5 === 0) cypressCoords.push([tx, tz, sc]);
    else oliveCoords.push([tx, tz, sc]);
  }
  addTreeGroves(group, oliveCoords, getH, 'olive');
  addTreeGroves(group, cypressCoords, getH, 'cypress');

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    altarLightPos: [morX, morY + 4.8, morZ],
    fortification,
  };
}
