import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import { addTreeGroves } from '../shared/sharedEffects';
import { createCloudBank, createDivineFire } from '../shared/sharedFire';
import { StaticBoxBatcher, computeMeshStats } from '../shared/sharedGeometry';
import { populateWalledCityFabric, type PlacedHouseRecord } from '../shared/sharedHouseKit';
import { createMasonryMaterial } from '../shared/sharedMasonry';
import { addFigures, type FigureSpec } from '../shared/sharedPeople';
import { createQuarryRockGeometry, createRubbleSkirtInstanced } from '../shared/sharedRocks';
import {
  createBiomeTerrainMaterial,
  createWaveWaterMaterial,
  type ShaderLightingUniforms,
} from '../shared/sharedShaders';
import { buildFocusedTerrain, buildStreamRibbon } from '../shared/sharedTerrain';
import { createNaturalQuarryRockMaterial } from '../jerusalemShaders';
import { CARMEL_HALF_EXTENT, CARMEL_LANDMARKS, getCarmelHeight, getKishonX } from './carmelMath';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Trench centreline radius around Elijah's altar. */
export const CARMEL_TRENCH_R = 3.9;
const MOUND_R = 8.2;

export interface CarmelAltarRecord {
  stones: number;
  /** Lowest and highest ground under the mound footprint. */
  groundMin: number;
  groundMax: number;
  moundBottomY: number;
  trenchBottomY: number;
  waterY: number;
  trenchRimY: number;
}

export interface CarmelWorld extends BuiltSceneWorld {
  altar: CarmelAltarRecord;
  feet: Array<[number, number, number]>;
  houses: PlacedHouseRecord[];
  crowd: { israel: number; prophets: number };
}

/**
 * 1 Kings 18 on the traditional Muhraka summit at the end of a three-year drought: twelve
 * unhewn stones, a dug trench, four jars, the silent altar of Baal, and the fire from heaven.
 */
export function buildCarmelWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  fireFromHeaven: boolean,
  replaySignal = 0,
): CarmelWorld {
  void replaySignal;
  const cinematic = quality === 'cinematic';
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();
  const rng = mulberry32(1838);
  const getH = getCarmelHeight;

  // ── Drought-dry ridge, plain and sea ────────────────────────────────────────────────
  const terrain = new THREE.Mesh(
    buildFocusedTerrain(CARMEL_HALF_EXTENT, cinematic ? 200 : 152, getH, { x: [-330, 440], z: [-430, 430], share: 0.84 }),
    createBiomeTerrainMaterial(sharedUniforms, {
      soilWarm: '#977a56',
      soilCool: '#7d6a48',
      cliffDark: '#6b6151',
      cliffLight: '#a89a80',
      vegColor: '#77713f',
      vegMinY: 12,
      vegStrength: 0.42,
      noiseScale: 0.006,
      landscape: {
        scrub: 1.0,
        outcrop: 0.85,
        scrubHex: '#4f5430',
        stoneHex: '#b0a48c',
        fields: 0.85,
        fieldMaxY: 24,
        fieldHex: '#97794c',
        cropHex: '#a98f58',
      },
    }),
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  const seaGeo = new THREE.PlaneGeometry(4200, 7000, 72, 90);
  seaGeo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(
    seaGeo,
    createWaveWaterMaterial(sharedUniforms, { value: fireFromHeaven ? 0.35 : 0.08 }, '#2b7c9c', '#0b3456'),
  );
  sea.position.set(-2390, 0, 0);
  group.add(sea);

  const mWater = new THREE.MeshStandardMaterial({ color: '#3f6f74', roughness: 0.18, metalness: 0.1 });
  const kishon: Array<[number, number]> = [];
  for (let z = -700; z <= 700; z += 20) kishon.push([getKishonX(z), z]);
  // A low summer brook: the bed is far wider than the remaining water
  const brook = buildStreamRibbon(kishon, 4.2, (x, z) => getH(x, z) + 0.5);
  batcher.add(group, brook, 0, 0, 0, mWater, 0, false, true);

  // ── Materials ───────────────────────────────────────────────────────────────────────
  const mField = createMasonryMaterial('fieldstone', quality, { tintHex: '#c2b598' });
  const mPlaster = createMasonryMaterial('plaster', quality, { tintHex: '#b9a07a' });
  const mPlasterAlt = createMasonryMaterial('plaster', quality, { tintHex: '#a88d66' });
  const mRoof = new THREE.MeshStandardMaterial({ color: '#a89068', roughness: 0.97 });
  const mWood = new THREE.MeshStandardMaterial({ color: '#5a4029', roughness: 0.92 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1c1714', roughness: 0.98 });
  const mJar = new THREE.MeshStandardMaterial({ color: '#a8683f', roughness: 0.84 });
  const mEarth = new THREE.MeshStandardMaterial({ color: '#7d6544', roughness: 1 });
  const mMeat = new THREE.MeshStandardMaterial({ color: '#6e3026', roughness: 0.7 });
  const mHide = new THREE.MeshStandardMaterial({ color: '#4a3325', roughness: 0.95 });
  const mAltar = new THREE.MeshStandardMaterial({ color: '#8d836d', roughness: 0.95, emissive: '#ff4a0c', emissiveIntensity: 0, flatShading: true });
  const mRock = createNaturalQuarryRockMaterial(sharedUniforms, '#eceae4');

  const stone = (
    mat: THREE.Material, x: number, y: number, z: number, r: [number, number, number], rot: number, seed: number,
  ) => {
    // Squared-off field boulder, never dressed with a chisel (Exod 20:25)
    const g = createQuarryRockGeometry(1, 1, 1, seed, 2, false);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i += 1) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)].map((c) => Math.sign(c) * Math.pow(Math.abs(c), 0.66));
      p.setXYZ(i, v[0] * r[0], v[1] * r[1], v[2] * r[2]);
    }
    g.computeVertexNormals();
    batcher.add(group, g, x, y, z, mat, rot, true, true);
  };
  const log = (x: number, y: number, z: number, len: number, r: number, rot: number) => {
    const g = new THREE.CylinderGeometry(r * 0.85, r, len, 7);
    g.rotateZ(Math.PI / 2);
    batcher.add(group, g, x, y, z, mWood, rot, true, true);
  };
  const offering = (x: number, y: number, z: number, rot: number) => {
    // The bull cut in pieces and laid on the wood (18:33)
    const [c, s] = [Math.cos(rot), Math.sin(rot)];
    const at = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
    for (const [lx, lz, a, b, d, m] of [
      [-0.62, 0.1, 0.5, 0.24, 0.34, mMeat], [0.1, -0.22, 0.46, 0.22, 0.3, mMeat], [0.68, 0.16, 0.42, 0.2, 0.28, mMeat], [0.02, 0.38, 0.36, 0.16, 0.22, mHide],
    ] as const) {
      const g = createQuarryRockGeometry(a, b, d, lx * 9 + 3, 1, false);
      batcher.add(group, g, ...([at(lx, lz)[0], y + b * 0.7, at(lx, lz)[1]] as [number, number, number]), m, rot + lx, true, true);
    }
  };

  // ── Elijah's altar: twelve stones within a dug trench ───────────────────────────────
  const [ex, , ez] = CARMEL_LANDMARKS.elijahAltar;
  let gMin = Infinity;
  let gMax = -Infinity;
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    for (const r of [0, CARMEL_TRENCH_R, MOUND_R]) {
      const h = getH(ex + Math.cos(a) * r, ez + Math.sin(a) * r);
      gMin = Math.min(gMin, h);
      gMax = Math.max(gMax, h);
    }
  }
  const base = gMax + 0.12;
  // Profile: altar stance, trench with sloping sides, thrown-up spoil bank, then natural ground
  const profile: Array<[number, number]> = [
    [0, 0.55], [2.75, 0.55], [3.15, 0.42], [3.5, 0.02], [4.3, 0.0], [4.75, 0.46], [5.3, 0.66], [6.1, 0.5], [MOUND_R, gMin - base - 0.5],
  ];
  const mound = new THREE.LatheGeometry([...profile].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 40);
  {
    const p = mound.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i += 1) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const r = Math.hypot(p.getX(i), p.getZ(i));
      const k = r > 4.9 ? 1 + 0.05 * Math.sin(a * 5) + 0.03 * Math.sin(a * 11) : 1;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) + (r > 4.5 && r < 7 ? 0.1 * Math.sin(a * 7 + 1) : 0), p.getZ(i) * k);
    }
    mound.computeVertexNormals();
  }
  batcher.add(group, mound, ex, base, ez, mEarth, 0, true, true);
  const waterY = base + 0.3;
  const waterMat = new THREE.MeshStandardMaterial({ color: '#4f7f8b', roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.86 });
  const water = new THREE.Mesh(new THREE.RingGeometry(3.24, 4.6, 48), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(ex, waterY, ez);
  group.add(water);

  let stones = 0;
  const standY = base + 0.55;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    stone(mAltar, ex + Math.cos(a) * 1.35, standY + 0.42, ez + Math.sin(a) * 1.35, [0.72, 0.56, 0.58], -a + Math.PI / 2, 3.1 + i * 1.7);
    stones += 1;
  }
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.75;
    stone(mAltar, ex + Math.cos(a) * 0.95, standY + 1.24, ez + Math.sin(a) * 0.95, [0.78, 0.44, 0.66], -a + Math.PI / 2, 21 + i * 2.3);
    stones += 1;
  }
  // Earth core behind the facing stones
  batcher.add(group, new THREE.CylinderGeometry(1.15, 1.35, 1.5, 10), ex, standY + 0.75, ez, mEarth);
  const top = standY + 1.64;
  for (let i = 0; i < 5; i += 1) log(ex - 0.9 + i * 0.45, top + 0.12, ez, 2.5, 0.15, Math.PI / 2 + (i % 2 ? 0.07 : -0.05));
  for (let i = 0; i < 5; i += 1) log(ex, top + 0.38, ez - 0.8 + i * 0.4, 2.4, 0.14, i % 2 ? 0.09 : -0.06);
  offering(ex, top + 0.5, ez, 0.4);

  // Four jars, filled three times (18:33-34)
  const jarGeo = () => new THREE.LatheGeometry(
    [[0, 0], [0.2, 0.02], [0.42, 0.42], [0.45, 0.72], [0.3, 1.02], [0.17, 1.12], [0.2, 1.26]].map(([r, y]) => new THREE.Vector2(r, y)), 12,
  );
  for (const a of [2.0, 2.16, 2.32, 2.48]) {
    const [jx, jz] = [ex + Math.cos(a) * 9.4, ez + Math.sin(a) * 9.4];
    batcher.add(group, jarGeo(), jx, getH(jx, jz) - 0.03, jz, mJar, a, true, true);
  }
  // The older, torn-down altar of the LORD supplied the site (18:30)
  for (let i = 0; i < 9; i += 1) {
    const a = -2.5 + i * 0.2;
    const r = 10.5 + (i % 3) * 1.5;
    const [sx, sz] = [ex + Math.cos(a) * r, ez + Math.sin(a) * r];
    const s = 0.4 + rng() * 0.4;
    stone(mAltar, sx, getH(sx, sz) + s * 0.2, sz, [s * 1.2, s * 0.7, s], rng() * 6, 60 + i);
  }

  // ── Baal's altar: wood and bull laid, no fire ───────────────────────────────────────
  const [bx, , bz] = CARMEL_LANDMARKS.baalAltar;
  let bMin = Infinity;
  let bMax = -Infinity;
  for (const dx of [-3.4, 0, 3.4]) {
    for (const dz of [-2.8, 0, 2.8]) {
      const h = getH(bx + dx, bz + dz);
      bMin = Math.min(bMin, h);
      bMax = Math.max(bMax, h);
    }
  }
  for (const [layer, hw, hd] of [[0, 2.7, 2.1], [1, 2.3, 1.7], [2, 1.95, 1.4]] as const) {
    const per = 14 - layer * 2;
    for (let i = 0; i < per; i += 1) {
      const a = (i / per) * Math.PI * 2 + layer * 0.3;
      const k = 1 / Math.max(Math.abs(Math.cos(a)) / hw, Math.abs(Math.sin(a)) / hd);
      const s = 0.5 + rng() * 0.18;
      stone(mField, bx + Math.cos(a) * k, bMax + 0.3 + layer * 0.62, bz + Math.sin(a) * k, [s * 1.15, layer === 0 ? 0.62 : 0.42, s], rng() * 6, 90 + layer * 20 + i);
    }
  }
  const coreH = bMax - bMin + 2.5;
  const core = new THREE.BoxGeometry(4.2, coreH, 3);
  batcher.add(group, core, bx, bMax + 1.72 - coreH * 0.5, bz, mEarth);
  for (let i = 0; i < 6; i += 1) log(bx - 1.3 + i * 0.52, bMax + 1.92, bz, 2.6, 0.16, Math.PI / 2 + (i % 2 ? 0.08 : -0.06));
  for (let i = 0; i < 4; i += 1) log(bx, bMax + 2.18, bz - 0.75 + i * 0.5, 3.2, 0.15, i % 2 ? 0.07 : -0.05);
  offering(bx, bMax + 2.32, bz, -0.3);

  // ── People ──────────────────────────────────────────────────────────────────────────
  const fixed: FigureSpec[] = [
    // Elijah, alone beside the repaired altar
    { x: ex + 5.2, z: ez + 7.4, rot: Math.atan2(-5.2, -7.4), pose: 'raise', color: '#6a5138', scale: 1.04 },
  ];
  for (const [a, r] of [[2.1, 11.2], [2.42, 11.4]] as const) {
    fixed.push({ x: ex + Math.cos(a) * r, z: ez + Math.sin(a) * r, rot: Math.atan2(-Math.cos(a), -Math.sin(a)), pose: 'carry' });
  }
  const prophets: FigureSpec[] = [];
  for (let i = 0; prophets.length < 62; i += 1) {
    const ring = i < 20 ? 0 : i < 40 ? 1 : 2;
    const a = i * 0.3141 * (ring === 2 ? 0.92 : 1) + ring * 0.5;
    const r = 5.6 + ring * 2.5 + rng() * 1.1;
    const face = Math.atan2(-Math.cos(a), -Math.sin(a)) + (rng() - 0.5) * 0.9;
    prophets.push({
      x: bx + Math.cos(a) * r, z: bz + Math.sin(a) * r, rot: face, pose: rng() < 0.6 ? 'raise' : 'stand',
      color: ['#7a2f2a', '#8c4a34', '#6b2c3c', '#93663a'][i % 4],
    });
  }
  const israel: FigureSpec[] = [];
  for (let tries = 0; israel.length < (cinematic ? 230 : 170) && tries < 4000; tries += 1) {
    // An open half-circle leaves the western side, toward the sea, clear
    const a = -2.05 + rng() * 3.0;
    const r = 15 + Math.sqrt(rng()) * 21;
    const x = ex + Math.cos(a) * r;
    const z = ez + Math.sin(a) * r;
    if (Math.hypot(x - bx, z - bz) < 15) continue;
    if (israel.some((f) => Math.hypot(f.x - x, f.z - z) < 0.95)) continue;
    israel.push({ x, z, rot: Math.atan2(ex - x, ez - z) + (rng() - 0.5) * 0.5 });
  }
  const feet = addFigures(group, [...fixed, ...prophets], getH);
  const standing = new THREE.Group();
  feet.push(...addFigures(standing, israel, getH));
  group.add(standing);
  const fallen = new THREE.Group();
  if (fireFromHeaven) {
    addFigures(fallen, israel.map((f) => ({ ...f, pose: 'bow' as const })), getH);
    fallen.visible = false;
    group.add(fallen);
  }

  // ── Broken limestone, evergreen scrub and trees ─────────────────────────────────────
  const clear = (x: number, z: number) => Math.hypot(x - ex, z - ez) > 40 && Math.hypot(x - bx, z - bz) > 20;
  const rocks: Array<[number, number]> = [];
  for (let i = 0; i < 260 && rocks.length < 120; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 30 + rng() * 130;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r * 1.3];
    if (clear(x, z)) rocks.push([x, z]);
  }
  group.add(createRubbleSkirtInstanced(rocks, (x, z) => getH(x, z) - 0.35, mRock, 1850, [0.6, 2.3]));

  const oaks: Array<[number, number, number]> = [];
  const pines: Array<[number, number, number]> = [];
  const oakCap = cinematic ? 190 : 150;
  for (let i = 0; i < 2600 && oaks.length < oakCap; i += 1) {
    const near = i % 3 === 0;
    const x = near ? (rng() - 0.5) * 220 : -230 + rng() * 430;
    const z = near ? (rng() - 0.5) * 240 : -430 + rng() * 860;
    if (getH(x, z) < 20 || !clear(x, z)) continue;
    // Clumps in the gullies, open crests between them
    if (Math.sin(x * 0.045 + 2) + Math.sin(z * 0.037) + rng() * 1.3 < 0.55) continue;
    const s = 0.55 + rng() * 0.6;
    if (oaks.length % 14 === 13 && pines.length < 12) pines.push([x, z, s * 0.9]);
    oaks.push([x, z, s]);
  }
  for (let i = 0; i < 22; i += 1) {
    const z = -330 + i * 31;
    oaks.push([getKishonX(z) + (i % 2 ? 15 : -16), z, 0.7 + rng() * 0.3]);
  }
  addTreeGroves(group, oaks, getH, 'olive');
  addTreeGroves(group, pines, getH, 'cypress');

  // ── Iron Age farming hamlets on the Jezreel plain ───────────────────────────────────
  const houses: PlacedHouseRecord[] = [];
  for (const [cx, cz, r, n, seed] of [[452, -95, 46, 34, 5], [232, 175, 36, 22, 9]] as const) {
    const poly: Array<[number, number]> = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return [cx + Math.cos(a) * r, cz + Math.sin(a) * r * 0.8];
    });
    houses.push(...populateWalledCityFabric(group, batcher, {
      wallPoly: poly,
      wallPath: poly,
      bounds: { minX: cx - r, maxX: cx + r, minZ: cz - r, maxZ: cz + r },
      streetPaths: [[[cx - r, cz + 2], [cx, cz - 3], [cx + r, cz + 3]]],
      targetHouses: n,
      heroCompactCap: 0,
      treeCount: 0,
      emitTrees: false,
      emitStreets: false,
      clearanceM: 3,
      heightRange: [2.8, 4.2],
      seed,
      getH,
      mats: { basement: mField, wall: mPlaster, wallAlt: mPlasterAlt, trim: mPlaster, roof: mRoof, wood: mWood, dark: mDark },
      paveMat: mEarth,
    }));
  }

  batcher.flush();

  // ── Fire, steam and the western cloud ───────────────────────────────────────────────
  const clouds = createCloudBank([-900, 170, -60], [260, 190, 900], 58, sharedUniforms);
  group.add(clouds.mesh);
  const fire = fireFromHeaven ? createDivineFire([ex, top + 0.45, ez], CARMEL_TRENCH_R, sharedUniforms) : null;
  const glow = fire ? new THREE.PointLight('#ff8a35', 0, 90, 1.6) : null;
  if (fire && glow) {
    glow.position.set(ex, top + 4.5, ez);
    group.add(fire.group, glow);
  }
  const eventLight = fire
    ? { position: [ex, top + 110, ez] as [number, number, number], color: '#ff8a35', radius: 180, intensity: 0 }
    : null;

  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    eventLight,
    altar: {
      stones,
      groundMin: gMin,
      groundMax: gMax,
      moundBottomY: gMin - 0.5,
      trenchBottomY: base,
      waterY,
      trenchRimY: base + 0.55,
    },
    feet,
    houses,
    crowd: { israel: israel.length, prophets: prophets.length },
    onFrame: (elapsed) => {
      clouds.update(elapsed);
      if (!fire || !eventLight || !glow) return;
      const s = fire.update(elapsed);
      eventLight.position[1] = s.position[1];
      eventLight.intensity = s.intensity;
      eventLight.radius = s.radius;
      glow.intensity = s.burn * 190 * (0.9 + 0.1 * Math.sin(elapsed * 12.3));
      mAltar.emissiveIntensity = s.burn * (0.34 + 0.08 * Math.sin(elapsed * 5.1));
      mAltar.color.set('#8d836d').multiplyScalar(1 - 0.55 * s.burn);
      // "licked up the water that was in the trench"
      water.visible = s.water > 0.02;
      water.position.y = waterY - 0.26 * (1 - s.water);
      waterMat.opacity = 0.86 * Math.min(1, s.water * 2);
      // "when all the people saw it, they fell on their faces"
      standing.visible = s.t < 3.4;
      fallen.visible = !standing.visible;
      clouds.setGrow(Math.max(0, Math.min(1, (s.t - 12) / 26)));
    },
  };
}
