import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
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
 * Mount Carmel — Elijah vs Prophets of Baal (1 Kings 18).
 * - Muhraka (~480m `traditional`) cliff overlooking Mediterranean Sea & Jezreel Valley
 * - Elijah's 12-stone altar & water trench vs Baal's stone altar
 * - Toggle: 하늘의 불 & 바다 구름 (`uEventLight*` + rising western cloud!)
 */
export function buildCarmelWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  fireFromHeaven: boolean,
): BuiltSceneWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();
  const calmUniform = { value: fireFromHeaven ? 0.35 : 0.08 };

  const segs = quality === 'cinematic' ? 168 : 112;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#8b7b56',
    soilCool: '#5e563c',
    cliffDark: '#4f4a40',
    cliffLight: '#8c8370',
    vegColor: '#364d24',
    vegMinY: 8.0,
    vegStrength: 0.72,
    noiseScale: 0.006,
  });
  const terrainMesh = new THREE.Mesh(buildCarmelTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Mediterranean Sea (west)
  const seaGeo = new THREE.PlaneGeometry(520, 1440, 48, 64);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = createWaveWaterMaterial(sharedUniforms, calmUniform, '#2b7c9c', '#0b3456');
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.set(-555, 0, 0);
  group.add(seaMesh);

  // Kishon Brook ribbon (east valley floor)
  const mWater = new THREE.MeshStandardMaterial({ color: '#3b8299', roughness: 0.25, metalness: 0.15 });
  for (let z = -340; z <= 340; z += 42) {
    const kx = 330 + Math.sin(z * 0.008) * 55;
    batcher.add(group, createWorldScaledBoxGeometry(16, 1.4, 46, 4), kx, getCarmelHeight(kx, z) + 1.8, z, mWater);
  }

  const mStone = new THREE.MeshStandardMaterial({ color: '#b8aa90', roughness: 0.9 });
  const mBaalStone = new THREE.MeshStandardMaterial({ color: '#6b6258', roughness: 0.92 });
  const mWood = new THREE.MeshStandardMaterial({ color: '#634328', roughness: 0.88 });
  const mTrench = new THREE.MeshStandardMaterial({ color: '#266882', roughness: 0.18, metalness: 0.2 });

  // Elijah's 12-stone altar & surrounding water trench (1 Kgs 18:31-35)
  const [ex, ey, ez] = CARMEL_LANDMARKS.elijahAltar;
  for (let i = 0; i < 12; i += 1) {
    const ang = (i / 12) * Math.PI * 2;
    const rad = 2.6;
    batcher.add(group, createWorldScaledBoxGeometry(1.5, 2.2, 1.4, 1), ex + Math.cos(ang) * rad, ey + 1.1, ez + Math.sin(ang) * rad, mStone, -ang);
  }
  // Core rock & altar firewood
  batcher.add(group, createWorldScaledBoxGeometry(4.2, 2.4, 4.2, 2), ex, ey + 1.2, ez, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(3.2, 0.7, 1.2, 1), ex, ey + 2.75, ez - 0.5, mWood, 0.3);
  batcher.add(group, createWorldScaledBoxGeometry(3.2, 0.7, 1.2, 1), ex, ey + 2.75, ez + 0.5, mWood, -0.35);
  // Water-filled trench encircling Elijah's altar
  const trench = new THREE.Mesh(new THREE.RingGeometry(4.8, 6.2, 24), mTrench);
  trench.rotation.x = -Math.PI / 2;
  trench.position.set(ex, ey + 0.22, ez);
  group.add(trench);

  // Baal altar (opposite side of Muhraka plateau, cold & silent!)
  const [bx, by, bz] = CARMEL_LANDMARKS.baalAltar;
  batcher.add(group, createWorldScaledBoxGeometry(6.8, 2.6, 5.4, 3), bx, by + 1.3, bz, mBaalStone);
  batcher.add(group, createWorldScaledBoxGeometry(4.4, 0.8, 2.8, 2), bx, by + 3.0, bz, mWood);

  // Lush evergreen Carmel oak & olive trees (InstancedMesh)
  const rng = mulberry32(850);
  const treeCount = 72;
  const trunkGeo = new THREE.CylinderGeometry(0.4, 0.55, 5, 6);
  const canopyGeo = new THREE.DodecahedronGeometry(4.2, 1);
  const mTrunk = new THREE.MeshStandardMaterial({ color: '#543c27', roughness: 0.94 });
  const mLeaf = new THREE.MeshStandardMaterial({ color: '#395228', roughness: 0.86 });
  const trunks = new THREE.InstancedMesh(trunkGeo, mTrunk, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, mLeaf, treeCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < 200 && placed < treeCount; i += 1) {
    const tx = -220 + rng() * 440;
    const tz = -320 + rng() * 640;
    const ty = getCarmelHeight(tx, tz);
    if (ty < 16 || Math.hypot(tx, tz) < 55) continue;
    const sc = 0.85 + rng() * 0.6;
    dummy.position.set(tx, ty + 2.2 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    dummy.position.set(tx, ty + 5.8 * sc, tz);
    dummy.scale.set(sc * 1.25, sc * 0.82, sc * 1.1);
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

  // Fire from heaven & hand-sized cloud rising over the Mediterranean Sea!
  let fireColumn: THREE.Mesh | null = null;
  let seaCloud: THREE.Mesh | null = null;
  if (fireFromHeaven) {
    const fireMat = new THREE.MeshBasicMaterial({
      color: '#ff9633',
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    fireColumn = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 5.8, 220, 14, 1, true), fireMat);
    fireColumn.position.set(ex, ey + 112, ez);
    group.add(fireColumn);

    const cloudMat = new THREE.MeshStandardMaterial({ color: '#d0d7e0', roughness: 0.96, transparent: true, opacity: 0.88 });
    seaCloud = new THREE.Mesh(new THREE.DodecahedronGeometry(34, 1), cloudMat);
    seaCloud.scale.set(1.6, 0.72, 1.2);
    seaCloud.position.set(-450, 92, -30);
    group.add(seaCloud);
  }

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getCarmelHeight,
    eventLight: fireFromHeaven
      ? { position: [ex, ey + 28, ez], color: '#ff8a24', radius: 220, intensity: 3.1 }
      : null,
    onFrame: (elapsedSec) => {
      if (fireColumn) {
        const s = 0.9 + 0.1 * Math.sin(elapsedSec * 9.0);
        fireColumn.scale.set(s, 1, s);
      }
      if (seaCloud) {
        seaCloud.position.y = 92 + Math.sin(elapsedSec * 0.6) * 8;
        seaCloud.position.x = -450 + Math.sin(elapsedSec * 0.25) * 18;
      }
    },
  };
}
