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
  const halfW = 8.4;
  const halfD = 7.4;
  let minY = getH(x, z);
  for (const sx of [-halfW - 1.8, halfW + 1.8]) {
    for (const sz of [-halfD - 1.8, halfD + 1.8]) {
      const cy = getH(x + sx, z + sz);
      if (cy < minY) minY = cy;
    }
  }
  const baseBot = minY - 5.2;
  const rimTop = Math.max(waterY + 1.55, getH(x, z) + 0.8);
  const wallH = Math.max(6.0, rimTop - baseBot);
  const midY = baseBot + wallH * 0.5;
  const curbW = 1.65;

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
    batcher.add(group, createWorldScaledBoxGeometry(6.8, sh, 1.15, 3), x + 1.2, waterY - 1.2 + sh * 0.5, z + halfD - 0.6 - s * 1.05, stoneMat);
  }

  // Sculpted limestone cave grotto arch on the west (Ophel slope) side
  const detail = quality === 'cinematic' ? 3 : 2;
  const grottoTop = new THREE.Mesh(createQuarryRockGeometry(6.8, 5.2, 8.6, 5.1, detail, false), rockMat);
  grottoTop.position.set(x - halfW - 3.6, waterY + 4.4, z);
  grottoTop.castShadow = true;
  grottoTop.receiveShadow = true;
  group.add(grottoTop);
  for (const dz of [-4.6, 4.6]) {
    const sideRock = new THREE.Mesh(createQuarryRockGeometry(4.2, 4.8, 3.6, 7.3 + dz, 2, false), rockMat);
    sideRock.position.set(x - halfW - 1.8, waterY + 1.6, z + dz);
    sideRock.castShadow = true;
    sideRock.receiveShadow = true;
    group.add(sideRock);
  }
  const mDark = new THREE.MeshStandardMaterial({ color: '#14191b', roughness: 0.98 });
  batcher.add(group, createWorldScaledBoxGeometry(2.6, 4.0, 5.2, 2), x - halfW - 0.9, waterY + 1.4, z, mDark);

  // Animated wave water sheet cleanly recessed inside stone curbing
  const wGeo = new THREE.PlaneGeometry(halfW * 2 - 0.2, halfD * 2 - 0.2, 12, 12);
  wGeo.rotateX(-Math.PI / 2);
  const wMat = createWaveWaterMaterial(sharedUniforms, { value: 0.04 }, '#2890a4', '#0e4c61', false);
  const waterMesh = new THREE.Mesh(wGeo, wMat);
  waterMesh.position.set(x, waterY + 0.18, z);
  group.add(waterMesh);

  // Lush spring-side greenery (reeds/shrubs + olive trees!)
  const mReed = new THREE.MeshStandardMaterial({ color: '#456831', roughness: 0.92 });
  for (const [rx, rz] of [[halfW + 2.4, -4.5], [halfW + 2.6, 3.8], [3.5, -halfD - 2.6], [-2.5, halfD + 2.6]]) {
    const gy = getH(x + rx, z + rz);
    batcher.add(group, createWorldScaledBoxGeometry(2.1, 1.8, 2.1, 2), x + rx, gy + 0.45, z + rz, mReed, 0.35);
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
export function addSiloamBasinFeature(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  x: number,
  terraceY: number,
  z: number,
  getH: (px: number, pz: number) => number,
  sharedUniforms: ShaderLightingUniforms,
  stoneMat: THREE.Material,
  trimMat: THREE.Material,
): void {
  const halfW = 13.5;
  const halfD = 12.5;
  let minY = getH(x, z);
  let maxY = minY;
  for (const sx of [-halfW - 4.0, halfW + 4.0]) {
    for (const sz of [-halfD - 4.0, halfD + 4.0]) {
      const cy = getH(x + sx, z + sz);
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;
    }
  }
  const baseBot = minY - 6.0;
  const rimTop = Math.max(terraceY + 2.4, maxY + 0.6);
  const waterY = rimTop - 1.55;
  const wallH = Math.max(8.0, rimTop - baseBot);
  const midY = baseBot + wallH * 0.5;
  const deckW = 3.2;

  // Deep grounded pool floor slab + 4 enclosing terrace retaining walls
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + 6, 4.0, halfD * 2 + 6, 6), x, waterY - 2.4, z, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + deckW * 2, wallH, deckW, 6), x, midY, z - halfD - deckW * 0.5, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + deckW * 2, wallH, deckW, 6), x, midY, z + halfD + deckW * 0.5, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(deckW, wallH, halfD * 2, 6), x - halfW - deckW * 0.5, midY, z, stoneMat);
  batcher.add(group, createWorldScaledBoxGeometry(deckW, wallH, halfD * 2, 6), x + halfW + deckW * 0.5, midY, z, stoneMat);
  // Crisp coping rim framing the sunken pool
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + deckW * 2 + 0.5, 0.48, deckW + 0.4, 4), x, rimTop + 0.24, z - halfD - deckW * 0.5, trimMat);
  batcher.add(group, createWorldScaledBoxGeometry(halfW * 2 + deckW * 2 + 0.5, 0.48, deckW + 0.4, 4), x, rimTop + 0.24, z + halfD + deckW * 0.5, trimMat);
  batcher.add(group, createWorldScaledBoxGeometry(deckW + 0.4, 0.48, halfD * 2 + 0.5, 4), x - halfW - deckW * 0.5, rimTop + 0.24, z, trimMat);
  batcher.add(group, createWorldScaledBoxGeometry(deckW + 0.4, 0.48, halfD * 2 + 0.5, 4), x + halfW + deckW * 0.5, rimTop + 0.24, z, trimMat);

  // 4-step descending stone flights on North & East edges into the water
  for (let s = 0; s < 4; s += 1) {
    const sy = rimTop - 0.45 * (s + 1);
    const sh = Math.max(0.55, sy - (waterY - 1.2));
    batcher.add(group, createWorldScaledBoxGeometry(halfW * 1.5, sh, 1.3, 4), x, waterY - 1.2 + sh * 0.5, z - halfD + 0.7 + s * 1.2, trimMat);
    batcher.add(group, createWorldScaledBoxGeometry(1.3, sh, halfD * 1.5, 4), x + halfW - 0.7 - s * 1.2, waterY - 1.2 + sh * 0.5, z, trimMat);
  }

  // NE stone tunnel outlet arch
  const mDark = new THREE.MeshStandardMaterial({ color: '#14191b', roughness: 0.98 });
  batcher.add(group, createWorldScaledBoxGeometry(3.2, 2.8, 1.2, 2), x + halfW - 3.6, waterY + 1.0, z - halfD - 0.1, mDark);

  // Animated wave water surface cleanly nested inside stone coping
  const wGeo = new THREE.PlaneGeometry(halfW * 2 - 0.3, halfD * 2 - 0.3, 14, 14);
  wGeo.rotateX(-Math.PI / 2);
  const wMat = createWaveWaterMaterial(sharedUniforms, { value: 0.05 }, '#28899c', '#0d4a5e', false);
  const waterMesh = new THREE.Mesh(wGeo, wMat);
  waterMesh.position.set(x, waterY, z);
  group.add(waterMesh);
}
