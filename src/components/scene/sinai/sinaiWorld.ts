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
 * Mount Sinai & Wilderness Tabernacle (Exodus 19, 25-40; Numbers 2).
 * - Red granite massif north of flat Er-Raha plain (`traditional`)
 * - Linen courtyard (100x50 cubits scaled ~48x24m), altar, laver, 4-layer tent
 * - Cutaway toggle revealing Menorah, Table of Showbread, Incense Altar, Ark!
 * - 12-tribe encampment (E Judah, S Reuben, W Ephraim, N Dan + inner Levites)
 * - Pillar of Cloud <-> Pillar of Fire driving `uEventLight*`
 */
export function buildSinaiWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  opts: SinaiWorldOptions,
): BuiltSceneWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 168 : 112;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#c69968',
    soilCool: '#966d4a',
    cliffDark: '#5d3027',
    cliffLight: '#a65c44',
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
  const mGateBlue = new THREE.MeshStandardMaterial({ color: '#2b5d8f', roughness: 0.88 });
  const mGatePurple = new THREE.MeshStandardMaterial({ color: '#6b3a72', roughness: 0.88 });
  const mGateScarlet = new THREE.MeshStandardMaterial({ color: '#9c2c2c', roughness: 0.88 });
  const mTentOuter = new THREE.MeshStandardMaterial({ color: '#5c4635', roughness: 0.95 });
  const mTentRed = new THREE.MeshStandardMaterial({ color: '#8f3126', roughness: 0.92 });
  const mGold = new THREE.MeshStandardMaterial({ color: '#e5b84b', roughness: 0.25, metalness: 0.88 });
  const mBronze = new THREE.MeshStandardMaterial({ color: '#9c6830', roughness: 0.36, metalness: 0.8 });
  const mCourtyardSand = new THREE.MeshStandardMaterial({ color: '#c4a478', roughness: 0.95 });
  const mGranite = new THREE.MeshStandardMaterial({ color: '#8c5342', roughness: 0.9, ...graniteTex });
  const mTribeTent = new THREE.MeshStandardMaterial({ color: '#785a40', roughness: 0.94 });
  const mLeviteTent = new THREE.MeshStandardMaterial({ color: '#b5a284', roughness: 0.92 });

  const [cx, cy, cz] = SINAI_LANDMARKS.tabernacle;
  const courtW = 48; // 100 cubits E-W
  const courtD = 24; // 50 cubits N-S
  const wallH = 2.6;

  // Sand courtyard pad on plain (keeps altar & laver clearly visible!)
  batcher.add(group, createWorldScaledBoxGeometry(courtW + 4, 1.2, courtD + 4, 10), cx, cy - 0.55, cz, mCourtyardSand);
  void mGranite;

  // Linen courtyard walls (East entrance at +X)
  batcher.add(group, createWorldScaledBoxGeometry(courtW, wallH, 0.35, 8), cx, cy + wallH * 0.5, cz - courtD * 0.5, mLinen);
  batcher.add(group, createWorldScaledBoxGeometry(courtW, wallH, 0.35, 8), cx, cy + wallH * 0.5, cz + courtD * 0.5, mLinen);
  batcher.add(group, createWorldScaledBoxGeometry(0.35, wallH, courtD, 8), cx - courtW * 0.5, cy + wallH * 0.5, cz, mLinen);
  batcher.add(group, createWorldScaledBoxGeometry(0.35, wallH, 7.2, 4), cx + courtW * 0.5, cy + wallH * 0.5, cz - 8.4, mLinen);
  batcher.add(group, createWorldScaledBoxGeometry(0.35, wallH, 7.2, 4), cx + courtW * 0.5, cy + wallH * 0.5, cz + 8.4, mLinen);
  // Blue, purple & scarlet woven entrance veil (Exod 27:16)
  batcher.add(group, createWorldScaledBoxGeometry(0.45, wallH, 3.0, 2), cx + courtW * 0.5, cy + wallH * 0.5, cz - 3.0, mGateBlue);
  batcher.add(group, createWorldScaledBoxGeometry(0.45, wallH, 3.0, 2), cx + courtW * 0.5, cy + wallH * 0.5, cz, mGatePurple);
  batcher.add(group, createWorldScaledBoxGeometry(0.45, wallH, 3.0, 2), cx + courtW * 0.5, cy + wallH * 0.5, cz + 3.0, mGateScarlet);

  // Bronze Altar (Exod 27:1-8)
  batcher.add(group, createWorldScaledBoxGeometry(2.8, 1.8, 2.8, 2), cx + 12, cy + 0.9, cz, mBronze);
  batcher.add(group, createWorldScaledBoxGeometry(0.35, 0.5, 0.35, 1), cx + 10.7, cy + 2.0, cz - 1.3, mBronze);
  batcher.add(group, createWorldScaledBoxGeometry(0.35, 0.5, 0.35, 1), cx + 13.3, cy + 2.0, cz - 1.3, mBronze);
  batcher.add(group, createWorldScaledBoxGeometry(0.35, 0.5, 0.35, 1), cx + 10.7, cy + 2.0, cz + 1.3, mBronze);
  batcher.add(group, createWorldScaledBoxGeometry(0.35, 0.5, 0.35, 1), cx + 13.3, cy + 2.0, cz + 1.3, mBronze);

  // Bronze Laver (Exod 30:18)
  const laver = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.8, 1.5, 12), mBronze);
  laver.position.set(cx + 4.5, cy + 0.8, cz);
  laver.castShadow = true;
  group.add(laver);

  // Tabernacle Tent (30x10x10 cubits ~= 15x5x5m at western side)
  const tx = cx - 9.5;
  const tw = 15;
  const td = 5.4;
  const th = 5.0;
  // Gold-overlaid acacia boards (south/west visible, north cutaway when toggle ON)
  batcher.add(group, createWorldScaledBoxGeometry(0.35, th, td, 3), tx - tw * 0.5, cy + th * 0.5, cz, mGold);
  batcher.add(group, createWorldScaledBoxGeometry(tw, th, 0.35, 4), tx, cy + th * 0.5, cz - td * 0.5, mGold);
  if (!opts.cutawayRoof) {
    batcher.add(group, createWorldScaledBoxGeometry(tw, th, 0.35, 4), tx, cy + th * 0.5, cz + td * 0.5, mGold);
    // 4-layer roof covering (inner ram-skin red rim + outer badger/goat dark hide)
    batcher.add(group, createWorldScaledBoxGeometry(tw + 0.6, 0.5, td + 0.8, 4), tx, cy + th + 0.25, cz, mTentRed);
    batcher.add(group, createWorldScaledBoxGeometry(tw + 1.2, 0.55, td + 1.4, 4), tx, cy + th + 0.72, cz, mTentOuter);
  } else {
    // Low cutaway frame so sacred interior furniture gleams clearly!
    batcher.add(group, createWorldScaledBoxGeometry(tw, 0.45, 0.35, 2), tx, cy + th - 0.1, cz + td * 0.5, mGold);
  }

  // Sacred Interior Furniture (always present — dramatically revealed in cutaway mode!)
  // Ark of the Covenant (Most Holy Place, west end)
  batcher.add(group, createWorldScaledBoxGeometry(1.4, 1.0, 2.0, 1), tx - 5.2, cy + 0.65, cz, mGold);
  batcher.add(group, createWorldScaledBoxGeometry(0.45, 0.75, 0.45, 1), tx - 5.2, cy + 1.5, cz - 0.55, mGold);
  batcher.add(group, createWorldScaledBoxGeometry(0.45, 0.75, 0.45, 1), tx - 5.2, cy + 1.5, cz + 0.55, mGold);
  // Veil divider between Holy & Most Holy Place
  batcher.add(group, createWorldScaledBoxGeometry(0.18, th - 0.4, td - 0.6, 1), tx - 2.6, cy + th * 0.48, cz, mGatePurple);
  // Golden Incense Altar
  batcher.add(group, createWorldScaledBoxGeometry(0.7, 1.2, 0.7, 1), tx - 1.2, cy + 0.6, cz, mGold);
  // Table of Showbread (North side)
  batcher.add(group, createWorldScaledBoxGeometry(1.5, 0.9, 0.9, 1), tx + 2.4, cy + 0.5, cz - 1.5, mGold);
  // Seven-branch Golden Menorah (South side)
  batcher.add(group, createWorldScaledBoxGeometry(0.32, 2.1, 1.8, 1), tx + 2.4, cy + 1.05, cz + 1.5, mGold);

  // Inner Levites ring & 12-Tribe Outer Encampment (Numbers 2: E Judah, S Reuben, W Ephraim, N Dan)
  const rng = mulberry32(1446);
  const addTentCluster = (ox: number, oz: number, count: number, spreadX: number, spreadZ: number, mat: THREE.Material) => {
    for (let i = 0; i < count; i += 1) {
      const rx = ox + (rng() - 0.5) * spreadX;
      const rz = oz + (rng() - 0.5) * spreadZ;
      const ry = getSinaiHeight(rx, rz);
      batcher.add(group, createWorldScaledBoxGeometry(4.5, 2.4, 3.6, 2), rx, ry + 0.9, rz, mat, (rng() - 0.5) * 0.4);
    }
  };
  // Inner Levites (Moses/Aaron E, Kohath S, Gershon W, Merari N)
  addTentCluster(cx + 42, cz, 8, 14, 34, mLeviteTent);
  addTentCluster(cx, cz + 28, 8, 36, 12, mLeviteTent);
  addTentCluster(cx - 42, cz, 8, 14, 34, mLeviteTent);
  addTentCluster(cx, cz - 28, 8, 36, 12, mLeviteTent);
  // Outer 12-Tribe Standards (E Judah, S Reuben, W Ephraim, N Dan)
  addTentCluster(cx + 96, cz, 22, 46, 110, mTribeTent);
  addTentCluster(cx, cz + 78, 22, 115, 42, mTribeTent);
  addTentCluster(cx - 96, cz, 22, 46, 110, mTribeTent);
  addTentCluster(cx, cz - 78, 22, 115, 42, mTribeTent);

  // Pillar of Cloud (Day) / Pillar of Fire (Night) rising above the Most Holy Place!
  // Soft outer translucency so sacred interior furniture stays crisp in cutaway mode.
  const pillarMat = new THREE.MeshBasicMaterial({
    color: opts.firePillar ? '#ff8b2b' : '#e8edf2',
    transparent: true,
    opacity: opts.firePillar ? 0.34 : 0.48,
    depthWrite: false,
  });
  const pillarGeo = new THREE.CylinderGeometry(3.2, 6.4, 195, 16, 1, true);
  const pillar = new THREE.Mesh(pillarGeo, pillarMat);
  pillar.position.set(tx - 5.2, cy + (opts.cutawayRoof ? 105 : 98), cz);
  group.add(pillar);

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getSinaiHeight,
    eventLight: opts.firePillar
      ? { position: [tx - 4.2, cy + 52, cz], color: '#ff882e', radius: 340, intensity: 2.8 }
      : null,
    onFrame: (elapsedSec) => {
      pillar.rotation.y = elapsedSec * 0.18;
      const pulse = opts.firePillar ? 0.92 + 0.08 * Math.sin(elapsedSec * 5.0) : 1.0;
      pillar.scale.set(pulse, 1, pulse);
    },
  };
}
