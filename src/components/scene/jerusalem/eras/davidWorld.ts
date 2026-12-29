import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addDetailedHouse, addTreeGroves } from '../../shared/sharedEffects';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import {
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import { createMarbleTextureSet } from '../../shared/sharedTextures';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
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
 * Late Reign of David (~BC 1000):
 *  - Compact 4-5ha City of David / Ophel ridge settlement (NO Western Hill, NO Temple!)
 *  - Stepped Stone Structure & Gihon Spring Tower (explicitly marked `disputed` in UI!)
 *  - David's Cedar Palace on upper Ophel ridge (2 Sam 5:11)
 *  - Bare natural Mt. Moriah with Araunah's Threshing Floor & stone altar (2 Sam 24:18-25)
 */
export function buildDavidWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
): BuiltSceneWorld {
  const heightfield = createJerusalemHeightfield('david');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const stoneTex = createMarbleTextureSet(2, 2);
  const mStone = new THREE.MeshStandardMaterial({ color: '#cbb998', roughness: 0.9, metalness: 0.01, ...stoneTex });
  const mStoneDark = new THREE.MeshStandardMaterial({ color: '#9c8b6f', roughness: 0.94, metalness: 0.01 });
  const mCedar = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.85, metalness: 0.02 });
  const mPlaster = new THREE.MeshStandardMaterial({ color: '#d7cab2', roughness: 0.92, metalness: 0.01 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1f1914', roughness: 0.96 });
  const mRock = new THREE.MeshStandardMaterial({ color: '#b5a892', roughness: 0.96, metalness: 0 });
  const mWater = new THREE.MeshStandardMaterial({ color: '#2b7b94', roughness: 0.25, metalness: 0.15 });

  // Compact Jebusite / City of David defensive wall (4-5ha ridge)
  const wallPts: ReadonlyArray<[number, number]> = [
    [-58, 255], [-64, 395], [-52, 545], [-16, 635],
    [40, 608], [60, 515], [64, 385], [58, 255], [-58, 255],
  ];
  for (let i = 0; i < wallPts.length - 1; i += 1) {
    const [x0, z0] = wallPts[i];
    const [x1, z1] = wallPts[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const minY = Math.min(getH(x0, z0), getH(x1, z1));
    const maxY = Math.max(getH(x0, z0), getH(x1, z1));
    const h = maxY - minY + 14;
    batcher.add(group, createWorldScaledBoxGeometry(len + 3, h, 4.2, 10), mx, minY + h * 0.5 - 6, mz, mStoneDark, -Math.atan2(dz, dx));
  }

  // Stepped Stone Structure (Millo candidate — eastern slope of Ophel, `disputed`!)
  for (let step = 0; step < 6; step += 1) {
    const sx = 54 + step * 5.2;
    const sz = 315;
    const sy = getH(sx, sz);
    batcher.add(group, createWorldScaledBoxGeometry(6.8, 12, 34 - step * 2, 6), sx, sy + 2.5 - step * 0.8, sz, mStoneDark);
  }

  // David's Cedar Palace (upper City of David, `disputed` identification)
  const palX = 4;
  const palZ = 310;
  const palY = getH(palX, palZ);
  batcher.add(group, createWorldScaledBoxGeometry(36, 18, 28, 8), palX, palY + 2, palZ, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(38, 1.4, 30, 8), palX, palY + 11.4, palZ, mCedar);
  for (let i = 0; i < 4; i += 1) {
    batcher.add(group, createWorldScaledBoxGeometry(1.1, 15.5, 1.1, 2), palX - 11 + i * 7.3, palY + 3.2, palZ + 15.2, mCedar);
  }

  // Compact 4-5ha terraced mudbrick/stone houses inside City of David ONLY (doorways, windows, parapets!)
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
      rng() > 0.35 ? mPlaster : mStoneDark,
      mStone,
      mStoneDark,
      mDark,
      { pergola: i % 4 === 0, woodMat: mCedar, skirtDepth: 10 },
    );
  }

  // Gihon Spring Tower (`disputed`) at Kidron floor (80, 555) Y=24.3
  const gihonWater = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 1.2, 16), mWater);
  gihonWater.position.set(GIHON_SPRING_X, GIHON_WATER_Y - 0.4, GIHON_SPRING_Z);
  group.add(gihonWater);
  batcher.add(group, createWorldScaledBoxGeometry(14, 15, 14, 5), GIHON_SPRING_X - 12, GIHON_WATER_Y + 4, GIHON_SPRING_Z - 6, mStoneDark);

  // Araunah's Threshing Floor & bare natural Mt. Moriah rock altar (2 Sam 24:18-25)
  const morX = 0;
  const morZ = -25;
  const morY = getH(morX, morZ);
  const floorDisk = new THREE.Mesh(new THREE.CylinderGeometry(20, 24, 2.2, 20), mRock);
  floorDisk.position.set(morX, morY + 0.5, morZ);
  floorDisk.receiveShadow = true;
  group.add(floorDisk);
  batcher.add(group, createWorldScaledBoxGeometry(4.2, 2.2, 3.6, 2), morX, morY + 2.4, morZ, mStone);
  // Threshing grain heaps
  batcher.add(group, createWorldScaledBoxGeometry(2.6, 1.1, 2.6, 2), morX + 8.5, morY + 2.0, morZ + 4, mPlaster);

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
    altarLightPos: [morX, morY + 4.0, morZ],
  };
}
