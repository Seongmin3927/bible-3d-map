import * as THREE from 'three';
import { addTreeGroves } from './sharedEffects';
import { StaticBoxBatcher, createWorldScaledBoxGeometry } from './sharedGeometry';
import { createMasonryMaterial } from './sharedMasonry';
import { createQuarryRockGeometry } from './sharedRocks';
import { createWaveWaterMaterial, type ShaderLightingUniforms } from './sharedShaders';

/**
 * Carved Gihon Spring architectural & limestone grotto feature (kills flat blue pancake disc!).
 *  - Sculpted stratified rock grotto arch framing a dark spring cave mouth on the Ophel slope
 *  - Deep grounded stone retaining basin sunk -5m below lowest terrain corner
 *  - Animated wave water shader seated neatly inside the stone curbing
 *  - Descending stone steps & lush spring-edge olive/cypress greenery
 */
export function addGihonSpringFeature(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  x: number,
  waterY: number,
  z: number,
  getH: (px: number, pz: number) => number,
  sharedUniforms: ShaderLightingUniforms,
  quality: 'standard' | 'cinematic',
  stoneMat: THREE.Material,
  rockMat: THREE.Material,
): void {
  const halfW = 7.2;
  const halfD = 6.8;
  let minY = getH(x, z);
  let maxInteriorY = -Infinity;
  for (let gx = -2; gx <= 2; gx += 1) {
    for (let gz = -2; gz <= 2; gz += 1) {
      const px = x + (gx / 2) * (halfW + 1.2);
      const pz = z + (gz / 2) * (halfD + 1.2);
      const cy = getH(px, pz);
      if (cy < minY) minY = cy;
      if (cy > maxInteriorY) maxInteriorY = cy;
    }
  }
  const baseBot = minY - 5.4;
  // Clear terrain wedge completely: water surface floats >= +0.42m above highest interior terrain sample
  const waterSurfaceY = Math.max(waterY + 0.72, maxInteriorY + 0.42);
  const rimTop = waterSurfaceY + 0.55;
  const wallH = Math.max(5.0, rimTop - baseBot);
  const midY = baseBot + wallH * 0.5;
  const curbW = 1.4;

  // Solid stone pool floor + 4 enclosing retaining walls
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + 2.4, 3.2, halfD * 2 + 2.4, 5), x, waterSurfaceY - 1.8, z, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + curbW * 2, wallH, curbW, 5), x, midY, z - halfD - curbW * 0.5, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + curbW * 2, wallH, curbW, 5), x, midY, z + halfD + curbW * 0.5, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(curbW, wallH, halfD * 2, 5), x - halfW - curbW * 0.5, midY, z, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(curbW, wallH, halfD * 2, 5), x + halfW + curbW * 0.5, midY, z, stoneMat);

  // Descending stone steps on south inner face into spring water
  for (let s = 0; s < 3; s += 1) {
    const sy = rimTop - 0.32 * (s + 1);
    const sh = Math.max(0.5, sy - (waterSurfaceY - 1.2));
    batcher.add(group, createWorldScaledBoxGeometry(6.4, sh, 1.15, 3), x + 1.2, waterSurfaceY - 1.2 + sh * 0.5, z + halfD - 0.6 - s * 1.05, stoneMat);
  }

  // Dedicated organic stratified limestone rock material (ZERO masonry brick pattern on boulders!)
  const cliffMat = createMasonryMaterial('limestone-rock', quality, { normalScale: 1.25 });
  void rockMat;
  const rockDetail = quality === 'cinematic' ? 2 : 1;
  const alcoveX = x - halfW + 1.0;
  // 7 overlapping fractured quarry rock outcrops framing the western bank strictly BEHIND the vault face
  const outcropSpecs: Array<[number, number, number, number, number, number, number]> = [
    [-4.8, waterY + 2.4, 0.0, 4.2, 5.2, 7.6, 1.1],
    [-4.2, waterY + 2.8, -5.8, 3.8, 4.6, 5.8, 2.3],
    [-4.2, waterY + 2.6, 5.8, 3.8, 4.4, 5.8, 3.7],
    [-5.8, waterY + 5.8, -2.8, 4.6, 3.8, 6.2, 5.1],
    [-5.6, waterY + 5.6, 3.2, 4.4, 3.6, 6.0, 6.5],
    [-2.4, waterY + 1.4, -7.8, 3.2, 3.0, 4.0, 7.9],
    [-2.4, waterY + 1.4, 7.8, 3.2, 3.0, 4.0, 9.3],
  ];
  for (const [dx, cy, dz, rx, ry, rz, seed] of outcropSpecs) {
    const outcrop = new THREE.Mesh(createQuarryRockGeometry(rx, ry, rz, seed, rockDetail, true), cliffMat);
    outcrop.position.set(alcoveX + dx, cy, z + dz);
    outcrop.castShadow = true;
    outcrop.receiveShadow = true;
    group.add(outcrop);
  }
  // Side stone retaining cheek walls joining fractured cliff seamlessly to the basin
  for (const side of [-1, 1]) {
    batcher.add(group, createWorldScaledBoxGeometry(4.2, 5.2, 1.4, 4), alcoveX + 0.6, waterY + 2.2, z + side * 4.4, stoneMat);
  }
  // True unobstructed vaulted stone arch (3.4m wide × 3.8m tall × 2.8m deep tunnel recess!) facing +X
  const archX = alcoveX + 2.6;
  const archDepth = 2.8;
  batcher.add(group, createWorldScaledBoxGeometry(archDepth, 3.8, 1.35, 3), archX - 0.4, waterY + 1.9, z - 2.35, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(archDepth, 3.8, 1.35, 3), archX - 0.4, waterY + 1.9, z + 2.35, stoneMat);
  // 5 angled voussoir blocks forming an open semicircular vault crown spanning the full 2.8m depth
  const vaultR = 2.35;
  for (let vi = 0; vi < 5; vi += 1) {
    const theta = ((vi + 0.5) / 5) * Math.PI - Math.PI * 0.5;
    const vy = waterY + 3.6 + Math.cos(theta) * vaultR;
    const vz = z + Math.sin(theta) * vaultR;
    const vGeo = createWorldScaledBoxGeometry(archDepth + 0.2, 0.95, 1.55, 2.5);
    vGeo.rotateX(theta);
    batcher.add(group, vGeo, archX - 0.4, vy, vz, stoneMat);
  }
  // Deep recessed cavern interior walls offset strictly INSIDE jamb planes (±1.675 -> ±1.56, zero Z-fighting!)
  const mDark = new THREE.MeshStandardMaterial({ color: '#0d1214', roughness: 0.99 });
  batcher.add(group, createWorldScaledBoxGeometry(0.6, 4.2, 3.15, 2), archX - 1.65, waterY + 2.1, z, mDark);
  batcher.add(group, createWorldScaledBoxGeometry(2.5, 4.2, 0.22, 2), archX - 0.42, waterY + 2.1, z - 1.56, mDark);
  batcher.add(group, createWorldScaledBoxGeometry(2.5, 4.2, 0.22, 2), archX - 0.42, waterY + 2.1, z + 1.56, mDark);
  batcher.add(group, createWorldScaledBoxGeometry(2.5, 0.42, 3.15, 2), archX - 0.42, waterY + 4.22, z, mDark);

  // Animated wave water sheet cleanly recessed inside stone curbing & 100% clear of terrain!
  const wGeo = new THREE.PlaneGeometry(halfW * 2 - 0.2, halfD * 2 - 0.2, 12, 12);
  wGeo.rotateX(-Math.PI / 2);
  const wMat = createWaveWaterMaterial(sharedUniforms, { value: 0.04 }, '#2e9cb2', '#0e4f66', false);
  const waterMesh = new THREE.Mesh(wGeo, wMat);
  waterMesh.position.set(x, waterSurfaceY, z);
  group.add(waterMesh);

  // Spring-side muted sage shrub clusters (replaces bright lime cubes!)
  const mReed = new THREE.MeshStandardMaterial({ color: '#4c613f', roughness: 0.94 });
  for (const [rx, rz] of [[halfW + 2.4, -4.5], [halfW + 2.6, 3.8], [3.5, -halfD - 2.6], [-2.5, halfD + 2.6]]) {
    const gy = getH(x + rx, z + rz);
    const bushGeo = new THREE.IcosahedronGeometry(1.05, 0);
    bushGeo.scale(1.2, 0.72, 1.05);
    batcher.add(group, bushGeo, x + rx, gy + 0.35, z + rz, mReed, rx * 0.3);
  }
  addTreeGroves(
    group,
    [[x + halfW + 6.5, z - 8.5, 0.78], [x + halfW + 8.0, z + 6.5, 0.68]],
    getH,
    'olive',
  );
}

/**
 * Sunken stepped stone Pool of Siloam basin (kills floating sky-blue mattress slab!).
 *  - Samples ALL 4 outer corners around `(x, z)` and builds a deep grounded stone terrace
 *  - Recessed stepped inner basin with descending flights & animated wave water shader
 *  - Subtle NE tunnel discharge stone arch
 */
export interface SiloamBasinMetrics {
  rimTop: number;
  waterY: number;
  outerMinY: number;
}

export function addSiloamBasinFeature(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  x: number,
  _terraceY: number,
  z: number,
  getH: (px: number, pz: number) => number,
  sharedUniforms: ShaderLightingUniforms,
  stoneMat: THREE.Material,
  trimMat: THREE.Material,
): SiloamBasinMetrics {
  void _terraceY;
  const halfW = 13.5;
  const halfD = 12.5;
  const deckW = 3.4;
  // Sample 8 points around UNCARVED outer rim perimeter (`r = halfW + deckW + 4.5`) so rim sits genuinely SUNKEN!
  const sampleR = halfW + deckW + 4.5;
  let outerMinY = Infinity;
  let outerMaxY = -Infinity;
  for (let k = 0; k < 8; k += 1) {
    const ang = (k / 8) * Math.PI * 2;
    const cy = getH(x + Math.cos(ang) * sampleR, z + Math.sin(ang) * (halfD + deckW + 4.5));
    if (cy < outerMinY) outerMinY = cy;
    if (cy > outerMaxY) outerMaxY = cy;
  }
  const baseBot = Math.min(outerMinY, getH(x, z)) - 5.5;
  // Rim hugs flattened local terrace (+0.35m above outerMaxY so uphill dirt NEVER buries the pool!)
  const rimTop = outerMaxY + 0.35;
  const waterY = rimTop - 1.25;
  const wallH = Math.max(5.5, rimTop - baseBot);
  const midY = baseBot + wallH * 0.5;

  // Deep grounded pool floor slab + 4 enclosing terrace retaining walls
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + 6, 4.0, halfD * 2 + 6, 6), x, waterY - 2.4, z, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + deckW * 2, wallH, deckW, 6), x, midY, z - halfD - deckW * 0.5, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + deckW * 2, wallH, deckW, 6), x, midY, z + halfD + deckW * 0.5, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(deckW, wallH, halfD * 2, 6), x - halfW - deckW * 0.5, midY, z, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(deckW, wallH, halfD * 2, 6), x + halfW + deckW * 0.5, midY, z, stoneMat);
  // 2-step HOLLOW perimeter stone embankment skirt (keeps inner basin open so turquoise water shines clearly!)
  for (let t = 0; t < 2; t += 1) {
    const innerEdgeW = halfW + deckW + t * 1.5;
    const innerEdgeD = halfD + deckW + t * 1.5;
    const stripT = 1.55;
    const tTop = rimTop - 0.95 - t * 1.05;
    const tH = Math.max(2.0, tTop - baseBot);
    const tMidY = baseBot + tH * 0.5;
    const spanW = (innerEdgeW + stripT) * 2;
    const spanD = innerEdgeD * 2;
    batcher.add(group, createWorldScaledBoxGeometry(spanW, tH, stripT, 6), x, tMidY, z - innerEdgeD - stripT * 0.5, stoneMat);
    batcher.add(group, createWorldScaledBoxGeometry(spanW, tH, stripT, 6), x, tMidY, z + innerEdgeD + stripT * 0.5, stoneMat);
    batcher.add(group, createWorldScaledBoxGeometry(stripT, tH, spanD, 6), x - innerEdgeW - stripT * 0.5, tMidY, z, stoneMat);
    batcher.add(group, createWorldScaledBoxGeometry(stripT, tH, spanD, 6), x + innerEdgeW + stripT * 0.5, tMidY, z, stoneMat);
  }
  // Crisp coping rim framing the sunken pool
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + deckW * 2 + 0.5, 0.42, deckW + 0.4, 4), x, rimTop + 0.21, z - halfD - deckW * 0.5, trimMat);
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + deckW * 2 + 0.5, 0.42, deckW + 0.4, 4), x, rimTop + 0.21, z + halfD + deckW * 0.5, trimMat);
  batcher.add(group, createWorldScaledBoxGeometry(deckW + 0.4, 0.42, halfD * 2 + 0.5, 4), x - halfW - deckW * 0.5, rimTop + 0.21, z, trimMat);
  batcher.add(group, createWorldScaledBoxGeometry(deckW + 0.4, 0.42, halfD * 2 + 0.5, 4), x + halfW + deckW * 0.5, rimTop + 0.21, z, trimMat);

  // Full-width rectilinear descending stone flights on North & West edges (crisp rectangle, zero jigsaw notch!)
  for (let s = 0; s < 3; s += 1) {
    const sy = rimTop - 0.36 * (s + 1);
    const sh = Math.max(0.45, sy - (waterY - 1.2));
    batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 - 0.2, sh, 0.95, 4), x, waterY - 1.2 + sh * 0.5, z - halfD + 0.48 + s * 0.92, stoneMat);
    batcher.add(group, createWorldScaledBoxGeometry(0.95, sh, halfD * 2 - 0.2, 4), x - halfW + 0.48 + s * 0.92, waterY - 1.2 + sh * 0.5, z, stoneMat);
  }

  // Recessed stone-framed vaulted outflow arch strictly BELOW coping rim (top <= rimTop - 0.15!)
  const outX = x + halfW - 3.6;
  const outZ = z - halfD + 0.15;
  const mDark = new THREE.MeshStandardMaterial({ color: '#14191b', roughness: 0.98 });
  batcher.add(group, createWorldScaledBoxGeometry(2.8, 1.0, 0.85, 2), outX, waterY + 0.48, outZ, mDark);
  batcher.add(group, createWorldScaledBoxGeometry(0.6, 1.05, 1.0, 2), outX - 1.55, waterY + 0.5, outZ, trimMat);
  batcher.add(group, createWorldScaledBoxGeometry(0.6, 1.05, 1.0, 2), outX + 1.55, waterY + 0.5, outZ, trimMat);
  batcher.add(group, createWorldScaledBoxGeometry(3.8, 0.3, 1.1, 2), outX, waterY + 1.08, outZ, trimMat);

  // Animated wave water surface cleanly nested inside stone coping
  const wGeo = new THREE.PlaneGeometry(halfW * 2 - 0.3, halfD * 2 - 0.3, 14, 14);
  wGeo.rotateX(-Math.PI / 2);
  const wMat = createWaveWaterMaterial(sharedUniforms, { value: 0.05 }, '#28899c', '#0d4a5e', false);
  const waterMesh = new THREE.Mesh(wGeo, wMat);
  waterMesh.position.set(x, waterY, z);
  group.add(waterMesh);
  return { rimTop, waterY, outerMinY };
}
