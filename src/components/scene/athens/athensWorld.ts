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
import { addTreeGroves } from '../shared/sharedEffects';
import { createSteadyFires } from '../shared/sharedFire';
import { isPointInsidePolygon, minDistToPolyline } from '../shared/sharedFortification';
import { StaticBoxBatcher, computeMeshStats, createWorldScaledBoxGeometry } from '../shared/sharedGeometry';
import { populateWalledCityFabric, type PlacedHouseRecord } from '../shared/sharedHouseKit';
import { addFigures, type FigureSpec } from '../shared/sharedPeople';
import { createRubbleSkirtInstanced } from '../shared/sharedRocks';
import { createBiomeTerrainMaterial, type ShaderLightingUniforms } from '../shared/sharedShaders';
import { buildFocusedTerrain, buildRoadRibbon } from '../shared/sharedTerrain';
import { createNaturalQuarryRockMaterial } from '../jerusalemShaders';
import {
  ATHENS_HALF_EXTENT,
  ATHENS_LANDMARKS,
  ATHENS_THEATRE,
  PANATHENAIC_WAY,
  getAcropolisRim,
  getAthensHeight,
} from './athensMath';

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

type XZ = [number, number];
const E = Math.PI / 2; // faces east (+X)
const W = -Math.PI / 2;
const N = Math.PI;
const S = 0;

const STREETS: ReadonlyArray<ReadonlyArray<XZ>> = [
  PANATHENAIC_WAY,
  [[-6, -40], [60, -72], [140, -66], [232, -20], [262, 60], [250, 140]], // around the citadel's north and east side
  [[250, 140], [262, 215], [300, 262]], // street of the Tripods toward the Olympieion
  [[-34, 26], [-58, 88], [-40, 160], [40, 214], [128, 214], [250, 205]], // south slope
  [[-196, -268], [-60, -290], [70, -262], [190, -214], [330, -130]],
  [[140, -66], [150, -150], [190, -214]],
  [[-34, 26], [-110, 56], [-175, 120], [-196, 200]],
];

export interface AthensWorld extends BuiltSceneWorld {
  buildings: FootprintRecord[];
  houses: PlacedHouseRecord[];
  feet: Array<[number, number, number]>;
  rimWall: Array<{ x: number; z: number; bottom: number; top: number }>;
}

/**
 * Athens about AD 50. Every named monument stood at that date; Hadrian's library and arch,
 * the Philopappos monument, the Herodes Atticus odeon and the finished Olympieion did not.
 */
export function buildAthensWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  apologeticsSpotlight: boolean,
): AthensWorld {
  const cinematic = quality === 'cinematic';
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();
  const rng = mulberry32(50);
  const getH = getAthensHeight;
  const mats = createClassicalMaterials();
  const kit = new ClassicalKit(group, batcher, mats, getH);

  const [acxC, , aczC] = ATHENS_LANDMARKS.acropolis;
  const terrain = new THREE.Mesh(
    buildFocusedTerrain(ATHENS_HALF_EXTENT, cinematic ? 208 : 140, getH, { x: [-330, 330], z: [-330, 300], share: 0.84 }),
    createBiomeTerrainMaterial(sharedUniforms, {
      soilWarm: '#a98d66',
      soilCool: '#84714f',
      cliffDark: '#7d7464',
      cliffLight: '#bdb19b',
      vegColor: '#6b6c40',
      vegMinY: 14,
      vegStrength: 0.34,
      noiseScale: 0.0055,
      landscape: { scrub: 0.75, outcrop: 0.7, terraces: 0.35, scrubHex: '#565c38', stoneHex: '#b9ae98', clear: [[20, -10, 350, 320], [acxC, aczC, 90, 60]] },
    }),
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  // ── Acropolis ───────────────────────────────────────────────────────────────────────
  const [acx, acy, acz] = ATHENS_LANDMARKS.acropolis;
  const rim = getAcropolisRim();
  const gateSide = (x: number, z: number) => x < 12 && Math.abs(z - 48) < 20;
  const rimWall: AthensWorld['rimWall'] = [];
  let run: XZ[] = [];
  for (const p of [...rim, null]) {
    if (p && !gateSide(p[0], p[1])) {
      run.push(p);
      continue;
    }
    if (run.length > 1) rimWall.push(...addRunningWall(group, batcher, run, () => acy + 2.4, 2.6, getH, mats.stone, 7));
    run = [];
  }

  kit.temple({
    name: 'parthenon', x: acx + 8, z: acz + 16, rot: E, width: 30.9, length: 69.5, front: 8, side: 17,
    order: 'doric', colH: 10.4, colR: 0.95, steps: 3, stepH: 0.52, rise: 4.2, sculpture: true,
  });
  // Erechtheion: Ionic, on two levels, with the porch of the six maidens facing the Parthenon
  const er = kit.temple({
    name: 'erechtheion', x: acx - 2, z: acz - 26, rot: E, width: 11.6, length: 22.8, front: 6, side: 2,
    order: 'ionic', colH: 6.6, colR: 0.36, plan: 'front', rise: 1.9,
  });
  kit.temple({
    name: 'erechtheion-north-porch', x: acx - 9, z: acz - 36.5, rot: N, width: 10.7, length: 6.8, front: 4, side: 2,
    order: 'ionic', colH: 7.4, colR: 0.41, plan: 'front', rise: 1.5, steps: 2, cella: false,
  });
  {
    const px = acx - 9;
    const pz = acz - 16.9;
    const f = kit.frame(px, pz, S);
    const g = kit.ground(px, pz, 6.6, 4.4, S);
    f.box(6.4, er.floorY + 1.5 - g.min + 1, 4, 0, (er.floorY + 1.5 + g.min - 1) / 2, 0, mats.marble);
    for (const [lx, lz] of [[-2.4, 1.5], [-0.8, 1.5], [0.8, 1.5], [2.4, 1.5], [-2.4, 0], [2.4, 0]]) {
      const [wx, wz] = f.at(lx, lz);
      kit.statue(wx, wz, S, 2.3, mats.marbleWarm, er.floorY + 0.3);
    }
    f.box(6.6, 0.8, 4.2, 0, er.floorY + 1.57 + 2.75 + 0.1, 0, mats.marble);
  }
  // Propylaea: central hall, lower north (Pinakotheke) and south wings
  kit.temple({
    name: 'propylaea', x: acx - 68, z: acz + 3, rot: W, width: 21, length: 25, front: 6, side: 2,
    order: 'doric', colH: 8.8, colR: 0.78, plan: 'ends', rise: 3, steps: 3, stepH: 0.4,
  });
  kit.stoa({ name: 'pinakotheke', x: acx - 74, z: acz - 15, rot: S, length: 12, depth: 10, order: 'doric', colH: 5.8, spacing: 3.4, steps: 2 });
  kit.temple({
    name: 'athena-nike', x: acx - 79, z: acz + 24, rot: E, width: 5.6, length: 8.3, front: 4, side: 2,
    order: 'ionic', colH: 4.05, colR: 0.26, plan: 'ends', rise: 1, steps: 3, stepH: 0.3,
  });
  // Round temple of Roma and Augustus, nine Ionic columns, east of the Parthenon
  kit.rotunda('roma-augustus', acx + 62, acz + 13, 4.3, 5.6, 'ionic', 9, false);
  kit.statue(acx - 40, acz - 3, W, 7.2, mats.bronze); // Athena Promachos
  {
    // Great altar of Athena
    const f = kit.frame(acx + 48, acz - 12, S);
    f.box(9, 2.2, 5, 0, acy + 0.8, 0, mats.marble);
    f.box(10.5, 0.6, 7, 0, acy + 0.2, 0, mats.stone);
  }
  for (const [x, z, r] of [[-46, 12, W], [-32, 14, W], [-28, -12, W], [-52, -12, W], [-14, 2, W], [28, -8, E], [44, 30, E], [18, -26, S], [-34, 34, N]] as const) {
    kit.statue(acx + x, acz + z, r, 2.1, rng() < 0.5 ? mats.bronze : mats.marble);
  }

  // South slope
  kit.theatre('theatre-of-dionysus', ATHENS_THEATRE);
  kit.stoa({ name: 'stoa-of-eumenes', x: 32, z: 148, rot: S, length: 62, depth: 14, order: 'doric', colH: 5, spacing: 3.6, storeys: 2 });

  // ── Agora ───────────────────────────────────────────────────────────────────────────
  const [agx, agy, agz] = ATHENS_LANDMARKS.agora;
  kit.stoa({ name: 'stoa-of-attalos', x: agx + 84, z: agz + 2, rot: W, length: 104, depth: 19, order: 'doric', colH: 5.2, spacing: 2.9, storeys: 2, steps: 3 });
  kit.stoa({ name: 'middle-stoa', x: agx + 2, z: agz + 66, rot: S, length: 122, depth: 16, order: 'doric', colH: 5.4, spacing: 4.1, open: true });
  kit.stoa({ name: 'stoa-poikile', x: agx + 24, z: agz - 88, rot: S, length: 46, depth: 12.6, order: 'doric', colH: 5.6, spacing: 3.1, steps: 3 });
  kit.stoa({ name: 'stoa-basileios', x: agx - 72, z: agz - 62, rot: E, length: 17.7, depth: 7.5, order: 'doric', colH: 4.3, spacing: 2.3, steps: 3 });
  kit.stoa({ name: 'stoa-of-zeus', x: agx - 73, z: agz - 30, rot: E, length: 42, depth: 11, order: 'doric', colH: 5.4, spacing: 3, steps: 3 });
  kit.temple({
    name: 'apollo-patroos', x: agx - 74, z: agz + 2, rot: E, width: 10, length: 16, front: 6, side: 2,
    order: 'ionic', colH: 6, colR: 0.34, plan: 'front', roof: 'clay', rise: 1.7,
  });
  kit.stoa({ name: 'metroon', x: agx - 74, z: agz + 25, rot: E, length: 27, depth: 13, order: 'ionic', colH: 5.4, spacing: 2.3, steps: 3 });
  kit.rotunda('tholos', agx - 72, agz + 51, 9.1, 5.4, null);
  kit.temple({
    name: 'temple-of-ares', x: agx - 8, z: agz - 32, rot: E, width: 15.9, length: 34, front: 6, side: 13,
    order: 'doric', colH: 6, colR: 0.52, rise: 2.3,
  });
  // Odeon of Agrippa: tall gabled concert hall rising above the square
  {
    const ox = agx + 14;
    const oz = agz + 28;
    const f = kit.frame(ox, oz, N);
    const g = kit.ground(ox, oz, 44, 40, N);
    f.box(42, 7 + g.max - g.min + 1, 36, 0, (g.max + 7 + g.min - 1) / 2, 0, mats.marbleWarm);
    f.box(43, 0.6, 37, 0, g.max + 7.2, 0, mats.marble);
    kit.temple({
      name: 'odeon-of-agrippa', x: ox, z: oz - 20.5, rot: N, width: 13, length: 7, front: 4, side: 2,
      order: 'corinthian', colH: 8, colR: 0.42, plan: 'front', roof: 'clay', rise: 1.9, steps: 4, cella: false,
    });
    f.box(27, 15.5, 30, 0, g.max + 7.75, 0, mats.marble);
    for (let i = -3; i <= 3; i += 1) for (const e of [-1, 1]) f.box(0.16, 5.6, 1.1, e * 13.55, g.max + 11.6, i * 4, mats.marbleWarm);
    f.geo(createGableRoof(27, 30, 3.8, 0.7, 0.35), 0, g.max + 15.7, 0, mats.clayTile);
    for (const e of [-1, 1]) f.geo(createGableEnd(27, 3.8, e * 14.9, e), 0, g.max + 15.5, 0, mats.marble);
  }
  // Hephaisteion on Kolonos Agoraios, above the west side
  const [kx, , kz] = ATHENS_LANDMARKS.kolonos;
  kit.temple({
    name: 'hephaisteion', x: kx + 2, z: kz + 4, rot: E, width: 13.7, length: 31.8, front: 6, side: 13,
    order: 'doric', colH: 5.9, colR: 0.51, rise: 2.1,
  });
  // Altars of the square: the Twelve Gods, and the great altar of Zeus
  for (const [x, z, w] of [[agx - 20, agz - 66, 5], [agx - 44, agz - 4, 6.5]] as const) {
    const f = kit.frame(x, z, S);
    f.box(w + 2, 0.9, w + 1, 0, agy + 0.2, 0, mats.stone);
    f.box(w, 2, w * 0.6, 0, agy + 1.3, 0, mats.marble);
  }

  // ── Roman Agora and the Tower of the Winds ──────────────────────────────────────────
  const [rx, rz] = [62, -150];
  kit.stoa({ name: 'roman-agora-north', x: rx, z: rz - 32, rot: S, length: 78, depth: 9, order: 'ionic', colH: 5.2, spacing: 3.4 });
  kit.stoa({ name: 'roman-agora-south', x: rx, z: rz + 32, rot: N, length: 78, depth: 9, order: 'ionic', colH: 5.2, spacing: 3.4 });
  kit.stoa({ name: 'roman-agora-east', x: rx + 36, z: rz, rot: W, length: 54, depth: 8, order: 'ionic', colH: 5.2, spacing: 3.4 });
  kit.temple({
    name: 'gate-of-athena-archegetis', x: rx - 40, z: rz, rot: W, width: 11.2, length: 5, front: 4, side: 2,
    order: 'doric', colH: 7.9, colR: 0.6, plan: 'ends', rise: 1.7, steps: 1, cella: false,
  });
  {
    const [tx, tz] = [rx + 56, rz - 6];
    const g = kit.ground(tx, tz, 10, 10, 0);
    const oct = (rt: number, rb: number, h: number, y: number, m: THREE.Material) =>
      batcher.add(group, new THREE.CylinderGeometry(rt, rb, h, 8), tx, y, tz, m, Math.PI / 8);
    oct(4.9, 4.9, 1 + g.max - g.min + 1, (g.max + 1 + g.min - 1) / 2, mats.stone);
    oct(4, 4, 11, g.max + 6.4, mats.marble);
    oct(4.15, 4.15, 1.5, g.max + 11, mats.marbleWarm);
    oct(4.5, 4.5, 0.4, g.max + 12, mats.marble);
    oct(0.3, 4.4, 2, g.max + 13.2, mats.marbleTile);
  }

  // ── Olympieion: unfinished since the 170s BC, some Corinthian columns standing ──────
  {
    const [ox, oz] = [318, 306];
    const g = kit.ground(ox, oz, 100, 44, S);
    const f = kit.frame(ox, oz, S);
    const floor = g.max + 1.4;
    f.box(98, floor - g.min + 1, 42, 0, (floor + g.min - 1) / 2, 0, mats.stone);
    for (let i = 0; i < 9; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        if ((i * 3 + j) % 7 === 5) continue;
        const [cx, cz] = f.at(8 + i * 4.9, -17 + j * 5.2);
        kit.column('corinthian', cx, floor, cz, 16.8, 0.86);
      }
    }
    for (let j = 0; j < 2; j += 1) f.box(41, 1.6, 1.5, 27.6, floor + 17.6, -17 + j * 5.2, mats.marble);
    for (let i = 0; i < 12; i += 1) {
      const [cx, cz] = f.at(-42 + i * 4.4, 4 + ((i * 7) % 5) * 2.6);
      batcher.add(group, new THREE.CylinderGeometry(0.9, 0.9, 1.5, 12), cx, floor + 0.75, cz, mats.marble);
    }
  }

  // ── Areopagus: bare rock with cut steps and levelled seats; no building on it ───────
  const [arx, ary, arz] = ATHENS_LANDMARKS.areopagus;
  for (let i = 0; i < 16; i += 1) {
    const x = arx + 13 + i * 1.15;
    const z = arz + 7 + i * 0.55;
    batcher.add(group, createWorldScaledBoxGeometry(1.25, 1.2, 2.6, 2), x, getH(x, z) - 0.36, z, mats.stone, -0.44);
  }
  for (const [lx, lz, r] of [[-5, -6.5, 0.1], [-9, -1, 1.5], [-6, 5.5, -0.2]] as const) {
    const [x, z] = [arx + lx, arz + lz];
    batcher.add(group, createWorldScaledBoxGeometry(6.4, 1.1, 0.9, 2), x, getH(x, z) + 0.02, z, mats.stone, r);
  }
  const rocks: XZ[] = [];
  for (let i = 0; i < 34; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 24 + rng() * 20;
    rocks.push([arx + Math.cos(a) * r, arz + Math.sin(a) * r * 0.8]);
  }
  for (let i = 0; i < 46; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 0.95 + rng() * 0.25;
    const p: XZ = [acx + Math.cos(a) * r * 118, acz + Math.sin(a) * r * 76];
    if (Math.hypot(p[0] - ATHENS_THEATRE.x, p[1] - ATHENS_THEATRE.z) > 58 && minDistToPolyline(...p, PANATHENAIC_WAY) > 8) rocks.push(p);
  }
  group.add(createRubbleSkirtInstanced(rocks, (x, z) => getH(x, z) - 0.9, createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4'), 5017, [0.7, 1.9]));

  // "To an unknown god": a plain roadside altar; its real position is not recorded
  const [ux, , uz] = ATHENS_LANDMARKS.unknownAltar;
  {
    const g = kit.ground(ux, uz, 4, 4, 0);
    const f = kit.frame(ux, uz, 0.6);
    f.box(3.4, 0.5 + g.max - g.min + 0.6, 3, 0, (g.max + 0.5 + g.min - 0.6) / 2, 0, mats.stone);
    f.box(1.9, 1.3, 1.4, 0, g.max + 1.1, 0, mats.marble);
    f.box(2.2, 0.26, 1.7, 0, g.max + 1.85, 0, mats.marble);
  }
  const altarTop = kit.ground(ux, uz, 4, 4, 0).max + 1.98;

  // "a city full of idols" (17:16): images line the Panathenaic Way
  const clearOfBuildings = (x: number, z: number, pad: number) =>
    kit.records.every((r) => {
      const [c, s] = [Math.cos(r.rot), Math.sin(r.rot)];
      const lx = (x - r.x) * c - (z - r.z) * s;
      const lz = (x - r.x) * s + (z - r.z) * c;
      return Math.abs(lx) > r.w / 2 + pad || Math.abs(lz) > r.l / 2 + pad;
    });
  let idols = 0;
  for (let i = 2; i < 7; i += 1) {
    const [ax, az] = PANATHENAIC_WAY[i];
    const [bx, bz] = PANATHENAIC_WAY[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    for (let d = 4; d < len; d += 11) {
      for (const e of [-1, 1]) {
        const x = ax + ((bx - ax) * d) / len - ((bz - az) / len) * e * 7;
        const z = az + ((bz - az) * d) / len + ((bx - ax) / len) * e * 7;
        if (!clearOfBuildings(x, z, 2.5)) continue;
        kit.statue(x, z, Math.atan2((bz - az) * e, -(bx - ax) * e), 1.95, idols % 3 ? mats.marble : mats.bronze, undefined, idols % 5 === 0);
        idols += 1;
      }
    }
  }

  // ── Neighbourhoods: courtyard houses on streets and lanes ───────────────────────────
  const town: XZ[] = Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    const k = 1 + 0.06 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7);
    return [20 + Math.cos(a) * 352 * k, -10 + Math.sin(a) * 322 * k];
  });
  const steep = (x: number, z: number) =>
    Math.hypot(getH(x + 5, z) - getH(x - 5, z), getH(x, z + 5) - getH(x, z - 5)) / 10;
  const reserved = (x: number, z: number, pad: number) =>
    Math.hypot((x - acx) / (106 + pad), (z - acz) / (70 + pad)) < 1 ||
    Math.hypot((x - arx) / (44 + pad), (z - arz) / (36 + pad)) < 1 ||
    (x > agx - 84 - pad && x < agx + 96 + pad && z > agz - 98 - pad && z < agz + 78 + pad) ||
    (x > rx - 48 - pad && x < rx + 64 + pad && z > rz - 39 - pad && z < rz + 39 + pad) ||
    Math.hypot(x - kx, (z - kz) * 0.8) < 32 + pad ||
    (x > 262 - pad && z > 280 - pad) ||
    Math.hypot(x - ATHENS_THEATRE.x, z - ATHENS_THEATRE.z) < 52 + pad ||
    (x > -6 - pad && x < 72 + pad && z > 104 && z < 153 + pad) ||
    (x < 14 && x > -62 && Math.abs(z - 48) < 26 + pad) ||
    Math.hypot(x - ux, z - uz) < 8 + pad ||
    steep(x, z) > 0.24;
  const houses = populateWalledCityFabric(group, batcher, {
    wallPoly: town,
    wallPath: town,
    bounds: { minX: -350, maxX: 395, minZ: -350, maxZ: 335 },
    streetPaths: STREETS,
    streetHalfWidthM: 3,
    extraExclude: (x, z, pad) => reserved(x, z, pad * 0.5),
    targetHouses: cinematic ? 760 : 610,
    heroCompactCap: 0,
    treeCount: 0,
    emitStreets: false,
    emitTrees: false,
    clearanceM: 5,
    lotWidthRange: [11, 15.5],
    lotDepthRange: [10.5, 14.5],
    heightRange: [3.4, 5.6],
    gridAngle: 0.2,
    seed: 517,
    getH,
    mats: { basement: mats.stone, wall: mats.plaster, wallAlt: mats.plasterWarm, trim: mats.stone, roof: mats.clayTile, wood: mats.wood, dark: mats.dark },
    paveMat: mats.stone,
    houseBuilder: createTiledHouseBuilder(mats),
  });

  STREETS.forEach((s, i) => batcher.add(group, buildRoadRibbon(s, i === 0 ? 4.6 : 2.7, getH), 0, 0, 0, mats.stone, 0, false, true));

  // ── Trees ───────────────────────────────────────────────────────────────────────────
  const olives: Array<[number, number, number]> = [];
  const cypresses: Array<[number, number, number]> = [];
  const nearHouse = (x: number, z: number) => houses.some((h) => Math.hypot(h.x - x, h.z - z) < Math.max(h.w, h.d) * 0.62 + 2);
  // Plane and poplar shade in the Agora, set out by Kimon
  for (const [x, z] of [[-46, -46], [-38, -56], [-52, 14], [-44, 30], [34, -54], [44, -40], [52, -16], [-28, 44], [46, 48], [-54, 42]] as const) {
    if (minDistToPolyline(agx + x, agz + z, PANATHENAIC_WAY) > 9 && clearOfBuildings(agx + x, agz + z, 3)) olives.push([agx + x, agz + z, 1.25]);
  }
  for (let i = 0; i < 3000 && olives.length < (cinematic ? 150 : 78); i += 1) {
    const x = -430 + rng() * 860;
    const z = -420 + rng() * 860;
    const inTown = isPointInsidePolygon(x, z, town);
    if (inTown && rng() < 0.55) continue;
    if (Math.hypot((x - acx) / 112, (z - acz) / 74) < 1 || Math.hypot(x - arx, z - arz) < 34) continue;
    if (!clearOfBuildings(x, z, 5) || (x > 262 && z > 280 && x < 372 && z < 332)) continue;
    if (STREETS.some((s) => minDistToPolyline(x, z, s) < 6) || nearHouse(x, z)) continue;
    if (Math.hypot(x - ATHENS_THEATRE.x, z - ATHENS_THEATRE.z) < 54 || (x > agx - 84 && x < agx + 96 && z > agz - 98 && z < agz + 78)) continue;
    if (olives.length % 5 === 4 && cypresses.length < 34) cypresses.push([x + 4, z, 0.8 + rng() * 0.5]);
    olives.push([x, z, 0.75 + rng() * 0.55]);
  }
  addTreeGroves(group, olives, getH, 'olive');
  addTreeGroves(group, cypresses.filter(([x, z]) => !nearHouse(x, z)), getH, 'cypress');

  // ── People ──────────────────────────────────────────────────────────────────────────
  const figures: FigureSpec[] = [{ x: arx + 1, z: arz + 0.5, rot: W, pose: 'raise', color: '#8a5a3c', scale: 1.03 }];
  for (let i = 0; i < 30; i += 1) {
    const a = Math.PI * 0.62 + (i / 29) * Math.PI * 0.76;
    const r = 5.4 + (i % 3) * 1.9 + rng() * 0.7;
    const [x, z] = [arx + 1 + Math.cos(a) * r, arz + 0.5 + Math.sin(a) * r];
    figures.push({ x, z, rot: Math.atan2(arx + 1 - x, arz + 0.5 - z), color: ['#e4d9c0', '#d2c19c', '#c9b8a0', '#a8765a'][i % 4] });
  }
  for (let i = 0; i < 260 && figures.length < (cinematic ? 150 : 84); i += 1) {
    const [x, z] = [agx - 58 + rng() * 128, agz - 76 + rng() * 128];
    if (!clearOfBuildings(x, z, 1.6) || Math.abs(x - (agx + 14)) < 24 && Math.abs(z - (agz + 28)) < 21) continue;
    figures.push({ x, z, rot: rng() * 6.28, pose: rng() < 0.22 ? 'carry' : 'stand', color: ['#e4d9c0', '#cdb892', '#8b6a4b', '#a45f48', '#70788a'][i % 5] });
  }
  const feet = addFigures(group, figures, getH);

  kit.flush();
  batcher.flush();

  const fires = createSteadyFires(
    [
      { x: ux, y: altarTop, z: uz, radius: 0.5, height: 1.5, tongues: 7 },
      { x: acx + 48, y: acy + 1.9, z: acz - 12, radius: 0.9, height: 2.4, tongues: 8 },
      { x: agx - 44, y: agy + 2.3, z: agz - 4, radius: 0.8, height: 2, tongues: 7 },
    ],
    sharedUniforms,
    16,
  );
  group.add(fires.group);

  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    eventLight: {
      position: [arx - 3, ary + (apologeticsSpotlight ? 11 : 7), arz],
      color: '#ffd08a',
      radius: apologeticsSpotlight ? 46 : 20,
      intensity: apologeticsSpotlight ? 1.1 : 0.05,
    },
    buildings: kit.records,
    houses,
    feet,
    rimWall,
    onFrame: (t) => fires.update(t),
  };
}
