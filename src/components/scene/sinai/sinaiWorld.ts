import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import { addFlock } from '../shared/sharedAnimals';
import { createVolumetricPillar } from '../shared/sharedEffects';
import { createCloudBank, createSteadyFires, type FlameSpec } from '../shared/sharedFire';
import { StaticBoxBatcher, computeMeshStats } from '../shared/sharedGeometry';
import { addFigures, type FigureSpec } from '../shared/sharedPeople';
import { createRubbleSkirtInstanced } from '../shared/sharedRocks';
import { createBiomeTerrainMaterial, type ShaderLightingUniforms } from '../shared/sharedShaders';
import { buildFocusedTerrain } from '../shared/sharedTerrain';
import { SINAI_HALF_EXTENT, SINAI_LANDMARKS, getSinaiHeight } from './sinaiMath';
import { addTabernacle, type TabernacleLayout } from './sinaiTabernacle';

export interface SinaiWorldOptions {
  cutawayRoof: boolean;
  firePillar: boolean;
  /** Exodus 19-24: the covenant at the mountain, before the tabernacle was made. */
  theophany?: boolean;
}

export type CampSide = 'east' | 'south' | 'west' | 'north';

/** Order of march and camp in Numbers 2; the first name in each row carries the standard. */
export const TRIBE_CAMPS: Record<CampSide, readonly [string, string, string]> = {
  east: ['유다', '잇사갈', '스불론'],
  south: ['르우벤', '시므온', '갓'],
  west: ['에브라임', '므낫세', '베냐민'],
  north: ['단', '아셀', '납달리'],
};

export interface SinaiTent {
  x: number;
  z: number;
  side: CampSide;
  tribe: string;
}

export interface SinaiWorld extends BuiltSceneWorld {
  tents: SinaiTent[];
  tabernacle: TabernacleLayout | null;
  feet: Array<[number, number, number]>;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paint(g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  if (n !== g) g.dispose();
  n.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const col = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i);
  n.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return n;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return g;
}

function strut(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, sides: number): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r1, r0, d.length(), sides, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** Long low tent of woven goat hair on three rows of poles, open toward local +Z. */
export function createGoatHairTentGeometry(): THREE.BufferGeometry {
  const L = 6.4;
  const n = 8;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const profile = (i: number): THREE.Vector3[] => {
    const u = i / n;
    const x = (u - 0.5) * L;
    const end = Math.abs(u - 0.5) * 2;
    const sag = 0.15 * Math.abs(Math.sin(u * Math.PI * 4));
    const k = 1 - 0.3 * Math.pow(end, 3);
    return [V(x, 0, -2.05), V(x, 1.1 * k - sag * 0.5, -1.75), V(x, 2.05 * k - sag, 0), V(x, 1.5 * k - sag * 0.6, 1.75)];
  };
  const pos: number[] = [];
  const tri = (...p: THREE.Vector3[]) => p.forEach((v) => pos.push(v.x, v.y, v.z));
  for (let i = 0; i < n; i += 1) {
    const a = profile(i);
    const b = profile(i + 1);
    for (let j = 0; j < 3; j += 1) {
      tri(a[j], a[j + 1], b[j]);
      tri(b[j], a[j + 1], b[j + 1]);
    }
  }
  for (const i of [0, n]) {
    const [p0, p1, p2, p3] = profile(i);
    const foot = V(p3.x, 0, p3.z);
    const quads = [[p0, p1, p2], [p0, p2, p3], [p0, p3, foot]];
    for (const q of quads) tri(...(i === 0 ? [q[0], q[2], q[1]] : q));
  }
  const fabric = new THREE.BufferGeometry();
  fabric.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fabric.computeVertexNormals();
  const parts = [paint(fabric, '#ffffff')];
  for (const i of [0, 4, 8]) {
    const p = profile(i);
    parts.push(paint(strut(V(p[3].x, 0, p[3].z), V(p[3].x, p[3].y + 0.12, p[3].z), 0.05, 0.05, 4), '#c9a678'));
    parts.push(paint(strut(p[3], V(p[3].x * 1.1, 0, 3.9), 0.02, 0.02, 3), '#d8c39a'));
    parts.push(paint(strut(p[1], V(p[1].x * 1.1, 0, -3.5), 0.02, 0.02, 3), '#d8c39a'));
  }
  for (const s of [-1, 1]) parts.push(paint(strut(V(s * L * 0.5, 1.4, 0), V(s * (L * 0.5 + 2), 0, 0), 0.02, 0.02, 3), '#d8c39a'));
  return merge(parts);
}

/** Umbrella acacia (shittim), the timber tree of the Sinai wadis. */
function createAcaciaGeometry(): THREE.BufferGeometry {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const parts = [paint(strut(V(0, -0.3, 0), V(0.25, 1.7, 0.1), 0.2, 0.14, 6), '#5d4936')];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const r = 1.5 + (i % 2) * 0.7;
    const tip = V(Math.cos(a) * r, 3.3 + (i % 3) * 0.28, Math.sin(a) * r);
    parts.push(paint(strut(V(0.25, 1.65, 0.1), tip, 0.1, 0.045, 5), '#5d4936'));
    const crown = new THREE.IcosahedronGeometry(1.25, 1);
    const p = crown.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k += 1) {
      const j = 0.8 + 0.4 * Math.abs(Math.sin(p.getX(k) * 9 + p.getZ(k) * 13 + i));
      p.setXYZ(k, p.getX(k) * 1.2 * j, p.getY(k) * 0.3 * j, p.getZ(k) * 1.2 * j);
    }
    crown.computeVertexNormals();
    crown.translate(tip.x, tip.y + 0.2, tip.z);
    parts.push(paint(crown, i % 2 ? '#6d7444' : '#5f6a3c'));
  }
  return merge(parts);
}

function instanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: ReadonlyArray<{ x: number; y: number; z: number; rot: number; s: number; color?: THREE.Color }>,
): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const d = new THREE.Object3D();
  items.forEach((p, i) => {
    d.position.set(p.x, p.y, p.z);
    d.rotation.set(0, p.rot, 0);
    d.scale.setScalar(p.s);
    d.updateMatrix();
    im.setMatrixAt(i, d.matrix);
    if (p.color) im.setColorAt(i, p.color);
  });
  im.castShadow = true;
  im.receiveShadow = true;
  return im;
}

/** Forked bolts as thin crossed ribbons, one geometry per strike. */
function createBolts(x: number, y: number, z: number, rng: () => number): THREE.Mesh[] {
  const mat = new THREE.MeshBasicMaterial({ color: '#e9efff', fog: false, side: THREE.DoubleSide });
  return Array.from({ length: 4 }, (_, k) => {
    const pos: number[] = [];
    const walk = (p: THREE.Vector3, steps: number, width: number, drift: number) => {
      for (let i = 0; i < steps; i += 1) {
        const q = p.clone().add(new THREE.Vector3((rng() - 0.5) * 17 + drift, -11 - rng() * 7, (rng() - 0.5) * 12));
        for (const [dx, dz] of [[width, 0], [0, width]] as const) {
          pos.push(p.x - dx, p.y, p.z - dz, p.x + dx, p.y, p.z + dz, q.x - dx, q.y, q.z - dz);
          pos.push(p.x + dx, p.y, p.z + dz, q.x + dx, q.y, q.z + dz, q.x - dx, q.y, q.z - dz);
        }
        if (width > 0.5 && rng() < 0.4) walk(q, 3, width * 0.45, (rng() - 0.5) * 18);
        p.copy(q);
      }
    };
    walk(new THREE.Vector3(x - 70 + k * 46, y + 88, z - 24 + (k % 2) * 26), 7, 0.75, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Mesh(g, mat);
    m.visible = false;
    m.renderOrder = 3;
    return m;
  });
}

/**
 * Camp of Israel before Mount Sinai at the traditional site. Two moments are available: the
 * completed tabernacle with the tribes in the order of Numbers 2, and the covenant at the
 * mountain (Exodus 19-24), when there was as yet no tabernacle.
 */
export function buildSinaiWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  opts: SinaiWorldOptions,
): SinaiWorld {
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();
  const getH = getSinaiHeight;
  const rng = mulberry32(1446);
  const cinematic = quality === 'cinematic';
  const theophany = opts.theophany ?? false;
  const std = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.96 });

  const terrain = new THREE.Mesh(
    buildFocusedTerrain(SINAI_HALF_EXTENT, cinematic ? 236 : 176, getH, { x: [-430, 430], z: [-210, 470], share: 0.84 }),
    createBiomeTerrainMaterial(sharedUniforms, {
      soilWarm: '#b8936a',
      soilCool: '#8f7152',
      cliffDark: '#5b3a30',
      cliffLight: '#a8705a',
      vegColor: '#7a6c45',
      vegMinY: 999,
      vegStrength: 0,
      noiseScale: 0.0045,
      landscape: { scrub: 0.28, outcrop: 0.85, scrubHex: '#77764a', stoneHex: '#a67a66', clear: [[0, -60, 160, 128]] },
    }),
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  // ── Granite scree below the cliffs ──────────────────────────────────────────────────
  const scree: Array<[number, number]> = [];
  for (let tries = 0; scree.length < (theophany ? 150 : 210) && tries < 6000; tries += 1) {
    const x = (rng() - 0.5) * 800;
    const z = -200 + rng() * 430;
    const g = getH(x, z);
    const steep = Math.hypot(getH(x + 7, z) - g, getH(x, z + 7) - g) / 7;
    if (g > 9 && steep > 0.1 && steep < 0.45) scree.push([x, z]);
  }
  const granite = new THREE.MeshStandardMaterial({ color: '#94695a', roughness: 0.94, flatShading: true });
  group.add(createRubbleSkirtInstanced(scree, (x, z) => getH(x, z) - 0.5, granite, 71, [0.9, 3.4]));

  const people: FigureSpec[] = [];
  const fires: FlameSpec[] = [];
  const [cx, cy, cz] = SINAI_LANDMARKS.tabernacle;
  const put = (x: number, z: number, rot: number, pose: FigureSpec['pose'] = 'stand', color?: string, lift = 0) => people.push({ x, z, rot, pose, color, lift });

  // ── Sanctuary ───────────────────────────────────────────────────────────────────────
  const tabernacle = theophany ? null : addTabernacle(group, batcher, cx, cy, cz, opts.cutawayRoof);
  if (tabernacle) {
    const [ax, ay, az] = tabernacle.altar;
    fires.push({ x: ax, y: ay + 1.45, z: az, radius: 0.75, height: 1.9, tongues: 8 });
    const white = '#ddd5c2';
    for (const [x, z, r, p] of [[ax - 2.4, az + 0.8, 1.5, 'stand'], [ax + 0.2, az - 2.6, 0, 'carry'], [ax + 3.2, az + 2.6, -2, 'carry'], [tabernacle.laver[0] + 0.4, az - 1.7, 0, 'bow']] as const) put(x, z, r, p, white, 0.04);
    for (let i = 0; i < 9; i += 1) put(cx + 26 + rng() * 5, cz - 5 + i * 1.3, -Math.PI / 2, i % 4 === 0 ? 'carry' : 'stand');
    put(cx + 19, cz + 4, -1.4, 'carry', undefined, 0.04);
  }

  // ── Tents: Levites round the court, three tribes on each side beyond them ───────────
  const tents: SinaiTent[] = [];
  const spots: Array<{ x: number; y: number; z: number; rot: number; s: number; color: THREE.Color }> = [];
  const hair = ['#4a3c31', '#3c322b', '#57473a', '#453a33'].map((h) => new THREE.Color(h));
  const sides: ReadonlyArray<readonly [CampSide, number, number]> = [['east', 1, 0], ['south', 0, 1], ['west', -1, 0], ['north', 0, -1]];
  const pitch = (x: number, z: number, nx: number, nz: number, side: CampSide, tribe: string) => {
    tents.push({ x, z, side, tribe });
    spots.push({
      x, y: getH(x, z) - 0.03, z,
      rot: Math.atan2(-nx, -nz) + (rng() - 0.5) * 0.5,
      s: 0.86 + rng() * 0.3,
      color: hair[Math.floor(rng() * hair.length)],
    });
  };
  const mPole = std('#5c452f');
  const banners = ['#70594a', '#6f3b31', '#8a7440', '#4c5a4a'].map(std);
  sides.forEach(([side, nx, nz], k) => {
    const along = nx !== 0 ? 1 : 0;
    const at = (out: number, lat: number): [number, number] => [cx + nx * out + (along ? 0 : lat), cz + nz * out + (along ? lat : 0)];
    const inner = nx !== 0 ? 37 : 25;
    for (let i = 0; i < 12; i += 1) {
      const lat = (Math.floor(i / 2) - 2.5) * 9.5;
      if (side === 'east' && Math.abs(lat) < 6) continue; // path to the gate
      const [x, z] = at(inner + (i % 2) * 8.5 + rng() * 1.5, lat + (rng() - 0.5) * 2);
      pitch(x, z, nx, nz, side, '레위');
    }
    TRIBE_CAMPS[side].forEach((tribe, q) => {
      const mid = [0, -1, 1][q] * (nx !== 0 ? 42 : 62);
      const start = nx !== 0 ? 72 : 56;
      const rows = nx !== 0 ? 5 : 4;
      const cols = nx !== 0 ? 4 : 6;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const [x, z] = at(start + r * 10 + (rng() - 0.5) * 3, mid + (c - (cols - 1) / 2) * 9.2 + (rng() - 0.5) * 2.4);
          if (theophany || rng() > 0.07) pitch(x, z, nx, nz, side, tribe);
        }
      }
      const [fx, fz] = at(start + 5, mid + 4.6);
      if (q !== 2 || k % 2 === 0) {
        fires.push({ x: fx, y: getH(fx, fz) + 0.05, z: fz, radius: 0.32, height: 0.8, tongues: 4 });
        for (let p = 0; p < 4; p += 1) put(fx + Math.cos(p * 1.7) * 1.9, fz + Math.sin(p * 1.7) * 1.9, Math.atan2(-Math.cos(p * 1.7), -Math.sin(p * 1.7)), p === 1 ? 'carry' : 'stand');
      }
      for (let p = 0; p < 5; p += 1) {
        const [x, z] = at(start - 4 + rng() * rows * 10, mid + (rng() - 0.5) * 36);
        put(x, z, rng() * 6.28, p % 3 === 0 ? 'carry' : 'stand');
      }
    });
    if (theophany) return;
    const [bx, bz] = at(nx !== 0 ? 64 : 49, 0);
    const by = getH(bx, bz);
    batcher.add(group, new THREE.CylinderGeometry(0.07, 0.1, 7.4, 7), bx, by + 3.5, bz, mPole);
    batcher.add(group, new THREE.BoxGeometry(1.9, 0.1, 0.1), bx, by + 6.9, bz, mPole);
    const cloth = new THREE.PlaneGeometry(1.7, 2.4, 6, 4);
    const p = cloth.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i += 1) p.setZ(i, Math.sin(p.getX(i) * 4) * 0.1 * (1.2 - p.getY(i)));
    cloth.computeVertexNormals();
    banners[k].side = THREE.DoubleSide;
    batcher.add(group, cloth, bx, by + 5.65, bz + 0.06, banners[k]);
  });
  group.add(
    instanced(
      createGoatHairTentGeometry(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.99, side: THREE.DoubleSide, envMapIntensity: 0.5 }),
      spots,
    ),
  );

  // ── Acacias in the wadis, flocks on the edges of the camp ───────────────────────────
  const trees: Array<{ x: number; y: number; z: number; rot: number; s: number }> = [];
  for (let tries = 0; trees.length < 46 && tries < 2000; tries += 1) {
    const x = (rng() - 0.5) * 560;
    const z = -330 + rng() * 440;
    const y = getH(x, z);
    if (y > 22 || Math.hypot((x - cx) / 1.25, z - cz) < 142) continue;
    trees.push({ x, y, z, rot: rng() * 6.28, s: 0.8 + rng() * 0.7 });
  }
  group.add(instanced(createAcaciaGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.4 }), trees));
  const flock: Array<[number, number, number]> = [];
  for (const [fx, fz] of [[152, -18], [-158, -95], [60, -196], [-88, 74]] as const) {
    for (let i = 0; i < 22; i += 1) flock.push([fx + (rng() - 0.5) * 26, fz + (rng() - 0.5) * 20, rng() * 6.28]);
    put(fx + 15, fz + 4, -1.5, 'stand');
  }
  addFlock(group, flock, getH, 2);

  // ── The day of the covenant ─────────────────────────────────────────────────────────
  const [px, py, pz] = SINAI_LANDMARKS.peak;
  let storm: { bank: ReturnType<typeof createCloudBank>; bolts: THREE.Mesh[]; glow: ReturnType<typeof createSteadyFires> } | null = null;
  if (theophany) {
    const [fx, , fz] = SINAI_LANDMARKS.foot;
    const unhewn = std('#8d6e5f');
    // Altar and twelve standing stones (Exod 24:4), limits set about the mountain (19:12)
    for (let i = 0; i < 26; i += 1) {
      const x = fx - 1.2 + (i % 5) * 0.6;
      const z = fz - 0.7 + (Math.floor(i / 5) % 3) * 0.7;
      const g = new THREE.DodecahedronGeometry(0.46, 0);
      g.scale(1.1, 0.72, 1);
      batcher.add(group, g, x, getH(fx, fz) + 0.15 + Math.floor(i / 15) * 0.55, z, unhewn, i);
    }
    for (let i = 0; i < 12; i += 1) {
      const x = fx - 13.2 + i * 2.4;
      const z = fz + 5;
      const g = new THREE.CylinderGeometry(0.3, 0.46, 2.5, 6);
      batcher.add(group, g, x, getH(x, z) + 1, z, unhewn, i * 1.3);
    }
    for (let x = -130; x <= 150; x += 7) {
      const z = fz + 14 + Math.sin(x * 0.05) * 4;
      const g = new THREE.DodecahedronGeometry(0.55, 0);
      batcher.add(group, g, x, getH(x, z) + 0.15, z, unhewn, x);
    }
    fires.push({ x: fx, y: getH(fx, fz) + 1.1, z: fz, radius: 0.5, height: 1.4, tongues: 6 });
    for (let i = 0; i < 270; i += 1) {
      const x = fx + (rng() - 0.5) * 190;
      const z = fz - 7 - Math.pow(rng(), 0.8) * 28;
      put(x, z, Math.atan2(px - x, pz - z) + (rng() - 0.5) * 0.4, i % 6 === 0 ? 'bow' : i % 17 === 0 ? 'raise' : 'stand');
    }
    put(fx + 4, fz + 26, 0.1, 'stand', '#d8cdb5');
    const bank = createCloudBank([px, py - 26, pz - 70], [400, 120, 200], 46, sharedUniforms, true);
    bank.setGrow(1);
    group.add(bank.mesh);
    const bolts = createBolts(px, py, pz - 40, rng);
    group.add(...bolts);
    const glow = createSteadyFires(
      [0, 1, 2, 3].map((i) => {
        const x = px - 24 + i * 15;
        const z = pz - 18 + (i % 2) * 12;
        return { x, y: getH(x, z) - 3, z, radius: 6 + (i % 2) * 2, height: 24 + (i % 3) * 6, tongues: 9 };
      }),
      sharedUniforms,
      130,
    );
    group.add(glow.group);
    storm = { bank, bolts, glow };
  }
  const feet = addFigures(group, people, getH);

  const hearths = createSteadyFires(fires, sharedUniforms, 9);
  group.add(hearths.group);
  const pillar = tabernacle ? createVolumetricPillar(170, 15, 5.5, opts.firePillar) : null;
  if (pillar && tabernacle) {
    pillar.mesh.position.set(tabernacle.ark[0], cy + 5.4 + 85, cz);
    group.add(pillar.mesh);
  }

  batcher.flush();
  const eventLight: NonNullable<BuiltSceneWorld['eventLight']> = storm
    ? { position: [px, py + 40, pz - 60], color: '#ff9a52', radius: 420, intensity: 1.6 }
    : opts.firePillar && tabernacle
      ? { position: [tabernacle.ark[0], cy + 52, cz], color: '#ff882e', radius: 360, intensity: 2.9 }
      : { position: [cx + 13, cy + 6, cz], color: '#ffaa44', radius: 58, intensity: 0.9 };
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    eventLight,
    tents,
    tabernacle,
    feet,
    onFrame: (elapsed) => {
      pillar?.update(elapsed);
      hearths.update(elapsed);
      if (!storm) return;
      storm.bank.update(elapsed);
      storm.glow.update(elapsed);
      // A strike every few seconds, never faster than about one flash a second
      const cycle = elapsed % 11;
      const hit = [1.2, 4.1, 6.9, 9.3].findIndex((t) => cycle >= t && cycle < t + 0.28);
      storm.bolts.forEach((b, i) => {
        b.visible = i === hit;
      });
      eventLight.intensity = 1.6 + (hit >= 0 ? 1.5 : 0.12 * Math.sin(elapsed * 2.1));
    },
  };
}
