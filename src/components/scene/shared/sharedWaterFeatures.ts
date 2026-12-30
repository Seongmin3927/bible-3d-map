import * as THREE from 'three';
import { addTreeGroves } from './sharedEffects';
import { StaticBoxBatcher, createWorldScaledBoxGeometry } from './sharedGeometry';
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
  for (const sx of [-halfW - 1.6, halfW + 1.6]) {
    for (const sz of [-halfD - 1.6, halfD + 1.6]) {
      const cy = getH(x + sx, z + sz);
      if (cy < minY) minY = cy;
    }
  }
  const baseBot = minY - 5.2;
  const rimTop = Math.max(waterY + 1.55, getH(x, z) + 0.8);
  const wallH = Math.max(6.0, rimTop - baseBot);
  const midY = baseBot + wallH * 0.5;
  const curbW = 1.6;

  // Solid stone pool floor + 4 enclosing retaining walls
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + 2.4, 3.2, halfD * 2 + 2.4, 5), x, waterY - 1.8, z, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + curbW * 2, wallH, curbW, 5), x, midY, z - halfD - curbW * 0.5, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + curbW * 2, wallH, curbW, 5), x, midY, z + halfD + curbW * 0.5, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(curbW, wallH, halfD * 2, 5), x - halfW - curbW * 0.5, midY, z, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(curbW, wallH, halfD * 2, 5), x + halfW + curbW * 0.5, midY, z, stoneMat);

  // Descending stone steps on south inner face into spring water
  for (let s = 0; s < 4; s += 1) {
    const sy = rimTop - 0.38 * (s + 1);
    const sh = Math.max(0.5, sy - (waterY - 1.2));
    batcher.add(group, createWorldScaledBoxGeometry(6.4, sh, 1.15, 3), x + 1.2, waterY - 1.2 + sh * 0.5, z + halfD - 0.6 - s * 1.05, stoneMat);
  }

  // Angular layered sedimentary limestone escarpment cut into western slope (NO smooth igloo mounds!)
  const grottoRockMat = new THREE.MeshStandardMaterial({
    color: '#8f7d65',
    roughness: 0.96,
    metalness: 0.02,
  });
  void rockMat;
  void quality;
  const alcoveX = x - halfW + 1.0;
  // 3 staggered flat-topped quarry strata rock ledges merging into the western slope strictly BEHIND the vault face
  const strataSpecs: Array<[number, number, number, number, number, number]> = [
    // [dx, centerY, dz, w, h, d]
    [-2.4, waterY + 2.2, 0.0, 4.4, 7.6, 17.5],
    [-3.1, waterY + 4.4, -1.2, 5.2, 4.2, 14.0],
    [-3.8, waterY + 6.4, 0.8, 5.6, 3.0, 11.2],
  ];
  for (const [dx, cy, dz, sw, sh, sd] of strataSpecs) {
    batcher.add(group, createWorldScaledBoxGeometry(sw, sh, sd, 5.5), alcoveX + dx, cy, z + dz, grottoRockMat, 0.04 * dz);
  }
  // Angled fractured quarry shoulder boulders anchoring N/S flanks into the natural Kidron bank
  for (const dz of [-7.4, 7.4]) {
    const flank = new THREE.Mesh(createQuarryRockGeometry(3.2, 2.8, 3.6, 7.3 + dz, 1, false), grottoRockMat);
    flank.position.set(alcoveX + 0.2, waterY + 1.0, z + dz);
    flank.castShadow = true;
    flank.receiveShadow = true;
    group.add(flank);
  }
  // Side stone retaining cheek walls joining rock cliff face seamlessly to the basin
  for (const side of [-1, 1]) {
    batcher.add(group, createWorldScaledBoxGeometry(3.4, 4.8, 1.4, 4), alcoveX + 1.1, waterY + 2.0, z + side * 4.4, stoneMat);
  }
  // True unobstructed vaulted stone arch (>= 3.4m wide × 3.8m tall) facing +X across the wave-water basin
  const archX = alcoveX + 2.6;
  batcher.add(group, createWorldScaledBoxGeometry(2.0, 3.8, 1.3, 3), archX, waterY + 1.9, z - 2.35, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(2.0, 3.8, 1.3, 3), archX, waterY + 1.9, z + 2.35, stoneMat);
  // 5 angled voussoir blocks forming an open semicircular vault crown
  const vaultR = 2.35;
  for (let vi = 0; vi < 5; vi += 1) {
    const theta = ((vi + 0.5) / 5) * Math.PI - Math.PI * 0.5;
    const vy = waterY + 3.6 + Math.cos(theta) * vaultR;
    const vz = z + Math.sin(theta) * vaultR;
    const vGeo = createWorldScaledBoxGeometry(2.2, 0.95, 1.55, 2.5);
    vGeo.rotateX(theta);
    batcher.add(group, vGeo, archX, vy, vz, stoneMat);
  }
  // Deep recessed cavern shadow cleanly IN FRONT of strata backing inside the open stone arch!
  const mDark = new THREE.MeshStandardMaterial({ color: '#111618', roughness: 0.99 });
  batcher.add(group, createWorldScaledBoxGeometry(0.9, 4.0, 3.8, 2), archX - 0.15, waterY + 2.0, z, mDark);
  batcher.add(group, createWorldScaledBoxGeometry(0.9, 2.0, 3.0, 2), archX - 0.15, waterY + 4.35, z, mDark);

  // Animated wave water sheet cleanly recessed inside stone curbing
  const wGeo = new THREE.PlaneGeometry(halfW * 2 - 0.2, halfD * 2 - 0.2, 12, 12);
  wGeo.rotateX(-Math.PI / 2);
  const wMat = createWaveWaterMaterial(sharedUniforms, { value: 0.04 }, '#2890a4', '#0e4c61', false);
  const waterMesh = new THREE.Mesh(wGeo, wMat);
  waterMesh.position.set(x, waterY + 0.18, z);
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
