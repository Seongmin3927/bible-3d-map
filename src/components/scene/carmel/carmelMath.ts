export const CARMEL_HALF_EXTENT = 1900;
export const CARMEL_TERRAIN_EXTENT = CARMEL_HALF_EXTENT * 2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Mount Carmel / El-Muhraka (~480m `traditional` ridge) overlooking:
 *  - Mediterranean Sea to the west (x < -290)
 *  - Jezreel Valley & Kishon Brook winding along the eastern base (x > 200)
 */
export function getCarmelHeight(x: number, z: number): number {
  // Mediterranean Sea west (x < -295)
  const coast = x + Math.sin(z * 0.0062 + 0.8) * 26 + Math.sin(z * 0.021) * 8;
  const seaMask = smoothstep(-245, -325, coast);

  // NW-SE Carmel ridge peaking at Muhraka plateau near (0, 0)
  const ridgeDist = Math.abs(x + z * 0.25) / 170;
  const ridgeCore = Math.exp(-ridgeDist * ridgeDist) * 142;
  const plateau = 1 - smoothstep(42, 95, Math.hypot(x, z));

  // Jezreel plain east (x > 180)
  const plainEast = smoothstep(140, 260, x);
  // Kishon brook groove meandering along x ~= 330
  const kishonX = 330 + Math.sin(z * 0.008) * 55;
  const kishonCut = Math.exp(-Math.pow((x - kishonX) / 28, 2)) * 9;

  // Spurs and gullies running off the crest, so the flanks read as eroded limestone
  const flank = (ridgeCore / 142) * (1 - ridgeCore / 142) * 4 * (1 - plateau);
  const gully = Math.abs(Math.sin(z * 0.019 + Math.sin(x * 0.011) * 1.5));
  const rill = Math.abs(Math.sin(z * 0.047 + x * 0.013 + 1.1));

  const undul = Math.sin(x * 0.015) * Math.cos(z * 0.014) * 9;
  let h = 10 + ridgeCore * (1 - plainEast * 0.88) + undul * (1 - plateau * 0.85) - kishonCut * plainEast;
  h -= flank * ((1 - gully) * (1 - gully) * 34 + (1 - rill) * 7) * (1 - plainEast);
  // Flatten Muhraka ritual summit terrace
  h = h * (1 - plateau * 0.94) + 146 * (plateau * 0.94);
  h = h * (1 - seaMask) + -14 * seaMask;
  return h;
}

export const getKishonX = (z: number): number => 330 + Math.sin(z * 0.008) * 55;

export const CARMEL_LANDMARKS = {
  elijahAltar: [-24, 146, 0] as [number, number, number],
  baalAltar: [28, 146, 12] as [number, number, number],
  kishon: [330, getCarmelHeight(330, 40), 40] as [number, number, number],
  seaHorizon: [-520, 0, -40] as [number, number, number],
};
