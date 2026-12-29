export const SINAI_HALF_EXTENT = 720;
export const SINAI_TERRAIN_EXTENT = SINAI_HALF_EXTENT * 2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Red granite Mount Sinai massif (~700m dramatic visual relief north of the plain)
 * descending onto the flat Er-Raha encampment plain (`traditional` location).
 */
export function getSinaiHeight(x: number, z: number): number {
  // Flat Er-Raha encampment plain centered at (0, 120)
  const plainDist = Math.hypot(x * 0.85, (z - 120) * 1.0);
  const plainMask = 1 - smoothstep(140, 320, plainDist);

  // Towering red granite Mt. Sinai ridge behind (north, z < -120)
  const mtDx = x / 280;
  const mtDz = (z + 320) / 185;
  const mtCore = Math.exp(-(mtDx * mtDx + mtDz * mtDz));
  const peakDetail =
    Math.sin(x * 0.017) * Math.cos(z * 0.014) * 28 +
    Math.sin(x * 0.043 + z * 0.031) * 14 +
    Math.cos(x * 0.08 - z * 0.06) * 6;

  // Flanking granite cliffs framing the plain East & West
  const westWing = Math.exp(-Math.pow((x + 560) / 180, 2)) * 120;
  const eastWing = Math.exp(-Math.pow((x - 560) / 190, 2)) * 135;

  let h = 4 + mtCore * 255 + westWing + eastWing + peakDetail * (1 - plainMask * 0.92);
  // Carve gentle rolling dunes south of the plain
  h += smoothstep(260, 680, z) * (16 + Math.sin(x * 0.012 + z * 0.015) * 10);
  // Flatten the Er-Raha plain cleanly so the Tabernacle & 12-tribe tents never float
  h = h * (1 - plainMask * 0.96) + 6.0 * (plainMask * 0.96);
  return Math.max(2, h);
}

export const SINAI_LANDMARKS = {
  tabernacle: [0, 6.0, 120] as [number, number, number],
  peak: [0, getSinaiHeight(0, -320), -320] as [number, number, number],
  plain: [0, 6.0, 260] as [number, number, number],
};
