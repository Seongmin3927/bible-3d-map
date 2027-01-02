import { fbm2D } from '../shared/sharedRocks';

/**
 * Plain and massif modelled on the traditional site: the er-Raha plain lies north-west of the
 * granite wall of Ras Safsafeh / Jebel Musa, so the mountain stands to the south (+Z) of the camp.
 * Heights and distances are reduced; +X = East.
 */
export const SINAI_HALF_EXTENT = 720;
export const SINAI_PLAIN_Y = 6;
/** Camp centre on the plain. */
export const SINAI_CAMP: readonly [number, number] = [0, -60];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Sharp crests and clefts of jointed granite, 0..1. */
function ridged(x: number, z: number, octaves: number): number {
  const r = 1 - Math.abs(2 * (fbm2D(x, z, octaves) / 0.94) - 1);
  return r * r;
}

export function getSinaiHeight(x: number, z: number): number {
  const wander = (fbm2D(x * 0.013 + 7, z * 0.004 + 3, 3) - 0.47) * 90;
  const south = smoothstep(122, 292, z + wander - Math.abs(x - 30) * 0.05);
  const sides = smoothstep(300, 500, Math.abs(x) + wander * 0.9 + (z < -200 ? (z + 200) * 0.32 : 0));
  const main = 205 + 120 * Math.exp(-(((x - 30) / 130) ** 2) - ((z - 330) / 150) ** 2);
  const crags = 0.34 + 0.46 * ridged(x * 0.0085 + 11, z * 0.0085 + 5, 3) + 0.24 * ridged(x * 0.027 + 2, z * 0.027 + 19, 3);
  const mountain = Math.max(south * main, sides * 150) * crags;
  // Gravel fans at the foot of the cliffs, low swells on the open north of the plain
  const fan = smoothstep(70, 170, z + wander * 0.6) * 7 + smoothstep(230, 330, Math.abs(x)) * 6;
  const swell = (fbm2D(x * 0.012, z * 0.012, 3) - 0.47) * 9;
  const campDist = Math.hypot((x - SINAI_CAMP[0]) / 1.12, z - SINAI_CAMP[1]);
  const level = smoothstep(128, 190, campDist);
  return Math.max(2, SINAI_PLAIN_Y + (mountain + fan + swell) * level);
}

function findSummit(): [number, number, number] {
  let best: [number, number, number] = [30, 0, 330];
  for (let x = -60; x <= 120; x += 5) {
    for (let z = 240; z <= 400; z += 5) {
      const h = getSinaiHeight(x, z);
      if (h > best[1]) best = [x, h, z];
    }
  }
  return best;
}

export const SINAI_LANDMARKS = {
  tabernacle: [SINAI_CAMP[0], SINAI_PLAIN_Y, SINAI_CAMP[1]] as [number, number, number],
  peak: findSummit(),
  /** Where the people stood before the mountain (Exod 19:17). */
  foot: [14, getSinaiHeight(14, 104), 104] as [number, number, number],
};
