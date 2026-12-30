import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addDetailedHouse, addPitchedTent, createCampfirePoints } from '../../shared/sharedEffects';
import {
  addCertaintyBeacon,
  buildFortification,
  type FortificationResult,
} from '../../shared/sharedFortification';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import { createMasonryMaterial } from '../../shared/sharedMasonry';
import { createRubbleSkirtInstanced } from '../../shared/sharedRocks';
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
  SILOAM_CENTER_X,
  SILOAM_CENTER_Z,
  SILOAM_TERRACE_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';
import { addFirstTempleComplex } from './solomonTemple';

export const BROAD_WALL_POS = { x: -370, z: 255, thicknessM: 7.0, lengthM: 120 } as const;

export const HEZEKIAH_WALL_PATH: ReadonlyArray<[number, number]> = [
  [-76, 62],
  [-245, 165],
  [-315, 232],
  [BROAD_WALL_POS.x, BROAD_WALL_POS.z], // Integrated 7.0m Broad Wall runs right on outer line!
  [-432, 282],
  [-465, 510],
  [-360, 725],
  [-110, 845],
  [-10, 825],
  [68, 560],
  [74, 290],
  [76, 62],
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

export interface HezekiahWorldResult extends BuiltSceneWorld {
  fortification: FortificationResult;
}

export function buildHezekiahWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  getSiegeHighlight: () => boolean = () => false,
  showCertainty = false,
): HezekiahWorldResult {
  const heightfield = createJerusalemHeightfield('hezekiah');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const mats = {
    limestone: createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#e6dcc6' }),
    limestoneDark: createMasonryMaterial('iron-age', quality),
    cedar: new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.84, metalness: 0.04 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d8aa43', roughness: 0.3, metalness: 0.86 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#8f6232', roughness: 0.38, metalness: 0.78 }),
    plaster: new THREE.MeshStandardMaterial({ color: '#e2d7c2', roughness: 0.88 }),
  };

  // Reuse First Temple module (now with flush yatsia + 3-stone/1-cedar inner court!)
  const { altarPos } = addFirstTempleComplex(group, batcher, getH, mats, {
    includeSolomonPalace: true,
    includeCourtWall: true,
    quality,
  });

  // Integrated Iron Age Fortification Circuit — OPEN north at Temple Terrace (NO 152m closing edge!)
  const fortification = buildFortification({
    path: HEZEKIAH_WALL_PATH,
    closed: false,
    getH,
    masonry: 'iron-age',
    quality,
    wallHeightM: 10.2,
    thicknessM: 4.6,
    thicknessOverrides: [
      { x: BROAD_WALL_POS.x, z: BROAD_WALL_POS.z, radiusM: 68, thicknessM: BROAD_WALL_POS.thicknessM },
    ],
    batterRatio: 0.22,
    skirtDepthM: 10.0,
    sampleStepM: 5.0,
    tileM: 7.4,
    parapetHeightM: 1.55,
    crenellations: { style: 'lachish-shield', spacingM: 4.2 },
    towerEveryM: 88,
    buttressEveryM: 26,
    gates: [
      { id: 'hez-corner', labelKo: '모퉁이 문', nearX: -448, nearZ: 396, openingWidthM: 6.4, timberDoors: true, certainty: 'probable' },
      { id: 'hez-valley', labelKo: '골짜기 문', nearX: -412, nearZ: 618, openingWidthM: 6.4, timberDoors: true, certainty: 'probable' },
      { id: 'hez-fountain', labelKo: '샘문', nearX: -144.3, nearZ: 828.5, openingWidthM: 6.0, timberDoors: true, certainty: 'probable' },
    ],
    rubbleSkirt: true,
    certainty: 'probable',
    showCertainty,
    seed: 701,
  });
  group.add(fortification.group);

  // Demolished Iron Age house foundations cleanly INSIDE the 7m Broad Wall (Isa 22:10!)
  const demolRubble: Array<[number, number]> = [];
  for (let i = 0; i < 6; i += 1) {
    const dx = BROAD_WALL_POS.x - 20 + i * 16;
    const dz = BROAD_WALL_POS.z + 32 + (i % 2) * 8;
    const dy = Math.min(getH(dx, dz), getH(dx + 4, dz + 3));
    batcher.add(group, createWorldScaledBoxGeometry(9.5, 2.8, 1.4, 3), dx, dy + 0.9, dz, mats.limestoneDark, 0.35);
    batcher.add(group, createWorldScaledBoxGeometry(1.4, 2.6, 7.2, 3), dx + 4.1, dy + 0.8, dz + 2.9, mats.limestoneDark, 0.35);
    demolRubble.push([dx - 2, dz + 4], [dx + 3, dz - 3]);
  }
  group.add(createRubbleSkirtInstanced(demolRubble, getH, mats.limestoneDark, 70109, [0.75, 1.5]));

  if (showCertainty) {
    // Excavated Broad Wall stretch is archaeologically CERTAIN!
    addCertaintyBeacon(group, BROAD_WALL_POS.x, getH(BROAD_WALL_POS.x, BROAD_WALL_POS.z), BROAD_WALL_POS.z, 34, 'certain', getH);
  }

  // City of David + dense Western Hill (Mishneh) refugee housing
  const mDark = new THREE.MeshStandardMaterial({ color: '#1f1914', roughness: 0.96 });
  const rng = mulberry32(701);
  for (let i = 0; i < 126; i += 1) {
    const inWest = i >= 48;
    const hx = inWest ? -405 + rng() * 290 : -45 + rng() * 96;
    const hz = inWest ? 295 + rng() * 410 : 210 + rng() * 520;
    const hy = getH(hx, hz);
    addDetailedHouse(
      group,
      batcher,
      hx,
      hy,
      hz,
      8 + rng() * 8.5,
      8 + rng() * 7.5,
      4.2 + rng() * 4.5,
      (rng() - 0.5) * 0.4,
      rng() > 0.35 ? mats.plaster : mats.limestoneDark,
      mats.limestone,
      mats.limestoneDark,
      mDark,
      { pergola: i % 5 === 0, woodMat: mats.cedar, skirtDepth: 12 },
    );
  }

  // Hezekiah's Tunnel glowing cyan surface route markers: Gihon (80, 555) -> Siloam (-40, 815)
  const mTunnel = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });
  const mWater = new THREE.MeshStandardMaterial({ color: '#2b7b94', roughness: 0.25, metalness: 0.15 });
  const gihonWater = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 1.2, 16), mWater);
  gihonWater.position.set(GIHON_SPRING_X, GIHON_WATER_Y - 0.4, GIHON_SPRING_Z);
  group.add(gihonWater);
  const siloamWater = new THREE.Mesh(new THREE.BoxGeometry(22, 1.2, 22), mWater);
  siloamWater.position.set(SILOAM_CENTER_X, SILOAM_TERRACE_Y + 1.5, SILOAM_CENTER_Z - 14);
  group.add(siloamWater);

  const tunnelPts: ReadonlyArray<[number, number]> = [
    [GIHON_SPRING_X, GIHON_SPRING_Z],
    [45, 595],
    [68, 650],
    [12, 705],
    [-25, 755],
    [SILOAM_CENTER_X, SILOAM_CENTER_Z],
  ];
  for (let i = 0; i < tunnelPts.length - 1; i += 1) {
    const [x0, z0] = tunnelPts[i];
    const [x1, z1] = tunnelPts[i + 1];
    const steps = 4;
    for (let s = 0; s < steps; s += 1) {
      const t = (s + 0.5) / steps;
      const tx = x0 + (x1 - x0) * t;
      const tz = z0 + (z1 - z0) * t;
      batcher.add(group, createWorldScaledBoxGeometry(3.4, 2.2, 3.4, 2), tx, getH(tx, tz) + 1.5, tz, mTunnel);
    }
  }

  // Distant Assyrian siege camp pitched tents + campfires (NW ridge outside Broad Wall)
  const mTent = new THREE.MeshStandardMaterial({ color: '#5c342e', roughness: 0.92 });
  const siegeFires: Array<[number, number, number]> = [];
  for (let i = 0; i < 20; i += 1) {
    const tx = -760 + rng() * 190;
    const tz = -310 + rng() * 220;
    const ty = getH(tx, tz);
    addPitchedTent(group, batcher, tx, ty, tz, 9, 12, 6, rng() * 0.4, mTent, mats.cedar);
    if (i % 4 === 0) siegeFires.push([tx + 5, getH(tx + 5, tz + 4) + 0.25, tz + 4]);
  }
  const campfires = createCampfirePoints(siegeFires, 1.15);
  group.add(campfires.points);

  const { points: smokePoints, material: altarParticleMat } = createAltarSmokeAndEmbers(
    new THREE.Vector3(...altarPos),
  );
  altarParticleMat.uniforms.uNightFactor = sharedUniforms.uNightFactor;
  group.add(smokePoints);

  batcher.flush();
  const siegeCampY = getH(-665, -200);
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    altarLightPos: altarPos,
    altarParticleMat,
    fortification,
    eventLight: getSiegeHighlight()
      ? { position: [-665, siegeCampY + 40, -200], color: '#ff6b35', radius: 340, intensity: 1.6 }
      : null,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
      campfires.update(elapsedSec);
    },
  };
}
