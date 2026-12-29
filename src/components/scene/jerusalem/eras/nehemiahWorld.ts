import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addDetailedHouse, addTreeGroves } from '../../shared/sharedEffects';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createFlutedColumnGeometry,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import {
  createAltarSmokeAndEmbers,
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import { createMarbleTextureSet } from '../../shared/sharedTextures';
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
 *  - Zerubbabel's modest Second Temple (Ezra 6:3 vs Ezra 3:12 / Hag 2:3)
 *  - Rebuilt eastern ridge wall with Nehemiah 3 gates (incl. Horse, East, Inspection gates!)
 *  - Sparse western-hill ruins annotated `disputed` (minimalist vs maximalist wall debate)
 */
export const NEHEMIAH_GATES: ReadonlyArray<{ id: string; labelKo: string; x: number; z: number }> = [
  { id: 'sheep', labelKo: '양문', x: 18, z: -135 },
  { id: 'fish', labelKo: '어문', x: -72, z: -120 },
  { id: 'valley', labelKo: '골짜기 문', x: -78, z: 315 },
  { id: 'dung', labelKo: '분문', x: -24, z: 655 },
  { id: 'fountain', labelKo: '샘문', x: -2, z: 755 },
  { id: 'water', labelKo: '수문', x: 74, z: 535 },
  { id: 'horse', labelKo: '마문', x: 82, z: 185 },
  { id: 'east', labelKo: '동문', x: 92, z: -18 },
  { id: 'inspection', labelKo: '함밉갓 문', x: 86, z: -102 },
];

export function buildNehemiahWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
): BuiltSceneWorld {
  const heightfield = createJerusalemHeightfield('nehemiah');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const stoneTex = createMarbleTextureSet(2, 2);
  const mStone = new THREE.MeshStandardMaterial({ color: '#d4c8b0', roughness: 0.88, metalness: 0.01, ...stoneTex });
  const mStonePatch = new THREE.MeshStandardMaterial({ color: '#a1937c', roughness: 0.94, metalness: 0.01 });
  const mRuin = new THREE.MeshStandardMaterial({ color: '#837867', roughness: 0.97, metalness: 0 });
  const mCedar = new THREE.MeshStandardMaterial({ color: '#755336', roughness: 0.86, metalness: 0.02 });
  const mBronze = new THREE.MeshStandardMaterial({ color: '#8c6538', roughness: 0.45, metalness: 0.65 });
  const mPlaster = new THREE.MeshStandardMaterial({ color: '#ddd2bc', roughness: 0.9, metalness: 0.01 });
  const mGateAccent = new THREE.MeshStandardMaterial({ color: '#b47842', roughness: 0.72, metalness: 0.1 });

  // Modest Second Temple platform + 1.8m inner court foundation slab (zero floating!)
  const cx = 0;
  const cz = -25;
  const courtY = Math.max(getH(cx, cz), 144.2);
  batcher.add(group, createWorldScaledBoxGeometry(156, 18, 178, 14), cx, courtY - 9, cz, mStonePatch);
  batcher.add(group, createWorldScaledBoxGeometry(88, 1.8, 62, 12), cx + 2, courtY + 0.9, cz, mStone);
  // Zerubbabel temple building (modest dressed limestone + timber roof)
  const tx = cx - 16;
  const floorY = courtY + 1.8;
  batcher.add(group, createWorldScaledBoxGeometry(27, 13.5, 11.5, 6), tx, floorY + 6.75, cz, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(28, 1.1, 12.2, 6), tx, floorY + 14.0, cz, mCedar);
  // Simpler porch pillars (stone/light bronze)
  const colGeo = createFlutedColumnGeometry(0.75, 8.2, 8);
  for (const pz of [cz - 3.2, cz + 3.2]) {
    const col = new THREE.Mesh(colGeo, mStone);
    col.position.set(tx + 15.2, floorY + 4.1, pz);
    col.castShadow = true;
    group.add(col);
  }
  // Rebuilt stone altar (Ezra 3:2-3)
  const altarX = tx + 32;
  batcher.add(group, createWorldScaledBoxGeometry(8.6, 3.8, 8.6, 4), altarX, floorY + 1.9, cz, mStonePatch);

  // 52-day rebuilt eastern ridge wall circuit
  const wallPts: ReadonlyArray<[number, number]> = [
    [-76, -135], [88, -135], [94, 40], [74, 540], [42, 645],
    [-12, 745], [-56, 610], [-78, 340], [-82, 40], [-76, -135],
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
    const h = maxY - minY + 15;
    batcher.add(group, createWorldScaledBoxGeometry(len + 4, h, 4.4, 10), mx, minY + h * 0.5 - 6, mz, mStonePatch, -Math.atan2(dz, dx));
  }

  // Gate towers for ALL key Nehemiah 3 gates (incl. Horse, East, Inspection!)
  for (const g of NEHEMIAH_GATES) {
    const gy = getH(g.x, g.z);
    batcher.add(group, createWorldScaledBoxGeometry(9.5, 16, 9.5, 5), g.x, gy + 5.5, g.z, mStone);
    batcher.add(group, createWorldScaledBoxGeometry(5.6, 2.0, 10.2, 3), g.x, gy + 13.8, g.z, mGateAccent);
  }

  // Modest repopulated houses inside rebuilt eastern ridge wall (Neh 7:4) + wooden repair scaffolding
  const mDark = new THREE.MeshStandardMaterial({ color: '#1f1914', roughness: 0.96 });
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

  // Sparse ruins on the Western Hill (`disputed` minimalist vs maximalist Nehemiah wall!)
  for (let i = 0; i < 24; i += 1) {
    const hx = -410 + rng() * 260;
    const hz = 240 + rng() * 390;
    const hy = getH(hx, hz);
    batcher.add(group, createWorldScaledBoxGeometry(6 + rng() * 8, 2.4 + rng() * 2.2, 5 + rng() * 6, 4), hx, hy + 0.6, hz, mRuin, rng() * 0.8);
  }

  // Gihon & Siloam waters
  const mWater = new THREE.MeshStandardMaterial({ color: '#2b7b94', roughness: 0.25, metalness: 0.15 });
  const gihonWater = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 1.2, 16), mWater);
  gihonWater.position.set(GIHON_SPRING_X, GIHON_WATER_Y - 0.4, GIHON_SPRING_Z);
  group.add(gihonWater);
  const siloamWater = new THREE.Mesh(new THREE.BoxGeometry(24, 1.2, 28), mWater);
  siloamWater.position.set(SILOAM_CENTER_X, SILOAM_TERRACE_Y + 1.4, SILOAM_CENTER_Z);
  group.add(siloamWater);

  // Bronze altar smoke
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
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
      void mBronze;
    },
  };
}
