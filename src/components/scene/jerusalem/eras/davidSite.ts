import * as THREE from 'three';
import { createJerusalemHeightfield } from '../../jerusalemMath';
import { createNaturalQuarryRockMaterial } from '../../jerusalemShaders';
import { addOx } from '../../shared/sharedAnimals';
import { StaticBoxBatcher, createWorldScaledBoxGeometry } from '../../shared/sharedGeometry';
import type { FigureSpec } from '../../shared/sharedPeople';
import { createQuarryRockGeometry, createRubbleSkirtInstanced } from '../../shared/sharedRocks';
import type { ShaderLightingUniforms } from '../../shared/sharedShaders';

const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Levelled palace terrace on the crest, held up on the east by the stepped stone mantle. */
export const PALACE_TERRACE = { x: 2, z: 306, halfW: 27, halfD: 23, y: 101 } as const;
export const THRESHING_FLOOR = { x: 0, z: -25, radius: 11.5 } as const;

/** David-era ground: the shared natural ridge plus two small works of this era only. */
export function createDavidHeightfield(): (x: number, z: number) => number {
  const base = createJerusalemHeightfield('david').getHeight;
  const floorY = base(THRESHING_FLOOR.x, THRESHING_FLOOR.z);
  const P = PALACE_TERRACE;
  return (x, z) => {
    let h = base(x, z);
    const d = Math.hypot(Math.max(0, Math.abs(x - P.x) - P.halfW), Math.max(0, Math.abs(z - P.z) - P.halfD));
    if (d < 15) h += (P.y - h) * (1 - smooth(0, 15, d));
    const r = Math.hypot(x - THRESHING_FLOOR.x, z - THRESHING_FLOOR.z);
    if (r < 24) h += (floorY - h) * (1 - smooth(THRESHING_FLOOR.radius + 1.5, 24, r));
    return h;
  };
}

export interface DavidSiteMaterials {
  ashlar: THREE.Material;
  ashlarLight: THREE.Material;
  rubble: THREE.Material;
  plaster: THREE.Material;
  plasterWarm: THREE.Material;
  roof: THREE.Material;
  cedar: THREE.Material;
  dark: THREE.Material;
  pave: THREE.Material;
}

export interface PalaceResult {
  bounds: { minCornerY: number; baseBottomY: number };
  stair: { maxGapM: number; maxRiseM: number; maxPitchDeg: number };
  floorY: number;
}

export interface FlatRangeSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** Floor level. */
  y: number;
  wall: THREE.Material;
}

/** Flat-roofed range of an Iron Age palace: ashlar base and quoins, beam ends, parapet, high windows. */
export function addFlatRoofRange(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  m: Pick<DavidSiteMaterials, 'ashlar' | 'ashlarLight' | 'cedar' | 'roof' | 'dark'>,
  { x, z, w, d, h, y, wall }: FlatRangeSpec,
): void {
  const box = (bw: number, bh: number, bd: number, bx: number, by: number, bz: number, mat: THREE.Material, tile = 5) =>
    batcher.add(group, createWorldScaledBoxGeometry(bw, bh, bd, tile), bx, by, bz, mat);
  box(w, h, d, x, y + h / 2, z, wall);
  box(w + 0.16, 1.5, d + 0.16, x, y + 0.75, z, m.ashlar);
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    for (let c = 0; c < Math.floor(h / 1.1); c += 1) {
      const long = c % 2 === 0;
      box(long ? 1.5 : 0.85, 0.52, long ? 0.85 : 1.5, x + ex * (w / 2 - (long ? 0.69 : 0.36)), y + 0.3 + c * 1.1, z + ez * (d / 2 - (long ? 0.36 : 0.69)), m.ashlarLight, 4);
    }
  }
  box(w + 0.5, 0.34, d + 0.5, x, y + h + 0.17, z, m.cedar);
  box(w + 0.7, 0.4, d + 0.7, x, y + h + 0.54, z, m.roof);
  for (const e of [-1, 1]) {
    box(w + 0.7, 0.75, 0.45, x, y + h + 1.08, z + e * (d / 2 + 0.12), wall);
    box(0.45, 0.75, d - 0.2, x + e * (w / 2 + 0.12), y + h + 1.08, z, wall);
    for (let i = 0; i < Math.floor(w / 1.7); i += 1) {
      box(0.24, 0.24, 0.5, x - w / 2 + 0.9 + i * 1.7, y + h - 0.16, z + e * (d / 2 + 0.2), m.cedar, 2);
    }
    for (let i = 0; i < Math.floor(w / 5); i += 1) {
      box(0.75, 1.25, 0.14, x - w / 2 + 2.6 + i * 5, y + h * 0.66, z + e * (d / 2 + 0.03), m.dark, 2);
    }
    for (let i = 0; i < Math.floor(d / 5); i += 1) {
      box(0.14, 1.25, 0.75, x + e * (w / 2 + 0.03), y + h * 0.66, z - d / 2 + 2.6 + i * 5, m.dark, 2);
    }
  }
}

/**
 * Palace of ashlar and cedar (2 Sam 5:11), position and plan conjectural: ranges around an
 * open court, flat mud-plastered roofs on cedar beams, a columned porch and an upper storey.
 */
export function addDavidPalace(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  getH: (x: number, z: number) => number,
  m: DavidSiteMaterials,
  columnGeo: THREE.BufferGeometry,
  columnH: number,
): PalaceResult {
  const { x: px, z: pz } = PALACE_TERRACE;
  const W = 46;
  const D = 36;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = -4; i <= 4; i += 1) for (let j = -4; j <= 4; j += 1) {
    const h = getH(px + (i / 8) * W, pz + (j / 8) * D);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
  const bottom = lo - 2.5;
  const floorY = hi + 1.7;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, tile = 5) =>
    batcher.add(group, createWorldScaledBoxGeometry(w, h, d, tile), px + x, y, pz + z, mat);
  box(W + 1.6, floorY - 0.5 - bottom, D + 1.6, 0, (floorY - 0.5 + bottom) / 2, 0, m.rubble, 6);
  box(W, 0.5, D, 0, floorY - 0.25, 0, m.pave, 6);
  // Ashlar quoins and edge course
  for (const e of [-1, 1]) {
    box(W + 1.9, 0.5, 0.9, 0, floorY - 0.24, e * (D / 2 + 0.5), m.ashlarLight);
    box(0.9, 0.5, D + 0.1, e * (W / 2 + 0.5), floorY - 0.24, 0, m.ashlarLight);
  }

  const range = (x: number, z: number, w: number, d: number, h: number, y: number, wall: THREE.Material) =>
    addFlatRoofRange(group, batcher, m, { x: px + x, z: pz + z, w, d, h, y, wall });
  range(0, -10.5, 36, 13, 7.6, floorY, m.plaster);
  range(-4, -11.5, 21, 9, 4.4, floorY + 8.35, m.plasterWarm);
  range(-18.5, 5.5, 8, 18, 5.6, floorY, m.plasterWarm);
  range(18.5, 5.5, 8, 18, 5.6, floorY, m.plasterWarm);

  // Porch: cedar posts with proto-Aeolic caps before the audience hall
  const cols = new THREE.InstancedMesh(columnGeo, m.cedar, 6);
  const o = new THREE.Object3D();
  for (let i = 0; i < 6; i += 1) {
    o.position.set(px - 11.5 + i * 4.6, floorY + columnH / 2 + 0.3, pz + 1.6);
    o.updateMatrix();
    cols.setMatrixAt(i, o.matrix);
    box(1.7, 0.34, 1.7, -11.5 + i * 4.6, floorY + 0.16, 1.6, m.ashlarLight, 3);
  }
  cols.instanceMatrix.needsUpdate = true;
  cols.castShadow = true;
  cols.receiveShadow = true;
  group.add(cols);
  const beamY = floorY + columnH + 0.3;
  box(26, 0.7, 0.9, 0, beamY + 0.35, 1.6, m.cedar);
  for (let i = 0; i < 15; i += 1) box(0.28, 0.3, 6.4, -12.2 + i * 1.74, beamY + 0.85, -1, m.cedar, 2);
  box(26.4, 0.35, 6.8, 0, beamY + 1.17, -1, m.roof);
  box(4.6, 5, 0.4, 0, floorY + 2.5, -3.9, m.ashlarLight);
  box(3.3, 4.4, 0.4, 0, floorY + 2.2, -3.72, m.cedar);
  for (const s of [-9, 9]) box(1.5, 2.7, 0.3, s, floorY + 1.35, -3.9, m.dark, 2);
  // Forecourt wall with its gate on the south
  for (const s of [-1, 1]) {
    box(10, 2.8, 0.9, s * 8.6, floorY + 1.4, 14.6, m.ashlar);
    box(1.9, 4.2, 1.9, s * 3.2, floorY + 2.1, 14.6, m.ashlarLight);
  }
  box(9, 0.6, 2, 0, floorY + 4.4, 14.6, m.cedar);

  // Broad steps down to the street
  const front = pz + D / 2 + 0.8;
  const ground = getH(px, front + 5);
  const rise = floorY - ground;
  const n = Math.max(4, Math.ceil(rise / 0.26));
  const step = rise / n;
  const tread = 0.5;
  let maxGapM = 0;
  let prev = front;
  for (let i = 0; i < n; i += 1) {
    const top = floorY - i * step;
    const zc = front + (i + 0.5) * tread;
    const g = Math.min(getH(px - 5, zc), getH(px + 5, zc), getH(px, zc)) - 1;
    maxGapM = Math.max(maxGapM, zc - (tread + 0.1) / 2 - prev);
    prev = zc + (tread + 0.1) / 2;
    batcher.add(group, createWorldScaledBoxGeometry(10, top - g, tread + 0.1, 4), px, (top + g) / 2, zc, i % 2 ? m.ashlarLight : m.ashlar);
  }
  return {
    bounds: { minCornerY: lo, baseBottomY: bottom },
    stair: { maxGapM, maxRiseM: step, maxPitchDeg: (Math.atan2(step, tread) * 180) / Math.PI },
    floorY,
  };
}

/**
 * Araunah's threshing floor (2 Sam 24:18-25): a level circle of bare bedrock in the wind,
 * a kerb of field stones, heaps of grain, a sledge drawn by oxen and David's new altar.
 */
export function addThreshingFloor(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  getH: (x: number, z: number) => number,
  shared: ShaderLightingUniforms,
  m: { rubble: THREE.Material; wood: THREE.Material; rng: () => number },
): { altarTop: [number, number, number]; figures: FigureSpec[] } {
  const { x: cx, z: cz, radius } = THRESHING_FLOOR;
  const y = getH(cx, cz);
  const rock = createNaturalQuarryRockMaterial(shared, '#eceae4');

  // Bedrock shelf: almost flush, irregular outline
  const shelf = createQuarryRockGeometry(radius + 3.4, 1.5, radius + 2.6, 2.4, 3, false);
  const p = shelf.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 1) p.setY(i, Math.max(-1.4, Math.min(0.16 + 0.05 * Math.sin(p.getX(i) * 1.7 + p.getZ(i)), p.getY(i) * 1.6)));
  shelf.computeVertexNormals();
  const shelfMesh = new THREE.Mesh(shelf, rock);
  shelfMesh.position.set(cx, y, cz);
  shelfMesh.receiveShadow = true;
  group.add(shelfMesh);

  const kerb: Array<[number, number]> = [];
  for (let i = 0; i < 46; i += 1) {
    const a = (i / 46) * Math.PI * 2;
    if (a > 1.2 && a < 1.6) continue; // way in
    const r = radius + 0.3 + m.rng() * 0.5;
    kerb.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  group.add(createRubbleSkirtInstanced(kerb, () => y + 0.05, rock, 2418, [0.35, 0.62]));

  const straw = new THREE.MeshStandardMaterial({ color: '#7f6638', roughness: 1 });
  const grain = new THREE.MeshStandardMaterial({ color: '#94703a', roughness: 1 });
  const hide = new THREE.MeshStandardMaterial({ color: '#6d4a30', roughness: 0.95 });
  const horn = new THREE.MeshStandardMaterial({ color: '#cfc2a4', roughness: 0.8 });

  // Trodden straw ring, grain heap, sheaves waiting at the edge
  const ring = new THREE.RingGeometry(2.6, 7.4, 40, 2);
  ring.rotateX(-Math.PI / 2);
  const rp = ring.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rp.count; i += 1) {
    const a = Math.atan2(rp.getZ(i), rp.getX(i));
    const k = 1 + 0.06 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 8);
    rp.setXYZ(i, rp.getX(i) * k, 0, rp.getZ(i) * k);
  }
  batcher.add(group, ring, cx - 2, y + 0.24, cz + 1.5, straw, 0, false, true);
  for (const [x, z, r, h] of [[-2, 1.5, 1.9, 1], [5.6, -5.4, 1.5, 0.95], [7, -3.2, 1, 0.6]] as const) {
    const g = new THREE.ConeGeometry(r, h, 14, 3);
    const gp = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < gp.count; i += 1) gp.setY(i, gp.getY(i) + Math.sin(gp.getX(i) * 3 + gp.getZ(i) * 4) * 0.05);
    g.computeVertexNormals();
    batcher.add(group, g, cx + x, y + 0.14 + h / 2, cz + z, grain);
  }
  for (let i = 0; i < 16; i += 1) {
    const a = 2.5 + (i % 8) * 0.14;
    const r = radius - 1.6 - Math.floor(i / 8) * 1.1;
    const g = new THREE.CylinderGeometry(0.34, 0.24, 1.15, 7);
    g.rotateZ((m.rng() - 0.5) * 0.5);
    batcher.add(group, g, cx + Math.cos(a) * r, y + 0.66, cz + Math.sin(a) * r, straw);
  }

  // Pair of oxen under a yoke, pulling the sledge round the heap
  const a0 = 3.5;
  const hx = cx - 2 + Math.cos(a0) * 5;
  const hz = cz + 1.5 + Math.sin(a0) * 5;
  const face = Math.atan2(Math.sin(a0), -Math.cos(a0)) * -1 + Math.PI; // along the circle
  const [fx, fz] = [Math.sin(face), Math.cos(face)];
  for (const s of [-0.62, 0.62]) addOx(group, batcher, hx + fz * s, y + 0.18, hz - fx * s, face, hide, horn, 1);
  batcher.add(group, createWorldScaledBoxGeometry(2, 0.13, 0.14, 1), hx + fx * 0.72, y + 1.72, hz + fz * 0.72, m.wood, face);
  const beam = createWorldScaledBoxGeometry(0.1, 0.1, 3.6, 1);
  beam.rotateX(0.38);
  batcher.add(group, beam, hx - fx * 1.1, y + 1.05, hz - fz * 1.1, m.wood, face);
  batcher.add(group, createWorldScaledBoxGeometry(1.2, 0.14, 2.1, 1), hx - fx * 3.4, y + 0.34, hz - fz * 3.4, m.wood, face);

  // Altar of unhewn stones, with the wood of the sledges and yokes laid on it (24:22)
  const [ax, az] = [cx + 4.4, cz + 3.6];
  for (let c = 0; c < 4; c += 1) {
    for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) {
      const g = createQuarryRockGeometry(0.56, 0.32, 0.56, c * 9 + i * 3 + j, 1, true);
      batcher.add(group, g, ax + (i - 1) * 0.86 + (m.rng() - 0.5) * 0.1, y + 0.36 + c * 0.42, az + (j - 1) * 0.86 + (m.rng() - 0.5) * 0.1, m.rubble, m.rng() * 3);
    }
  }
  for (let i = 0; i < 6; i += 1) {
    batcher.add(group, createWorldScaledBoxGeometry(i % 2 ? 0.2 : 2, 0.16, i % 2 ? 2 : 0.2, 1), ax + (i % 2 ? (i - 3) * 0.3 : 0), y + 2 + Math.floor(i / 2) * 0.16, az + (i % 2 ? 0 : (i - 2) * 0.3), m.wood);
  }
  const lift = 0.16;
  return {
    altarTop: [ax, y + 2.4, az],
    figures: [
      { x: ax - 2.9, z: az + 0.6, rot: Math.PI / 2, pose: 'raise', color: '#7a3b34', lift, scale: 1.05 },
      { x: ax - 3.6, z: az + 3.1, rot: 2, pose: 'bow', color: '#a58a66', lift },
      { x: ax - 1.6, z: az + 4.1, rot: 2.8, pose: 'bow', color: '#8c7355', lift },
      { x: ax + 3.2, z: az + 2.4, rot: -2, color: '#b7a583', lift },
      { x: hx - fx * 3.4, z: hz - fz * 3.4, rot: face, color: '#94764e', lift: 0.42 },
      { x: cx + 6.8, z: cz - 6.9, rot: 0.3, pose: 'raise', color: '#c2b495', lift },
      { x: cx - 8.6, z: cz + 5.5, rot: 1.2, pose: 'carry', color: '#6f5b45', lift },
    ],
  };
}
