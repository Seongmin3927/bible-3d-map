export const EPHESUS_HALF_EXTENT = 720;
export const EPHESUS_TERRAIN_EXTENT = EPHESUS_HALF_EXTENT * 2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * AD 55 Ephesus coastal topography:
 *  - Ancient harbor basin west (x < -190) descending below sea level Y = 0
 *  - Flat Harbor Street & Agora plain in center
 *  - Mount Pion rising directly east behind the Great Theater!
 *  - Distant northern ridge hosting the compressed Temple of Artemis site
 */
export function getEphesusHeight(x: number, z: number): number {
  // Ancient harbor basin on the west (x < -215)
  const seaMask = smoothstep(-175, -245, x);

  // Mount Pion rising steeply east behind the Great Theater (peak pushed east so theater bowl sits clear!)
  const pionDx = (x - 275) / 145;
  const pionDz = (z - 10) / 215;
  const pion = Math.exp(-(pionDx * pionDx + pionDz * pionDz)) * 124;

  // Lower flanking Koressos hill south
  const southHill = Math.exp(-Math.pow((z - 420) / 150, 2)) * 75 * smoothstep(-250, 120, x);

  // Subtle hill terrace for the distant Temple of Artemis (distance-compressed!)
  const artDist = Math.hypot(x - 130, z + 390);
  const artFlat = 1 - smoothstep(65, 130, artDist);

  // Gentle Mediterranean hills
  const undul = Math.sin(x * 0.011) * Math.cos(z * 0.012) * 8;

  let h = 6.5 + pion + southHill + undul * (1 - seaMask);
  // Harbor plain + Theater orchestra + Agora flattening (x=-175..110, z=-120..165)
  const plainMask =
    (1 - smoothstep(105, 165, Math.abs(x + 32))) *
    (1 - smoothstep(115, 185, Math.abs(z - 22)));
  h = h * (1 - plainMask * 0.94) + 6.5 * (plainMask * 0.94);
  // Carve flat Great Theater orchestra bowl into the toe of Mount Pion (x=85, z=0)
  const theaterDist = Math.hypot((x - 86) / 34, z / 38);
  const bowlMask = 1 - smoothstep(0.65, 1.35, theaterDist);
  h = h * (1 - bowlMask) + 6.5 * bowlMask;
  h = h * (1 - artFlat * 0.92) + 12.0 * (artFlat * 0.92);
  h = h * (1 - seaMask) + -12.0 * seaMask;
  return h;
}

export const EPHESUS_LANDMARKS = {
  theater: [95, 6.5, 0] as [number, number, number],
  harborStreet: [-45, 6.5, 0] as [number, number, number],
  harbor: [-255, 0, 0] as [number, number, number],
  agora: [18, 6.5, 105] as [number, number, number],
  tyrannus: [-12, 6.5, 162] as [number, number, number],
  artemis: [130, 12.0, -390] as [number, number, number],
};
