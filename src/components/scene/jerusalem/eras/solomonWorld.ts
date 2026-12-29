import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import {
  createAltarSmokeAndEmbers,
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import { createMarbleTextureSet } from '../../shared/sharedTextures';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';
import { addFirstTempleComplex } from './solomonTemple';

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

export function buildSolomonWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
): BuiltSceneWorld {
  const heightfield = createJerusalemHeightfield('solomon');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const ashlarTex = createMarbleTextureSet(2, 2);
  const mats = {
    limestone: new THREE.MeshStandardMaterial({ color: '#dfd2b8', roughness: 0.85, metalness: 0.02, ...ashlarTex }),
    limestoneDark: new THREE.MeshStandardMaterial({ color: '#b7a688', roughness: 0.9, metalness: 0.01 }),
    cedar: new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.82, metalness: 0.04 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d8aa43', roughness: 0.3, metalness: 0.86 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#8f6232', roughness: 0.38, metalness: 0.78 }),
    plaster: new THREE.MeshStandardMaterial({ color: '#e6dcc6', roughness: 0.88, metalness: 0.01 }),
  };

  const { altarPos } = addFirstTempleComplex(group, batcher, getH, mats, {
    includeSolomonPalace: true,
    includeCourtWall: true,
  });

  // Solomonic Ophel & City of David ridge wall (no Western Hill expansion yet!)
  const wallPts: ReadonlyArray<[number, number]> = [
    [-76, 62], [-66, 210], [-72, 390], [-56, 560], [-14, 670],
    [48, 635], [64, 520], [72, 360], [76, 200], [76, 62],
  ];
  for (let i = 0; i < wallPts.length - 1; i += 1) {
    const [x0, z0] = wallPts[i];
    const [x1, z1] = wallPts[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const my = Math.min(getH(x0, z0), getH(x1, z1));
    const topY = Math.max(getH(x0, z0), getH(x1, z1)) + 12;
    const h = topY - my + 12;
    batcher.add(
      group,
      createWorldScaledBoxGeometry(len + 4, h, 4.6, 10),
      mx,
      my + h * 0.5 - 8,
      mz,
      mats.limestoneDark,
      -Math.atan2(dz, dx),
    );
  }

  // City of David terraced houses (compact ridge settlement)
  const rng = mulberry32(950);
  for (let i = 0; i < 65; i += 1) {
    const hz = 225 + rng() * 410;
    const hx = -44 + rng() * 94;
    const hy = getH(hx, hz);
    const w = 8 + rng() * 7;
    const d = 8 + rng() * 6;
    const h = 4.5 + rng() * 4.0;
    batcher.add(
      group,
      createWorldScaledBoxGeometry(w, h + 10, d, 6),
      hx,
      hy + (h - 10) * 0.5,
      hz,
      rng() > 0.3 ? mats.plaster : mats.limestoneDark,
      (rng() - 0.5) * 0.35,
    );
  }

  // Gihon Spring marker basin at historical Kidron floor (80, 555) Y=24.3
  const mWater = new THREE.MeshStandardMaterial({ color: '#2b7b94', roughness: 0.25, metalness: 0.15 });
  const gihonWater = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 1.2, 16), mWater);
  gihonWater.position.set(GIHON_SPRING_X, GIHON_WATER_Y - 0.4, GIHON_SPRING_Z);
  group.add(gihonWater);
  batcher.add(group, createWorldScaledBoxGeometry(19, 4.5, 19, 6), GIHON_SPRING_X, GIHON_WATER_Y - 2.6, GIHON_SPRING_Z, mats.limestoneDark);

  // Olive groves along Mt. of Olives
  const treeCount = 64;
  const trunkGeo = new THREE.CylinderGeometry(0.4, 0.55, 5, 6);
  const canopyGeo = new THREE.DodecahedronGeometry(4.2, 1);
  const mTrunk = new THREE.MeshStandardMaterial({ color: '#5b422a', roughness: 0.94 });
  const mLeaf = new THREE.MeshStandardMaterial({ color: '#5c6b42', roughness: 0.88 });
  const trunks = new THREE.InstancedMesh(trunkGeo, mTrunk, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, mLeaf, treeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i += 1) {
    const tx = 360 + rng() * 520;
    const tz = -340 + rng() * 760;
    const ty = getH(tx, tz);
    const sc = 0.85 + rng() * 0.6;
    dummy.position.set(tx, ty + 2.2 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, ty + 5.8 * sc, tz);
    dummy.scale.set(sc * 1.2, sc * 0.78, sc * 1.1);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  group.add(trunks);
  group.add(canopies);

  // Altar smoke & fire embers
  const { points: smokePoints, material: altarParticleMat } = createAltarSmokeAndEmbers(
    new THREE.Vector3(...altarPos),
  );
  altarParticleMat.uniforms.uNightFactor = sharedUniforms.uNightFactor;
  group.add(smokePoints);

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    altarLightPos: altarPos,
    altarParticleMat,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
    },
  };
}
