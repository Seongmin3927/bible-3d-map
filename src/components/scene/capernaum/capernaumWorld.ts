import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import { addTreeGroves } from '../shared/sharedEffects';
import { createGalileeBoatGeometry, createSailGeometry } from '../shared/sharedBoats';
import { createSteadyFires } from '../shared/sharedFire';
import { StaticBoxBatcher, computeMeshStats } from '../shared/sharedGeometry';
import { createMasonryMaterial } from '../shared/sharedMasonry';
import { addDatePalms } from '../shared/sharedPalms';
import { addFigures, type FigureSpec } from '../shared/sharedPeople';
import { createRubbleSkirtInstanced } from '../shared/sharedRocks';
import {
  createBiomeTerrainMaterial,
  createWaveWaterMaterial,
  sampleGalileeWaveHeight,
  type ShaderLightingUniforms,
} from '../shared/sharedShaders';
import { buildFocusedTerrain, buildRoadRibbon } from '../shared/sharedTerrain';
import { CAPERNAUM_HALF_EXTENT, CAPERNAUM_LANDMARKS, getCapernaumHeight, getShoreZ } from './capernaumMath';
import { VillageBuilder, seeded, type VillageRoom } from './capernaumVillage';

/** Compounds around the synagogue, Peter's house and the house of Mark 2: [x, z, plan]. */
const PLANS: ReadonlyArray<ReadonlyArray<string>> = [
  ['####', '#so#', '##.#', '####'],
  ['####', '#.##', 's.o#', '####'],
  ['##.#', '#.o#', '#s##', '####'],
  ['####', '#o.s', '#.##', '##.#'],
  ['####', '##s#', '#o.#', '#.##'],
];
const COLUMNS = [-103, -73, -43, 43, 73, 103];
const ROWS = [-84, -58, -32, -6, 20, 46];
const INSULAE: ReadonlyArray<readonly [number, number, number]> = COLUMNS.flatMap((x, c) =>
  ROWS.flatMap((z, r) => {
    if (c === 3 && (r === 3 || r === 4)) return [];
    if ((c === 0 || c === 5) && (r === 0 || r === 5)) return [];
    return [[x + ((r * 7 + c * 3) % 5) - 2, z + ((c * 5 + r) % 3) - 1, (r * 2 + c) % PLANS.length] as const];
  }),
);

/** Centres of the compounds; trees and open-air props keep clear of them. */
export const CAPERNAUM_HOUSE_SPOTS: ReadonlyArray<[number, number]> = INSULAE.map(([x, z]) => [x, z]);

export const VIA_MARIS_PATH: ReadonlyArray<[number, number]> = [
  [-640, -60], [-420, -130], [-260, -165], [-125, -150], [-14, -126], [120, -128], [250, -160], [420, -210], [640, -230],
];

export interface CapernaumWorldOptions {
  outTreeCoords?: Array<[number, number]>;
}

export interface CapernaumWorld extends BuiltSceneWorld {
  rooms: VillageRoom[];
  feet: Array<[number, number, number]>;
  boat: THREE.Object3D;
}

/**
 * Capernaum about AD 30: a fishing and farming village of basalt compounds on the lake.
 * The white limestone synagogue, the octagonal church and the Hadrianic milestone are later
 * and therefore absent.
 */
export function buildCapernaumWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  getStormTarget: () => boolean,
  options?: CapernaumWorldOptions,
): CapernaumWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();
  const getH = getCapernaumHeight;
  const rng = seeded(2030);
  const cinematic = quality === 'cinematic';
  const stormUniform = { value: getStormTarget() ? 1 : 0 };
  const std = (color: string, roughness = 0.94) => new THREE.MeshStandardMaterial({ color, roughness });

  // ── Land and lake ───────────────────────────────────────────────────────────────────
  const terrain = new THREE.Mesh(
    buildFocusedTerrain(CAPERNAUM_HALF_EXTENT, cinematic ? 200 : 130, getH, { x: [-170, 170], z: [-150, 150], share: 0.72 }),
    createBiomeTerrainMaterial(sharedUniforms, {
      soilWarm: '#7d6a4e',
      soilCool: '#5f5240',
      cliffDark: '#3a352f',
      cliffLight: '#6a6156',
      vegColor: '#6c7440',
      vegMinY: 6,
      vegStrength: 0.5,
      noiseScale: 0.0055,
      landscape: {
        scrub: 0.8,
        outcrop: 0.45,
        terraces: 0.3,
        scrubHex: '#55632f',
        stoneHex: '#57514a',
        fields: 0.5,
        fieldMaxY: 60,
        fieldHex: '#857248',
        cropHex: '#6a7340',
        clear: [[0, -18, 138, 92]],
      },
    }),
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  const waterGeo = new THREE.PlaneGeometry(2400, 1500, cinematic ? 96 : 80, cinematic ? 72 : 60);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeo, createWaveWaterMaterial(sharedUniforms, stormUniform, '#3a8790', '#0f3d58', true));
  water.position.set(160, 0, 820);
  group.add(water);

  // ── Materials: local black basalt, earth, reeds, lake timber ────────────────────────
  const mats = {
    basalt: createMasonryMaterial('fieldstone', quality, { tintHex: '#66635f' }),
    basaltLight: createMasonryMaterial('fieldstone', quality, { tintHex: '#827e78' }),
    mudRoof: std('#75624a', 0.98),
    mudRoofDark: std('#5f503e', 0.98),
    timber: std('#5a3f29'),
    reed: std('#9a8452', 0.98),
    cloth: std('#a89878'),
    dark: std('#171412', 0.98),
    clay: std('#9a6242'),
    cobble: createMasonryMaterial('flagstone', quality, { tintHex: '#77726b' }),
    millstone: std('#4b4743', 0.9),
  };
  const b = new VillageBuilder(group, batcher, mats, getH);
  const people: FigureSpec[] = [];
  const put = (x: number, z: number, rot: number, pose: FigureSpec['pose'] = 'stand', y?: number, color?: string) =>
    people.push({ x, z, rot, pose, color, lift: y === undefined ? 0.02 : y - getH(x, z) });

  INSULAE.forEach(([x, z, plan], i) => b.insula(x, z, PLANS[plan], [6.3, 5.7], 400 + i));

  // ── Synagogue: basalt walls over a cobbled floor, benches, plain pillars ────────────
  const [sx, , sz] = CAPERNAUM_LANDMARKS.synagogue;
  const SW = 18.5;
  const SL = 24.3;
  const SH = 6.6;
  const sg = b.ground(sx, sz, SW / 2 + 1.5, SL / 2 + 1.5);
  const sf = sg.max + 0.75;
  b.box(SW + 3, sf - sg.min + 1, SL + 3, sx, (sf + sg.min - 1) / 2, sz, mats.basaltLight, 4);
  b.box(SW - 1, 0.1, SL - 1, sx, sf + 0.03, sz, mats.cobble, 4);
  const wallY = sf + SH / 2;
  b.box(SW, SH, 1.2, sx, wallY, sz - SL / 2 + 0.6, mats.basalt);
  for (const e of [-1, 1]) {
    b.box(1.2, SH, SL - 1.2, sx + e * (SW / 2 - 0.6), wallY, sz + 0.6, mats.basalt);
    b.windows(sx + e * (SW / 2), sz, e, 0, sf + 5.2, 7);
  }
  const front = sz + SL / 2 - 0.6;
  for (const [x, w] of [[-8.1, 2.3], [-3.6, 3.9], [3.6, 3.9], [8.1, 2.3]] as const) b.box(w, SH, 1.2, sx + x, wallY, front, mats.basalt);
  for (const [x, w, h] of [[0, 3.3, 3.6], [-6.25, 1.4, 2.6], [6.25, 1.4, 2.6]] as const) {
    b.box(w, SH - h, 1.2, sx + x, sf + (SH + h) / 2, front, mats.basalt);
    b.box(w + 0.9, 0.5, 1.45, sx + x, sf + h + 0.25, front, mats.basaltLight);
    for (const e of [-1, 1]) b.box(0.32, h, 1.4, sx + x + e * (w / 2 - 0.1), sf + h / 2, front, mats.basaltLight);
  }
  for (let s = 0; s < 3; s += 1) b.box(SW - s * 1.4, 0.26, 0.5, sx, sf - 0.13 - s * 0.26, sz + SL / 2 + 1.7 + s * 0.45, mats.basaltLight);
  for (let t = 0; t < 2; t += 1) {
    const inset = 1.55 + t * 0.55;
    const h = 0.9 - t * 0.45;
    for (const e of [-1, 1]) b.box(0.58, h, SL - 3.4, sx + e * (SW / 2 - inset), sf + h / 2, sz - 0.4, mats.basaltLight);
    b.box(SW - 3.2, h, 0.58, sx, sf + h / 2, sz - SL / 2 + inset, mats.basaltLight);
  }
  for (let i = 0; i < 4; i += 1) {
    for (const e of [-1, 1]) {
      const z = sz - 8 + i * 5.4;
      b.box(1.15, 0.35, 1.15, sx + e * 4.3, sf + 0.17, z, mats.basaltLight, 2);
      b.put(new THREE.CylinderGeometry(0.4, 0.46, SH - 1.2, 14), sx + e * 4.3, sf + 0.35 + (SH - 1.2) / 2, z, mats.basaltLight);
      b.put(new THREE.CylinderGeometry(0.62, 0.42, 0.3, 14), sx + e * 4.3, sf + SH - 0.7, z, mats.basaltLight);
      b.box(1.2, 0.25, 1.2, sx + e * 4.3, sf + SH - 0.42, z, mats.basaltLight, 2);
    }
  }
  // Flat earth roof on beams; the middle bay is left off so the benches can be seen
  for (const e of [-1, 1]) {
    b.box(0.5, 0.42, SL - 1.4, sx + e * 4.3, sf + SH - 0.1, sz, mats.timber);
    b.box(4.7, 0.34, SL - 0.5, sx + e * 6.95, sf + SH + 0.36, sz, mats.mudRoof, 4);
    b.box(0.5, 0.5, SL, sx + e * (SW / 2 - 0.25), sf + SH + 0.7, sz, mats.basaltLight);
  }
  for (let i = 0; i < 11; i += 1) {
    if (i > 1 && i < 9 && i % 3 !== 2) continue;
    b.box(SW - 1, 0.24, 0.24, sx, sf + SH + 0.14, sz - SL / 2 + 1.6 + i * 2.1, mats.timber, 2);
  }
  b.box(8.6, 0.34, 4.2, sx, sf + SH + 0.36, sz - SL / 2 + 2.4, mats.mudRoof, 4);
  b.box(8.6, 0.34, 2.6, sx, sf + SH + 0.36, sz + SL / 2 - 1.6, mats.mudRoof, 4);
  put(sx, sz - 8.2, 0, 'raise', sf + 0.08, '#d8ccb2');
  for (let i = 0; i < 9; i += 1) for (const e of [-1, 1]) if ((i * 3 + e) % 4 !== 0) put(sx + e * 6.6, sz - 8 + i * 2, -e * (Math.PI / 2), 'stand', sf + 0.45);
  for (let i = 0; i < 10; i += 1) put(sx - 2.6 + (i % 5) * 1.3, sz - 2 + Math.floor(i / 5) * 2.2, Math.PI, i % 4 === 0 ? 'bow' : 'stand', sf + 0.08);

  // ── The house venerated as Peter's: ordinary rooms about two small courts ───────────
  const [hx, , hz] = CAPERNAUM_LANDMARKS.peterHouse;
  b.insula(hx, hz, ['#.##', '#s.#', '##o#', '#.##'], [6, 5.6], 77);

  // ── House of Mark 2: roof broken open, four friends lowering a pallet ───────────────
  const [px, , pz] = CAPERNAUM_LANDMARKS.paralyticHouse;
  const W = 9.6;
  const DP = 7.6;
  const wallH = 3;
  const pg = b.ground(px, pz, 12, 11);
  const pf = pg.max + 0.1;
  b.box(25, pf - pg.min + 0.6, 23, px, (pf + pg.min - 0.6) / 2, pz, mats.cobble, 4);
  const hallY = pf + wallH / 2;
  b.box(W, wallH, 0.7, px, hallY, pz - DP / 2, mats.basalt);
  for (const e of [-1, 1]) {
    b.box(0.7, wallH, DP, px + e * (W / 2 - 0.35), hallY, pz, mats.basalt);
    b.box((W - 1.5) / 2, wallH, 0.7, px + e * (W + 1.5) / 4, hallY, pz + DP / 2, mats.basalt);
  }
  b.box(2.1, 0.9, 0.75, px, pf + wallH - 0.45, pz + DP / 2, mats.basaltLight);
  const roofY = pf + wallH;
  const HX = 1.9;
  const HZ = 1.6;
  for (let i = 0; i < 9; i += 1) {
    const x = px - 4.4 + i * 1.1;
    const cut = Math.abs(x - px) < HX - 0.3;
    if (!cut) b.box(0.18, 0.2, DP + 1, x, roofY + 0.1, pz, mats.timber, 2);
    else for (const e of [-1, 1]) b.box(0.18, 0.2, DP / 2 + 0.5 - HZ + 0.3, x, roofY + 0.1, pz + e * ((DP / 2 + 0.5 + HZ - 0.3) / 2), mats.timber, 2);
  }
  const slab = (w: number, d: number, x: number, z: number, grow: number) => {
    b.box(w + grow, 0.1, d + grow, px + x, roofY + 0.25, pz + z, mats.reed, 2);
    b.box(w, 0.26, d, px + x, roofY + 0.43, pz + z, mats.mudRoof, 4);
  };
  const side = W / 2 + 0.2 - HX;
  const back = DP / 2 + 0.2 - HZ;
  for (const e of [-1, 1]) {
    slab(side, DP + 0.4, e * (HX + side / 2), 0, 0.35);
    slab(HX * 2, back, 0, e * (HZ + back / 2), 0.35);
  }
  const deck = roofY + 0.56;
  // Lumps of dug-out earth and bundled reeds beside the hole
  for (let i = 0; i < 16; i += 1) {
    const g = new THREE.DodecahedronGeometry(0.16 + rng() * 0.2, 0);
    b.put(g, px - 3.4 + rng() * 1.3, deck + 0.08, pz - 2.4 + rng() * 4.6, mats.mudRoof, rng() * 3);
  }
  for (let i = 0; i < 4; i += 1) b.box(0.14, 0.14, 2.2, px + 3.4 + i * 0.2, deck + 0.08, pz - 1.6, mats.reed, 1);
  const padY = pf + 1.75;
  b.box(0.95, 0.1, 2, px, padY, pz, mats.reed, 1);
  b.box(0.5, 0.2, 1.3, px, padY + 0.16, pz + 0.2, mats.cloth, 1);
  b.put(new THREE.SphereGeometry(0.14, 8, 6), px, padY + 0.18, pz - 0.72, mats.clay);
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      const from = new THREE.Vector3(px + i * 0.46, padY, pz + j * 0.95);
      const to = new THREE.Vector3(px + i * 2.15, deck + 0.95, pz + j * 1.35);
      const rope = new THREE.CylinderGeometry(0.025, 0.025, from.distanceTo(to), 4);
      rope.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
      b.put(rope, (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2, mats.reed);
      put(px + i * 2.55, pz + j * 1.5, Math.atan2(-i * 2.55, -j * 1.5), 'carry', deck);
    }
  }
  put(px - 0.4, pz - 2.5, 0, 'raise', pf + 0.04, '#dccfb2');
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    if (Math.sin(a) > -0.6) put(px + Math.cos(a) * 3.5, pz + Math.sin(a) * 2.5, Math.atan2(-Math.cos(a), -2.5 - Math.sin(a) * 2.5), 'stand', pf + 0.04);
  }
  for (let i = 0; i < 46; i += 1) {
    const x = px - 7 + rng() * 14;
    const z = pz + DP / 2 + 1 + Math.pow(rng(), 1.5) * 6;
    put(x, z, Math.atan2(px - x, pz + 2 - z), i % 11 === 0 ? 'raise' : 'stand', pf + 0.02);
  }
  const rp = seeded(9);
  for (const [x, z, w, d] of [[-9.4, -8.3, 6, 6], [-3.3, -8.3, 6, 6], [2.8, -8.3, 6, 6], [9, -8.3, 6.2, 6], [9, -2.2, 6.2, 6], [9, 3.9, 6.2, 6]] as const) {
    b.room(px + x, pz + z, w, d, 2.7 + rp() * 0.4, pf, rp);
  }
  b.door(px + 5.9, pz - 2.2, -1, 0, pf);
  b.door(px + 5.9, pz + 3.9, -1, 0, pf);
  b.door(px - 9.4, pz - 5.3, 0, 1, pf);
  b.stair(px - W / 2 - 0.55, pz + 3.6, 0, -1, pf, deck);
  b.oven(px - 9.5, pf, pz - 2);
  b.quern(px - 10, pf, pz + 1.4);
  for (let i = 0; i < 4; i += 1) b.jar(px - 11 + i * 0.6, pf, pz + 4.4);
  for (const [ax, az, bx, bz] of [[-12.2, -5, -12.2, 11.2], [-12.2, 11.2, -2, 11.2], [2, 11.2, 12.2, 11.2], [12.2, 7, 12.2, 11.2]] as const) b.wall(px + ax, pz + az, px + bx, pz + bz, 1.9);

  // ── Streets, lake road and customs booth ────────────────────────────────────────────
  const mRoad = std('#6f5c42', 0.99); // trodden earth, not Roman paving
  const roads: Array<readonly [ReadonlyArray<[number, number]>, number]> = [
    [VIA_MARIS_PATH, 3.4],
    [[[-20, -125], [-19, -60], [-20, 20], [-16, getShoreZ(-16, 1.2)]], 2.6],
    [[[-125, 7], [-58, 6], [-20, 1], [20, -2], [30, -4]], 1.8],
  ];
  for (const [path, w] of roads) {
    const road = new THREE.Mesh(buildRoadRibbon(path, w, getH, 0.14), mRoad);
    road.receiveShadow = true;
    group.add(road);
  }
  const [cx, cy, cz] = CAPERNAUM_LANDMARKS.customsBooth;
  for (const i of [-1, 1]) for (const j of [-1, 1]) b.box(0.18, 2.6, 0.18, cx + i * 2.2, cy + 1.2, cz + j * 1.5, mats.timber, 1);
  b.box(5, 0.14, 3.7, cx, cy + 2.55, cz, mats.reed, 2);
  b.box(2.4, 0.8, 0.8, cx, cy + 0.4, cz - 0.8, mats.basaltLight, 2);
  b.box(0.5, 0.25, 0.35, cx - 0.5, cy + 0.93, cz - 0.8, mats.timber, 1);
  for (let i = 0; i < 3; i += 1) b.box(0.8, 0.7, 0.8, cx + 3.4 + (i % 2) * 0.9, cy + 0.33, cz + 0.4 + i * 0.7, mats.cloth, 1);
  put(cx, cz + 0.3, Math.PI, 'stand', undefined, '#6b4a3c');
  for (const [x, z, r, p] of [[-0.6, -2.4, 0, 'stand'], [1.4, -2.9, -0.4, 'carry'], [-3.5, -3.6, 1.2, 'stand'], [-5, -3, 1.3, 'stand']] as const) put(cx + x, cz + z, r, p);

  // ── Basalt workshop: mills and press ────────────────────────────────────────────────
  for (const [x, z, s, raw] of [[22, 44, 1, 0], [24.6, 45.6, 1, 0], [20, 47.5, 0.9, 1], [23, 49.4, 1, 1], [26, 50.2, 0.9, 1], [18.5, 51.4, 1, 1]] as const) b.hourglassMill(x, z, s, raw === 1);
  b.oilPress(-26, 52);
  put(21.4, 46.1, 1.2, 'carry');
  put(24, 51, -2, 'bow');
  put(-24, 53.6, -2.4, 'carry');

  // ── Waterfront: boulder sea wall, two piers sheltering boats, beach with nets ───────
  const boulders: Array<[number, number]> = [];
  for (let x = -128; x <= 132; x += 4) {
    if (Math.abs(x + 16) < 5 || (x > 22 && x < 74)) continue;
    const z = getShoreZ(x + 2, 0.7);
    const z0 = getShoreZ(x, 0.7);
    const z1 = getShoreZ(x + 4, 0.7);
    const lo = getH(x + 2, z + 1.2) - 0.7;
    const top = 2.05;
    const rot = -Math.atan2(z1 - z0, 4);
    const g = new THREE.BoxGeometry(4.3, top - lo, 1.7);
    b.put(g, x + 2, (top + lo) / 2, z, mats.basalt, rot);
    b.box(3.4, top - lo - 0.4, 2.4, x + 2, (top + lo) / 2 - 0.25, z + 0.9, mats.basalt);
    for (let k = 0; k < 2; k += 1) boulders.push([x + rng() * 4, z + 1.8 + rng() * 1.8]);
  }
  const pier = (pts: ReadonlyArray<[number, number]>) => {
    for (let i = 1; i < pts.length; i += 1) {
      const [ax, az] = pts[i - 1];
      const [ex, ez] = pts[i];
      const len = Math.hypot(ex - ax, ez - az);
      const n = Math.ceil(len / 3);
      const rot = -Math.atan2(ez - az, ex - ax);
      for (let k = 0; k < n; k += 1) {
        const f = (k + 0.5) / n;
        const x = ax + (ex - ax) * f;
        const z = az + (ez - az) * f;
        const lo = getH(x, z) - 0.8;
        const top = 0.95 + ((k * 5) % 3) * 0.05;
        b.put(new THREE.BoxGeometry(len / n + 0.12, top - lo, 3.4), x, (top + lo) / 2, z, mats.basaltLight, rot);
        const nx = -(ez - az) / len;
        const nz = (ex - ax) / len;
        for (const e of [-1, 1]) for (let q = 0; q < 2; q += 1) boulders.push([x + nx * e * (1.9 + rng() * 0.7) + (rng() - 0.5) * 2, z + nz * e * (1.9 + rng() * 0.7) + (rng() - 0.5) * 2]);
      }
    }
  };
  const jx = CAPERNAUM_LANDMARKS.jettyHead[0];
  const jz = getShoreZ(jx, 1);
  pier([[jx, jz - 2], [jx, jz + 24], [jx + 5, jz + 36]]);
  const qx = 82;
  const qz = getShoreZ(qx, 1);
  pier([[qx, qz - 2], [qx - 2, qz + 20], [qx - 12, qz + 32]]);
  const shoreRock = new THREE.MeshStandardMaterial({ color: '#57524c', roughness: 0.94, flatShading: true });
  group.add(createRubbleSkirtInstanced(boulders, (x, z) => Math.max(getH(x, z) - 0.1, -0.55), shoreRock, 330, [0.5, 1.05]));
  const hill: Array<[number, number]> = [];
  while (hill.length < 110) {
    const x = (rng() - 0.5) * 620;
    const z = -330 + rng() * 400;
    if (Math.abs(x) < 130 && z > -110) continue;
    if (Math.abs(x + 16) < 12) continue;
    if (getH(x, z) > 2.5) hill.push([x, z]);
  }
  group.add(createRubbleSkirtInstanced(hill, (x, z) => getH(x, z) - 0.25, shoreRock, 331, [0.5, 1.5]));

  // Boats: one under sail, three moored inside the piers, three drawn up on the beach
  const hull = createGalileeBoatGeometry();
  const planks = new THREE.MeshStandardMaterial({ color: '#70502f', roughness: 0.86, side: THREE.DoubleSide });
  const [bx, , bz] = CAPERNAUM_LANDMARKS.boatBase;
  const boat = new THREE.Group();
  const hullMesh = new THREE.Mesh(hull, planks);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  const rig = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 5.6, 8), mats.timber);
  rig.position.set(0, 2.5, -0.7);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.3, 6), mats.timber);
  yard.rotation.z = Math.PI / 2;
  yard.position.set(0, 4.9, -0.85);
  const sail = new THREE.Mesh(createSailGeometry(), new THREE.MeshStandardMaterial({ color: '#c9bb99', roughness: 0.94, side: THREE.DoubleSide }));
  sail.position.set(0, 4.85, -0.9);
  sail.castShadow = true;
  const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.6, 6), mats.timber);
  oar.position.set(1.05, 0.5, 3.6);
  oar.rotation.set(0.75, 0, -0.2);
  boat.add(hullMesh, rig, yard, sail, oar);
  const crew: FigureSpec[] = [[0.45, -2.2, 0.3], [-0.5, -0.9, 2], [0.5, 0.3, -1.2], [-0.45, 1.5, 0.4], [0.2, 2.6, 3.1]].map(([x, z, rot], i) => ({ x, z, rot, pose: i % 2 ? 'carry' : 'stand', lift: i === 4 ? 0.7 : 0.05, scale: 0.92 }));
  addFigures(boat, crew, () => 0);
  boat.position.set(bx, 0.3, bz);
  boat.rotation.y = -0.9;
  group.add(boat);

  const moored = ([[jx + 6, jz + 14, 0.15], [jx + 10, jz + 22, 0.3], [qx - 8, qz + 14, -0.2]] as const).map(([x, z, r]) => {
    const m = new THREE.Mesh(hull, planks);
    m.position.set(x, 0.3, z);
    m.rotation.y = r;
    m.castShadow = true;
    group.add(m);
    return m;
  });
  const beached = new THREE.InstancedMesh(hull, planks, 3);
  const d = new THREE.Object3D();
  ([[36, 0.5, 0.25], [47, -0.3, -0.22], [62, 0.2, 0.2]] as const).forEach(([x, r, tilt], i) => {
    const z = getShoreZ(x, 0.55);
    const slope = (getH(x, z - 3) - getH(x, z + 3)) / 6;
    d.position.set(x, getH(x, z) + 0.42, z);
    d.rotation.set(Math.atan(slope), r, tilt, 'YXZ');
    d.updateMatrix();
    beached.setMatrixAt(i, d.matrix);
    put(x + 3, z - 2.5, -1.8, i % 2 ? 'carry' : 'stand');
    put(x - 3, z - 1, 1.5, 'carry');
  });
  beached.castShadow = true;
  beached.receiveShadow = true;
  group.add(beached);

  // Nets hung to dry on poles, drawn as real meshes of cord
  const cord: number[] = [];
  for (const [x0, z0] of [[30, getShoreZ(30, 2.2)], [52, getShoreZ(52, 2.1)], [-36, getShoreZ(-36, 2.8)]] as const) {
    const y = getH(x0, z0);
    const P = (i: number, j: number): [number, number, number] => {
      const u = i / 24;
      const bay = (u * 3) % 1;
      return [x0 - 4.5 + u * 9, y + 2.05 - 0.38 * Math.sin(Math.PI * bay) - (j / 6) * 1.45, z0 + Math.sin(u * 19 + j) * 0.05];
    };
    for (let i = 0; i <= 24; i += 1) for (let j = 0; j < 6; j += 1) {
      cord.push(...P(i, j), ...P(Math.min(24, i + 1), j + 1), ...P(i, j), ...P(Math.max(0, i - 1), j + 1));
    }
    for (let k = 0; k < 4; k += 1) b.box(0.12, 2.6, 0.12, x0 - 4.5 + k * 3, y + 0.9, z0, mats.timber, 1);
    put(x0 - 2, z0 - 0.9, 0, 'carry');
    put(x0 + 1.6, z0 + 0.9, Math.PI, 'carry');
  }
  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute('position', new THREE.Float32BufferAttribute(cord, 3));
  group.add(new THREE.LineSegments(netGeo, new THREE.LineBasicMaterial({ color: '#6f5a3c' })));

  // Everyday traffic
  for (let i = 0; i < 34; i += 1) put(-20 + (rng() - 0.5) * 3.6, -112 + rng() * 176, rng() > 0.5 ? 0 : Math.PI, i % 4 === 0 ? 'carry' : 'stand');
  for (let i = 0; i < 16; i += 1) put(-10 + rng() * 22, -17 + rng() * 12, rng() * 6.28);
  const fireAt: [number, number] = [56.5, getShoreZ(56.5, 1.9)];
  const fires = createSteadyFires([{ x: fireAt[0], y: getH(...fireAt) + 0.1, z: fireAt[1], radius: 0.34, height: 0.75, tongues: 4 }], sharedUniforms, 7);
  group.add(fires.group);
  const feet = addFigures(group, people, getH);

  // ── Orchards and shore palms ────────────────────────────────────────────────────────
  const olives: Array<[number, number, number]> = [];
  const palms: Array<[number, number, number]> = [];
  const nearRoad = (x: number, z: number) =>
    VIA_MARIS_PATH.some(([ax, az], i) => {
      const [ex, ez] = VIA_MARIS_PATH[Math.min(i + 1, VIA_MARIS_PATH.length - 1)];
      const l2 = (ex - ax) ** 2 + (ez - az) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * (ex - ax) + (z - az) * (ez - az)) / l2));
      return Math.hypot(x - ax - t * (ex - ax), z - az - t * (ez - az)) < 8;
    });
  for (let tries = 0; olives.length + palms.length < 80 && tries < 4000; tries += 1) {
    const x = (rng() - 0.5) * 500;
    const z = -270 + rng() * 350;
    if (getH(x, z) < 2.2 || nearRoad(x, z)) continue;
    if (Math.hypot(x - sx, z - sz) < 28 || Math.hypot(x - px, z - pz) < 20 || Math.hypot(x - cx, z - cz) < 9) continue;
    if (Math.abs(x - jx) < 10 && z > -116) continue;
    if (b.rooms.some((r) => Math.abs(x - r.x) < r.halfW + 4.5 && Math.abs(z - r.z) < r.halfD + 4.5)) continue;
    if (CAPERNAUM_HOUSE_SPOTS.some(([ix, iz]) => Math.hypot(x - ix, z - iz) < 14)) continue;
    const s = 0.8 + rng() * 0.5;
    if (z > 40) {
      if (palms.length < 12) palms.push([x, z, s * 0.85]);
      else continue;
    } else olives.push([x, z, s]);
    options?.outTreeCoords?.push([x, z]);
  }
  addTreeGroves(group, olives, getH, 'olive');
  addDatePalms(group, palms, getH);

  batcher.flush();
  const float = (o: THREE.Object3D, x: number, z: number, t: number, s: number) => {
    const h = sampleGalileeWaveHeight(x, z, t, s);
    o.position.y = 0.3 + h;
    o.rotation.x = Math.atan2(sampleGalileeWaveHeight(x, z - 3.6, t, s) - h, 3.6) * 0.85;
    o.rotation.z = Math.atan2(h - sampleGalileeWaveHeight(x + 1.2, z, t, s), 1.2) * 0.85;
  };
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    rooms: b.rooms,
    feet,
    boat,
    onFrame: (elapsed, dt) => {
      fires.update(elapsed);
      const target = getStormTarget() ? 1 : 0;
      stormUniform.value += (target - stormUniform.value) * Math.min(1, dt * 2.2);
      const s = stormUniform.value;
      float(boat, bx, bz, elapsed, s);
      for (const m of moored) float(m, m.position.x, m.position.z, elapsed, s * 0.35);
    },
  };
}
