import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addDetailedHouse, addTreeGroves } from '../../shared/sharedEffects';
import {
  buildFortification,
  type FortificationResult,
} from '../../shared/sharedFortification';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import { createMasonryMaterial } from '../../shared/sharedMasonry';
import {
  createAltarSmokeAndEmbers,
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';
import { addFirstTempleComplex } from './solomonTemple';

export const SOLOMON_WALL_PATH: ReadonlyArray<[number, number]> = [
  [-76, 62], [-66, 210], [-72, 390], [-56, 560], [-14, 670],
  [48, 635], [64, 520], [72, 360], [76, 200], [76, 62],
];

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

export interface SolomonWorldResult extends BuiltSceneWorld {
  fortification: FortificationResult;
}

export function buildSolomonWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  showCertainty = false,
): SolomonWorldResult {
  const heightfield = createJerusalemHeightfield('solomon');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const mats = {
    limestone: createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#f0e7d5' }),
    limestoneDark: createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#cab898' }),
    cedar: new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.82, metalness: 0.04 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d8aa43', roughness: 0.3, metalness: 0.86 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#8f6232', roughness: 0.38, metalness: 0.78 }),
    plaster: new THREE.MeshStandardMaterial({ color: '#d9cdb5', roughness: 0.9 }),
  };

  const { altarPos } = addFirstTempleComplex(group, batcher, getH, mats, {
    includeSolomonPalace: true,
    includeCourtWall: true,
    quality,
  });

  // Terrain-following ashlar-quoin Solomonic ridge wall (casemate/chamber gate analogy marked `disputed`)
  const fortification = buildFortification({
    path: SOLOMON_WALL_PATH,
    closed: false,
    getH,
    masonry: 'ashlar-quoin',
    quality,
    wallHeightM: 9.8,
    thicknessM: 4.6,
    batterRatio: 0.18,
    skirtDepthM: 10.0,
    sampleStepM: 5.0,
    tileM: 7.4,
    parapetHeightM: 1.45,
    crenellations: { style: 'merlon', spacingM: 4.2 },
    towerEveryM: 84,
    buttressEveryM: 24,
    gates: [
      { id: 'sol-east', labelKo: '동편 성문', nearX: 72.5, nearZ: 340, openingWidthM: 6.4, timberDoors: true, certainty: 'disputed' },
      { id: 'sol-south', labelKo: '남쪽 문', nearX: 17, nearZ: 652.5, openingWidthM: 6.2, timberDoors: true, certainty: 'disputed' },
    ],
    rubbleSkirt: true,
    certainty: 'disputed',
    showCertainty,
    seed: 950,
  });
  group.add(fortification.group);

  // City of David terraced houses
  const mDark = new THREE.MeshStandardMaterial({ color: '#1f1914', roughness: 0.96 });
  const rng = mulberry32(950);
  for (let i = 0; i < 65; i += 1) {
    const hz = 225 + rng() * 410;
    const hx = -44 + rng() * 94;
    const hy = getH(hx, hz);
    addDetailedHouse(
      group,
      batcher,
      hx,
      hy,
      hz,
      8 + rng() * 7,
      8 + rng() * 6,
      4.5 + rng() * 4.0,
      (rng() - 0.5) * 0.35,
      rng() > 0.3 ? mats.plaster : mats.limestoneDark,
      mats.limestone,
      mats.limestoneDark,
      mDark,
      { pergola: i % 4 === 0, woodMat: mats.cedar, skirtDepth: 11 },
    );
  }

  // Gihon Spring marker basin at historical Kidron floor (80, 555) Y=24.3
  const mWater = new THREE.MeshStandardMaterial({ color: '#2b7b94', roughness: 0.25, metalness: 0.15 });
  const gihonWater = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 1.2, 16), mWater);
  gihonWater.position.set(GIHON_SPRING_X, GIHON_WATER_Y - 0.4, GIHON_SPRING_Z);
  group.add(gihonWater);
  batcher.add(group, createWorldScaledBoxGeometry(19, 4.5, 19, 6), GIHON_SPRING_X, GIHON_WATER_Y - 2.6, GIHON_SPRING_Z, mats.limestoneDark);

  // Olive & cypress groves along Mt. of Olives
  const oliveCoords: Array<[number, number, number]> = [];
  const cypressCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 80; i += 1) {
    const tx = 360 + rng() * 520;
    const tz = -340 + rng() * 760;
    const sc = 0.85 + rng() * 0.6;
    if (i % 5 === 0) cypressCoords.push([tx, tz, sc]);
    else oliveCoords.push([tx, tz, sc]);
  }
  addTreeGroves(group, oliveCoords, getH, 'olive');
  addTreeGroves(group, cypressCoords, getH, 'cypress');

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
    fortification,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
    },
  };
}
