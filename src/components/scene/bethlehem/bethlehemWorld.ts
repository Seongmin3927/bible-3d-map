import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import {
  createCampfirePoints,
  addDetailedHouse,
  addDistantSilhouettes,
  addSheepFlock,
  addTreeGroves,
  createBethlehemStarGroup,
} from '../shared/sharedEffects';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createWorldScaledBoxGeometry,
} from '../shared/sharedGeometry';
import {
  createBiomeTerrainMaterial,
  type ShaderLightingUniforms,
} from '../shared/sharedShaders';
import { createMarbleTextureSet } from '../shared/sharedTextures';
import {
  BETHLEHEM_HALF_EXTENT,
  BETHLEHEM_LANDMARKS,
  BETHLEHEM_TERRAIN_EXTENT,
  getBethlehemHeight,
} from './bethlehemMath';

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

function buildBethlehemTerrainGeo(segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  for (let iz = 0; iz < n; iz += 1) {
    const v = iz / segments;
    const z = -BETHLEHEM_HALF_EXTENT + v * BETHLEHEM_TERRAIN_EXTENT;
    for (let ix = 0; ix < n; ix += 1) {
      const u = ix / segments;
      const x = -BETHLEHEM_HALF_EXTENT + u * BETHLEHEM_TERRAIN_EXTENT;
      const idx = iz * n + ix;
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = getBethlehemHeight(x, z);
      pos[idx * 3 + 2] = z;
      uv[idx * 2] = u;
      uv[idx * 2 + 1] = v;
    }
  }
  const indices = new Uint32Array(segments * segments * 6);
  let ptr = 0;
  for (let iz = 0; iz < segments; iz += 1) {
    for (let ix = 0; ix < segments; ix += 1) {
      const a = iz * n + ix;
      indices[ptr++] = a;
      indices[ptr++] = a + n;
      indices[ptr++] = a + 1;
      indices[ptr++] = a + 1;
      indices[ptr++] = a + n;
      indices[ptr++] = a + n + 1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * M26 Flagship Bethlehem (BC 6-4, Luke 2, Micah 5:2):
 *  - 56+ multi-level limestone courtyard houses w/ recessed doorways, windows,
 *    parapets, pergolas, cobbled alleys, village gate/well & cistern!
 *  - Carved rock-cut cave grotto (`traditional`, NO Church of Nativity!),
 *    timber lean-to, wooden manger w/ golden hay, warm oil-lamp glow, ox & donkey!
 *  - Migdal Eder stone watchtower, fenced sheep pen, 28 detailed wool sheep,
 *    animated shepherd campfire, lush olive & cypress groves, radiant multi-ray Star!
 */
export function buildBethlehemWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  starNight: boolean,
): BuiltSceneWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#b8a27c',
    soilCool: '#877656',
    cliffDark: '#6b604e',
    cliffLight: '#c4b8a0',
    vegColor: '#4c6334',
    vegMinY: 14,
    vegStrength: 0.56,
    noiseScale: 0.006,
  });
  const terrainMesh = new THREE.Mesh(buildBethlehemTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const stoneTex = createMarbleTextureSet(2, 2);
  const mStone = new THREE.MeshStandardMaterial({ color: '#ddd0b6', roughness: 0.86, ...stoneTex });
  const mStoneWarm = new THREE.MeshStandardMaterial({ color: '#cbba9c', roughness: 0.9, ...stoneTex });
  const mStoneDark = new THREE.MeshStandardMaterial({ color: '#9c8f78', roughness: 0.94 });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#b5a284', roughness: 0.94 });
  const mWood = new THREE.MeshStandardMaterial({ color: '#6b472a', roughness: 0.88 });
  const mHay = new THREE.MeshStandardMaterial({ color: '#cfa94c', roughness: 0.96 });
  const mCaveDark = new THREE.MeshStandardMaterial({ color: '#1b1612', roughness: 0.98 });
  const mOx = new THREE.MeshStandardMaterial({ color: '#6e452d', roughness: 0.9 });
  const mDonkey = new THREE.MeshStandardMaterial({ color: '#78736d', roughness: 0.92 });
  const mLantern = new THREE.MeshStandardMaterial({
    color: '#ffe8a8',
    emissive: '#ffaa33',
    emissiveIntensity: starNight ? 2.8 : 1.0,
    roughness: 0.3,
  });
  const mRoad = new THREE.MeshStandardMaterial({ color: '#b8aa90', roughness: 0.95 });

  const rng = mulberry32(42026);
  const placedHouses: Array<[number, number]> = [];
  const [mx, my, mz] = BETHLEHEM_LANDMARKS.caveManger;

  // 1. Cobble village lane winding along Bethlehem ridge down to the cave manger
  for (let x = -195; x <= -20; x += 14) {
    const z = Math.sin(x * 0.018) * 14 + 6;
    batcher.add(group, createWorldScaledBoxGeometry(15.5, 1.8, 6.2, 4), x, getBethlehemHeight(x, z) - 0.55, z, mRoad, -Math.cos(x * 0.018) * 0.25);
  }

  // 2. Dense 56-house Judean hill town (NO Church of the Nativity!)
  let hCount = 0;
  for (let tries = 0; tries < 420 && hCount < 56; tries += 1) {
    const hx = -215 + rng() * 195;
    const hz = -135 + rng() * 270;
    if (Math.hypot(hx - mx, hz - mz) < 26) continue;
    // Keep cobbled lane clear
    const laneZ = Math.sin(hx * 0.018) * 14 + 6;
    if (Math.abs(hz - laneZ) < 9.5) continue;
    if (placedHouses.some(([px, pz]) => Math.hypot(hx - px, hz - pz) < 12.5)) continue;
    placedHouses.push([hx, hz]);
    const hy = getBethlehemHeight(hx, hz);
    const w = 7.5 + rng() * 6.5;
    const d = 6.5 + rng() * 5.2;
    const h = 4.2 + rng() * 4.4;
    addDetailedHouse(
      group,
      batcher,
      hx,
      hy,
      hz,
      w,
      d,
      h,
      (rng() - 0.5) * 0.55,
      hCount % 3 === 0 ? mStoneWarm : mStone,
      mRoof,
      mStoneDark,
      mCaveDark,
      { pergola: hCount % 3 === 0, woodMat: mWood, skirtDepth: 11 },
    );
    hCount += 1;
  }

  // Bethlehem town well / cistern at village center (2 Sam 23:15 — shaft offset above rim to avoid z-fighting!)
  const wX = -102;
  const wZ = -6;
  const wY = getBethlehemHeight(wX, wZ);
  batcher.add(group, createWorldScaledBoxGeometry(6.5, 2.0, 6.5, 3), wX, wY + 0.5, wZ, mStoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(4.2, 0.28, 4.2, 2), wX, wY + 1.56, wZ, mCaveDark);

  // 3. Carved Rock-Cut Cave Manger Shelter (`traditional` Judean limestone grotto) + level forecourt plinth!
  batcher.add(group, createWorldScaledBoxGeometry(17, 11, 18, 6), mx + 10.0, my - 6.1, mz, mStoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(19, 13, 16, 6), mx - 1.5, my + 2.2, mz, mStoneWarm);
  batcher.add(group, createWorldScaledBoxGeometry(14, 4.2, 13, 5), mx - 1.0, my + 9.8, mz, mStoneWarm);
  batcher.add(group, createWorldScaledBoxGeometry(2.6, 5.8, 7.6, 3), mx + 7.2, my + 1.4, mz, mCaveDark);
  // Timber lean-to porch roof & 2 corner posts
  batcher.add(group, createWorldScaledBoxGeometry(7.2, 0.35, 9.2, 3), mx + 11.2, my + 4.9, mz, mWood);
  batcher.add(group, createWorldScaledBoxGeometry(0.42, 5.8, 0.42, 2), mx + 14.2, my + 2.1, mz - 4.0, mWood);
  batcher.add(group, createWorldScaledBoxGeometry(0.42, 5.8, 0.42, 2), mx + 14.2, my + 2.1, mz + 4.0, mWood);
  // Low stone courtyard wall framing the manger grotto
  batcher.add(group, createWorldScaledBoxGeometry(12, 2.4, 1.2, 4), mx + 10.5, my + 0.4, mz + 7.5, mStoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(12, 2.4, 1.2, 4), mx + 10.5, my + 0.4, mz - 7.5, mStoneDark);
  // Wooden manger trough filled with golden hay + warm glowing oil lantern
  batcher.add(group, createWorldScaledBoxGeometry(2.2, 1.1, 1.3, 1), mx + 10.6, my - 0.1, mz, mWood);
  batcher.add(group, createWorldScaledBoxGeometry(1.9, 0.45, 1.0, 1), mx + 10.6, my + 0.52, mz, mHay);
  batcher.add(group, createWorldScaledBoxGeometry(0.65, 0.85, 0.65, 1), mx + 9.2, my + 2.8, mz - 3.6, mLantern);
  // Ox & Donkey flanking the manger trough (stylized architectural silhouettes)
  batcher.add(group, createWorldScaledBoxGeometry(2.1, 1.3, 1.0, 1), mx + 11.4, my + 0.4, mz - 2.6, mOx, 0.25);
  batcher.add(group, createWorldScaledBoxGeometry(0.75, 0.75, 0.7, 1), mx + 10.4, my + 0.9, mz - 2.2, mOx, 0.25);
  batcher.add(group, createWorldScaledBoxGeometry(1.7, 1.05, 0.78, 1), mx + 11.8, my + 0.25, mz + 2.6, mDonkey, -0.35);
  batcher.add(group, createWorldScaledBoxGeometry(0.62, 0.62, 0.52, 1), mx + 10.9, my + 0.72, mz + 2.2, mDonkey, -0.35);

  // 4. Curved Grounded Limestone Agricultural Terraces (zero floating ends!)
  for (let tier = 0; tier < 5; tier += 1) {
    const tx = 18 + tier * 21;
    for (let z = -110; z <= 130; z += 18) {
      const segY = getBethlehemHeight(tx, z);
      batcher.add(group, createWorldScaledBoxGeometry(1.9, 10.5, 19.5, 4), tx, segY - 3.6, z, mStoneDark);
    }
  }

  // 5. Shepherds' Field: Migdal Eder Watchtower, Fenced Sheep Pen, 28 Detailed Sheep, Campfire!
  const [sx, sy, sz] = BETHLEHEM_LANDMARKS.shepherdsField;
  // Two-story stone watchtower w/ parapet merlons & wooden roof beam
  batcher.add(group, createWorldScaledBoxGeometry(7.6, 15.5, 7.6, 5), sx + 26, sy + 5.2, sz - 22, mStoneWarm);
  batcher.add(group, createWorldScaledBoxGeometry(8.2, 1.2, 8.2, 5), sx + 26, sy + 13.4, sz - 22, mStoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(1.8, 3.0, 0.3, 2), sx + 26, sy + 1.6, sz - 18.1, mCaveDark);
  batcher.add(group, createWorldScaledBoxGeometry(0.7, 0.9, 0.7, 1), sx + 26, sy + 14.5, sz - 19.2, mLantern);
  // Circular dry-stone sheep fold pen
  for (let i = 0; i < 12; i += 1) {
    if (i === 4) continue; // pen gate entrance
    const a = (i / 12) * Math.PI * 2;
    const px = sx + Math.cos(a) * 20;
    const pz = sz + Math.sin(a) * 16;
    batcher.add(group, createWorldScaledBoxGeometry(8.5, 2.4, 1.2, 3), px, getBethlehemHeight(px, pz) + 0.6, pz, mStoneDark, -a + Math.PI * 0.5);
  }
  // 28 detailed wool sheep inside & outside the fold
  const sheepCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 28; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 16;
    sheepCoords.push([sx + Math.cos(a) * r, sz + Math.sin(a) * r * 0.8, rng() * Math.PI * 2]);
  }
  addSheepFlock(group, sheepCoords, getBethlehemHeight);

  // Subtle shepherd & village silhouettes (manger visitors sit flush on forecourt plinth!)
  addDistantSilhouettes(
    group,
    [
      [sx - 12, sz - 8], [sx + 10, sz + 14], [sx + 18, sz - 16],
      [mx + 13.5, mz - 1.0], [mx + 13.2, mz + 1.2],
    ],
    (px, pz) => (px >= mx + 2 && px <= mx + 18 && Math.abs(pz - mz) <= 8.5 ? my - 0.6 : getBethlehemHeight(px, pz)),
    '#4a3c2f',
  );

  // Animated campfires (Shepherds' Field terrain-sampled + grotto lantern glow — NO fire on town well!)
  const fires = createCampfirePoints(
    [
      [sx + 8, getBethlehemHeight(sx + 8, sz + 2) + 0.25, sz + 2],
      [sx + 19, getBethlehemHeight(sx + 19, sz - 12) + 0.25, sz - 12],
      [mx + 9.2, my + 2.8, mz - 3.6],
    ],
    0.85,
  );
  group.add(fires.points);

  // 6. Lush Judean Olive & Cypress Groves framing village & terraces
  const oliveCoords: Array<[number, number, number]> = [];
  const cypressCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 240; i += 1) {
    const tx = -290 + rng() * 580;
    const tz = -260 + rng() * 520;
    if (placedHouses.some(([px, pz]) => Math.hypot(tx - px, tz - pz) < 11)) continue;
    if (Math.hypot(tx - mx, tz - mz) < 22) continue;
    if (Math.hypot(tx - sx, tz - sz) < 28) continue;
    const laneZ = Math.sin(tx * 0.018) * 14 + 6;
    if (tx >= -205 && tx <= -15 && Math.abs(tz - laneZ) < 9) continue;
    const sc = 0.78 + rng() * 0.55;
    if (i % 5 === 0 && cypressCoords.length < 28) cypressCoords.push([tx, tz, sc]);
    else if (oliveCoords.length < 88) oliveCoords.push([tx, tz, sc]);
  }
  addTreeGroves(group, oliveCoords, getBethlehemHeight, 'olive');
  addTreeGroves(group, cypressCoords, getBethlehemHeight, 'cypress');

  // 7. Radiant Multi-Ray Star of Bethlehem & soft volumetric beam (framed above grotto!)
  let starCtrl: ReturnType<typeof createBethlehemStarGroup> | null = null;
  if (starNight) {
    starCtrl = createBethlehemStarGroup(mx + 10, my + 34, my - 0.6, mz);
    group.add(starCtrl.group);
  }

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getBethlehemHeight,
    eventLight: starNight
      ? { position: [mx + 11, my + 24, mz], color: '#ffdfa0', radius: 280, intensity: 2.5 }
      : { position: [sx + 8, sy + 5, sz + 2], color: '#ffaa44', radius: 65, intensity: 0.75 },
    onFrame: (elapsedSec) => {
      fires.update(elapsedSec);
      starCtrl?.update(elapsedSec);
    },
  };
}
