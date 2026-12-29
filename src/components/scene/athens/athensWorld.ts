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
  type ShaderLightingUniforms,
} from '../shared/sharedShaders';
import { createMarbleTextureSet, createTerracottaTextureSet } from '../shared/sharedTextures';
import {
  ATHENS_HALF_EXTENT,
  ATHENS_LANDMARKS,
  ATHENS_TERRAIN_EXTENT,
  getAthensHeight,
} from './athensMath';

function buildAthensTerrainGeo(segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  for (let iz = 0; iz < n; iz += 1) {
    const v = iz / segments;
    const z = -ATHENS_HALF_EXTENT + v * ATHENS_TERRAIN_EXTENT;
    for (let ix = 0; ix < n; ix += 1) {
      const u = ix / segments;
      const x = -ATHENS_HALF_EXTENT + u * ATHENS_TERRAIN_EXTENT;
      const idx = iz * n + ix;
      pos[idx * 3] = x;
      pos[idx * 3 + 1] = getAthensHeight(x, z);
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
 * Strict AD 50 Athens — Paul on the Areopagus (Acts 17:16-34):
 *  - Acropolis plateau w/ Parthenon & Erechtheion silhouettes
 *  - Classical Agora stoas (Stoa of Attalos & Stoa Basileios reference)
 *  - Areopagus rocky hill & altar to an unknown god (note plural literature refs!)
 *  - Strictly EXCLUDES AD 132 Hadrian's Library & AD 161 Herodes Atticus Odeon!
 */
export function buildAthensWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  apologeticsSpotlight: boolean,
): BuiltSceneWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 160 : 112;
  const terrainMat = createBiomeTerrainMaterial(sharedUniforms, {
    soilWarm: '#ad9a76',
    soilCool: '#7b6e56',
    cliffDark: '#6b655c',
    cliffLight: '#c4bcb0',
    vegColor: '#485e32',
    vegMinY: 12,
    vegStrength: 0.42,
    noiseScale: 0.006,
  });
  const terrainMesh = new THREE.Mesh(buildAthensTerrainGeo(segs), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const marbleTex = createMarbleTextureSet(2, 2);
  const roofTex = createTerracottaTextureSet(2, 2);
  const mMarble = new THREE.MeshStandardMaterial({ color: '#ece5d6', roughness: 0.52, metalness: 0.04, ...marbleTex });
  const mStone = new THREE.MeshStandardMaterial({ color: '#b5ada0', roughness: 0.88 });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#ad5e3c', roughness: 0.82, ...roofTex });
  const mBronze = new THREE.MeshStandardMaterial({ color: '#8f6536', roughness: 0.42, metalness: 0.72 });

  // 1. Acropolis retaining walls seated snugly INSIDE the limestone mesa (zero overhang!)
  const [acx, acy, acz] = ATHENS_LANDMARKS.acropolis;
  batcher.add(group, createWorldScaledBoxGeometry(148, 46, 74, 12), acx, acy - 21, acz, mStone);

  // Parthenon (stylobate + cella + entablature + colonnade)
  const px = acx + 12;
  const pz = acz + 8;
  batcher.add(group, createWorldScaledBoxGeometry(62, 3.2, 30, 8), px, acy + 3.2, pz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(48, 12.2, 18, 8), px, acy + 10.6, pz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(62, 3.0, 30, 8), px, acy + 18.2, pz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(60, 2.4, 24, 8), px, acy + 20.8, pz, mRoof);

  // Parthenon Doric peristyle (InstancedMesh)
  const doricGeo = createFlutedColumnGeometry(0.92, 12.4, 8);
  const pCols: Array<[number, number]> = [];
  for (let i = -3; i <= 3; i += 1) {
    pCols.push([px + i * 9, pz - 12.5], [px + i * 9, pz + 12.5]);
  }
  for (let j = -1; j <= 1; j += 1) {
    pCols.push([px - 27, pz + j * 8.2], [px + 27, pz + j * 8.2]);
  }
  const parthCols = new THREE.InstancedMesh(doricGeo, mMarble, pCols.length);
  parthCols.castShadow = true;
  const dummy = new THREE.Object3D();
  pCols.forEach(([cx, cz], idx) => {
    dummy.position.set(cx, acy + 10.8, cz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    parthCols.setMatrixAt(idx, dummy.matrix);
  });
  parthCols.instanceMatrix.needsUpdate = true;
  group.add(parthCols);

  // Erechtheion (north side of Acropolis)
  batcher.add(group, createWorldScaledBoxGeometry(24, 9.5, 13, 6), acx - 10, acy + 6.5, acz - 22, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(26, 1.5, 15, 6), acx - 10, acy + 12.0, acz - 22, mRoof);
  // Propylaea western gateway
  batcher.add(group, createWorldScaledBoxGeometry(16, 12.5, 32, 6), acx - 58, acy + 7.5, acz + 2, mMarble);

  // 2. Areopagus rocky hill (Acts 17:19-22) + carved rock steps & Altar to an Unknown God
  const [arx, ary, arz] = ATHENS_LANDMARKS.areopagus;
  batcher.add(group, createWorldScaledBoxGeometry(12, 2.2, 6, 3), arx + 14, ary + 0.8, arz - 12, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(3.2, 3.8, 3.2, 2), arx - 4, ary + 1.9, arz + 2, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(3.6, 0.7, 3.6, 2), arx - 4, ary + 4.1, arz + 2, mBronze);

  // 3. Classical Agora (Stoa of Attalos east, Stoa Basileios north — NO Hadrian's Library!)
  const [agx, agy, agz] = ATHENS_LANDMARKS.agora;
  batcher.add(group, createWorldScaledBoxGeometry(92, 1.0, 92, 10), agx, agy + 0.3, agz, mStone);
  // Stoa of Attalos (two-story eastern colonnade)
  batcher.add(group, createWorldScaledBoxGeometry(14, 13, 86, 8), agx + 42, agy + 6.8, agz, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(16, 1.8, 88, 8), agx + 42, agy + 14.0, agz, mRoof);
  // Stoa Basileios (possible council meeting spot vs Areopagus rock!)
  batcher.add(group, createWorldScaledBoxGeometry(44, 8.5, 11, 6), agx - 16, agy + 4.5, agz - 42, mMarble);
  batcher.add(group, createWorldScaledBoxGeometry(46, 1.4, 12.5, 6), agx - 16, agy + 9.4, agz - 42, mRoof);

  // Soft vertical beam spotlighting the Areopagus during apologetics toggle
  let spotlightBeam: THREE.Mesh | null = null;
  if (apologeticsSpotlight) {
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffe59c',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    spotlightBeam = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 15, 130, 14, 1, true), beamMat);
    spotlightBeam.position.set(arx - 4, ary + 65, arz + 2);
    group.add(spotlightBeam);
  }

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getAthensHeight,
    eventLight: apologeticsSpotlight
      ? { position: [arx - 4, ary + 28, arz + 2], color: '#ffe099', radius: 190, intensity: 2.8 }
      : null,
  };
}
