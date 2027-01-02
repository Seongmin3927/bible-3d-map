import * as THREE from 'three';
import { isPointInsidePolygon, type FortificationSample } from '../../shared/sharedFortification';
import { StaticBoxBatcher, createWorldScaledBoxGeometry } from '../../shared/sharedGeometry';
import type { FigureSpec } from '../../shared/sharedPeople';

type XZ = [number, number];

export interface WorksiteSpec {
  x: number;
  z: number;
  /** Scaffold bays of 2.8 m along the wall. */
  bays: number;
}

export interface WorksiteMaterials {
  timber: THREE.Material;
  plank: THREE.Material;
  freshStone: THREE.Material;
  oldStone: THREE.Material;
  lime: THREE.Material;
}

export interface WorksiteResult {
  posts: Array<{ x: number; z: number; bottom: number; top: number }>;
  decks: Array<{ y: number; groundY: number }>;
  figures: FigureSpec[];
  /** Site centre on the ground outside the wall, with the outward direction. */
  centres: Array<{ x: number; z: number; nx: number; nz: number; topY: number }>;
}

const BAY = 2.8;
const Y = new THREE.Vector3(0, 1, 0);

/** Round pole between two points. */
function pole(a: THREE.Vector3, b: THREE.Vector3, r: number): { g: THREE.BufferGeometry; p: THREE.Vector3 } {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r * 0.86, r, d.length(), r > 0.05 ? 5 : 3, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()));
  return { g, p: a.clone().add(b).multiplyScalar(0.5) };
}

/**
 * Repair sites of the 52 days (Neh 3-4): lashed pole scaffolds with plank decks, ladders, fresh
 * courses on the wall head, sorted stone, and builders beside armed guards (4:16-18).
 */
export function addRepairWorksites(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  samples: ReadonlyArray<FortificationSample>,
  poly: ReadonlyArray<XZ>,
  sites: ReadonlyArray<WorksiteSpec>,
  getH: (x: number, z: number) => number,
  m: WorksiteMaterials,
  rng: () => number,
): WorksiteResult {
  const out: WorksiteResult = { posts: [], decks: [], figures: [], centres: [] };
  const put = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
    const { g, p } = pole(a, b, r);
    batcher.add(group, g, p.x, p.y, p.z, m.timber);
  };

  for (const site of sites) {
    let i0 = 1;
    for (let i = 1; i < samples.length - 1; i += 1) {
      const d = Math.hypot(samples[i].x - site.x, samples[i].z - site.z);
      if (d < Math.hypot(samples[i0].x - site.x, samples[i0].z - site.z)) i0 = i;
    }
    const s = samples[i0];
    const len = Math.hypot(samples[i0 + 1].x - samples[i0 - 1].x, samples[i0 + 1].z - samples[i0 - 1].z);
    const tx = (samples[i0 + 1].x - samples[i0 - 1].x) / len;
    const tz = (samples[i0 + 1].z - samples[i0 - 1].z) / len;
    let [nx, nz] = [-tz, tx];
    if (isPointInsidePolygon(s.x + nx * 6, s.z + nz * 6, poly)) [nx, nz] = [-nx, -nz];
    const rot = -Math.atan2(tz, tx);
    const at = (along: number, off: number): XZ => [
      s.x + tx * along + nx * (s.thicknessM / 2 + off),
      s.z + tz * along + nz * (s.thicknessM / 2 + off),
    ];
    const half = (site.bays * BAY) / 2;
    const near = samples.filter((q) => Math.hypot(q.x - s.x, q.z - s.z) <= half + 3);
    const inner = 1.75;
    const outer = 3.55;
    const deckAt: Array<{ c0: number; c1: number; levels: number[] }> = [];
    // The wall head climbs with the ridge, so the scaffold steps up in lifts of three bays
    for (let first = 0; first < site.bays; first += 3) {
      const bays = Math.min(3, site.bays - first);
      const c0 = first * BAY - half;
      const c1 = c0 + bays * BAY;
      const [mx, mz] = at((c0 + c1) / 2, 0);
      const top = Math.min(...near.filter((q) => Math.hypot(q.x - mx, q.z - mz) < 7.5).map((q) => q.topY));
      let gMax = -Infinity;
      for (let b = 0; b <= bays; b += 1) gMax = Math.max(gMax, getH(...at(c0 + b * BAY, inner)), getH(...at(c0 + b * BAY, outer)));
      const levels: number[] = [];
      for (let y = top - 0.5; y > gMax + 1.5; y -= 2.35) levels.push(y);

      for (let b = 0; b <= bays; b += 1) {
        const a = c0 + b * BAY;
        for (const off of [inner, outer]) {
          const [x, z] = at(a, off);
          const g = getH(x, z);
          const t = levels[0] + (off === outer ? 1.5 : 0.35) + rng() * 0.7;
          put(new THREE.Vector3(x, g - 0.7, z), new THREE.Vector3(x + (rng() - 0.5) * 0.14, t, z + (rng() - 0.5) * 0.14), 0.15);
          out.posts.push({ x, z, bottom: g - 0.7, top: t });
        }
        for (const y of levels) {
          const [x0, z0] = at(a, inner - 1.1);
          const [x1, z1] = at(a, outer + 0.45);
          put(new THREE.Vector3(x0, y - 0.24, z0), new THREE.Vector3(x1, y - 0.24, z1), 0.09);
        }
      }
      for (let k = 0; k < levels.length; k += 1) {
        const y = levels[k];
        for (const off of [inner, outer]) {
          const [x0, z0] = at(c0 - 0.5, off);
          const [x1, z1] = at(c1 + 0.5, off);
          put(new THREE.Vector3(x0, y - 0.38, z0), new THREE.Vector3(x1, y - 0.38, z1), 0.1);
        }
        if (k === 0) {
          const [x0, z0] = at(c0, outer);
          const [x1, z1] = at(c1, outer);
          put(new THREE.Vector3(x0, y + 1, z0), new THREE.Vector3(x1, y + 1, z1), 0.07);
        }
        // Loose planks: unequal lengths, a gap between each
        const from = k % 2 ? 1 : 0;
        const to = bays - (k % 3 === 2 ? 1 : 0);
        for (let b = from; b < to; b += 1) {
          for (let q = 0; q < 4; q += 1) {
            const [x, z] = at(c0 + (b + 0.5) * BAY + (rng() - 0.5) * 0.3, inner - 0.15 + q * 0.53);
            batcher.add(group, createWorldScaledBoxGeometry(BAY + 0.25 + rng() * 0.3, 0.09, 0.46, 2, true), x, y - 0.1 + rng() * 0.03, z, m.plank, rot);
          }
        }
        out.decks.push({ y, groundY: gMax });
        const lower = levels[k + 1];
        for (let b = k % 2; b < bays; b += 2) {
          const [x0, z0] = at(c0 + b * BAY, outer + 0.16);
          const [x1, z1] = at(c0 + (b + 1) * BAY, outer + 0.16);
          const yb = lower ?? Math.max(getH(x0, z0), getH(x1, z1)) + 0.15;
          put(new THREE.Vector3(x0, yb - 0.3, z0), new THREE.Vector3(x1, y - 0.4, z1), 0.08);
        }
        // Ladder to this deck
        const la = (k % 2 ? c0 + BAY * 0.5 : c1 - BAY * 0.5);
        const [fx, fz] = at(la, outer + 1.5);
        const foot = lower ?? getH(fx, fz);
        const off0 = lower ? outer - 0.25 : outer + 1.5;
        const off1 = lower ? inner + 0.35 : outer + 0.35;
        const rails = [-0.27, 0.27].map((e) => {
          const [bx, bz] = at(la + e, off0);
          const [ux, uz] = at(la + e, off1);
          const p0 = new THREE.Vector3(bx, foot - 0.05, bz);
          const p1 = new THREE.Vector3(ux, y + 0.9, uz);
          put(p0, p1, 0.055);
          return [p0, p1] as const;
        });
        const rungs = Math.floor((y + 0.7 - foot) / 0.42);
        for (let r = 1; r <= rungs; r += 1) {
          const t = (r * 0.42) / (y + 0.95 - foot);
          put(rails[0][0].clone().lerp(rails[0][1], t), rails[1][0].clone().lerp(rails[1][1], t), 0.035);
        }
      }

      deckAt.push({ c0, c1, levels });
    }

    // Fresh courses laid dry on the wall head, stepping up toward the middle of the site
    for (let c = 0; c < 3; c += 1) {
      const w = half * 2 - c * 3.4;
      for (let a = -w / 2; a < w / 2; ) {
        const l = 1 + rng() * 0.7;
        for (const o of [-1.1, -2.5]) {
          const [x, z] = at(a + l / 2, o);
          const q = near.reduce((p, n) => (Math.hypot(n.x - x, n.z - z) < Math.hypot(p.x - x, p.z - z) ? n : p));
          batcher.add(group, createWorldScaledBoxGeometry(l - 0.06, 0.62, 1.25 + rng() * 0.15, 3, true), x, q.topY + 0.26 + c * 0.62, z, m.freshStone, rot + (rng() - 0.5) * 0.05);
        }
        a += l;
      }
    }

    // Yard at the foot: squared new stone in rows, salvaged rubble, timber, lime basket
    const stack = (a: number, off: number, mat: THREE.Material, n: number, rows: number) => {
      for (let r = 0; r < rows; r += 1) {
        for (let i = 0; i < n - r; i += 1) {
          const [x, z] = at(a + (i - (n - r) / 2) * 1.12, off + (rng() - 0.5) * 0.12);
          const g = Math.min(getH(x - 0.5, z - 0.5), getH(x + 0.5, z + 0.5), getH(x, z));
          batcher.add(group, createWorldScaledBoxGeometry(1.02, r ? 0.58 : 1.1, 0.8, 3, true), x, r ? g + 0.3 + r * 0.58 : g + 0.05, z, mat, rot + (rng() - 0.5) * 0.16);
        }
      }
    };
    stack(-half * 0.55, outer + 4, m.freshStone, 5, 3);
    stack(-half * 0.55, outer + 5.2, m.freshStone, 4, 2);
    stack(half * 0.5, outer + 5, m.oldStone, 5, 2);
    for (let q = 0; q < 5; q += 1) {
      const [x0, z0] = at(half + 1, outer + 1.2 + q * 0.34);
      const [x1, z1] = at(half + 6, outer + 1.4 + q * 0.3);
      put(new THREE.Vector3(x0, getH(x0, z0) + 0.14 + (q % 2) * 0.24, z0), new THREE.Vector3(x1, getH(x1, z1) + 0.14 + (q % 2) * 0.24, z1), 0.13);
    }
    {
      const [x, z] = at(half * 0.1, outer + 3.4);
      batcher.add(group, new THREE.CylinderGeometry(0.75, 0.6, 0.9, 9), x, getH(x, z) + 0.2, z, m.timber);
      batcher.add(group, new THREE.ConeGeometry(0.66, 0.34, 9), x, getH(x, z) + 0.78, z, m.lime);
    }

    const face = Math.atan2(-nx, -nz);
    const person = (a: number, off: number, spec: Partial<FigureSpec>, level?: number) => {
      const [x, z] = at(a, off);
      out.figures.push({ x, z, rot: face, ...spec, lift: level === undefined ? 0 : level - getH(x, z) });
    };
    deckAt.forEach(({ c0, c1, levels }, i) => {
      if (levels.length === 0) return;
      person(c0 + (c1 - c0) * 0.3, 2.6, { pose: i % 2 ? 'carry' : 'raise', color: ['#a58a66', '#7a4a3a', '#c2b495'][i % 3], rot: face + (i % 2) * 1.2 }, levels[0] - 0.05);
      if (levels[1] !== undefined) person(c0 + (c1 - c0) * 0.6, 2.6, { color: '#8c7355' }, levels[1] - 0.05);
    });
    person(-half * 0.2, outer + 6.6, { pose: 'carry', color: '#94764e', rot: face + 0.3 });
    person(half * 0.35, outer + 7.4, { pose: 'carry', color: '#c2b495', rot: face - 0.5 });
    // Guard facing outward with a spear and shield
    for (const a of [-half - 2.4, half + 2.4]) {
      person(a, outer + 8, { color: '#6f4a3a', rot: face + Math.PI });
      const [x, z] = at(a + 0.42, outer + 8.25);
      const g = getH(x, z);
      put(new THREE.Vector3(x, g - 0.1, z), new THREE.Vector3(x, g + 2.5, z), 0.035);
      const [qx, qz] = at(a - 0.38, outer + 8.3);
      batcher.add(group, createWorldScaledBoxGeometry(0.62, 0.95, 0.09, 1), qx, getH(qx, qz) + 1, qz, m.plank, rot);
    }
    const [cx, cz] = at(0, outer + 5);
    out.centres.push({ x: cx, z: cz, nx, nz, topY: s.topY });
  }
  return out;
}

/** What is left of a house lot: broken wall ends on their own footings, no roof. */
export function addRuinedLot(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  o: { x: number; z: number; w: number; d: number; rot: number },
  getH: (x: number, z: number) => number,
  mat: THREE.Material,
  rng: () => number,
): { minY: number; maxY: number } {
  const [c, s] = [Math.cos(o.rot), Math.sin(o.rot)];
  const at = (lx: number, lz: number): XZ => [o.x + lx * c + lz * s, o.z - lx * s + lz * c];
  let [minY, maxY] = [Infinity, -Infinity];
  for (const sx of [-0.5, 0, 0.5]) {
    for (const sz of [-0.5, 0, 0.5]) {
      const h = getH(...at(sx * o.w, sz * o.d));
      minY = Math.min(minY, h);
      maxY = Math.max(maxY, h);
    }
  }
  const wall = (lx: number, lz: number, l: number, turned: boolean) => {
    const n = Math.max(1, Math.round(l / 2.4));
    for (let k = 0; k < n; k += 1) {
      if (rng() < 0.24) continue;
      const q = ((k + 0.5) / n - 0.5) * l;
      const [x, z] = at(lx + (turned ? 0 : q), lz + (turned ? q : 0));
      const g = getH(x, z);
      const h = 0.45 + rng() * rng() * 2.3;
      const bottom = Math.min(g, minY) - 0.6;
      batcher.add(
        group,
        createWorldScaledBoxGeometry(turned ? 0.75 : l / n + 0.1, g + h - bottom, turned ? l / n + 0.1 : 0.75, 3, true),
        x, (g + h + bottom) / 2, z, mat, o.rot,
      );
    }
  };
  wall(0, -o.d / 2 + 0.4, o.w, false);
  wall(0, o.d / 2 - 0.4, o.w, false);
  wall(-o.w / 2 + 0.4, 0, o.d - 1.5, true);
  wall(o.w / 2 - 0.4, 0, o.d - 1.5, true);
  wall(o.w * 0.08, 0, o.d * 0.7, true);
  return { minY, maxY };
}
