export const BETHLEHEM_HALF_EXTENT = 640;
export const BETHLEHEM_TERRAIN_EXTENT = BETHLEHEM_HALF_EXTENT * 2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * BC 6–4 Bethlehem limestone ridge village descending east to Shepherds' Field.
 */
export function getBethlehemHeight(x: number, z: number): number {
  const ridgeDx = (x + 85) / 170;
  const ridgeDz = z / 220;
  const ridge = Math.exp(-(ridgeDx * ridgeDx + ridgeDz * ridgeDz)) * 78;

  // Gentle terraced agricultural slope descending east toward Shepherds' Field (x > 110)
  const eastTerrace = Math.floor(Math.max(0, Math.min(4, (x + 20) / 55))) * 0;
  void eastTerrace;
  const roll = Math.sin(x * 0.015) * Math.cos(z * 0.013) * 8;
  const fieldFlat = 1 - smoothstep(45, 95, Math.hypot(x - 155, z - 35));
  let h = 14 + ridge + roll;
  h = h * (1 - fieldFlat * 0.9) + 18 * (fieldFlat * 0.9);
  return h;
}

export const BETHLEHEM_LANDMARKS = {
  villageCenter: [-78, getBethlehemHeight(-78, 0), 0] as [number, number, number],
  caveManger: [-26, getBethlehemHeight(-26, 18), 18] as [number, number, number],
  shepherdsField: [155, 18, 35] as [number, number, number],
};
