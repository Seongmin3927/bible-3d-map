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
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  SILOAM_TERRACE_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';
import { addFirstTempleComplex } from './solomonTemple';

export const BROAD_WALL_POS = { x: -370, z: 255, thicknessM: 7.0, lengthM: 120 } as const;
export const HEZEKIAH_SILOAM_X = -42;
export const HEZEKIAH_SILOAM_Z = 782;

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
}

export function buildHezekiahWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  getSiegeHighlight: () => boolean = () => false,
  showCertainty = false,
  showTunnel = false,
): HezekiahWorldResult {
  const heightfield = createJerusalemHeightfield('hezekiah');
  const getH = heightfield.getHeight;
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
    { x: BROAD_WALL_POS.x + 25, z: BROAD_WALL_POS.z + 36, radiusM: 46 },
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
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0, urbanMaskTex);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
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
  for (let i = 0; i < 6; i += 1) {
    const dx = BROAD_WALL_POS.x - 16 + i * 16;
    const dz = BROAD_WALL_POS.z + 34 + (i % 2) * 8;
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

  // Shared S-curved Siloam Tunnel spline with STRICTLY monotonically descending water gradient (Gihon -> Siloam!)
  const yStart = GIHON_WATER_Y;
  const yEnd = Math.min(GIHON_WATER_Y - 0.34, siloamMetrics.waterY);
  const lerpY = (f: number) => yStart + (yEnd - yStart) * f;
  const tunnelPts = [
    new THREE.Vector3(GIHON_SPRING_X - 5.0, lerpY(0.0), GIHON_SPRING_Z),
    new THREE.Vector3(68, lerpY(0.18), 602),
    new THREE.Vector3(48, lerpY(0.38), 646),
    new THREE.Vector3(8, lerpY(0.58), 672),
    new THREE.Vector3(-14, lerpY(0.80), 718),
    new THREE.Vector3(HEZEKIAH_SILOAM_X + 10.0, lerpY(1.0), HEZEKIAH_SILOAM_Z - 14.0),
  ];
  const tunnelCurve = new THREE.CatmullRomCurve3(tunnelPts, false, 'centripetal', 0.5);
  const tunnelYProfile: number[] = [];
  for (let i = 0; i < 32; i += 1) {
    tunnelYProfile.push(tunnelCurve.getPointAt(i / 31).y);
  }
  const wellPtA = tunnelCurve.getPointAt(0.36);
  const wellPtB = tunnelCurve.getPointAt(0.72);
  const wellCoords: Array<[number, number, THREE.Vector3]> = [
    [wellPtA.x, wellPtA.z, wellPtA],
    [wellPtB.x, wellPtB.z, wellPtB],
  ];

  // Two enriched grounded stone wellheads snapped EXACTLY over the S-curved tunnel spline!
  const mRope = new THREE.MeshStandardMaterial({ color: '#b59c72', roughness: 0.96 });
  for (const [wx, wz] of wellCoords) {
    const wy = getH(wx, wz);
    let minA = wy;
    for (const ax of [-3.1, 3.1]) {
      for (const az of [-3.1, 3.1]) {
        const cy = getH(wx + ax, wz + az);
        if (cy < minA) minA = cy;
      }
    }
    const baseY = minA - 2.6;
    const apronH = Math.max(2.6, wy + 0.35 - baseY);
    batcher.add(group, createWorldScaledBoxGeometry(6.2, apronH, 6.2, 4), wx, baseY + apronH * 0.5, wz, mats.flagstone);
    const curbH = 2.4;
    batcher.add(group, createWorldScaledBoxGeometry(3.6, curbH, 3.6, 3), wx, wy + 0.35 + curbH * 0.5, wz, mats.limestoneDark);
    batcher.add(group, createWorldScaledBoxGeometry(4.1, 0.45, 4.1, 3), wx, wy + 2.85, wz, mats.limestone);
    batcher.add(group, createWorldScaledBoxGeometry(2.1, 0.5, 2.1, 2), wx, wy + 2.95, wz, mDark);
    // Twin timber uprights + horizontal cedar windlass beam + hanging rope & wooden bucket
    for (const dx of [-1.45, 1.45]) {
      batcher.add(group, createWorldScaledBoxGeometry(0.32, 2.8, 0.32, 2), wx + dx, wy + 4.15, wz, mats.cedar);
    }
    batcher.add(group, createWorldScaledBoxGeometry(3.6, 0.34, 0.34, 3), wx, wy + 5.4, wz, mats.cedar);
    batcher.add(group, createWorldScaledBoxGeometry(0.08, 1.85, 0.08, 1), wx + 0.15, wy + 4.35, wz, mRope);
    batcher.add(group, createWorldScaledBoxGeometry(0.62, 0.68, 0.62, 1), wx + 0.15, wy + 3.42, wz, mats.cedar);
  }
  // Optional [터널 투시] true terrain-sliced OPEN U-shaped rock-cut channel + unoccluded cyan water ribbon!
  if (showTunnel) {
    terrainMat.uniforms.uTunnelCutaway.value = 1.0;
    const tArr = terrainMat.uniforms.uTunnelPts.value as THREE.Vector3[];
    for (let i = 0; i < 10; i += 1) {
      tArr[i].copy(tunnelCurve.getPointAt(i / 9));
    }

    // Build OPEN-TOP U-shaped rock-cut trough with lowered front cutaway lip (water 100% readable!)
    const uSegs = 48;
    const profile: Array<[number, number]> = [
      [-3.1, 2.3],
      [-2.5, -1.0],
      [0.0, -1.2],
      [2.5, -1.0],
      [3.0, 1.15],
    ];
    const tPos: number[] = [];
    const tUv: number[] = [];
    const tIdx: number[] = [];
    const upVec = new THREE.Vector3(0, 1, 0);
    for (let si = 0; si <= uSegs; si += 1) {
      const t = si / uSegs;
      const p = tunnelCurve.getPointAt(t);
      const tan = tunnelCurve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
      for (let pi = 0; pi < profile.length; pi += 1) {
        const [rx, ry] = profile[pi];
        tPos.push(p.x + right.x * rx, p.y + ry, p.z + right.z * rx);
        tUv.push(t * 24.0, pi / (profile.length - 1));
      }
      if (si < uSegs) {
        const baseA = si * profile.length;
        const baseB = (si + 1) * profile.length;
        for (let pi = 0; pi < profile.length - 1; pi += 1) {
          tIdx.push(baseA + pi, baseB + pi, baseB + pi + 1);
          tIdx.push(baseA + pi, baseB + pi + 1, baseA + pi + 1);
        }
      }
    }
    const troughGeo = new THREE.BufferGeometry();
    troughGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    troughGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
    troughGeo.setIndex(tIdx);
    troughGeo.computeVertexNormals();
    const troughMat = cloneMasonryMaterial(mats.limestoneDark, '#8d7d65');
    troughMat.side = THREE.DoubleSide;
    troughMat.roughness = 0.94;
    const troughMesh = new THREE.Mesh(troughGeo, troughMat);
    troughMesh.receiveShadow = true;
    troughMesh.renderOrder = 19;
    group.add(troughMesh);

    // Vivid animated directional cyan chevron water ribbon seated inside the OPEN U-channel (100% unoccluded!)
    const wPos: number[] = [];
    const wUv: number[] = [];
    const wIdx: number[] = [];
    const halfW = 2.2;
    for (let si = 0; si <= uSegs; si += 1) {
      const t = si / uSegs;
      const p = tunnelCurve.getPointAt(t);
      const tan = tunnelCurve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
      const wy = p.y - 0.55;
      wPos.push(p.x - right.x * halfW, wy, p.z - right.z * halfW);
      wPos.push(p.x + right.x * halfW, wy, p.z + right.z * halfW);
      wUv.push(t, 0.0, t, 1.0);
      if (si < uSegs) {
        const b = si * 2;
        wIdx.push(b, b + 2, b + 3, b, b + 3, b + 1);
      }
    }
    const waterRibbonGeo = new THREE.BufferGeometry();
    waterRibbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    waterRibbonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wUv, 2));
    waterRibbonGeo.setIndex(wIdx);
    waterRibbonGeo.computeVertexNormals();

    const makeStreamMat = (
      depthTest: boolean,
      opacityScale: number,
      depthFunc: THREE.DepthModes = THREE.LessEqualDepth,
    ) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest,
        depthFunc,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uColor: { value: new THREE.Color('#0c7ca0') },
          uTime: sharedUniforms.uTime,
          uOpacityScale: { value: opacityScale },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uTime;
          uniform float uOpacityScale;
          varying vec2 vUv;
          void main() {
            // Crisp directional chevrons traveling along +vUv.x (Gihon -> Siloam)
            float chev = fract(vUv.x * 28.0 - uTime * 1.15 - abs(vUv.y - 0.5) * 1.8);
            float chevronMask = smoothstep(0.08, 0.22, chev) * (1.0 - smoothstep(0.32, 0.50, chev));
            float edgeFoam = smoothstep(0.38, 0.50, abs(vUv.y - 0.5));
            float portal = max(1.0 - smoothstep(0.0, 0.14, vUv.x), smoothstep(0.86, 1.0, vUv.x));
            vec3 col = mix(uColor, vec3(0.54, 0.96, 1.0), chevronMask * 0.92 + edgeFoam * 0.35 + portal * 0.22);
            float alpha = (mix(0.76, 0.98, max(chevronMask, portal * 0.7)) + edgeFoam * 0.1) * uOpacityScale;
            gl_FragColor = vec4(col, clamp(alpha, 0.18, 0.98));
          }
        `,
      });
    const waterRibbonMesh = new THREE.Mesh(waterRibbonGeo, makeStreamMat(true, 1.0));
    waterRibbonMesh.renderOrder = 20;
    group.add(waterRibbonMesh);

    // Subtle translucent X-ray guide rendering ONLY where occluded underground or beneath the city wall!
    const ghostGeo = new THREE.TubeGeometry(tunnelCurve, 48, 0.48, 6, false);
    const ghostMat = makeStreamMat(true, 0.24, THREE.GreaterDepth);
    const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
    ghostMesh.renderOrder = 21;
    group.add(ghostMesh);

    // Wide bright dressed-ashlar hollow 4-piece portal arch frames clearly framing the open U-channel!
    const mkPortalFrame = (pos: THREE.Vector3, tangent: THREE.Vector3) => {
      const yaw = Math.atan2(tangent.x, tangent.z);
      const frame = new THREE.Group();
      frame.position.copy(pos);
      frame.rotation.y = yaw;
      const addPart = (w: number, h: number, d: number, px: number, py: number, pz: number, mat: THREE.Material) => {
        const m = new THREE.Mesh(createWorldScaledBoxGeometry(w, h, d, 3), mat);
        m.position.set(px, py, pz);
        frame.add(m);
      };
      addPart(1.6, 6.8, 2.4, -3.35, 2.2, 0, mats.limestone);       // wide bright left jamb
      addPart(1.6, 6.8, 2.4, 3.35, 2.2, 0, mats.limestone);        // wide bright right jamb
      addPart(8.4, 1.45, 2.6, 0, 5.75, 0, mats.limestone);         // wide bright lintel
      addPart(1.6, 1.85, 2.9, 0, 5.95, 0.25, mats.limestoneDark);  // contrast keystone
      addPart(5.2, 5.6, 0.65, 0, 1.95, -0.55, mDark);              // deep recessed dark throat
      group.add(frame);
    };
    mkPortalFrame(tunnelPts[0], tunnelCurve.getTangent(0.01));
    mkPortalFrame(tunnelPts[tunnelPts.length - 1], tunnelCurve.getTangent(0.99));

    // Vertical cutaway shafts snapped EXACTLY onto wellPtA/wellPtB (0.00m horizontal offset!)
    for (const [sx, sz, pt] of wellCoords) {
      const topY = getH(sx, sz) + 2.6;
      const botY = pt.y;
      const shH = Math.max(2.0, topY - botY);
      const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, shH, 8), ghostMat);
      shaftMesh.position.set(sx, botY + shH * 0.5, sz);
      shaftMesh.renderOrder = 21;
      group.add(shaftMesh);
    }
  }

  // Dense lane-and-lot party-wall refugee city fabric strictly INSIDE `HEZEKIAH_WALL_POLY`!
  const placedHouses = populateWalledCityFabric(group, batcher, {
    wallPoly: HEZEKIAH_WALL_POLY,
    wallPath: HEZEKIAH_WALL_PATH,
    bounds: hezBounds,
    streetPaths: hezStreets,
    alleyPaths: hezAlleys,
    exclusions: hezExclusions,
    targetHouses: 1215,
    heroCompactCap: 235,
    treeCount: 64,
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

  // Foreground hillside boulders & dry-stone terrace walls outside western/eastern walls (0 extra dc!)
  const hezHillRng = mulberry32(7019);
  const hezBoulders: Array<[number, number]> = [];
  for (const [tx, tz, len, ang] of [
    [-510, 520, 44, 1.35],
    [-490, 620, 38, 1.42],
    [138, 480, 42, 1.52],
    [145, 610, 36, 1.48],
    [-280, 895, 42, 0.12],
  ] as const) {
    addSegmentedTerraceWall(group, batcher, tx, tz, len, ang, getH, mBasement, 6.5);
  }
  for (let b = 0; b < 32; b += 1) {
    const bx = b < 16 ? -620 + hezHillRng() * 190 : 120 + hezHillRng() * 210;
    const bz = 260 + hezHillRng() * 540;
    hezBoulders.push([bx, bz]);
  }
  const mSlopeRock = createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4');
  group.add(createRubbleSkirtInstanced(hezBoulders, (bx, bz) => getH(bx, bz) - 0.35, mSlopeRock, 70177, [1.2, 2.8]));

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
    eventLight: getSiegeHighlight()
      ? { position: [-665, siegeCampY + 40, -200], color: '#ff6b35', radius: 340, intensity: 1.6 }
      : null,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
      campfires.update(elapsedSec);
    },
  };
}
