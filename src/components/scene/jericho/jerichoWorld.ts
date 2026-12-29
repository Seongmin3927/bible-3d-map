import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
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
 * Tell es-Sultan / Ancient Jericho (Joshua 6 — explicitly marked `disputed`!).
 *  - Lower stone retaining wall + earthen glacis + upper mudbrick wall
 *  - Rahab's northern-wall house with bright scarlet cord (Josh 2:18)
 *  - Oasis date palms & spring (later named "엘리사의 샘")
 *  - Toggle: 온전한 성벽 <-> 함락 직후 (collapsed mudbrick ramp; Rahab's section stands!)
 */
export function buildJerichoWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  collapsed: boolean,
): BuiltSceneWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 160 : 112;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#c8a97c',
    soilCool: '#9c7c52',
    cliffDark: '#7a5a3a',
    cliffLight: '#b89468',
    vegColor: '#3f5f2e',
    vegMinY: 2.0,
    vegStrength: 0.42,
    noiseScale: 0.0065,
  });
  const terrainMesh = new THREE.Mesh(buildJerichoTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const brickTex = createMudbrickTextureSet(4, 2);
  const mBrick = new THREE.MeshStandardMaterial({ color: '#c49b6c', roughness: 0.92, ...brickTex });
  const mStone = new THREE.MeshStandardMaterial({ color: '#9c8f78', roughness: 0.94 });
  const mScarlet = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#7f1d1d', emissiveIntensity: 0.35, roughness: 0.65 });
  const mRubble = new THREE.MeshStandardMaterial({ color: '#a87f52', roughness: 0.98 });
  const mWater = new THREE.MeshStandardMaterial({ color: '#2b7f96', roughness: 0.22, metalness: 0.15 });

  // Double-wall ring around Tell es-Sultan oval (28 segments)
  const segCount = 28;
  const rx = 68;
  const rz = 94;
  for (let i = 0; i < segCount; i += 1) {
    const ang = (i / segCount) * Math.PI * 2;
    const x = Math.cos(ang) * rx;
    const z = Math.sin(ang) * rz;
    const gy = getJerichoHeight(x, z);
    const tangentRot = -Math.atan2(Math.cos(ang) * rz, -Math.sin(ang) * rx);

    // Keep northern section around Rahab's house intact even after collapse! (Josh 6:22)
    const isRahabSection = x < -25 && z < -45;

    // Lower stone retaining wall (always remains anchored in glacis)
    batcher.add(group, createWorldScaledBoxGeometry(20, 9.5, 4.6, 5), x, gy - 0.5, z, mStone, tangentRot);

    if (!collapsed || isRahabSection) {
      // Intact upper mudbrick defensive wall
      batcher.add(group, createWorldScaledBoxGeometry(20, 9.8, 3.8, 5), x, gy + 8.6, z, mBrick, tangentRot);
    } else {
      // Collapsed mudbrick debris tumbling outward onto the glacis ramp!
      const ox = Math.cos(ang) * (rx + 9);
      const oz = Math.sin(ang) * (rz + 9);
      batcher.add(group, createWorldScaledBoxGeometry(17, 3.6, 7.5, 4), ox, getJerichoHeight(ox, oz) + 0.6, oz, mRubble, tangentRot);
      // Jagged broken stump atop retaining wall
      batcher.add(group, createWorldScaledBoxGeometry(14, 2.2, 3.6, 3), x, gy + 4.8, z, mBrick, tangentRot);
    }
  }

  // Rahab's house built into the northern wall + hanging scarlet cord! (Josh 2:15-18)
  const [rhx, rhy, rhz] = JERICHO_LANDMARKS.rahabHouse;
  batcher.add(group, createWorldScaledBoxGeometry(13, 10.5, 11, 4), rhx, rhy + 7.2, rhz, mBrick, -0.6);
  // Scarlet cord hanging visibly down the outer retaining wall (visible from overview & close-up!)
  batcher.add(group, createWorldScaledBoxGeometry(1.7, 17, 1.7, 1), rhx - 6.6, rhy + 2.5, rhz - 5.2, mScarlet);
  batcher.add(group, createWorldScaledBoxGeometry(1.5, 11, 1.5, 1), rhx + 6.4, rhy + 6.8, rhz + 4.8, mScarlet);

  // Inner tell mudbrick residences
  const rng = mulberry32(1400);
  for (let i = 0; i < 36; i += 1) {
    const a = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * 0.72;
    const hx = Math.cos(a) * 52 * rad;
    const hz = Math.sin(a) * 74 * rad;
    const hy = getJerichoHeight(hx, hz);
    const h = collapsed && i % 3 === 0 ? 2.4 : 4.2 + rng() * 2.5;
    batcher.add(group, createWorldScaledBoxGeometry(7 + rng() * 5, h, 7 + rng() * 5, 4), hx, hy + h * 0.45, hz, collapsed && i % 3 === 0 ? mRubble : mBrick, rng() * 0.5);
  }

  // Oasis Spring east of mound (later named "엘리사의 샘")
  const [spx, spy, spz] = JERICHO_LANDMARKS.spring;
  const springPool = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 1.2, 20), mWater);
  springPool.position.set(spx, spy - 0.1, spz);
  group.add(springPool);

  // Oasis Date Palms (InstancedMesh)
  const palmCount = 58;
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.52, 9.5, 6);
  const canopyGeo = new THREE.DodecahedronGeometry(3.8, 0);
  const mTrunk = new THREE.MeshStandardMaterial({ color: '#6b4c30', roughness: 0.94 });
  const mPalm = new THREE.MeshStandardMaterial({ color: '#3b662c', roughness: 0.86 });
  const trunks = new THREE.InstancedMesh(trunkGeo, mTrunk, palmCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, mPalm, palmCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < 180 && placed < palmCount; i += 1) {
    const tx = 85 + rng() * 220;
    const tz = -210 + rng() * 420;
    if (Math.hypot(tx - spx, tz - spz) < 20) continue;
    const ty = getJerichoHeight(tx, tz);
    const sc = 0.8 + rng() * 0.5;
    dummy.position.set(tx, ty + 4.4 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    dummy.position.set(tx, ty + 9.4 * sc, tz);
    dummy.scale.set(sc * 1.2, sc * 0.55, sc * 1.2);
    dummy.updateMatrix();
    canopies.setMatrixAt(placed, dummy.matrix);
    placed += 1;
  }
  trunks.count = placed;
  canopies.count = placed;
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  group.add(trunks);
  group.add(canopies);

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getJerichoHeight,
    eventLight: collapsed
      ? { position: [0, 62, 0], color: '#f59e0b', radius: 240, intensity: 1.4 }
      : null,
  };
}
