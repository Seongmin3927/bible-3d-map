import * as THREE from 'three';
import type { StaticBoxBatcher } from '../shared/sharedGeometry';

/** Common cubit used for the whole sanctuary, metres. */
export const CUBIT = 0.48;

/** Measures of Exodus 26-27, 30 in cubits. */
export const TABERNACLE_CUBITS = {
  court: [100, 50, 5],
  gate: 20,
  tent: [30, 10, 10],
  mostHoly: 10,
  altar: [5, 5, 3],
  ark: [2.5, 1.5, 1.5],
  table: [2, 1, 1.5],
  incense: [1, 1, 2],
} as const;

export interface TabernacleLayout {
  /** Court posts, going round from the south-west corner. */
  posts: Array<[number, number]>;
  tent: { west: number; east: number; halfWidth: number; height: number };
  veilX: number;
  altar: [number, number, number];
  laver: [number, number, number];
  ark: [number, number, number];
  lampstand: [number, number, number];
  table: [number, number, number];
  incense: [number, number, number];
}

/** Court entered from the east (+X), Most Holy Place at the west end. */
export function tabernacleLayout(cx: number, cy: number, cz: number): TabernacleLayout {
  const L = TABERNACLE_CUBITS.court[0] * CUBIT;
  const W = TABERNACLE_CUBITS.court[1] * CUBIT;
  const step = (5 * CUBIT);
  const posts: Array<[number, number]> = [];
  for (let i = 0; i < 20; i += 1) posts.push([cx - L / 2 + i * step, cz + W / 2]);
  for (let i = 0; i < 10; i += 1) posts.push([cx + L / 2, cz + W / 2 - i * step]);
  for (let i = 0; i < 20; i += 1) posts.push([cx + L / 2 - i * step, cz - W / 2]);
  for (let i = 0; i < 10; i += 1) posts.push([cx - L / 2, cz - W / 2 + i * step]);
  const west = cx - 20;
  const east = west + TABERNACLE_CUBITS.tent[0] * CUBIT;
  const veilX = west + TABERNACLE_CUBITS.mostHoly * CUBIT;
  return {
    posts,
    tent: { west, east, halfWidth: (TABERNACLE_CUBITS.tent[1] * CUBIT) / 2, height: TABERNACLE_CUBITS.tent[2] * CUBIT },
    veilX,
    altar: [cx + 13, cy, cz],
    laver: [cx + 3.2, cy, cz],
    ark: [(west + veilX) / 2, cy, cz],
    lampstand: [veilX + 4.2, cy, cz + 1.45],
    table: [veilX + 4.2, cy, cz - 1.5],
    incense: [veilX + 1.1, cy, cz],
  };
}

export function addTabernacle(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  cx: number,
  cy: number,
  cz: number,
  open: boolean,
): TabernacleLayout {
  const t = tabernacleLayout(cx, cy, cz);
  const std = (color: string, roughness = 0.94, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const linen = std('#cfc4aa');
  const blue = std('#2b3c66');
  const purple = std('#56304f');
  const scarlet = std('#7d2b25');
  const gold = std('#b88a38', 0.36, 0.72);
  const silver = std('#a9abad', 0.4, 0.7);
  const bronze = std('#80552d', 0.46, 0.68);
  const wood = std('#5f452c');
  const goatHair = std('#2f2822', 0.99);
  const ramSkin = std('#6e3326', 0.96);
  const outerSkin = std('#5b5347', 0.97);
  const rope = std('#8a7550', 0.98);
  const sand = std('#a98d66', 0.99);
  const ash = std('#2a211b', 0.99);
  const bread = std('#a5804f', 0.95);
  const lamp = new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ff9a2e', emissiveIntensity: open ? 2.2 : 0.6 });

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rot = 0) =>
    batcher.add(group, new THREE.BoxGeometry(w, h, d), x, y, z, m, rot);
  const geo = (g: THREE.BufferGeometry, x: number, y: number, z: number, m: THREE.Material, rot = 0) => batcher.add(group, g, x, y, z, m, rot);
  const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, m: THREE.Material, n = 8) =>
    geo(new THREE.CylinderGeometry(r1, r0, h, n), x, y + h / 2, z, m);
  const line = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, m: THREE.Material, n = 4) => {
    const d = new THREE.Vector3(bx - ax, by - ay, bz - az);
    const g = new THREE.CylinderGeometry(r, r, d.length(), n, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    geo(g, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, m);
  };

  // ── Court: 60 posts on bronze bases, silver bands, linen hangings of five cubits ────
  const H = TABERNACLE_CUBITS.court[2] * CUBIT;
  const halfL = (TABERNACLE_CUBITS.court[0] * CUBIT) / 2;
  const halfGate = (TABERNACLE_CUBITS.gate * CUBIT) / 2;
  box(halfL * 2 + 2, 0.16, 27, cx, cy - 0.04, cz, sand);
  t.posts.forEach(([x, z], i) => {
    const [nx, nz] = t.posts[(i + 1) % t.posts.length];
    cyl(0.2, 0.17, 0.2, x, cy, z, bronze);
    cyl(0.07, 0.06, H + 0.1, x, cy, z, wood, 7);
    cyl(0.1, 0.1, 0.16, x, cy + H + 0.06, z, silver, 7);
    line(x, cy + H, z, nx, cy + H, nz, 0.022, silver, 4);
    const ox = Math.abs(Math.abs(x - cx) - halfL) < 0.01 ? Math.sign(x - cx) : 0;
    const oz = Math.abs(Math.abs(z - cz) - 12) < 0.01 ? Math.sign(z - cz) : 0;
    line(x, cy + H, z, x + ox * 1.5, cy + 0.05, z + oz * 1.5, 0.014, rope, 3);
    box(0.06, 0.24, 0.06, x + ox * 1.5, cy + 0.1, z + oz * 1.5, bronze);
    const midZ = (z + nz) / 2;
    const atGate = x > cx + halfL - 0.01 && nx > cx + halfL - 0.01 && Math.abs(midZ - cz) < halfGate;
    if (atGate) return;
    // Each hanging sags a little between its hooks
    const len = Math.hypot(nx - x, nz - z);
    const g = new THREE.PlaneGeometry(len, H - 0.16, 5, 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k += 1) {
      const u = p.getX(k) / len + 0.5;
      const v = p.getY(k) / (H - 0.16) + 0.5;
      const dip = Math.sin(Math.PI * u);
      p.setY(k, p.getY(k) - dip * 0.07 * v);
      p.setZ(k, dip * 0.11 * (1 - v * 0.6) * (i % 2 ? 1 : -1));
    }
    g.computeVertexNormals();
    linen.side = THREE.DoubleSide;
    geo(g, (x + nx) / 2, cy + H / 2 + 0.02, midZ, linen, -Math.atan2(nz - z, nx - x));
  });
  // One embroidered screen across the gate (27:16)
  const weave = [blue, purple, scarlet, linen];
  const strips = 40;
  for (let i = 0; i < strips; i += 1) {
    const w = (halfGate * 2) / strips;
    box(0.05 + (i % 2) * 0.02, H - 0.2, w, cx + halfL, cy + H / 2, cz - halfGate + (i + 0.5) * w, weave[i % 4]);
  }

  // ── Bronze altar: hollow, horned, ringed for its poles (27:1-8) ─────────────────────
  const [ax, , az] = t.altar;
  const A = TABERNACLE_CUBITS.altar[0] * CUBIT;
  const AH = TABERNACLE_CUBITS.altar[2] * CUBIT;
  for (const e of [-1, 1]) {
    box(A, AH, 0.12, ax, cy + AH / 2, az + e * (A / 2 - 0.06), bronze);
    box(0.12, AH, A, ax + e * (A / 2 - 0.06), cy + AH / 2, az, bronze);
    box(A + 0.3, 0.07, 0.2, ax, cy + AH * 0.5, az + e * (A / 2 + 0.06), bronze);
    box(0.2, 0.07, A + 0.3, ax + e * (A / 2 + 0.06), cy + AH * 0.5, az, bronze);
    line(ax - 2.3, cy + AH * 0.62, az + e * (A / 2 + 0.16), ax + 2.3, cy + AH * 0.62, az + e * (A / 2 + 0.16), 0.06, bronze, 6);
    for (let i = 0; i < 7; i += 1) {
      box(0.035, AH * 0.42, 0.03, ax - 1 + i * 0.333, cy + AH * 0.25, az + e * (A / 2 + 0.01), ash);
      box(0.03, AH * 0.42, 0.035, ax + e * (A / 2 + 0.01), cy + AH * 0.25, az - 1 + i * 0.333, ash);
    }
    for (const q of [-1, 1]) {
      const horn = new THREE.ConeGeometry(0.15, 0.42, 4);
      horn.rotateY(Math.PI / 4);
      geo(horn, ax + e * (A / 2 - 0.12), cy + AH + 0.2, az + q * (A / 2 - 0.12), bronze);
    }
  }
  box(A - 0.2, AH - 0.25, A - 0.2, ax, cy + (AH - 0.25) / 2, az, ash);
  for (let i = 0; i < 5; i += 1) line(ax - 0.85, cy + AH - 0.14 + (i % 2) * 0.12, az - 0.6 + i * 0.3, ax + 0.85, cy + AH - 0.1, az - 0.5 + i * 0.25, 0.08, wood, 6);
  // Earth bank, no steps (20:26)
  const ramp = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(3.6, 0), new THREE.Vector2(0, AH * 0.55)]);
  const bank = new THREE.ExtrudeGeometry(ramp, { depth: 1.8, bevelEnabled: false });
  bank.translate(0, 0, -0.9);
  geo(bank, ax, cy, az + A / 2 + 0.05, sand, -Math.PI / 2);

  const [lx, , lz] = t.laver;
  geo(new THREE.LatheGeometry([[0, 0], [0.5, 0.02], [0.3, 0.2], [0.18, 0.62], [0.34, 0.8], [0.78, 1.02], [0.86, 1.22], [0.78, 1.2], [0.6, 1.04], [0, 1]].map(([r, h]) => new THREE.Vector2(r, h)), 18), lx, cy, lz, bronze);
  geo(new THREE.CylinderGeometry(0.76, 0.76, 0.02, 18), lx, cy + 1.14, lz, std('#31525a', 0.12, 0.2));

  // ── Tent of meeting ─────────────────────────────────────────────────────────────────
  const { west, east, halfWidth: hw, height: th } = t.tent;
  const len = east - west;
  const board = len / 20;
  for (const e of [-1, 1]) {
    for (let i = 0; i < 20; i += 1) {
      const x = west + (i + 0.5) * board;
      box(board - 0.03, 0.26, 0.3, x, cy + 0.13, cz + e * hw, silver);
      if (open && e > 0) continue;
      box(board - 0.03, th - 0.2, 0.12, x, cy + th / 2 + 0.1, cz + e * hw, gold);
    }
    if (!(open && e > 0)) for (const y of [0.2, 0.5, 0.8]) line(west, cy + th * y, cz + e * (hw - 0.12), east, cy + th * y, cz + e * (hw - 0.12), 0.05, gold, 6);
  }
  for (let i = 0; i < 8; i += 1) {
    box(0.12, th - 0.2, (hw * 2) / 8 - 0.03, west, cy + th / 2 + 0.1, cz - hw + ((i + 0.5) * hw * 2) / 8, gold);
    box(0.3, 0.26, (hw * 2) / 8 - 0.03, west, cy + 0.13, cz - hw + ((i + 0.5) * hw * 2) / 8, silver);
  }
  // Coverings (26:1-14), each layer a little shorter so all four can be read at the front
  const layers: ReadonlyArray<readonly [THREE.Material, number, number, number]> = [
    [linen, 0.12, 0.5, 0.14],
    [goatHair, 0.2, 0.05, 0.1],
    [ramSkin, 0.27, 1.5, -0.35],
    [outerSkin, 0.34, 2.3, -0.75],
  ];
  for (const [m, out, hem, front] of layers) {
    const l = len + 0.35 + front;
    const x = (west - 0.35 + east + front) / 2;
    const h = th + out - hem;
    for (const e of [-1, 1]) {
      if (open && e > 0) continue;
      const side = new THREE.BoxGeometry(l, h, 0.05);
      side.rotateX(-e * (hem < 0.1 ? 0.07 : 0.025));
      geo(side, x, cy + hem + h / 2, cz + e * (hw + out + (hem < 0.1 ? 0.15 : 0.03)), m);
    }
    box(0.05, h, hw * 2 + out * 2, west - out, cy + hem + h / 2, cz, m);
    if (!open) box(l, 0.06, (hw + out) * 2 + 0.06, x, cy + th + out, cz, m);
  }
  for (let i = 0; i < 7; i += 1) {
    for (const e of [-1, 1]) {
      if (open && e > 0) continue;
      const x = west + 0.6 + i * 2.2;
      line(x, cy + 1.6, cz + e * (hw + 0.34), x, cy + 0.05, cz + e * (hw + 2), 0.016, rope, 3);
      box(0.06, 0.22, 0.06, x, cy + 0.1, cz + e * (hw + 2), bronze);
    }
  }
  // Entrance: five gilded pillars on bronze and a woven screen, drawn aside when opened (26:36-37)
  const cloth = (x: number, half: number, top: number, n: number, drawn: boolean) => {
    for (let i = 0; i < n; i += 1) {
      const f = (i + 0.5) / n;
      if (drawn && f > 0.42 && f < 1) continue;
      box(0.05 + (i % 2) * 0.03, top, (half * 2) / n, x, cy + top / 2 + 0.05, cz - half + f * half * 2, weave[i % 4]);
    }
  };
  for (let i = 0; i < 5; i += 1) {
    const z = cz - hw + 0.25 + (i * (hw * 2 - 0.5)) / 4;
    cyl(0.2, 0.17, 0.2, east + 0.1, cy, z, bronze);
    cyl(0.1, 0.09, th - 0.1, east + 0.1, cy, z, gold, 9);
  }
  cloth(east + 0.26, hw - 0.1, th - 0.5, 20, open);
  // Veil before the Most Holy Place on four pillars of silver base (26:31-33)
  for (let i = 0; i < 4; i += 1) {
    const z = cz - hw + 0.5 + (i * (hw * 2 - 1)) / 3;
    cyl(0.18, 0.15, 0.2, t.veilX, cy, z, silver);
    cyl(0.09, 0.08, th - 0.1, t.veilX, cy, z, gold, 9);
  }
  cloth(t.veilX - 0.14, hw - 0.1, th - 0.4, 20, open);

  // ── Furniture ───────────────────────────────────────────────────────────────────────
  const [kx, , kz] = t.ark;
  const [al, aw, ah] = TABERNACLE_CUBITS.ark.map((c) => c * CUBIT);
  box(aw, ah, al, kx, cy + 0.15 + ah / 2, kz, gold);
  box(aw + 0.08, 0.08, al + 0.08, kx, cy + 0.19 + ah, kz, gold);
  for (const e of [-1, 1]) {
    line(kx - 1.5, cy + 0.3, kz + e * (al / 2 + 0.06), kx + 1.5, cy + 0.3, kz + e * (al / 2 + 0.06), 0.035, gold, 6);
    // Cherubim face each other, heads bowed, wings spread over the cover (25:18-20)
    const z = kz + e * (al / 2 - 0.16);
    geo(new THREE.CylinderGeometry(0.07, 0.15, 0.42, 7), kx, cy + ah + 0.44, z, gold);
    geo(new THREE.SphereGeometry(0.075, 8, 6), kx, cy + ah + 0.71, z - e * 0.05, gold);
    for (const s of [-1, 1]) {
      const wing = new THREE.Shape();
      wing.moveTo(0, 0);
      wing.quadraticCurveTo(0.05, 0.42, 0.5, 0.5);
      wing.quadraticCurveTo(0.34, 0.3, 0.24, 0.06);
      wing.closePath();
      const g = new THREE.ExtrudeGeometry(wing, { depth: 0.025, bevelEnabled: false, curveSegments: 5 });
      geo(g, kx + s * 0.13, cy + ah + 0.42, z, gold, e * Math.PI * 0.5 + (e > 0 ? 0 : 0));
    }
  }
  const [ix, , iz] = t.incense;
  const [iw, , ih] = TABERNACLE_CUBITS.incense.map((c) => c * CUBIT);
  box(iw, ih, iw, ix, cy + ih / 2, iz, gold);
  box(iw + 0.08, 0.06, iw + 0.08, ix, cy + ih - 0.05, iz, gold);
  for (const i of [-1, 1]) for (const j of [-1, 1]) geo(new THREE.ConeGeometry(0.045, 0.14, 4), ix + i * 0.2, cy + ih + 0.06, iz + j * 0.2, gold);
  const [bx, , bz] = t.table;
  const [bl, bw, bh] = TABERNACLE_CUBITS.table.map((c) => c * CUBIT);
  box(bl, 0.07, bw, bx, cy + bh, bz, gold);
  box(bl - 0.1, 0.1, bw - 0.1, bx, cy + bh - 0.08, bz, gold);
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) box(0.06, bh, 0.06, bx + i * (bl / 2 - 0.07), cy + bh / 2, bz + j * (bw / 2 - 0.07), gold);
    for (let k = 0; k < 6; k += 1) geo(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10), bx + i * 0.22, cy + bh + 0.06 + k * 0.055, bz, bread);
  }
  // Lampstand with six branches curving from the shaft (25:31-37)
  const [mx, , mz] = t.lampstand;
  const my = cy + 1.02;
  cyl(0.24, 0.1, 0.16, mx, cy, mz, gold, 10);
  cyl(0.045, 0.04, 1.44, mx, cy, mz, gold, 8);
  for (const r of [0.2, 0.4, 0.6]) {
    const arc = new THREE.TorusGeometry(r, 0.028, 6, 16, Math.PI);
    arc.rotateZ(Math.PI);
    geo(arc, mx, my + 0.4, mz, gold);
  }
  for (let i = -3; i <= 3; i += 1) {
    geo(new THREE.CylinderGeometry(0.07, 0.04, 0.08, 8), mx + i * 0.2, my + 0.45, mz, gold);
    const flame = new THREE.SphereGeometry(0.045, 6, 5);
    flame.scale(0.8, 1.7, 0.8);
    geo(flame, mx + i * 0.2, my + 0.55, mz, lamp);
  }
  return t;
}
