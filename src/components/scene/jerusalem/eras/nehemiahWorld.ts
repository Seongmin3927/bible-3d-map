import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import {
  addCertaintyBeacon,
  buildFortification,
  minDistToPolyline,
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
  addHillsideCompoundHouse,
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
import { addFigures, type FigureSpec } from '../../shared/sharedPeople';
import { BC_LANDSCAPE, addBcGroves, addRockLedges, createCityTerrainAxes } from './bcLandscape';
import { addRepairWorksites, addRuinedLot, type WorksiteResult } from './nehemiahWorksites';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  SILOAM_TERRACE_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';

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

/**
 * Nehemiah's 52-day rebuilt Jerusalem (~BC 445 — M27.5 Game-QA Remaster):
 *  - World-UV patched fortification wall, 9 straight-segment gates, timber scaffolding.
 *  - Dense eastern-ridge AA hillside compounds, stepped stone spine street & courtyard trees.
 *  - Carved rock-grotto Gihon Spring + sunken stepped stone Siloam Pool inside southern wall.
 */
export const NEHEMIAH_SILOAM_X = -42;
export const NEHEMIAH_SILOAM_Z = 782;

export const NEHEMIAH_WALL_PATH: ReadonlyArray<[number, number]> = [
  [-76, -135], [88, -135], [94, 40], [84, 240], [74, 540], [42, 645],
  [8, 760], [-42, 824], [-82, 780], [-68, 690], [-56, 610], [-78, 340], [-82, 40], [-76, -135],
];

export const NEHEMIAH_GATES: ReadonlyArray<{ id: string; labelKo: string; x: number; z: number }> = [
  { id: 'sheep', labelKo: '양문', x: 18, z: -135 },
  { id: 'fish', labelKo: '어문', x: -50, z: -135 },
  { id: 'old', labelKo: '옛 문', x: -81, z: 120 },
  { id: 'valley', labelKo: '골짜기 문', x: -72, z: 410 },
  { id: 'dung', labelKo: '분문', x: -62, z: 650 },
  { id: 'fountain', labelKo: '샘문', x: -17, z: 792 },
  { id: 'water', labelKo: '수문', x: 75, z: 505 },
  { id: 'horse', labelKo: '마문', x: 87, z: 185 },
  { id: 'east', labelKo: '동문', x: 92, z: -18 },
  { id: 'inspection', labelKo: '함밉갓 문', x: 90, z: -102 },
];

/** Open ground before the Water Gate, where Ezra read the law after the work was done (Neh 8:1). */
export const WATER_GATE_SQUARE = { x: 54, z: 500, w: 25, d: 32 } as const;

export interface FortifiedJerusalemWorld extends BuiltSceneWorld {
  fortification: FortificationResult;
  /** Lots lying in ruins (Neh 7:4); also listed in `placedHouses`, which covers every lot. */
  ruinedLots: PlacedHouseRecord[];
  worksites: WorksiteResult;
  feet: Array<[number, number, number]>;
  placedHouses: PlacedHouseRecord[];
  siloamMetrics: SiloamBasinMetrics;
}

export function buildNehemiahWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  showCertainty = false,
): FortifiedJerusalemWorld {
  const heightfield = createJerusalemHeightfield('nehemiah');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const nehStreets: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [[0, 92], [-4, 295], [4, 475], [-16, 665], [-38, 756]],
    [[-66, 405], [0, 410], [64, 425]],
  ];
  const nehExclusions = [
    { x: 0, z: -25, radiusM: 96 },
    { x: NEHEMIAH_SILOAM_X, z: NEHEMIAH_SILOAM_Z, radiusM: 36 },
    { x: WATER_GATE_SQUARE.x, z: WATER_GATE_SQUARE.z, radiusM: 21 },
  ];
  const nehBounds = { minX: -72, maxX: 78, minZ: 105, maxZ: 630 };
  const nehAlleys = generateAlleyNetwork(NEHEMIAH_WALL_PATH, NEHEMIAH_WALL_PATH, nehBounds, nehStreets, nehExclusions, {
    rowSpacingM: 22.0,
    crossSpacingM: 46.0,
    wallClearanceM: 8.5,
    streetClearanceM: 4.5,
  });
  const segs = quality === 'cinematic' ? 176 : 128;
  const urbanMaskTex = createUrbanGroundMaskTexture(NEHEMIAH_WALL_PATH, nehStreets, nehExclusions, 256, nehAlleys);
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0, urbanMaskTex, { landscape: BC_LANDSCAPE, valleyFill: 0.22 });
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH, createCityTerrainAxes(segs, -190, 220, -180, 860)), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const fortification = buildFortification({
    path: NEHEMIAH_WALL_PATH,
    closed: true,
    getH,
    masonry: 'patched',
    tintHex: '#cbbd9f',
    quality,
    wallHeightM: 9.2,
    thicknessM: 4.4,
    batterRatio: 0.22,
    skirtDepthM: 10.0,
    sampleStepM: 5.0,
    tileM: 7.2,
    parapetHeightM: 1.45,
    crenellations: { style: 'jagged-repair', spacingM: 4.4 },
    towerEveryM: 98,
    buttressEveryM: 28,
    gates: NEHEMIAH_GATES.map((g) => ({
      id: g.id,
      labelKo: g.labelKo,
      nearX: g.x,
      nearZ: g.z,
      openingWidthM: 6.2,
      openingHeightM: 5.0,
      towerWidthM: 5.4,
      towerHeightM: 13.4,
      timberDoors: true,
      certainty: 'probable',
    })),
    rubbleSkirt: true,
    certainty: 'probable',
    showCertainty,
    seed: 445,
  });
  group.add(fortification.group);

  const mStone = createMasonryMaterial('ashlar-quoin', quality, { tintHex: '#d0c2a8' });
  const mStonePatch = createMasonryMaterial('patched', quality, { tintHex: '#cbbd9f' });
  const mFlagstone = createMasonryMaterial('flagstone', quality);
  mFlagstone.envMapIntensity = 0.32;
  const mBasement = createMasonryMaterial('fieldstone', quality, { tintHex: '#bdb099' });
  // Share ONE flagstone CanvasTexture set AND preserve `onBeforeCompile` world-space weathering!
  const mPave = cloneMasonryMaterial(mFlagstone, '#c4b69c');
  mPave.envMapIntensity = 0.32;
  // Sun-bleached limestone ruins (cloned from warm ashlar, NOT dark chevrons!)
  const mRuin = mStone.clone();
  mRuin.color.set('#b7aa92');
  const mBronze = new THREE.MeshStandardMaterial({ color: '#7d5f38', roughness: 0.45, metalness: 0.65 });
  const mCedar = new THREE.MeshStandardMaterial({ color: '#704d30', roughness: 0.88 });
  const mPlaster = createMasonryMaterial('plaster', quality, { tintHex: '#cfc0a6' });
  const mPlasterWarm = mPlaster.clone();
  mPlasterWarm.color.set('#c2b196');
  const mRoof = new THREE.MeshStandardMaterial({ color: '#9e886c', roughness: 0.96 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });
  const mJar = new THREE.MeshStandardMaterial({ color: '#a86942', roughness: 0.86 });
  const mRock = new THREE.MeshStandardMaterial({ color: '#8d7e68', roughness: 0.95 });
  const mAwning = new THREE.MeshStandardMaterial({ color: '#9e7b54', roughness: 0.94 });
  const mPole = new THREE.MeshStandardMaterial({ color: '#5d4128', roughness: 0.94 });
  const mPlank = new THREE.MeshStandardMaterial({ color: '#9a7a52', roughness: 0.9 });
  const mFresh = new THREE.MeshStandardMaterial({ color: '#968769', roughness: 0.95 });
  const mLime = new THREE.MeshStandardMaterial({ color: '#e0d8c6', roughness: 0.98 });
  const rng = mulberry32(446);

  // Second Temple of Zerubbabel (finished about 516 BC). Ezra 6:3 gives only an outer measure, so
  // plan and elevation follow the First Temple on a plainer scale: no gold, no bronze pillars.
  const cx = 0;
  const cz = -25;
  const courtY = Math.max(getH(cx, cz), 144.2);
  batcher.add(group, createWorldScaledBoxGeometry(156, 18, 178, 12), cx, courtY - 9, cz, mStonePatch);
  batcher.add(group, createWorldScaledBoxGeometry(154, 0.35, 176, 7.5), cx, courtY + 0.12, cz, mFlagstone);
  const courtTop = courtY + 0.3;
  const wallRun = (x0: number, z0: number, x1: number, z1: number, y: number, h: number, t: number) => {
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const l = Math.hypot(x1 - x0, z1 - z0);
    batcher.add(group, createWorldScaledBoxGeometry(along ? l : t, h, along ? t : l, 5), (x0 + x1) / 2, y + h / 2 - 0.1, (z0 + z1) / 2, mStonePatch);
    batcher.add(group, createWorldScaledBoxGeometry(along ? l + 0.3 : t + 0.3, 0.3, along ? t + 0.3 : l + 0.3, 5), (x0 + x1) / 2, y + h, (z0 + z1) / 2, mStone);
  };
  // Outer court wall with plain gateways east, north and south
  const [ox, oz] = [74, 84];
  for (const e of [-1, 1]) {
    wallRun(-ox, cz + e * oz, -7, cz + e * oz, courtTop, 4.2, 1.5);
    wallRun(7, cz + e * oz, ox, cz + e * oz, courtTop, 4.2, 1.5);
    wallRun(ox, cz + e * 7, ox, cz + e * oz, courtTop, 4.2, 1.5);
    for (const p of [-1, 1]) {
      batcher.add(group, createWorldScaledBoxGeometry(4.2, 7, 5, 4), p * 7.2, courtTop + 3.4, cz + e * oz, mStone);
    }
    batcher.add(group, createWorldScaledBoxGeometry(18.6, 0.9, 5.4, 4), 0, courtTop + 7.2, cz + e * oz, mCedar);
    batcher.add(group, createWorldScaledBoxGeometry(5, 7, 4.2, 4), ox, courtTop + 3.4, cz + e * 7.2, mStone);
  }
  batcher.add(group, createWorldScaledBoxGeometry(5.4, 0.9, 18.6, 4), ox, courtTop + 7.2, cz, mCedar);
  wallRun(-ox, cz - oz, -ox, cz + oz, courtTop, 4.2, 1.5);
  // Storerooms for tithes and vessels along the north and west walls (Neh 10:38-39, 13:5-9)
  for (const [x, z, w, d] of [[-42, cz - 77, 50, 9], [42, cz - 77, 50, 9], [-67.5, cz + 20, 9, 90], [-42, cz + 77, 50, 9]] as const) {
    batcher.add(group, createWorldScaledBoxGeometry(w, 4.9, d, 5), x, courtTop + 2.35, z, mPlaster);
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.7, 0.45, d + 0.7, 4), x, courtTop + 4.95, z, mRoof);
    const n = Math.round(Math.max(w, d) / 7);
    for (let i = 0; i < n; i += 1) {
      const q = ((i + 0.5) / n - 0.5) * Math.max(w, d);
      const long = w > d;
      batcher.add(
        group, createWorldScaledBoxGeometry(long ? 1.5 : 0.16, 2.5, long ? 0.16 : 1.5, 2),
        long ? x + q : x + w / 2, courtTop + 1.2, long ? z + (z < cz ? d / 2 : -d / 2) : z + q, mDark,
      );
    }
  }
  // Inner court: low curb, three steps up on the east
  batcher.add(group, createWorldScaledBoxGeometry(92, 1.8, 66, 7.5), cx + 2, courtY + 0.9, cz, mStone);
  const floorY = courtY + 1.8;
  for (let i = 0; i < 3; i += 1) {
    batcher.add(group, createWorldScaledBoxGeometry(1.1 * (3 - i), 0.45, 14, 4), cx + 48 + (1.1 * (3 - i)) / 2, courtTop + 0.2 + i * 0.45, cz, mStone);
  }
  for (const e of [-1, 1]) {
    wallRun(-43.4, cz + e * 32.4, 47.4, cz + e * 32.4, floorY, 1.3, 0.8);
    wallRun(47.4, cz + e * 7.5, 47.4, cz + e * 32.4, floorY, 1.3, 0.8);
  }
  // The house: main block with a lower range of side chambers, ashlar under a flat cedar roof
  const tx = cx - 20;
  const hall = { l: 34, w: 12, h: 15 };
  batcher.add(group, createWorldScaledBoxGeometry(hall.l + 9, 0.9, hall.w + 13, 5), tx, floorY + 0.35, cz, mStonePatch);
  const houseY = floorY + 0.8;
  batcher.add(group, createWorldScaledBoxGeometry(hall.l, hall.h, hall.w, 5), tx, houseY + hall.h / 2, cz, mStone);
  batcher.add(group, createWorldScaledBoxGeometry(hall.l + 0.9, 0.55, hall.w + 0.9, 5), tx, houseY + hall.h + 0.25, cz, mCedar);
  batcher.add(group, createWorldScaledBoxGeometry(hall.l - 0.6, 0.3, hall.w - 0.6, 5), tx, houseY + hall.h + 0.55, cz, mRoof);
  for (const e of [-1, 1]) {
    batcher.add(group, createWorldScaledBoxGeometry(hall.l + 0.9, 0.8, 0.5, 5), tx, houseY + hall.h + 0.8, cz + e * (hall.w / 2 + 0.2), mStone);
    batcher.add(group, createWorldScaledBoxGeometry(hall.l - 7, 6.6, 3.4, 5), tx - 3.5, houseY + 3.3, cz + e * (hall.w / 2 + 1.7), mStonePatch);
    batcher.add(group, createWorldScaledBoxGeometry(hall.l - 6.6, 0.35, 3.8, 5), tx - 3.5, houseY + 6.7, cz + e * (hall.w / 2 + 1.7), mRoof);
    for (let i = 0; i < 5; i += 1) {
      batcher.add(group, createWorldScaledBoxGeometry(0.9, 1.7, 0.12, 2), tx - 13 + i * 5, houseY + 10.6, cz + e * (hall.w / 2 + 0.05), mDark);
      batcher.add(group, createWorldScaledBoxGeometry(0.55, 0.9, 0.12, 2), tx - 13 + i * 5, houseY + 4.2, cz + e * (hall.w / 2 + 3.42), mDark);
    }
  }
  batcher.add(group, createWorldScaledBoxGeometry(3.4, 6.6, hall.w + 6.8, 5), tx - hall.l / 2 - 1.7, houseY + 3.3, cz, mStonePatch);
  const fx = tx + hall.l / 2;
  batcher.add(group, createWorldScaledBoxGeometry(0.5, 9.2, 6.2, 2), fx + 0.1, houseY + 4.6, cz, mStonePatch);
  batcher.add(group, createWorldScaledBoxGeometry(0.5, 8.2, 4.6, 2), fx + 0.25, houseY + 4.1, cz, mPole);
  batcher.add(group, createWorldScaledBoxGeometry(0.1, 7.9, 0.18, 2), fx + 0.52, houseY + 4, cz, mDark);
  batcher.add(group, createWorldScaledBoxGeometry(0.7, 0.9, 7.4, 2), fx + 0.15, houseY + 9.5, cz, mPole);
  for (let i = 0; i < 4; i += 1) {
    batcher.add(group, createWorldScaledBoxGeometry(0.9 * (4 - i), 0.24, 11, 4), fx + 0.45 * (4 - i), floorY + 0.12 + i * 0.22, cz, mStone);
  }
  // Altar of unhewn stone with a ramp, never steps (Exod 20:25-26; rebuilt first, Ezra 3:2-3)
  const altarX = 24;
  for (const [w, h, y] of [[10.4, 1, 0.5], [9.2, 2.6, 2.3], [9.6, 0.35, 3.75]] as const) {
    batcher.add(group, createWorldScaledBoxGeometry(w, h, w, 3), altarX, floorY + y, cz, y > 3 ? mStone : mBasement);
  }
  for (const [hx, hz] of [[-4.3, -4.3], [4.3, -4.3], [-4.3, 4.3], [4.3, 4.3]]) {
    batcher.add(group, createWorldScaledBoxGeometry(0.8, 0.8, 0.8, 2), altarX + hx, floorY + 4.25, cz + hz, mStone);
  }
  {
    const len = 13;
    const g = createWorldScaledBoxGeometry(4.2, 0.9, Math.hypot(len, 3.7), 3);
    g.rotateX(Math.atan2(3.7, len));
    batcher.add(group, g, altarX, floorY + 1.55, cz + 4.6 + len / 2, mBasement);
    for (let i = 0; i < 5; i += 1) {
      const h = 3.5 * (1 - (i + 0.5) / 5);
      batcher.add(group, createWorldScaledBoxGeometry(3.8, h, len / 5, 3), altarX, floorY + h / 2 - 0.25, cz + 4.8 + (i + 0.5) * (len / 5), mBasement);
    }
  }
  // Wood offering stacked by lot (Neh 10:34) and a plain bronze laver
  for (let r = 0; r < 4; r += 1) {
    for (let i = 0; i < 7 - r; i += 1) {
      const g = new THREE.CylinderGeometry(0.2, 0.22, 3.6, 7);
      g.rotateZ(Math.PI / 2);
      batcher.add(group, g, altarX + 13, floorY + 0.22 + r * 0.37, cz - 13 + (i - (7 - r) / 2) * 0.43, mPole);
    }
  }
  for (let i = -1; i <= 1; i += 1) {
    const g = new THREE.CylinderGeometry(0.16, 0.18, 2.6, 7);
    g.rotateZ(Math.PI / 2);
    batcher.add(group, g, altarX, floorY + 4.1, cz + i * 0.6, mPole);
  }
  batcher.add(group, new THREE.CylinderGeometry(1.5, 1.1, 0.9, 16), 7.5, floorY + 1.5, cz + 9, mBronze);
  batcher.add(group, new THREE.CylinderGeometry(0.5, 0.9, 1.1, 12), 7.5, floorY + 0.55, cz + 9, mBronze);

  // Repopulated eastern-ridge lane-and-lot party-wall compounds + stepped street + interior courtyard trees!
  const ruinedLots: PlacedHouseRecord[] = [];
  const ruinRubble: Array<[number, number]> = [];
  const placedHouses = populateWalledCityFabric(group, batcher, {
    wallPoly: NEHEMIAH_WALL_PATH,
    wallPath: NEHEMIAH_WALL_PATH,
    bounds: nehBounds,
    streetPaths: nehStreets,
    alleyPaths: nehAlleys,
    exclusions: nehExclusions,
    targetHouses: 600,
    heroCompactCap: 180,
    treeCount: 16,
    clearanceM: 11.0,
    lotWidthRange: [8.2, 10.6],
    lotDepthRange: [7.0, 9.2],
    seed: 445,
    getH,
    mats: {
      basement: mBasement,
      wall: mPlaster,
      wallAlt: mPlasterWarm,
      trim: mStone,
      roof: mRoof,
      wood: mCedar,
      dark: mDark,
      jar: mJar,
      awning: mAwning,
    },
    paveMat: mPave,
    // "The city was wide and large, but the people in it were few" (7:4): lived-in houses gather
    // near the temple, the main street and the gates; the other lots still lie broken down.
    houseBuilder: (g, b, o) => {
      const street = minDistToPolyline(o.x, o.z, nehStreets[0]);
      const chance = Math.min(0.78, 0.12 + Math.max(0, street - 14) * 0.011 + Math.max(0, o.z - 300) * 0.0009);
      if (rng() > chance) return addHillsideCompoundHouse(g, b, o);
      const { minY, maxY } = addRuinedLot(g, b, o, o.getH, mRuin, rng);
      const [c, s] = [Math.cos(o.rot), Math.sin(o.rot)];
      const doorWX = o.x + (o.d / 2 + 0.3) * s;
      const doorWZ = o.z + (o.d / 2 + 0.3) * c;
      const doorGroundY = o.getH(doorWX, doorWZ);
      if (ruinedLots.length % 2) ruinRubble.push([o.x + (rng() - 0.5) * o.w * 0.6, o.z + (rng() - 0.5) * o.d * 0.6]);
      const rec: PlacedHouseRecord = {
        x: o.x, z: o.z, w: o.w, d: o.d, rot: o.rot,
        minCornerY: minY, baseBottomY: minY - 0.6, doorWX, doorWZ,
        doorSillY: Math.max(doorGroundY, minY) + 0.15, doorGroundY,
        padTopY: minY, padExposedM: 0, rawPadExposedM: 0, unclampedSlopeM: maxY - minY, detail: 'lot',
      };
      ruinedLots.push(rec);
      return rec;
    },
  });
  group.add(createRubbleSkirtInstanced(ruinRubble, (x, z) => getH(x, z) - 0.3, mRuin, 44511, [0.45, 1.1]));

  // Repair sites: the east wall faces the opening view, the others follow the circuit
  const worksites = addRepairWorksites(
    group, batcher, fortification.samples, NEHEMIAH_WALL_PATH,
    [
      { x: 82, z: 305, bays: 10 }, { x: 84, z: 244, bays: 8 }, { x: 79, z: 374, bays: 8 }, { x: 77, z: 455, bays: 5 }, { x: 88, z: 120, bays: 5 },
      { x: 60, z: 590, bays: 6 }, { x: 26, z: 700, bays: 5 }, { x: -79, z: 250, bays: 5 }, { x: -62, z: 560, bays: 5 },
    ],
    getH,
    { timber: mPole, plank: mPlank, freshStone: mFresh, oldStone: mBasement, lime: mLime },
    rng,
  );

  // Towers of Hammeah and Hananel between the Sheep and Fish gates (3:1), the Ovens on the west (3:11)
  for (const [x, z, w, h] of [[-4, -135, 10, 15.5], [-28, -135, 12, 18.5], [-79, 318, 11, 16]] as const) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const ax of [-w / 2, 0, w / 2]) for (const az of [-w / 2, 0, w / 2]) {
      lo = Math.min(lo, getH(x + ax, z + az));
      hi = Math.max(hi, getH(x + ax, z + az));
    }
    batcher.add(group, createWorldScaledBoxGeometry(w, hi + h - lo + 2, w, 6), x, (hi + h + lo - 2) / 2, z, mStonePatch);
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.9, 0.5, w + 0.9, 6), x, hi + h, z, mStone);
    for (const e of [-1, 1]) {
      for (let i = -1; i <= 1; i += 1) {
        batcher.add(group, createWorldScaledBoxGeometry(w * 0.22, 1.2, 0.7, 3), x + i * w * 0.38, hi + h + 0.8, z + e * (w / 2 - 0.2), mStone);
        batcher.add(group, createWorldScaledBoxGeometry(0.7, 1.2, w * 0.22, 3), x + e * (w / 2 - 0.2), hi + h + 0.8, z + i * w * 0.38, mStone);
      }
    }
  }

  // Square before the Water Gate: trodden paving and Ezra's wooden platform (8:1-4)
  const sq = WATER_GATE_SQUARE;
  let sqLo = Infinity;
  let sqHi = -Infinity;
  for (let i = -2; i <= 2; i += 1) for (let j = -2; j <= 2; j += 1) {
    const h = getH(sq.x + (i * sq.w) / 4, sq.z + (j * sq.d) / 4);
    sqLo = Math.min(sqLo, h);
    sqHi = Math.max(sqHi, h);
  }
  const sqTop = sqHi + 0.12;
  batcher.add(group, createWorldScaledBoxGeometry(sq.w, sqTop - sqLo + 1, sq.d, 6), sq.x, (sqTop + sqLo - 1) / 2, sq.z, mPave);
  const px = sq.x + 7;
  batcher.add(group, createWorldScaledBoxGeometry(4.2, 0.2, 8.4, 2), px, sqTop + 1.7, sq.z, mPlank);
  for (const ex of [-1.8, 1.8]) for (const ez of [-3.8, 0, 3.8]) {
    batcher.add(group, createWorldScaledBoxGeometry(0.26, 1.7, 0.26, 2), px + ex, sqTop + 0.82, sq.z + ez, mPole);
  }
  for (let i = 0; i < 5; i += 1) {
    batcher.add(group, createWorldScaledBoxGeometry(0.42, 0.12, 1.5, 2), px - 2.3 - i * 0.36, sqTop + 1.5 - i * 0.33, sq.z + 5.2 - 2.4, mPlank);
  }
  const people: FigureSpec[] = [...worksites.figures];
  const onSquare = (x: number, z: number) => sqTop - getH(x, z);
  const deckLift = (x: number, z: number) => sqTop + 1.8 - getH(x, z);
  people.push({ x: px, z: sq.z, rot: -Math.PI / 2, pose: 'raise', color: '#e6dcc4', lift: deckLift(px, sq.z) });
  for (const e of [-3, -2, -1, 1, 2, 3]) people.push({ x: px + 0.9, z: sq.z + e * 1.1, rot: -Math.PI / 2, color: '#d9ccae', lift: deckLift(px + 0.9, sq.z + e * 1.1) });
  for (let i = 0; i < 46; i += 1) {
    const x = sq.x + 2.2 - (i % 6) * 2.1 - rng() * 0.7;
    const z = sq.z - 13 + Math.floor(i / 6) * 3.5 + rng();
    people.push({ x, z, rot: Math.PI / 2 + (rng() - 0.5) * 0.3, pose: i % 7 === 0 ? 'raise' : 'stand', lift: onSquare(x, z), scale: 0.9 + rng() * 0.14 });
  }
  // Priests at the altar and worshippers in the outer court
  for (const [x, z, pose] of [[18, cz + 3, 'raise'], [18, cz - 4, 'stand'], [24, cz + 14, 'carry'], [35, cz - 10, 'carry'], [8, cz + 5, 'stand']] as const) {
    people.push({ x, z, rot: Math.PI / 2, pose, color: '#e9e2d0', lift: floorY + (z === cz + 14 ? 1.3 : 0) - getH(x, z) });
  }
  for (let i = 0; i < 26; i += 1) {
    const [x, z] = [54 + rng() * 15, cz - 50 + rng() * 100];
    people.push({ x, z, rot: -Math.PI / 2 + (rng() - 0.5), pose: i % 6 === 0 ? 'bow' : 'stand', lift: courtTop - getH(x, z) });
  }
  const feet = addFigures(group, people, getH);

  // Dry-stone terrace walls, field boulders & olive/cypress groves across Kidron & western slopes
  for (const [tx, tz, len, ang] of [
    [135, 390, 36, 1.48],
    [150, 500, 42, 1.52],
    [165, 610, 36, 1.46],
    [205, 455, 38, 1.54],
    [-125, 420, 34, 1.56],
    [-145, 540, 36, 1.48],
  ] as const) {
    addSegmentedTerraceWall(group, batcher, tx, tz, len, ang, getH, mBasement, 6.5);
  }
  const nehBoulders: Array<[number, number]> = [];
  for (let b = 0; b < 32; b += 1) {
    const bx = b < 18 ? 115 + rng() * 195 : -245 + rng() * 145;
    const bz = 220 + rng() * 480;
    nehBoulders.push([bx, bz]);
  }
  const mSlopeRock = createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4');
  group.add(createRubbleSkirtInstanced(nehBoulders, (bx, bz) => getH(bx, bz) - 0.35, mSlopeRock, 44577, [0.7, 1.9]));
  addRockLedges(
    group,
    [[98, 610, 8, 2.8, 2.6, 4], [-104, 470, 8, 3, 2.8, 5], [-112, 340, 9, 3, 3, 6], [126, 120, 9, 3, 3, 7]].map(
      ([x, z, length, depth, height, seed]) => ({ x, z, length, depth, height, seed }),
    ),
    getH,
    sharedUniforms,
  );
  addBcGroves(group, getH, {
    rng,
    wallPath: NEHEMIAH_WALL_PATH,
    groves: [[215, 470, 62, 11], [225, 600, 60, 9], [205, 330, 50, 7], [330, 250, 95, 10], [430, 40, 110, 10], [-190, 470, 60, 8], [-230, 300, 70, 8]],
    avoid: (x, z) =>
      Math.hypot(x - GIHON_SPRING_X, z - GIHON_SPRING_Z) < 22 || worksites.centres.some((c) => Math.hypot(c.x - x, c.z - z) < 22),
  });

  // 4-corner grounded broken L-shaped wall stubs & rubble on Western Hill (`disputed` debate!)
  const westRubble: Array<[number, number]> = [];
  for (let i = 0; i < 20; i += 1) {
    const hx = -410 + rng() * 260;
    const hz = 240 + rng() * 390;
    const rot = rng() * Math.PI * 2;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const l1 = 5.5 + rng() * 5.0;
    const l2 = 4.0 + rng() * 4.2;
    const tW = 1.15;
    const stubH = 1.6 + rng() * 1.4;
    // Arm A: 4-corner ground sample
    let minA = getH(hx, hz);
    let maxA = minA;
    for (const sx of [-l1 * 0.5, l1 * 0.5]) {
      for (const sz of [-tW * 0.5, tW * 0.5]) {
        const cy = getH(hx + sx * cs + sz * sn, hz - sx * sn + sz * cs);
        if (cy < minA) minA = cy;
        if (cy > maxA) maxA = cy;
      }
    }
    const baseA = minA - 2.6;
    const hA = Math.max(3.2, maxA + stubH - baseA);
    batcher.add(group, createWorldScaledBoxGeometry(l1, hA, tW, 4), hx, baseA + hA * 0.5, hz, mRuin, rot);
    // Arm B perpendicular L-return: 4-corner ground sample
    const bx = hx + (-l1 * 0.5 + tW * 0.5) * cs + (l2 * 0.5) * sn;
    const bz = hz - (-l1 * 0.5 + tW * 0.5) * sn + (l2 * 0.5) * cs;
    let minB = getH(bx, bz);
    let maxB = minB;
    for (const sx of [-tW * 0.5, tW * 0.5]) {
      for (const sz of [-l2 * 0.5, l2 * 0.5]) {
        const cy = getH(bx + sx * cs + sz * sn, bz - sx * sn + sz * cs);
        if (cy < minB) minB = cy;
        if (cy > maxB) maxB = cy;
      }
    }
    const baseB = minB - 2.6;
    const hB = Math.max(2.8, maxB + stubH * 0.72 - baseB);
    batcher.add(group, createWorldScaledBoxGeometry(tW, hB, l2, 4), bx, baseB + hB * 0.5, bz, mRuin, rot);
    westRubble.push([hx + 2.5, hz + 1.8], [bx - 1.5, bz - 1.5]);
  }
  group.add(createRubbleSkirtInstanced(westRubble, (rx, rz) => getH(rx, rz) - 0.35, mRuin, 44509, [0.75, 1.55]));
  if (showCertainty) {
    addCertaintyBeacon(group, -280, getH(-280, 420), 420, 145, 'disputed', getH);
  }

  // Carved Gihon Spring + sunken stepped stone Siloam Pool strictly inside south wall!
  addGihonSpringFeature(
    group,
    batcher,
    GIHON_SPRING_X,
    GIHON_WATER_Y,
    GIHON_SPRING_Z,
    getH,
    sharedUniforms,
    quality,
    mStonePatch,
    mRock,
  );
  const siloamMetrics = addSiloamBasinFeature(
    group,
    batcher,
    NEHEMIAH_SILOAM_X,
    SILOAM_TERRACE_Y,
    NEHEMIAH_SILOAM_Z,
    getH,
    sharedUniforms,
    mStonePatch,
    mStone,
  );

  const altarPos: [number, number, number] = [altarX, floorY + 4.5, cz];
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
    placedHouses,
    ruinedLots,
    worksites,
    feet,
    siloamMetrics,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
    },
  };
}
