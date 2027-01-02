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
import { createRubbleSkirtInstanced } from '../../shared/sharedRocks';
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

  // Shared S-curved Siloam Tunnel spline (0.00m shaft-to-curve alignment!)
  const tunnelPts = [
    new THREE.Vector3(GIHON_SPRING_X - 5.0, GIHON_WATER_Y + 0.3, GIHON_SPRING_Z),
    new THREE.Vector3(68, getH(68, 602) - 3.0, 602),
    new THREE.Vector3(48, getH(48, 646) - 3.6, 646),
    new THREE.Vector3(8, getH(8, 672) - 4.0, 672),
    new THREE.Vector3(-14, getH(-14, 718) - 3.6, 718),
    new THREE.Vector3(HEZEKIAH_SILOAM_X + 10.0, siloamMetrics.waterY + 0.3, HEZEKIAH_SILOAM_Z - 14.0),
  ];
  const tunnelCurve = new THREE.CatmullRomCurve3(tunnelPts);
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
  // Optional [터널 투시] true terrain-sliced S-curved Siloam Tunnel cutaway + subtle wall-penetrating guide!
  if (showTunnel) {
    terrainMat.uniforms.uTunnelCutaway.value = 1.0;
    const tArr = terrainMat.uniforms.uTunnelPts.value as THREE.Vector3[];
    for (let i = 0; i < Math.min(6, tunnelPts.length); i += 1) {
      tArr[i].copy(tunnelPts[i]);
    }

    // Solid recessed dark-bedrock rock-cut channel visible inside the sliced terrain trench!
    const trenchGeo = new THREE.TubeGeometry(tunnelCurve, 84, 4.1, 10, false);
    const trenchMat = new THREE.MeshBasicMaterial({
      color: '#1b130d',
      transparent: true,
      opacity: 0.96,
      depthWrite: true,
      depthTest: true,
      side: THREE.DoubleSide,
    });
    const trenchMesh = new THREE.Mesh(trenchGeo, trenchMat);
    trenchMesh.renderOrder = 19;
    group.add(trenchMesh);

    // Primary depth-tested subterranean water stream with vivid animated directional chevrons (Gihon -> Siloam)
    const makeStreamMat = (depthTest: boolean, opacityScale: number) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest,
        blending: THREE.NormalBlending,
        uniforms: {
          uColor: { value: new THREE.Color('#0c6f91') },
          uTime: sharedUniforms.uTime,
          uOpacityScale: { value: opacityScale },
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uTime;
          uniform float uOpacityScale;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          varying vec2 vUv;
          void main() {
            float rim = pow(1.0 - abs(dot(vNormal, vViewDir)), 1.45);
            // Sharp directional chevrons traveling along +vUv.x (Gihon -> Siloam)
            float chev = fract(vUv.x * 32.0 - uTime * 1.15 - abs(vUv.y - 0.5) * 1.6);
            float chevronMask = smoothstep(0.08, 0.22, chev) * (1.0 - smoothstep(0.32, 0.52, chev));
            // Deeper subterranean fade along middle buried span vs bright spring/pool portals
            float portal = max(1.0 - smoothstep(0.0, 0.14, vUv.x), smoothstep(0.86, 1.0, vUv.x));
            vec3 col = mix(uColor, vec3(0.48, 0.93, 1.0), chevronMask * 0.90 + rim * 0.3 + portal * 0.25);
            float alpha = (mix(0.48, 0.92, max(chevronMask, portal * 0.8)) + rim * 0.1) * uOpacityScale;
            gl_FragColor = vec4(col, clamp(alpha, 0.14, 0.94));
          }
        `,
      });
    const tubeGeo = new THREE.TubeGeometry(tunnelCurve, 84, 2.0, 10, false);
    const tubeMat = makeStreamMat(true, 1.0);
    const tunnelMesh = new THREE.Mesh(tubeGeo, tubeMat);
    tunnelMesh.renderOrder = 20;
    group.add(tunnelMesh);

    // Translucent X-ray continuity guide ONLY (thinner radius 1.25, opacity 0.55) so path reads under eastern wall
    const ghostGeo = new THREE.TubeGeometry(tunnelCurve, 72, 1.25, 8, false);
    const ghostMat = makeStreamMat(false, 0.55);
    const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
    ghostMesh.renderOrder = 21;
    group.add(ghostMesh);

    // Bright dressed-ashlar hollow 4-piece portal arch frames framing both cutaway tunnel mouths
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
      addPart(1.4, 6.2, 2.2, -2.55, 2.0, 0, mats.limestone);       // bright left jamb
      addPart(1.4, 6.2, 2.2, 2.55, 2.0, 0, mats.limestone);        // bright right jamb
      addPart(6.8, 1.35, 2.4, 0, 5.2, 0, mats.limestone);          // bright lintel
      addPart(1.5, 1.6, 2.65, 0, 5.4, 0.2, mats.limestoneDark);    // contrast keystone
      addPart(3.8, 5.0, 0.65, 0, 1.8, -0.5, mDark);                // deep recessed dark throat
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
    targetHouses: 1280,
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
    eventLight: getSiegeHighlight()
      ? { position: [-665, siegeCampY + 40, -200], color: '#ff6b35', radius: 340, intensity: 1.6 }
      : null,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
      campfires.update(elapsedSec);
    },
  };
}
