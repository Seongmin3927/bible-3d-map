import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import {
  ClassicalKit,
  addRunningWall,
  createClassicalMaterials,
  createGableEnd,
  createGableRoof,
  createTiledHouseBuilder,
  type FootprintRecord,
} from '../shared/classicalKit';
import { createMerchantShipGeometry } from '../shared/sharedBoats';
import { addTreeGroves } from '../shared/sharedEffects';
import { createSteadyFires } from '../shared/sharedFire';
import { isPointInsidePolygon, minDistToPolyline } from '../shared/sharedFortification';
import { StaticBoxBatcher, computeMeshStats, createWorldScaledBoxGeometry } from '../shared/sharedGeometry';
import { populateWalledCityFabric, type PlacedHouseRecord } from '../shared/sharedHouseKit';
import { addFigures, type FigureSpec } from '../shared/sharedPeople';
import { createBiomeTerrainMaterial, createWaveWaterMaterial, type ShaderLightingUniforms } from '../shared/sharedShaders';
import { buildFocusedTerrain, buildRoadRibbon } from '../shared/sharedTerrain';
import { EPHESUS_HALF_EXTENT, EPHESUS_LANDMARKS, EPHESUS_THEATRE, getEphesusHeight } from './ephesusMath';

type XZ = [number, number];
const E = Math.PI / 2; // faces east (+X)
const W = -Math.PI / 2;
const N = Math.PI;
const S = 0;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Street of the harbour, street before the theatre, the Embolos, and the way to the Artemision. */
const STREETS: ReadonlyArray<ReadonlyArray<XZ>> = [
  [[-178, 0], [52, 0]],
  [[62, -30], [60, 30], [58, 92], [56, 148]],
  [[56, 148], [104, 180], [156, 222]],
  [[62, -30], [72, -120], [62, -230], [56, -336]],
  [[-64, -4], [-66, -200]],
  [[-64, 4], [-66, 262]],
  [[-128, -118], [-4, -112], [72, -120]],
  [[-132, 176], [-66, 176], [56, 168]],
  [[-4, -4], [-4, -200]],
];

const TOWN: ReadonlyArray<XZ> = [
  [-174, -196], [40, -206], [88, -176], [88, -74], [70, -60], [70, 66], [96, 140], [160, 176], [310, 186], [318, 292],
  [170, 306], [60, 282], [-60, 296], [-172, 236],
];

export interface EphesusWorld extends BuiltSceneWorld {
  buildings: FootprintRecord[];
  houses: PlacedHouseRecord[];
  feet: Array<[number, number, number]>;
  cityWall: Array<{ x: number; z: number; bottom: number; top: number }>;
}

/**
 * Ephesus about AD 55 (Acts 19). Left out because they are later: the library of Celsus, the
 * temples of Domitian and Hadrian, the harbour baths, the Arcadian colonnades and the enlarged
 * upper tiers and storeyed facade of the theatre.
 */
export function buildEphesusWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  getRiotFocus: () => boolean,
): EphesusWorld {
  const cinematic = quality === 'cinematic';
  const riot = getRiotFocus();
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();
  const rng = mulberry32(55);
  const getH = getEphesusHeight;
  const mats = createClassicalMaterials();
  const kit = new ClassicalKit(group, batcher, mats, getH);
  const std = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 });

  const terrain = new THREE.Mesh(
    buildFocusedTerrain(EPHESUS_HALF_EXTENT, cinematic ? 208 : 136, getH, { x: [-235, 340], z: [-440, 320], share: 0.84 }),
    createBiomeTerrainMaterial(sharedUniforms, {
      soilWarm: '#a58c62',
      soilCool: '#7d6e4c',
      cliffDark: '#a2957d',
      cliffLight: '#c9bda3',
      vegColor: '#66713c',
      vegMinY: 2,
      vegStrength: 0.42,
      noiseScale: 0.0055,
      landscape: {
        scrub: 0.85, outcrop: 0.6, terraces: 0.3, scrubHex: '#4f5c32', stoneHex: '#b5ab95',
        fields: 0.5, fieldMaxY: 12, fieldHex: '#8c7748', cropHex: '#79833f',
        clear: [[-50, 20, 150, 210], [230, 238, 105, 66], [140, -392, 96, 62], [96, 0, 70, 70]],
      },
    }),
  );
  terrain.receiveShadow = true;
  group.add(terrain);
  const waterGeo = new THREE.PlaneGeometry(640, 1520, 24, 40);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeo, createWaveWaterMaterial(sharedUniforms, { value: 0.06 }, '#3f7f80', '#123f58'));
  water.position.set(-505, 0, 0);
  group.add(water);

  // ── Theatre, still without its imperial enlargement ─────────────────────────────────
  kit.theatre('great-theatre', EPHESUS_THEATRE);

  // ── Lower (square) agora with its stoas and the gate of Mazaeus and Mithridates ─────
  const [ax, , az] = EPHESUS_LANDMARKS.agora;
  kit.stoa({ name: 'agora-north-stoa', x: ax, z: az - 44, rot: S, length: 78, depth: 10, order: 'ionic', colH: 5.2, spacing: 3.3 });
  kit.stoa({ name: 'agora-west-stoa', x: ax - 46, z: az + 2, rot: E, length: 78, depth: 10, order: 'ionic', colH: 5.2, spacing: 3.3 });
  kit.stoa({ name: 'agora-east-stoa', x: ax + 46, z: az - 2, rot: W, length: 76, depth: 10, order: 'doric', colH: 5.2, spacing: 3.3 });
  kit.stoa({ name: 'agora-south-stoa', x: ax - 15, z: az + 46, rot: N, length: 48, depth: 10, order: 'ionic', colH: 5.2, spacing: 3.3 });
  {
    const f = kit.frame(ax + 30, az + 48, S);
    const g = kit.ground(ax + 30, az + 48, 18, 7, S);
    const gate = new THREE.Shape();
    gate.moveTo(-8.4, 0);
    gate.lineTo(8.4, 0);
    gate.lineTo(8.4, 9.4);
    gate.lineTo(-8.4, 9.4);
    gate.closePath();
    for (const [x, r, h] of [[-5.1, 1.35, 4.3], [0, 1.8, 5], [5.1, 1.35, 4.3]] as const) {
      const hole = new THREE.Path();
      hole.moveTo(x - r, 0);
      hole.lineTo(x - r, h);
      hole.absarc(x, h, r, Math.PI, 0, true);
      hole.lineTo(x + r, 0);
      hole.closePath();
      gate.holes.push(hole);
    }
    const geo = new THREE.ExtrudeGeometry(gate, { depth: 4.6, bevelEnabled: false, curveSegments: 8 });
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5);
    geo.translate(0, 0, -2.3);
    f.geo(geo, 0, g.max + 0.1, 0, mats.marble);
    f.box(17.6, 1 + g.max - g.min + 0.8, 6, 0, (g.max + 0.1 + g.min - 1) / 2, 0, mats.stone);
    f.box(17.8, 0.5, 5.6, 0, g.max + 9.5, 0, mats.marbleWarm);
    f.box(16.8, 2, 4.4, 0, g.max + 10.7, 0, mats.marble);
    f.box(17.4, 0.35, 5, 0, g.max + 11.8, 0, mats.marbleWarm);
    for (const e of [-1, 1]) for (const x of [-7.6, -2.9, 2.9, 7.6]) f.box(0.8, 8.9, 0.3, x, g.max + 4.6, e * 2.4, mats.marbleWarm);
  }
  // Paved square, stalls of the traders and silversmiths (Acts 19:24)
  const agoraY = kit.ground(ax, az, 78, 76, S).max + 0.08;
  batcher.add(group, createWorldScaledBoxGeometry(80, 1.4, 78, 5, true), ax, agoraY - 0.7, az, mats.stone);
  const awnings = ['#8f5240', '#a78a5c', '#5f6b70', '#9c7a4a'].map(std);
  for (let i = 0; i < 26; i += 1) {
    const x = ax - 31 + (i % 9) * 7.4;
    const z = az - 27 + Math.floor(i / 9) * 27 + (i % 2) * 1.5;
    for (const e of [-1, 1]) for (const q of [-1, 1]) batcher.add(group, new THREE.BoxGeometry(0.1, 2.3, 0.1), x + e * 1.5, agoraY + 1.15, z + q * 1.1, mats.wood);
    batcher.add(group, new THREE.BoxGeometry(3.5, 0.07, 2.7), x, agoraY + 2.35 + (i % 3) * 0.04, z, awnings[i % 4]);
    batcher.add(group, new THREE.BoxGeometry(2.7, 0.8, 0.8), x, agoraY + 0.4, z + 0.7, mats.wood);
    for (let k = 0; k < 3; k += 1) batcher.add(group, new THREE.BoxGeometry(0.3, 0.4, 0.26), x - 0.8 + k * 0.8, agoraY + 1, z + 0.7, i % 3 ? mats.clayTile : mats.marble);
  }
  for (const [x, z, r] of [[-14, -12, S], [12, -14, S], [0, 10, N], [-26, 12, E], [26, 10, W]] as const) kit.statue(ax + x, az + z, r, 2.3, rng() < 0.5 ? mats.bronze : mats.marble, agoraY);

  // ── Hall of Tyrannus: a lecture hall with a small court; its site is unknown ────────
  const [tx, , tz] = EPHESUS_LANDMARKS.tyrannus;
  kit.temple({
    name: 'hall-of-tyrannus', x: tx - 9, z: tz, rot: E, width: 13, length: 17, front: 4, side: 2,
    order: 'doric', colH: 5, colR: 0.42, plan: 'front', roof: 'clay', rise: 1.8, steps: 2,
  });
  kit.stoa({ name: 'tyrannus-court-north', x: tx + 9, z: tz - 9, rot: S, length: 17, depth: 4.6, order: 'doric', colH: 3.7, spacing: 2.8 });
  kit.stoa({ name: 'tyrannus-court-south', x: tx + 9, z: tz + 9, rot: N, length: 17, depth: 4.6, order: 'doric', colH: 3.7, spacing: 2.8 });

  // ── Upper agora: royal stoa (AD 11), city hall, small temples of the Augustan age ───
  const [ux, uy, uz] = EPHESUS_LANDMARKS.upperAgora;
  batcher.add(group, createWorldScaledBoxGeometry(112, 1.2, 46, 5, true), ux, uy - 0.5, uz, mats.stone);
  kit.stoa({ name: 'basilica-stoa', x: ux, z: uz - 26, rot: S, length: 108, depth: 14, order: 'ionic', colH: 6.2, spacing: 3.6, storeys: 2, steps: 3 });
  kit.stoa({ name: 'upper-south-stoa', x: ux + 4, z: uz + 27, rot: N, length: 92, depth: 9, order: 'doric', colH: 5, spacing: 3.2 });
  kit.temple({
    name: 'upper-agora-temple', x: ux - 24, z: uz + 2, rot: E, width: 14, length: 21, front: 6, side: 9,
    order: 'corinthian', colH: 7.2, colR: 0.42, rise: 2.1,
  });
  kit.temple({
    name: 'prytaneion', x: ux - 30, z: uz - 44, rot: S, width: 14, length: 17, front: 4, side: 2,
    order: 'doric', colH: 6.6, colR: 0.56, plan: 'front', roof: 'clay', rise: 1.9,
  });

  // ── Artemision: 8 by 21 Ionic columns, double rows, altar court to the west ─────────
  const [rx, , rz] = EPHESUS_LANDMARKS.artemis;
  kit.temple({
    name: 'artemision', x: rx, z: rz, rot: W, width: 51.4, length: 111.5, front: 8, side: 21,
    order: 'ionic', colH: 18, colR: 0.92, steps: 10, stepH: 0.27, rise: 7.2, dipteral: true, sculpture: true,
  });
  const altarX = rx - 84;
  const ag = kit.ground(altarX, rz, 24, 34, W);
  {
    const f = kit.frame(altarX, rz, W);
    const top = ag.max + 1.5;
    f.box(33, top - ag.min + 1, 22, 0, (top + ag.min - 1) / 2, 0, mats.marble);
    for (const e of [-1, 1]) {
      f.box(2, 4.6, 20, e * 15.4, top + 2.3, 0, mats.marbleWarm);
      for (let i = 0; i < 6; i += 1) kit.column('ionic', ...[f.at(e * 13.6, -8 + i * 3.4)].map(([x, z]) => [x, top, z] as const)[0], 4.6, 0.27, W);
    }
    f.box(33, 4.6, 2, 0, top + 2.3, -9.4, mats.marbleWarm);
    f.box(33.6, 0.6, 3.4, 0, top + 4.9, -9, mats.marble);
    for (const e of [-1, 1]) f.box(3.6, 0.6, 20, e * 14.6, top + 4.9, 0, mats.marble);
    f.box(7, 1.7, 4, 0, top + 0.85, -2, mats.marble);
    for (let i = 0; i < 5; i += 1) f.box(20, 0.3 * (5 - i), 0.5, 0, ag.max + 0.15 * (5 - i), 11.3 + i * 0.5, mats.stone);
  }
  for (const e of [-1, 1]) {
    addRunningWall(group, batcher, [[altarX - 34, rz + e * 54], [rx + 76, rz + e * 54]], (x, z) => getH(x, z) + 3.2, 1, getH, mats.stone, 9);
  }
  addRunningWall(group, batcher, [[rx + 76, rz - 54], [rx + 76, rz + 54]], (x, z) => getH(x, z) + 3.2, 1, getH, mats.stone, 9);

  // ── Harbour: quay in founded blocks, warehouses, merchantmen ────────────────────────
  const quayTop = 3.35;
  for (let z = -140; z < 140; z += 10) {
    const lo = Math.min(getH(-196, z), getH(-196, z + 10), getH(-196, z + 5)) - 1;
    batcher.add(group, createWorldScaledBoxGeometry(18, quayTop - lo, 10.1, 5, true), -187, (quayTop + lo) / 2, z + 5, mats.stone);
    batcher.add(group, createWorldScaledBoxGeometry(1.2, 0.3, 10.1, 4, true), -195.3, quayTop + 0.1, z + 5, mats.marbleWarm);
    batcher.add(group, new THREE.CylinderGeometry(0.28, 0.34, 1.1, 8), -194.6, quayTop + 0.5, z + 5, mats.marbleWarm);
  }
  const pier: ReadonlyArray<XZ> = [[-196, 52], [-196, -46]];
  for (const [px, pz] of pier) {
    for (let k = 0; k < 4; k += 1) {
      const x = px - 5 - k * 10;
      const lo = getH(x - 5, pz) - 1;
      batcher.add(group, createWorldScaledBoxGeometry(10.1, 2.5 - lo, 6, 5, true), x, (2.5 + lo) / 2, pz, mats.stone);
    }
  }
  const warehouses: ReadonlyArray<readonly [number, number, number]> = [[-153, -78, 34], [-153, -38, 34], [-153, 38, 34], [-153, 78, 34]];
  for (const [x, z, len] of warehouses) {
    const f = kit.frame(x, z, S);
    const g = kit.ground(x, z, 20, len, S);
    const eave = g.max + 6.2;
    f.box(20, eave - g.min + 1, len, 0, (eave + g.min - 1) / 2, 0, mats.plasterWarm);
    f.box(20.3, 1.4, len + 0.3, 0, g.max + 0.7, 0, mats.stone);
    f.geo(createGableRoof(20, len, 3.6, 0.6, 0.3), 0, eave + 0.1, 0, mats.clayTile);
    for (const e of [-1, 1]) f.geo(createGableEnd(20, 3.6, (e * len) / 2, e), 0, eave, 0, mats.plasterWarm);
    for (let i = -1; i <= 1; i += 1) {
      f.box(0.2, 3.6, 3, -10.1, g.max + 1.8, i * 10.5, mats.wood);
      f.box(0.2, 0.5, 1.6, -10.1, g.max + 5.1, i * 10.5, mats.dark);
    }
  }
  const jar = [[0.02, 0], [0.16, 0.22], [0.24, 0.62], [0.2, 0.86], [0.08, 0.98], [0.1, 1.2]].map(([r, h]) => new THREE.Vector2(r, h));
  for (let i = 0; i < 90; i += 1) {
    const pile = Math.floor(i / 15);
    batcher.add(group, new THREE.LatheGeometry(jar, 7), -180 + (i % 5) * 0.52, quayTop, -104 + pile * 38 + Math.floor((i % 15) / 5) * 0.52, mats.clayTile);
  }
  for (let i = 0; i < 34; i += 1) {
    const s = 0.8 + rng() * 0.6;
    batcher.add(group, new THREE.BoxGeometry(s, s * 0.8, s), -181 + rng() * 6, quayTop + s * 0.4, -125 + rng() * 245, i % 3 ? mats.wood : awnings[1], rng());
  }
  const berths: ReadonlyArray<readonly [number, number, number, number]> = [
    [-203, -14, 0.03, 1], [-216, 44, 1.52, 0.92], [-204, 88, Math.PI, 1.05], [-216, -54, 1.6, 0.85], [-205, -104, 0.05, 0.95], [-262, 20, 2.2, 1],
  ];
  const ship = createMerchantShipGeometry();
  const shipTimber = new THREE.InstancedMesh(ship.timber, new THREE.MeshStandardMaterial({ color: '#5e4128', roughness: 0.88, side: THREE.DoubleSide }), berths.length);
  const shipSails = new THREE.InstancedMesh(ship.sails, new THREE.MeshStandardMaterial({ color: '#c4b595', roughness: 0.95, side: THREE.DoubleSide }), berths.length);
  const d = new THREE.Object3D();
  const ride = (t: number) => {
    berths.forEach(([x, z, rot, s], i) => {
      d.position.set(x, 0.15 + Math.sin(t * 0.9 + i * 1.8) * 0.12, z);
      d.rotation.set(Math.sin(t * 0.7 + i) * 0.006, rot, Math.sin(t * 0.8 + i * 2.1) * 0.016);
      d.scale.setScalar(s);
      d.updateMatrix();
      shipTimber.setMatrixAt(i, d.matrix);
      shipSails.setMatrixAt(i, d.matrix);
    });
    shipTimber.instanceMatrix.needsUpdate = true;
    shipSails.instanceMatrix.needsUpdate = true;
  };
  ride(0);
  shipTimber.castShadow = true;
  group.add(shipTimber, shipSails);

  // ── Hellenistic circuit of Lysimachus over both hills ───────────────────────────────
  const circuit: ReadonlyArray<XZ> = [
    [-176, 300], [-120, 372], [-20, 428], [90, 446], [210, 430], [320, 372], [384, 262], [396, 150], [376, 20], [330, -96], [236, -168], [120, -214], [-60, -226], [-180, -214],
  ];
  const cityWall = addRunningWall(group, batcher, circuit, (x, z) => getH(x, z) + 6, 2.8, getH, mats.stone, 7);
  for (let i = 4; i < cityWall.length; i += 9) {
    const { x, z } = cityWall[i];
    const g = kit.ground(x, z, 9, 9, S);
    batcher.add(group, createWorldScaledBoxGeometry(8.4, g.max + 10.5 - g.min + 1, 8.4, 5, true), x, (g.max + 10.5 + g.min - 1) / 2, z, mats.stone, i);
  }

  // ── Town houses on a regular grid ───────────────────────────────────────────────────
  const clearOfBuildings = (x: number, z: number, pad: number) =>
    kit.records.every((r) => {
      const [c, s] = [Math.cos(r.rot), Math.sin(r.rot)];
      const lx = (x - r.x) * c - (z - r.z) * s;
      const lz = (x - r.x) * s + (z - r.z) * c;
      return Math.abs(lx) > r.w / 2 + pad || Math.abs(lz) > r.l / 2 + pad;
    });
  const steep = (x: number, z: number) => Math.hypot(getH(x + 5, z) - getH(x - 5, z), getH(x, z + 5) - getH(x, z - 5)) / 10;
  const reserved = (x: number, z: number, pad: number) =>
    Math.hypot(x - EPHESUS_THEATRE.x, z - EPHESUS_THEATRE.z) < 58 + pad ||
    (Math.abs(x - ax) < 53 + pad && Math.abs(z - az) < 54 + pad) ||
    (Math.abs(x - tx) < 21 + pad && Math.abs(z - tz) < 13 + pad) ||
    (Math.abs(x - ux) < 60 + pad && z > uz - 56 - pad && z < uz + 34 + pad) ||
    (x < -140 + pad && Math.abs(z) < 98 + pad) ||
    x < -172 ||
    steep(x, z) > 0.27;
  const houses = populateWalledCityFabric(group, batcher, {
    wallPoly: TOWN,
    wallPath: TOWN,
    bounds: { minX: -174, maxX: 320, minZ: -208, maxZ: 308 },
    streetPaths: STREETS,
    streetHalfWidthM: 3.4,
    extraExclude: (x, z, pad) => reserved(x, z, pad * 0.5),
    targetHouses: cinematic ? 520 : 400,
    heroCompactCap: 0,
    treeCount: 0,
    emitStreets: false,
    emitTrees: false,
    clearanceM: 4,
    lotWidthRange: [11, 15],
    lotDepthRange: [10.5, 14],
    heightRange: [3.6, 6.2],
    gridAngle: 0,
    seed: 551,
    getH,
    mats: { basement: mats.stone, wall: mats.plaster, wallAlt: mats.plasterWarm, trim: mats.stone, roof: mats.clayTile, wood: mats.wood, dark: mats.dark },
    paveMat: mats.stone,
    houseBuilder: createTiledHouseBuilder(mats),
  });
  STREETS.forEach((s, i) => batcher.add(group, buildRoadRibbon(s, i < 3 ? 4.6 : 2.6, getH, 0.18), 0, 0, 0, i < 3 ? mats.marbleWarm : mats.stone, 0, false, true));

  // ── Trees ───────────────────────────────────────────────────────────────────────────
  const olives: Array<[number, number, number]> = [];
  const cypresses: Array<[number, number, number]> = [];
  for (let i = 0; i < 4000 && olives.length < (cinematic ? 120 : 70); i += 1) {
    const x = -170 + rng() * 620;
    const z = -460 + rng() * 890;
    if (isPointInsidePolygon(x, z, TOWN as XZ[]) || getH(x, z) < 1.5 || !clearOfBuildings(x, z, 9)) continue;
    if (Math.hypot(x - EPHESUS_THEATRE.x, z - EPHESUS_THEATRE.z) < 64 || Math.hypot(x - altarX, z - rz) < 30) continue;
    if (STREETS.some((s) => minDistToPolyline(x, z, s) < 6) || minDistToPolyline(x, z, circuit) < 8) continue;
    if (olives.length % 3 === 2 && cypresses.length < 40) cypresses.push([x + 5, z, 0.8 + rng() * 0.6]);
    olives.push([x, z, 0.75 + rng() * 0.6]);
  }
  for (let i = 0; i < 8; i += 1) for (const e of [-1, 1]) cypresses.push([rx - 52 + i * 15, rz + e * 42, 1.05]);
  addTreeGroves(group, olives, getH, 'olive');
  addTreeGroves(group, cypresses, getH, 'cypress');

  // ── People; with the toggle on, the crowd of Acts 19:29-34 fills the theatre ────────
  const figures: FigureSpec[] = [];
  const robes = ['#d9ceb5', '#c7b491', '#8b6a4b', '#97563f', '#6c7480', '#b99a5e'];
  const put = (x: number, z: number, rot: number, pose: FigureSpec['pose'], y?: number) =>
    figures.push({ x, z, rot, pose, lift: y === undefined ? 0.2 : y - getH(x, z), color: robes[figures.length % robes.length] });
  const t = EPHESUS_THEATRE;
  const dr = (t.rOut - t.rIn) / t.tiers;
  const seat = (tier: number, a: number, pose: FigureSpec['pose']) => {
    const r = t.rIn + dr * (tier + 0.62);
    const x = t.x + Math.cos(a) * r;
    const z = t.z + Math.sin(a) * r;
    put(x, z, Math.atan2(t.x - x, t.z - z), pose, t.y + (t.rise / t.tiers) * (tier + 1) + 0.02);
  };
  if (riot) {
    for (let i = 0; i < (cinematic ? 1200 : 540); i += 1) {
      const tier = Math.floor(Math.pow(rng(), 1.5) * (t.tiers - 2));
      if (tier === Math.floor(t.tiers * 0.55)) continue;
      seat(tier, (rng() - 0.5) * 2 * (t.half - 0.12), rng() < 0.42 ? 'crowdRaise' : 'crowd');
    }
    for (let i = 0; i < 46; i += 1) {
      const a = rng() * 6.28;
      const r = Math.sqrt(rng()) * 11;
      put(t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, E, i % 3 ? 'crowdRaise' : 'crowd', t.y + 0.1);
    }
  } else {
    for (let i = 0; i < 16; i += 1) seat(Math.floor(rng() * 12), (rng() - 0.5) * 2.6, 'stand');
  }
  for (let i = 0; i < (riot ? 30 : 64); i += 1) put(-172 + rng() * 218, (rng() - 0.5) * 7.4, rng() < 0.5 ? E : W, i % 4 === 0 ? 'carry' : 'stand');
  for (let i = 0; i < 60; i += 1) {
    const x = ax - 34 + rng() * 68;
    const z = az - 33 + rng() * 66;
    put(x, z, rng() * 6.28, i % 5 === 0 ? 'carry' : 'stand', agoraY);
  }
  for (let i = 0; i < 26; i += 1) put(-183 + rng() * 7, -120 + rng() * 240, rng() * 6.28, i % 2 ? 'carry' : 'stand', quayTop + 0.16);
  put(tx + 2.5, tz, E, 'raise');
  for (let i = 0; i < 15; i += 1) put(tx + 6 + (i % 5) * 1.6, tz - 2.6 + Math.floor(i / 5) * 2.5, W, 'stand');
  for (let i = 0; i < 12; i += 1) put(altarX - 20 - rng() * 14, rz - 12 + rng() * 24, E, i % 4 === 0 ? 'raise' : 'stand');
  const feet = addFigures(group, figures, getH);

  const fires = createSteadyFires([{ x: altarX + 2, y: ag.max + 3.3, z: rz, radius: 1, height: 2.4, tongues: 9 }], sharedUniforms, 24);
  group.add(fires.group);
  kit.flush();
  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    eventLight: riot ? { position: [t.x, t.y + 16, t.z], color: '#ffd9a0', intensity: 0.5, radius: 80 } : null,
    buildings: kit.records,
    houses,
    feet,
    cityWall,
    onFrame: (elapsed) => {
      fires.update(elapsed);
      ride(elapsed);
    },
  };
}
