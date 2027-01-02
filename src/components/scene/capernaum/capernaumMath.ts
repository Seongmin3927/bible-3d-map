/**
 * Deterministic 1st-century Capernaum & Sea of Galilee shoreline heightfield.
 * Coordinate contract (Y-up, 1 unit = 1 meter, Sea of Galilee water level = 0 m):
 * - Origin (0, 0) = Village shoreline plaza south of the 1st-c. basalt synagogue
 * - -Z = North (gentle fertile basalt hills rising toward Via Maris)
 * - +Z = South (Sea of Galilee basin sloping beneath Y = 0)
 * - +X = East (distant Golan Heights ridge rising across the lake)
 */

export const CAPERNAUM_TERRAIN_EXTENT = 1800;
export const CAPERNAUM_HALF_EXTENT = CAPERNAUM_TERRAIN_EXTENT / 2;
export const SHORELINE_Z = 90;

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function vnoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function getCapernaumHeight(x: number, z: number): number {
  const n1 = (vnoise(x * 0.004 + 2.1, z * 0.004 - 1.3) - 0.5) * 2;
  const n2 = (vnoise(x * 0.015 - 4.2, z * 0.015 + 3.7) - 0.5) * 2;

  // Natural curving northern shoreline around z = 90
  const shoreCurve = SHORELINE_Z + Math.sin(x * 0.005) * 26 + n1 * 14;
  const distToShore = shoreCurve - z; // positive = land, negative = lake

  let h = 0;
  if (distToShore >= 0) {
    // Gentle fishing village shore terrace rising smoothly into Galilean hills
    const gentleRise = Math.min(28, distToShore * 0.085);
    const northHill = smoothstep(140, 620, distToShore) * 78;
    h = 1.4 * smoothstep(0, 15, distToShore) + gentleRise + northHill + (n1 * 6.5 + n2 * 1.4) * smoothstep(20, 120, distToShore);
  } else {
    // Shallow lakebed dropping into Sea of Galilee basin
    const depth = -distToShore;
    h = -Math.min(24, depth * 0.14) + n1 * 1.2 * smoothstep(0, 60, depth);
  }

  // Flatten village core plaza & synagogue footprint so masonry sits cleanly
  const flatDist = Math.hypot(x / 1.15, z + 10);
  const flatBlend = 1 - smoothstep(55, 118, flatDist);
  h = h * (1 - flatBlend * 0.85) + 4.8 * (flatBlend * 0.85);

  // Distant Golan Heights / Bashan escarpment rising across the eastern horizon
  const golanX = smoothstep(440, 880, x);
  const golanZ = smoothstep(-200, 320, z);
  h += golanX * golanZ * (145 + n1 * 28);

  return Math.max(-28, Math.min(220, h));
}

/** First z south of the village where the ground drops to `level`. */
export function getShoreZ(x: number, level = 0): number {
  let lo = 40;
  let hi = 200;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (getCapernaumHeight(x, mid) > level) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export const CAPERNAUM_LANDMARKS = {
  /** House venerated from the late first century as Peter's, a short walk south of the synagogue. */
  peterHouse: [0, getCapernaumHeight(0, 15), 15] as [number, number, number],
  customsBooth: [22, getCapernaumHeight(22, -118), -118] as [number, number, number],
  synagogue: [0, getCapernaumHeight(0, -35), -35] as [number, number, number],
  paralyticHouse: [42, getCapernaumHeight(42, 18), 18] as [number, number, number],
  jettyHead: [-16, 1.2, 120] as [number, number, number],
  boatBase: [18, 0.35, 152] as [number, number, number],
  viaMaris: [-125, getCapernaumHeight(-125, -180), -180] as [number, number, number],
};
