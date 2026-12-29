import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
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
    batcher.add(group, createWorldScaledBoxGeometry(1.1, 7.5, 1.1, 2), palX - 11 + i * 7.3, palY + 7.2, palZ + 15.2, mCedar);
  }

  // Compact 4-5ha terraced mudbrick/stone houses inside City of David ONLY
  const rng = mulberry32(1000);
  for (let i = 0; i < 46; i += 1) {
    const hz = 340 + rng() * 270;
    const hx = -40 + rng() * 82;
    const hy = getH(hx, hz);
    const w = 7 + rng() * 6;
    const d = 7 + rng() * 5;
    const h = 3.8 + rng() * 3.0;
    batcher.add(group, createWorldScaledBoxGeometry(w, h + 9, d, 5), hx, hy + (h - 9) * 0.5, hz, rng() > 0.35 ? mPlaster : mStoneDark, (rng() - 0.5) * 0.35);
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

  // Natural olive & scrub trees across bare Mt. Moriah north & Mt. of Olives
  const treeCount = 72;
  const trunkGeo = new THREE.CylinderGeometry(0.4, 0.55, 5, 6);
  const canopyGeo = new THREE.DodecahedronGeometry(4.2, 1);
  const mTrunk = new THREE.MeshStandardMaterial({ color: '#5b422a', roughness: 0.94 });
  const mLeaf = new THREE.MeshStandardMaterial({ color: '#5a6940', roughness: 0.88 });
  const trunks = new THREE.InstancedMesh(trunkGeo, mTrunk, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, mLeaf, treeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i += 1) {
    const onOlives = i < 52;
    const tx = onOlives ? 320 + rng() * 540 : -360 + rng() * 680;
    const tz = onOlives ? -360 + rng() * 780 : -320 + rng() * 200;
    const ty = getH(tx, tz);
    const sc = 0.8 + rng() * 0.6;
    dummy.position.set(tx, ty + 2.2 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, ty + 5.8 * sc, tz);
    dummy.scale.set(sc * 1.2, sc * 0.78, sc * 1.1);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  group.add(trunks);
  group.add(canopies);

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    altarLightPos: [morX, morY + 4.0, morZ],
  };
}
