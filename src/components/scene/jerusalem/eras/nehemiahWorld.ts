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
  createClassicalColumnGeometry,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import { createMasonryMaterial } from '../../shared/sharedMasonry';
import { createRubbleSkirtInstanced } from '../../shared/sharedRocks';
import {
  createAltarSmokeAndEmbers,
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  SILOAM_CENTER_X,
  SILOAM_CENTER_Z,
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
 * Nehemiah's 52-day rebuilt Jerusalem (~BC 445):
 *  - Terrain-following patched-masonry eastern ridge wall (eliminating the 120m slab bug!)
 *  - 9 key Nehemiah 3 gates placed along straight segments with real open passages,
 *    flanking towers, timber doors, and bronze crossbar bolts! (옛 문 Neh 3:6 omitted in compact circuit)
 *  - Timber repair scaffolding, leaning ladders, rubble skirts, & Western Hill ruins (`disputed`).
 */
export const NEHEMIAH_WALL_PATH: ReadonlyArray<[number, number]> = [
  [-76, -135], [88, -135], [94, 40], [84, 240], [74, 540], [42, 645],
  [-12, 745], [-56, 610], [-78, 340], [-82, 40], [-76, -135],
];

export const NEHEMIAH_GATES: ReadonlyArray<{ id: string; labelKo: string; x: number; z: number }> = [
  { id: 'sheep', labelKo: '양문', x: 18, z: -135 },
  { id: 'fish', labelKo: '어문', x: -50, z: -135 },
  { id: 'valley', labelKo: '골짜기 문', x: -72, z: 410 },
  { id: 'dung', labelKo: '분문', x: -41, z: 657 },
  { id: 'fountain', labelKo: '샘문', x: -24, z: 707 },
  { id: 'water', labelKo: '수문', x: 75, z: 505 },
  { id: 'horse', labelKo: '마문', x: 87, z: 185 },
  { id: 'east', labelKo: '동문', x: 92, z: -18 },
  { id: 'inspection', labelKo: '함밉갓 문', x: 90, z: -102 },
];

export interface FortifiedJerusalemWorld extends BuiltSceneWorld {
  fortification: FortificationResult;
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

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Terrain-following 52-day patched fortification wall with ALL 9 real gate openings & scaffolding!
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
    scaffolding: { enabled: true, count: 10 },
    certainty: 'probable',
    showCertainty,
    seed: 445,
  });
  group.add(fortification.group);

  const mStone = createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#dfd3bc' });
  const mStonePatch = createMasonryMaterial('patched', quality);
  const mRuin = createMasonryMaterial('fieldstone', quality, { tintHex: '#8d8272' });
  const mCedar = new THREE.MeshStandardMaterial({ color: '#704d30', roughness: 0.88 });
  const mPlaster = new THREE.MeshStandardMaterial({ color: '#ddd2bc', roughness: 0.9 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });

  // Modest Second Temple platform + smooth stone courtyard cap + 1.8m sanctuary plinth
  const cx = 0;
  const cz = -25;
  const courtY = Math.max(getH(cx, cz), 144.2);
  batcher.add(group, createWorldScaledBoxGeometry(156, 18, 178, 12), cx, courtY - 9, cz, mStonePatch);
  batcher.add(group, createWorldScaledBoxGeometry(154, 0.35, 176, 12), cx, courtY + 0.12, cz, mPlaster);
  batcher.add(group, createWorldScaledBoxGeometry(92, 1.8, 66, 10), cx + 2, courtY + 0.9, cz, mStone);
  const tx = cx - 16;
  const floorY = courtY + 1.8;
  // Main sanctuary (simpler than Solomon's gold!)
  batcher.add(group, createWorldScaledBoxGeometry(27, 13.5, 11.5, 6), tx, floorY + 6.75, cz, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(28.2, 1.1, 12.6, 6), tx, floorY + 14.0, cz, mCedar);
  // Recessed entrance portal frame
  batcher.add(group, createWorldScaledBoxGeometry(0.8, 7.6, 4.4, 2), tx + 13.4, floorY + 3.8, cz, mDark);
  batcher.add(group, createWorldScaledBoxGeometry(1.4, 0.9, 5.4, 2), tx + 13.7, floorY + 7.9, cz, mCedar);
  // Fluted stone porch columns (fixed heightSegments >= 8!)
  const colGeo = createClassicalColumnGeometry('doric', 0.72, 8.6, quality);
  for (const pz of [cz - 3.3, cz + 3.3]) {
    const col = new THREE.Mesh(colGeo, mStone);
    col.position.set(tx + 15.2, floorY + 4.3, pz);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);
  }
  // Rebuilt stone altar + approach ramp (Ezra 3:2-3)
  const altarX = tx + 32;
  batcher.add(group, createWorldScaledBoxGeometry(8.8, 3.8, 8.8, 4), altarX, floorY + 1.9, cz, mStonePatch);
  batcher.add(group, createWorldScaledBoxGeometry(6.2, 1.5, 3.4, 3), altarX + 6.8, floorY + 0.75, cz, mStonePatch);

  // Repopulated houses inside the rebuilt eastern ridge wall (Neh 7:4)
  const rng = mulberry32(445);
  for (let i = 0; i < 42; i += 1) {
    const hz = 165 + rng() * 440;
    const hx = -52 + rng() * 102;
    const hy = getH(hx, hz);
    addDetailedHouse(
      group,
      batcher,
      hx,
      hy,
      hz,
      7 + rng() * 6,
      7 + rng() * 5,
      3.6 + rng() * 3.0,
      (rng() - 0.5) * 0.35,
      rng() > 0.35 ? mPlaster : mStonePatch,
      mStone,
      mStonePatch,
      mDark,
      { pergola: i % 4 === 0, woodMat: mCedar, skirtDepth: 10 },
    );
  }

  // Olive groves along Mt. of Olives opposite the 52-day rebuilt wall
  const oliveCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 58; i += 1) {
    oliveCoords.push([340 + rng() * 520, -320 + rng() * 720, 0.85 + rng() * 0.55]);
  }
  addTreeGroves(group, oliveCoords, getH, 'olive');

  // Sparse ruins & rubble piles on the Western Hill (`disputed` minimalist vs maximalist debate!)
  const westRubble: Array<[number, number]> = [];
  for (let i = 0; i < 26; i += 1) {
    const hx = -410 + rng() * 260;
    const hz = 240 + rng() * 390;
    const hy = getH(hx, hz);
    batcher.add(
      group,
      createWorldScaledBoxGeometry(6 + rng() * 8, 2.2 + rng() * 2.2, 5 + rng() * 6, 4),
      hx,
      hy + 0.5,
      hz,
      mRuin,
      rng() * 0.8,
    );
    westRubble.push([hx + 3, hz + 2], [hx - 2, hz - 3]);
  }
  group.add(createRubbleSkirtInstanced(westRubble, getH, mRuin, 44509, [0.9, 2.0]));
  if (showCertainty) {
    addCertaintyBeacon(group, -280, getH(-280, 420), 420, 145, 'disputed', getH);
  }

  // Gihon & Siloam waters
  const mWater = new THREE.MeshStandardMaterial({ color: '#2b7b94', roughness: 0.25, metalness: 0.15 });
  const gihonWater = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 1.2, 16), mWater);
  gihonWater.position.set(GIHON_SPRING_X, GIHON_WATER_Y - 0.4, GIHON_SPRING_Z);
  group.add(gihonWater);
  const siloamWater = new THREE.Mesh(new THREE.BoxGeometry(24, 1.2, 28), mWater);
  siloamWater.position.set(SILOAM_CENTER_X, SILOAM_TERRACE_Y + 1.4, SILOAM_CENTER_Z);
  group.add(siloamWater);

  // Altar smoke & embers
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
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
    },
  };
}
