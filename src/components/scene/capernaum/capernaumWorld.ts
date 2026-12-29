import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import {
  addClassicalPediment,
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
  sampleGalileeWaveHeight,
  type ShaderLightingUniforms,
} from '../shared/sharedShaders';
import { createBasaltTextureSet } from '../shared/sharedTextures';
import {
  CAPERNAUM_HALF_EXTENT,
  CAPERNAUM_LANDMARKS,
  CAPERNAUM_TERRAIN_EXTENT,
  getCapernaumHeight,
} from './capernaumMath';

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

function buildCapernaumTerrainGeo(segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  for (let iz = 0; iz < n; iz += 1) {
    const v = iz / segments;
    const z = -CAPERNAUM_HALF_EXTENT + v * CAPERNAUM_TERRAIN_EXTENT;
    for (let ix = 0; ix < n; ix += 1) {
      const u = ix / segments;
      const x = -CAPERNAUM_HALF_EXTENT + u * CAPERNAUM_TERRAIN_EXTENT;
      const idx = iz * n + ix;
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = getCapernaumHeight(x, z);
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

export const CAPERNAUM_HOUSE_SPOTS: ReadonlyArray<[number, number]> = [
  [-46, 12], [-30, 32], [-66, 26], [-80, 4], [-56, -24],
  [-34, -46], [-72, -48], [-22, -78], [18, -76], [42, -52],
  [68, -28], [76, 12], [96, 28], [18, 46], [-8, 52],
  [64, 48], [-86, 48], [108, -8], [52, -82], [-58, -80],
  [-108, -24], [88, -56],
];

export interface CapernaumWorldOptions {
  outTreeCoords?: Array<[number, number]>;
}

/**
 * Pure-code 1st-century AD 30 Capernaum & Sea of Galilee world.
 * Strict biblical-era fidelity:
 *  - Dark volcanic basalt 1st-c. synagogue (NOT the 4th–5th c. white limestone synagogue!)
 *  - Grounded basalt courtyard insulae + House of the Paralytic roof cutaway (Mark 2)
 *  - Stone jetty + dynamic Migdal/Ginosar-proportioned Galilee wooden fishing boat
 *  - Calm <-> sudden Galilee storm toggle animating vertex waves + boat pitch/roll
 */
export function buildCapernaumWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  getStormTarget: () => boolean,
  options?: CapernaumWorldOptions,
): BuiltSceneWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();
  const stormUniform = { value: getStormTarget() ? 1 : 0 };

  // 1. Terrain mesh (dark fertile Galilean basalt soil + olive scrub + eastern Golan cliffs)
  const segs = quality === 'cinematic' ? 168 : 112;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#5c4e3d',
    soilCool: '#3c362e',
    cliffDark: '#262321',
    cliffLight: '#5a5046',
    vegColor: '#3d5428',
    vegMinY: 3.0,
    vegStrength: 0.62,
    noiseScale: 0.0055,
  });
  const terrainMesh = new THREE.Mesh(buildCapernaumTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Animated Sea of Galilee water surface (storm vertex waves!)
  const waterGeo = new THREE.PlaneGeometry(2400, 1500, 96, 72);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = createWaveWaterMaterial(sharedUniforms, stormUniform, '#2d7d8a', '#0c3554', true);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(160, 0, 820);
  group.add(waterMesh);

  // 3. Shared basalt & wood PBR materials
  const basaltTex = createBasaltTextureSet(2, 2);
  const mBasalt = new THREE.MeshStandardMaterial({
    color: '#4f4a45',
    roughness: 0.9,
    metalness: 0.04,
    ...basaltTex,
  });
  const mBasaltLight = new THREE.MeshStandardMaterial({
    color: '#6e675e',
    roughness: 0.86,
    metalness: 0.03,
  });
  const mTimber = new THREE.MeshStandardMaterial({
    color: '#6a482c',
    roughness: 0.84,
    metalness: 0.02,
  });
  const mThatch = new THREE.MeshStandardMaterial({
    color: '#a3895d',
    roughness: 0.96,
    metalness: 0,
  });
  const mPlaster = new THREE.MeshStandardMaterial({
    color: '#9c8f7a',
    roughness: 0.92,
    metalness: 0,
  });
  const mSail = new THREE.MeshStandardMaterial({
    color: '#e5dac2',
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const mDoorDark = new THREE.MeshStandardMaterial({
    color: '#1e1915',
    roughness: 0.95,
    metalness: 0,
  });

  // 4. 1st-Century BLACK BASALT SYNAGOGUE (Mark 1:21, Luke 7:5 — NOT 4th-c. white ruin!)
  const [synX, synY, synZ] = CAPERNAUM_LANDMARKS.synagogue;
  const synW = 20;
  const synL = 26;
  const synH = 8.4;
  // Grounded stone platform extending 4m below terrain
  batcher.add(
    group,
    createWorldScaledBoxGeometry(synW + 4, 5.2, synL + 5, 6),
    synX,
    synY - 1.4,
    synZ,
    mBasaltLight,
  );
  // Four basalt walls
  const wallT = 1.4;
  batcher.add(group, createWorldScaledBoxGeometry(synW, synH, wallT, 5), synX, synY + 1.2 + synH * 0.5, synZ - synL * 0.5, mBasalt);
  batcher.add(group, createWorldScaledBoxGeometry(wallT, synH, synL, 5), synX - synW * 0.5, synY + 1.2 + synH * 0.5, synZ, mBasalt);
  batcher.add(group, createWorldScaledBoxGeometry(wallT, synH, synL, 5), synX + synW * 0.5, synY + 1.2 + synH * 0.5, synZ, mBasalt);
  // South facade piers flanking triple entrance toward Jerusalem
  batcher.add(group, createWorldScaledBoxGeometry(6.8, synH, wallT, 5), synX - 6.6, synY + 1.2 + synH * 0.5, synZ + synL * 0.5, mBasalt);
  batcher.add(group, createWorldScaledBoxGeometry(6.8, synH, wallT, 5), synX + 6.6, synY + 1.2 + synH * 0.5, synZ + synL * 0.5, mBasalt);
  batcher.add(group, createWorldScaledBoxGeometry(synW, 2.8, wallT, 5), synX, synY + 1.2 + synH - 1.4, synZ + synL * 0.5, mBasalt);
  // Interior stepped basalt benches
  batcher.add(group, createWorldScaledBoxGeometry(1.5, 1.2, synL - 4, 4), synX - synW * 0.5 + 1.5, synY + 1.8, synZ, mBasaltLight);
  batcher.add(group, createWorldScaledBoxGeometry(1.5, 1.2, synL - 4, 4), synX + synW * 0.5 - 1.5, synY + 1.8, synZ, mBasaltLight);
  // Timber gabled roof rafters + true triangular classical pediment facing Jerusalem!
  batcher.add(group, createWorldScaledBoxGeometry(synW + 1.6, 1.2, synL + 1.6, 6), synX, synY + 1.2 + synH + 0.6, synZ, mTimber);
  addClassicalPediment(group, batcher, synX, synY + 1.2 + synH + 1.2, synZ, synW + 1.2, 3.6, synL + 1.4, mBasaltLight, mThatch, 0);
  // Decorative carved lintel above triple entrance
  batcher.add(group, createWorldScaledBoxGeometry(8.2, 1.1, 0.7, 3), synX, synY + 1.2 + 5.6, synZ + synL * 0.5 + 0.65, mBasaltLight);
  // Adjacent basalt courtyard wall east of synagogue
  batcher.add(group, createWorldScaledBoxGeometry(10, 2.6, 1.0, 4), synX + synW * 0.5 + 5.5, synY + 2.1, synZ + 8, mBasalt);
  batcher.add(group, createWorldScaledBoxGeometry(1.0, 2.6, 18, 4), synX + synW * 0.5 + 10.2, synY + 2.1, synZ - 0.5, mBasalt);
  // Entry steps descending south
  for (let s = 0; s < 3; s += 1) {
    batcher.add(
      group,
      createWorldScaledBoxGeometry(7.2, 0.45, 0.9, 4),
      synX,
      synY + 0.98 - s * 0.38,
      synZ + synL * 0.5 + 1.4 + s * 0.85,
      mBasaltLight,
    );
  }
  // Interior basalt columns (InstancedMesh)
  const colGeo = createFlutedColumnGeometry(0.62, synH - 0.6, 6);
  const colCoords: Array<[number, number]> = [];
  for (let i = 0; i < 4; i += 1) {
    const cz = synZ - 8.5 + i * 5.6;
    colCoords.push([synX - 5.2, cz], [synX + 5.2, cz]);
  }
  const synCols = new THREE.InstancedMesh(colGeo, mBasaltLight, colCoords.length);
  synCols.castShadow = true;
  synCols.receiveShadow = true;
  const dummy = new THREE.Object3D();
  colCoords.forEach(([cx, cz], idx) => {
    dummy.position.set(cx, synY + 1.2 + (synH - 0.6) * 0.5, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    synCols.setMatrixAt(idx, dummy.matrix);
  });
  synCols.instanceMatrix.needsUpdate = true;
  group.add(synCols);

  // 5. House of the Paralytic (Mark 2:1-12 — flat mud/thatch roof with OPEN CUTAWAY!)
  const [px, py, pz] = CAPERNAUM_LANDMARKS.paralyticHouse;
  batcher.add(group, createWorldScaledBoxGeometry(15, 4.0, 12, 5), px, py - 1.5, pz, mBasalt);
  batcher.add(group, createWorldScaledBoxGeometry(14, 4.4, 0.9, 4), px, py + 2.6, pz - 5.6, mBasalt);
  batcher.add(group, createWorldScaledBoxGeometry(14, 4.4, 0.9, 4), px, py + 2.6, pz + 5.6, mBasalt);
  batcher.add(group, createWorldScaledBoxGeometry(0.9, 4.4, 11, 4), px - 6.6, py + 2.6, pz, mBasalt);
  batcher.add(group, createWorldScaledBoxGeometry(0.9, 4.4, 11, 4), px + 6.6, py + 2.6, pz, mBasalt);
  // Roof beams surrounding the opened hole where the mat was lowered!
  batcher.add(group, createWorldScaledBoxGeometry(4.2, 0.55, 12, 4), px - 5.0, py + 4.95, pz, mThatch);
  batcher.add(group, createWorldScaledBoxGeometry(4.2, 0.55, 12, 4), px + 5.0, py + 4.95, pz, mThatch);
  batcher.add(group, createWorldScaledBoxGeometry(6.2, 0.55, 3.4, 4), px, py + 4.95, pz - 4.3, mThatch);
  batcher.add(group, createWorldScaledBoxGeometry(6.2, 0.55, 3.4, 4), px, py + 4.95, pz + 4.3, mThatch);
  // Exterior stair up to the roof
  for (let s = 0; s < 10; s += 1) {
    batcher.add(
      group,
      createWorldScaledBoxGeometry(1.5, 0.48, 0.75, 2),
      px - 7.8,
      py + 0.24 + s * 0.48,
      pz + 4.4 - s * 0.85,
      mBasaltLight,
    );
  }
  // Wooden roof beam framing the lowered opening + interior sleeping mat & oil jar!
  batcher.add(group, createWorldScaledBoxGeometry(6.0, 0.32, 0.32, 2), px, py + 4.88, pz - 2.3, mTimber);
  batcher.add(group, createWorldScaledBoxGeometry(6.0, 0.32, 0.32, 2), px, py + 4.88, pz + 2.3, mTimber);
  batcher.add(group, createWorldScaledBoxGeometry(2.6, 0.25, 4.4, 2), px, py + 0.75, pz, mThatch);
  batcher.add(group, createWorldScaledBoxGeometry(0.18, 4.6, 0.18, 1), px - 1.1, py + 2.8, pz - 1.9, mTimber);
  batcher.add(group, createWorldScaledBoxGeometry(0.18, 4.6, 0.18, 1), px + 1.1, py + 2.8, pz - 1.9, mTimber);
  // Basalt olive oil press / millstone beside courtyard
  const millstone = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.85, 12), mBasaltLight);
  millstone.position.set(px + 9.2, py + 0.45, pz + 3.2);
  millstone.castShadow = true;
  group.add(millstone);

  // 6. Grounded basalt insula courtyard village houses (22 houses w/ doorways, courtyards & pergolas)
  const rng = mulberry32(2030);
  const houseSpots = CAPERNAUM_HOUSE_SPOTS;
  houseSpots.forEach(([hx, hz], idx) => {
    const hy = getCapernaumHeight(hx, hz);
    const w = 9 + rng() * 6;
    const d = 8 + rng() * 5;
    const h = 3.8 + rng() * 1.4;
    const rot = (rng() - 0.5) * 0.35;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    // Deep foundation plinth avoids floating on slopes
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.6, h + 5.0, d + 0.6, 5), hx, hy + (h - 5.0) * 0.5, hz, mBasalt, rot);
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.8, 0.5, d + 0.8, 4), hx, hy + h + 0.2, hz, rng() > 0.35 ? mThatch : mPlaster, rot);
    // Low basalt parapet lip around roof edge for authentic Galilean silhouette
    const pOffZ = d * 0.5 + 0.1;
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.8, 0.55, 0.45, 3), hx + pOffZ * sinR, hy + h + 0.62, hz + pOffZ * cosR, mBasaltLight, rot);
    // Dark recessed doorway on the lake-facing (+z) facade
    const doorOffZ = d * 0.5 + 0.36;
    batcher.add(group, createWorldScaledBoxGeometry(1.5, 2.2, 0.22, 2), hx + doorOffZ * sinR, hy + 1.25, hz + doorOffZ * cosR, mDoorDark, rot);
    // Small roof timber beam / pergola awning on every third house
    if (idx % 3 === 0) {
      batcher.add(group, createWorldScaledBoxGeometry(w * 0.55, 0.22, 0.28, 2), hx - 1.2 * sinR, hy + h + 2.35, hz - 1.2 * cosR, mTimber, rot);
      batcher.add(group, createWorldScaledBoxGeometry(w * 0.55, 0.22, 0.28, 2), hx + 1.2 * sinR, hy + h + 2.35, hz + 1.2 * cosR, mTimber, rot);
      batcher.add(group, createWorldScaledBoxGeometry(w * 0.58, 0.12, 3.0, 3), hx, hy + h + 2.5, hz, mThatch, rot);
      for (const pxOff of [-w * 0.24, w * 0.24]) {
        batcher.add(group, createWorldScaledBoxGeometry(0.24, 2.0, 0.24, 2), hx + pxOff * cosR, hy + h + 1.35, hz - pxOff * sinR, mTimber, rot);
      }
    }
    // Low basalt courtyard enclosure wall joining adjacent homes
    if (idx % 2 === 0) {
      const cwX = hx + (w * 0.5 + 3.2) * cosR;
      const cwZ = hz - (w * 0.5 + 3.2) * sinR;
      const cwY = getCapernaumHeight(cwX, cwZ);
      batcher.add(group, createWorldScaledBoxGeometry(5.6, 2.2, 0.65, 4), cwX, cwY + 0.65, cwZ, mBasaltLight, rot);
      const cwBackX = hx + (w * 0.5 + 5.7) * cosR + 2.4 * sinR;
      const cwBackZ = hz - (w * 0.5 + 5.7) * sinR + 2.4 * cosR;
      batcher.add(group, createWorldScaledBoxGeometry(0.65, 2.2, 5.2, 4), cwBackX, getCapernaumHeight(cwBackX, cwBackZ) + 0.65, cwBackZ, mBasaltLight, rot);
    }
  });

  // 7. Shoreline stone fishing quay & jetty extending into Sea of Galilee
  const jx = CAPERNAUM_LANDMARKS.jettyHead[0];
  for (let z = 68; z <= 124; z += 4) {
    batcher.add(group, createWorldScaledBoxGeometry(5.6, 5.5, 4.2, 4), jx, -1.2, z, mBasaltLight);
  }
  // Wooden pier bollards
  for (let z = 88; z <= 122; z += 11) {
    batcher.add(group, createWorldScaledBoxGeometry(0.45, 1.8, 0.45, 2), jx - 2.3, 2.0, z, mTimber);
    batcher.add(group, createWorldScaledBoxGeometry(0.45, 1.8, 0.45, 2), jx + 2.3, 2.0, z, mTimber);
  }
  // Coastal retaining wall along village waterfront + fishing net drying rack
  for (let x = -96; x <= 96; x += 12) {
    if (Math.abs(x - jx) < 7) continue;
    const wz = 86 + Math.sin(x * 0.005) * 24;
    batcher.add(group, createWorldScaledBoxGeometry(12.2, 4.8, 2.2, 5), x, 0.2, wz, mBasalt);
  }
  batcher.add(group, createWorldScaledBoxGeometry(0.28, 3.2, 0.28, 1), jx - 14, 2.8, 76, mTimber);
  batcher.add(group, createWorldScaledBoxGeometry(0.28, 3.2, 0.28, 1), jx - 6, 2.8, 76, mTimber);
  batcher.add(group, createWorldScaledBoxGeometry(8.2, 1.6, 0.14, 2), jx - 10, 3.6, 76, mSail);
  // Subtle shoreline village campfire
  const shoreFires = createCampfirePoints([[jx - 16, 2.4, 72], [px + 7.5, py + 0.5, pz + 6]], 0.7);
  group.add(shoreFires.points);

  // 8. 1st-century Galilee wooden fishing boat (Migdal / Ginosar proportions: 8.2m x 2.3m)
  const boatGroup = new THREE.Group();
  const hullGeo = new THREE.BoxGeometry(2.3, 1.15, 7.6);
  const hullMesh = new THREE.Mesh(hullGeo, mTimber);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  boatGroup.add(hullMesh);
  // Side gunwale rails & interior rowing thwarts
  const railGeo = new THREE.BoxGeometry(0.18, 0.36, 7.6);
  const leftRail = new THREE.Mesh(railGeo, mBasaltLight);
  leftRail.position.set(-1.12, 0.68, 0);
  boatGroup.add(leftRail);
  const rightRail = new THREE.Mesh(railGeo, mBasaltLight);
  rightRail.position.set(1.12, 0.68, 0);
  boatGroup.add(rightRail);
  const thwartGeo = new THREE.BoxGeometry(2.15, 0.14, 0.55);
  for (const tz of [-2.1, 0.4, 2.5]) {
    const thwart = new THREE.Mesh(thwartGeo, mTimber);
    thwart.position.set(0, 0.48, tz);
    boatGroup.add(thwart);
  }
  const bowGeo = new THREE.ConeGeometry(1.25, 2.2, 4);
  bowGeo.rotateX(-Math.PI / 2);
  bowGeo.rotateZ(Math.PI / 4);
  const bow = new THREE.Mesh(bowGeo, mTimber);
  bow.position.set(0, 0.05, -4.6);
  bow.castShadow = true;
  boatGroup.add(bow);
  const stern = new THREE.Mesh(bowGeo, mTimber);
  stern.rotation.y = Math.PI;
  stern.position.set(0, 0.05, 4.6);
  stern.castShadow = true;
  boatGroup.add(stern);
  // Curved stem & stern posts + steering oar
  const postGeo = new THREE.CylinderGeometry(0.08, 0.12, 1.65, 6);
  const stemPost = new THREE.Mesh(postGeo, mTimber);
  stemPost.position.set(0, 0.9, -5.0);
  stemPost.rotation.x = -0.35;
  boatGroup.add(stemPost);
  const sternPost = new THREE.Mesh(postGeo, mTimber);
  sternPost.position.set(0, 0.95, 5.0);
  sternPost.rotation.x = 0.35;
  boatGroup.add(sternPost);
  const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.8, 6), mTimber);
  oarShaft.position.set(0.95, 0.4, 4.2);
  oarShaft.rotation.x = 0.65;
  oarShaft.rotation.z = -0.22;
  boatGroup.add(oarShaft);
  // Mast & wind-caught square sail
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.2, 8), mTimber);
  mast.position.set(0, 3.3, -0.4);
  mast.castShadow = true;
  boatGroup.add(mast);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4, 8), mTimber);
  yard.rotation.z = Math.PI / 2;
  yard.position.set(0, 5.4, -0.2);
  boatGroup.add(yard);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 3.4, 6, 4), mSail);
  sail.position.set(0, 3.7, -0.05);
  boatGroup.add(sail);
  const [bx, , bz] = CAPERNAUM_LANDMARKS.boatBase;
  boatGroup.position.set(bx, 0.45, bz);
  boatGroup.rotation.y = -0.35;
  group.add(boatGroup);

  // 9. Multi-lobe olive & palm trees (collision-checked against ALL houses & jetty)
  const oliveCoords: Array<[number, number, number]> = [];
  const palmCoords: Array<[number, number, number]> = [];
  let tries = 0;
  while (oliveCoords.length + palmCoords.length < 52 && tries < 650) {
    tries += 1;
    const tx = (rng() - 0.5) * 420;
    const tz = -160 + rng() * 230;
    const ty = getCapernaumHeight(tx, tz);
    if (ty < 2.2) continue;
    if (Math.hypot(tx - synX, tz - synZ) < 28) continue;
    if (Math.hypot(tx - px, tz - pz) < 20) continue;
    if (Math.abs(tx - jx) < 10 && tz > 60) continue;
    if (houseSpots.some(([hx, hz]) => Math.hypot(tx - hx, tz - hz) < 13)) continue;
    const sc = 0.8 + rng() * 0.52;
    if (tz > 42 && palmCoords.length < 10) palmCoords.push([tx, tz, sc * 0.85]);
    else oliveCoords.push([tx, tz, sc]);
    options?.outTreeCoords?.push([tx, tz]);
  }
  addTreeGroves(group, oliveCoords, getCapernaumHeight, 'olive');
  addTreeGroves(group, palmCoords, getCapernaumHeight, 'palm');

  batcher.flush();
  const stats = computeMeshStats(group);

  return {
    group,
    stats,
    getTerrainHeight: getCapernaumHeight,
    onFrame: (elapsedSec, dt) => {
      shoreFires.update(elapsedSec);
      const target = getStormTarget() ? 1 : 0;
      stormUniform.value += (target - stormUniform.value) * Math.min(1, dt * 2.2);
      const s = stormUniform.value;
      // Bob and roll the Galilee fishing boat using matching CPU wave height!
      const hC = sampleGalileeWaveHeight(bx, bz, elapsedSec, s);
      const hF = sampleGalileeWaveHeight(bx, bz - 3.6, elapsedSec, s);
      const hR = sampleGalileeWaveHeight(bx + 1.2, bz, elapsedSec, s);
      boatGroup.position.y = 0.42 + hC;
      boatGroup.rotation.x = Math.atan2(hF - hC, 3.6) * 0.85;
      boatGroup.rotation.z = Math.atan2(hC - hR, 1.2) * 0.85;
    },
  };
}
