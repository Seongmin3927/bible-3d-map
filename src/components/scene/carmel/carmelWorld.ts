import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import {
  createCampfirePoints,
  addDetailedHouse,
  addDistantSilhouettes,
  addPitchedTent,
  addTreeGroves,
  createDescendingFireballAndAltarBlaze,
  type FireballSequenceController,
} from '../shared/sharedEffects';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createWorldScaledBoxGeometry,
} from '../shared/sharedGeometry';
import {
  createBiomeTerrainMaterial,
  createWaveWaterMaterial,
  type ShaderLightingUniforms,
} from '../shared/sharedShaders';
import { createMarbleTextureSet } from '../shared/sharedTextures';
import {
  CARMEL_HALF_EXTENT,
  CARMEL_LANDMARKS,
  CARMEL_TERRAIN_EXTENT,
  getCarmelHeight,
} from './carmelMath';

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

function buildCarmelTerrainGeo(segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  for (let iz = 0; iz < n; iz += 1) {
    const v = iz / segments;
    const z = -CARMEL_HALF_EXTENT + v * CARMEL_TERRAIN_EXTENT;
    for (let ix = 0; ix < n; ix += 1) {
      const u = ix / segments;
      const x = -CARMEL_HALF_EXTENT + u * CARMEL_TERRAIN_EXTENT;
      const idx = iz * n + ix;
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = getCarmelHeight(x, z);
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
 * M26 Flagship Mount Carmel — Elijah vs Prophets of Baal (1 Kings 18):
 *  - Real choreographed descending meteoric fireball -> impact shockwave ->
 *    roaring GPU flames, flying embers, rising dark smoke, sizzling water-trench steam!
 *  - Gathering Mediterranean storm clouds + lush oak/olive & cypress groves
 *  - Israelite spectator tents, campfires, offering jars, distant silhouettes,
 *    and Jezreel valley farmsteads below!
 */
export function buildCarmelWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  fireFromHeaven: boolean,
  replaySignal = 0,
): BuiltSceneWorld {
  void replaySignal;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();
  const calmUniform = { value: fireFromHeaven ? 0.35 : 0.08 };

  const segs = quality === 'cinematic' ? 184 : 128;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#8b7b56',
    soilCool: '#5a5239',
    cliffDark: '#4d483f',
    cliffLight: '#8e8470',
    vegColor: '#364f25',
    vegMinY: 8.0,
    vegStrength: 0.78,
    noiseScale: 0.006,
  });
  const terrainMesh = new THREE.Mesh(buildCarmelTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Mediterranean Sea (west)
  const seaGeo = new THREE.PlaneGeometry(540, 1440, 56, 72);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = createWaveWaterMaterial(sharedUniforms, calmUniform, '#2b7c9c', '#0b3456');
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.set(-565, 0, 0);
  group.add(seaMesh);

  // Kishon Brook winding ribbon on Jezreel floor
  const mWater = new THREE.MeshStandardMaterial({ color: '#3b8299', roughness: 0.22, metalness: 0.18 });
  for (let z = -380; z <= 380; z += 36) {
    const kx = 330 + Math.sin(z * 0.008) * 55;
    batcher.add(group, createWorldScaledBoxGeometry(17, 1.6, 40, 4), kx, getCarmelHeight(kx, z) + 1.4, z, mWater);
  }

  const stoneTex = createMarbleTextureSet(2, 2);
  const mStone = new THREE.MeshStandardMaterial({ color: '#c4b69b', roughness: 0.88, ...stoneTex });
  const mStoneDark = new THREE.MeshStandardMaterial({ color: '#8f826c', roughness: 0.94 });
  const mBaalStone = new THREE.MeshStandardMaterial({ color: '#61584f', roughness: 0.92 });
  const mWood = new THREE.MeshStandardMaterial({ color: '#5c3c22', roughness: 0.88 });
  const mTrench = new THREE.MeshStandardMaterial({ color: '#22617a', roughness: 0.14, metalness: 0.25 });
  const mTent = new THREE.MeshStandardMaterial({ color: '#8b7355', roughness: 0.95 });
  const mTentLight = new THREE.MeshStandardMaterial({ color: '#b59f80', roughness: 0.93 });
  const mJar = new THREE.MeshStandardMaterial({ color: '#b8764a', roughness: 0.82 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1c1714', roughness: 0.98 });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#a88a5e', roughness: 0.94 });

  // Elijah's 12-stone altar & surrounding stone-curbed water trench (1 Kgs 18:31-35)
  const [ex, ey, ez] = CARMEL_LANDMARKS.elijahAltar;
  batcher.add(group, createWorldScaledBoxGeometry(16, 1.2, 16, 6), ex, ey - 0.1, ez, mStoneDark);
  for (let i = 0; i < 12; i += 1) {
    const ang = (i / 12) * Math.PI * 2;
    const rad = 2.9;
    batcher.add(group, createWorldScaledBoxGeometry(1.7, 2.5, 1.5, 2), ex + Math.cos(ang) * rad, ey + 1.4, ez + Math.sin(ang) * rad, mStone, -ang);
  }
  batcher.add(group, createWorldScaledBoxGeometry(4.6, 2.4, 4.6, 3), ex, ey + 1.35, ez, mStone);
  // Crossed sacrifice firewood + charred offering silhouette
  for (let w = 0; w < 5; w += 1) {
    batcher.add(group, createWorldScaledBoxGeometry(3.8, 0.45, 0.65, 1), ex, ey + 2.75 + (w % 2) * 0.42, ez - 1.1 + w * 0.55, mWood, (w % 2 === 0 ? 0.2 : -0.25));
  }
  // 4 water-pouring jars flanking the altar (1 Kgs 18:33)
  for (const [jx, jz] of [[-7.4, -2.5], [-7.4, 2.5], [7.2, -3.5], [7.2, 3.2]]) {
    batcher.add(group, createWorldScaledBoxGeometry(0.95, 1.55, 0.95, 1), ex + jx, ey + 0.85, ez + jz, mJar);
  }
  // Water-filled stone trench ring encircling Elijah's altar
  const trench = new THREE.Mesh(new THREE.RingGeometry(4.7, 6.4, 28), mTrench);
  trench.rotation.x = -Math.PI / 2;
  trench.position.set(ex, ey + 0.56, ez);
  group.add(trench);

  // Baal altar (cold, cracked, dark stone on opposite side)
  const [bx, by, bz] = CARMEL_LANDMARKS.baalAltar;
  batcher.add(group, createWorldScaledBoxGeometry(8.2, 1.2, 6.8, 4), bx, by + 0.4, bz, mStoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(6.8, 2.8, 5.4, 3), bx, by + 2.2, bz, mBaalStone);
  batcher.add(group, createWorldScaledBoxGeometry(4.6, 0.8, 3.0, 2), bx, by + 3.8, bz, mWood);
  // Broken pagan pillar (asherah) stub nearby
  batcher.add(group, createWorldScaledBoxGeometry(1.1, 4.8, 1.1, 2), bx + 6.2, by + 2.4, bz - 2.6, mBaalStone, 0.12);

  // Muhraka ritual summit low dry-stone retaining perimeter & prayer stones
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    if (a > 2.4 && a < 3.6) continue; // clear western view toward the Mediterranean
    const px = Math.cos(a) * 44;
    const pz = Math.sin(a) * 44;
    batcher.add(group, createWorldScaledBoxGeometry(11, 2.6, 1.6, 4), px, getCarmelHeight(px, pz) + 0.8, pz, mStoneDark, -a + Math.PI * 0.5);
  }

  // Israelite gathering camp tents & campfires on summit shoulders
  const rng = mulberry32(1838);
  const campfirePositions: Array<[number, number, number]> = [];
  const tentSpots: Array<[number, number, number]> = [
    [-22, 34, 0.4], [-4, 38, -0.2], [18, 36, 0.6], [36, 28, -0.5],
    [40, -14, 0.8], [26, -34, 0.2], [4, -40, -0.3], [-24, -36, 0.5],
    [-46, 24, -0.6], [52, 8, 0.1],
  ];
  tentSpots.forEach(([tx, tz, rot], idx) => {
    const ty = getCarmelHeight(tx, tz);
    addPitchedTent(group, batcher, tx, ty, tz, 6.2, 7.6, 3.6, rot, idx % 2 === 0 ? mTent : mTentLight, mWood);
    if (idx % 2 === 0) {
      const fx = tx + Math.sin(rot) * 6.4;
      const fz = tz + Math.cos(rot) * 6.4;
      campfirePositions.push([fx, getCarmelHeight(fx, fz) + 0.25, fz]);
    }
  });

  // Distant Jezreel Valley farmsteads for monumental altitude scale!
  for (let i = 0; i < 18; i += 1) {
    const fx = 240 + rng() * 210;
    const fz = -240 + rng() * 480;
    const fy = getCarmelHeight(fx, fz);
    addDetailedHouse(group, batcher, fx, fy, fz, 7 + rng() * 5, 7 + rng() * 4, 3.8 + rng() * 2.2, (rng() - 0.5) * 0.6, mStone, mRoof, mStoneDark, mDark, { pergola: i % 3 === 0, woodMat: mWood });
  }

  // Lush Carmel evergreen oak/olive & cypress groves (4 draw calls total!)
  const oliveCoords: Array<[number, number, number]> = [];
  const cypressCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 280; i += 1) {
    const tx = -230 + rng() * 480;
    const tz = -380 + rng() * 760;
    const ty = getCarmelHeight(tx, tz);
    if (ty < 16 || Math.hypot(tx, tz) < 52) continue;
    const sc = 0.8 + rng() * 0.65;
    if (i % 4 === 0 && cypressCoords.length < 36) cypressCoords.push([tx, tz, sc]);
    else if (oliveCoords.length < 96) oliveCoords.push([tx, tz, sc]);
  }
  addTreeGroves(group, oliveCoords, getCarmelHeight, 'olive');
  addTreeGroves(group, cypressCoords, getCarmelHeight, 'cypress');

  // Subtle distant spectator silhouettes watching the altar contest
  const crowdCoords: Array<[number, number]> = [];
  for (let i = 0; i < 28; i += 1) {
    const a = -1.2 + (i / 27) * 2.4 + Math.PI * 0.5;
    crowdCoords.push([Math.cos(a) * 24, Math.sin(a) * 26]);
  }
  addDistantSilhouettes(group, crowdCoords, getCarmelHeight, '#3f342a');

  // Campfires along spectator ring
  const campfires = addCampfirePointsSafe(campfirePositions);
  group.add(campfires.points);

  // Always build Mediterranean storm cloud bank (subtle small distant cloud when calm, rolling closer on fire!)
  let fireballCtrl: FireballSequenceController | null = null;
  const stormClouds = new THREE.Group();
  if (fireFromHeaven) {
    fireballCtrl = createDescendingFireballAndAltarBlaze([ex, ey + 2.8, ez], 0, 225, 5.6);
    group.add(fireballCtrl.group);
  }
  const cloudMat = new THREE.MeshStandardMaterial({
    color: fireFromHeaven ? '#6b7482' : '#dce2eb',
    roughness: 0.96,
  });
  const puffGeo = new THREE.DodecahedronGeometry(34, 1);
  const puffs: Array<[number, number, number, number]> = [
    [-455, 118, -28, 1.4], [-420, 130, 22, 1.2], [-485, 140, 55, 1.5],
    [-440, 146, -85, 1.3], [-410, 112, -55, 1.0],
  ];
  for (const [cx, cy, cz, sc] of puffs) {
    const m = new THREE.Mesh(puffGeo, cloudMat);
    m.position.set(cx, cy, cz);
    const k = fireFromHeaven ? sc : sc * 0.72;
    m.scale.set(k * 1.4, k * 0.62, k * 1.2);
    stormClouds.add(m);
  }
  stormClouds.position.x = fireFromHeaven ? 0 : -45;
  group.add(stormClouds);

  batcher.flush();

  const liveEventLight = {
    position: [ex, ey + 24, ez] as [number, number, number],
    color: '#ff9633',
    radius: 250,
    intensity: 0,
  };

  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getCarmelHeight,
    eventLight: fireFromHeaven ? liveEventLight : null,
    onFrame: (elapsedSec, dt) => {
      campfires.update(elapsedSec);
      if (fireballCtrl) {
        const next = fireballCtrl.update(elapsedSec, dt);
        liveEventLight.position[0] = next.position[0];
        liveEventLight.position[1] = next.position[1];
        liveEventLight.position[2] = next.position[2];
        liveEventLight.intensity = next.intensity;
        liveEventLight.radius = next.radius;
        const p = fireballCtrl.getIntensity();
        stormClouds.position.x = -70 * (1 - p) + Math.sin(elapsedSec * 0.35) * 14;
        stormClouds.position.y = Math.sin(elapsedSec * 0.5) * 6;
      } else {
        stormClouds.position.x = -45 + Math.sin(elapsedSec * 0.25) * 10;
        stormClouds.position.y = Math.sin(elapsedSec * 0.4) * 3.5;
      }
    },
  };
}

function addCampfirePointsSafe(centers: ReadonlyArray<[number, number, number]>) {
  return createCampfirePoints(centers, 1.0);
}
