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
 * BC 6–4 Bethlehem (Luke 2, Micah 5:2):
 *  - Limestone hillside village + agricultural stone terraces
 *  - Rock-cut cave manger (`traditional`, strictly NO Church of the Nativity!)
 *  - Shepherds' Field with watchtower & grazing sheep flock
 *  - Toggle: 성탄의 밤 별빛 & 천사 영광 (`uEventLight*` + bright Bethlehem star!)
 */
export function buildBethlehemWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  starNight: boolean,
): BuiltSceneWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 160 : 112;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#b8a27c',
    soilCool: '#8c7a58',
    cliffDark: '#6b604e',
    cliffLight: '#bfb39a',
    vegColor: '#56693a',
    vegMinY: 14,
    vegStrength: 0.45,
    noiseScale: 0.006,
  });
  const terrainMesh = new THREE.Mesh(buildBethlehemTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const mStone = new THREE.MeshStandardMaterial({ color: '#d4c8b0', roughness: 0.9 });
  const mStoneDark = new THREE.MeshStandardMaterial({ color: '#a89b84', roughness: 0.94 });
  const mWood = new THREE.MeshStandardMaterial({ color: '#6b4a2f', roughness: 0.88 });
  const mCaveDark = new THREE.MeshStandardMaterial({ color: '#1c1814', roughness: 0.98 });
  const mSheep = new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 0.95 });

  // Small 1st-century Judean hillside village (32 homes — NO Church of Nativity!)
  const rng = mulberry32(4);
  for (let i = 0; i < 32; i += 1) {
    const hx = -165 + rng() * 135;
    const hz = -95 + rng() * 190;
    const hy = getBethlehemHeight(hx, hz);
    const w = 7 + rng() * 6;
    const d = 7 + rng() * 5;
    const h = 4.0 + rng() * 3.2;
    batcher.add(group, createWorldScaledBoxGeometry(w, h + 10, d, 5), hx, hy + (h - 10) * 0.5, hz, rng() > 0.3 ? mStone : mStoneDark, (rng() - 0.5) * 0.35);
  }

  // Rock-cut cave manger shelter (`traditional` hillside animal cave)
  const [mx, my, mz] = BETHLEHEM_LANDMARKS.caveManger;
  batcher.add(group, createWorldScaledBoxGeometry(16, 12, 13, 5), mx, my + 1.5, mz, mStoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(7.2, 5.2, 2.4, 3), mx + 7.2, my + 0.8, mz, mCaveDark);
  // Stone/wooden manger trough inside threshold
  batcher.add(group, createWorldScaledBoxGeometry(1.8, 0.9, 1.1, 1), mx + 9.4, my - 0.6, mz, mWood);

  // Limestone agricultural terrace retaining walls following the curved hillside (zero floating ends!)
  for (let tier = 0; tier < 4; tier += 1) {
    const tx = 18 + tier * 24;
    for (let z = -76; z <= 96; z += 19) {
      const segY = getBethlehemHeight(tx, z);
      batcher.add(group, createWorldScaledBoxGeometry(2.0, 9.5, 20.5, 3), tx, segY - 3.2, z, mStoneDark);
    }
  }

  // Shepherds' Field watchtower & flock (Migdal Eder tradition, Luke 2:8)
  const [sx, sy, sz] = BETHLEHEM_LANDMARKS.shepherdsField;
  batcher.add(group, createWorldScaledBoxGeometry(6.8, 12, 6.8, 4), sx + 22, sy + 4.5, sz - 18, mStoneDark);
  batcher.add(group, createWorldScaledBoxGeometry(22, 2.2, 1.2, 5), sx, sy + 0.8, sz + 14, mStoneDark);
  for (let i = 0; i < 18; i += 1) {
    const fx = sx - 18 + rng() * 36;
    const fz = sz - 12 + rng() * 24;
    const fy = getBethlehemHeight(fx, fz);
    batcher.add(group, createWorldScaledBoxGeometry(1.3, 0.95, 2.0, 1), fx, fy + 0.55, fz, mSheep, rng() * Math.PI);
  }

  // Glowing Star of Bethlehem & soft golden beam over the cave manger when toggle ON
  let starMesh: THREE.Mesh | null = null;
  let beamMesh: THREE.Mesh | null = null;
  if (starNight) {
    const starMat = new THREE.MeshBasicMaterial({ color: '#fff7d6' });
    starMesh = new THREE.Mesh(new THREE.OctahedronGeometry(5.5, 0), starMat);
    starMesh.position.set(mx + 6, my + 128, mz);
    group.add(starMesh);

    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffe59c',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 14, 128, 14, 1, true), beamMat);
    beamMesh.position.set(mx + 6, my + 64, mz);
    group.add(beamMesh);
  }

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getBethlehemHeight,
    eventLight: starNight
      ? { position: [mx + 12, my + 32, mz], color: '#ffdfa0', radius: 260, intensity: 2.4 }
      : null,
    onFrame: (elapsedSec) => {
      if (starMesh) {
        starMesh.rotation.y = elapsedSec * 0.7;
        const p = 0.9 + 0.14 * Math.sin(elapsedSec * 3.0);
        starMesh.scale.set(p, p, p);
      }
    },
  };
}
