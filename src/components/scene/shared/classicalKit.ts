import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { StaticBoxBatcher, createWorldScaledBoxGeometry } from './sharedGeometry';
import type { HillsideHouseOpts, PlacedHouseRecord } from './sharedHouseKit';
import { createFigureGeometry } from './sharedPeople';

/** Greek and Roman building kit for Athens (AD 50) and Ephesus (AD 55). */
export type ClassicalOrder = 'doric' | 'ionic' | 'corinthian';
type HeightFn = (x: number, z: number) => number;

// ── Materials ─────────────────────────────────────────────────────────────────────────

function patternTexture(size: number, fn: (u: number, v: number) => number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const c = Math.max(0, Math.min(255, Math.round(fn(x / size, y / size) * 255)));
      data.set([c, c, c, 255], (y * size + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Rows of pan tiles with raised cover tiles; u runs along the eaves, v down the slope. */
function tileTexture(): THREE.DataTexture {
  return patternTexture(128, (u, v) => {
    const col = u * 4;
    const row = v * 3;
    const c = col % 1;
    const r = row % 1;
    const cover = c < 0.3 ? 0.84 + 0.16 * Math.sin((c / 0.3) * Math.PI) : 0.74 - 0.06 * Math.cos(((c - 0.3) / 0.7) * Math.PI * 2);
    const gap = c > 0.3 && c < 0.36 ? 0.76 : 1;
    const lip = r > 0.88 ? 0.72 : 1;
    return cover * gap * lip * (0.9 + 0.1 * hash(Math.floor(col) * 7 + Math.floor(row) * 13));
  });
}

/** Tight marble courses: joints are hairlines, tone shifts a little from block to block. */
function marbleTexture(): THREE.DataTexture {
  return patternTexture(256, (u, v) => {
    const row = Math.floor(v * 6);
    const uu = (u * 3 + (row % 2) * 0.5) % 3;
    const block = Math.floor(uu);
    const ju = Math.min(uu % 1, 1 - (uu % 1)) / 3;
    const jv = Math.min((v * 6) % 1, 1 - ((v * 6) % 1)) / 6;
    const joint = Math.min(ju, jv) < 0.004 ? 0.8 : 1;
    const vein = 0.018 * Math.sin((u * 5 + Math.sin(v * 12.56) * 0.7) * 6.283) + 0.012 * Math.sin((v * 9 + u * 2) * 6.283);
    return joint * (0.93 + 0.055 * hash(row * 17 + block * 5 + 1) + vein);
  });
}

export interface ClassicalMaterials {
  marble: THREE.MeshStandardMaterial;
  marbleWarm: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  clayTile: THREE.MeshStandardMaterial;
  marbleTile: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  plasterWarm: THREE.MeshStandardMaterial;
  paintBlue: THREE.MeshStandardMaterial;
  paintRed: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
}

export function createClassicalMaterials(): ClassicalMaterials {
  const tile = tileTexture();
  const block = marbleTexture();
  const std = (color: string, roughness: number, map?: THREE.Texture, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, map: map ?? null });
  return {
    marble: std('#d3c5a8', 0.62, block),
    marbleWarm: std('#c5b28e', 0.72, block),
    stone: std('#a89a7e', 0.92, block),
    clayTile: std('#a5664a', 0.92, tile),
    marbleTile: std('#cdbfa3', 0.7, tile),
    plaster: std('#cbb994', 0.94),
    plasterWarm: std('#b59b75', 0.95),
    paintBlue: std('#5d7592', 0.8),
    paintRed: std('#98523f', 0.82),
    bronze: std('#80643a', 0.42, undefined, 0.7),
    dark: std('#241d18', 0.97),
    wood: std('#6a4a2e', 0.9),
  };
}

// ── Geometry ──────────────────────────────────────────────────────────────────────────

/** Unit columns (base radius 1); height follows the order's classical slenderness. */
export const ORDER_HEIGHT: Record<ClassicalOrder, number> = { doric: 11, ionic: 18, corinthian: 19.5 };

function revolve(profile: ReadonlyArray<[number, number]>, sides: number, flute = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const n = flute > 0 ? sides * 2 : sides;
  const pt = (k: number, i: number) => {
    const a = (i / n) * Math.PI * 2;
    const r = profile[k][0] * (flute > 0 && i % 2 ? 1 - flute : 1);
    return [Math.cos(a) * r, profile[k][1], Math.sin(a) * r];
  };
  for (let k = 0; k < profile.length - 1; k += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = pt(k, i);
      const b = pt(k, i + 1);
      const c = pt(k + 1, i);
      const d = pt(k + 1, i + 1);
      pos.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2).fill(0.3), 2));
  g.computeVertexNormals();
  return g;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((g) => {
    const f = g.index ? g.toNonIndexed() : g;
    if (f !== g) g.dispose();
    return f;
  });
  const m = mergeGeometries(flat, false);
  flat.forEach((g) => g.dispose());
  if (!m) throw new Error('classicalKit merge failed');
  return m;
}

export function createOrderColumn(order: ClassicalOrder): THREE.BufferGeometry {
  const h = ORDER_HEIGHT[order];
  const slab = (w: number, t: number, d: number, y: number) => new THREE.BoxGeometry(w, t, d).translate(0, y, 0);
  if (order === 'doric') {
    return merge([
      revolve([[1, 0], [0.8, h - 1.05]], 11, 0.085),
      revolve([[0.8, h - 1.05], [1.24, h - 0.5]], 10),
      slab(2.55, 0.5, 2.55, h - 0.25),
    ]);
  }
  const base = [slab(2.7, 0.3, 2.7, 0.15), revolve([[1.34, 0.3], [1.3, 0.55], [1, 0.98]], 9)];
  if (order === 'ionic') {
    const volute = (s: number) => {
      const g = new THREE.CylinderGeometry(0.52, 0.52, 1.9, 7);
      g.rotateX(Math.PI / 2);
      return g.translate(s * 1.02, h - 0.72, 0);
    };
    return merge([
      ...base,
      revolve([[1, 0.98], [0.84, h - 1.05]], 9, 0.09),
      volute(-1), volute(1),
      slab(2.1, 0.5, 1.7, h - 0.62),
      slab(2.35, 0.24, 2.1, h - 0.12),
    ]);
  }
  return merge([
    ...base,
    revolve([[1, 0.98], [0.85, h - 2.6]], 12, 0.08),
    revolve([[0.86, h - 2.6], [1.14, h - 1.9], [0.98, h - 1.7], [1.34, h - 0.95], [1.06, h - 0.8], [1.5, h - 0.28]], 8, 0.2),
    slab(2.75, 0.28, 2.75, h - 0.14),
  ]);
}

/**
 * Gable roof shell, ridge along Z, eaves at y = 0. `gable` closes the triangular ends with wall
 * (houses); temples leave them open and add a recessed tympanum instead.
 */
export function createGableRoof(
  width: number, length: number, rise: number, overhang: number, thick: number, tileM = 2.4, gable = false,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], su: number, sv: number) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(0, 0, su, 0, su, sv, 0, 0, su, sv, 0, sv);
  };
  const hw = width / 2;
  const slope = rise / hw;
  const ex = hw + overhang;
  const ey = -slope * overhang;
  const hl = length / 2 + overhang;
  const run = Math.hypot(ex, rise - ey) / tileM;
  const along = (hl * 2) / tileM;
  for (const s of [-1, 1]) {
    const R = (z: number, dy: number) => [0, rise + dy, z];
    const E = (z: number, dy: number) => [s * ex, ey + dy, z];
    const [z0, z1] = s > 0 ? [hl, -hl] : [-hl, hl];
    quad(R(z0, thick), E(z0, thick), E(z1, thick), R(z1, thick), 0, 0);
    // Texture: v runs down the slope, u along the eaves
    uv.splice(uv.length - 12, 12, 0, 0, 0, run, along, run, 0, 0, along, run, along, 0);
    quad(E(z0, thick), E(z0, 0), E(z1, 0), E(z1, thick), 0.05, 0.05);
    if (!gable) quad(R(z1, 0), E(z1, 0), E(z0, 0), R(z0, 0), 0.05, 0.05);
    for (const [z, flip] of [[hl, s > 0], [-hl, s < 0]] as const) {
      if (flip) quad(R(z, thick), R(z, 0), E(z, 0), E(z, thick), 0.05, 0.05);
      else quad(E(z, thick), E(z, 0), R(z, 0), R(z, thick), 0.05, 0.05);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Vertical triangle facing +Z or -Z, used for tympana and house gables. */
export function createGableEnd(width: number, rise: number, z: number, sign: number, tileM = 4): THREE.BufferGeometry {
  const hw = width / 2;
  const g = new THREE.BufferGeometry();
  const p = sign > 0 ? [-hw, 0, z, hw, 0, z, 0, rise, z] : [hw, 0, z, -hw, 0, z, 0, rise, z];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, width / tileM, 0, width / 2 / tileM, rise / tileM], 2));
  g.computeVertexNormals();
  return g;
}

/** A robed figure without paint, for marble and bronze statues and pediment sculpture. */
function statueGeometry(raise: boolean): THREE.BufferGeometry {
  const g = createFigureGeometry(raise ? 'raise' : 'stand');
  g.deleteAttribute('color');
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(0.3), 2));
  return g;
}

// ── Builders ──────────────────────────────────────────────────────────────────────────

export interface FootprintRecord {
  name: string;
  x: number;
  z: number;
  w: number;
  l: number;
  rot: number;
  groundMin: number;
  groundMax: number;
  foundationY: number;
  /** Lowest walkable floor (stylobate or threshold). */
  floorY: number;
  topY: number;
}

export interface TempleSpec {
  name: string;
  x: number;
  z: number;
  /** 0 faces +Z. */
  rot: number;
  width: number;
  length: number;
  front: number;
  side: number;
  order: ClassicalOrder;
  colH: number;
  colR: number;
  steps?: number;
  stepH?: number;
  rise?: number;
  roof?: 'marble' | 'clay' | 'none';
  /** Columns on all sides, front and back, or the front only. */
  plan?: 'peripteral' | 'ends' | 'front';
  /** Second inner row (dipteral). */
  dipteral?: boolean;
  sculpture?: boolean;
  cella?: boolean;
}

export interface StoaSpec {
  name: string;
  x: number;
  z: number;
  /** 0 opens toward +Z. */
  rot: number;
  length: number;
  depth: number;
  order: ClassicalOrder;
  colH: number;
  spacing: number;
  storeys?: 1 | 2;
  steps?: number;
  /** Columns on both long sides, no back wall. */
  open?: boolean;
}

export class ClassicalKit {
  readonly records: FootprintRecord[] = [];
  private columns: Record<ClassicalOrder, THREE.Matrix4[]> = { doric: [], ionic: [], corinthian: [] };

  constructor(
    private group: THREE.Group,
    private batcher: StaticBoxBatcher,
    readonly mats: ClassicalMaterials,
    private getH: HeightFn,
  ) {}

  get columnCount(): number {
    return this.columns.doric.length + this.columns.ionic.length + this.columns.corinthian.length;
  }

  column(order: ClassicalOrder, x: number, y: number, z: number, h: number, r: number, rot = 0): void {
    this.columns[order].push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot),
        new THREE.Vector3(r, h / ORDER_HEIGHT[order], r),
      ),
    );
  }

  /** Local frame helper: +Z is the building's front. */
  frame(x: number, z: number, rot: number) {
    const [c, s] = [Math.cos(rot), Math.sin(rot)];
    const at = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
    return {
      at,
      box: (w: number, h: number, d: number, lx: number, y: number, lz: number, mat: THREE.Material, tile = 5) => {
        const [wx, wz] = at(lx, lz);
        this.batcher.add(this.group, createWorldScaledBoxGeometry(w, h, d, tile, true), wx, y, wz, mat, rot);
      },
      geo: (g: THREE.BufferGeometry, lx: number, y: number, lz: number, mat: THREE.Material, r = 0) => {
        const [wx, wz] = at(lx, lz);
        this.batcher.add(this.group, g, wx, y, wz, mat, rot + r);
      },
    };
  }

  ground(x: number, z: number, w: number, l: number, rot: number): { min: number; max: number } {
    const { at } = this.frame(x, z, rot);
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i <= 8; i += 1) {
      for (let j = 0; j <= 8; j += 1) {
        const h = this.getH(...at((i / 8 - 0.5) * w, (j / 8 - 0.5) * l));
        min = Math.min(min, h);
        max = Math.max(max, h);
      }
    }
    return { min, max };
  }

  private record(name: string, x: number, z: number, w: number, l: number, rot: number, floorY: number, topY: number): FootprintRecord {
    const g = this.ground(x, z, w, l, rot);
    const r = { name, x, z, w, l, rot, groundMin: g.min, groundMax: g.max, foundationY: g.min - 1, floorY, topY };
    this.records.push(r);
    return r;
  }

  /** Raised platform with steps on every side; returns the floor height. */
  private crepidoma(x: number, z: number, rot: number, w: number, l: number, steps: number, stepH: number, mat: THREE.Material): number {
    const pad = steps * 0.8;
    const g = this.ground(x, z, w + pad, l + pad, rot);
    const f = this.frame(x, z, rot);
    const base = g.max + 0.06;
    f.box(w + pad, base - g.min + 1, l + pad, 0, (base + g.min - 1) / 2, 0, this.mats.stone);
    for (let i = 0; i < steps; i += 1) {
      const k = (steps - 1 - i) * 0.8;
      f.box(w + k, stepH, l + k, 0, base + stepH * (i + 0.5), 0, mat);
    }
    return base + steps * stepH;
  }

  temple(s: TempleSpec): FootprintRecord {
    const m = this.mats;
    const f = this.frame(s.x, s.z, s.rot);
    const plan = s.plan ?? 'peripteral';
    const steps = s.steps ?? 3;
    const floor = this.crepidoma(s.x, s.z, s.rot, s.width, s.length, steps, s.stepH ?? 0.45, m.marble);
    const inset = s.colR * 1.35;
    const dx = (s.width - inset * 2) / (s.front - 1);
    const dz = (s.length - inset * 2) / (s.side - 1);
    const put = (lx: number, lz: number) => this.column(s.order, ...this.xyz(f.at(lx, lz), floor), s.colH, s.colR, s.rot);
    const ring = (k: number) => {
      const hx = s.width / 2 - inset - k * dx;
      const hz = s.length / 2 - inset - k * dz;
      const nx = s.front - k * 2;
      const nz = s.side - k * 2;
      for (let i = 0; i < nx; i += 1) {
        put(-hx + i * dx, hz);
        if (plan !== 'front') put(-hx + i * dx, -hz);
      }
      if (plan === 'peripteral') for (let j = 1; j < nz - 1; j += 1) for (const sx of [-1, 1]) put(sx * hx, -hz + j * dz);
    };
    ring(0);
    if (s.dipteral) ring(1);

    const colTop = floor + s.colH;
    const arch = s.colR * 1.5;
    const frieze = s.colR * 1.5;
    if (s.cella !== false) {
      const k = plan === 'peripteral' ? (s.dipteral ? 2 : 1) : 0;
      const cw = s.width - inset * 2 - (plan === 'peripteral' ? dx * 2 * k * 0.92 : 0);
      const frontGap = plan === 'peripteral' ? dz * (k + 0.55) : Math.max(3, s.colR * 5);
      const backGap = plan === 'peripteral' ? dz * (k + 0.3) : plan === 'ends' ? frontGap : 0.2;
      const cl = s.length - inset * 2 - frontGap - backGap;
      const cz = (backGap - frontGap) / 2;
      f.box(cw, s.colH, cl, 0, floor + s.colH / 2, cz, m.marbleWarm, 4);
      const dh = s.colH * 0.72;
      const dw = Math.min(cw * 0.4, dh * 0.5);
      f.box(dw + 0.9, dh + 0.5, 0.3, 0, floor + (dh + 0.5) / 2, cz + cl / 2 + 0.1, m.marble);
      f.box(dw, dh, 0.3, 0, floor + dh / 2, cz + cl / 2 + 0.2, m.bronze);
      // Pronaos columns between the cella and the outer row
      if (plan === 'peripteral' && !s.dipteral && s.front >= 6) {
        for (let i = 1; i < s.front - 1; i += 1) put(-s.width / 2 + inset + i * dx, s.length / 2 - inset - dz * 1.05);
      }
    }
    f.box(s.width - 0.15, arch, s.length - 0.15, 0, colTop + arch / 2, 0, m.marble);
    f.box(s.width - 0.35, frieze, s.length - 0.35, 0, colTop + arch + frieze / 2, 0, s.order === 'doric' ? m.marbleWarm : m.marble);
    if (s.order === 'doric') {
      const tri = (lx: number, lz: number, turned: boolean) =>
        f.box(turned ? 0.22 : s.colR * 0.95, frieze * 0.94, turned ? s.colR * 0.95 : 0.22, lx, colTop + arch + frieze / 2, lz, m.paintBlue);
      for (let i = 0; i <= (s.front - 1) * 2; i += 1) for (const e of [-1, 1]) tri(-s.width / 2 + inset + (i * dx) / 2, e * (s.length / 2 - 0.1), false);
      for (let j = 0; j <= (s.side - 1) * 2; j += 1) for (const e of [-1, 1]) tri(e * (s.width / 2 - 0.1), -s.length / 2 + inset + (j * dz) / 2, true);
    }
    const eave = colTop + arch + frieze;
    let top = eave;
    if (s.roof !== 'none') {
      const over = s.colR * 0.9;
      const rise = s.rise ?? s.width * 0.135;
      f.box(s.width + over * 2, 0.38, s.length + over * 2, 0, eave + 0.19, 0, m.marble);
      const mat = s.roof === 'clay' ? m.clayTile : m.marbleTile;
      f.geo(createGableRoof(s.width, s.length, rise, over, 0.42), 0, eave + 0.38 + (rise / (s.width / 2)) * over, 0, mat);
      const ty = eave + 0.38;
      for (const e of [-1, 1]) {
        f.geo(createGableEnd(s.width, rise, e * (s.length / 2 - 0.55), e), 0, ty + (rise / (s.width / 2)) * over, 0, m.paintRed);
        f.box(s.width, (rise / (s.width / 2)) * over + 0.02, 0.2, 0, ty + ((rise / (s.width / 2)) * over) / 2, e * (s.length / 2 - 0.55), m.paintRed);
        if (s.sculpture) {
          for (let i = -4; i <= 4; i += 1) {
            const h = (rise * (1 - Math.abs(i) / 5.1) + 0.35) * 0.86;
            const g = statueGeometry(i % 3 === 0);
            const k = h / (i % 3 === 0 ? 1.95 : 1.72);
            g.scale(k * 1.15, k, k * 0.8);
            f.geo(g, (i / 4.9) * (s.width / 2), ty, e * (s.length / 2 - 0.15), m.marble, e > 0 ? 0 : Math.PI);
          }
        }
      }
      top = ty + rise;
    }
    return this.record(s.name, s.x, s.z, s.width, s.length, s.rot, floor, top);
  }

  private xyz([x, z]: [number, number], y: number): [number, number, number] {
    return [x, y, z];
  }

  stoa(s: StoaSpec): FootprintRecord {
    const m = this.mats;
    const f = this.frame(s.x, s.z, s.rot);
    const floor = this.crepidoma(s.x, s.z, s.rot, s.length, s.depth, s.steps ?? 2, 0.32, m.marble);
    const n = Math.max(3, Math.round((s.length - 1.6) / s.spacing) + 1);
    const step = (s.length - 1.6) / (n - 1);
    let y = floor;
    for (let st = 0; st < (s.storeys ?? 1); st += 1) {
      const order = st === 0 ? s.order : 'ionic';
      const h = st === 0 ? s.colH : s.colH * 0.84;
      const r = h / (ORDER_HEIGHT[order] * 1.02);
      for (let i = 0; i < n; i += 1) {
        const lx = -s.length / 2 + 0.8 + i * step;
        this.column(order, ...this.xyz(f.at(lx, s.depth / 2 - 0.8), y), h, r, s.rot);
        if (s.open) this.column(order, ...this.xyz(f.at(lx, -s.depth / 2 + 0.8), y), h, r, s.rot);
        else if (i % 3 === 1 && s.depth > 12) this.column('ionic', ...this.xyz(f.at(lx, 0), y), h, r * 0.72, s.rot);
      }
      if (!s.open) {
        f.box(s.length, h, 0.8, 0, y + h / 2, -s.depth / 2 + 0.4, m.marbleWarm);
        for (const e of [-1, 1]) f.box(0.8, h, s.depth - 1.8, e * (s.length / 2 - 0.4), y + h / 2, -0.9, m.marbleWarm);
        for (let i = 1; i < n - 1; i += 2) {
          f.box(1.3, h * 0.55, 0.12, -s.length / 2 + 0.8 + i * step, y + h * 0.275, -s.depth / 2 + 0.86, m.dark);
        }
      }
      if (st > 0) f.box(s.length - 1, 0.9, 0.14, 0, y + 0.45, s.depth / 2 - 0.8, m.marble, 2);
      y += h;
      f.box(s.length, 1.15, s.depth, 0, y + 0.575, 0, m.marble);
      y += 1.15;
    }
    const over = 0.55;
    const rise = s.depth * 0.17;
    f.box(s.length + over * 2, 0.26, s.depth + over * 2, 0, y + 0.13, 0, m.marble);
    const k = (rise / (s.depth / 2)) * over;
    f.geo(createGableRoof(s.depth, s.length, rise, over, 0.3), 0, y + 0.26 + k, 0, m.clayTile, Math.PI / 2);
    const end = this.frame(s.x, s.z, s.rot + Math.PI / 2);
    for (const e of [-1, 1]) {
      end.geo(createGableEnd(s.depth + over * 1.6, rise + k * 0.9, e * (s.length / 2 - 0.1), e), 0, y + 0.26, 0, m.marbleWarm);
    }
    return this.record(s.name, s.x, s.z, s.length, s.depth, s.rot, floor, y + rise + 0.3);
  }

  /** Round building: closed drum (Tholos) or ring of columns (monopteros). */
  rotunda(name: string, x: number, z: number, r: number, h: number, order: ClassicalOrder | null, n = 9, clay = true): FootprintRecord {
    const m = this.mats;
    const g = this.ground(x, z, r * 2 + 1, r * 2 + 1, 0);
    const base = g.max + 0.06;
    const cyl = (rt: number, rb: number, hh: number, y: number, mat: THREE.Material, open = false) =>
      this.batcher.add(this.group, new THREE.CylinderGeometry(rt, rb, hh, 28, 1, open), x, y, z, mat);
    cyl(r + 0.9, r + 0.9, base - g.min + 1, (base + g.min - 1) / 2, m.stone);
    cyl(r + 0.7, r + 0.7, 0.35, base + 0.17, m.marble);
    cyl(r + 0.25, r + 0.25, 0.35, base + 0.52, m.marble);
    const floor = base + 0.7;
    if (order) {
      const cr = h / ORDER_HEIGHT[order];
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2;
        this.column(order, x + Math.cos(a) * (r - cr), floor, z + Math.sin(a) * (r - cr), h, cr, -a);
      }
      cyl(r * 0.16, r * 0.2, 0.9, floor + 0.45, m.marble);
    } else {
      cyl(r, r, h, floor + h / 2, m.marbleWarm, true);
      this.batcher.add(this.group, createWorldScaledBoxGeometry(0.5, h * 0.66, 1.9, 2), x + r - 0.1, floor + h * 0.33, z, m.dark);
    }
    cyl(r + 0.1, r + 0.1, 0.9, floor + h + 0.45, m.marble);
    cyl(r + 0.45, r + 0.45, 0.25, floor + h + 1.02, m.marble);
    this.batcher.add(this.group, new THREE.ConeGeometry(r + 0.55, r * 0.5, 28), x, floor + h + 1.14 + r * 0.25, z, clay ? m.clayTile : m.marbleTile);
    return this.record(name, x, z, r * 2, r * 2, 0, floor, floor + h + 1.1 + r * 0.5);
  }

  /** Statue on a pedestal, standing on the lowest corner of its own footprint. */
  statue(x: number, z: number, rot: number, h: number, mat: THREE.Material, y?: number, raise = false): void {
    const g = this.ground(x, z, h * 0.5, h * 0.5, rot);
    const base = y ?? g.max + 0.05;
    const ph = h * 0.55;
    const f = this.frame(x, z, rot);
    f.box(h * 0.5, ph + (y === undefined ? base - g.min + 0.5 : 0), h * 0.5, 0, y === undefined ? (base + ph + g.min - 0.5) / 2 : base + ph / 2, 0, this.mats.marble, 2);
    f.box(h * 0.58, h * 0.06, h * 0.58, 0, base + ph, 0, this.mats.marble, 2);
    const s = statueGeometry(raise);
    s.scale(h / 1.72, h / 1.72, h / 1.72);
    f.geo(s, 0, base + ph + h * 0.03, 0, mat);
  }

  /** Stone seating bowl. `rot` 0 looks toward +Z (stage side); the seats rise toward -Z. */
  theatre(name: string, t: TheatreSpec): FootprintRecord {
    const m = this.mats;
    const f = this.frame(t.x, t.z, t.rot);
    const dr = (t.rOut - t.rIn) / t.tiers;
    const dy = t.rise / t.tiers;
    const prof: Array<[number, number]> = [];
    for (let i = 0; i < t.tiers; i += 1) {
      const gap = i === Math.floor(t.tiers * 0.55) ? 0.45 : 0; // walkway between the seating blocks
      prof.push([t.rIn + dr * i, dy * i], [t.rIn + dr * (i + gap), dy * i], [t.rIn + dr * (i + gap), dy * (i + 1)]);
    }
    prof.push([t.rOut, t.rise], [t.rOut, t.rise + 1.3], [t.rOut + 1.1, t.rise + 1.3], [t.rOut + 1.1, -3]);
    const seg = 40;
    const pos: number[] = [];
    const uv: number[] = [];
    const a0 = -Math.PI / 2 - t.half;
    const P = (k: number, i: number) => {
      const a = a0 + (i / seg) * t.half * 2;
      return [Math.cos(a) * prof[k][0], prof[k][1], Math.sin(a) * prof[k][0]];
    };
    for (let k = 0; k < prof.length - 1; k += 1) {
      for (let i = 0; i < seg; i += 1) {
        const [a, b, c, d] = [P(k, i), P(k, i + 1), P(k + 1, i), P(k + 1, i + 1)];
        pos.push(...a, ...b, ...c, ...b, ...d, ...c);
        const u0 = (i * t.half * 2 * prof[k][0]) / seg / 5;
        const u1 = ((i + 1) * t.half * 2 * prof[k][0]) / seg / 5;
        const v1 = Math.hypot(prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]) / 5;
        uv.push(u0, 0, u1, 0, u0, v1, u1, 0, u1, v1, u0, v1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    f.geo(g, 0, t.y, 0, m.stone);
    // Radial stairways
    for (let i = 0; i <= 8; i += 1) {
      const a = a0 + (i / 8) * t.half * 2 * 0.97 + t.half * 0.03;
      for (let k = 0; k < t.tiers; k += 1) {
        const r = t.rIn + dr * (k + 0.5);
        const b = new THREE.BoxGeometry(dr, dy * 0.5 + 0.12, 0.9);
        b.rotateY(-a);
        f.geo(b, Math.cos(a) * r, t.y + dy * (k + 1) + 0.12, Math.sin(a) * r, m.marble);
      }
    }
    // Retaining walls at both ends of the seats, stepped with the slope
    for (const e of [-1, 1]) {
      const a = -Math.PI / 2 + e * (t.half + 0.02);
      for (let k = 0; k < 8; k += 1) {
        const r0 = t.rIn + ((t.rOut + 1 - t.rIn) * k) / 8;
        const r1 = t.rIn + ((t.rOut + 1 - t.rIn) * (k + 1)) / 8;
        const h = (t.rise * (k + 1)) / 8 + 1.2;
        const b = createWorldScaledBoxGeometry(r1 - r0, h + 4, 1.4, 4, true);
        b.rotateY(-a);
        f.geo(b, (Math.cos(a) * (r0 + r1)) / 2, t.y + (h - 4) / 2, (Math.sin(a) * (r0 + r1)) / 2, m.stone);
      }
    }
    // Orchestra floor and stage building
    const fl = new THREE.CylinderGeometry(t.rIn, t.rIn, 1, 32);
    f.geo(fl, 0, t.y - 0.42, 0, m.marbleWarm);
    const sz = t.rIn * 0.95 + 5;
    const sw = t.rIn * 3.1;
    f.box(sw, 4.4, 4, 0, t.y - 0.4, sz - 3, m.marble);
    f.box(sw, t.stageH + 3, 6, 0, t.y + (t.stageH - 3) / 2, sz + 2, m.marbleWarm);
    const n = 8;
    for (let st = 0; st < t.storeys; st += 1) {
      const h = (t.stageH - 1.8) / t.storeys - 0.8;
      const y = t.y + 1.8 + st * (h + 0.8);
      for (let i = 0; i < n; i += 1) {
        this.column(st === 0 ? 'ionic' : 'corinthian', ...this.xyz(f.at(-sw / 2 + 1.2 + (i * (sw - 2.4)) / (n - 1), sz - 1.7), y), h, h / 18.5, t.rot);
      }
      f.box(sw, 0.8, 1.7, 0, y + h + 0.4, sz - 1.7, m.marble);
      for (const dx of [-0.28, 0, 0.28]) f.box(st ? 1.8 : 2.2, h * 0.7, 0.14, dx * sw, y + h * 0.35, sz - 1.02, m.dark);
    }
    f.geo(createGableRoof(6, sw, 1.3, 0.5, 0.3), 0, t.y + t.stageH + 0.15, sz + 2, m.clayTile, Math.PI / 2);
    return this.record(name, t.x, t.z, t.rIn, t.rIn, t.rot, t.y + 0.08, t.y + t.rise);
  }

  /** Emits every column as one instanced mesh per order. */
  flush(): void {
    for (const order of ['doric', 'ionic', 'corinthian'] as const) {
      const list = this.columns[order];
      if (list.length === 0) continue;
      const im = new THREE.InstancedMesh(createOrderColumn(order), this.mats.marble, list.length);
      list.forEach((mx, i) => im.setMatrixAt(i, mx));
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true;
      im.receiveShadow = true;
      im.name = `columns-${order}`;
      this.group.add(im);
    }
  }
}

export interface TheatreSpec {
  /** Metres over which the banks beside the seats meet the ground (default 7). */
  bank?: number;
  x: number;
  z: number;
  rot: number;
  /** Orchestra level. */
  y: number;
  rIn: number;
  rOut: number;
  rise: number;
  tiers: number;
  /** Half-angle of the seating fan, radians. */
  half: number;
  stageH: number;
  storeys: number;
}

/** Cuts and fills terrain so a theatre's seats rest on the hillside. */
export function carveTheatre(h: number, x: number, z: number, t: TheatreSpec): number {
  const [c, s] = [Math.cos(t.rot), Math.sin(t.rot)];
  const dx = x - t.x;
  const dz = z - t.z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const r = Math.hypot(lx, lz);
  const reach = t.rOut + 16;
  if (r > reach) return h;
  const off = Math.abs(Math.atan2(lx, -lz));
  const side = Math.max(0, off - t.half) * r;
  const seat = t.y - 0.9 + t.rise * Math.max(0, Math.min(1, (r - t.rIn) / (t.rOut - t.rIn)));
  const wr = 1 - Math.max(0, Math.min(1, (r - t.rOut - 2) / 14));
  // Gentler banks start outside the stage building, so they never bury it
  const bank = 7 + ((t.bank ?? 7) - 7) * Math.max(0, Math.min(1, (r - t.rIn * 1.9) / (t.rIn * 1.1)));
  const inFan = Math.max(0, 1 - side / bank) * wr;
  const floor = t.y - 0.9;
  const inFront = r < t.rIn * 2.6 ? 1 : Math.max(0, 1 - (r - t.rIn * 2.6) / 12);
  const front = h + (floor - h) * Math.min(1, inFront) * Math.min(1, side / 7);
  return front * (1 - inFan) + seat * inFan;
}

/** Tile-roofed town house around a small court: `houseBuilder` for `populateWalledCityFabric`. */
export function createTiledHouseBuilder(mats: ClassicalMaterials) {
  return (group: THREE.Group, batcher: StaticBoxBatcher, o: HillsideHouseOpts): PlacedHouseRecord => {
    const { x, z, w, d, h, rot, getH } = o;
    const [c, s] = [Math.cos(rot), Math.sin(rot)];
    const at = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
    let minY = getH(x, z);
    let maxY = minY;
    for (const sx of [-0.52, 0.52]) {
      for (const sz of [-0.52, 0.52]) {
        const y = getH(...at(sx * w, sz * d));
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    const doorX = -w * 0.18;
    const [doorWX, doorWZ] = at(doorX, d * 0.5 + 0.35);
    const doorGroundY = getH(doorWX, doorWZ);
    const doorSillY = Math.max(doorGroundY, minY) + 0.3;
    const baseBottomY = minY - 1.4;
    const eave = Math.max(doorSillY + h, maxY + 2.6);
    const box = (bw: number, top: number, bd: number, lx: number, lz: number, mat: THREE.Material, bot = baseBottomY) => {
      const [wx, wz] = at(lx, lz);
      batcher.add(group, createWorldScaledBoxGeometry(bw, top - bot, bd, 4, true), wx, (top + bot) / 2, wz, mat, rot);
    };
    const roof = (rw: number, rl: number, y: number, lx: number, lz: number, turn: boolean, wall: THREE.Material) => {
      const [wx, wz] = at(lx, lz);
      const rise = rw * 0.2;
      const r = rot + (turn ? Math.PI / 2 : 0);
      batcher.add(group, createGableRoof(rw, rl, rise, 0.35, 0.2, 2.4, true), wx, y + 0.1, wz, mats.clayTile, r);
      for (const e of [-1, 1]) batcher.add(group, createGableEnd(rw, rise, (e * rl) / 2, e), wx, y, wz, wall, r);
    };
    const kind = ((o.archetype % 5) + 5) % 5;
    const wall = kind % 2 ? mats.plaster : mats.plasterWarm;
    if (kind < 3) {
      // Main range at the back, side wing, walled court open to the sky
      const md = d * 0.44;
      const ww = w * 0.34;
      const low = Math.max(doorSillY + h * 0.68, maxY + 2);
      const sx = kind === 1 ? -1 : 1;
      box(w, eave, md, 0, -d / 2 + md / 2, wall);
      roof(md, w, eave, 0, -d / 2 + md / 2, true, wall);
      box(ww, low, d - md, (sx * (w - ww)) / 2, md / 2, wall);
      roof(ww, d - md, low, (sx * (w - ww)) / 2, md / 2, false, wall);
      box(w - ww, doorSillY + 2.3, 0.4, (-sx * ww) / 2, d / 2 - 0.2, wall);
      box(0.4, doorSillY + 2.3, d - md, (-sx * (w - 0.4)) / 2, md / 2, wall);
    } else {
      box(w, eave, d, 0, 0, wall);
      roof(Math.min(w, d), Math.max(w, d), eave, 0, 0, w > d, wall);
      const [wx, wz] = at(w * 0.24, d / 2 + 0.02);
      batcher.add(group, createWorldScaledBoxGeometry(0.7, 0.8, 0.12, 2, true), wx, doorSillY + Math.min(h - 0.8, 2.3), wz, mats.dark, rot);
    }
    const [px, pz] = at(doorX, d / 2 + 0.03);
    batcher.add(group, createWorldScaledBoxGeometry(1.15, 1.95, 0.14, 2, true), px, doorSillY + 0.97, pz, mats.wood, rot);
    box(1.6, doorSillY, 0.7, doorX, d / 2 + 0.3, mats.stone, Math.min(doorGroundY, minY) - 0.5);
    return {
      x, z, w, d, rot,
      minCornerY: minY,
      baseBottomY,
      doorWX, doorWZ, doorSillY, doorGroundY,
      padTopY: minY,
      padExposedM: 0,
      rawPadExposedM: 0,
      unclampedSlopeM: maxY - minY,
      detail: 'lot',
    };
  };
}

/** Retaining or boundary wall along a path, each short run founded on its own lowest ground. */
export function addRunningWall(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  path: ReadonlyArray<[number, number]>,
  topY: (x: number, z: number) => number,
  thick: number,
  getH: HeightFn,
  mat: THREE.Material,
  seg = 6,
): Array<{ x: number; z: number; bottom: number; top: number }> {
  const out: Array<{ x: number; z: number; bottom: number; top: number }> = [];
  for (let i = 0; i < path.length - 1; i += 1) {
    const [ax, az] = path[i];
    const [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / seg));
    const rot = -Math.atan2(bz - az, bx - ax);
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.5) / n;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      const l = len / n + thick * 0.4;
      let lo = Infinity;
      for (const e of [-0.5, 0, 0.5]) {
        for (const q of [-0.6, 0, 0.6]) {
          lo = Math.min(lo, getH(x + Math.cos(rot) * e * l + Math.sin(rot) * q * thick, z - Math.sin(rot) * e * l + Math.cos(rot) * q * thick));
        }
      }
      const top = topY(x, z);
      const bottom = lo - 1;
      if (top - bottom < 0.5) continue;
      batcher.add(group, createWorldScaledBoxGeometry(l, top - bottom, thick, 5, true), x, (top + bottom) / 2, z, mat, rot);
      out.push({ x, z, bottom, top });
    }
  }
  return out;
}
