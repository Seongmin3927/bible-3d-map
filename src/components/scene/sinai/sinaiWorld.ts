import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import {
  addDistantSilhouettes,
  addPitchedTent,
  createCampfirePoints,
  createVolumetricPillar,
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
import {
  createFabricTextureSet,
  createGraniteTextureSet,
} from '../shared/sharedTextures';
import {
  SINAI_HALF_EXTENT,
  SINAI_LANDMARKS,
  SINAI_TERRAIN_EXTENT,
  getSinaiHeight,
} from './sinaiMath';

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

function buildSinaiTerrainGeo(segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  for (let iz = 0; iz < n; iz += 1) {
    const v = iz / segments;
    const z = -SINAI_HALF_EXTENT + v * SINAI_TERRAIN_EXTENT;
    for (let ix = 0; ix < n; ix += 1) {
      const u = ix / segments;
      const x = -SINAI_HALF_EXTENT + u * SINAI_TERRAIN_EXTENT;
      const idx = iz * n + ix;
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = getSinaiHeight(x, z);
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

export interface SinaiWorldOptions {
  cutawayRoof: boolean;
  firePillar: boolean;
}

/**
 * M26 Upgraded Mount Sinai & Wilderness Tabernacle (Exodus 19, 25-40; Numbers 2):
 *  - Red granite massif + flat Er-Raha plain (`traditional`)
 *  - 60-pillar linen courtyard w/ silver capitals & woven blue/purple/scarlet east gate
 *  - Horned bronze altar w/ flickering GPU fire, ornate laver, winged Cherubim Ark,
 *    lit 7-branch Menorah, Showbread, Incense Altar
 *  - 120 pitched ridge-pole Bedouin goat-hair tents + 4 tribal standard banners + campfires
 *  - Swirling volumetric GPU Cloud / Fire Pillar shader!
 */
export function buildSinaiWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  opts: SinaiWorldOptions,
): BuiltSceneWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 180 : 128;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#c69968',
    soilCool: '#966d4a',
    cliffDark: '#5d3027',
    cliffLight: '#ad5e45',
    vegColor: '#7a6c45',
    vegMinY: 999,
    vegStrength: 0.0,
    noiseScale: 0.0045,
  });
  const terrainMesh = new THREE.Mesh(buildSinaiTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const linenTex = createFabricTextureSet([235, 226, 205], 6, 2);
  const graniteTex = createGraniteTextureSet(2, 2);
  const mLinen = new THREE.MeshStandardMaterial({ color: '#ece2cc', roughness: 0.92, ...linenTex });
  const mCourtyardSand = new THREE.MeshStandardMaterial({ color: '#c4a478', roughness: 0.95 });
  const mGateBlue = new THREE.MeshStandardMaterial({ color: '#2b5d8f', roughness: 0.88 });
  const mGatePurple = new THREE.MeshStandardMaterial({ color: '#6b3a72', roughness: 0.88 });
  const mGateScarlet = new THREE.MeshStandardMaterial({ color: '#9c2c2c', roughness: 0.88 });
  const mTentOuter = new THREE.MeshStandardMaterial({ color: '#4d3c2f', roughness: 0.96 });
  const mTentRed = new THREE.MeshStandardMaterial({ color: '#8f3126', roughness: 0.92 });
  const mGold = new THREE.MeshStandardMaterial({ color: '#e5b84b', roughness: 0.24, metalness: 0.88 });
  const mSilver = new THREE.MeshStandardMaterial({ color: '#d8dee6', roughness: 0.28, metalness: 0.85 });
  const mBronze = new THREE.MeshStandardMaterial({ color: '#9c6830', roughness: 0.36, metalness: 0.8 });
  const mWood = new THREE.MeshStandardMaterial({ color: '#5c3c22', roughness: 0.9 });
  const mTribeTent = new THREE.MeshStandardMaterial({ color: '#664b35', roughness: 0.95 });
  const mLeviteTent = new THREE.MeshStandardMaterial({ color: '#baa88c', roughness: 0.92 });
  const mGranite = new THREE.MeshStandardMaterial({ color: '#8c5342', roughness: 0.92, ...graniteTex });
  const mBannerJudah = new THREE.MeshStandardMaterial({ color: '#2c5aa0', roughness: 0.86 });
  const mBannerReuben = new THREE.MeshStandardMaterial({ color: '#a8342b', roughness: 0.86 });
  const mBannerEphraim = new THREE.MeshStandardMaterial({ color: '#c4932f', roughness: 0.86 });
  const mBannerDan = new THREE.MeshStandardMaterial({ color: '#397349', roughness: 0.86 });

  const [cx, cy, cz] = SINAI_LANDMARKS.tabernacle;
  const courtW = 48;
  const courtD = 24;
  const wallH = 2.6;

  // Warm compacted desert sand courtyard pad + outer granite boundary stones
  batcher.add(group, createWorldScaledBoxGeometry(courtW + 4, 1.2, courtD + 4, 10), cx, cy - 0.55, cz, mCourtyardSand);

  // Linen courtyard walls
  batcher.add(group, createWorldScaledBoxGeometry(courtW, wallH, 0.35, 8), cx, cy + wallH * 0.5, cz - courtD * 0.5, mLinen);
  batcher.add(group, createWorldScaledBoxGeometry(courtW, wallH, 0.35, 8), cx, cy + wallH * 0.5, cz + courtD * 0.5, mLinen);
  batcher.add(group, createWorldScaledBoxGeometry(0.35, wallH, courtD, 8), cx - courtW * 0.5, cy + wallH * 0.5, cz, mLinen);
  batcher.add(group, createWorldScaledBoxGeometry(0.35, wallH, 7.2, 4), cx + courtW * 0.5, cy + wallH * 0.5, cz - 8.4, mLinen);
  batcher.add(group, createWorldScaledBoxGeometry(0.35, wallH, 7.2, 4), cx + courtW * 0.5, cy + wallH * 0.5, cz + 8.4, mLinen);
  // Blue, purple & scarlet woven entrance veil (Exod 27:16)
  batcher.add(group, createWorldScaledBoxGeometry(0.45, wallH, 3.0, 2), cx + courtW * 0.5, cy + wallH * 0.5, cz - 3.0, mGateBlue);
  batcher.add(group, createWorldScaledBoxGeometry(0.45, wallH, 3.0, 2), cx + courtW * 0.5, cy + wallH * 0.5, cz, mGatePurple);
  batcher.add(group, createWorldScaledBoxGeometry(0.45, wallH, 3.0, 2), cx + courtW * 0.5, cy + wallH * 0.5, cz + 3.0, mGateScarlet);

  // 60 Courtyard pillars w/ silver capitals (InstancedMesh — 2 draw calls!)
  const pillarCoords: Array<[number, number]> = [];
  for (let i = 0; i <= 20; i += 1) {
    const px = cx - courtW * 0.5 + (i / 20) * courtW;
    pillarCoords.push([px, cz - courtD * 0.5], [px, cz + courtD * 0.5]);
  }
  for (let j = 1; j < 10; j += 1) {
    const pz = cz - courtD * 0.5 + (j / 10) * courtD;
    pillarCoords.push([cx - courtW * 0.5, pz], [cx + courtW * 0.5, pz]);
  }
  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.13, wallH + 0.35, 6), mBronze, pillarCoords.length);
  const capInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.19, 0.19, 0.24, 6), mSilver, pillarCoords.length);
  const dummy = new THREE.Object3D();
  pillarCoords.forEach(([px, pz], i) => {
    dummy.position.set(px, cy + (wallH + 0.35) * 0.5, pz);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(px, cy + wallH + 0.32, pz);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  capInst.instanceMatrix.needsUpdate = true;
  group.add(poleInst, capInst);

  // Horned Bronze Altar + Laver
  batcher.add(group, createWorldScaledBoxGeometry(3.4, 0.5, 3.4, 2), cx + 12, cy + 0.25, cz, mBronze);
  batcher.add(group, createWorldScaledBoxGeometry(2.8, 1.8, 2.8, 2), cx + 12, cy + 1.25, cz, mBronze);
  for (const hx of [-1.25, 1.25]) {
    for (const hz of [-1.25, 1.25]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.32, 0.58, 0.32, 1), cx + 12 + hx, cy + 2.35, cz + hz, mBronze);
    }
  }
  const laver = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.78, 1.6, 14), mBronze);
  laver.position.set(cx + 4.5, cy + 0.8, cz);
  laver.castShadow = true;
  group.add(laver);

  // Tabernacle Tent (30x10x10 cubits)
  const tx = cx - 9.5;
  const tw = 15;
  const td = 5.4;
  const th = 5.0;
  batcher.add(group, createWorldScaledBoxGeometry(0.35, th, td, 3), tx - tw * 0.5, cy + th * 0.5, cz, mGold);
  batcher.add(group, createWorldScaledBoxGeometry(tw, th, 0.35, 4), tx, cy + th * 0.5, cz - td * 0.5, mGold);
  if (!opts.cutawayRoof) {
    batcher.add(group, createWorldScaledBoxGeometry(tw, th, 0.35, 4), tx, cy + th * 0.5, cz + td * 0.5, mGold);
    batcher.add(group, createWorldScaledBoxGeometry(tw + 0.6, 0.48, td + 0.8, 4), tx, cy + th + 0.25, cz, mTentRed);
    batcher.add(group, createWorldScaledBoxGeometry(tw + 1.3, 0.55, td + 1.5, 4), tx, cy + th + 0.72, cz, mTentOuter);
  } else {
    batcher.add(group, createWorldScaledBoxGeometry(tw, 0.45, 0.35, 2), tx, cy + th - 0.1, cz + td * 0.5, mGold);
  }

  // Ark of the Covenant w/ Winged Cherubim + Veil + Incense Altar + Table + 7-Branch Menorah
  batcher.add(group, createWorldScaledBoxGeometry(1.4, 1.0, 2.1, 1), tx - 5.2, cy + 0.65, cz, mGold);
  for (const s of [-0.58, 0.58]) {
    batcher.add(group, createWorldScaledBoxGeometry(0.35, 0.75, 0.35, 1), tx - 5.2, cy + 1.48, cz + s, mGold);
    batcher.add(group, createWorldScaledBoxGeometry(0.18, 0.42, 0.9, 1), tx - 5.2, cy + 1.72, cz + s * 0.45, mGold);
  }
  batcher.add(group, createWorldScaledBoxGeometry(0.18, th - 0.4, td - 0.6, 1), tx - 2.6, cy + th * 0.48, cz, mGatePurple);
  batcher.add(group, createWorldScaledBoxGeometry(0.7, 1.25, 0.7, 1), tx - 1.2, cy + 0.62, cz, mGold);
  batcher.add(group, createWorldScaledBoxGeometry(1.5, 0.9, 0.9, 1), tx + 2.4, cy + 0.5, cz - 1.5, mGold);
  // 7-branch Golden Menorah
  batcher.add(group, createWorldScaledBoxGeometry(0.28, 2.1, 0.28, 1), tx + 2.4, cy + 1.05, cz + 1.5, mGold);
  for (let b = -3; b <= 3; b += 1) {
    if (b === 0) continue;
    batcher.add(group, createWorldScaledBoxGeometry(0.14, 1.15, 0.14, 1), tx + 2.4, cy + 1.45, cz + 1.5 + b * 0.28, mGold);
  }

  // Scattered granite boulders around Mt. Sinai foothills
  const rng = mulberry32(1446);
  for (let i = 0; i < 24; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 135 + rng() * 140;
    const bx = Math.cos(a) * r;
    const bz = 120 + Math.sin(a) * r * 0.75 - (Math.sin(a) < 0 ? 45 : 0);
    batcher.add(group, createWorldScaledBoxGeometry(4 + rng() * 6, 6 + rng() * 4, 4 + rng() * 5, 4), bx, getSinaiHeight(bx, bz) - 1.2, bz, mGranite, rng() * 1.5);
  }

  // PITCHED RIDGE-POLE BEDOUIN TENTS (Levites inner + 12 tribes outer + Tribal Banners + Campfires!)
  const fireCenters: Array<[number, number, number]> = [[cx + 12, cy + 2.2, cz]];
  if (opts.cutawayRoof) {
    fireCenters.push([tx + 2.4, cy + 2.15, cz + 1.5]); // lit Menorah glow!
  }
  const addCamp = (ox: number, oz: number, count: number, spreadX: number, spreadZ: number, mat: THREE.Material, bannerMat?: THREE.Material) => {
    for (let i = 0; i < count; i += 1) {
      const rx = ox + (rng() - 0.5) * spreadX;
      const rz = oz + (rng() - 0.5) * spreadZ;
      const ry = getSinaiHeight(rx, rz);
      addPitchedTent(group, batcher, rx, ry, rz, 4.6, 5.4, 2.7, (rng() - 0.5) * 0.5, mat, mWood);
      if (i % 5 === 0) fireCenters.push([rx + 2.8, ry + 0.2, rz + 2.2]);
    }
    if (bannerMat) {
      const by = getSinaiHeight(ox, oz);
      batcher.add(group, createWorldScaledBoxGeometry(0.28, 12.5, 0.28, 1), ox, by + 6.2, oz, mWood);
      batcher.add(group, createWorldScaledBoxGeometry(0.18, 3.2, 4.6, 2), ox, by + 10.6, oz + 2.3, bannerMat);
    }
  };
  addCamp(cx + 42, cz, 8, 14, 34, mLeviteTent);
  addCamp(cx, cz + 28, 8, 36, 12, mLeviteTent);
  addCamp(cx - 42, cz, 8, 14, 34, mLeviteTent);
  addCamp(cx, cz - 28, 8, 36, 12, mLeviteTent);

  addCamp(cx + 98, cz, 22, 48, 110, mTribeTent, mBannerJudah);
  addCamp(cx, cz + 80, 22, 115, 44, mTribeTent, mBannerReuben);
  addCamp(cx - 98, cz, 22, 48, 110, mTribeTent, mBannerEphraim);
  addCamp(cx, cz - 80, 22, 115, 44, mTribeTent, mBannerDan);

  // Subtle distant priest & Israelite silhouettes
  addDistantSilhouettes(group, [[cx + 18, cz + 3], [cx + 8, cz - 2], [cx + 30, cz]], getSinaiHeight, '#dfd6c2');

  // Flickering altar + 12-tribe campfires
  const fires = createCampfirePoints(fireCenters, 0.9);
  group.add(fires.points);

  // Swirling volumetric GPU Cloud / Fire Pillar (zero hard cylinder edges!)
  const pillar = createVolumetricPillar(205, 5.2, 10.5, opts.firePillar);
  pillar.mesh.position.set(tx - 5.2, cy + (opts.cutawayRoof ? 108 : 102), cz);
  group.add(pillar.mesh);

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getSinaiHeight,
    eventLight: opts.firePillar
      ? { position: [tx - 5.2, cy + 52, cz], color: '#ff882e', radius: 360, intensity: 2.9 }
      : { position: [cx + 12, cy + 6, cz], color: '#ffaa44', radius: 58, intensity: 0.9 },
    onFrame: (elapsedSec) => {
      pillar.update(elapsedSec);
      fires.update(elapsedSec);
    },
  };
}
