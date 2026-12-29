import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import {
  addClassicalPediment,
  addDetailedHouse,
  addDistantSilhouettes,
  addTreeGroves,
  createCampfirePoints,
} from '../shared/sharedEffects';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createFlutedColumnGeometry,
  createWorldScaledBoxGeometry,
} from '../shared/sharedGeometry';
import {
  createBiomeTerrainMaterial,
  createWaveWaterMaterial,
  type ShaderLightingUniforms,
} from '../shared/sharedShaders';
import {
  createMarbleTextureSet,
  createTerracottaTextureSet,
} from '../shared/sharedTextures';
import {
  EPHESUS_HALF_EXTENT,
  EPHESUS_LANDMARKS,
  EPHESUS_TERRAIN_EXTENT,
  getEphesusHeight,
} from './ephesusMath';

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

function buildEphesusTerrainGeo(segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  for (let iz = 0; iz < n; iz += 1) {
    const v = iz / segments;
    const z = -EPHESUS_HALF_EXTENT + v * EPHESUS_TERRAIN_EXTENT;
    for (let ix = 0; ix < n; ix += 1) {
      const u = ix / segments;
      const x = -EPHESUS_HALF_EXTENT + u * EPHESUS_TERRAIN_EXTENT;
      const idx = iz * n + ix;
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = getEphesusHeight(x, z);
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
 * M26 Upgraded Strict AD 55 Ephesus (Acts 19):
 *  - Great Theater w/ 2-tier colonnaded skene, radial aisles (klimakes), riot torch flames
 *  - 항구로 향하는 대로 (NOT AD 400 "Arcadian Way"!) flanked by urban shops & warehouses
 *  - 3 detailed Roman merchant ships moored along the Aegean harbor quay
 *  - Commercial Agora + Tyrannus Lecture Hall (`disputed`) + 44+ urban insulae
 *  - Dipteral pitched-pediment Temple of Artemis (2.1km compressed notice) + altar
 *  - Cypress & olive groves across Mount Pion!
 *  - Strictly EXCLUDES AD 117 Celsus Library, Domitian Temple, and Harbor Baths!
 */
export function buildEphesusWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  getRiotFocus: () => boolean,
): BuiltSceneWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();
  const calmUniform = { value: 0.08 };

  const segs = quality === 'cinematic' ? 180 : 128;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#9e8864',
    soilCool: '#695c44',
    cliffDark: '#5b5247',
    cliffLight: '#a69884',
    vegColor: '#445c2d',
    vegMinY: 5.0,
    vegStrength: 0.62,
    noiseScale: 0.005,
  });
  const terrainMesh = new THREE.Mesh(buildEphesusTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const waterGeo = new THREE.PlaneGeometry(600, 1440, 48, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = createWaveWaterMaterial(sharedUniforms, calmUniform, '#2f829a', '#0f3f63');
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(-485, 0, 0);
  group.add(waterMesh);

  const marbleTex = createMarbleTextureSet(2, 2);
  const roofTex = createTerracottaTextureSet(2, 2);
  const mMarble = new THREE.MeshStandardMaterial({ color: '#ede5d6', roughness: 0.5, metalness: 0.05, ...marbleTex });
  const mStone = new THREE.MeshStandardMaterial({ color: '#c4b8a2', roughness: 0.85, metalness: 0.02 });
  const mStoneDark = new THREE.MeshStandardMaterial({ color: '#8f8574', roughness: 0.92 });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#ad5a38', roughness: 0.8, ...roofTex });
  const mTimber = new THREE.MeshStandardMaterial({ color: '#6b492e', roughness: 0.84 });
  const mSail = new THREE.MeshStandardMaterial({ color: '#efe5d0', roughness: 0.9, side: THREE.DoubleSide });
  const mHouse = new THREE.MeshStandardMaterial({ color: '#dfd2bc', roughness: 0.88 });
  const mHouseWarm = new THREE.MeshStandardMaterial({ color: '#cdb898', roughness: 0.9 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1e1915', roughness: 0.96 });

  const [tx, , tz] = EPHESUS_LANDMARKS.theater;
  const baseY = 6.5;

  // 1. Great Theater carved into Mount Pion (2-tier skene + marble seating bowl!)
  batcher.add(group, createWorldScaledBoxGeometry(8.5, 19.5, 58, 8), tx - 28, baseY + 9.7, tz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(9.8, 1.4, 60, 8), tx - 28, baseY + 11.2, tz, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(10.2, 1.4, 60, 8), tx - 28, baseY + 20.0, tz, mRoof);
  // Three recessed arched skene doors
  for (const dz of [-14, 0, 14]) {
    batcher.add(group, createWorldScaledBoxGeometry(0.6, 5.2, 4.0, 2), tx - 32.3, baseY + 2.8, tz + dz, mDark);
  }
  const orch = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.9, 20, 1, false, 0, Math.PI), mMarble);
  orch.position.set(tx - 10, baseY + 0.3, tz);
  orch.receiveShadow = true;
  group.add(orch);

  for (let tier = 0; tier < 11; tier += 1) {
    const r = 18 + tier * 3.9;
    const seatH = baseY + 2.8 + tier * 3.4;
    const segCount = 13;
    for (let s = 0; s < segCount; s += 1) {
      const ang = -Math.PI * 0.48 + (s / (segCount - 1)) * Math.PI * 0.96;
      const sx = tx - 8 + Math.cos(ang) * r;
      const sz = tz + Math.sin(ang) * r;
      const topY = seatH;
      const colH = Math.max(5.5, topY - (baseY - 4));
      // Diazoma horizontal aisle band at tier 5
      const mat = tier === 5 ? mStoneDark : tier % 2 === 0 ? mMarble : mStone;
      batcher.add(group, createWorldScaledBoxGeometry(4.8, colH, (r * Math.PI) / segCount + 1.4, 4), sx, topY - colH * 0.5, sz, mat, -ang);
    }
  }

  // 2. 항구로 향하는 대로 + Harbor Gate + Entablatures
  batcher.add(group, createWorldScaledBoxGeometry(240, 1.0, 18, 12), -60, baseY + 0.25, 0, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(224, 1.2, 2.6, 10), -61, baseY + 7.2, -10.5, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(224, 1.2, 2.6, 10), -61, baseY + 7.2, 10.5, mMarble);
  // Monumental Harbor Gate framing west end of street
  batcher.add(group, createWorldScaledBoxGeometry(6.5, 13.5, 22, 6), -174, baseY + 6.5, 0, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(0.8, 7.6, 8.2, 3), -174, baseY + 3.8, 0, mDark);

  // Batch ALL fluted columns (Harbor Street + Temple of Artemis = ONE InstancedMesh!)
  const colPositions: Array<[number, number, number, number]> = [];
  for (let x = -170; x <= 48; x += 14) {
    colPositions.push([x, baseY + 0.5, -10.5, 0.45], [x, baseY + 0.5, 10.5, 0.45]);
  }

  // 3. Ancient Harbor Quay, Warehouses & 3 Detailed Roman Merchant Ships
  batcher.add(group, createWorldScaledBoxGeometry(24, 8.5, 195, 10), -188, 2.5, 0, mStone);
  for (const wz of [-62, 58]) {
    addDetailedHouse(group, batcher, -162, baseY, wz, 28, 34, 7.5, 0, mHouseWarm, mRoof, mStoneDark, mDark, { pitchedRoof: true });
  }
  const shipsGroup = new THREE.Group();
  const shipConfigs: Array<[number, number, number, number]> = [
    [-228, -28, 0.2, 1.0],
    [-242, 42, -0.35, 0.85],
    [-218, -86, 0.1, 0.72],
  ];
  shipConfigs.forEach(([sx, sz, rot, sc]) => {
    const sh = new THREE.Group();
    sh.add(new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 15.5), mTimber));
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.8, 4.2, 4), mTimber);
    bow.rotation.x = -Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.position.set(0, 0.1, -9.2);
    sh.add(bow);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 12.5, 8), mTimber);
    mast.position.set(0, 6.8, -0.5);
    sh.add(mast);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 6.4), mSail);
    sail.position.set(0, 7.6, -0.1);
    sh.add(sail);
    sh.position.set(sx, 1.2, sz);
    sh.rotation.y = rot;
    sh.scale.set(sc, sc, sc);
    shipsGroup.add(sh);
  });
  group.add(shipsGroup);

  // 4. Commercial Agora + Tyrannus Lecture Hall (`disputed`) — NO Celsus Library!
  const [ax, ay, az] = EPHESUS_LANDMARKS.agora;
  batcher.add(group, createWorldScaledBoxGeometry(78, 1.2, 78, 10), ax, ay + 0.4, az, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(78, 7.5, 7, 8), ax, ay + 4.0, az - 36, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(80, 1.2, 8.5, 8), ax, ay + 8.3, az - 36, mRoof);
  batcher.add(group, createWorldScaledBoxGeometry(78, 7.5, 7, 8), ax, ay + 4.0, az + 36, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(80, 1.2, 8.5, 8), ax, ay + 8.3, az + 36, mRoof);
  const [tyx, tyy, tyz] = EPHESUS_LANDMARKS.tyrannus;
  addDetailedHouse(group, batcher, tyx, tyy, tyz, 24, 15, 8.2, 0, mMarble, mRoof, mStone, mDark, { pitchedRoof: true });

  // 5. Dipteral Temple of Artemis facing WEST (-X) w/ true double column rows (distance-compressed from 2.1km!)
  const [rx, ry, rz] = EPHESUS_LANDMARKS.artemis;
  batcher.add(group, createWorldScaledBoxGeometry(106, 5.2, 64, 12), rx, ry + 1.0, rz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(62, 14.5, 34, 10), rx, ry + 10.5, rz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(98, 2.2, 58, 12), rx, ry + 18.8, rz, mMarble);
  addClassicalPediment(group, batcher, rx, ry + 19.9, rz, 58, 9.2, 100, mMarble, mRoof, Math.PI * 0.5);
  // Monumental Artemis courtyard altar west of front facade
  batcher.add(group, createWorldScaledBoxGeometry(12, 4.2, 16, 4), rx - 66, ry + 2.0, rz, mMarble);
  // Outer + inner dipteral colonnade rows (same InstancedMesh -> 0 extra draw calls!)
  for (const offset of [0, -7]) {
    for (let i = -2; i <= 2; i += 1) {
      const cz = rz + i * (11 + (offset === 0 ? 0 : -1.4));
      colPositions.push([rx - 46 - offset, ry + 3.6, cz, 1.0], [rx + 46 + offset, ry + 3.6, cz, 1.0]);
    }
    for (let j = -3; j <= 3; j += 1) {
      const cx = rx + j * (13 + (offset === 0 ? 0 : -1.6));
      colPositions.push([cx, ry + 3.6, rz - 26 - offset * 0.7, 1.0], [cx, ry + 3.6, rz + 26 + offset * 0.7, 1.0]);
    }
  }

  const colGeo = createFlutedColumnGeometry(0.9, 15.2, 8);
  const allCols = new THREE.InstancedMesh(colGeo, mMarble, colPositions.length);
  allCols.castShadow = true;
  const dummy = new THREE.Object3D();
  colPositions.forEach(([x, by, z, sc], i) => {
    dummy.position.set(x, by + (15.2 * sc) * 0.5, z);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    allCols.setMatrixAt(i, dummy.matrix);
  });
  allCols.instanceMatrix.needsUpdate = true;
  group.add(allCols);

  // 6. Dense Ephesian Urban Insulae & Shops lining Harbor Street & Agora (44+ buildings!)
  const rng = mulberry32(55);
  const placed: Array<[number, number]> = [];
  let hCount = 0;
  for (let tries = 0; tries < 400 && hCount < 44; tries += 1) {
    const hx = -150 + rng() * 215;
    const hz = -230 + rng() * 470;
    if (Math.abs(hz) < 28 && hx > -185 && hx < 65) continue; // Harbor Street clear
    if (Math.hypot(hx - tx, hz - tz) < 58) continue; // Theater clear
    if (Math.abs(hx - ax) < 54 && Math.abs(hz - az) < 52) continue; // Agora clear
    if (Math.hypot(hx - tyx, hz - tyz) < 24) continue;
    if (hx < -140 && Math.abs(hz) < 92) continue; // Harbor warehouses clear
    if (placed.some(([px, pz]) => Math.hypot(hx - px, hz - pz) < 21)) continue;
    placed.push([hx, hz]);
    addDetailedHouse(
      group,
      batcher,
      hx,
      getEphesusHeight(hx, hz),
      hz,
      12 + rng() * 8,
      10 + rng() * 7,
      5.2 + rng() * 4.2,
      (rng() - 0.5) * 0.3,
      hCount % 2 === 0 ? mHouse : mHouseWarm,
      mRoof,
      mStoneDark,
      mDark,
      { pitchedRoof: true, skirtDepth: 11 },
    );
    hCount += 1;
  }

  // Cypress & Olive groves clothing Mount Pion & surrounding slopes
  const cypressCoords: Array<[number, number, number]> = [];
  const oliveCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 240; i += 1) {
    const gx = -140 + rng() * 520;
    const gz = -380 + rng() * 760;
    if (gx < 130 && Math.abs(gz) < 200) continue;
    if (Math.hypot(gx - rx, gz - rz) < 75) continue;
    const sc = 0.8 + rng() * 0.65;
    if (i % 3 === 0 && cypressCoords.length < 44) cypressCoords.push([gx, gz, sc]);
    else if (oliveCoords.length < 68) oliveCoords.push([gx, gz, sc]);
  }
  addTreeGroves(group, oliveCoords, getEphesusHeight, 'olive');
  addTreeGroves(group, cypressCoords, getEphesusHeight, 'cypress');

  // Subtle riot crowd silhouettes & flickering torches in Theater when focus ON
  const riotActive = getRiotFocus();
  let torches: ReturnType<typeof createCampfirePoints> | null = null;
  if (riotActive) {
    const tPos: Array<[number, number, number]> = [
      [tx - 18, baseY + 1.6, tz - 10], [tx - 18, baseY + 1.6, tz], [tx - 18, baseY + 1.6, tz + 10],
      [tx - 8, baseY + 1.6, tz - 7], [tx - 8, baseY + 1.6, tz + 7],
    ];
    torches = createCampfirePoints(tPos, 1.15);
    group.add(torches.points);
    addDistantSilhouettes(
      group,
      [[tx - 14, tz - 6], [tx - 12, tz + 4], [tx - 8, tz - 2], [tx - 16, tz + 5], [tx - 18, tz]],
      () => baseY + 0.8,
      '#3a2e28',
    );
  }

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getEphesusHeight,
    eventLight: riotActive
      ? { position: [tx - 8, baseY + 34, tz], color: '#ff7043', radius: 240, intensity: 2.8 }
      : null,
    onFrame: (elapsedSec) => {
      torches?.update(elapsedSec);
      shipsGroup.children.forEach((sh, i) => {
        sh.position.y = 1.2 + Math.sin(elapsedSec * 1.3 + i * 1.8) * 0.25;
        sh.rotation.z = Math.sin(elapsedSec * 1.0 + i) * 0.03;
      });
    },
  };
}
