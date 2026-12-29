export const ATHENS_HALF_EXTENT = 640;
export const ATHENS_TERRAIN_EXTENT = ATHENS_HALF_EXTENT * 2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * AD 50 Athens topography (strictly pre-Hadrian & pre-Herodes Atticus!):
 *  - High limestone Acropolis rock plateau (south-east: x=80, z=-50)
 *  - Lower rocky Areopagus hill (west of Acropolis: x=-48, z=25)
 *  - Flat Classical Agora basin north-west (x=-95, z=175)
 */
export function getAthensHeight(x: number, z: number): number {
  // Acropolis flat-topped rock mesa (widened to cradle retaining walls cleanly!)
  const acroDist = Math.hypot((x - 85) / 118, (z + 45) / 76);
  const acroLift = (1 - smoothstep(0.72, 1.18, acroDist)) * 96;

  // Areopagus rocky hill just NW of Acropolis
  const areoDist = Math.hypot((x + 56) / 56, (z - 12) / 38);
  const areoLift = (1 - smoothstep(0.35, 1.15, areoDist)) * 44;

  // Flat Agora plain
  const agoraFlat = 1 - smoothstep(65, 140, Math.hypot(x + 95, z - 165));
  const roll = Math.sin(x * 0.012) * Math.cos(z * 0.014) * 5;
  let h = 10 + acroLift + areoLift + roll;
  h = h * (1 - agoraFlat * 0.9) + 12 * (agoraFlat * 0.9);
  return h;
}

export const ATHENS_LANDMARKS = {
  acropolis: [85, getAthensHeight(85, -45), -45] as [number, number, number],
  areopagus: [-56, getAthensHeight(-56, 12), 12] as [number, number, number],
  agora: [-95, 12, 165] as [number, number, number],
};
