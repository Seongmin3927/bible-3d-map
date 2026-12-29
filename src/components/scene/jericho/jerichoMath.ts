export const JERICHO_HALF_EXTENT = 640;
export const JERICHO_TERRAIN_EXTENT = JERICHO_HALF_EXTENT * 2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Tell es-Sultan (ancient Jericho oasis mound in the Jordan Valley, ~-250m elevation).
 *  - Oval tell mound rising ~22m above surrounding oasis plain
 *  - Spring pool directly east (later known as "엘리사의 샘")
 */
export function getJerichoHeight(x: number, z: number): number {
  // Elliptical tell mound centered at (0, 0)
  const tellDist = Math.hypot(x / 72, z / 102);
  const tellCore = 1 - smoothstep(0.68, 1.48, tellDist);
  const tellFlat = 1 - smoothstep(0.0, 0.72, tellDist);

  // Subtle barren Judean desert cliffs on far west (x < -300)
  const westCliff = smoothstep(-240, -480, x) * 145;
  const roll = Math.sin(x * 0.014) * Math.cos(z * 0.012) * 3.5;

  let h = 4 + westCliff + tellCore * 22 + roll * (1 - tellFlat * 0.9);
  h = h * (1 - tellFlat * 0.9) + 26 * (tellFlat * 0.9);

  // Carve visible spring basin directly east (later known as "엘리사의 샘")
  const springDist = Math.hypot(x - 135, z - 18);
  const basinMask = 1 - smoothstep(14, 26, springDist);
  h = h * (1 - basinMask) + 2.8 * basinMask;
  return h;
}

const RAHAB_X = -51;
const RAHAB_Z = -62;

export const JERICHO_LANDMARKS = {
  tellTop: [0, 26, 0] as [number, number, number],
  spring: [135, 4.5, 18] as [number, number, number],
  rahabHouse: [RAHAB_X, getJerichoHeight(RAHAB_X, RAHAB_Z), RAHAB_Z] as [number, number, number],
};
