import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import {
  addDetailedHouse,
  addPitchedTent,
  addTreeGroves,
  createCampfirePoints,
  createDustBurstPlume,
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
import { createMudbrickTextureSet } from '../shared/sharedTextures';
import {
  JERICHO_HALF_EXTENT,
  JERICHO_LANDMARKS,
  JERICHO_TERRAIN_EXTENT,
  getJerichoHeight,
} from './jerichoMath';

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

function buildJerichoTerrainGeo(segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  for (let iz = 0; iz < n; iz += 1) {
    const v = iz / segments;
    const z = -JERICHO_HALF_EXTENT + v * JERICHO_TERRAIN_EXTENT;
    for (let ix = 0; ix < n; ix += 1) {
      const u = ix / segments;
      const x = -JERICHO_HALF_EXTENT + u * JERICHO_TERRAIN_EXTENT;
      const idx = iz * n + ix;
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = getJerichoHeight(x, z);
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
 * M26 Upgraded Tell es-Sultan / Ancient Jericho (Joshua 6 — explicitly marked `disputed`!):
 *  - Lower stone retaining wall + earthen glacis + buttressed towers + mudbrick battlements
 *  - Rich Canaanite courtyard houses (doors, windows, parapets, pergolas)
 *  - Rahab's multi-story house w/ roof flax bundles & bright scarlet cord
 *  - Choreographed collapse dust cloud burst & tumbled rubble ramp (replayable!)
 *  - Multi-frond date palm oasis, spring pool ("엘리사의 샘" later name), & Israelite camp tents!
 */
export function buildJerichoWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  collapsed: boolean,
  replaySignal = 0,
): BuiltSceneWorld {
  void replaySignal;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#c8a97c',
    soilCool: '#9c7c52',
    cliffDark: '#7a5a3a',
    cliffLight: '#b89468',
    vegColor: '#3f5f2e',
    vegMinY: 2.0,
    vegStrength: 0.48,
    noiseScale: 0.0065,
  });
  const terrainMesh = new THREE.Mesh(buildJerichoTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const brickTex = createMudbrickTextureSet(4, 2);
  const mBrick = new THREE.MeshStandardMaterial({ color: '#c49b6c', roughness: 0.9, ...brickTex });
  const mBrickWarm = new THREE.MeshStandardMaterial({ color: '#b58858', roughness: 0.92, ...brickTex });
  const mStone = new THREE.MeshStandardMaterial({ color: '#9c8f78', roughness: 0.94 });
  const mScarlet = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#7f1d1d', emissiveIntensity: 0.4, roughness: 0.6 });
  const mRubble = new THREE.MeshStandardMaterial({ color: '#a87f52', roughness: 0.98 });
  const mWater = new THREE.MeshStandardMaterial({ color: '#2b7f96', roughness: 0.2, metalness: 0.18 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1f1812', roughness: 0.96 });
  const mWood = new THREE.MeshStandardMaterial({ color: '#614127', roughness: 0.88 });
  const mFlax = new THREE.MeshStandardMaterial({ color: '#d8c99b', roughness: 0.95 });
  const mTent = new THREE.MeshStandardMaterial({ color: '#8f7656', roughness: 0.94 });

  // Double-wall oval ring around Tell es-Sultan (28 segments + buttressed towers + battlements!)
  const segCount = 28;
  const rx = 68;
  const rz = 94;
  for (let i = 0; i < segCount; i += 1) {
    const ang = (i / segCount) * Math.PI * 2;
    const x = Math.cos(ang) * rx;
    const z = Math.sin(ang) * rz;
    const gy = getJerichoHeight(x, z);
    const tangentRot = -Math.atan2(Math.cos(ang) * rz, -Math.sin(ang) * rx);
    const isRahabSection = x < -25 && z < -45;
    const isTower = i % 7 === 0 && !isRahabSection;

    // Lower stone retaining wall + sloped glacis apron
    batcher.add(group, createWorldScaledBoxGeometry(20.5, 9.5, 4.8, 5), x, gy - 0.5, z, mStone, tangentRot);
    if (!collapsed || isRahabSection) {
      const wh = isTower ? 13.5 : 9.8;
      batcher.add(group, createWorldScaledBoxGeometry(isTower ? 14 : 20, wh, isTower ? 7.5 : 3.8, 5), x, gy + 4.2 + wh * 0.45, z, mBrick, tangentRot);
      // Crenellations / merlons atop intact walls
      for (const mx of [-6.5, 0, 6.5]) {
        batcher.add(group, createWorldScaledBoxGeometry(2.6, 1.5, 3.8, 2), x + Math.cos(tangentRot) * mx, gy + 4.2 + wh * 0.9 + 0.8, z - Math.sin(tangentRot) * mx, mBrickWarm, tangentRot);
      }
    } else {
      // Collapsed mudbrick debris tumbling outward onto the glacis ramp!
      const ox = Math.cos(ang) * (rx + 9.5);
      const oz = Math.sin(ang) * (rz + 9.5);
      batcher.add(group, createWorldScaledBoxGeometry(17.5, 3.8, 7.8, 4), ox, getJerichoHeight(ox, oz) + 0.7, oz, mRubble, tangentRot);
      batcher.add(group, createWorldScaledBoxGeometry(14, 2.4, 3.6, 3), x, gy + 4.8, z, mBrick, tangentRot);
      // Extra scattered fallen brick chunks
      const o2x = Math.cos(ang + 0.04) * (rx + 15);
      const o2z = Math.sin(ang + 0.04) * (rz + 15);
      batcher.add(group, createWorldScaledBoxGeometry(4.8, 2.2, 4.2, 2), o2x, getJerichoHeight(o2x, o2z) + 0.5, o2z, mRubble, tangentRot + 0.4);
    }
  }

  // Rahab's multi-story house w/ roof flax bundles & bold scarlet cord (Josh 2:6, 2:15-18)
  const [rhx, rhy, rhz] = JERICHO_LANDMARKS.rahabHouse;
  batcher.add(group, createWorldScaledBoxGeometry(14, 11.5, 11.5, 4), rhx, rhy + 7.6, rhz, mBrickWarm, -0.6);
  // Roof drying flax bundles (Josh 2:6!)
  batcher.add(group, createWorldScaledBoxGeometry(4.8, 1.0, 2.6, 2), rhx - 1.5, rhy + 13.8, rhz + 1.2, mFlax, -0.5);
  batcher.add(group, createWorldScaledBoxGeometry(4.2, 0.9, 2.4, 2), rhx + 2.8, rhy + 13.8, rhz - 1.6, mFlax, -0.7);
  // Thick draped scarlet cord on outer & inner faces
  batcher.add(group, createWorldScaledBoxGeometry(1.7, 17, 1.7, 1), rhx - 6.6, rhy + 2.5, rhz - 5.2, mScarlet);
  batcher.add(group, createWorldScaledBoxGeometry(1.5, 11, 1.5, 1), rhx + 6.4, rhy + 6.8, rhz + 4.8, mScarlet);

  // Rich Canaanite courtyard houses inside tell
  const rng = mulberry32(1400);
  const placed: Array<[number, number]> = [];
  for (let i = 0; i < 42; i += 1) {
    const a = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * 0.72;
    const hx = Math.cos(a) * 52 * rad;
    const hz = Math.sin(a) * 74 * rad;
    if (placed.some(([px, pz]) => Math.hypot(hx - px, hz - pz) < 11)) continue;
    placed.push([hx, hz]);
    const hy = getJerichoHeight(hx, hz);
    const ruin = collapsed && i % 3 === 0;
    addDetailedHouse(
      group,
      batcher,
      hx,
      hy,
      hz,
      7 + rng() * 5,
      6.5 + rng() * 4.5,
      ruin ? 2.5 : 4.4 + rng() * 2.8,
      (rng() - 0.5) * 0.5,
      ruin ? mRubble : i % 2 === 0 ? mBrick : mBrickWarm,
      mStone,
      mBrickWarm,
      mDark,
      { pergola: !ruin && i % 4 === 0, woodMat: mWood, skirtDepth: 6 },
    );
  }

  // Oasis Spring east of mound (later named "엘리사의 샘") + irrigation channel
  const [spx, spy, spz] = JERICHO_LANDMARKS.spring;
  const springPool = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 1.2, 22), mWater);
  springPool.position.set(spx, spy - 0.1, spz);
  group.add(springPool);
  batcher.add(group, createWorldScaledBoxGeometry(65, 0.8, 3.8, 6), spx + 42, spy - 0.2, spz, mWater, 0.12);

  // Lush MULTI-FROND Date Palm Oasis (2 draw calls total!)
  const palmCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 180 && palmCoords.length < 68; i += 1) {
    const tx = 86 + rng() * 235;
    const tz = -225 + rng() * 450;
    if (Math.hypot(tx - spx, tz - spz) < 22) continue;
    palmCoords.push([tx, tz, 0.82 + rng() * 0.52]);
  }
  addTreeGroves(group, palmCoords, getJerichoHeight, 'palm');

  // Distant Israelite camp tents & campfires on eastern plain (Gilgal direction)
  const fireCenters: Array<[number, number, number]> = [];
  for (let i = 0; i < 14; i += 1) {
    const tx = 275 + rng() * 95;
    const tz = -150 + rng() * 300;
    const ty = getJerichoHeight(tx, tz);
    addPitchedTent(group, batcher, tx, ty, tz, 5.2, 6.2, 3.1, (rng() - 0.5) * 0.5, mTent, mWood);
    if (i % 3 === 0) fireCenters.push([tx - 3.0, ty + 0.2, tz + 2.0]);
  }
  const campfires = createCampfirePoints(fireCenters, 0.9);
  group.add(campfires.points);

  // Animated billowing dust burst when walls collapse!
  let dustBurst: ReturnType<typeof createDustBurstPlume> | null = null;
  if (collapsed) {
    dustBurst = createDustBurstPlume(rx, rz, getJerichoHeight, 0);
    group.add(dustBurst.points);
  }

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getJerichoHeight,
    eventLight: collapsed
      ? { position: [0, 62, 0], color: '#f59e0b', radius: 240, intensity: 1.4 }
      : null,
    onFrame: (elapsedSec) => {
      campfires.update(elapsedSec);
      dustBurst?.update(elapsedSec);
    },
  };
}
