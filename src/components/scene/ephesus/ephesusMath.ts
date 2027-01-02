import { carveTheatre, type TheatreSpec } from '../shared/classicalKit';

export const EPHESUS_HALF_EXTENT = 760;
const PLAIN = 3;

/**
 * North is -Z, the sea lies west (-X). The theatre is cut into the west slope of Mount Pion and
 * the harbour street runs from it straight to the quay. Distances between sites are reduced.
 */
export const EPHESUS_THEATRE: TheatreSpec = {
  x: 96, z: 0, rot: -Math.PI / 2, y: 3.5, rIn: 13, rOut: 53, rise: 29, tiers: 26, half: 1.82, stageH: 7.5, storeys: 1, bank: 30,
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const hill = (x: number, z: number, cx: number, cz: number, rx: number, rz: number, h: number, flat = 0.08) => {
  const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
  const a = Math.atan2(z - cz, x - cx);
  const k = d * (1 + 0.06 * Math.sin(a * 5 + 1) + 0.035 * Math.sin(a * 11));
  return (1 - smoothstep(flat, 1, k)) * h;
};

export function getEphesusHeight(x: number, z: number): number {
  const roll = Math.sin(x * 0.021 + 1) * Math.cos(z * 0.018) * 0.45;
  let h = PLAIN + roll;
  h += hill(x, z, 262, -14, 160, 205, 112); // Pion
  h += hill(x, z, 40, 462, 380, 205, 138); // Koressos ridge to the south
  h += hill(x, z, 262, 226, 190, 118, 33, 0.38); // saddle with the upper city
  h += hill(x, z, 560, -360, 330, 300, 90);
  h += hill(x, z, 60, -760, 520, 230, 70);
  const terrace = (1 - smoothstep(62, 88, Math.abs(x - 226))) * (1 - smoothstep(36, 56, Math.abs(z - 236)));
  h += (36 - h) * terrace;
  h = carveTheatre(h, x, z, EPHESUS_THEATRE);
  const shore = -192 + Math.max(0, Math.abs(z) - 150) * -0.25 + Math.sin(z * 0.02) * 3 * smoothstep(120, 220, Math.abs(z));
  const sea = smoothstep(shore, shore - 34, x);
  return h * (1 - sea) + -11 * sea;
}

const at = (x: number, z: number): [number, number, number] => [x, getEphesusHeight(x, z), z];

export const EPHESUS_LANDMARKS = {
  theater: [EPHESUS_THEATRE.x, EPHESUS_THEATRE.y, EPHESUS_THEATRE.z] as [number, number, number],
  harborStreet: at(-70, 0),
  harbor: [-235, 0, 0] as [number, number, number],
  agora: at(-4, 96),
  tyrannus: at(-92, 118),
  upperAgora: at(226, 236),
  artemis: at(150, -392),
};
