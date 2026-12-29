import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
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
import { createMarbleTextureSet, createTerracottaTextureSet } from '../shared/sharedTextures';
import {
  EPHESUS_HALF_EXTENT,
  EPHESUS_LANDMARKS,
  EPHESUS_TERRAIN_EXTENT,
  getEphesusHeight,
} from './ephesusMath';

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
 * Strict AD 55 Ephesus (Acts 19):
 *  - Mount Pion & Great Theater (tiered semicircular seating, noting later ~25k expansion)
 *  - 항구로 향하는 대로 (NOT AD 400 "Arcadian Way"!) + ancient harbor quay & Roman ship
 *  - Commercial Agora & Tyrannus lecture-hall quarter (`disputed`)
 *  - Temple of Artemis (distance-compressed from 2.1km with explicit notice!)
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

  const segs = quality === 'cinematic' ? 168 : 112;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#9e8864',
    soilCool: '#6c5f47',
    cliffDark: '#5b5247',
    cliffLight: '#9e9280',
    vegColor: '#486030',
    vegMinY: 5.0,
    vegStrength: 0.55,
    noiseScale: 0.005,
  });
  const terrainMesh = new THREE.Mesh(buildEphesusTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Ancient Aegean Harbor water (west side)
  const waterGeo = new THREE.PlaneGeometry(600, 1440, 48, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = createWaveWaterMaterial(sharedUniforms, calmUniform, '#2f829a', '#0f3f63');
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(-485, 0, 0);
  group.add(waterMesh);

  const marbleTex = createMarbleTextureSet(2, 2);
  const roofTex = createTerracottaTextureSet(2, 2);
  const mMarble = new THREE.MeshStandardMaterial({ color: '#e6ded0', roughness: 0.55, metalness: 0.05, ...marbleTex });
  const mStone = new THREE.MeshStandardMaterial({ color: '#c4b8a2', roughness: 0.85, metalness: 0.02 });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#a85a3a', roughness: 0.82, ...roofTex });
  const mTimber = new THREE.MeshStandardMaterial({ color: '#6b492e', roughness: 0.84 });
  const mSail = new THREE.MeshStandardMaterial({ color: '#ece3cf', roughness: 0.9, side: THREE.DoubleSide });

  // 1. Great Theater carved into Mount Pion (west-facing, semicircular stepped cavea)
  const [tx, , tz] = EPHESUS_LANDMARKS.theater;
  const baseY = 6.5;
  // Scene building (skene) on western side facing the harbor
  batcher.add(group, createWorldScaledBoxGeometry(8.5, 16.5, 58, 8), tx - 28, baseY + 8.2, tz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(9.5, 1.2, 60, 8), tx - 28, baseY + 17.0, tz, mStone);
  // Orchestra semicircle floor
  const orch = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.9, 20, 1, false, Math.PI * 0.5, Math.PI), mMarble);
  orch.rotation.y = Math.PI;
  orch.position.set(tx - 10, baseY + 0.3, tz);
  orch.receiveShadow = true;
  group.add(orch);
  // Tiered semicircular cavea rows climbing up Mount Pion (seated cleanly ABOVE terrain!)
  for (let tier = 0; tier < 11; tier += 1) {
    const r = 18 + tier * 3.9;
    const seatH = baseY + 2.8 + tier * 3.4;
    const segCount = 13;
    for (let s = 0; s < segCount; s += 1) {
      const ang = -Math.PI * 0.48 + (s / (segCount - 1)) * Math.PI * 0.96;
      const sx = tx - 8 + Math.cos(ang) * r;
      const sz = tz + Math.sin(ang) * r;
      const topY = Math.max(seatH, getEphesusHeight(sx, sz) + 3.2);
      const colH = Math.max(5.5, topY - (baseY - 2));
      batcher.add(
        group,
        createWorldScaledBoxGeometry(4.8, colH, (r * Math.PI) / segCount + 1.4, 4),
        sx,
        topY - colH * 0.5,
        sz,
        tier % 2 === 0 ? mMarble : mStone,
        -ang,
      );
    }
  }

  // 2. 항구로 향하는 대로 (Harbor-bound colonnaded street, NOT AD 400 Arcadian Way!)
  batcher.add(group, createWorldScaledBoxGeometry(240, 1.0, 16, 12), -60, baseY + 0.25, 0, mMarble);
  const colGeo = createFlutedColumnGeometry(0.62, 6.2, 8);
  const colCoords: Array<[number, number]> = [];
  for (let x = -170; x <= 48; x += 14) {
    colCoords.push([x, -10.5], [x, 10.5]);
  }
  const stCols = new THREE.InstancedMesh(colGeo, mMarble, colCoords.length);
  stCols.castShadow = true;
  const dummy = new THREE.Object3D();
  colCoords.forEach(([cx, cz], idx) => {
    dummy.position.set(cx, baseY + 3.6, cz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    stCols.setMatrixAt(idx, dummy.matrix);
  });
  stCols.instanceMatrix.needsUpdate = true;
  group.add(stCols);
  // Portico entablatures
  batcher.add(group, createWorldScaledBoxGeometry(224, 1.2, 2.6, 10), -61, baseY + 7.2, -10.5, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(224, 1.2, 2.6, 10), -61, baseY + 7.2, 10.5, mMarble);

  // 3. Ancient Harbor Quay & Roman Merchant Ship
  batcher.add(group, createWorldScaledBoxGeometry(24, 8.5, 160, 10), -188, 2.5, 0, mStone);
  const ship = new THREE.Group();
  ship.add(new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 15.5), mTimber));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 12.5, 8), mTimber);
  mast.position.set(0, 6.8, -0.5);
  ship.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 6.4), mSail);
  sail.position.set(0, 7.6, -0.1);
  ship.add(sail);
  ship.position.set(-228, 1.2, -26);
  ship.rotation.y = 0.2;
  group.add(ship);

  // 4. Lower Commercial Agora (south of harbor street — NO Celsus Library!)
  const [ax, ay, az] = EPHESUS_LANDMARKS.agora;
  batcher.add(group, createWorldScaledBoxGeometry(74, 1.2, 74, 10), ax, ay + 0.4, az, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(74, 7.5, 7, 8), ax, ay + 4.0, az - 35, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(76, 1.2, 8.5, 8), ax, ay + 8.3, az - 35, mRoof);
  batcher.add(group, createWorldScaledBoxGeometry(74, 7.5, 7, 8), ax, ay + 4.0, az + 35, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(76, 1.2, 8.5, 8), ax, ay + 8.3, az + 35, mRoof);
  // Tyrannus Lecture Hall candidate (`disputed`) — modest colonnaded side hall
  const [tyx, tyy, tyz] = EPHESUS_LANDMARKS.tyrannus;
  batcher.add(group, createWorldScaledBoxGeometry(22, 8.0, 14, 6), tyx, tyy + 4.0, tyz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(23.5, 1.4, 15.5, 6), tyx, tyy + 8.6, tyz, mRoof);

  // 5. Temple of Artemis (north ridge — explicitly compressed from 2.1km!)
  const [rx, ry, rz] = EPHESUS_LANDMARKS.artemis;
  batcher.add(group, createWorldScaledBoxGeometry(62, 5.2, 104, 12), rx, ry + 1.0, rz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(34, 14.5, 62, 10), rx, ry + 10.5, rz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(56, 2.2, 98, 12), rx, ry + 18.8, rz, mMarble);
  // Iconic peristyle forest of Ionic columns (InstancedMesh)
  const artColGeo = createFlutedColumnGeometry(0.95, 15.2, 8);
  const artCoords: Array<[number, number]> = [];
  for (let i = -2; i <= 2; i += 1) {
    artCoords.push([rx + i * 11, rz - 46], [rx + i * 11, rz + 46]);
  }
  for (let j = -3; j <= 3; j += 1) {
    artCoords.push([rx - 26, rz + j * 13], [rx + 26, rz + j * 13]);
  }
  const artCols = new THREE.InstancedMesh(artColGeo, mMarble, artCoords.length);
  artCols.castShadow = true;
  artCoords.forEach(([cx, cz], idx) => {
    dummy.position.set(cx, ry + 11.2, cz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    artCols.setMatrixAt(idx, dummy.matrix);
  });
  artCols.instanceMatrix.needsUpdate = true;
  group.add(artCols);

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getEphesusHeight,
    eventLight: getRiotFocus()
      ? { position: [tx - 6, baseY + 34, tz], color: '#ff7043', radius: 220, intensity: 2.6 }
      : null,
    onFrame: (elapsedSec) => {
      ship.position.y = 1.2 + Math.sin(elapsedSec * 1.4) * 0.25;
      ship.rotation.z = Math.sin(elapsedSec * 1.1) * 0.03;
    },
  };
}
