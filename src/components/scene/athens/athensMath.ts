import { carveTheatre, type TheatreSpec } from '../shared/classicalKit';

export const ATHENS_HALF_EXTENT = 1500;
export const ATHENS_TERRAIN_EXTENT = ATHENS_HALF_EXTENT * 2;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** -Z is north, as in every other scene: the Agora lies north-west of the Acropolis. */
const ACRO = { x: 85, z: 45, top: 74 } as const;
const AREO = { x: -62, z: -22 } as const;
const AGORA = { x: -100, z: -176 } as const;
const KOLONOS = { x: -224, z: -168 } as const;

export const ATHENS_THEATRE: TheatreSpec = {
  x: 128, z: 152, rot: 0, y: 14, rIn: 11, rOut: 44, rise: 26, tiers: 24, half: 1.75, stageH: 7.5, storeys: 1,
};

const hill = (x: number, z: number, cx: number, cz: number, rx: number, rz: number, h: number, flat = 0.1) => {
  const d = Math.sqrt(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2 + 0.018);
  const a = Math.atan2(z - cz, x - cx);
  const k = d * (1 + 0.07 * Math.sin(a * 5 + cx) + 0.04 * Math.sin(a * 11 + cz));
  return (1 - smoothstep(flat, 1, k)) * h;
};

/** AD 50 topography, distances between monuments compressed, buildings near true size. */
export function getAthensHeight(x: number, z: number): number {
  const ax = (x - ACRO.x) / 118;
  const az = (z - ACRO.z) / 76;
  const ang = Math.atan2(az, ax);
  const acroDist = Math.hypot(ax, az) * (1 + 0.035 * Math.sin(ang * 7 + 1) + 0.02 * Math.sin(ang * 15));

  const roll = Math.sin(x * 0.012) * Math.cos(z * 0.014) * 3.5;
  let h = 12 + roll;

  // Foot slope around the citadel and the western saddle that carries the ascent
  h += (1 - smoothstep(0.85, 1.75, acroDist)) * 15;
  h += hill(x, z, -20, 38, 70, 56, 20, 0.15);
  const ramp = smoothstep(-64, 12, x) * (1 - smoothstep(15, 34, Math.abs(z - 48))) * (x < 30 ? 1 : 0);
  const rampY = 36 + 33 * smoothstep(-50, 16, x);
  if (ramp > 0) h = Math.max(h, h + (rampY - h) * ramp);

  // Other hills: Areopagus, Pnyx, Mouseion, Lykabettos
  h += hill(x, z, -265, 70, 105, 90, 36, 0.3);
  h += hill(x, z, -150, 262, 110, 100, 58, 0.05);
  h += hill(x, z, 420, -400, 230, 190, 128, 0.0);

  // Level market basin, with Kolonos Agoraios rising along its west side
  const agora = 1 - smoothstep(92, 150, Math.hypot((x - AGORA.x) * 0.95, z - AGORA.z));
  h += (11 - h) * agora * 0.97;
  const roman = (1 - smoothstep(46, 66, Math.abs(x - 62))) * (1 - smoothstep(42, 62, Math.abs(z + 150)));
  h += (14 - h) * roman * 0.97;
  h += hill(x, z, KOLONOS.x, KOLONOS.z, 46, 62, 10, 0.5);

  // Areopagus: a bare limestone hump with a usable crest
  const ar = Math.hypot((x - AREO.x) / 46, (z - AREO.z) / 37) * (1 + 0.08 * Math.sin(Math.atan2(z - AREO.z, x - AREO.x) * 5 + 2));
  const areo = 1 - smoothstep(0.34, 1.02, ar);
  h += (46 - Math.max(0, x - AREO.x) * -0.05 - h) * areo;

  // Terrace of the Stoa of Eumenes below the south cliff
  const eum = (1 - smoothstep(36, 46, Math.abs(x - 32))) * (1 - smoothstep(z > 146 ? 22 : 10, z > 146 ? 50 : 20, Math.abs(z - 146)));
  h += (24 - h) * eum;

  // The citadel rock: sheer sides, level top
  const rock = 1 - smoothstep(0.74, 0.96, acroDist);
  h += (ACRO.top - h) * rock;

  // Attic mountains on the horizon
  const ridge = 0.72 + 0.28 * Math.sin(z * 0.0047 + 1) + 0.12 * Math.sin(z * 0.013);
  h += smoothstep(720, 1350, x) * 210 * ridge;
  h += smoothstep(820, 1420, -z) * 240 * (0.7 + 0.3 * Math.sin(x * 0.0039));

  return carveTheatre(h, x, z, ATHENS_THEATRE);
}

export const ATHENS_LANDMARKS = {
  acropolis: [ACRO.x, getAthensHeight(ACRO.x, ACRO.z), ACRO.z] as [number, number, number],
  areopagus: [AREO.x, getAthensHeight(AREO.x, AREO.z), AREO.z] as [number, number, number],
  agora: [AGORA.x, getAthensHeight(AGORA.x, AGORA.z), AGORA.z] as [number, number, number],
  kolonos: [KOLONOS.x, getAthensHeight(KOLONOS.x, KOLONOS.z), KOLONOS.z] as [number, number, number],
  /** A road-side spot only: Acts does not say where the altar stood. */
  unknownAltar: [-172, getAthensHeight(-172, -262), -262] as [number, number, number],
};

/** Edge of the level summit, where the circuit wall stands. */
export function getAcropolisRim(k = 0.765): Array<[number, number]> {
  return Array.from({ length: 57 }, (_, i) => {
    const a = (i / 56) * Math.PI * 2;
    const r = k / (1 + 0.035 * Math.sin(a * 7 + 1) + 0.02 * Math.sin(a * 15));
    return [ACRO.x + Math.cos(a) * r * 118, ACRO.z + Math.sin(a) * r * 76];
  });
}

/** Panathenaic Way: Dipylon gate, across the Agora, up the saddle to the Propylaea. */
export const PANATHENAIC_WAY: ReadonlyArray<[number, number]> = [
  [-345, -372], [-270, -318], [-196, -268], [-150, -226], [-102, -176], [-58, -126], [-22, -78], [-6, -40], [-18, -6], [-34, 26], [-24, 44], [-4, 48],
];
