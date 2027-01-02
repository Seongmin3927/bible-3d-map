import { fbm2D } from '../shared/sharedRocks';

export const JERICHO_HALF_EXTENT = 680;

/** Tell es-Sultan: about 330 by 160 m, long axis north-south (-Z is north). */
export const TELL_RX = 80;
export const TELL_RZ = 165;
export const PLAIN_Y = 4;
/** Ground behind the lower stone revetment, and the crest carrying the upper wall. */
export const LOWER_FILL_Y = 8.6;
export const CREST_Y = 24;
/** Half-angle of the northern sector where houses stood between the two walls. */
export const NORTH_SECTOR = 0.6;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

const outline = (a: number) => 1 + 0.03 * Math.sin(a * 3 + 1) + 0.018 * Math.sin(a * 5 + 2);

/** Point on the mound at ring parameter `d` (1 = foot of the revetment), pushed `out` metres outward. */
export function tellPoint(a: number, d: number, out = 0): [number, number] {
  const k = outline(a) * d;
  const [x, z] = [Math.cos(a) * TELL_RX * k, Math.sin(a) * TELL_RZ * k];
  const [nx, nz] = [Math.cos(a) / TELL_RX, Math.sin(a) / TELL_RZ];
  const n = Math.hypot(nx, nz);
  return [x + (nx / n) * out, z + (nz / n) * out];
}

export function tellCoords(x: number, z: number): { a: number; d: number } {
  const a = Math.atan2(z / TELL_RZ, x / TELL_RX);
  return { a, d: Math.hypot(x / TELL_RX, z / TELL_RZ) / outline(a) };
}

/** Oasis plain, falling gently east toward the Jordan; the scarp of the hill country rises in the west. */
function plain(x: number, z: number): number {
  const fall = -0.012 * Math.max(0, x - 90);
  const far = smoothstep(300, 520, Math.hypot(x, z * 0.8));
  const roll = Math.sin(x * 0.019) * Math.cos(z * 0.016) * (0.12 + far * 1.6);
  let h = PLAIN_Y + fall + roll;
  const edge = -285 + Math.sin(z * 0.011) * 32 + Math.sin(z * 0.031 + 1) * 14 + fbm2D(x * 0.02, z * 0.02, 3) * 30;
  const scarp = smoothstep(edge, edge - 150, x);
  if (scarp > 0) {
    const gully = Math.abs(Math.sin(z * 0.024 + fbm2D(x * 0.012, z * 0.012, 3) * 3));
    h += scarp * (88 + 60 * smoothstep(edge - 60, edge - 330, x)) * (0.62 + 0.38 * gully) + scarp * fbm2D(x * 0.03, z * 0.03, 4) * 16;
  }
  return h;
}

/**
 * Cross-section of the mound: plain, fill held by the stone revetment, plastered embankment, crest.
 * In the north the slope is stepped into two house terraces; in the south a causeway climbs to the gates.
 */
export function getJerichoHeight(x: number, z: number): number {
  const base = plain(x, z);
  const { a, d } = tellCoords(x, z);
  if (d > 1.14) return base;
  const crest = CREST_Y + 2 * (1 - smoothstep(0, 0.74, d));
  const slope = d <= 0.74 ? crest : lerp(CREST_Y, LOWER_FILL_Y, (d - 0.74) / 0.245);
  const stepped =
    d <= 0.74 ? crest : lerp(CREST_Y, 16, (d - 0.745) / 0.05) - (16 - LOWER_FILL_Y) * smoothstep(0.868, 0.892, d);
  const north = 1 - smoothstep(NORTH_SECTOR - 0.12, NORTH_SECTOR + 0.04, Math.abs(a + Math.PI / 2));
  let h = slope + (stepped - slope) * north;
  h += (base - h) * smoothstep(0.985, 1.008, d);
  if (z > 0) {
    const ramp = 1 - smoothstep(5, 9, Math.abs(x));
    const up = d > 1 ? lerp(LOWER_FILL_Y, base, (d - 1) / 0.12) : lerp(CREST_Y, LOWER_FILL_Y, (d - 0.74) / 0.26);
    if (d > 0.74) h += (up - h) * ramp;
  }
  return h;
}

/** Foot of the mound on the east: Ain es-Sultan. */
export const SPRING = { x: 120, z: 18, r: 11, level: 4.3 } as const;
/** Main canals; water runs in banked channels a little above the falling plain. */
export const CANALS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  [[131, 18], [150, 22], [186, 30], [232, 24], [300, 36], [380, 40]],
  [[150, 22], [164, 60], [190, 112], [236, 156], [310, 190]],
  [[150, 22], [168, -24], [196, -78], [250, -124], [320, -150]],
];
export const canalLevel = (x: number) => PLAIN_Y + 0.34 - 0.012 * Math.max(0, x - 90);

const RAHAB_A = -Math.PI / 2 - 0.2;
const rahab = tellPoint(RAHAB_A, 1, -4.5);

export const JERICHO_LANDMARKS = {
  tellTop: [0, 26, 0] as [number, number, number],
  spring: [SPRING.x, SPRING.level, SPRING.z] as [number, number, number],
  rahabHouse: [rahab[0], LOWER_FILL_Y, rahab[1]] as [number, number, number],
  gate: [tellPoint(Math.PI / 2, 1)[0], LOWER_FILL_Y, tellPoint(Math.PI / 2, 1)[1]] as [number, number, number],
  camp: [405, 1, -95] as [number, number, number],
};
export const RAHAB_ANGLE = RAHAB_A;
