export const BETHLEHEM_HALF_EXTENT = 640;
export const BETHLEHEM_TERRAIN_EXTENT = BETHLEHEM_HALF_EXTENT * 2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Natural ridge + Shepherds' Field surface before the house courtyard is levelled into it. */
function getNaturalHeight(x: number, z: number): number {
  const ridgeDx = (x + 85) / 170;
  const ridgeDz = z / 220;
  const ridge = Math.exp(-(ridgeDx * ridgeDx + ridgeDz * ridgeDz)) * 78;
  const roll = Math.sin(x * 0.015) * Math.cos(z * 0.013) * 8;
  // Gentle slope descending east toward the flat Shepherds' Field pasture
  const fieldFlat = (1 - smoothstep(45, 95, Math.hypot(x - 155, z - 35))) * 0.9;
  return (14 + ridge + roll) * (1 - fieldFlat) + 18 * fieldFlat;
}

/**
 * Rock-cut animal stall under a village house (`traditional`): the mouth opens +X (east) onto the
 * courtyard at `mouthX`, and the vault runs `depthM` toward -X. Floor sits at `floorY`.
 *
 * Luke 2:7 names a manger and a *katalyma* (the "guest room" of Luke 22:11; a commercial inn is
 * *pandocheion*, Luke 10:34) but no stable and no cave. The cave comes from 2nd-century tradition
 * (Justin, Dialogue 78; Protevangelium of James). Judean homes kept animals in a lower room, often
 * a cave in the rock, so the stall belongs to a house with a guest room, not to a lone grotto.
 */
export const BETHLEHEM_CAVE = {
  mouthX: -22,
  z: 18,
  floorY: getNaturalHeight(-14, 18),
  depthM: 10,
  halfWidthM: 3.7,
  heightM: 5.6,
} as const;

/** 1 inside [x0, x1] × (cave z ± halfZ), easing to 0 over `blend` metres outside it. */
function levelledRect(x: number, z: number, x0: number, x1: number, halfZ: number, blend: number): number {
  const dx = Math.max(0, x0 - x, x - x1);
  const dz = Math.max(0, Math.abs(z - BETHLEHEM_CAVE.z) - halfZ);
  return 1 - smoothstep(0, blend, Math.hypot(dx, dz));
}

/** How far below the grotto floor the levelled terrain sits, so terrain never pokes through it. */
const CAVE_CARVE_BELOW_FLOOR_M = 0.25;

/**
 * BC 6–4 Bethlehem limestone ridge village descending east to Shepherds' Field.
 * The stall and the house courtyard are levelled into the slope.
 */
export function getBethlehemHeight(x: number, z: number): number {
  const h = getNaturalHeight(x, z);
  // Courtyard: wide, soft edges. Stall: tight edges, so no hollow opens behind or beside the house.
  const level = Math.max(
    levelledRect(x, z, -24, -2, 9, 7),
    levelledRect(x, z, -34, -22, 5.2, 4),
  );
  if (level === 0) return h;
  return h * (1 - level) + (BETHLEHEM_CAVE.floorY - CAVE_CARVE_BELOW_FLOOR_M) * level;
}

export const BETHLEHEM_LANDMARKS = {
  villageCenter: [-78, getBethlehemHeight(-78, 0), 0] as [number, number, number],
  caveManger: [-26, BETHLEHEM_CAVE.floorY, BETHLEHEM_CAVE.z] as [number, number, number],
  shepherdsField: [155, 18, 35] as [number, number, number],
};

/** East-west ridge road centreline. */
export function getBethlehemLaneZ(x: number): number {
  return Math.sin(x * 0.018) * 14 + 6;
}

/** Organic village edge: lot clearance and ground mask only. The village had no city wall, so none is drawn. */
export const BETHLEHEM_VILLAGE_POLY: ReadonlyArray<[number, number]> = [
  [-212, -10], [-198, -88], [-150, -130], [-90, -138], [-42, -112], [-18, -66],
  [-6, -16], [-6, 44], [-34, 84], [-62, 112], [-118, 134], [-176, 118], [-212, 62], [-212, -10],
];

export const BETHLEHEM_VILLAGE_BOUNDS = { minX: -212, maxX: -6, minZ: -138, maxZ: 134 };

/** Paved ridge road plus the two halves of the north-south lane that meet it at x ≈ -99. */
export const BETHLEHEM_STREETS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  Array.from({ length: 13 }, (_, i): [number, number] => {
    const x = -204 + i * 14;
    return [x, getBethlehemLaneZ(x)];
  }),
  [[-114, -122], [-106, -84], [-101, -46], [-99, -13.4]],
  [[-98.5, -3.6], [-103, 36], [-111, 78], [-122, 120]],
];

/** Worn earth footpaths outside the paved village: road → courtyard of the manger house → Shepherds' Field. */
export const BETHLEHEM_FOOTPATHS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  [[-36, getBethlehemLaneZ(-36)], [-24, -5], [-11, -2], [-6.8, 12]],
  [[-11, -2], [8, -10], [34, -14], [62, -2], [96, 16], [128, 30]],
];

export const BETHLEHEM_WELL: [number, number] = [-80, 10];
export const BETHLEHEM_CISTERN: [number, number] = [-150, -34];

/** Shepherds' Field furniture: Migdal Eder watchtower, dry-stone sheepfold, campfire. */
export const BETHLEHEM_FIELD = {
  tower: [184, 12] as [number, number],
  fold: [148, 40] as [number, number],
  foldRx: 19,
  foldRz: 14.5,
  fire: [178, 42] as [number, number],
};

/** House whose lower rock-cut room is the manger stall: guest room above, family wing to the south. */
export const BETHLEHEM_MANGER_HOUSE = {
  guestRoom: { x: -30.2, z: 18, w: 13, d: 13.4, floorAboveStallM: 7 },
  familyWing: { x: -29.4, z: 29.6, w: 12.6, d: 9.6 },
  /** Courtyard outline (min/max), entered from the lane on its north side. */
  court: { minX: -22, maxX: -3.4, minZ: 7.8, maxZ: 27.8 },
} as const;

/** Camera framing shared by the viewer and its line-of-sight tests. */
export const BETHLEHEM_FRAMING: Record<
  'overview' | 'manger' | 'shepherds',
  { camera: [number, number, number]; target: [number, number, number] }
> = {
  overview: { camera: [92, 132, 148], target: [-58, 62, 4] },
  manger: {
    camera: [9, BETHLEHEM_CAVE.floorY + 7.5, 27],
    target: [-24, BETHLEHEM_CAVE.floorY + 3.4, 18.5],
  },
  shepherds: { camera: [216, 38, 100], target: [160, 23, 30] },
};

export const BETHLEHEM_PINS: Record<'manger' | 'shepherds', [number, number, number]> = {
  manger: [BETHLEHEM_CAVE.mouthX + 1.6, BETHLEHEM_CAVE.floorY + 6.6, BETHLEHEM_CAVE.z],
  shepherds: [BETHLEHEM_FIELD.fold[0], 26, BETHLEHEM_FIELD.fold[1]],
};
