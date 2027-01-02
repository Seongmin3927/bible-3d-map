import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createWorldScaledBoxGeometry, type StaticBoxBatcher } from '../shared/sharedGeometry';

export interface VillageMaterials {
  /** Unhewn black basalt fieldstone. */
  basalt: THREE.Material;
  basaltLight: THREE.Material;
  /** Beaten earth and straw over beams and reeds. */
  mudRoof: THREE.Material;
  mudRoofDark: THREE.Material;
  timber: THREE.Material;
  reed: THREE.Material;
  cloth: THREE.Material;
  dark: THREE.Material;
  clay: THREE.Material;
  cobble: THREE.Material;
  millstone: THREE.Material;
}

export interface VillageRoom {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  floorY: number;
  baseY: number;
}

type HeightFn = (x: number, z: number) => number;

/** Small deterministic generator, one per building, so edits stay local. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builder for the clan compounds (insulae) excavated at Capernaum: single-storey rooms of unhewn
 * basalt packed around shared courtyards, earth roofs reached by an outside stair.
 */
export class VillageBuilder {
  readonly rooms: VillageRoom[] = [];

  constructor(
    private readonly group: THREE.Group,
    private readonly batcher: StaticBoxBatcher,
    private readonly m: VillageMaterials,
    private readonly getH: HeightFn,
  ) {}

  box(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, tile = 3): void {
    this.batcher.add(this.group, createWorldScaledBoxGeometry(w, h, d, tile), x, y, z, mat);
  }

  put(geo: THREE.BufferGeometry, x: number, y: number, z: number, mat: THREE.Material, rot = 0): void {
    this.batcher.add(this.group, geo, x, y, z, mat, rot);
  }

  ground(x: number, z: number, hw: number, hd: number): { min: number; max: number } {
    const s = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => this.getH(x + i * hw, z + j * hd)));
    return { min: Math.min(...s), max: Math.max(...s) };
  }

  /** Solid room with beam ends, earth roof and low kerb. Returns the roof level. */
  room(x: number, z: number, w: number, d: number, h: number, floorY: number, rnd: () => number): number {
    const { min } = this.ground(x, z, w / 2, d / 2);
    const baseY = min - 0.5;
    const top = floorY + h;
    this.box(w, top - baseY, d, x, (top + baseY) / 2, z, this.m.basalt);
    this.box(w + 0.16, 0.3, d + 0.16, x, top + 0.13, z, rnd() < 0.45 ? this.m.mudRoofDark : this.m.mudRoof, 4);
    const along = w > d;
    const n = rnd() < 0.6 ? Math.floor((along ? w : d) / 1.5) : 0;
    for (let i = 0; i < n; i += 1) {
      const t = -((along ? w : d) / 2) + 0.75 + i * 1.5;
      this.box(along ? 0.16 : w + 0.5, 0.16, along ? d + 0.5 : 0.16, x + (along ? t : 0), top - 0.12, z + (along ? 0 : t), this.m.timber, 2);
    }
    // Courses of small stones keep the earth in place along the edges
    const kerb = rnd();
    for (const e of [-1, 1]) {
      if (kerb < 0.45 && e < 0) continue;
      this.box(w + 0.1, 0.28, 0.32, x, top + 0.38, z + e * (d / 2 - 0.1), this.m.basaltLight, 2);
      this.box(0.32, 0.28, d - 0.5, x + e * (w / 2 - 0.1), top + 0.38, z, this.m.basaltLight, 2);
    }
    if (rnd() < 0.2) this.roofLife(x, top + 0.28, z, rnd);
    this.rooms.push({ x, z, halfW: w / 2, halfD: d / 2, floorY, baseY });
    return top + 0.28;
  }

  private roofLife(x: number, y: number, z: number, rnd: () => number): void {
    if (rnd() < 0.5) {
      // Booth of branches for summer nights
      for (const i of [-1, 1]) for (const j of [-1, 1]) this.box(0.11, 1.9, 0.11, x + i * 1.2, y + 0.95, z + j, this.m.timber, 1);
      this.box(2.9, 0.16, 2.5, x, y + 1.95, z, this.m.reed, 2);
    } else {
      // Flax and fish drying on mats
      this.box(2, 0.05, 1.5, x - 0.4, y + 0.04, z, this.m.reed, 2);
      this.box(1.1, 0.06, 1.3, x + 1.5, y + 0.04, z + 0.3, this.m.cloth, 2);
    }
  }

  /** Doorway on the side facing (nx, nz): basalt jambs, lintel, threshold. */
  door(x: number, z: number, nx: number, nz: number, floorY: number, wide = 1, tall = 1.85): void {
    const ew = nx !== 0;
    const at = (along: number, out: number): [number, number] => (ew ? [x + nx * out, z + along] : [x + along, z + nz * out]);
    const piece = (len: number, h: number, t: number, along: number, out: number, y: number, mat: THREE.Material) => {
      const [px, pz] = at(along, out);
      this.box(ew ? t : len, h, ew ? len : t, px, y, pz, mat, 2);
    };
    const sill = floorY + 0.16;
    piece(wide, tall, 0.12, 0, 0.02, sill + tall / 2, this.m.dark);
    piece(wide + 0.7, 0.3, 0.3, 0, 0.06, sill + tall + 0.15, this.m.basaltLight);
    for (const e of [-1, 1]) piece(0.26, tall, 0.26, e * (wide / 2 + 0.13), 0.05, sill + tall / 2, this.m.basaltLight);
    piece(wide + 0.5, 0.7, 0.62, 0, 0.26, sill - 0.35, this.m.basaltLight);
  }

  /** Slit windows set high, several in a row as in the excavated "window walls". */
  windows(x: number, z: number, nx: number, nz: number, y: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const t = (i - (count - 1) / 2) * 1.1;
      this.box(nx ? 0.1 : 0.42, 0.55, nx ? 0.42 : 0.1, x + (nx ? nx * 0.02 : t), y, z + (nx ? t : nz * 0.02), this.m.dark, 1);
    }
  }

  /** Solid outside stair climbing along (dx, dz) from the courtyard to the roof. */
  stair(x: number, z: number, dx: number, dz: number, floorY: number, topY: number): void {
    const steps = Math.ceil((topY - floorY) / 0.27);
    const rise = (topY - floorY) / steps;
    for (let i = 0; i < steps; i += 1) {
      const h = rise * (i + 1) + 0.9;
      this.box(dx ? 0.34 : 1, h, dx ? 1 : 0.34, x + dx * (i + 0.5) * 0.34, floorY - 0.9 + h / 2, z + dz * (i + 0.5) * 0.34, this.m.basaltLight, 2);
    }
  }

  jar(x: number, y: number, z: number, s = 1): void {
    const g = new THREE.LatheGeometry(
      [[0.02, 0], [0.13, 0.04], [0.25, 0.3], [0.22, 0.52], [0.09, 0.64], [0.12, 0.74]].map(([r, h]) => new THREE.Vector2(r * s, h * s)),
      8,
    );
    this.put(g, x, y, z, this.m.clay);
  }

  /** Clay bread oven with a sooty mouth. */
  oven(x: number, y: number, z: number): void {
    const dome = new THREE.SphereGeometry(0.62, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.scale(1, 1.1, 1);
    this.put(dome, x, y, z, this.m.clay);
    this.put(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 8), x, y + 0.67, z, this.m.dark);
    this.box(0.9, 0.3, 0.7, x + 1, y + 0.15, z, this.m.timber, 1);
  }

  /** Rotary hand mill of basalt: worn lower stone, upper stone, wooden peg. */
  quern(x: number, y: number, z: number): void {
    this.put(new THREE.CylinderGeometry(0.32, 0.36, 0.22, 12), x, y + 0.11, z, this.m.millstone);
    this.put(new THREE.CylinderGeometry(0.29, 0.31, 0.15, 12), x, y + 0.31, z, this.m.millstone);
    this.box(0.06, 0.24, 0.06, x + 0.2, y + 0.48, z, this.m.timber, 1);
  }

  /** Hourglass mill (catillus over meta), the basalt product Capernaum is known for. */
  hourglassMill(x: number, z: number, scale = 1, unfinished = false): void {
    const y = this.getH(x, z);
    const V = (r: number, h: number) => new THREE.Vector2(r * scale, h * scale);
    this.put(new THREE.CylinderGeometry(0.62 * scale, 0.66 * scale, 0.4 * scale, 14), x, y + 0.14 * scale, z, this.m.millstone);
    if (unfinished) return;
    this.put(new THREE.LatheGeometry([V(0.44, 0.38), V(0.2, 0.8), V(0.46, 1.25), V(0.38, 1.26), V(0.12, 0.84)], 14), x, y, z, this.m.millstone);
    for (const r of [0, Math.PI / 2]) this.put(new THREE.BoxGeometry(1.5 * scale, 0.09, 0.09), x, y + 0.82 * scale, z, this.m.timber, r);
  }

  /** Crushing basin with an upright wheel turned on a beam. */
  oilPress(x: number, z: number): void {
    const y = this.getH(x, z);
    this.put(new THREE.CylinderGeometry(1.05, 1.15, 0.75, 16), x, y + 0.28, z, this.m.millstone);
    this.put(new THREE.CylinderGeometry(0.88, 0.88, 0.04, 16), x, y + 0.67, z, this.m.dark);
    this.box(0.16, 1.9, 0.16, x, y + 1.1, z, this.m.timber, 1);
    const wheel = new THREE.CylinderGeometry(0.52, 0.52, 0.26, 14);
    wheel.rotateZ(Math.PI / 2);
    this.put(wheel, x + 0.5, y + 1.18, z, this.m.millstone);
    this.box(3.4, 0.12, 0.12, x + 0.6, y + 1.18, z, this.m.timber, 1);
  }

  /** Basalt wall following the ground, used round courtyards, pens and gardens. */
  wall(ax: number, az: number, bx: number, bz: number, h = 1.7, t = 0.5): void {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 4));
    const rot = -Math.atan2(bz - az, bx - ax);
    for (let i = 0; i < n; i += 1) {
      const f = (i + 0.5) / n;
      const x = ax + (bx - ax) * f;
      const z = az + (bz - az) * f;
      const hx = ((bx - ax) / n) * 0.5;
      const hz = ((bz - az) / n) * 0.5;
      const lo = Math.min(this.getH(x - hx, z - hz), this.getH(x + hx, z + hz), this.getH(x, z)) - 0.45;
      const top = this.getH(x, z) + h;
      this.put(createWorldScaledBoxGeometry(len / n + 0.1, top - lo, t, 3), x, (top + lo) / 2, z, this.m.basalt, rot);
    }
  }

  /**
   * One compound on a grid of cells. `plan` rows run north to south:
   * `#` room, `.` courtyard, `o` courtyard with oven and mill, `s` stair court, ` ` street.
   */
  insula(cx: number, cz: number, plan: ReadonlyArray<string>, cell: readonly [number, number], seed: number): void {
    const rnd = seeded(seed);
    const rows = plan.length;
    const cols = Math.max(...plan.map((r) => r.length));
    const at = (r: number, c: number) => plan[r]?.[c] ?? ' ';
    const X = (c: number) => cx + (c - (cols - 1) / 2) * cell[0];
    const Z = (r: number) => cz + (r - (rows - 1) / 2) * cell[1];
    const open = (v: string) => v === '.' || v === 'o' || v === 's';
    const levels = new Map<string, number>();
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (at(r, c) !== ' ') levels.set(`${r},${c}`, this.ground(X(c), Z(r), cell[0] / 2, cell[1] / 2).max + 0.06);
      }
    }
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const v = at(r, c);
        if (v === ' ') continue;
        const x = X(c);
        const z = Z(r);
        const y = levels.get(`${r},${c}`) ?? 0;
        const sides = [[0, 1, r + 1, c], [0, -1, r - 1, c], [1, 0, r, c + 1], [-1, 0, r, c - 1]] as const;
        if (v === '#') {
          const h = 2.7 + rnd() * 0.75;
          const top = this.room(x, z, cell[0] + 0.02, cell[1] + 0.02, h, y, rnd);
          let doors = 0;
          for (const [nx, nz, rr, cc] of sides) {
            const n = at(rr, cc);
            const fx = x + nx * (cell[0] / 2);
            const fz = z + nz * (cell[1] / 2);
            if (open(n)) {
              if (doors === 0) this.door(fx, fz, nx, nz, Math.max(y, levels.get(`${rr},${cc}`) ?? y));
              else this.windows(fx, fz, nx, nz, y + 1.9, 3);
              doors += 1;
              if (n === 's' && nz !== 0) {
                const court = levels.get(`${rr},${cc}`) ?? y;
                this.stair(fx - cell[0] * 0.44, fz + nz * 0.56, 1, 0, court, top);
              }
            } else if (n === ' ' && rnd() < 0.45) {
              this.windows(fx, fz, nx, nz, y + 2.15, 1 + Math.floor(rnd() * 2));
            }
          }
          continue;
        }
        // Courtyard: basalt cobbles, closed to the street by a wall with one gate
        const lo = this.ground(x, z, cell[0] / 2, cell[1] / 2).min - 0.4;
        this.box(cell[0], y - lo, cell[1], x, (y + lo) / 2, z, this.m.cobble, 4);
        for (const [nx, nz, rr, cc] of sides) {
          if (at(rr, cc) !== ' ') continue;
          const fx = x + nx * (cell[0] / 2 - 0.25);
          const fz = z + nz * (cell[1] / 2 - 0.25);
          const span = nx ? cell[1] : cell[0];
          const part = (span - 1.3) / 2;
          for (const e of [-1, 1]) {
            const o = (e * (1.3 + part)) / 2;
            this.box(nx ? 0.5 : part, 2.6, nx ? part : 0.5, fx + (nx ? 0 : o), y + 0.8, fz + (nx ? o : 0), this.m.basalt);
          }
          this.box(nx ? 0.55 : 1.9, 0.3, nx ? 1.9 : 0.55, fx, y + 2.2, fz, this.m.basaltLight, 2);
        }
        if (v === 'o') {
          this.oven(x + cell[0] * 0.24, y, z + cell[1] * 0.24);
          this.quern(x - cell[0] * 0.22, y, z + cell[1] * 0.1);
        }
        for (let j = 0; j < 2 + Math.floor(rnd() * 3); j += 1) this.jar(x - cell[0] * 0.36 + j * 0.5, y, z + cell[1] * 0.36, 0.85 + rnd() * 0.35);
      }
    }
  }
}

/**
 * Fishing boat on the lines of the first-century hull found at Ginosar (8.2 x 2.3 x 1.2 m):
 * rounded planked shell, fine bow, fuller stern, decks fore and aft. Bow points to -Z, keel at y = -0.45.
 */
export function createGalileeBoatGeometry(): THREE.BufferGeometry {
  const L = 8.2;
  const stations = 14;
  const ribs = 8;
  const half = (t: number) => 1.15 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.9)), 0.62);
  const sheer = (t: number) => 0.72 + 0.62 * Math.pow(Math.abs(t - 0.52) * 2, 2.4);
  const keel = (t: number) => -0.45 + 0.5 * Math.pow(Math.abs(t - 0.5) * 2, 5);
  const shell = (inset: number, flip: boolean) => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let s = 0; s <= stations; s += 1) {
      const t = s / stations;
      const b = Math.max(0.03, half(t) - inset);
      const k = keel(t) + inset;
      const top = sheer(t);
      for (let r = 0; r <= ribs; r += 1) {
        const a = (r / ribs) * Math.PI;
        const c = Math.cos(a);
        pos.push(Math.sign(c) * Math.pow(Math.abs(c), 0.6) * b, top - (top - k) * Math.pow(Math.sin(a), 0.75), (t - 0.5) * (L - inset * 2));
        uv.push((t * L) / 3, r * 0.22);
      }
    }
    for (let s = 0; s < stations; s += 1) {
      for (let r = 0; r < ribs; r += 1) {
        const a = s * (ribs + 1) + r;
        const b = a + ribs + 1;
        idx.push(...(flip ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, a + 1, b, b + 1]));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const parts = [shell(0, false), shell(0.07, true)];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateX(rx);
    g.translate(x, y, z);
    parts.push(g);
  };
  for (let s = 0; s < stations; s += 1) {
    const t0 = s / stations;
    const t1 = (s + 1) / stations;
    for (const e of [-1, 1]) {
      const a = new THREE.Vector3(e * half(t0), sheer(t0), (t0 - 0.5) * L);
      const b = new THREE.Vector3(e * half(t1), sheer(t1), (t1 - 0.5) * L);
      const rail = new THREE.BoxGeometry(0.13, 0.1, a.distanceTo(b) + 0.04);
      rail.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize()));
      rail.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      parts.push(rail);
    }
  }
  box(1.5, 0.07, 1.25, 0, 0.72, -2.85);
  box(1.95, 0.07, 1.6, 0, 0.66, 2.55);
  for (const z of [-1.5, -0.4, 0.9]) box(half(z / L + 0.5) * 2 - 0.1, 0.07, 0.3, 0, 0.5, z);
  box(0.14, 1.1, 0.16, 0, 1.15, -4.05, -0.25);
  box(0.14, 0.95, 0.16, 0, 1.05, 4.02, 0.25);
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(flat, false);
  new Set([...parts, ...flat]).forEach((p) => p.dispose());
  return merged;
}

/** Square sail bellied by the wind, hung from a yard at the origin. */
export function createSailGeometry(w = 4, h = 3.3): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 8, 6);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 1) {
    const u = p.getX(i) / (w / 2);
    const v = (p.getY(i) + h / 2) / h;
    p.setZ(i, -0.75 * (1 - u * u) * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.08)));
    p.setX(i, p.getX(i) * (0.9 + 0.1 * v));
  }
  g.translate(0, -h / 2, 0);
  g.computeVertexNormals();
  return g;
}
