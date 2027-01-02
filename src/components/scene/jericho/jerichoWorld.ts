import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import { addRunningWall } from '../shared/classicalKit';
import { addTreeGroves, createDustBurstPlume } from '../shared/sharedEffects';
import { createSteadyFires } from '../shared/sharedFire';
import { minDistToPolyline } from '../shared/sharedFortification';
import { StaticBoxBatcher, computeMeshStats, createWorldScaledBoxGeometry } from '../shared/sharedGeometry';
import { addHillsideCompoundHouse, populateWalledCityFabric, type PlacedHouseRecord } from '../shared/sharedHouseKit';
import { createMasonryMaterial } from '../shared/sharedMasonry';
import { addDatePalms } from '../shared/sharedPalms';
import { addFigures, type FigureSpec } from '../shared/sharedPeople';
import { addSegmentedTerraceWall, createRubbleSkirtInstanced } from '../shared/sharedRocks';
import { createBiomeTerrainMaterial, createWaveWaterMaterial, type ShaderLightingUniforms } from '../shared/sharedShaders';
import { buildFocusedTerrain, buildRoadRibbon, buildStreamRibbon } from '../shared/sharedTerrain';
import { createMudbrickTextureSet } from '../shared/sharedTextures';
import { createNaturalQuarryRockMaterial } from '../jerusalemShaders';
import { createGoatHairTentGeometry } from '../sinai/sinaiWorld';
import {
  CANALS,
  CREST_Y,
  JERICHO_HALF_EXTENT,
  JERICHO_LANDMARKS,
  LOWER_FILL_Y,
  NORTH_SECTOR,
  PLAIN_Y,
  RAHAB_ANGLE,
  SPRING,
  canalLevel,
  getJerichoHeight,
  tellCoords,
  tellPoint,
} from './jerichoMath';

type XZ = [number, number];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface WallPiece {
  x: number;
  z: number;
  bottom: number;
  top: number;
}

export interface JerichoWorld extends BuiltSceneWorld {
  houses: PlacedHouseRecord[];
  revetment: WallPiece[];
  lowerBrick: WallPiece[];
  upperBrick: WallPiece[];
  feet: Array<[number, number, number]>;
}

const inNorth = (a: number) => Math.abs(a + Math.PI / 2) < NORTH_SECTOR;
const GATE_HALF = 0.06;

/** Grid surface over ring parameter and angle, used for the plastered slope and the brick spill. */
function ringSurface(
  a0: number,
  a1: number,
  na: number,
  rows: ReadonlyArray<(a: number) => [number, number, number]>,
  tile: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let run = 0;
  let prev: [number, number, number] | null = null;
  for (let i = 0; i <= na; i += 1) {
    const a = a0 + ((a1 - a0) * i) / na;
    const first = rows[0](a);
    if (prev) run += Math.hypot(first[0] - prev[0], first[2] - prev[2]);
    prev = first;
    let across = 0;
    rows.forEach((row, k) => {
      const p = row(a);
      if (k > 0) {
        const q = rows[k - 1](a);
        across += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      }
      pos.push(...p);
      uv.push(run / tile, across / tile);
    });
  }
  const m = rows.length;
  for (let i = 0; i < na; i += 1) {
    for (let k = 0; k < m - 1; k += 1) {
      const p = i * m + k;
      idx.push(p, p + m, p + 1, p + 1, p + m, p + m + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Jericho of Joshua 2 and 6 on Tell es-Sultan. The section follows the excavated Bronze Age
 * defences: stone revetment with a mudbrick wall, plastered embankment, upper mudbrick wall, and
 * houses between the walls on the north slope. Whether these stood in Joshua's day is disputed.
 */
export function buildJerichoWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  collapsed: boolean,
  _replaySignal = 0,
): JerichoWorld {
  const cinematic = quality === 'cinematic';
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();
  const rng = mulberry32(1406);
  const getH = getJerichoHeight;

  const terrain = new THREE.Mesh(
    buildFocusedTerrain(JERICHO_HALF_EXTENT, cinematic ? 228 : 172, getH, { x: [-92, 132], z: [-180, 192], share: 0.72 }),
    createBiomeTerrainMaterial(sharedUniforms, {
      soilWarm: '#b3946a',
      soilCool: '#8e7350',
      cliffDark: '#8f7350',
      cliffLight: '#bfa27a',
      vegColor: '#5f6f36',
      vegMinY: 0,
      vegStrength: 0.3,
      noiseScale: 0.006,
      landscape: {
        scrub: 0.4, outcrop: 0.75, terraces: 0, scrubHex: '#6a6c3c', stoneHex: '#b59c78',
        // Joshua 3:15; 5:10-11: Passover time, barley ripe on the plain
        fields: 0.95, fieldMaxY: 5.2, fieldHex: '#a98a48', cropHex: '#6f7d38',
        clear: [[0, 0, 98, 186], [405, -95, 92, 88]],
      },
    }),
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  const brickTex = createMudbrickTextureSet(1, 1);
  const mBrick = new THREE.MeshStandardMaterial({ color: '#93906e', roughness: 0.96, ...brickTex });
  const mStone = createMasonryMaterial('fieldstone', quality, { tintHex: '#b8a88a' });
  const mMud = createMasonryMaterial('plaster', quality, { tintHex: '#a78a62' });
  const mMudWarm = createMasonryMaterial('plaster', quality, { tintHex: '#94764f' });
  const mLime = createMasonryMaterial('plaster', quality, { tintHex: '#b9a888' });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#8d7350', roughness: 0.98 });
  const mEarth = new THREE.MeshStandardMaterial({ color: '#8a6d49', roughness: 1 });
  const mSpill = new THREE.MeshStandardMaterial({ color: '#674a30', roughness: 1 }); // the red-brown brick layer
  const mWood = new THREE.MeshStandardMaterial({ color: '#54402b', roughness: 0.92 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1d1611', roughness: 0.98 });
  const mFlax = new THREE.MeshStandardMaterial({ color: '#b3a064', roughness: 0.97 });
  const mScarlet = new THREE.MeshStandardMaterial({ color: '#b3161c', roughness: 0.7 });
  const mBlue = new THREE.MeshStandardMaterial({ color: '#2c437e', roughness: 0.9 });
  const mRock = createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4');
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rot = 0, tile = 4) =>
    batcher.add(group, createWorldScaledBoxGeometry(w, h, d, tile), x, y, z, m, rot);

  // ── Lower line: stone revetment, mudbrick wall on top ───────────────────────────────
  const arc = (a0: number, a1: number, d: number, out = 0): XZ[] => {
    const n = Math.max(2, Math.round(Math.abs(a1 - a0) / 0.055));
    return Array.from({ length: n + 1 }, (_, i) => tellPoint(a0 + ((a1 - a0) * i) / n, d, out));
  };
  const south = Math.PI / 2;
  const [gateA, gateB] = [south + GATE_HALF, south - GATE_HALF + Math.PI * 2];
  const revetTop = LOWER_FILL_Y + 0.5;
  const wobble = (x: number, z: number) => Math.sin(x * 0.37 + z * 0.21) * 0.35 + Math.sin(x * 0.11 - z * 0.17) * 0.3;
  const revetment = addRunningWall(group, batcher, arc(gateA, gateB, 1), () => revetTop, 3, getH, mStone, 7);
  const brickOn = (path: XZ[], base: number, height: number, thick: number, ruin: boolean) => {
    const made: WallPiece[] = [];
    for (let i = 0; i < path.length - 1; i += 1) {
      const [[ax, az], [bx, bz]] = [path[i], path[i + 1]];
      const [x, z] = [(ax + bx) / 2, (az + bz) / 2];
      const h = ruin ? Math.max(0.5, 1.5 + wobble(x * 2.3, z * 2.1) * 2.4) : height + wobble(x, z) * 0.5;
      const len = Math.hypot(bx - ax, bz - az) + thick * 0.35;
      const rot = -Math.atan2(bz - az, bx - ax);
      const bottom = base - 0.5;
      batcher.add(group, createWorldScaledBoxGeometry(len, h + 0.5, thick, 3.4), x, bottom + (h + 0.5) / 2, z, mBrick, rot);
      made.push({ x, z, bottom, top: base + h });
      if (!ruin) {
        // Breast wall on the outer edge of the wall walk
        const [nx, nz] = [x - 0, z - 0];
        const n = Math.hypot(nx / 6400, nz / 27225);
        const [ox, oz] = [nx / 6400 / n, nz / 27225 / n];
        batcher.add(group, createWorldScaledBoxGeometry(len * (i % 3 === 1 ? 0.55 : 0.97), 1.15, 0.5, 3.4), x + ox * (thick / 2 - 0.25), base + h + 0.55, z + oz * (thick / 2 - 0.25), mBrick, rot);
      }
    }
    return made;
  };
  const northA = -south - NORTH_SECTOR + Math.PI * 2;
  const northB = -south + NORTH_SECTOR + Math.PI * 2;
  const lowerBrick = [
    ...brickOn(arc(northA, northB, 1), revetTop, 5.6, 2.2, false),
    ...(collapsed ? [] : [...brickOn(arc(gateA, northA, 1), revetTop, 5.6, 2.2, false), ...brickOn(arc(northB, gateB, 1), revetTop, 5.6, 2.2, false)]),
  ];

  // ── Plastered embankment between the walls, except on the built-up north slope ──────
  const slopeRows = [0.975, 0.93, 0.88, 0.83, 0.775].map((d) => (a: number): [number, number, number] => {
    const [x, z] = tellPoint(a, d);
    return [x, getH(x, z) + 0.22, z];
  });
  const roadGap = 0.13;
  for (const [a0, a1] of [[south + roadGap, northA - 0.06], [northB + 0.06, south - roadGap + Math.PI * 2]]) {
    const g = ringSurface(a0, a1, 64, slopeRows, 6);
    batcher.add(group, g, 0, 0, 0, mLime, 0, false, true);
  }

  // ── Upper line on the crest ─────────────────────────────────────────────────────────
  const upA = south + GATE_HALF * 1.1;
  const upB = south - GATE_HALF * 1.1 + Math.PI * 2;
  addRunningWall(group, batcher, arc(upA, upB, 0.748), () => CREST_Y + 1.1, 3.4, getH, mStone, 7);
  const upperBrick = collapsed
    ? [...brickOn(arc(upA, northA, 0.748), CREST_Y + 1.1, 6.4, 2.9, true), ...brickOn(arc(northA, northB, 0.748), CREST_Y + 1.1, 6.4, 2.9, false), ...brickOn(arc(northB, upB, 0.748), CREST_Y + 1.1, 6.4, 2.9, true)]
    : brickOn(arc(upA, upB, 0.748), CREST_Y + 1.1, 6.4, 2.9, false);
  for (const a of [2.45, 3.3, 4.15, 5.3, 6.1, 6.95]) {
    if (collapsed && !inNorth(a - Math.PI * 2)) continue;
    const [x, z] = tellPoint(a, 0.752);
    box(7.4, 11.5, 6, x, CREST_Y + 3.6, z, mBrick, Math.PI / 2 - Math.atan2(Math.sin(a) / 165, Math.cos(a) / 80), 3.4);
  }

  // ── Gates, barred (Joshua 6:1). Their real position has not been found ──────────────
  for (const [d, base, tall] of [[1, LOWER_FILL_Y, 8.2], [0.748, CREST_Y, 9]] as const) {
    const [gx, gz] = tellPoint(south, d);
    const w = d === 1 ? 10 : 7.6;
    for (const e of [-1, 1]) {
      const x = gx + e * (w / 2 + 1.6);
      const lo = Math.min(...[-4, 0, 4].flatMap((q) => [-4, 0, 4].map((r) => getH(x + q, gz + r)))) - 1;
      const top = base + (collapsed ? 2.6 + e * 0.9 : tall);
      box(6.6, base + 1 - lo, 8, x, (base + 1 + lo) / 2, gz, mStone);
      box(6.2, top - base - 1, 7.6, x, (top + base + 1) / 2, gz, mBrick, 0, 3.4);
    }
    if (!collapsed) {
      box(w - 2.6, 4.2, 0.35, gx, base + 2.1, gz + 1.6, mWood, 0, 2);
      for (const q of [0.9, 2.2, 3.4]) box(w - 2.6, 0.24, 0.16, gx, base + q, gz + 1.84, mDark, 0, 2);
      box(w - 2, 0.6, 5.5, gx, base + 4.5, gz, mWood, 0, 2);
      box(w - 2, tall - 5.6, 5.5, gx, base + 4.8 + (tall - 5.6) / 2, gz, mBrick, 0, 3.4);
    } else {
      box(4, 0.3, 3, gx + 0.8, base + 0.5, gz + 1, mWood, 0.5, 2);
    }
  }

  // ── Town on the summit ──────────────────────────────────────────────────────────────
  const town: XZ[] = arc(0, Math.PI * 2, 0.705);
  const streets: XZ[][] = [
    [[0, 112], [3, 60], [-4, 10], [2, -50], [-3, -104]],
    [[-50, 14], [-4, 10], [50, 6]],
    [[-42, -50], [2, -50], [42, -46]],
    [[-44, 62], [3, 60], [42, 64]],
  ];
  const houseMats = { basement: mStone, wall: mMud, wallAlt: mMudWarm, trim: mStone, roof: mRoof, wood: mWood, dark: mDark };
  const houses = populateWalledCityFabric(group, batcher, {
    wallPoly: town,
    wallPath: town,
    bounds: { minX: -60, maxX: 60, minZ: -122, maxZ: 122 },
    streetPaths: streets,
    streetHalfWidthM: 1.6,
    targetHouses: cinematic ? 230 : 190,
    heroCompactCap: cinematic ? 40 : 26,
    treeCount: 0,
    emitStreets: false,
    emitTrees: false,
    clearanceM: 1.5,
    lotWidthRange: [6.5, 10],
    lotDepthRange: [6.5, 9.5],
    heightRange: [2.9, 5],
    style: 'iron-age',
    gridAngle: 0.06,
    seed: 614,
    getH,
    mats: houseMats,
    paveMat: mEarth,
  });
  streets.forEach((s) => batcher.add(group, buildRoadRibbon(s, 1.5, getH, 0.1), 0, 0, 0, mEarth, 0, false, true));
  const climb: XZ[] = [[0, 190], [0, 150], [0, 112]];
  batcher.add(group, buildRoadRibbon(climb, 3.4, getH, 0.2, 2.5), 0, 0, 0, mEarth, 0, false, true);
  batcher.add(group, buildRoadRibbon([[0, 188], [44, 194], [90, 150], [113, 84], [116, 36]], 2.4, getH, 0.14), 0, 0, 0, mEarth, 0, false, true);

  // ── Houses on two terraces between the walls in the north (Joshua 2:15) ─────────────
  const house = (a: number, d: number, out: number, w: number, dep: number, h: number, i: number) => {
    const [x, z] = tellPoint(a, d, out);
    const rot = Math.atan2(-Math.cos(a) / 80, -Math.sin(a) / 165);
    const rec = addHillsideCompoundHouse(group, batcher, {
      x, z, w, d: dep, h, rot, archetype: i % 6, detail: 'compact', style: 'iron-age', getH, mats: houseMats,
    });
    houses.push(rec);
  };
  for (let i = -4; i <= 4; i += 1) {
    const a = -south + i * 0.112;
    if (Math.abs(a - RAHAB_ANGLE) > 0.085) house(a, 1, -6, 7.4, 6.6, 3.3 + (Math.abs(i) % 3) * 0.5, i + 9);
    if (Math.abs(i) < 4) house(a + 0.02, 0.832, 0, 7, 6.2, 3.2 + (Math.abs(i * 2) % 3) * 0.5, i + 14);
  }
  const riser = arc(-south - 0.46, -south + 0.46, 0.877);
  for (let i = 0; i < riser.length - 1; i += 1) {
    const [[ax, az], [bx, bz]] = [riser[i], riser[i + 1]];
    addSegmentedTerraceWall(group, batcher, (ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) + 0.4, -Math.atan2(bz - az, bx - ax), getH, mStone);
  }

  // Rahab's house: its upper room forms part of the town wall, so the window opens outside
  {
    const a = RAHAB_ANGLE;
    const rot = Math.atan2(Math.cos(a) / 80, Math.sin(a) / 165);
    const at = (lx: number, lz: number): XZ => {
      const [x0, z0] = tellPoint(a, 1);
      return [x0 + lx * Math.cos(rot) + lz * Math.sin(rot), z0 - lx * Math.sin(rot) + lz * Math.cos(rot)];
    };
    const put = (w: number, h: number, d: number, lx: number, y: number, lz: number, m: THREE.Material, tile = 4) => {
      const [x, z] = at(lx, lz);
      box(w, h, d, x, y, z, m, rot, tile);
    };
    const f = LOWER_FILL_Y;
    put(8.6, 5.6, 8.4, 0, f + 1.6, -5.3, mMudWarm);
    put(8.8, 5, 9.7, 0, f + 6.6, -3.65, mMud);
    const roof = f + 9.1;
    put(9.1, 0.3, 10, 0, roof + 0.1, -3.65, mRoof);
    for (const e of [-1, 1]) {
      put(0.35, 0.8, 10, e * 4.4, roof + 0.6, -3.65, mMud);
      put(9.1, 0.8, 0.35, 0, roof + 0.6, -3.65 + e * 4.85, mMud);
    }
    // Stalks of flax laid in order on the roof (2:6)
    for (let i = 0; i < 7; i += 1) {
      const g = new THREE.CylinderGeometry(0.24, 0.3, 1.9, 6);
      g.rotateZ(Math.PI / 2);
      const [x, z] = at(-1.6 + (i % 2) * 2.3, -6.4 + i * 0.72);
      batcher.add(group, g, x, roof + 0.48, z, mFlax, rot + (i % 3) * 0.12);
    }
    // Window in the outer face with the scarlet cord tied in it (2:18)
    const outer = 1.24;
    put(1.35, 1.5, 0.12, 0.6, f + 7.1, outer, mDark, 2);
    put(1.9, 0.2, 0.34, 0.6, f + 6.25, outer, mWood, 2);
    put(1.9, 0.2, 0.3, 0.6, f + 7.95, outer, mWood, 2);
    for (const q of [0, 0.16]) {
      const g = new THREE.CylinderGeometry(0.075, 0.075, 5.4 - q * 6, 6);
      const [x, z] = at(0.6 + q, outer + 0.34);
      batcher.add(group, g, x, f + 3.65 + q * 3, z, mScarlet);
    }
    put(0.42, 0.2, 0.3, 0.68, f + 6.42, outer + 0.24, mScarlet, 1);
    // Door and outside stair on the town side
    put(1.1, 2, 0.14, -2, f + 1.2, -9.55, mDark, 2);
    for (let i = 0; i < 9; i += 1) put(1.2, 0.45 * (i + 1) + 0.5, 0.62, 5, f - 0.25 + (0.45 * (i + 1)) / 2, -9 + i * 0.62, mMudWarm);
  }

  // ── Fallen brick heaped against the foot of the revetment: a way up (6:20) ──────────
  const wallGap = (a: number) => Math.min(1, Math.abs(Math.sin(a * 9.3)) * 0.5 + 0.62);
  if (collapsed) {
    const spill: ReadonlyArray<readonly [number, number]> = [[-1.6, 0.75], [1.5, 0.35], [4, -1.1], [7, -2.75], [10.4, -4.2], [13.6, -5.3]];
    const rows = spill.map(([out, dy], k) => (a: number): [number, number, number] => {
      const [x, z] = tellPoint(a, 1, out * (k > 2 ? 0.82 + 0.3 * wallGap(a) : 1));
      const lump = Math.sin(a * 61 + k * 2.1) * 0.35 + Math.sin(a * 137 + k) * 0.22;
      return [x, k === spill.length - 1 ? getH(x, z) - 0.5 : Math.max(getH(x, z) + 0.05, LOWER_FILL_Y + dy + lump), z];
    });
    for (const [a0, a1] of [[gateA, northA], [northB, gateB]]) {
      batcher.add(group, ringSurface(a0, a1, cinematic ? 220 : 150, rows, 5), 0, 0, 0, mSpill, 0, true, true);
    }
    const n = cinematic ? 2400 : 1500;
    const bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#7d6443', roughness: 0.98 }), n);
    const d = new THREE.Object3D();
    const c = new THREE.Color();
    for (let i = 0; i < n; i += 1) {
      const upper = i % 4 === 3;
      let a = gateA + rng() * (Math.PI * 2 - GATE_HALF * 2);
      if (Math.abs(a - Math.PI * 1.5) < NORTH_SECTOR + 0.03) a += a < Math.PI * 1.5 ? -1.3 : 1.3;
      const out = upper ? 1 + rng() * 9 : rng() * 15;
      const [x, z] = tellPoint(a, upper ? 0.76 : 1, out);
      let y = getH(x, z);
      if (!upper) {
        let k = 0;
        while (k < spill.length - 2 && spill[k + 1][0] < out) k += 1;
        const t = Math.min(1, (out - spill[k][0]) / (spill[k + 1][0] - spill[k][0]));
        y = Math.max(y, LOWER_FILL_Y + spill[k][1] + (spill[k + 1][1] - spill[k][1]) * t);
      }
      const s = rng() < 0.12 ? 2.1 : 0.9 + rng() * 0.5;
      d.position.set(x, y + 0.1, z);
      d.rotation.set(rng() * 0.9, rng() * 3.1, rng() * 0.9);
      d.scale.set(0.62 * s, 0.24 * s, 0.42 * s);
      d.updateMatrix();
      bricks.setMatrixAt(i, d.matrix);
      bricks.setColorAt(i, c.setScalar(0.75 + rng() * 0.4));
    }
    bricks.castShadow = true;
    bricks.receiveShadow = true;
    group.add(bricks);
  }

  // ── Spring, basin and banked canals ─────────────────────────────────────────────────
  const rim = (i: number) => SPRING.r + Math.sin(i * 1.7) * 0.9 + Math.sin(i * 0.8 + 1) * 0.7;
  const N = 26;
  const shape = new THREE.Shape(Array.from({ length: N }, (_, i) => new THREE.Vector2(Math.cos((i / N) * Math.PI * 2) * rim(i), -Math.sin((i / N) * Math.PI * 2) * rim(i))));
  const poolGeo = new THREE.ShapeGeometry(shape);
  poolGeo.rotateX(-Math.PI / 2);
  const mWater = createWaveWaterMaterial(sharedUniforms, { value: 0.012 }, '#54796b', '#234d4c');
  const pool = new THREE.Mesh(poolGeo, mWater);
  pool.position.set(SPRING.x, SPRING.level, SPRING.z);
  group.add(pool);
  for (let i = 1; i < N - 1; i += 1) {
    const [p, q] = [(i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2];
    const [x0, z0, x1, z1] = [Math.cos(p) * rim(i), Math.sin(p) * rim(i), Math.cos(q) * rim(i + 1), Math.sin(q) * rim(i + 1)];
    const [x, z] = [SPRING.x + (x0 + x1) / 2, SPRING.z + (z0 + z1) / 2];
    const top = SPRING.level + 0.35 + (i % 3) * 0.12;
    const lo = getH(x, z) - 0.9;
    box(Math.hypot(x1 - x0, z1 - z0) + 0.5, top - lo, 1.1, x, (top + lo) / 2, z, mStone, -Math.atan2(z1 - z0, x1 - x0), 3);
  }
  const dense = (path: ReadonlyArray<XZ>) =>
    path.slice(0, -1).flatMap(([ax, az], i) => {
      const [bx, bz] = path[i + 1];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 7);
      return Array.from({ length: n }, (_, k): XZ => [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    });
  CANALS.forEach((c, i) => {
    const path = dense(c);
    const w = i === 0 ? 1.1 : 0.75;
    for (const e of [-1, 1]) {
      const bank = path.map(([x, z], k): XZ => {
        const [px, pz] = path[Math.max(0, k - 1)];
        const [qx, qz] = path[Math.min(path.length - 1, k + 1)];
        const l = Math.hypot(qx - px, qz - pz) || 1;
        return [x - ((qz - pz) / l) * e * (w + 0.45), z + ((qx - px) / l) * e * (w + 0.45)];
      });
      addRunningWall(group, batcher, bank, (x) => canalLevel(x) + 0.16, 0.9, getH, mEarth, 7);
    }
    batcher.add(group, buildStreamRibbon(path, w, (x) => canalLevel(x)), 0, 0, 0, mWater, 0, false, true);
  });

  // ── "City of palm trees" (Deuteronomy 34:3): green belt along the water ─────────────
  const palms: Array<[number, number, number]> = [];
  const shrubs: Array<[number, number, number]> = [];
  const marchClear = (x: number, z: number) => tellCoords(x, z).d > 1.34;
  for (let i = 0; i < 6000 && palms.length < (cinematic ? 210 : 150); i += 1) {
    const x = 96 + Math.pow(rng(), 1.3) * 250;
    const z = -230 + rng() * 480;
    const water = Math.min(Math.hypot(x - SPRING.x, z - SPRING.z) - 11, ...CANALS.map((c) => minDistToPolyline(x, z, c)));
    if (water < 2.6 || water > 10 + rng() * 42 || !marchClear(x, z)) continue;
    if (minDistToPolyline(x, z, [[90, 150], [113, 84], [116, 36]]) < 5) continue;
    if (palms.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4.6)) continue;
    palms.push([x, z, 0.8 + rng() * 0.45]);
    if (palms.length % 4 === 0) shrubs.push([x + 4, z + 3, 0.5 + rng() * 0.4]);
  }
  addDatePalms(group, palms, getH);
  addTreeGroves(group, shrubs, getH, 'olive');
  const stones: XZ[] = [];
  for (let i = 0; i < 1200 && stones.length < 90; i += 1) {
    const [x, z] = [-330 + rng() * 260, -320 + rng() * 640];
    if (tellCoords(x, z).d > 1.5) stones.push([x, z]);
  }
  group.add(createRubbleSkirtInstanced(stones, (x, z) => getH(x, z) - 0.5, mRock, 1406, [0.5, 1.9]));

  // ── Israel's camp at Gilgal, drawn much closer than it was ──────────────────────────
  const [cx, , cz] = JERICHO_LANDMARKS.camp;
  const tentAt: XZ[] = [];
  for (let i = 0; i < 9; i += 1) for (let j = 0; j < 7; j += 1) if ((i * 5 + j * 3) % 7 !== 0) tentAt.push([cx - 62 + i * 15 + rng() * 5, cz - 60 + j * 19 + rng() * 6]);
  const tents = new THREE.InstancedMesh(
    createGoatHairTentGeometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.98, side: THREE.DoubleSide }),
    tentAt.length,
  );
  const o = new THREE.Object3D();
  const tentTone = new THREE.Color();
  tentAt.forEach(([x, z], i) => {
    o.position.set(x, getH(x, z), z);
    o.rotation.set(0, -Math.PI / 2 + Math.sin(i * 2.3) * 0.35, 0);
    o.scale.setScalar(0.95 + (i % 4) * 0.07);
    o.updateMatrix();
    tents.setMatrixAt(i, o.matrix);
    tents.setColorAt(i, tentTone.set(['#4b4036', '#3d342c', '#5a4b3d'][i % 3]));
  });
  tents.castShadow = true;
  group.add(tents);
  const fires = createSteadyFires(
    [[-40, 8], [6, -28], [34, 30]].map(([dx, dz]) => ({ x: cx + dx, y: getH(cx + dx, cz + dz) + 0.1, z: cz + dz, radius: 0.5, height: 1.2, tongues: 6 })),
    sharedUniforms,
    16,
  );
  group.add(fires.group);

  // ── People ──────────────────────────────────────────────────────────────────────────
  const figures: FigureSpec[] = [];
  const robes = ['#8c7355', '#a58a66', '#6f5b45', '#9a8258', '#7a5240', '#6a6a58'];
  const spear = (x: number, y: number, z: number) => batcher.add(group, new THREE.CylinderGeometry(0.022, 0.028, 2.5, 4, 1, true), x, y + 1.25, z, mWood);
  const horn = (x: number, y: number, z: number, rot: number) => {
    const g = new THREE.ConeGeometry(0.1, 0.62, 6, 1, true);
    g.rotateX(-Math.PI / 2 - 0.35);
    g.translate(0, 1.62, 0.44);
    batcher.add(group, g, x, y, z, mFlax, rot);
  };
  if (!collapsed) {
    // Order of Joshua 6:8-9: armed men, seven priests with rams' horns, the ark, the rear guard
    const MARCH = 18;
    const step = (a: number) => 2.3 / Math.hypot(Math.sin(a) * (80 + MARCH), Math.cos(a) * (165 + MARCH));
    let a = -0.56;
    const place = (lane: number, color: string, pose: FigureSpec['pose'] = 'stand'): [number, number, number, number] => {
      const [x, z] = tellPoint(a, 1, MARCH + lane);
      const [nx, nz] = tellPoint(a - 0.01, 1, MARCH + lane);
      const rot = Math.atan2(nx - x, nz - z);
      figures.push({ x, z, rot, pose, color, scale: 1 });
      return [x, getH(x, z), z, rot];
    };
    const armed = (ranks: number) => {
      for (let r = 0; r < ranks; r += 1, a += step(a)) {
        for (const lane of [-2.4, -0.8, 0.8, 2.4]) {
          const [x, y, z] = place(lane, robes[(r * 3 + Math.round(lane * 2) + 8) % robes.length]);
          if ((r + Math.round(lane)) % 2 === 0) spear(x + 0.3, y, z + 0.1);
        }
      }
    };
    armed(20);
    a += step(a) * 2;
    for (let i = 0; i < 7; i += 1) {
      const [x, y, z, rot] = place(i % 2 ? 1 : -1, '#e2dac6', 'raise');
      horn(x, y, z, rot);
      if (i % 2) a += step(a);
    }
    a += step(a) * 2;
    for (const e of [-1, 1]) {
      for (const lane of [-0.62, 0.62]) {
        const [x, z] = tellPoint(a + step(a) * 0.62 * e, 1, MARCH + lane);
        const [nx, nz] = tellPoint(a + step(a) * 0.62 * e - 0.01, 1, MARCH + lane);
        figures.push({ x, z, rot: Math.atan2(nx - x, nz - z), color: '#e2dac6', scale: 1 });
      }
    }
    {
      // Carried under its blue cloth, as on every march (Numbers 4:5-6)
      const [x, z] = tellPoint(a, 1, MARCH);
      const [nx, nz] = tellPoint(a - 0.01, 1, MARCH);
      const rot = Math.atan2(nx - x, nz - z);
      const y = getH(x, z);
      box(0.84, 0.86, 1.34, x, y + 1.72, z, mBlue, rot, 2);
      for (const e of [-0.48, 0.48]) {
        const g = new THREE.CylinderGeometry(0.045, 0.045, 4.2, 6);
        g.rotateX(Math.PI / 2);
        g.translate(e, 1.42, 0);
        batcher.add(group, g, x, y, z, mWood, rot);
      }
    }
    a += step(a) * 3;
    armed(16);
    for (let i = 0; i < 26; i += 1) {
      // Watchers on the lower wall
      const b = -0.95 + i * 0.075;
      const [x, z] = tellPoint(b, 1);
      const top = lowerBrick.reduce((m, w) => (Math.hypot(w.x - x, w.z - z) < Math.hypot(m.x - x, m.z - z) ? w : m));
      figures.push({ x: top.x, z: top.z, rot: Math.atan2(Math.cos(b), Math.sin(b)), color: robes[i % 6], lift: top.top - getH(top.x, top.z) + 0.02 });
    }
  } else {
    for (let i = 0; i < (cinematic ? 260 : 190); i += 1) {
      const a = -0.95 + rng() * 2.1;
      const out = 15 + rng() * 15;
      const [x, z] = tellPoint(a, 1, out);
      figures.push({ x, z, rot: Math.atan2(-Math.cos(a) / 80, -Math.sin(a) / 165), pose: i % 3 === 0 ? 'crowdRaise' : 'crowd', color: robes[i % 6] });
    }
  }
  for (let i = 0; i < 18; i += 1) {
    const [x, z] = [cx - 50 + rng() * 100, cz - 50 + rng() * 100];
    if (tentAt.every((t) => Math.hypot(t[0] - x, t[1] - z) > 5)) figures.push({ x, z, rot: rng() * 6.28, color: robes[i % 6] });
  }
  const feet = addFigures(group, figures, getH);

  const dust = collapsed ? createDustBurstPlume(80, 165, getH, 0) : null;
  if (dust) group.add(dust.points);
  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    eventLight: collapsed ? { position: [40, PLAIN_Y + 40, 40], color: '#ffcf98', radius: 190, intensity: 0.3 } : null,
    houses,
    revetment,
    lowerBrick,
    upperBrick,
    feet,
    onFrame: (elapsed) => {
      fires.update(elapsed);
      dust?.update(elapsed);
    },
  };
}
