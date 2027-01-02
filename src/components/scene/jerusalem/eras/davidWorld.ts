import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addTreeGroves } from '../../shared/sharedEffects';
import {
  addCertaintyBeacon,
  buildFortification,
  type FortificationResult,
} from '../../shared/sharedFortification';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createClassicalColumnGeometry,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import {
  createUrbanGroundMaskTexture,
  generateAlleyNetwork,
  populateWalledCityFabric,
  type PlacedHouseRecord,
} from '../../shared/sharedHouseKit';
import { createMasonryMaterial } from '../../shared/sharedMasonry';
import {
  addSegmentedTerraceWall,
  createQuarryRockGeometry,
  createRubbleSkirtInstanced,
  createSteppedStoneTerraceMesh,
} from '../../shared/sharedRocks';
import {
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import { createNaturalQuarryRockMaterial } from '../../jerusalemShaders';
import { addGihonSpringFeature } from '../../shared/sharedWaterFeatures';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';

export const DAVID_WALL_PATH: ReadonlyArray<[number, number]> = [
  [-58, 255], [-64, 395], [-52, 545], [-16, 635],
  [40, 608], [60, 515], [64, 385], [58, 255], [-58, 255],
];

export interface DavidWorldResult extends BuiltSceneWorld {
  fortification: FortificationResult;
  placedHouses: PlacedHouseRecord[];
  palaceBounds: { minCornerY: number; baseBottomY: number };
  palaceStairMetrics: { maxGapM: number; maxRiseM: number; maxPitchDeg: number };
}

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
 * Late Reign of David (~BC 1000 — M27.5 Game-QA Remaster):
 *  - Multi-volume Cedar Palace on a massive 4-corner grounded stepped fieldstone podium
 *    with 6 fluted proto-aeolic cedar columns on the stylobate (ZERO floating sticks!).
 *  - Clustered AA hillside compounds with basement plinths, cornice bands, recessed doors,
 *    asymmetric shuttered windows, stepped spine street & interior courtyard trees.
 *  - Carved limestone rock-grotto Gihon Spring + fortified bastion tower.
 */
export function buildDavidWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  showCertainty = false,
): DavidWorldResult {
  const heightfield = createJerusalemHeightfield('david');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const davidStreets: ReadonlyArray<ReadonlyArray<[number, number]>> = [
    [[4, 376], [0, 465], [6, 545], [12, 608]],
    [[-32, 470], [4, 465], [48, 468]],
  ];
  const davidExclusions = [
    { x: 4, z: 310, radiusM: 34 },
    { x: 4, z: 356, radiusM: 18 },
    { x: 64, z: 315, radiusM: 22 },
  ];
  const davidBounds = { minX: -56, maxX: 56, minZ: 332, maxZ: 625 };
  const davidAlleys = generateAlleyNetwork(DAVID_WALL_PATH, DAVID_WALL_PATH, davidBounds, davidStreets, davidExclusions, {
    rowSpacingM: 21.0,
    crossSpacingM: 42.0,
    wallClearanceM: 8.5,
    streetClearanceM: 4.5,
  });
  const segs = quality === 'cinematic' ? 176 : 128;
  const urbanMaskTex = createUrbanGroundMaskTexture(DAVID_WALL_PATH, davidStreets, davidExclusions, 256, davidAlleys);
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0, urbanMaskTex);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Share ONE generated fieldstone CanvasTexture set across all 4 material tints (zero duplicate baking!)
  const mFieldstone = createMasonryMaterial('fieldstone', quality);
  const mFieldstoneAO = mFieldstone.clone();
  mFieldstoneAO.vertexColors = true;
  const mStoneLight = mFieldstone.clone();
  mStoneLight.color.set('#e2d4ba');
  const mBasement = mFieldstone.clone();
  mBasement.color.set('#bdb099');
  const mPave = createMasonryMaterial('flagstone', quality, { tintHex: '#c6b89e' });
  const mCedar = new THREE.MeshStandardMaterial({ color: '#5a351d', roughness: 0.86, metalness: 0.02 });
  // Share ONE textured weathered plaster CanvasTexture set across both wall variants (kills blinding white cubes!)
  const mPlaster = createMasonryMaterial('plaster', quality, { tintHex: '#cfc0a6' });
  const mPlasterWarm = mPlaster.clone();
  mPlasterWarm.color.set('#c2b196');
  const mPlainTread = new THREE.MeshStandardMaterial({ color: '#a8967a', roughness: 0.94, metalness: 0.01, envMapIntensity: 0.3 });
  const mRiserStrip = new THREE.MeshStandardMaterial({ color: '#5e4f3d', roughness: 0.97, metalness: 0.01, envMapIntensity: 0.2 });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#9e886c', roughness: 0.96 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });
  const mJar = new THREE.MeshStandardMaterial({ color: '#a86942', roughness: 0.86 });
  const mRock = new THREE.MeshStandardMaterial({ color: '#8d7e68', roughness: 0.95 });
  const mAwning = new THREE.MeshStandardMaterial({ color: '#9e7b54', roughness: 0.94 });

  // Rugged cyclopean fieldstone defensive circuit around the 4-5ha ridge
  const fortification = buildFortification({
    path: DAVID_WALL_PATH,
    closed: true,
    getH,
    masonry: 'fieldstone',
    quality,
    wallHeightM: 8.4,
    thicknessM: 4.2,
    batterRatio: 0.26,
    skirtDepthM: 10.0,
    sampleStepM: 5.0,
    tileM: 7.0,
    parapetHeightM: 1.3,
    crenellations: { style: 'merlon', spacingM: 4.8 },
    towerEveryM: 76,
    gates: [
      { id: 'dav-gihon', labelKo: '기혼 수구 문', nearX: 61.4, nearZ: 469.5, openingWidthM: 5.6, timberDoors: true, certainty: 'disputed' },
      { id: 'dav-south', labelKo: '남문', nearX: 12, nearZ: 621.5, openingWidthM: 5.8, timberDoors: true, certainty: 'disputed' },
    ],
    rubbleSkirt: true,
    certainty: 'disputed',
    showCertainty,
    seed: 1000,
  });
  group.add(fortification.group);

  // Slope-hugging Stepped Stone Structure (Millo candidate — 12 shallow courses, 1:1 meter UVs!)
  const steppedMesh = createSteppedStoneTerraceMesh(315, 36, 52, 86, 12, getH, mFieldstoneAO);
  group.add(steppedMesh);
  // Rough stone rubble apron & limestone bedrock outcrops grounding flanks of the Stepped Stone Structure
  const sssRubble: Array<[number, number]> = [];
  for (let i = 0; i < 16; i += 1) {
    const rz = 294 + (i / 15) * 42;
    const rx = i % 3 === 0 ? 50 + (i % 5) * 1.4 : 84.5 + (i % 4) * 1.6;
    sssRubble.push([rx, rz]);
  }
  for (const rz of [295, 335]) {
    for (let k = 0; k < 5; k += 1) sssRubble.push([54 + k * 7.2, rz + (rz < 315 ? -1.8 : 1.8)]);
  }
  group.add(createRubbleSkirtInstanced(sssRubble, (rx, rz) => getH(rx, rz) - 0.35, createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4'), 10042, [0.9, 1.95]));
  // Wide, low overlapping limestone bedrock ledges using neutral-cool quarry shader & lowest-corner embedding!
  const sssRockMat = createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4');
  for (const [rx, rz, sx, sy, sz, sd] of [
    [87.5, 304, 6.2, 3.0, 7.6, 3.1],
    [88.5, 326, 6.6, 3.2, 8.0, 4.7],
    [71.0, 293.5, 6.8, 2.8, 5.2, 6.2],
    [69.0, 337.5, 6.6, 2.8, 5.4, 7.9],
  ] as const) {
    const subOffsets: Array<[number, number, number, number]> = [
      [0, 0, 1.0, 0.35],
      [sx * 0.56, -sz * 0.38, 0.72, -0.55],
      [-sx * 0.48, sz * 0.42, 0.65, 1.15],
    ];
    for (let k = 0; k < subOffsets.length; k += 1) {
      const [ox, oz, sc, rotY] = subOffsets[k];
      const bx = rx + ox;
      const bz = rz + oz;
      const rsx = sx * sc * 1.25;
      const rsz = sz * sc * 1.2;
      let minCornerY = getH(bx, bz);
      const centerY = minCornerY;
      for (const cx of [-rsx * 0.75, rsx * 0.75]) {
        for (const cz of [-rsz * 0.75, rsz * 0.75]) {
          const cy = getH(bx + cx, bz + cz);
          if (cy < minCornerY) minCornerY = cy;
        }
      }
      const targetBot = minCornerY - 2.2;
      const targetTop = centerY + 0.85 * sc + (k === 0 ? 0.35 : 0);
      const fullH = Math.max(sy * sc, targetTop - targetBot);
      const rock = new THREE.Mesh(
        createQuarryRockGeometry(rsx, fullH * 0.44, rsz, sd + k * 2.13, 2, true),
        sssRockMat,
      );
      rock.position.set(bx, targetBot + fullH * 0.42, bz);
      rock.rotation.set(0.04 * (k - 1), rotY, 0.03 * k);
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
    }
  }
  // 3 deepened, widened vertical stepped masonry retaining ribs breaking up horizontal course repetition
  for (const ribZ of [304, 315, 327]) {
    const ribX = 70;
    const ribY = getH(ribX, ribZ);
    const ribH = Math.max(9.8, ribY - getH(85, ribZ) + 6.3);
    batcher.add(group, createWorldScaledBoxGeometry(28, ribH, 3.4, 5.5), ribX + 1.5, ribY - ribH * 0.42 + 1.8, ribZ, mBasement, 0.04);
  }
  if (showCertainty) {
    addCertaintyBeacon(group, 68, getH(68, 315), 315, 24, 'disputed', getH);
  }

  // Multi-volume David's Cedar Palace (`disputed` — 4-corner grounded stepped fieldstone podium!)
  const palX = 4;
  const palZ = 310;
  const pW = 42;
  const pD = 36;
  let palMinY = getH(palX, palZ);
  let palMaxY = palMinY;
  for (const sx of [-pW * 0.54, pW * 0.54]) {
    for (const sz of [-pD * 0.54, pD * 0.54]) {
      const cy = getH(palX + sx, palZ + sz);
      if (cy < palMinY) palMinY = cy;
      if (cy > palMaxY) palMaxY = cy;
    }
  }
  const palBottomY = palMinY - 5.5;
  const podiumY = palMaxY + 1.0;
  const podH = Math.max(6.0, podiumY - palBottomY);
  // Stepped battered fieldstone retaining podium + lower terrace skirt + buttress pilasters + cornice stylobate
  const lowerSkirtH = Math.max(4.0, podH * 0.45);
  batcher.add(group, createWorldScaledBoxGeometry(pW + 6.5, lowerSkirtH, pD + 6.5, 6.5), palX, palBottomY + lowerSkirtH * 0.5, palZ, mBasement);
  batcher.add(group, createWorldScaledBoxGeometry(pW + 7.2, 0.75, pD + 7.2, 5), palX, palBottomY + lowerSkirtH + 0.15, palZ, mStoneLight);
  batcher.add(group, createWorldScaledBoxGeometry(pW + 2.5, podH, pD + 2.5, 6.5), palX, palBottomY + podH * 0.5, palZ, mBasement);
  // Warm stone stringcourse band at mid-height breaking up the sheer masonry elevation
  batcher.add(group, createWorldScaledBoxGeometry(pW + 3.2, 0.75, pD + 3.2, 5), palX, palBottomY + podH * 0.68, palZ, mStoneLight);
  // Vertical stone buttress pilasters along south (clear of stair at ±9.5/±18.5!) & east faces — same stone family!
  for (const bxOff of [-18.5, -9.5, 9.5, 18.5]) {
    batcher.add(group, createWorldScaledBoxGeometry(2.6, podH * 0.92, 2.2, 5), palX + bxOff, palBottomY + podH * 0.46, palZ + pD * 0.5 + 1.4, mBasement);
  }
  for (const bzOff of [-12, 0, 12]) {
    batcher.add(group, createWorldScaledBoxGeometry(2.2, podH * 0.92, 2.6, 5), palX + pW * 0.5 + 1.4, palBottomY + podH * 0.46, palZ + bzOff, mBasement);
  }
  batcher.add(group, createWorldScaledBoxGeometry(pW + 3.4, 0.85, pD + 3.4, 5), palX, podiumY + 0.15, palZ, mStoneLight);

  // Main cedar-trimmed audience hall + flanking guard wings + upper clerestory chamber
  // Differentiated materials: rugged `mBasement` podium, warm weathered `mPlaster` hall walls, `mStoneLight` wings!
  const hallBaseY = podiumY + 0.58;
  batcher.add(group, createWorldScaledBoxGeometry(30, 10.2, 18, 6), palX, hallBaseY + 5.1, palZ - 4.5, mPlaster);
  // Cedar structural beam string courses & roof parapet
  batcher.add(group, createWorldScaledBoxGeometry(31.2, 0.65, 19.2, 5), palX, hallBaseY + 5.2, palZ - 4.5, mCedar);
  batcher.add(group, createWorldScaledBoxGeometry(31.6, 1.1, 19.6, 5), palX, hallBaseY + 10.6, palZ - 4.5, mCedar);
  // Upper clerestory hall (warm plaster contrasting against fieldstone podium!)
  batcher.add(group, createWorldScaledBoxGeometry(16, 4.2, 10, 5), palX, hallBaseY + 12.8, palZ - 5.0, mPlaster);
  batcher.add(group, createWorldScaledBoxGeometry(16.8, 0.8, 10.8, 4), palX, hallBaseY + 15.1, palZ - 5.0, mCedar);
  // Flanking SW & SE guard wings framing the portico court (`mPlasterWarm` body + `mStoneLight` plinth!)
  for (const side of [-1, 1]) {
    batcher.add(group, createWorldScaledBoxGeometry(6.8, 7.2, 12.5, 5), palX + side * 14.5, hallBaseY + 3.6, palZ + 6.5, mPlasterWarm);
    batcher.add(group, createWorldScaledBoxGeometry(7.1, 1.35, 12.8, 5), palX + side * 14.5, hallBaseY + 0.65, palZ + 6.5, mStoneLight);
    batcher.add(group, createWorldScaledBoxGeometry(7.4, 0.7, 13.1, 4), palX + side * 14.5, hallBaseY + 7.5, palZ + 6.5, mCedar);
  }
  // Recessed double timber palace portal facing south (+Z) onto forecourt
  batcher.add(group, createWorldScaledBoxGeometry(5.6, 5.8, 0.8, 3), palX, hallBaseY + 2.9, palZ + 4.4, mDark);
  batcher.add(group, createWorldScaledBoxGeometry(6.8, 0.75, 1.3, 3), palX, hallBaseY + 6.0, palZ + 4.5, mCedar);
  // 6 fluted proto-aeolic cedar columns seated SQUARE on podium stylobate!
  const palColH = 7.4;
  const palColGeo = createClassicalColumnGeometry('proto-aeolic', 0.62, palColH, quality);
  const palCols = new THREE.InstancedMesh(palColGeo, mCedar, 6);
  const d = new THREE.Object3D();
  for (let i = 0; i < 6; i += 1) {
    d.position.set(palX - 10 + i * 4.0, hallBaseY + palColH * 0.5, palZ + 9.2);
    d.updateMatrix();
    palCols.setMatrixAt(i, d.matrix);
  }
  palCols.instanceMatrix.needsUpdate = true;
  palCols.castShadow = true;
  palCols.receiveShadow = true;
  group.add(palCols);
  // Portico cedar architrave lintel spanning all 6 columns
  batcher.add(group, createWorldScaledBoxGeometry(23.2, 1.2, 7.8, 5), palX, hallBaseY + palColH + 0.6, palZ + 7.2, mCedar);
  // Zero-gap cumulative monumental palace stair (longer flights <=35 deg pitch + plain stone treads!)
  const stZStart = palZ + pD * 0.5 + 1.2;
  const landDepth = 3.2;
  const flightLen = 23.0;
  const stEndZ = stZStart + flightLen * 2 + landDepth;
  const stEndG = getH(palX, stEndZ);
  const totalRise = Math.max(2.4, hallBaseY - stEndG);
  const risePerFlight = totalRise * 0.5;
  const stepsPerFlight = Math.max(6, Math.ceil(risePerFlight / 0.28));
  const actualRise = risePerFlight / stepsPerFlight;
  const treadStep = flightLen / stepsPerFlight;
  const maxPitchDeg = Math.atan2(actualRise, treadStep) * (180 / Math.PI);
  let curZ = stZStart;
  let prevFrontZ = stZStart;
  let maxGapM = 0;

  const pushPalaceStep = (zCenter: number, topY: number, depth: number) => {
    const backZ = zCenter - depth * 0.5;
    if (backZ > prevFrontZ) maxGapM = Math.max(maxGapM, backZ - prevFrontZ);
    prevFrontZ = Math.max(prevFrontZ, zCenter + depth * 0.5);
    const gL = getH(palX - 5.4, zCenter);
    const gR = getH(palX + 5.4, zCenter);
    const g = Math.min(getH(palX, zCenter), gL, gR);
    const stBase = g - 2.6;
    const stH = Math.max(1.2, topY - stBase);
    // Alternating warm limestone riser contrast so palace stair treads read distinctly
    batcher.add(group, createWorldScaledBoxGeometry(9.6, stH, depth, 4), palX, stBase + stH * 0.5, zCenter, mBasement);
    batcher.add(group, createWorldScaledBoxGeometry(9.8, 0.14, depth + 0.14, 4), palX, topY - 0.05, zCenter + 0.05, mPlainTread);
    batcher.add(group, createWorldScaledBoxGeometry(9.78, 0.2, 0.16, 2), palX, topY - 0.18, zCenter + depth * 0.5 + 0.05, mRiserStrip);
    for (const side of [-1, 1]) {
      const chH = stH + 1.15;
      batcher.add(group, createWorldScaledBoxGeometry(0.95, chH, depth + 0.2, 4), palX + side * 5.25, stBase + chH * 0.5, zCenter, mBasement);
    }
  };

  // Upper flight
  for (let s = 0; s < stepsPerFlight; s += 1) {
    const topY = hallBaseY - s * actualRise;
    pushPalaceStep(curZ + treadStep * 0.5, topY, treadStep + 0.35);
    curZ += treadStep;
  }
  // Mid-flight landing seated flush at curZ with +0.4m overlap on BOTH ends (ZERO gap!)
  const midLandingY = hallBaseY - stepsPerFlight * actualRise;
  pushPalaceStep(curZ + landDepth * 0.5, midLandingY, landDepth + 0.8);
  curZ += landDepth;
  // Lower flight
  for (let s = 0; s < stepsPerFlight; s += 1) {
    const topY = midLandingY - (s + 1) * actualRise;
    pushPalaceStep(curZ + treadStep * 0.5, topY, treadStep + 0.35);
    curZ += treadStep;
  }
  if (showCertainty) {
    addCertaintyBeacon(group, palX, palMaxY, palZ, 28, 'disputed', getH);
  }

  // Dense City of David lane-and-lot party-wall compounds + stepped ridge spine street + courtyard trees!
  const placedHouses = populateWalledCityFabric(group, batcher, {
    wallPoly: DAVID_WALL_PATH,
    wallPath: DAVID_WALL_PATH,
    bounds: davidBounds,
    streetPaths: davidStreets,
    alleyPaths: davidAlleys,
    exclusions: davidExclusions,
    targetHouses: 230,
    heroCompactCap: 155,
    treeCount: 30,
    clearanceM: 10.5,
    lotWidthRange: [7.0, 9.4],
    lotDepthRange: [6.4, 8.6],
    seed: 1000,
    getH,
    mats: {
      basement: mBasement,
      wall: mPlaster,
      wallAlt: mPlasterWarm,
      trim: mStoneLight,
      roof: mRoof,
      wood: mCedar,
      dark: mDark,
      jar: mJar,
      awning: mAwning,
    },
    paveMat: mPave,
  });

  // Carved rock-grotto Gihon Spring + fortified bastion tower at Kidron floor (80, 555)
  addGihonSpringFeature(
    group,
    batcher,
    GIHON_SPRING_X,
    GIHON_WATER_Y,
    GIHON_SPRING_Z,
    getH,
    sharedUniforms,
    quality,
    mFieldstone,
    mRock,
  );
  // Battered bastion tower west-north of the spring basin (clear of water!)
  batcher.add(group, createWorldScaledBoxGeometry(15.5, 9.0, 15.5, 6), GIHON_SPRING_X - 18, GIHON_WATER_Y + 0.5, GIHON_SPRING_Z - 12, mFieldstone);
  batcher.add(group, createWorldScaledBoxGeometry(12.5, 9.5, 12.5, 5), GIHON_SPRING_X - 18, GIHON_WATER_Y + 9.2, GIHON_SPRING_Z - 12, mFieldstone);
  batcher.add(group, createWorldScaledBoxGeometry(13.5, 1.1, 13.5, 4), GIHON_SPRING_X - 18, GIHON_WATER_Y + 14.2, GIHON_SPRING_Z - 12, mStoneLight);
  if (showCertainty) {
    addCertaintyBeacon(group, GIHON_SPRING_X - 18, GIHON_WATER_Y, GIHON_SPRING_Z - 12, 18, 'disputed', getH);
  }

  // Araunah's Threshing Floor & sculpted bare Mt. Moriah limestone bedrock (2 Sam 24:18-25)
  const morX = 0;
  const morZ = -25;
  const morY = getH(morX, morZ);
  const bedrock = new THREE.Mesh(
    createQuarryRockGeometry(24, 5.2, 22, 2.4, quality === 'cinematic' ? 3 : 2, true),
    mRock,
  );
  bedrock.position.set(morX, morY + 0.2, morZ);
  bedrock.castShadow = true;
  bedrock.receiveShadow = true;
  group.add(bedrock);
  batcher.add(group, createWorldScaledBoxGeometry(4.2, 2.2, 3.6, 2), morX, morY + 3.2, morZ, mStoneLight);
  batcher.add(group, createWorldScaledBoxGeometry(2.6, 1.1, 2.6, 2), morX + 8.5, morY + 2.6, morZ + 4, mPlaster);

  // Agricultural dry-stone terrace walls & field boulders along Kidron / western slopes (0 extra dc!)
  const slopeRng = mulberry32(10099);
  const terraceBoulders: Array<[number, number]> = [];
  for (const [tx, tz, len, ang] of [
    [138, 415, 34, 1.48],
    [152, 505, 42, 1.52],
    [168, 605, 36, 1.44],
    [205, 470, 38, 1.55],
    [-118, 410, 30, 1.58],
    [-132, 515, 32, 1.50],
  ] as const) {
    addSegmentedTerraceWall(group, batcher, tx, tz, len, ang, getH, mBasement, 6.5);
    for (let b = 0; b < 5; b += 1) {
      terraceBoulders.push([tx + (slopeRng() - 0.5) * 46, tz + (slopeRng() - 0.5) * 38]);
    }
  }
  for (let b = 0; b < 28; b += 1) {
    const bx = b < 16 ? 115 + slopeRng() * 195 : -240 + slopeRng() * 150;
    const bz = 240 + slopeRng() * 480;
    terraceBoulders.push([bx, bz]);
  }
  group.add(createRubbleSkirtInstanced(terraceBoulders, (bx, bz) => getH(bx, bz) - 0.35, sssRockMat, 10077, [1.2, 2.8]));

  // Olive & cypress groves across Mt. Moriah north, Kidron slopes & Mt. of Olives
  const rng = mulberry32(1001);
  const oliveCoords: Array<[number, number, number]> = [];
  const cypressCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 110; i += 1) {
    const onOlives = i < 72;
    const onKidron = i >= 72 && i < 96;
    const tx = onOlives ? 290 + rng() * 560 : onKidron ? 118 + rng() * 180 : -360 + rng() * 680;
    const tz = onOlives ? -360 + rng() * 820 : onKidron ? 240 + rng() * 440 : -320 + rng() * 200;
    const sc = 0.78 + rng() * 0.58;
    if (i % 5 === 0) cypressCoords.push([tx, tz, sc]);
    else oliveCoords.push([tx, tz, sc]);
  }
  addTreeGroves(group, oliveCoords, getH, 'olive');
  addTreeGroves(group, cypressCoords, getH, 'cypress');

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    altarLightPos: [morX, morY + 4.8, morZ],
    fortification,
    placedHouses,
    palaceBounds: { minCornerY: palMinY, baseBottomY: palBottomY },
    palaceStairMetrics: { maxGapM, maxRiseM: actualRise, maxPitchDeg },
  };
}
