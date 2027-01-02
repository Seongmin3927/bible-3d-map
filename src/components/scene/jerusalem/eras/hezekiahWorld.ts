import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addPitchedTent, createCampfirePoints } from '../../shared/sharedEffects';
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
import {
  createUrbanGroundMaskTexture,
  generateAlleyNetwork,
  populateWalledCityFabric,
  type PlacedHouseRecord,
} from '../../shared/sharedHouseKit';
import { cloneMasonryMaterial, createMasonryMaterial } from '../../shared/sharedMasonry';
import { addSegmentedTerraceWall, createRubbleSkirtInstanced } from '../../shared/sharedRocks';
import { createNaturalQuarryRockMaterial } from '../../jerusalemShaders';
import {
  createAltarSmokeAndEmbers,
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import {
  addGihonSpringFeature,
  addSiloamBasinFeature,
  type SiloamBasinMetrics,
} from '../../shared/sharedWaterFeatures';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import { addFigures } from '../../shared/sharedPeople';
import { BC_LANDSCAPE, addBcGroves, addRockLedges, createCityTerrainAxes } from './bcLandscape';
import {
  HEZEKIAH_SILOAM_X,
  HEZEKIAH_SILOAM_Z,
  createHezekiahHeightfield,
  createTunnelCurve,
  createTunnelSectionMesh,
  sampleTunnel,
  type TunnelStation,
} from './hezekiahTunnel';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  SILOAM_TERRACE_Y,
} from '../../jerusalemMath';
import { addFirstTempleComplex } from './solomonTemple';

export const BROAD_WALL_POS = { x: -370, z: 255, thicknessM: 7.0, lengthM: 120 } as const;
export { HEZEKIAH_SILOAM_X, HEZEKIAH_SILOAM_Z };

export const HEZEKIAH_WALL_PATH: ReadonlyArray<[number, number]> = [
  [-76, 62],
  [-245, 165],
  [-315, 232],
  [BROAD_WALL_POS.x, BROAD_WALL_POS.z],
  [-432, 282],
  [-465, 510],
  [-360, 725],
  [-110, 845],
  [-10, 825],
  [68, 560],
  [74, 290],
  [76, 62],
];

const HEZEKIAH_WALL_POLY: ReadonlyArray<[number, number]> = [
  ...HEZEKIAH_WALL_PATH,
  [-76, 62],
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
  placedHouses: PlacedHouseRecord[];
  siloamMetrics: SiloamBasinMetrics;
  tunnelYProfile: number[];
  tunnelStations: TunnelStation[];
}

export function buildHezekiahWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  getSiegeHighlight: () => boolean = () => false,
  showCertainty = false,
  showTunnel = false,
): HezekiahWorldResult {
  const getH = createHezekiahHeightfield();
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const hezStreets: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [[0, 175], [-6, 420], [-20, 620], [HEZEKIAH_SILOAM_X + 4, HEZEKIAH_SILOAM_Z - 18]],
    [[-395, 610], [-245, 510], [-115, 420], [-6, 420]],
    [[-340, 320], [-245, 420], [-225, 635]],
    [[-390, 440], [-255, 420], [-140, 450]],
    [[-330, 650], [-210, 600], [-95, 620]],
  ];
  const hezExclusions = [
    { x: 0, z: 101, radiusM: 64 },
    { x: 0, z: -25, radiusM: 94 },
    { x: HEZEKIAH_SILOAM_X, z: HEZEKIAH_SILOAM_Z, radiusM: 36 },
    { x: BROAD_WALL_POS.x + 25, z: BROAD_WALL_POS.z + 36, radiusM: 36 },
  ];
  const hezBounds = { minX: -455, maxX: 65, minZ: 185, maxZ: 825 };
  const hezAlleys = generateAlleyNetwork(HEZEKIAH_WALL_POLY, HEZEKIAH_WALL_PATH, hezBounds, hezStreets, hezExclusions, {
    rowSpacingM: 23.8,
    crossSpacingM: 52.0,
    wallClearanceM: 9.5,
    streetClearanceM: 4.8,
  });
  const segs = quality === 'cinematic' ? 176 : 128;
  const urbanMaskTex = createUrbanGroundMaskTexture(HEZEKIAH_WALL_POLY, hezStreets, hezExclusions, 256, hezAlleys);
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0, urbanMaskTex, { landscape: BC_LANDSCAPE, valleyFill: 0.22 });
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH, createCityTerrainAxes(segs, -520, 170, -140, 870)), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const mPlaster = createMasonryMaterial('plaster', quality, { tintHex: '#cfc0a6' });
  const mPlasterWarm = mPlaster.clone();
  mPlasterWarm.color.set('#c2b196');
  const mFlagstone = createMasonryMaterial('flagstone', quality);
  mFlagstone.envMapIntensity = 0.32;
  const mats = {
    limestone: createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#e2d7c2' }),
    limestoneDark: createMasonryMaterial('iron-age', quality),
    cedar: new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.84, metalness: 0.04 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d8aa43', roughness: 0.3, metalness: 0.86 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#8f6232', roughness: 0.38, metalness: 0.78 }),
    plaster: mPlaster,
    flagstone: mFlagstone,
  };
  const mBasement = createMasonryMaterial('fieldstone', quality, { tintHex: '#bdb099' });
  // Share ONE flagstone CanvasTexture set AND preserve `onBeforeCompile` world-space weathering!
  const mPave = cloneMasonryMaterial(mFlagstone, '#c4b69c');
  mPave.envMapIntensity = 0.32;
  const mRoof = new THREE.MeshStandardMaterial({ color: '#9e886c', roughness: 0.96 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });
  const mJar = new THREE.MeshStandardMaterial({ color: '#a86942', roughness: 0.86 });
  const mRock = new THREE.MeshStandardMaterial({ color: '#8d7e68', roughness: 0.95 });
  const mAwning = new THREE.MeshStandardMaterial({ color: '#9e7b54', roughness: 0.94 });

  const { altarPos } = addFirstTempleComplex(group, batcher, getH, mats, {
    includeSolomonPalace: true,
    includeCourtWall: true,
    quality,
    sharedUniforms,
  });

  // Integrated Iron Age Fortification Circuit (world-scaled UVs on ALL towers/merlons/buttresses!)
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
  for (let i = 0; i < 23; i += 1) {
    const row = Math.floor(i / 5);
    const west = i >= 15; // second belt behind the corner wall
    const dx = west ? -414 + (i % 2) * 15 - Math.floor((i - 15) / 2) * 3 : BROAD_WALL_POS.x - 12 + (i % 5) * 14.5 + row * 5;
    const dz = west ? 298 + Math.floor((i - 15) / 2) * 15 : BROAD_WALL_POS.z + 23 + row * 15 + (i % 2) * 3;
    const dy = Math.min(getH(dx, dz), getH(dx + 4, dz + 3));
    batcher.add(group, createWorldScaledBoxGeometry(9.5, 2.8, 1.4, 3), dx, dy + 0.9, dz, mats.limestoneDark, 0.35);
    batcher.add(group, createWorldScaledBoxGeometry(1.4, 2.6, 7.2, 3), dx + 4.1, dy + 0.8, dz + 2.9, mats.limestoneDark, 0.35);
    demolRubble.push([dx - 2, dz + 4], [dx + 3, dz - 3]);
  }
  group.add(createRubbleSkirtInstanced(demolRubble, (rx, rz) => getH(rx, rz) - 0.3, mats.limestoneDark, 70109, [0.75, 1.5]));
  if (showCertainty) {
    addCertaintyBeacon(group, BROAD_WALL_POS.x, getH(BROAD_WALL_POS.x, BROAD_WALL_POS.z), BROAD_WALL_POS.z, 34, 'certain', getH);
  }

  // Carved Gihon Spring + Sunken Stepped Stone Siloam Pool strictly INSIDE south wall!
  addGihonSpringFeature(
    group,
    batcher,
    GIHON_SPRING_X,
    GIHON_WATER_Y,
    GIHON_SPRING_Z,
    getH,
    sharedUniforms,
    quality,
    mats.limestoneDark,
    mRock,
  );
  const siloamMetrics = addSiloamBasinFeature(
    group,
    batcher,
    HEZEKIAH_SILOAM_X,
    SILOAM_TERRACE_Y,
    HEZEKIAH_SILOAM_Z,
    getH,
    sharedUniforms,
    mats.limestoneDark,
    mats.limestone,
  );

  // Siloam Tunnel: one falling gradient from Gihon to the pool, entirely inside the ridge
  const tunnelCurve = createTunnelCurve(siloamMetrics.waterY);
  const tunnelStations = sampleTunnel(tunnelCurve, getH);
  const tunnelYProfile = Array.from({ length: 32 }, (_, i) => tunnelCurve.getPointAt(i / 31).y);

  // The one vertical shaft known on the real tunnel lies near its southern end
  const shaft = tunnelStations[Math.round(tunnelStations.length * 0.8)];
  {
    const [wx, wz] = [shaft.x, shaft.z];
    let lo = getH(wx, wz);
    let hi = lo;
    for (const ax of [-2.2, 2.2]) {
      for (const az of [-2.2, 2.2]) {
        lo = Math.min(lo, getH(wx + ax, wz + az));
        hi = Math.max(hi, getH(wx + ax, wz + az));
      }
    }
    const padTop = hi + 0.18;
    batcher.add(group, createWorldScaledBoxGeometry(4.6, padTop - lo + 2, 4.6, 4), wx, (padTop + lo - 2) * 0.5, wz, mats.flagstone);
    for (const [ox, oz, w, d] of [[0, -0.95, 2.5, 0.6], [0, 0.95, 2.5, 0.6], [-0.95, 0, 0.6, 1.3], [0.95, 0, 0.6, 1.3]] as const) {
      batcher.add(group, createWorldScaledBoxGeometry(w, 0.75, d, 2), wx + ox, padTop + 0.37, wz + oz, mats.limestoneDark);
    }
    batcher.add(group, createWorldScaledBoxGeometry(1.3, 0.06, 1.3, 2), wx, padTop + 0.12, wz, mDark);
    batcher.add(group, createWorldScaledBoxGeometry(2.9, 0.16, 0.16, 2), wx, padTop + 0.84, wz + 0.2, mats.cedar);
  }

  if (showTunnel) group.add(createTunnelSectionMesh(tunnelStations, shaft.s, sharedUniforms));

  // Dense lane-and-lot party-wall refugee city fabric strictly INSIDE `HEZEKIAH_WALL_POLY`!
  const placedHouses = populateWalledCityFabric(group, batcher, {
    wallPoly: HEZEKIAH_WALL_POLY,
    wallPath: HEZEKIAH_WALL_PATH,
    bounds: hezBounds,
    streetPaths: hezStreets,
    alleyPaths: hezAlleys,
    exclusions: [...hezExclusions, { x: shaft.x, z: shaft.z, radiusM: 5 }],
    targetHouses: 1182,
    heroCompactCap: 80,
    treeCount: 46,
    clearanceM: 12.0,
    lotWidthRange: [8.8, 11.4],
    lotDepthRange: [7.8, 10.2],
    seed: 701,
    getH,
    mats: {
      basement: mBasement,
      wall: mats.plaster,
      wallAlt: mPlasterWarm,
      trim: mats.limestone,
      roof: mRoof,
      wood: mats.cedar,
      dark: mDark,
      jar: mJar,
      awning: mAwning,
    },
    paveMat: mPave,
  });

  // Farmed slopes outside the walls: terraces, bedrock ledges and olive groves
  const hezHillRng = mulberry32(7019);
  for (const [tx, tz, len, ang] of [
    [-510, 520, 44, 1.35], [-490, 620, 38, 1.42], [138, 480, 42, 1.52], [145, 610, 36, 1.48], [-280, 895, 42, 0.12],
    [-470, 330, 52, 1.2], [-500, 420, 46, 1.4], [150, 700, 40, 1.35],
  ] as const) {
    addSegmentedTerraceWall(group, batcher, tx, tz, len, ang, getH, mBasement, 6.5);
  }
  const hezBoulders: Array<[number, number]> = [];
  for (let b = 0; b < 40; b += 1) {
    const bx = b < 22 ? -620 + hezHillRng() * 170 : 112 + hezHillRng() * 150;
    hezBoulders.push([bx, 250 + hezHillRng() * 560]);
  }
  const mSlopeRock = createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4');
  group.add(createRubbleSkirtInstanced(hezBoulders, (bx, bz) => getH(bx, bz) - 0.35, mSlopeRock, 70177, [0.7, 1.9]));
  addRockLedges(
    group,
    [
      [-470, 250, 9, 3.2, 3.2, 1], [-505, 360, 8, 3, 3, 2], [-540, 470, 10, 3.4, 3.4, 3], [104, 620, 8, 2.8, 2.6, 4],
      [112, 410, 9, 3, 3, 5], [96, 712, 8, 2.8, 2.6, 6], [-420, 205, 8, 3, 2.8, 7], [-330, 840, 9, 3, 3, 8],
    ].map(([x, z, length, depth, height, seed]) => ({ x, z, length, depth, height, seed })),
    getH,
    sharedUniforms,
  );
  addBcGroves(group, getH, {
    rng: hezHillRng,
    wallPath: HEZEKIAH_WALL_PATH,
    groves: [[-545, 420, 62, 10], [-560, 560, 60, 9], [205, 560, 66, 11], [190, 380, 60, 8], [-470, 170, 50, 6], [330, 250, 90, 5]],
    avoid: (x, z) => Math.hypot(x - GIHON_SPRING_X, z - GIHON_SPRING_Z) < 22,
  });
  addFigures(
    group,
    [
      { x: BROAD_WALL_POS.x + 18, z: BROAD_WALL_POS.z + 31, rot: 2.6, pose: 'carry' },
      { x: BROAD_WALL_POS.x + 24, z: BROAD_WALL_POS.z + 35, rot: 2.4, pose: 'carry' },
      { x: BROAD_WALL_POS.x + 9, z: BROAD_WALL_POS.z + 29, rot: 0.6 },
      { x: BROAD_WALL_POS.x + 38, z: BROAD_WALL_POS.z + 30, rot: -2.2, pose: 'carry' },
      { x: shaft.x + 3.4, z: shaft.z + 1.2, rot: -1.6 },
      { x: HEZEKIAH_SILOAM_X + 22, z: HEZEKIAH_SILOAM_Z - 8, rot: -1.8 },
      { x: HEZEKIAH_SILOAM_X - 23, z: HEZEKIAH_SILOAM_Z + 4, rot: 1.5 },
    ],
    getH,
  );

  // Distant Assyrian siege camp pitched tents + campfires (NW ridge outside Broad Wall)
  const rng = mulberry32(702);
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
    placedHouses,
    siloamMetrics,
    tunnelYProfile,
    tunnelStations,
    eventLight: getSiegeHighlight()
      ? { position: [-665, siegeCampY + 40, -200], color: '#ff6b35', radius: 340, intensity: 1.6 }
      : null,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
      campfires.update(elapsedSec);
    },
  };
}
