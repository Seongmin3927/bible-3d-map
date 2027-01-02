import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createNaturalQuarryRockMaterial } from '../jerusalemShaders';
import type { BuiltSceneWorld, ShellQuality } from '../shared/SceneViewerShell';
import {
  addDistantSilhouettes,
  addSheepFlock,
  addTreeGroves,
  createBethlehemStarGroup,
  createCampfirePoints,
} from '../shared/sharedEffects';
import {
  isPointInsidePolygon,
  minDistToPolyline,
} from '../shared/sharedFortification';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createWorldScaledBoxGeometry,
} from '../shared/sharedGeometry';
import {
  createUrbanGroundMaskTexture,
  generateAlleyNetwork,
  populateWalledCityFabric,
  type PlacedHouseRecord,
} from '../shared/sharedHouseKit';
import { cloneMasonryMaterial, createMasonryMaterial } from '../shared/sharedMasonry';
import {
  addSegmentedTerraceWall,
  createQuarryRockGeometry,
  createRubbleSkirtInstanced,
  fbm2D,
} from '../shared/sharedRocks';
import {
  createBiomeTerrainMaterial,
  type ShaderLightingUniforms,
} from '../shared/sharedShaders';
import {
  BETHLEHEM_CAVE,
  BETHLEHEM_CISTERN,
  BETHLEHEM_FIELD,
  BETHLEHEM_FOOTPATHS,
  BETHLEHEM_HALF_EXTENT,
  BETHLEHEM_MANGER_HOUSE,
  BETHLEHEM_STREETS,
  BETHLEHEM_VILLAGE_BOUNDS,
  BETHLEHEM_VILLAGE_POLY,
  BETHLEHEM_WELL,
  getBethlehemHeight,
  getBethlehemLaneZ,
} from './bethlehemMath';

type XZ = [number, number];
type XZS = [number, number, number];

/** Foundation audit entry: `bottomY` must lie below `minGroundY`, the lowest terrain under the footprint. */
export interface GroundedPropRecord {
  id: string;
  bottomY: number;
  minGroundY: number;
}

export interface BethlehemWorldResult extends BuiltSceneWorld {
  placedHouses: PlacedHouseRecord[];
  groundedProps: GroundedPropRecord[];
  rooftopStairCount: number;
  treeCounts: { olive: number; cypress: number };
}

const getH = getBethlehemHeight;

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

/** Local (lx, lz) → world under three.js `rotation.y = rot`. */
function toWorld(x: number, z: number, rot: number, lx: number, lz: number): XZ {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [x + lx * c + lz * s, z - lx * s + lz * c];
}

/** Lowest / highest terrain over a rotated footprint (3×3 samples, so mid-edge dips count too). */
function footprintGround(x: number, z: number, w: number, d: number, rot = 0): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const fx of [-0.5, 0, 0.5]) {
    for (const fz of [-0.5, 0, 0.5]) {
      const y = getH(...toWorld(x, z, rot, fx * w, fz * d));
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
  }
  return { min, max };
}

function isInsideHouse(h: PlacedHouseRecord, x: number, z: number, pad: number): boolean {
  const c = Math.cos(h.rot);
  const s = Math.sin(h.rot);
  const dx = x - h.x;
  const dz = z - h.z;
  return Math.abs(dx * c - dz * s) < h.w * 0.5 + pad && Math.abs(dx * s + dz * c) < h.d * 0.5 + pad;
}

/**
 * Terrain grid with 3/4 of its cells packed into the built-up core (±260m), so the rendered
 * surface stays close to `getBethlehemHeight` wherever something stands on it.
 */
function buildTerrainGeometry(segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const coreHalf = 260;
  const axis = Array.from({ length: n }, (_, i) => {
    const t = (i / segments) * 2 - 1;
    const a = Math.abs(t);
    const m = a <= 0.75 ? (a / 0.75) * coreHalf : coreHalf + ((a - 0.75) / 0.25) * (BETHLEHEM_HALF_EXTENT - coreHalf);
    return Math.sign(t) * m;
  });
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  for (let iz = 0; iz < n; iz += 1) {
    for (let ix = 0; ix < n; ix += 1) {
      const i = iz * n + ix;
      pos[i * 3] = axis[ix];
      pos[i * 3 + 1] = getH(axis[ix], axis[iz]);
      pos[i * 3 + 2] = axis[iz];
      uv[i * 2] = ix / segments;
      uv[i * 2 + 1] = iz / segments;
    }
  }
  const indices = new Uint32Array(segments * segments * 6);
  let p = 0;
  for (let iz = 0; iz < segments; iz += 1) {
    for (let ix = 0; ix < segments; ix += 1) {
      const a = iz * n + ix;
      indices.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], p);
      p += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Biome terrain plus the village mask (R = trodden courtyard earth, G = worn lanes). The shared
 * biome material has no mask input, so the lookup is spliced into this instance's own source.
 */
function createVillageTerrainMaterial(
  shared: ShaderLightingUniforms,
  mask: THREE.DataTexture,
): THREE.ShaderMaterial {
  const mat = createBiomeTerrainMaterial(shared, {
    soilWarm: '#b39a72',
    soilCool: '#8d7a58',
    cliffDark: '#75684f',
    cliffLight: '#b8aa8c',
    vegColor: '#5d6b3a',
    vegMinY: 6,
    vegStrength: 0.62,
    noiseScale: 0.011,
  });
  mat.uniforms.uVillageMask = { value: mask };
  mat.uniforms.uVillageBounds = { value: mask.userData.bounds as THREE.Vector4 };
  const splice = (anchor: string, code: string) => {
    if (!mat.fragmentShader.includes(anchor)) {
      throw new Error(`Bethlehem terrain: biome shader anchor missing: ${anchor}`);
    }
    mat.fragmentShader = mat.fragmentShader.replace(anchor, `${code}\n${anchor}`);
  };
  splice('varying vec3 vWorldPos;', 'uniform sampler2D uVillageMask;\nuniform vec4 uVillageBounds;');
  splice(
    'float nearFade = 1.0',
    /* glsl */ `
        // Winter grass in broad swards with a tufted fine grain, thinned by the village mask below
        float tuft = vnoise(vWorldPos.xz * 0.55) * 0.55 + vnoise(vWorldPos.xz * 2.3) * 0.45;
        float grass = smoothstep(0.36, 0.60, macro * 0.55 + med * 0.3 + tuft * 0.22) * (1.0 - rockMask * 0.55) * 0.74;
        vec2 vUvMask = (vWorldPos.xz - uVillageBounds.xy) / (uVillageBounds.zw - uVillageBounds.xy);
        if (all(greaterThan(vUvMask, vec2(0.0))) && all(lessThan(vUvMask, vec2(1.0)))) {
          vec2 vm = texture2D(uVillageMask, vUvMask).rg;
          float cobble = vnoise(vWorldPos.xz * 1.7);
          float grit = vnoise(vWorldPos.xz * 4.1);
          vec3 yardEarth = mix(vec3(0.27, 0.19, 0.11), vec3(0.42, 0.32, 0.20), med * 0.6 + grit * 0.4);
          vec3 laneStone = mix(vec3(0.24, 0.19, 0.13), vec3(0.44, 0.37, 0.27), smoothstep(0.28, 0.62, cobble) * 0.7 + grit * 0.3);
          grass *= 1.0 - vm.r * 0.85;
          albedo = mix(albedo, yardEarth, vm.r * 0.72);
          albedo = mix(albedo, laneStone, smoothstep(0.18, 0.62, vm.g) * 0.8);
          grass *= 1.0 - smoothstep(0.1, 0.4, vm.g);
        }
        albedo = mix(albedo, mix(vec3(0.20, 0.19, 0.075), vec3(0.11, 0.135, 0.05), tuft), grass);
        float stony = smoothstep(0.70, 0.86, vnoise(vWorldPos.xz * 0.9) * 0.6 + vnoise(vWorldPos.xz * 2.7) * 0.4);
        albedo = mix(albedo, uCliffLight, stony * 0.28 * (1.0 - smoothstep(60.0, 320.0, vViewDist)));`,
  );
  return mat;
}

/** Point `t` (0 = +Z foot, 1 = -Z foot) on a round-headed arch; the first/last 8% dive below the floor. */
function archPoint(t: number, halfW: number, height: number): [number, number] {
  const SINK = 0.08;
  if (t < SINK) return [halfW, -3.6 * (1 - t / SINK)];
  if (t > 1 - SINK) return [-halfW, -3.6 * (1 - (1 - t) / SINK)];
  const a = ((t - SINK) / (1 - 2 * SINK)) * Math.PI;
  return [halfW * Math.cos(a), height * Math.pow(Math.sin(a), 0.72)];
}

/** Lofts arch rings along X into one faceted sheet. `flip` turns the winding inward (vault interior). */
function loftArchRings(
  rings: ReadonlyArray<{ x: number; halfW: number; height: number; rough: number }>,
  arcSegs: number,
  flip: boolean,
): THREE.BufferGeometry {
  const { z: cz, floorY } = BETHLEHEM_CAVE;
  const n = arcSegs + 1;
  const pos: number[] = [];
  const uv: number[] = [];
  rings.forEach((r, ri) => {
    for (let i = 0; i < n; i += 1) {
      const t = i / arcSegs;
      const [az, ay] = archPoint(t, r.halfW, r.height);
      // Blocky fbm, quantised in Y so weathered limestone beds read as ledges
      const nA = fbm2D(t * 9 + 3.1, r.x * 0.22 + 7.7, 3) - 0.46;
      const nB = fbm2D(t * 21 - r.x * 0.35, ri * 0.9 + 1.3, 2) - 0.38;
      const push = 1 + (r.rough * (nA * 1.5 + nB * 0.9)) / Math.max(r.halfW, 1);
      const rawY = ay * push;
      const y = ay > 0 ? rawY + (Math.round(rawY / 1.5) * 1.5 - rawY) * Math.min(0.55, r.rough * 0.3) : ay;
      pos.push(r.x + r.rough * nB * 1.4, floorY + y, cz + az * push);
      uv.push((t * Math.PI * r.halfW) / 4, r.x / 4);
    }
  });
  const idx: number[] = [];
  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let i = 0; i < arcSegs; i += 1) {
      const a = r * n + i;
      const b = a + n;
      if (flip) idx.push(a, b, a + 1, a + 1, b, b + 1);
      else idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const faceted = geo.toNonIndexed();
  geo.dispose();
  faceted.computeVertexNormals();
  return faceted;
}

/** Bedrock shelf the house stands on: starts on the stall's mouth arch and runs back under the walls. */
function createGrottoOutcropGeometry(quality: ShellQuality): THREE.BufferGeometry {
  const { mouthX, halfWidthM, heightM } = BETHLEHEM_CAVE;
  const keys: Array<[number, number, number, number]> = [
    // [dx from mouth, halfW, height, roughness]
    [0, halfWidthM, heightM, 0],
    [0.6, 4.5, 6.2, 0.3],
    [0.2, 6.2, 6.9, 0.7],
    [-1.2, 7.8, 7.2, 0.9],
    [-4.5, 8.6, 7.0, 0.8],
    [-9, 6.2, 6.4, 0.3], // tucks in behind the front wall and ends inside the house
  ];
  const sub = quality === 'cinematic' ? 3 : 2;
  const rings: Array<{ x: number; halfW: number; height: number; rough: number }> = [];
  for (let k = 0; k < keys.length - 1; k += 1) {
    for (let s = 0; s < sub; s += 1) {
      const f = s / sub;
      const v = keys[k].map((a, i) => a + (keys[k + 1][i] - a) * f);
      rings.push({ x: mouthX + v[0], halfW: v[1], height: v[2], rough: v[3] });
    }
  }
  const last = keys[keys.length - 1];
  rings.push({ x: mouthX + last[0], halfW: last[1], height: last[2], rough: last[3] });
  return loftArchRings(rings, quality === 'cinematic' ? 44 : 32, false);
}

/** Inward-facing rock-cut vault that shares the mouth arch and closes at a rough back wall. */
function createGrottoVaultGeometry(): THREE.BufferGeometry {
  const { mouthX, halfWidthM, heightM, depthM } = BETHLEHEM_CAVE;
  const rings: Array<{ x: number; halfW: number; height: number; rough: number }> = [];
  for (let i = 0; i <= 8; i += 1) {
    const f = i / 8;
    rings.push({
      x: mouthX - f * depthM,
      halfW: halfWidthM * (1 + 0.16 * Math.sin(f * Math.PI)),
      height: heightM * (1 - 0.14 * f),
      rough: i === 0 ? 0 : 0.42,
    });
  }
  rings.push({ x: mouthX - depthM - 0.9, halfW: halfWidthM * 0.55, height: heightM * 0.5, rough: 0.4 });
  rings.push({ x: mouthX - depthM - 1.2, halfW: 0.05, height: 0.05, rough: 0 });
  return loftArchRings(rings, 26, true);
}

/** Collects angular limestone blocks into one mesh, each seated below its lowest footprint corner. */
class RockClusterBuilder {
  private geos: THREE.BufferGeometry[] = [];

  constructor(private readonly audit: GroundedPropRecord[]) {}

  add(x: number, z: number, rx: number, rise: number, rz: number, seed: number, rotY: number, flat = true): void {
    const g = footprintGround(x, z, rx * 1.6, rz * 1.6, rotY);
    const bottom = g.min - 1.1;
    const top = getH(x, z) + rise;
    const ry = (top - bottom) * 0.5;
    const geo = createQuarryRockGeometry(rx, ry, rz, seed, 1, flat);
    // Square the sphere off toward a split block: bedded limestone breaks along flat joints
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const square = (v: number, r: number) => Math.sign(v) * Math.pow(Math.min(1.25, Math.abs(v) / r), 0.5) * r;
    for (let i = 0; i < pos.count; i += 1) {
      pos.setXYZ(i, square(pos.getX(i), rx), square(pos.getY(i), ry), square(pos.getZ(i), rz));
    }
    geo.computeVertexNormals();
    geo.rotateY(rotY);
    geo.computeBoundingBox();
    const centerY = bottom - (geo.boundingBox?.min.y ?? -ry);
    geo.translate(x, centerY, z);
    this.geos.push(geo);
    this.audit.push({ id: 'outcrop', bottomY: bottom, minGroundY: g.min });
  }

  /** Wide, low, overlapping ledges. A lone distorted sphere reads as a dropped lump. */
  addLedge(x: number, z: number, scale: number, seed: number, rotY: number): void {
    this.add(x, z, 3.4 * scale, 0.7 * scale, 2.1 * scale, seed, rotY);
    this.add(...toWorld(x, z, rotY, 2.7 * scale, 0.9 * scale), 2.5 * scale, 1.15 * scale, 1.7 * scale, seed + 1.7, rotY + 0.35);
    this.add(...toWorld(x, z, rotY, -2.6 * scale, -0.8 * scale), 2.2 * scale, 0.45 * scale, 1.8 * scale, seed + 3.9, rotY - 0.3);
  }

  build(mat: THREE.Material): THREE.Mesh {
    const merged = mergeGeometries(this.geos, false);
    for (const g of this.geos) g.dispose();
    if (!merged) throw new Error('Bethlehem outcrop merge failed');
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

interface RecordedBox {
  x: number;
  y: number;
  z: number;
  rot: number;
  w: number;
  h: number;
  d: number;
}

/**
 * House records carry no roof height or window positions, so this batcher notes the roof slabs and
 * dark openings as the kit emits them. Rooftop stairs and night windows then land exactly on them.
 */
class RecordingBatcher extends StaticBoxBatcher {
  readonly roofs: RecordedBox[] = [];
  readonly openings: RecordedBox[] = [];

  constructor(
    private readonly roofMat: THREE.Material,
    private readonly openingMat: THREE.Material,
  ) {
    super();
  }

  override add(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rotY = 0,
    castShadow = true,
    receiveShadow = true,
  ): void {
    if (mat === this.roofMat || mat === this.openingMat) {
      geo.computeBoundingBox();
      const size = (geo.boundingBox as THREE.Box3).getSize(new THREE.Vector3());
      const rec = { x, y, z, rot: rotY, w: size.x, h: size.y, d: size.z };
      (mat === this.roofMat ? this.roofs : this.openings).push(rec);
      geo.boundingBox = null;
    }
    super.add(parent, geo, x, y, z, mat, rotY, castShadow, receiveShadow);
  }
}

/** Box whose top is narrower than its foot (battered dry-stone masonry). */
function createBatteredBoxGeometry(w: number, h: number, d: number, topScale: number, tileM = 4.5): THREE.BufferGeometry {
  const geo = createWorldScaledBoxGeometry(w, h, d, tileM);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * topScale);
      pos.setZ(i, pos.getZ(i) * topScale);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Soft grey smoke rising off the shepherds' fire (1 Points draw). */
function createCampfireSmoke(x: number, y: number, z: number): { points: THREE.Points; update: (t: number) => void } {
  const count = 16;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    pos.set([x, y, z], i * 3);
    seed[i] = i / count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      varying float vLife;
      void main() {
        float life = fract(uTime * 0.11 + aSeed);
        vLife = life;
        vec3 p = position;
        p.y += 1.2 + life * 11.0;
        p.x += life * life * 3.4 + sin(aSeed * 40.0 + uTime * 0.7) * 0.5 * life;
        p.z += cos(aSeed * 31.0 + uTime * 0.5) * 0.5 * life;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((0.9 + life * 3.2) * 620.0 / max(-mv.z, 4.0), 2.0, 96.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float a = pow(1.0 - d, 1.6) * smoothstep(0.0, 0.12, vLife) * (1.0 - vLife) * 0.2;
        gl_FragColor = vec4(vec3(0.46, 0.43, 0.40), a);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    update: (t) => {
      mat.uniforms.uTime.value = t;
    },
  };
}

/**
 * Bethlehem, BC 6–4 (Micah 5:2, Luke 2). No Church of the Nativity and no later structure:
 *  - unwalled Judean hill village on the ridge: lane-and-lot houses, wells, arbours, rooftop stairs
 *  - a house at the eastern edge with a guest room over a rock-cut animal stall and its manger
 *    (`traditional`): Luke's katalyma and manger joined with the 2nd-century cave tradition
 *  - contour-following farm terraces down to Shepherds' Field: Migdal Eder, sheepfold, campfire
 */
export function buildBethlehemWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  starNight: boolean,
): BethlehemWorldResult {
  const group = new THREE.Group();
  const rng = mulberry32(42026);
  const groundedProps: GroundedPropRecord[] = [];
  const cinematic = quality === 'cinematic';
  const { mouthX, z: caveZ, floorY } = BETHLEHEM_CAVE;

  // ── Materials: one baked texture set per masonry preset, tinted per use ──────────────
  // Tints stay near white: the baked maps are already limestone-coloured, so a brown tint would
  // multiply twice and turn the stone orange (QA Loop #11, P2 #1).
  const mBasement = createMasonryMaterial('fieldstone', quality, { tintHex: '#e4e0d6', normalScale: 0.7 });
  const mTrim = cloneMasonryMaterial(mBasement, '#fbf6ea');
  const mPlasterWarm = createMasonryMaterial('plaster', quality, { tintHex: '#e0d6c3', normalScale: 0.45 });
  // Limewashed walls and mud roofs keep the relief and world-space weathering but drop the joint map
  const mPlaster = cloneMasonryMaterial(mPlasterWarm, '#b9a683');
  mPlaster.map = null;
  mPlaster.normalScale.setScalar(0.28);
  const mRoof = cloneMasonryMaterial(mPlaster, '#93805f');
  const mCornice = cloneMasonryMaterial(mPlaster, '#9f8c6c');
  const mPave = createMasonryMaterial('flagstone', quality, { tintHex: '#e6dfd0', normalScale: 0.7 });
  const mVault = createMasonryMaterial('limestone-rock', quality, { tintHex: '#e2dccf' });
  const mWood = new THREE.MeshStandardMaterial({ color: '#5b4733', roughness: 0.9 });
  const mDark = new THREE.MeshStandardMaterial({ color: '#1b1511', roughness: 0.98 });
  const mJar = new THREE.MeshStandardMaterial({ color: '#a86942', roughness: 0.86 });
  const mAwning = new THREE.MeshStandardMaterial({ color: '#9e7b54', roughness: 0.94 });
  const mHay = new THREE.MeshStandardMaterial({ color: '#a78645', roughness: 0.96 });
  const mLinen = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.92 });
  const mVine = new THREE.MeshStandardMaterial({ color: '#56662f', roughness: 0.95 });
  const mOx = new THREE.MeshStandardMaterial({ color: '#5f3f2b', roughness: 0.9 });
  const mDonkey = new THREE.MeshStandardMaterial({ color: '#817a72', roughness: 0.92 });
  const mWater = new THREE.MeshStandardMaterial({ color: '#2d4a4d', roughness: 0.14, metalness: 0.1 });
  const mLamp = new THREE.MeshStandardMaterial({
    color: '#ffe8a8',
    emissive: '#ffaa33',
    emissiveIntensity: starNight ? 3.2 : 1.2,
    roughness: 0.3,
  });
  // One rock material for every limestone surface. Default tint: its palette is already limestone.
  const mRock = createNaturalQuarryRockMaterial(sharedUniforms);

  const batcher = new RecordingBatcher(mRoof, mDark);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, rot = 0, tileM = 4) =>
    batcher.add(group, createWorldScaledBoxGeometry(w, h, d, tileM), x, y, z, mat, rot);

  /** Box whose foot is buried below the lowest terrain under its whole footprint. */
  const groundedBox = (
    id: string,
    w: number,
    d: number,
    x: number,
    z: number,
    topY: number,
    mat: THREE.Material,
    rot = 0,
    embedM = 1.2,
    tileM = 4,
  ) => {
    const minGroundY = footprintGround(x, z, w, d, rot).min;
    const bottomY = minGroundY - embedM;
    const h = Math.max(0.4, topY - bottomY);
    box(w, h, d, x, bottomY + h * 0.5, z, mat, rot, tileM);
    groundedProps.push({ id, bottomY, minGroundY });
  };

  /** Pre-posed organic primitive, placed in an object frame (x, y, z, rot). */
  const part = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    frame: { x: number; y: number; z: number; rot: number },
    lx: number,
    ly: number,
    lz: number,
    tilt: [number, number, number] = [0, 0, 0],
  ) => {
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...tilt)));
    const [wx, wz] = toWorld(frame.x, frame.z, frame.rot, lx, lz);
    batcher.add(group, geo, wx, frame.y + ly, wz, mat, frame.rot);
  };
  const jar = (x: number, y: number, z: number, s = 1) => {
    const f = { x, y, z, rot: 0 };
    part(new THREE.SphereGeometry(0.34 * s, 8, 6).scale(1, 1.25, 1), mJar, f, 0, 0.42 * s, 0);
    part(new THREE.CylinderGeometry(0.17 * s, 0.13 * s, 0.26 * s, 8), mJar, f, 0, 0.9 * s, 0);
  };

  // ── Village lanes and terrain ────────────────────────────────────────────────────────
  const gateX = -207;
  const gateZ = getBethlehemLaneZ(-204);
  const exclusions = [
    { x: -30, z: caveZ, radiusM: 13 },
    { x: -29.5, z: 30, radiusM: 9.5 },
    { x: -12, z: caveZ, radiusM: 14.5 },
    { x: BETHLEHEM_WELL[0], z: BETHLEHEM_WELL[1], radiusM: 8.5 },
    { x: BETHLEHEM_CISTERN[0], z: BETHLEHEM_CISTERN[1], radiusM: 7.5 },
    { x: gateX, z: gateZ, radiusM: 11 },
  ];
  const alleys = generateAlleyNetwork(
    BETHLEHEM_VILLAGE_POLY,
    BETHLEHEM_VILLAGE_POLY,
    BETHLEHEM_VILLAGE_BOUNDS,
    BETHLEHEM_STREETS,
    exclusions,
    { gridAngle: 0.12, rowSpacingM: 25, crossSpacingM: 46, wallClearanceM: 8, streetClearanceM: 5 },
  );
  const mask = createUrbanGroundMaskTexture(
    BETHLEHEM_VILLAGE_POLY,
    BETHLEHEM_STREETS,
    [],
    512,
    alleys,
    BETHLEHEM_FOOTPATHS,
  );
  const terrain = new THREE.Mesh(
    buildTerrainGeometry(cinematic ? 192 : 144),
    createVillageTerrainMaterial(sharedUniforms, mask),
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  // ── Village fabric ───────────────────────────────────────────────────────────────────
  const placedHouses = populateWalledCityFabric(group, batcher, {
    wallPoly: BETHLEHEM_VILLAGE_POLY,
    wallPath: BETHLEHEM_VILLAGE_POLY,
    bounds: BETHLEHEM_VILLAGE_BOUNDS,
    streetPaths: BETHLEHEM_STREETS,
    alleyPaths: alleys,
    exclusions,
    extraExclude: (x, z, pad) => BETHLEHEM_FOOTPATHS.some((p) => minDistToPolyline(x, z, p) < pad * 0.8 + 1.8),
    targetHouses: 215,
    heroCompactCap: cinematic ? 120 : 95,
    treeCount: 0,
    emitTrees: false, // courtyard trees join the hillside groves below (saves 4 draw calls)
    clearanceM: 6,
    gridAngle: 0.12,
    lotWidthRange: [6.8, 9.6],
    lotDepthRange: [6.2, 8.8],
    heightRange: [3.0, 4.9],
    seed: 604,
    getH,
    mats: {
      basement: mBasement,
      wall: mPlaster,
      wallAlt: mPlasterWarm,
      trim: mCornice,
      roof: mRoof,
      wood: mWood,
      dark: mDark,
      jar: mJar,
      awning: mAwning,
    },
    paveMat: mPave,
  });
  const openingCount = batcher.openings.length;

  const distToLanes = (x: number, z: number): number => {
    let best = Infinity;
    for (const s of BETHLEHEM_STREETS) best = Math.min(best, minDistToPolyline(x, z, s) - 2.6);
    for (const a of alleys) best = Math.min(best, minDistToPolyline(x, z, a) - 1.3);
    return best;
  };
  const clearsHouses = (x: number, z: number, pad: number, except?: PlacedHouseRecord) =>
    placedHouses.every((h) => h === except || !isInsideHouse(h, x, z, pad));
  const clearsExclusions = (x: number, z: number, pad: number) =>
    exclusions.every((e) => Math.hypot(x - e.x, z - e.z) > e.radiusM + pad);

  // Exterior masonry stairs to the flat roofs, wherever a side wall is really free
  let rooftopStairCount = 0;
  for (const h of placedHouses) {
    if (rooftopStairCount >= 34) break;
    const roof = batcher.roofs.find((r) => Math.hypot(r.x - h.x, r.z - h.z) < 0.05 && r.w > h.w * 0.85);
    if (!roof) continue;
    const roofTop = roof.y + roof.h * 0.5;
    const lx = -(h.w * 0.5 + 0.62);
    const free = [-0.5, -0.25, 0, 0.25, 0.5].every((f) =>
      [lx - 0.6, lx].every((sx) => {
        const [wx, wz] = toWorld(h.x, h.z, h.rot, sx, f * h.d);
        return clearsHouses(wx, wz, 0.15, h) && distToLanes(wx, wz) > 0 && clearsExclusions(wx, wz, 0);
      }),
    );
    if (!free) continue;
    const startG = getH(...toWorld(h.x, h.z, h.rot, lx, -h.d * 0.5));
    const steps = Math.max(8, Math.ceil((roofTop - startG) / 0.34));
    const run = (h.d - 0.3) / steps;
    for (let s = 0; s < steps; s += 1) {
      const [wx, wz] = toWorld(h.x, h.z, h.rot, lx, -h.d * 0.5 + 0.15 + (s + 0.5) * run);
      const topY = startG + ((s + 1) / steps) * (roofTop - startG);
      groundedBox('roof-stair', 1.15, run + 0.04, wx, wz, topY, mPave, h.rot, 0.8);
    }
    rooftopStairCount += 1;
  }

  // Village entrance: two fieldstone piers, a timber lintel and low flanking walls (not a city gate)
  for (const side of [-1, 1]) {
    const pz = gateZ + side * 3.9;
    const top = getH(gateX, pz) + 4.1;
    groundedBox('gate', 1.9, 1.9, gateX, pz, top, mBasement);
    box(2.3, 0.35, 2.3, gateX, top + 0.12, pz, mTrim);
    addSegmentedTerraceWall(group, batcher, gateX, gateZ + side * 9.2, 9, Math.PI * 0.5, getH, mBasement, 3);
  }
  const lintelY = Math.max(getH(gateX, gateZ - 3.9), getH(gateX, gateZ + 3.9)) + 4.5;
  box(0.5, 0.5, 9.8, gateX - 0.45, lintelY, gateZ, mWood);
  box(0.5, 0.5, 9.8, gateX + 0.45, lintelY, gateZ, mWood);

  // The well by the gate of Bethlehem (2 Sam 23:15): stone kerb, windlass frame, water jars
  {
    const [wx, wz] = BETHLEHEM_WELL;
    const g = footprintGround(wx, wz, 9, 9);
    const deck = g.max + 0.16;
    groundedBox('well', 8.6, 8.6, wx, wz, deck, mPave, 0.2);
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      box(0.98, 0.95, 0.5, wx + Math.cos(a) * 1.6, deck + 0.46, wz + Math.sin(a) * 1.6, mTrim, -a + Math.PI * 0.5, 2);
    }
    batcher.add(group, new THREE.CylinderGeometry(1.4, 1.4, 0.1, 16), wx, deck + 0.3, wz, mWater);
    for (const s of [-1, 1]) box(0.22, 2.9, 0.22, wx + s * 2.0, deck + 1.45, wz, mWood, 0, 2);
    box(4.5, 0.2, 0.2, wx, deck + 2.85, wz, mWood, 0, 2);
    box(0.05, 1.5, 0.05, wx, deck + 2.05, wz, mAwning, 0, 2);
    batcher.add(group, new THREE.CylinderGeometry(0.26, 0.2, 0.42, 8), wx, deck + 1.2, wz, mWood);
    for (const [jx, jz, s] of [[2.6, 1.9, 1], [3.1, 1.1, 0.8], [-2.5, 2.3, 1.1]]) jar(wx + jx, deck, wz + jz, s);
  }

  // Plastered open cistern holding winter rain
  {
    const [cx, cz] = BETHLEHEM_CISTERN;
    const g = footprintGround(cx, cz, 9, 7, 0.12);
    const rim = g.max + 0.95;
    groundedBox('cistern', 8.4, 6.4, cx, cz, g.max + 0.35, mPlasterWarm, 0.12);
    for (const s of [-1, 1]) {
      groundedBox('cistern', 9.4, 0.7, ...toWorld(cx, cz, 0.12, 0, s * 3.3), rim, mTrim, 0.12);
      groundedBox('cistern', 0.7, 7.3, ...toWorld(cx, cz, 0.12, s * 4.35, 0), rim, mTrim, 0.12);
    }
    box(8, 0.06, 5.9, cx, g.max + 0.62, cz, mWater, 0.12);
    jar(cx + 5.4, getH(cx + 5.4, cz + 2), cz + 2, 1.1);
  }

  // Vine arbours and courtyard trees tucked into the gaps between houses
  const arbors: XZ[] = [];
  const olives: XZS[] = [];
  const cypresses: XZS[] = [];
  const courtyardTarget = cinematic ? 34 : 26;
  for (let tries = 0; tries < 2600 && (arbors.length < 16 || olives.length < courtyardTarget); tries += 1) {
    const x = BETHLEHEM_VILLAGE_BOUNDS.minX + rng() * 206;
    const z = BETHLEHEM_VILLAGE_BOUNDS.minZ + rng() * 272;
    if (!isPointInsidePolygon(x, z, BETHLEHEM_VILLAGE_POLY) || !clearsExclusions(x, z, 3)) continue;
    const laneGap = distToLanes(x, z);
    if (arbors.length < 16 && laneGap > 2.4 && clearsHouses(x, z, 2.5) && !clearsHouses(x, z, 5) && arbors.every(([ax, az]) => Math.hypot(ax - x, az - z) > 14)) {
      arbors.push([x, z]);
      const g = footprintGround(x, z, 3.8, 3.2, 0.12);
      const top = g.max + 2.35;
      for (const sx of [-1.7, 1.7]) {
        for (const sz of [-1.4, 1.4]) groundedBox('arbor', 0.17, 0.17, ...toWorld(x, z, 0.12, sx, sz), top, mWood, 0.12, 0.5, 2);
      }
      for (let k = -2; k <= 2; k += 1) box(4.2, 0.1, 0.12, ...xyz(toWorld(x, z, 0.12, 0, k * 0.68), top + 0.05), mWood, 0.12, 2);
      for (let k = 0; k < 4; k += 1) {
        const [vx, vz] = toWorld(x, z, 0.12, -1.35 + k * 0.9, (k % 2 ? 0.45 : -0.45));
        batcher.add(group, createQuarryRockGeometry(0.95, 0.3, 1.25, k + x, 1, false), vx, top + 0.22, vz, mVine);
      }
      jar(...toWorldY(x, z, 0.12, 0.9, 0.6), 0.9);
      continue;
    }
    if (
      olives.length < courtyardTarget && laneGap > 0.9 && clearsHouses(x, z, 1.5) &&
      arbors.every(([ax, az]) => Math.hypot(ax - x, az - z) > 5) &&
      olives.every(([ox, oz]) => Math.hypot(ox - x, oz - z) > 7)
    ) {
      olives.push([x, z, 0.55 + rng() * 0.32]);
    }
  }
  function xyz([x, z]: XZ, y: number): [number, number, number] {
    return [x, y, z];
  }
  function toWorldY(x: number, z: number, rot: number, lx: number, lz: number): [number, number, number] {
    const [wx, wz] = toWorld(x, z, rot, lx, lz);
    return [wx, getH(wx, wz), wz];
  }

  // ── House with the manger stall (`traditional`) ────────────────────────────────────────────────────
  const rocks = new RockClusterBuilder(groundedProps);
  const outcrop = new THREE.Mesh(createGrottoOutcropGeometry(quality), mRock);
  outcrop.castShadow = true;
  outcrop.receiveShadow = true;
  group.add(outcrop);
  const vault = new THREE.Mesh(createGrottoVaultGeometry(), mVault);
  vault.receiveShadow = true;
  group.add(vault);
  // Bedrock breaking out either side of the mouth, where the walls meet the shelf
  for (const [x, z, rx, rise, rz, rot] of [
    [-22.3, 23.4, 1.7, 3.1, 1.3, 0.5], [-21.2, 24.6, 1.4, 1.3, 1.1, -0.3],
    [-22.2, 12.9, 1.8, 3.6, 1.4, -0.5], [-20.9, 11.9, 1.5, 1.5, 1.0, 0.4],
  ] as const) {
    rocks.add(x, z, rx, rise, rz, x * 0.31 + z, rot);
  }

  // The house itself. Its openings are kept so star-night can light them.
  const mangerHouseLights: RecordedBox[] = [];
  const opening = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    box(w, h, d, x, y, z, mDark);
    mangerHouseLights.push({ x, y, z, rot: 0, w, h, d });
  };
  const flatRoof = (x: number, z: number, w: number, d: number, y: number) => {
    box(w - 0.3, 0.3, d - 0.3, x, y + 0.14, z, mRoof);
    for (const s of [-1, 1]) {
      box(w + 0.24, 0.75, 0.42, x, y + 0.36, z + s * (d * 0.5 - 0.12), mCornice);
      box(0.42, 0.75, d - 0.5, x + s * (w * 0.5 - 0.09), y + 0.36, z, mCornice);
    }
  };
  {
    const { guestRoom: gr, familyWing: fw } = BETHLEHEM_MANGER_HOUSE;
    // Guest room (katalyma) on the rock directly above the stall. Side and back walls run down to
    // grade; the front stops on the shelf so the cave mouth stays open.
    const upperY = floorY + gr.floorAboveStallM;
    const front = gr.x + gr.w * 0.5;
    const wallTop = upperY + 3.7;
    box(gr.w, wallTop - upperY + 0.9, gr.d, gr.x, (wallTop + upperY - 0.9) * 0.5, gr.z, mPlaster);
    for (const s of [-1, 1]) {
      groundedBox('manger-house', gr.w - 0.1, 1.7, gr.x, gr.z + s * (gr.d * 0.5 - 0.85), upperY - 0.5, mBasement);
    }
    groundedBox('manger-house', 1.6, gr.d - 0.1, gr.x - gr.w * 0.5 + 0.8, gr.z, upperY - 0.5, mBasement);
    box(gr.w + 0.3, 0.32, gr.d + 0.3, gr.x, upperY - 0.5, gr.z, mCornice);
    flatRoof(gr.x, gr.z, gr.w, gr.d, wallTop);
    for (const wz of [-3.6, 0, 3.6]) {
      opening(0.24, 1.15, 0.95, front + 0.03, upperY + 1.9, gr.z + wz);
      box(0.4, 0.2, 1.4, front + 0.06, upperY + 2.58, gr.z + wz, mWood);
      box(0.4, 0.16, 1.3, front + 0.06, upperY + 1.24, gr.z + wz, mTrim);
    }
    // Roof booth of brushwood, as used in summer and at the Feast of Booths
    for (const bx of [-1, 1]) for (const bz of [-1, 1]) box(0.17, 2.2, 0.17, gr.x - 1.4 + bx * 2.3, wallTop + 1.3, gr.z + 1.6 + bz * 1.9, mWood, 0, 2);
    box(5.4, 0.16, 4.6, gr.x - 1.4, wallTop + 2.45, gr.z + 1.6, mAwning);

    // Outside stair from the courtyard to the guest-room door on the north wall
    const stairZ = gr.z - gr.d * 0.5 - 0.95;
    const landingX = front - 2.6;
    groundedBox('guest-stair', 3.0, 1.9, landingX, stairZ, upperY + 0.05, mPave);
    const northFace = gr.z - gr.d * 0.5;
    opening(1.2, 2.15, 0.24, landingX - 0.2, upperY + 1.12, northFace - 0.03);
    box(1.8, 0.28, 0.42, landingX - 0.2, upperY + 2.34, northFace - 0.06, mWood);
    const steps = 25;
    const run = 0.46;
    for (let s = 0; s < steps; s += 1) {
      const top = upperY + 0.05 - ((s + 1) / (steps + 1)) * (upperY + 0.25 - floorY);
      const sx = landingX + 1.5 + (s + 0.5) * run;
      groundedBox('guest-stair', run + 0.03, 1.7, sx, stairZ, top, mPave);
    }

    // Family wing: living room at courtyard level beside the stall, sleeping loft stepped back
    const wf = fw.x + fw.w * 0.5;
    const doorZ = fw.z + 2.9;
    const g = footprintGround(fw.x, fw.z, fw.w, fw.d);
    const wingTop = Math.max(floorY + 4.3, g.max + 2.5);
    groundedBox('manger-house', fw.w, fw.d, fw.x, fw.z, wingTop, mPlasterWarm, 0, 1.6);
    groundedBox('manger-house', fw.w + 0.3, fw.d + 0.3, fw.x, fw.z, Math.max(floorY + 0.7, g.min + 0.9), mBasement, 0, 1.6);
    flatRoof(fw.x, fw.z, fw.w, fw.d, wingTop);
    box(6.4, 2.9, 6.2, fw.x - 2.6, wingTop + 1.5, fw.z + 1.2, mPlaster);
    flatRoof(fw.x - 2.6, fw.z + 1.2, 6.4, 6.2, wingTop + 2.95);
    opening(0.24, 1.7, 1.1, fw.x + 0.63, wingTop + 1.1, fw.z + 1.2);
    const sill = Math.max(getH(wf + 0.5, doorZ), floorY - 0.25) + 0.22;
    opening(0.26, 2.15, 1.25, wf + 0.17, sill + 1.08, doorZ);
    box(0.46, 0.28, 1.9, wf + 0.2, sill + 2.3, doorZ, mWood);
    groundedBox('manger-house', 0.9, 1.9, wf + 0.5, doorZ, sill, mTrim, 0, 0.5);
    opening(0.24, 0.8, 0.8, wf + 0.03, sill + 1.9, doorZ - 2.3);

    // Courtyard gate on the lane: two piers, a timber lintel and a leaf standing open
    const gateY = getH(-6.9, 7.8);
    for (const px of [-9.0, -4.6]) {
      groundedBox('court-gate', 1.0, 1.0, px, 7.8, gateY + 2.9, mBasement);
      box(1.25, 0.25, 1.25, px, gateY + 2.98, 7.8, mTrim);
    }
    box(5.6, 0.34, 0.4, -6.8, gateY + 3.2, 7.8, mWood);
    box(0.12, 2.3, 1.8, -5.15, gateY + 1.3, 8.9, mWood);
    // Bread oven and grinding stone: everyday life of the same household
    batcher.add(group, new THREE.SphereGeometry(0.95, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 1.05, 1), -17.8, floorY - 0.27, 10.9, mPlasterWarm);
    box(0.2, 0.5, 0.55, -16.9, floorY + 0.05, 10.9, mDark);
    batcher.add(group, new THREE.CylinderGeometry(0.5, 0.56, 0.5, 10), -14.6, floorY - 0.02, 10.6, mTrim);
  }

  // Straw-strewn floor slab and threshold (terrain is levelled 0.25m below)
  groundedBox('grotto-floor', 11.4, 8.6, mouthX - 5.2, caveZ, floorY, mVault, 0, 0.9);
  groundedBox('grotto-floor', 1.3, 7.4, mouthX + 0.9, caveZ, floorY - 0.06, mPave, 0, 0.9);
  for (const [dx, dz, rx, rz, s] of [
    [-3.4, 0.2, 2.6, 2.2, 1.1], [-7.2, 1.9, 2.1, 1.6, 2.6], [-7.0, -1.9, 2.2, 1.5, 4.2], [0.9, 1.4, 1.5, 1.0, 6.3], [-9.0, 0, 1.6, 2.4, 8.1],
  ]) {
    batcher.add(group, createQuarryRockGeometry(rx, 0.14, rz, s, 1, false), mouthX + dx, floorY + 0.03, caveZ + dz, mHay);
  }

  // Wooden manger: splayed plank sides on crossed legs, heaped with golden straw and a linen cloth
  {
    const f = { x: mouthX - 3.1, y: floorY, z: caveZ, rot: 0.12 };
    for (const s of [-1, 1]) {
      part(new THREE.BoxGeometry(0.09, 0.62, 2.0), mWood, f, s * 0.48, 0.86, 0, [0, 0, -s * 0.5]);
      part(new THREE.BoxGeometry(1.02, 0.56, 0.09), mWood, f, 0, 0.82, s * 0.96);
      for (const t of [-1, 1]) part(new THREE.BoxGeometry(0.1, 1.0, 0.1), mWood, f, t * 0.22, 0.44, s * 0.74, [0, 0, t * 0.6]);
    }
    part(new THREE.BoxGeometry(0.62, 0.08, 1.9), mWood, f, 0, 0.6, 0);
    part(createQuarryRockGeometry(0.58, 0.3, 0.98, 5.5, 1, false), mHay, f, 0, 1.02, 0);
    part(createQuarryRockGeometry(0.34, 0.12, 0.6, 9.5, 1, true), mLinen, f, 0.02, 1.27, 0.05);
  }

  // Ox and donkey built from rounded volumes, heads lowered toward the manger
  const beast = (x: number, z: number, rot: number, mat: THREE.Material, s: number, ox: boolean) => {
    const f = { x, y: floorY, z, rot };
    const sphere = (rx: number, ry: number, rz: number) => new THREE.SphereGeometry(1, 10, 7).scale(rx * s, ry * s, rz * s);
    part(sphere(1.12, ox ? 0.56 : 0.47, ox ? 0.5 : 0.39), mat, f, 0, 1.18 * s, 0);
    part(sphere(0.52, ox ? 0.56 : 0.44, ox ? 0.46 : 0.34), mat, f, 0.72 * s, 1.26 * s, 0);
    part(new THREE.CylinderGeometry(0.2 * s, 0.33 * s, 0.9 * s, 8), mat, f, 1.28 * s, (ox ? 1.42 : 1.56) * s, 0, [0, 0, ox ? -1.15 : -0.85]);
    part(sphere(0.4, 0.22, 0.2), mat, f, (ox ? 1.84 : 1.78) * s, (ox ? 1.46 : 1.72) * s, 0, [0, 0, -0.45]);
    part(sphere(0.13, 0.13, 0.15), mDark, f, (ox ? 2.16 : 2.1) * s, (ox ? 1.3 : 1.56) * s, 0);
    for (const sz of [-1, 1]) {
      for (const lx of [-0.74, 0.72]) {
        part(new THREE.CylinderGeometry(0.13 * s, 0.09 * s, 1.0 * s, 7), mat, f, lx * s, 0.5 * s, sz * 0.25 * s);
      }
      if (ox) part(new THREE.ConeGeometry(0.06 * s, 0.5 * s, 6), mLinen, f, 1.62 * s, 1.76 * s, sz * 0.3 * s, [sz * 0.9, 0, 0]);
      else part(new THREE.ConeGeometry(0.075 * s, 0.46 * s, 6), mat, f, 1.52 * s, 2.03 * s, sz * 0.12 * s, [sz * 0.22, 0, 0.3]);
    }
    part(new THREE.CylinderGeometry(0.035 * s, 0.05 * s, 0.95 * s, 5), ox ? mat : mDark, f, -1.12 * s, 0.95 * s, 0, [0, 0, -0.16]);
  };
  beast(mouthX - 6.5, caveZ + 1.75, 0.22, mOx, 1.05, true);
  beast(mouthX - 6.2, caveZ - 1.8, -0.24, mDonkey, 0.92, false);

  // Oil lamps: one on a rock-cut niche shelf, one hanging from the shed beam
  const lampA: [number, number, number] = [mouthX - 2.1, floorY + 2.55, caveZ - 3.15];
  const lampB: [number, number, number] = [mouthX + 6.4, floorY + 2.7, caveZ + 7.1];
  box(0.7, 0.16, 0.9, lampA[0], lampA[1] - 0.2, lampA[2] - 0.15, mTrim, 0, 2);
  for (const [lx, ly, lz] of [lampA, lampB]) {
    batcher.add(group, new THREE.SphereGeometry(0.2, 8, 6).scale(1.25, 0.6, 1), lx, ly, lz, mLamp, 0, false);
  }
  box(0.04, 0.9, 0.04, lampB[0], lampB[1] + 0.5, lampB[2], mWood, 0, 2);

  // Timber lean-to against the south flank; the arch itself stays unobstructed
  {
    const sx = mouthX + 4.4;
    const sz = caveZ + 8.2;
    for (const [px, pz, h] of [[3.1, -2.6, 3.4], [3.1, 2.6, 3.4], [-1.6, -2.6, 4.2], [-1.6, 2.6, 4.2]]) {
      groundedBox('lean-to', 0.26, 0.26, sx + px, sz + pz, floorY + h, mWood, 0, 0.5, 2);
    }
    const f = { x: sx, y: floorY, z: sz, rot: 0 };
    const pitch = -Math.atan2(0.8, 4.7);
    for (const pz of [-2.6, 0, 2.6]) part(new THREE.BoxGeometry(6.4, 0.2, 0.2), mWood, f, 0.6, 3.88, pz, [0, 0, pitch]);
    for (let k = 0; k < 9; k += 1) {
      part(createWorldScaledBoxGeometry(6.9, 0.14, 0.62, 2), k % 2 ? mAwning : mWood, f, 0.6, 4.06 + (k % 3) * 0.03, -2.56 + k * 0.64, [0, 0, pitch]);
    }
    // Fodder, water trough and jars under the shed
    for (const [hx, hz, s] of [[-1.0, 1.3, 1], [0.2, 1.7, 0.8]]) {
      part(createQuarryRockGeometry(0.95 * s, 0.72 * s, 0.9 * s, hx + 3, 1, false), mHay, f, hx, 0.45 * s, hz);
    }
    groundedBox('trough', 0.9, 2.1, sx + 2.2, sz + 0.5, floorY + 0.55, mTrim, 0, 0.5, 2);
    box(0.62, 0.05, 1.8, sx + 2.2, floorY + 0.56, sz + 0.5, mWater);
    for (const [jx, jz, s] of [[1.4, -2.0, 1], [2.0, -1.7, 0.8]]) jar(sx + jx, floorY - 0.24, sz + jz, s);
  }
  // Low dry-stone wall around the rest of the courtyard (east and south)
  addSegmentedTerraceWall(group, batcher, -3.4, 18, 19.6, Math.PI * 0.5, getH, mBasement, 3);
  addSegmentedTerraceWall(group, batcher, -8.6, 27.8, 10.6, 0, getH, mBasement, 3);

  // ── Shepherds' Field: Migdal Eder ────────────────────────────────────────────────────
  const [tx, tz] = BETHLEHEM_FIELD.tower;
  const towerGround = footprintGround(tx, tz, 11, 11);
  const ty = towerGround.max;
  {
    const plinthBottom = towerGround.min - 1.8;
    const plinthH = ty + 2.6 - plinthBottom;
    batcher.add(group, createBatteredBoxGeometry(10.8, plinthH, 10.8, 0.9), tx, plinthBottom + plinthH * 0.5, tz, mBasement);
    groundedProps.push({ id: 'migdal-eder', bottomY: plinthBottom, minGroundY: towerGround.min });
    batcher.add(group, createBatteredBoxGeometry(8.8, 9.6, 8.8, 0.9), tx, ty + 7.3, tz, mBasement);
    for (const y of [2.68, 7.9]) box(y < 5 ? 9.9 : 8.7, 0.3, y < 5 ? 9.9 : 8.7, tx, ty + y, tz, mTrim);
    box(9.4, 0.5, 9.4, tx, ty + 12.3, tz, mTrim);
    // Corbelled parapet with merlons around the watch platform
    for (const s of [-1, 1]) {
      box(9.4, 1.0, 0.6, tx, ty + 13.0, tz + s * 4.4, mBasement);
      box(0.6, 1.0, 8.2, tx + s * 4.4, ty + 13.0, tz, mBasement);
      for (let k = -2; k <= 2; k += 1) {
        box(1.05, 0.85, 0.62, tx + k * 2.08, ty + 13.9, tz + s * 4.4, mTrim);
        if (Math.abs(k) < 2) box(0.62, 0.85, 1.05, tx + s * 4.4, ty + 13.9, tz + k * 2.08, mTrim);
      }
      for (const c of [-1, 1]) box(0.2, 3.0, 0.2, tx + s * 1.9, ty + 14.0, tz + c * 1.9, mWood, 0, 2);
    }
    box(5.0, 0.18, 5.0, tx, ty + 15.55, tz, mAwning);
    box(4.2, 0.16, 4.2, tx, ty + 15.72, tz, mHay);
    batcher.add(group, new THREE.SphereGeometry(0.26, 8, 6), tx, ty + 14.4, tz + 1.9, mLamp, 0, false);
    // Raised door on the south face, reached by a stair running along the wall
    const doorY = ty + 2.84;
    const faceZ = tz + 4.36;
    box(1.5, 2.3, 0.3, tx - 1.8, doorY + 1.15, faceZ - 0.06, mDark);
    box(2.2, 0.35, 0.5, tx - 1.8, doorY + 2.45, faceZ, mWood);
    for (const s of [-1, 1]) box(0.32, 2.3, 0.42, tx - 1.8 + s * 0.9, doorY + 1.15, faceZ, mTrim);
    const stairZ = tz + 6.15;
    groundedBox('tower-stair', 2.6, 2.2, tx - 1.8, stairZ - 0.3, doorY, mTrim);
    const steps = 9;
    for (let s = 0; s < steps; s += 1) {
      const sx = tx - 0.5 + (s + 0.5) * 0.62;
      const top = doorY - ((s + 1) / (steps + 1)) * (doorY - getH(tx + 5.2, stairZ));
      groundedBox('tower-stair', 0.66, 1.6, sx, stairZ, top, mTrim);
    }
    // Slit windows on the upper stage
    for (const [ox, oz, w, d] of [[2.0, 4.1, 0.5, 0.3], [4.1, 0, 0.3, 0.5], [4.1, -2, 0.3, 0.5], [-4.1, 1, 0.3, 0.5]]) {
      box(w, 1.3, d, tx + ox, ty + 9.9, tz + oz, mDark);
    }
  }

  // Dry-stone sheepfold: short grounded segments, thorn-brush coping, a hurdle gate facing the fire
  const [fx, fz] = BETHLEHEM_FIELD.fold;
  const { foldRx, foldRz } = BETHLEHEM_FIELD;
  const foldPt = (a: number): XZ => [fx + Math.cos(a) * foldRx, fz + Math.sin(a) * foldRz];
  const foldSegs = 30;
  for (let i = 1; i < foldSegs; i += 1) {
    const p0 = foldPt(((i - 0.5) / foldSegs) * Math.PI * 2);
    const p1 = foldPt(((i + 0.5) / foldSegs) * Math.PI * 2);
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const ang = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]);
    const mx = (p0[0] + p1[0]) * 0.5;
    const mz = (p0[1] + p1[1]) * 0.5;
    const top = footprintGround(mx, mz, len, 1, ang).max + 1.5 + ((i * 7) % 5) * 0.06;
    groundedBox('fold-wall', len + 0.35, 0.95, mx, mz, top, mBasement, ang);
    batcher.add(group, createQuarryRockGeometry(len * 0.52, 0.24, 0.5, i, 1, false), mx, top + 0.1, mz, i % 3 ? mWood : mTrim, ang);
  }
  for (const s of [-1, 1]) {
    const [gx, gz] = [fx + foldRx, fz + s * 1.65];
    groundedBox('fold-gate', 0.8, 0.8, gx, gz, getH(gx, gz) + 2.1, mTrim);
  }
  for (const y of [0.45, 0.9, 1.35]) box(0.1, 0.12, 2.5, fx + foldRx, getH(fx + foldRx, fz) + y, fz, mWood, 0, 2);
  // Brush-roofed shelter along the back of the fold
  {
    const bx = fx - 11.5;
    const top = footprintGround(bx, fz, 5, 9).max + 2.5;
    for (const px of [-2, 2]) for (const pz of [-4, 0, 4]) groundedBox('fold-shelter', 0.2, 0.2, bx + px, fz + pz, top, mWood, 0, 0.5, 2);
    box(5.2, 0.16, 9.4, bx, top + 0.06, fz, mWood);
    for (let k = 0; k < 5; k += 1) {
      batcher.add(group, createQuarryRockGeometry(2.7, 0.26, 1.15, k * 2.3, 1, true), bx, top + 0.22, fz - 3.8 + k * 1.9, mHay);
    }
  }

  // Shepherds' fire
  const [cfx, cfz] = BETHLEHEM_FIELD.fire;
  const cfy = getH(cfx, cfz);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    batcher.add(group, createQuarryRockGeometry(0.36, 0.26, 0.3, i, 1, false), cfx + Math.cos(a) * 1.15, cfy + 0.1, cfz + Math.sin(a) * 1.15, mTrim, a);
  }
  for (let i = 0; i < 4; i += 1) {
    part(new THREE.CylinderGeometry(0.1, 0.12, 1.6, 6), mWood, { x: cfx, y: cfy, z: cfz, rot: i * 0.8 }, 0, 0.26 + i * 0.05, 0, [0, 0, 1.35]);
  }
  batcher.add(group, new THREE.SphereGeometry(0.5, 8, 5).scale(1, 0.35, 1), cfx, cfy + 0.14, cfz, mLamp, 0, false);
  for (const [lx, lz, r] of [[-3.2, 1.4, 1.2], [1.0, 3.4, 0.2]]) {
    part(new THREE.CylinderGeometry(0.24, 0.26, 2.1, 7), mWood, { x: cfx + lx, y: getH(cfx + lx, cfz + lz), z: cfz + lz, rot: r }, 0, 0.2, 0, [0, 0, Math.PI * 0.5]);
  }

  // Flock: most penned in the fold, the rest grazing between fold, tower and fire
  const sheep: XZS[] = [];
  for (let tries = 0; tries < 900 && sheep.length < 54; tries += 1) {
    const penned = sheep.length < 30;
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng());
    const x = penned ? fx + Math.cos(a) * r * (foldRx - 2.4) : fx + 8 + Math.cos(a) * (18 + r * 34);
    const z = penned ? fz + Math.sin(a) * r * (foldRz - 2.4) : fz + Math.sin(a) * (16 + r * 26);
    const inFold = Math.hypot((x - fx) / (foldRx + 1.8), (z - fz) / (foldRz + 1.8)) < 1;
    if (!penned && inFold) continue;
    if (Math.hypot(x - cfx, z - cfz) < 5.5 || Math.hypot(x - tx, z - tz) < 11) continue;
    if (sheep.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < 1.9)) continue;
    sheep.push([x, z, rng() * Math.PI * 2]);
  }
  addSheepFlock(group, sheep, getH);

  // Distant figures for scale: shepherds at the fire, villagers in the lanes
  addDistantSilhouettes(
    group,
    [
      [cfx - 2.6, cfz - 1.6], [cfx + 2.7, cfz + 0.6], [cfx - 0.6, cfz - 3.0], [fx + 24, fz - 7], [tx - 9, tz + 9],
      [BETHLEHEM_WELL[0] + 3.6, BETHLEHEM_WELL[1] - 1], [-60, getBethlehemLaneZ(-60)], [-128, getBethlehemLaneZ(-128)], [-176, getBethlehemLaneZ(-176)],
    ],
    (x, z) => {
      if (Math.hypot(x - BETHLEHEM_WELL[0], z - BETHLEHEM_WELL[1]) < 4.2) return footprintGround(...BETHLEHEM_WELL, 9, 9).max + 0.16;
      return getH(x, z) + (minDistToPolyline(x, z, BETHLEHEM_STREETS[0]) < 2 ? 0.35 : 0);
    },
    '#5a4636',
  );

  // ── Farmed slopes: broken terrace walls traced along the contours ────────────────────
  const nearPath = (x: number, z: number, pad: number) => BETHLEHEM_FOOTPATHS.some((p) => minDistToPolyline(x, z, p) < pad);
  const nearVillage = (x: number, z: number, pad: number) =>
    isPointInsidePolygon(x, z, BETHLEHEM_VILLAGE_POLY) || minDistToPolyline(x, z, BETHLEHEM_VILLAGE_POLY) < pad;
  const nearCave = (x: number, z: number, pad: number) => x > -40 - pad && x < 0 + pad && Math.abs(z - caveZ) < 16 + pad;
  const inPasture = (x: number, z: number, pad: number) =>
    Math.hypot(x - 158, z - 36) < 50 + pad || Math.hypot(x - tx, z - tz) < 14 + pad;
  const terracePts: XZ[] = [];
  const ridgeX = -85;
  const contourRadius = (phi: number, level: number): number | null => {
    for (let r = 50; r < 330; r += 4) {
      if (getH(ridgeX + Math.cos(phi) * r, Math.sin(phi) * r) < level) {
        let lo = r - 4;
        let hi = r;
        for (let k = 0; k < 8; k += 1) {
          const m = (lo + hi) * 0.5;
          if (getH(ridgeX + Math.cos(phi) * m, Math.sin(phi) * m) < level) hi = m;
          else lo = m;
        }
        return hi;
      }
    }
    return null;
  };
  for (const [li, level] of [71, 65, 59, 53, 47, 41, 35, 29].entries()) {
    let prev: XZ | null = null;
    const steps = 84 + li * 6;
    for (let i = 0; i <= steps; i += 1) {
      const phi = (i / steps) * Math.PI * 2;
      const r = contourRadius(phi, level);
      const p: XZ | null = r === null ? null : [ridgeX + Math.cos(phi) * r, Math.sin(phi) * r];
      if (p && prev) {
        const mx = (p[0] + prev[0]) * 0.5;
        const mz = (p[1] + prev[1]) * 0.5;
        const len = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
        const broken = fbm2D(mx * 0.03 + li * 5.3, mz * 0.03, 2) < 0.27;
        if (len < 24 && !broken && !nearVillage(mx, mz, 7) && !nearCave(mx, mz, 8) && !inPasture(mx, mz, 6) && !nearPath(mx, mz, len * 0.5 + 1.5)) {
          addSegmentedTerraceWall(group, batcher, mx, mz, len + 0.4, Math.atan2(-(p[1] - prev[1]), p[0] - prev[0]), getH, mBasement, 5.5);
          terracePts.push([mx, mz]);
        }
      }
      prev = p;
    }
  }

  // Bedrock ledges and fallen stone across the slopes and the edge of the pasture
  const slopeOk = (x: number, z: number, pad: number) =>
    !nearVillage(x, z, 5 + pad) && !nearCave(x, z, 4 + pad) && !nearPath(x, z, 2.5 + pad);
  for (let i = 0, made = 0; i < 260 && made < (cinematic ? 34 : 24); i += 1) {
    const x = -260 + rng() * 480;
    const z = -210 + rng() * 430;
    if (!slopeOk(x, z, 4) || inPasture(x, z, -6)) continue;
    rocks.addLedge(x, z, 0.6 + rng() * 0.6, i * 1.37, rng() * Math.PI);
    made += 1;
  }
  group.add(rocks.build(mRock));
  const rubble: XZ[] = [];
  for (const [x, z] of terracePts) {
    if (rng() < 0.55) rubble.push([x + (rng() - 0.5) * 9, z + (rng() - 0.5) * 9]);
  }
  for (let i = 0; i < 90; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 40 + rng() * 34;
    rubble.push([158 + Math.cos(a) * r, 36 + Math.sin(a) * r]);
  }
  group.add(
    createRubbleSkirtInstanced(
      rubble.filter(([x, z]) => !nearPath(x, z, 2) && !nearVillage(x, z, 1) && Math.hypot(x - tx, z - tz) > 9),
      (x, z) => getH(x, z) - 0.3,
      mRock,
      6042,
      [0.6, 1.9],
    ),
  );

  // Olive terraces in planted rows between the walls, cypress clumps on the shoulders
  const treeSpots: XZ[] = [];
  const tryTree = (x: number, z: number, gap: number): boolean => {
    if (!slopeOk(x, z, 1) || inPasture(x, z, 0)) return false;
    if (treeSpots.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < gap)) return false;
    treeSpots.push([x, z]);
    return true;
  };
  const oliveTarget = olives.length + (cinematic ? 210 : 150);
  for (let i = 0; i < 6000 && olives.length < oliveTarget; i += 1) {
    const [wx, wz] = terracePts[Math.floor(rng() * terracePts.length)];
    if (wx < -60 && rng() < 0.7) continue; // plant the faces the three viewpoints actually see
    const d = Math.hypot(wx - ridgeX, wz);
    const up = -(3.6 + rng() * 2.4); // planting bed on the uphill side of the wall
    const x = wx + ((wx - ridgeX) / d) * up + (rng() - 0.5) * 8;
    const z = wz + (wz / d) * up + (rng() - 0.5) * 8;
    if (tryTree(x, z, 6.2)) olives.push([x, z, 1.0 + rng() * 0.55]);
  }
  for (let i = 0; i < 900 && cypresses.length < (cinematic ? 54 : 40); i += 1) {
    const clump = Math.floor(i / 60);
    const a = clump * 2.4 + 0.5;
    const x = -10 + Math.cos(a) * (150 + (clump % 4) * 38) + (rng() - 0.5) * 26;
    const z = 10 + Math.sin(a) * (120 + (clump % 3) * 34) + (rng() - 0.5) * 26;
    if (tryTree(x, z, 4.2)) cypresses.push([x, z, 0.7 + rng() * 0.5]);
  }
  const treeGround = (x: number, z: number) => getH(x, z) - 0.12;
  addTreeGroves(group, olives, treeGround, 'olive');
  addTreeGroves(group, cypresses, treeGround, 'cypress');

  // ── Light: lamps, fire, and the star ─────────────────────────────────────────────────
  if (starNight) {
    // Lamplight in roughly a third of the village's own doors and windows
    const mGlow = new THREE.MeshStandardMaterial({ color: '#3a2412', emissive: '#ff8a2c', emissiveIntensity: 0.95, roughness: 0.9 });
    const lit = [...batcher.openings.slice(0, openingCount).filter(() => rng() < 0.36), ...mangerHouseLights];
    for (const o of lit) {
      batcher.add(group, new THREE.BoxGeometry(o.w < o.d ? o.w + 0.06 : o.w - 0.1, o.h - 0.1, o.w < o.d ? o.d - 0.1 : o.d + 0.06), o.x, o.y, o.z, mGlow, o.rot, false, false);
    }
  }
  const campfire = createCampfirePoints([[cfx, cfy + 0.25, cfz]], 0.85);
  const lamps = createCampfirePoints([[lampA[0], lampA[1] + 0.12, lampA[2]], [lampB[0], lampB[1] + 0.12, lampB[2]], [tx, ty + 14.55, tz + 1.9]], 0.16);
  const smoke = createCampfireSmoke(cfx, cfy, cfz);
  group.add(campfire.points, lamps.points, smoke.points);

  // Rock and terrain shaders only respond to `eventLight`, so these warm the timber, straw and animals.
  // All exist in day and star mode, which keeps the light count (and compiled programs) stable.
  const grottoGlow = starNight ? 95 : 42;
  const fireGlow = starNight ? 48 : 20;
  const grottoLight = new THREE.PointLight('#ffb35a', grottoGlow, 24, 1.7);
  grottoLight.position.set(mouthX - 1.6, floorY + 3.1, caveZ - 0.6);
  const fireLight = new THREE.PointLight('#ffac68', fireGlow, 46, 1.7);
  fireLight.position.set(cfx, cfy + 1.8, cfz);
  const starLight = new THREE.PointLight('#ffe2ae', starNight ? 150 : 0, 300, 1.1);
  starLight.position.set(mouthX - 10, floorY + 44, caveZ);
  group.add(grottoLight, fireLight, starLight);

  let star: ReturnType<typeof createBethlehemStarGroup> | null = null;
  if (starNight) {
    star = createBethlehemStarGroup(mouthX - 8, floorY + 50, floorY + 11, caveZ);
    group.add(star.group);
  }

  batcher.flush();
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    placedHouses,
    groundedProps,
    rooftopStairCount,
    treeCounts: { olive: olives.length, cypress: cypresses.length },
    eventLight: starNight
      ? { position: [mouthX + 9, floorY + 22, caveZ], color: '#ffdfa0', radius: 280, intensity: 1.15 }
      : { position: [cfx, cfy + 4, cfz], color: '#ffaa44', radius: 60, intensity: 0.75 },
    onFrame: (t) => {
      campfire.update(t);
      lamps.update(t);
      smoke.update(t);
      star?.update(t);
      const flicker = 0.9 + 0.07 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 15.7 + 1.3);
      grottoLight.intensity = grottoGlow * (0.96 + (flicker - 0.9) * 0.4);
      fireLight.intensity = fireGlow * flicker;
    },
  };
}
