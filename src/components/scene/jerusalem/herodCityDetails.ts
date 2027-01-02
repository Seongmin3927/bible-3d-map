import * as THREE from 'three';
import {
  BETHESDA_CENTER_X,
  BETHESDA_CENTER_Z,
  HEROD_FORECOURT,
  HEROD_MARKET,
  HEROD_PALACE_CENTER_X,
  HEROD_PLAZA_FLOOR_LIFT_M,
  KIDRON_TOMBS_X,
  KIDRON_TOMBS_Z,
  TEMPLE_MOUNT_SKEW_RAD,
  getKidronCenterX,
  getTerrainHeight,
  templeMountToWorld,
  worldToTempleMount,
  type HerodPlazaPad,
} from '../jerusalemMath';
import { isPointInsidePolygon, minDistToPolyline } from '../shared/sharedFortification';
import { StaticBoxBatcher, createWorldScaledBoxGeometry } from '../shared/sharedGeometry';
import type { PlacedHouseRecord } from '../shared/sharedHouseKit';

/**
 * AD 30 city-scale storytelling for `buildJerusalemWorld`: streets, plazas, the royal palace,
 * and purposeful use of every open pocket. Everything lands in existing static batches or
 * instance lists, so the detail costs triangles but no extra draw calls.
 */
type Pt = [number, number];
export type TreeCoord = [number, number, number];

export interface HerodDetailMaterials {
  ashlar: THREE.Material;
  courtyard: THREE.Material;
  marble: THREE.Material;
  terracotta: THREE.Material;
  dark: THREE.Material;
  wood: THREE.Material;
  awning: THREE.Material;
  earth: THREE.Material;
  poolBed: THREE.Material;
  rock: THREE.Material;
}

export interface HerodDetailContext {
  group: THREE.Group;
  batcher: StaticBoxBatcher;
  mats: HerodDetailMaterials;
  rng: () => number;
  /** Unit-box instance list rendered with the world-space city-wall masonry. */
  wallMatrices: THREE.Matrix4[];
  olives: TreeCoord[];
  cypresses: TreeCoord[];
}

/** Trees normally stand on terrain; planter trees stand on the soil of their raised bed. */
const PLANTER_SOIL_M = 0.55;
/** East-face opening of the palace's southern terrace, shared by palace wall and forecourt. */
export const HEROD_PALACE_PORTAL = { z: 357, halfWidthM: 6 } as const;

const plazaFloorY = (p: HerodPlazaPad) => p.groundY + HEROD_PLAZA_FLOOR_LIFT_M;

/** Three.js rotation.y convention: local (lx, lz) to world. */
export function padToWorld(p: { x: number; z: number; rot: number }, lx: number, lz: number): Pt {
  const c = Math.cos(p.rot);
  const s = Math.sin(p.rot);
  return [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
}

export function isInsidePad(p: HerodPlazaPad, x: number, z: number, grow = 0): boolean {
  const c = Math.cos(p.rot);
  const s = Math.sin(p.rot);
  const dx = x - p.x;
  const dz = z - p.z;
  return (
    Math.abs(dx * c - dz * s) < p.w * 0.5 + grow && Math.abs(dx * s + dz * c) < p.d * 0.5 + grow
  );
}

/** Ground height for tree trunks: planter soil inside a plaza, natural terrain elsewhere. */
export function getHerodTreeGroundY(x: number, z: number): number {
  for (const p of [HEROD_FORECOURT, HEROD_MARKET]) {
    if (isInsidePad(p, x, z)) return plazaFloorY(p) + PLANTER_SOIL_M;
  }
  return getTerrainHeight(x, z);
}

/** Centre lines of the secondary paved streets (the Pilgrimage Road is built separately). */
export const HEROD_STREETS: ReadonlyArray<ReadonlyArray<Pt>> = (() => {
  const tm = (lx: number, lz: number): Pt => {
    const [x, , z] = templeMountToWorld(lx, 0, lz);
    return [x, z];
  };
  return [
    // Herodian street at the foot of the western wall, continuing down the Tyropoeon to Siloam
    [tm(-154, -196), tm(-154, -60), tm(-154, 100), tm(-154, 236), [-138, 318], [-160, 410], [-166, 520], [-152, 630], [-128, 718], [-110, 772]],
    // Gennath gate to the western wall
    [[-398, 16], [-330, 58], [-250, 84], tm(-156, 92)],
    // Royal way: palace forecourt, upper market, Tyropoeon street
    [[-514, 335], [-420, 358], [-330, 362], [-237, 358]],
    [[-203, 363], [-151, 366]],
    // Tree-lined promenade through the royal park west and north of the palace
    [[-714, 462], [-714, 300], [-714, 192], [-600, 188], [-470, 184]],
  ];
})();
export const HEROD_STREET_HALF_WIDTH_M = 3.3;

/** Splits a polyline until each paving slab rises no more than `maxRise`. */
export function subdivideStreet(path: ReadonlyArray<Pt>, maxRise = 0.5, maxLen = 9): Pt[] {
  const out: Pt[] = [path[0]];
  const walk = (a: Pt, b: Pt, depth: number) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const rise = Math.abs(getTerrainHeight(...a) - getTerrainHeight(...b));
    if (depth < 9 && len > 0.9 && (len > maxLen || rise > maxRise)) {
      const m: Pt = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
      walk(a, m, depth + 1);
      walk(m, b, depth + 1);
    } else out.push(b);
  };
  for (let i = 0; i < path.length - 1; i += 1) walk(path[i], path[i + 1], 0);
  return out;
}

function makeKit(ctx: HerodDetailContext) {
  const { group, batcher } = ctx;
  const box = (
    w: number, h: number, d: number, x: number, y: number, z: number,
    mat: THREE.Material, rot = 0, cast = true,
  ) => batcher.add(group, createWorldScaledBoxGeometry(w, h, d, 6, true), x, y, z, mat, rot, cast, true);
  const cyl = (
    rTop: number, rBot: number, h: number, seg: number, x: number, y: number, z: number,
    mat: THREE.Material, cast = true,
  ) => batcher.add(group, new THREE.CylinderGeometry(rTop, rBot, h, seg), x, y, z, mat, 0, cast, true);
  const dummy = new THREE.Object3D();
  /** Terrain-seated dry-stone wall piece between two points. */
  const dryWall = (a: Pt, b: Pt, riseM: number, thickM = 0.9, buryM = 1.6) => {
    const mx = (a[0] + b[0]) * 0.5;
    const mz = (a[1] + b[1]) * 0.5;
    const ys = [getTerrainHeight(...a), getTerrainHeight(mx, mz), getTerrainHeight(...b)];
    const bot = Math.min(...ys) - buryM;
    const top = Math.max(...ys) + riseM;
    dummy.position.set(mx, (top + bot) * 0.5, mz);
    dummy.rotation.set(0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0);
    dummy.scale.set(Math.hypot(b[0] - a[0], b[1] - a[1]) + thickM * 0.6, top - bot, thickM);
    dummy.updateMatrix();
    ctx.wallMatrices.push(dummy.matrix.clone());
  };
  const minGround = (x: number, z: number, r: number) =>
    Math.min(
      getTerrainHeight(x, z), getTerrainHeight(x - r, z), getTerrainHeight(x + r, z),
      getTerrainHeight(x, z - r), getTerrainHeight(x, z + r),
    );
  const jar = (x: number, y: number, z: number, s = 1) =>
    cyl(0.28 * s, 0.42 * s, 1.1 * s, 7, x, y + 0.55 * s, z, ctx.mats.terracotta);
  /** Awning on four poles over a stone counter; `floorAt` lets it stand on paving or soil. */
  const stall = (x: number, z: number, rot: number, floorAt: (x: number, z: number) => number, w = 4.2, d = 3) => {
    const at = (lx: number, lz: number) => padToWorld({ x, z, rot }, lx, lz);
    const fy = Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => floorAt(...at(a * w * 0.45, b * d * 0.45))));
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        const [px, pz] = at(a * w * 0.45, b * d * 0.45);
        const gy = floorAt(px, pz);
        const h = fy + 2.7 - gy + 0.3;
        box(0.2, h, 0.2, px, gy - 0.3 + h * 0.5, pz, ctx.mats.wood, rot);
      }
    }
    box(w + 0.6, 0.14, d + 0.8, x, fy + 2.75, z, ctx.mats.awning, rot);
    const [cx, cz] = at(0, d * 0.28);
    const cg = floorAt(cx, cz);
    box(w * 0.8, fy + 1.0 - cg + 0.4, 0.8, cx, (fy + 1.0 + cg - 0.4) * 0.5, cz, ctx.mats.ashlar, rot);
    const [jx, jz] = at(-w * 0.3, -d * 0.1);
    jar(jx, floorAt(jx, jz), jz);
  };
  return { box, cyl, dryWall, minGround, jar, stall };
}

export interface PlazaWallRecord {
  x: number;
  z: number;
  len: number;
  rot: number;
  baseY: number;
  topY: number;
}
export interface PlazaRecord {
  pad: HerodPlazaPad;
  floorY: number;
  walls: PlazaWallRecord[];
  trees: Array<{ x: number; z: number; groundY: number }>;
}

/** Paved royal forecourt and upper market, each enclosed on all four sides with gateways. */
export function addHerodPlazas(ctx: HerodDetailContext): PlazaRecord[] {
  const { box, cyl, jar, stall } = makeKit(ctx);
  const { mats } = ctx;
  const WALL_H = 1.65;
  const WALL_T = 1.15;

  const buildShell = (pad: HerodPlazaPad, gates: Record<'n' | 's' | 'e' | 'w', { at: number; half: number } | null>): PlazaRecord => {
    const floorY = plazaFloorY(pad);
    const rec: PlazaRecord = { pad, floorY, walls: [], trees: [] };
    let low = pad.groundY;
    for (const sx of [-0.5, 0, 0.5]) {
      for (const sz of [-0.5, 0, 0.5]) low = Math.min(low, getTerrainHeight(...padToWorld(pad, pad.w * sx, pad.d * sz)));
    }
    const bot = low - 3;
    box(pad.w, floorY - bot, pad.d, pad.x, (floorY + bot) * 0.5, pad.z, mats.courtyard, pad.rot);
    // Both the offset along the edge and the offset to the edge go through the pad rotation.
    const run = (side: 'n' | 's' | 'e' | 'w', from: number, to: number) => {
      const len = to - from;
      if (len < 0.5) return;
      const mid = (from + to) * 0.5;
      const alongX = side === 'n' || side === 's';
      const edge = (alongX ? pad.d : pad.w) * 0.5 - WALL_T * 0.5;
      const sign = side === 'n' || side === 'w' ? -1 : 1;
      const [wx, wz] = alongX ? padToWorld(pad, mid, sign * edge) : padToWorld(pad, sign * edge, mid);
      box(alongX ? len : WALL_T, WALL_H + 0.5, alongX ? WALL_T : len, wx, floorY - 0.5 + (WALL_H + 0.5) * 0.5, wz, mats.ashlar, pad.rot);
      box(alongX ? len : WALL_T + 0.3, 0.22, alongX ? WALL_T + 0.3 : len, wx, floorY + WALL_H + 0.11, wz, mats.courtyard, pad.rot);
      rec.walls.push({ x: wx, z: wz, len, rot: pad.rot + (alongX ? 0 : Math.PI / 2), baseY: floorY - 0.5, topY: floorY + WALL_H });
    };
    for (const side of ['n', 's', 'e', 'w'] as const) {
      const half = (side === 'n' || side === 's' ? pad.w : pad.d) * 0.5;
      const g = gates[side];
      if (!g) {
        run(side, -half, half);
        continue;
      }
      run(side, -half, g.at - g.half);
      run(side, g.at + g.half, half);
      for (const s of [-1, 1]) {
        const alongX = side === 'n' || side === 's';
        const edge = (alongX ? pad.d : pad.w) * 0.5 - WALL_T * 0.5;
        const sign = side === 'n' || side === 'w' ? -1 : 1;
        const o = g.at + s * g.half;
        const [px, pz] = alongX ? padToWorld(pad, o, sign * edge) : padToWorld(pad, sign * edge, o);
        box(1.7, 3.4, 1.7, px, floorY + 1.4, pz, mats.ashlar, pad.rot);
        box(2.1, 0.35, 2.1, px, floorY + 3.25, pz, mats.marble, pad.rot);
      }
    }
    return rec;
  };
  const planter = (rec: PlazaRecord, lx: number, lz: number, w: number, d: number, trees: Array<[number, number, 'olive' | 'cypress', number]>) => {
    const { pad, floorY } = rec;
    const [cx, cz] = padToWorld(pad, lx, lz);
    box(w, PLANTER_SOIL_M + 0.3, d, cx, floorY + (PLANTER_SOIL_M - 0.3) * 0.5, cz, mats.earth, pad.rot, false);
    for (const s of [-1, 1]) {
      const [nx, nz] = padToWorld(pad, lx, lz + s * (d * 0.5));
      box(w + 0.6, 1.0, 0.5, nx, floorY + 0.25, nz, mats.ashlar, pad.rot);
      const [ex, ez] = padToWorld(pad, lx + s * (w * 0.5), lz);
      box(0.5, 1.0, d, ex, floorY + 0.25, ez, mats.ashlar, pad.rot);
    }
    for (const [tx, tz, kind, sc] of trees) {
      const [wx, wz] = padToWorld(pad, lx + tx, lz + tz);
      (kind === 'olive' ? ctx.olives : ctx.cypresses).push([wx, wz, sc]);
      rec.trees.push({ x: wx, z: wz, groundY: getHerodTreeGroundY(wx, wz) });
    }
  };

  // --- Royal forecourt: processional axis from the city gate (E) to the palace portal (W)
  const fc = HEROD_FORECOURT;
  const portalAt = HEROD_PALACE_PORTAL.z - fc.z;
  const court = buildShell(fc, {
    n: null,
    s: { at: 8, half: 4 },
    e: { at: 0, half: 5.5 },
    w: { at: portalAt, half: HEROD_PALACE_PORTAL.halfWidthM },
  });
  const fy = court.floorY;
  for (const [bx, bz, d] of [[-14, -27, 20], [14, -27, 20], [14, 28, 20]] as const) {
    planter(court, bx, bz, 15, d, [
      [-5.6, -d * 0.36, 'cypress', 1.05], [5.6, -d * 0.36, 'cypress', 1.0],
      [-5.6, d * 0.36, 'cypress', 1.0], [5.6, d * 0.36, 'cypress', 1.05],
      [0, -2.6, 'olive', 0.95], [0.4, 4.2, 'olive', 0.88],
    ]);
  }
  // Governor's raised judgement platform on the Stone Pavement (John 19:13)
  const [bmx, bmz] = padToWorld(fc, -20, 0);
  for (let s = 0; s < 4; s += 1) {
    box(9 + (3 - s) * 1.3, 0.38, 12 + (3 - s) * 1.3, bmx, fy + 0.19 + s * 0.38, bmz, s % 2 ? mats.courtyard : mats.marble, fc.rot);
  }
  box(1.5, 2.1, 1.7, bmx - 2.6, fy + 1.52 + 1.05, bmz, mats.marble, fc.rot);
  box(0.4, 3.0, 1.7, bmx - 3.4, fy + 1.52 + 1.5, bmz, mats.marble, fc.rot);
  // Darker paving bands make the axis readable from the overview
  for (const lz of [-7.2, 7.2]) {
    const [px, pz] = padToWorld(fc, 9, lz);
    box(42, 0.08, 0.9, px, fy + 0.03, pz, mats.ashlar, fc.rot, false);
  }
  for (const lz of [-3.5, 3.5]) {
    const [px, pz] = padToWorld(fc, fc.w * 0.5 - 4, lz * 1.9);
    box(2.2, 2.0, 2.2, px, fy + 1.0, pz, mats.ashlar, fc.rot);
    cyl(0.9, 0.55, 0.9, 10, px, fy + 2.4, pz, mats.marble);
  }

  // --- Upper market: stalls around a public cistern
  const mk = HEROD_MARKET;
  const market = buildShell(mk, {
    n: { at: 0, half: 3 }, s: { at: 0, half: 3 }, e: { at: 0, half: 3.6 }, w: { at: 0, half: 3.6 },
  });
  const my = market.floorY;
  const mktFloor = () => my;
  for (const [lx, lz, r] of [[-8, -11, 0], [8, -11, 0], [-8, 11, Math.PI], [8, 11, Math.PI], [-11.2, -5.8, Math.PI / 2], [11.2, 5.8, -Math.PI / 2]] as const) {
    const [x, z] = padToWorld(mk, lx, lz);
    stall(x, z, mk.rot + r, mktFloor);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) planter(market, sx * 12.2, sz * 12.2, 2.6, 2.6, [[0, 0, 'olive', 0.74]]);
  }
  const [wx, wz] = [mk.x, mk.z];
  cyl(2.3, 2.5, 1.0, 14, wx, my + 0.5, wz, mats.ashlar);
  cyl(1.6, 1.6, 0.06, 14, wx, my + 1.02, wz, mats.dark, false);
  for (const s of [-1, 1]) box(0.3, 2.8, 0.3, ...boxAt(mk, s * 2.3, 0, my + 1.4), mats.wood, mk.rot);
  box(5.0, 0.28, 0.3, wx, my + 2.9, wz, mats.wood, mk.rot);
  for (const [lx, lz] of [[3.4, 1.2], [3.7, -0.4], [-3.5, 1.5]] as const) {
    const [x, z] = padToWorld(mk, lx, lz);
    jar(x, my, z, 1.15);
  }
  return [court, market];
}

function boxAt(p: HerodPlazaPad, lx: number, lz: number, y: number): [number, number, number] {
  const [x, z] = padToWorld(p, lx, lz);
  return [x, y, z];
}

/**
 * Herod's Palace: crenellated precinct wall, windowed wings with pilasters, grand double stair
 * between the two terraces, garden colonnade, and the three named towers (Josephus, War 5.161-181).
 */
export function addHerodPalaceDetails(
  ctx: HerodDetailContext,
  northTop: number,
  southTop: number,
  pushColumn: (x: number, y: number, z: number, h: number, r?: number, rot?: number) => void,
): void {
  const { box } = makeKit(ctx);
  const { mats } = ctx;
  const cx = HEROD_PALACE_CENTER_X;
  const north = northTop + 1.2;
  const south = southTop + 1.2;

  const merlons = (x0: number, z0: number, x1: number, z1: number, y: number, pitch = 3.4, t = 1.5) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(2, Math.round(len / pitch));
    const rot = -Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i < n; i += 1) {
      const k = (i + 0.5) / n;
      box((len / n) * 0.56, 1.5, t, x0 + (x1 - x0) * k, y + 0.75, z0 + (z1 - z0) * k, mats.ashlar, rot);
    }
  };
  const curtain = (x0: number, z0: number, x1: number, z1: number, y: number, h = 4.6) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const rot = -Math.atan2(z1 - z0, x1 - x0);
    box(len, h + 1, 1.5, (x0 + x1) * 0.5, y + h * 0.5 - 0.5, (z0 + z1) * 0.5, mats.ashlar, rot);
    merlons(x0, z0, x1, z1, y + h);
  };
  const W = cx - 53;
  const E = cx + 53;
  curtain(W, 216, W, 334, north);
  curtain(E, 240, E, 334, north);
  curtain(W, 336, W, 459, south);
  curtain(W, 459, E, 459, south);
  curtain(E, 336, E, HEROD_PALACE_PORTAL.z - HEROD_PALACE_PORTAL.halfWidthM, south);
  curtain(E, HEROD_PALACE_PORTAL.z + HEROD_PALACE_PORTAL.halfWidthM, E, 459, south);
  // Portal towers and lintel where forecourt paving meets the palace terrace
  for (const s of [-1, 1]) {
    const z = HEROD_PALACE_PORTAL.z + s * (HEROD_PALACE_PORTAL.halfWidthM + 1.6);
    box(5, 12, 4.6, E - 0.5, south + 5, z, mats.ashlar);
    box(5.6, 0.9, 5.2, E - 0.5, south + 11.3, z, mats.marble);
  }
  box(3.6, 2.6, HEROD_PALACE_PORTAL.halfWidthM * 2, E - 0.5, south + 9.0, HEROD_PALACE_PORTAL.z, mats.marble);

  // Buttress rhythm on the exposed foundation terraces
  for (let z = 222; z <= 455; z += 17) {
    const top = z < 335 ? northTop : southTop;
    box(1.6, 30, 3.2, cx - 54.6, top - 15, z, mats.ashlar);
    if (Math.abs(z - HEROD_PALACE_PORTAL.z) > 12) box(1.6, 30, 3.2, cx + 54.4, top - 15, z, mats.ashlar);
  }

  // Grand double stair hugging the 18 m retaining wall
  const steps = 40;
  const rise = (north - south) / steps;
  for (const s of [-1, 1]) {
    for (let i = 0; i < steps; i += 1) {
      const top = north - (i + 1) * rise;
      if (top - south < 0.05) continue;
      box(0.86, top - south, 5.4, cx + s * (5 + (i + 0.5) * 0.84), south + (top - south) * 0.5, 337.9, i % 2 ? mats.courtyard : mats.marble);
    }
  }
  box(10.2, north - south, 5.4, cx, south + (north - south) * 0.5, 337.9, mats.ashlar);

  // Wings: two window storeys framed by pilasters on all four sides
  const wing = (z: number, w: number, d: number, h: number, y: number) => {
    const face = (x: number, fz: number, len: number, rot: number) => {
      const bays = Math.round(len / 8.5);
      for (let b = 0; b <= bays; b += 1) {
        const o = -len * 0.5 + (len * b) / bays;
        const ox = Math.cos(rot) * o;
        const oz = -Math.sin(rot) * o;
        box(1.3, h, 0.7, x + ox, y + h * 0.5, fz + oz, mats.marble, rot);
        if (b === bays) continue;
        const m = o + len / bays / 2;
        for (const [wy, wh] of [[h * 0.27, 4.6], [h * 0.7, 3.4]] as const) {
          const px = x + Math.cos(rot) * m;
          const pz = fz - Math.sin(rot) * m;
          box(2.3, wh, 0.36, px, y + wy, pz, mats.dark, rot, false);
          box(3.0, 0.45, 0.7, px, y + wy + wh * 0.5 + 0.3, pz, mats.ashlar, rot);
        }
      }
    };
    face(cx, z + d * 0.5, w, 0);
    face(cx, z - d * 0.5, w, 0);
    face(cx - w * 0.5, z, d, Math.PI / 2);
    face(cx + w * 0.5, z, d, Math.PI / 2);
    box(w + 1.6, 0.9, d + 1.6, cx, y + h * 0.5, z, mats.ashlar);
  };
  wing(294, 88, 34, 21.4, north);
  wing(422, 86, 32, 19.4, south);

  // Peristyle around the reflecting pool
  for (let z = 350; z <= 394; z += 11) {
    for (const s of [-1, 1]) pushColumn(cx + s * 33, south, z, 9, 0.7, 0);
  }
  for (const s of [-1, 1]) {
    box(5, 0.9, 50, cx + s * 33, south + 9.3, 372, mats.ashlar);
    box(5.8, 0.7, 51, cx + s * 33, south + 10.1, 372, mats.terracotta);
  }

  // Towers: string courses, slit windows, battlements; upper chambers on Phasael and Mariamne
  const towers: Array<[number, number, number, number]> = [
    [cx - 41, 16, 42, 0],
    [cx, 18, 52, 11],
    [cx + 41, 14, 36, 8],
  ];
  for (const [tx, tw, th, chamber] of towers) {
    const top = northTop + th;
    for (const k of [0.36, 0.7]) box(tw + 0.9, 0.9, tw + 0.9, tx, northTop + th * k, 228, mats.marble);
    for (const k of [0.5, 0.82]) {
      for (const o of [-tw * 0.22, tw * 0.22]) {
        for (const s of [-1, 1]) {
          box(1.2, 3.0, 0.4, tx + o, northTop + th * k, 228 + s * tw * 0.5, mats.dark, 0, false);
          box(0.4, 3.0, 1.2, tx + s * tw * 0.5, northTop + th * k, 228 + o, mats.dark, 0, false);
        }
      }
    }
    const r = tw * 0.5 + 0.4;
    for (const s of [-1, 1]) {
      merlons(tx - r, 228 + s * r, tx + r, 228 + s * r, top + 2.6, 3.4, 1.2);
      merlons(tx + s * r, 228 - r, tx + s * r, 228 + r, top + 2.6, 3.4, 1.2);
    }
    if (chamber > 0) {
      const u = tw * 0.62;
      box(u, chamber, u, tx, top + 2.6 + chamber * 0.5, 228, mats.ashlar);
      box(u + 1, 0.9, u + 1, tx, top + 2.6 + chamber + 0.3, 228, mats.marble);
      for (const s of [-1, 1]) {
        box(1.6, chamber * 0.5, 0.4, tx, top + 2.6 + chamber * 0.5, 228 + s * u * 0.5, mats.dark, 0, false);
        box(0.4, chamber * 0.5, 1.6, tx + s * u * 0.5, top + 2.6 + chamber * 0.5, 228, mats.dark, 0, false);
      }
      const q = u * 0.5 + 0.2;
      for (const s of [-1, 1]) {
        merlons(tx - q, 228 + s * q, tx + q, 228 + s * q, top + 3.3 + chamber, 2.8, 0.9);
        merlons(tx + s * q, 228 - q, tx + s * q, 228 + q, top + 3.3 + chamber, 2.8, 0.9);
      }
    }
  }
}

/** Small shops backed against the western retaining wall, facing the Herodian street. */
export function addWesternWallShops(ctx: HerodDetailContext): void {
  const { box } = makeKit(ctx);
  const { mats } = ctx;
  for (let lz = -190; lz <= 150; lz += 8.4) {
    const pts = ([[-149.5, -3.4], [-149.5, 3.4], [-142, -3.4], [-142, 3.4]] as const).map(([lx, o]) => {
      const [x, , z] = templeMountToWorld(lx, 0, lz + o);
      return getTerrainHeight(x, z);
    });
    const bot = Math.min(...pts) - 1.5;
    const floor = Math.max(...pts) + 0.3;
    const at = (lx: number): Pt => {
      const [x, , z] = templeMountToWorld(lx, 0, lz);
      return [x, z];
    };
    const [x, z] = at(-145.4);
    box(6.6, floor + 3.7 - bot, 7.2, x, (floor + 3.7 + bot) * 0.5, z, mats.ashlar, TEMPLE_MOUNT_SKEW_RAD);
    const [dx, dz] = at(-148.75);
    box(0.24, 2.6, 3.4, dx, floor + 1.3, dz, mats.dark, TEMPLE_MOUNT_SKEW_RAD, false);
    const [ax, az] = at(-149.7);
    if (Math.round(lz / 8.4) % 3 !== 0) box(2.2, 0.14, 5.2, ax, floor + 3.0, az, mats.awning, TEMPLE_MOUNT_SKEW_RAD);
  }
}

export interface CityPocket {
  x: number;
  z: number;
  r: number;
  use: 'royal-garden' | 'villa-garden' | 'cistern-court' | 'olive-terrace' | 'work-yard';
}

export interface PocketFillOptions {
  wallPoly: ReadonlyArray<Pt>;
  wallPath: ReadonlyArray<Pt>;
  houses: ReadonlyArray<PlacedHouseRecord>;
  streets: ReadonlyArray<{ path: ReadonlyArray<Pt>; halfWidthM: number }>;
  isReserved: (x: number, z: number) => boolean;
  maxTrees: number;
}

/**
 * Finds every open pocket left inside the walls (distance transform over a 3 m raster) and gives
 * it a first-century use, so no unexplained bare lot remains.
 */
export function fillCityPockets(ctx: HerodDetailContext, opts: PocketFillOptions): CityPocket[] {
  const { box, cyl, dryWall, minGround, jar, stall } = makeKit(ctx);
  const { mats, rng } = ctx;
  const STEP = 3;
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const [x, z] of opts.wallPoly) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  const W = Math.ceil((x1 - x0) / STEP) + 1;
  const H = Math.ceil((z1 - z0) / STEP) + 1;
  const dist = new Float32Array(W * H).fill(1e6);
  const mark = (x: number, z: number) => {
    const i = Math.round((x - x0) / STEP);
    const j = Math.round((z - z0) / STEP);
    if (i >= 0 && j >= 0 && i < W && j < H) dist[j * W + i] = 0;
  };
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < W; i += 1) {
      const x = x0 + i * STEP;
      const z = z0 + j * STEP;
      if (!isPointInsidePolygon(x, z, opts.wallPoly) || minDistToPolyline(x, z, opts.wallPath) < 5 || opts.isReserved(x, z)) {
        dist[j * W + i] = 0;
      }
    }
  }
  for (const h of opts.houses) {
    for (let a = -h.w * 0.5; a <= h.w * 0.5 + 0.01; a += h.w / 6) {
      for (let b = -h.d * 0.5; b <= h.d * 0.5 + 0.01; b += h.d / 5) mark(...padToWorld(h, a, b));
    }
  }
  for (const s of opts.streets) {
    for (let k = 0; k < s.path.length - 1; k += 1) {
      const [ax, az] = s.path[k];
      const [bx, bz] = s.path[k + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / Math.max(len, 1e-3);
      const nz = (bx - ax) / Math.max(len, 1e-3);
      for (let t = 0; t <= len; t += 1.5) {
        for (let o = -s.halfWidthM; o <= s.halfWidthM; o += s.halfWidthM / 2) {
          mark(ax + ((bx - ax) * t) / len + nx * o, az + ((bz - az) * t) / len + nz * o);
        }
      }
    }
  }
  const D = STEP * Math.SQRT2;
  const relax = (k: number, v: number) => {
    if (v < dist[k]) dist[k] = v;
  };
  for (let j = 1; j < H; j += 1) {
    for (let i = 1; i < W - 1; i += 1) {
      const k = j * W + i;
      relax(k, dist[k - 1] + STEP);
      relax(k, dist[k - W] + STEP);
      relax(k, dist[k - W - 1] + D);
      relax(k, dist[k - W + 1] + D);
    }
  }
  for (let j = H - 2; j >= 0; j -= 1) {
    for (let i = W - 2; i >= 1; i -= 1) {
      const k = j * W + i;
      relax(k, dist[k + 1] + STEP);
      relax(k, dist[k + W] + STEP);
      relax(k, dist[k + W + 1] + D);
      relax(k, dist[k + W - 1] + D);
    }
  }

  const pockets: CityPocket[] = [];
  const R_MAX = 15;
  for (const limit of [R_MAX, 12.5, 10.5, 9, 7.5, 6.3, 5.4]) {
    for (let j = 1; j < H - 1; j += 1) {
      for (let i = 1; i < W - 1; i += 1) {
        const base = dist[j * W + i];
        if (base < limit) continue;
        const x = x0 + i * STEP;
        const z = z0 + j * STEP;
        let r = Math.min(base, R_MAX);
        for (const p of pockets) {
          r = Math.min(r, Math.hypot(p.x - x, p.z - z) - p.r);
          if (r < limit) break;
        }
        if (r < limit) continue;
        const royal = x < -455 && z > 150 && z < 480;
        const steep = Math.abs(getTerrainHeight(x + 7, z) - getTerrainHeight(x - 7, z)) + Math.abs(getTerrainHeight(x, z + 7) - getTerrainHeight(x, z - 7)) > 4.6;
        const use: CityPocket['use'] = royal
          ? 'royal-garden'
          : steep || (x > 20 && z > 480)
            ? 'olive-terrace'
            : x < -235 && z > 200
              ? 'villa-garden'
              : pockets.length % 2 ? 'cistern-court' : 'work-yard';
        pockets.push({ x, z, r, use });
      }
    }
  }

  // Gardens draw on the tree allowance first, then the largest remaining pockets
  const rank = (p: CityPocket) => (p.use === 'royal-garden' ? 0 : p.use === 'villa-garden' ? 1 : 2);
  pockets.sort((a, b) => rank(a) - rank(b) || b.r - a.r);
  let trees = 0;
  const tree = (kind: 'olive' | 'cypress', x: number, z: number, s: number) => {
    if (trees >= opts.maxTrees) return;
    trees += 1;
    (kind === 'olive' ? ctx.olives : ctx.cypresses).push([x, z, s]);
  };
  pockets.forEach((p, idx) => {
    const rot = p.use === 'royal-garden' ? 0 : TEMPLE_MOUNT_SKEW_RAD;
    const frame = { x: p.x, z: p.z, rot };
    const at = (lx: number, lz: number) => padToWorld(frame, lx, lz);
    const h = p.r * 0.72;
    if (p.use === 'olive-terrace') {
      // Two retaining walls along the contour hold a planted strip
      const gx = getTerrainHeight(p.x + 3, p.z) - getTerrainHeight(p.x - 3, p.z);
      const gz = getTerrainHeight(p.x, p.z + 3) - getTerrainHeight(p.x, p.z - 3);
      const g = Math.hypot(gx, gz);
      const [ux, uz] = g > 0.05 ? [gx / g, gz / g] : [1, 0];
      for (const off of p.r > 8 ? [-h * 0.55, h * 0.55] : [0]) {
        const n = Math.max(2, Math.round((p.r * 1.7) / 8));
        for (let s = 0; s < n; s += 1) {
          const a = -p.r * 0.85 + (p.r * 1.7 * s) / n;
          const b = a + (p.r * 1.7) / n;
          dryWall([p.x + ux * off - uz * a, p.z + uz * off + ux * a], [p.x + ux * off - uz * b, p.z + uz * off + ux * b], 0.75);
        }
      }
      for (let t = 0; t < (p.r > 11 ? 3 : p.r > 7 ? 2 : 1); t += 1) {
        const a = (t - 0.5) * p.r * 0.62 + rng() * 1.5;
        tree('olive', p.x - uz * a + ux * h * 0.1, p.z + ux * a + uz * h * 0.1, 0.85 + rng() * 0.3);
      }
      return;
    }
    if (p.use === 'royal-garden') {
      // Low kerbed bed beside the promenade: trees and a clipped gap, never a walled pen
      const b = h * 0.8;
      const c: Pt[] = [[-b, -b], [b, -b], [b, b], [-b, b]];
      for (let s = 0; s < 4; s += 1) dryWall(at(...c[s]), at(...c[(s + 1) % 4]), 0.35, 0.6);
      tree('cypress', ...at(-b * 0.5, -b * 0.45), 0.95 + rng() * 0.2);
      if (p.r > 6.5) tree('olive', ...at(b * 0.45, b * 0.4), 0.9 + rng() * 0.2);
      return;
    }
    // Enclosure: terrain-stepped dry-stone walls with one gateway
    const gateSide = idx % 4;
    const segs = Math.max(1, Math.round((h * 2) / 8));
    const corner: Pt[] = [[-h, -h], [h, -h], [h, h], [-h, h]];
    for (let s = 0; s < 4; s += 1) {
      const a = corner[s];
      const b = corner[(s + 1) % 4];
      for (let k = 0; k < segs; k += 1) {
        let t0 = k / segs;
        const t1 = (k + 1) / segs;
        if (s === gateSide && k === segs - 1) t0 += Math.min(0.5, 2.2 / (h * 2));
        dryWall(
          at(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0),
          at(a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1),
          1.25,
        );
      }
    }
    const cistern = (lx: number, lz: number, r: number) => {
      const [x, z] = at(lx, lz);
      const top = getTerrainHeight(x, z) + 0.95;
      const bot = minGround(x, z, r) - 0.8;
      cyl(r, r * 1.08, top - bot, 12, x, (top + bot) * 0.5, z, mats.ashlar);
      cyl(r * 0.55, r * 0.55, 0.1, 10, x, top + 0.04, z, mats.dark, false);
      jar(x + r + 0.7, getTerrainHeight(x + r + 0.7, z), z);
    };
    if (p.use === 'villa-garden') {
      // Cross walk of paving between planted quarters
      for (const [w, d] of [[h * 1.8, 1.4], [1.4, h * 1.8]] as const) {
        const n = Math.max(2, Math.round(Math.max(w, d) / 4));
        for (let k = 0; k < n; k += 1) {
          const o = (-0.5 + (k + 0.5) / n) * h * 1.8;
          const [x, z] = w > d ? at(o, 0) : at(0, o);
          const top = Math.max(getTerrainHeight(x, z), getTerrainHeight(x + 1.6, z), getTerrainHeight(x - 1.6, z), getTerrainHeight(x, z + 1.6), getTerrainHeight(x, z - 1.6)) + 0.12;
          box(w > d ? w / n : w, 1.2, w > d ? d : d / n, x, top - 0.6, z, mats.courtyard, rot, false);
        }
      }
      const q = h * 0.55;
      if (p.r > 7) {
        for (const [sx, sz] of [[-1, -1], [1, 1]] as const) tree('cypress', ...at(sx * q, sz * q), 0.85 + rng() * 0.25);
        tree('olive', ...at(q, -q), 0.85 + rng() * 0.2);
      } else tree(idx % 2 ? 'cypress' : 'olive', ...at(q, q), 0.75);
      if (p.r > 9.5) cistern(-q, q, 1.5);
      return;
    }
    if (p.use === 'cistern-court') {
      cistern(-h * 0.35, -h * 0.3, Math.min(1.9, h * 0.34));
      if (p.r > 6.2) tree('olive', ...at(h * 0.45, h * 0.35), 0.8 + rng() * 0.2);
      return;
    }
    const [sx, sz] = at(-h * 0.25, -h * 0.3);
    stall(sx, sz, rot, getTerrainHeight, Math.min(4.6, h * 1.0), Math.min(3.2, h * 0.7));
    const [bx, bz] = at(h * 0.45, h * 0.4);
    const top = getTerrainHeight(bx, bz) + 1.1;
    const bot = minGround(bx, bz, 1.2) - 0.6;
    box(2.2, top - bot, 1.7, bx, (top + bot) * 0.5, bz, mats.ashlar, rot + 0.2);
    jar(bx - 2.2, getTerrainHeight(bx - 2.2, bz), bz, 1.1);
  });
  return pockets;
}

export interface OuterLandscapeOptions {
  wallPoly: ReadonlyArray<Pt>;
  kidronPath: ReadonlyArray<Pt>;
  gethsemane: Pt;
  golgotha: Pt;
  rockGeometry: (rx: number, ry: number, rz: number, seed: number) => THREE.BufferGeometry;
  terraceRuns: number;
  slopeTrees: number;
  ledges: number;
}

/** Farm terraces, olive groves and rock ledges on the slopes that frame every viewpoint. */
export function addOuterLandscape(ctx: HerodDetailContext, o: OuterLandscapeOptions): void {
  const { dryWall } = makeKit(ctx);
  const { rng, batcher, group, mats } = ctx;
  const poly = [...o.wallPoly];
  const clear = (x: number, z: number, pad: number) => {
    if (isPointInsidePolygon(x, z, poly) || minDistToPolyline(x, z, poly) < 13 + pad) return false;
    const [lx, lz] = worldToTempleMount(x, z);
    if (Math.abs(lx) < 158 + pad && lz > -300 - pad && lz < 240 + pad) return false;
    if (Math.hypot(x - o.gethsemane[0], z - o.gethsemane[1]) < 74 + pad) return false;
    if (Math.hypot(x - o.golgotha[0], z - o.golgotha[1]) < 86 + pad) return false;
    if (Math.hypot(x - BETHESDA_CENTER_X, z - BETHESDA_CENTER_Z) < 50 + pad) return false;
    if (Math.hypot(x - KIDRON_TOMBS_X, z - KIDRON_TOMBS_Z) < 32 + pad) return false;
    if (minDistToPolyline(x, z, o.kidronPath) < 3.5 + pad) return false;
    return Math.abs(x - getKidronCenterX(z)) > 12 + pad;
  };
  const gradient = (x: number, z: number): [number, number, number] => {
    const gx = (getTerrainHeight(x + 4, z) - getTerrainHeight(x - 4, z)) / 8;
    const gz = (getTerrainHeight(x, z + 4) - getTerrainHeight(x, z - 4)) / 8;
    const m = Math.hypot(gx, gz);
    return m < 1e-4 ? [1, 0, 0] : [gx / m, gz / m, m];
  };
  // Sampling zones follow the camera paths: Kidron and Olives slopes, Bethesda hill, Golgotha road
  const zones: Array<[number, number, number, number, number]> = [
    [BETHESDA_CENTER_X - 105, BETHESDA_CENTER_Z - 90, BETHESDA_CENTER_X + 105, BETHESDA_CENTER_Z + 75, 0.16],
    [158, -250, 250, 260, 0.24],
    [255, -330, 600, 330, 0.28],
    [-150, -560, 190, -290, 0.2],
    [-760, -330, -430, 90, 0.12],
  ];
  const pick = (): Pt => {
    let u = rng();
    for (const [zx0, zz0, zx1, zz1, share] of zones) {
      if (u < share) return [zx0 + rng() * (zx1 - zx0), zz0 + rng() * (zz1 - zz0)];
      u -= share;
    }
    return [zones[0][0], zones[0][1]];
  };
  const starts: Pt[] = [];
  for (let tries = 0; tries < o.terraceRuns * 14 && starts.length < o.terraceRuns; tries += 1) {
    const s = pick();
    const [, , m] = gradient(...s);
    if (m < 0.06 || m > 1.9 || !clear(s[0], s[1], 2)) continue;
    if (starts.some((q) => Math.hypot(q[0] - s[0], (q[1] - s[1]) * 0.55) < 15)) continue;
    starts.push(s);
    const pieces = 5 + Math.floor(rng() * 7);
    let [x, z] = s;
    for (let k = 0; k < pieces; k += 1) {
      const [gx, gz] = gradient(x, z);
      const nx = x - gz * 6.5;
      const nz = z + gx * 6.5;
      if (!clear(nx, nz, 1)) break;
      dryWall([x, z], [nx, nz], 0.95, 1.1, 1.8);
      if (k % 3 === 1 && rng() < 0.7) {
        // Trees stand on the uphill side, where the wall holds soil
        const t: Pt = [x + gx * 5, z + gz * 5];
        if (clear(t[0], t[1], 1)) ctx.olives.push([t[0], t[1], 1.0 + rng() * 0.45]);
      }
      x = nx;
      z = nz;
    }
  }
  // Groves grow in clumps rather than an even sprinkle
  for (let t = 0; t < o.slopeTrees; ) {
    const c = pick();
    const n = 3 + Math.floor(rng() * 5);
    for (let k = 0; k < n && t < o.slopeTrees; k += 1, t += 1) {
      const a = rng() * Math.PI * 2;
      const r = 5 + rng() * 22;
      const x = c[0] + Math.cos(a) * r;
      const z = c[1] + Math.sin(a) * r;
      if (!clear(x, z, 2)) continue;
      if (rng() < 0.13) ctx.cypresses.push([x, z, 1.0 + rng() * 0.45]);
      else ctx.olives.push([x, z, 1.0 + rng() * 0.6]);
    }
  }
  for (let k = 0, tries = 0; k < o.ledges && tries < o.ledges * 20; tries += 1) {
    const [x, z] = pick();
    const [, , m] = gradient(x, z);
    if (m < 0.16 || !clear(x, z, 9)) continue;
    const rx = 5 + rng() * 7;
    const geo = o.rockGeometry(rx, 2.6 + rng() * 2.2, rx * (0.5 + rng() * 0.3), 31 + k * 3.7);
    const low = Math.min(getTerrainHeight(x - rx * 0.6, z), getTerrainHeight(x + rx * 0.6, z), getTerrainHeight(x, z));
    batcher.add(group, geo, x, low + 0.5, z, mats.rock, rng() * Math.PI);
    k += 1;
  }
}
