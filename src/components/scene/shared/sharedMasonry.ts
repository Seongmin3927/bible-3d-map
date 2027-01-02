import * as THREE from 'three';

export type MasonryPreset =
  | 'fieldstone'
  | 'ashlar-quoin'
  | 'iron-age'
  | 'patched'
  | 'flagstone'
  | 'plaster'
  | 'limestone-rock';

export interface MasonryTextureSet {
  map?: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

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

function hashTile(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function tileableNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hashTile(ix, iy, freq, seed);
  const b = hashTile(ix + 1, iy, freq, seed);
  const c = hashTile(ix, iy + 1, freq, seed);
  const d = hashTile(ix + 1, iy + 1, freq, seed);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

function tileableFbm(u: number, v: number, seed: number): number {
  return (
    tileableNoise(u, v, 8, seed) * 0.5 +
    tileableNoise(u, v, 16, seed + 17) * 0.3 +
    tileableNoise(u, v, 32, seed + 37) * 0.2
  );
}

interface PresetConfig {
  seed: number;
  rows: number;
  cols: number;
  mortarGap: number;
  irregularity: number;
  baseRgb: [number, number, number];
  altRgb: [number, number, number];
  mortarRgb: [number, number, number];
  roughBase: number;
  bumpStrength: number;
  quoinAccent?: boolean;
  patchedMix?: boolean;
  rockStrata?: boolean;
  weatherCloud?: boolean;
}

const MASONRY_PRESETS: Record<MasonryPreset, PresetConfig> = {
  // David (BC 1000): heavy irregular cyclopean/fieldstone boulders & deep earthen mortar
  fieldstone: {
    seed: 1001,
    rows: 7,
    cols: 5,
    mortarGap: 0.085,
    irregularity: 0.36,
    baseRgb: [176, 152, 118],
    altRgb: [138, 118, 90],
    mortarRgb: [78, 66, 52],
    roughBase: 232,
    bumpStrength: 4.8,
  },
  // Solomon (BC 950): dressed ashlar courses with alternating quoin rhythm (NO Herodian bossed margins!)
  'ashlar-quoin': {
    seed: 9501,
    rows: 8,
    cols: 6,
    mortarGap: 0.042,
    irregularity: 0.08,
    baseRgb: [216, 198, 166],
    altRgb: [192, 174, 142],
    mortarRgb: [112, 99, 82],
    roughBase: 204,
    bumpStrength: 3.4,
    quoinAccent: true,
  },
  // Hezekiah (BC 701): heavy Judahite defensive coursed masonry
  'iron-age': {
    seed: 7011,
    rows: 7,
    cols: 5,
    mortarGap: 0.056,
    irregularity: 0.18,
    baseRgb: [184, 164, 134],
    altRgb: [148, 130, 104],
    mortarRgb: [86, 74, 58],
    roughBase: 222,
    bumpStrength: 4.2,
  },
  // Nehemiah (BC 445): visibly patched 52-day repair mixing weathered rubble & fresh limestone (softened contrast!)
  patched: {
    seed: 4451,
    rows: 8,
    cols: 6,
    mortarGap: 0.064,
    irregularity: 0.22,
    baseRgb: [192, 178, 152],
    altRgb: [148, 134, 112],
    mortarRgb: [96, 86, 70],
    roughBase: 226,
    bumpStrength: 4.0,
    patchedMix: true,
  },
  // Temple & plaza dressed limestone flagstones (softened mortar contrast + non-repeating world-space weathering!)
  flagstone: {
    seed: 3311,
    rows: 5,
    cols: 5,
    mortarGap: 0.024,
    irregularity: 0.24,
    baseRgb: [148, 136, 117],
    altRgb: [130, 119, 102],
    mortarRgb: [118, 109, 93],
    roughBase: 234,
    bumpStrength: 1.85,
    weatherCloud: true,
  },
  // Pure organic stratified sedimentary limestone rock (ZERO brick/block grid!)
  'limestone-rock': {
    seed: 8821,
    rows: 1,
    cols: 1,
    mortarGap: 0.0,
    irregularity: 0.0,
    baseRgb: [144, 130, 108],
    altRgb: [108, 96, 78],
    mortarRgb: [72, 63, 50],
    roughBase: 242,
    bumpStrength: 5.2,
    rockStrata: true,
  },
  // Warm weathered Levantine mud/lime plaster (tactile grain, never blinding white cubes!)
  plaster: {
    seed: 5511,
    rows: 3,
    cols: 3,
    mortarGap: 0.01,
    irregularity: 0.45,
    baseRgb: [176, 160, 134],
    altRgb: [158, 143, 120],
    mortarRgb: [142, 128, 106],
    roughBase: 238,
    bumpStrength: 1.5,
  },
};

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Generates tileable procedural PBR masonry maps (`map`, `normalMap`, `roughnessMap`)
 * using a deterministic heightfield + 3×3 Sobel normal derivation + crevice AO.
 * Returns `{}` gracefully in Node/Vitest where `document` is unavailable.
 */
export function createMasonryTextureSet(
  preset: MasonryPreset,
  quality: 'standard' | 'cinematic' = 'standard',
  repeatX = 1,
  repeatY = 1,
): MasonryTextureSet {
  if (typeof document === 'undefined') return {};
  const cfg = MASONRY_PRESETS[preset];
  const size = quality === 'cinematic' ? 512 : 256;
  const rng = mulberry32(cfg.seed);

  // Build deterministic stone grid properties
  const rowOffsets = new Float32Array(cfg.rows);
  const rowHeights = new Float32Array(cfg.rows);
  let rowSum = 0;
  for (let r = 0; r < cfg.rows; r += 1) {
    rowOffsets[r] = (r % 2) * 0.5 + (rng() - 0.5) * cfg.irregularity * 0.6;
    const h = 1 + (rng() - 0.5) * cfg.irregularity * 0.9;
    rowHeights[r] = Math.max(0.55, h);
    rowSum += rowHeights[r];
  }
  const rowStarts = new Float32Array(cfg.rows + 1);
  let acc = 0;
  for (let r = 0; r < cfg.rows; r += 1) {
    rowStarts[r] = acc / rowSum;
    acc += rowHeights[r];
  }
  rowStarts[cfg.rows] = 1;

  const stoneCount = cfg.rows * cfg.cols;
  const stoneTone = new Float32Array(stoneCount);
  const stoneHeight = new Float32Array(stoneCount);
  const stoneIsFresh = new Uint8Array(stoneCount);
  for (let i = 0; i < stoneCount; i += 1) {
    stoneTone[i] = rng();
    stoneHeight[i] = 0.68 + rng() * 0.32;
    stoneIsFresh[i] = rng() > 0.48 ? 1 : 0;
  }

  const heightBuf = new Float32Array(size * size);
  const cCan = document.createElement('canvas');
  const nCan = document.createElement('canvas');
  const rCan = document.createElement('canvas');
  cCan.width = nCan.width = rCan.width = size;
  cCan.height = nCan.height = rCan.height = size;
  const cCtx = cCan.getContext('2d');
  const nCtx = nCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  if (!cCtx || !nCtx || !rCtx) return {};

  const cImg = cCtx.createImageData(size, size);
  const nImg = nCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  // Pass 1: Evaluate tileable heightfield, crevice AO albedo, and roughness
  for (let py = 0; py < size; py += 1) {
    const v = py / size;
    for (let px = 0; px < size; px += 1) {
      const u = px / size;
      const macro = tileableFbm(u, v, cfg.seed + 101);
      const micro = tileableNoise(u, v, 32, cfg.seed + 211);
      const idx4 = (py * size + px) * 4;

      // Pure organic sedimentary limestone rock (bypasses rectangular masonry block math!)
      if (cfg.rockStrata) {
        const ledge = Math.sin(v * Math.PI * 6.0 + macro * 4.5) * 0.5 + 0.5;
        const crackNoise = tileableNoise(u, v, 16, cfg.seed + 313);
        const crack = crackNoise > 0.78 ? (crackNoise - 0.78) * 3.0 : 0;
        const h = Math.max(0.05, Math.min(1.0, 0.28 + ledge * 0.36 + macro * 0.24 + micro * 0.14 - crack * 0.45));
        heightBuf[py * size + px] = h;
        const mixT = Math.max(0, Math.min(1, 0.2 + ledge * 0.55 + (macro - 0.5) * 0.35));
        const cr = cfg.altRgb[0] * (1 - mixT) + cfg.baseRgb[0] * mixT;
        const cg = cfg.altRgb[1] * (1 - mixT) + cfg.baseRgb[1] * mixT;
        const cb = cfg.altRgb[2] * (1 - mixT) + cfg.baseRgb[2] * mixT;
        const rockShade = (0.78 + h * 0.32) * (1 - crack * 0.42);
        cImg.data[idx4] = clampByte(cr * rockShade);
        cImg.data[idx4 + 1] = clampByte(cg * rockShade);
        cImg.data[idx4 + 2] = clampByte(cb * rockShade);
        cImg.data[idx4 + 3] = 255;
        const rb = clampByte(cfg.roughBase + (micro - 0.5) * 20);
        rImg.data[idx4] = rb;
        rImg.data[idx4 + 1] = rb;
        rImg.data[idx4 + 2] = rb;
        rImg.data[idx4 + 3] = 255;
        continue;
      }

      // Subtle organic warp for hand-laid fieldstone & repaired walls
      const warpV = (macro - 0.5) * cfg.irregularity * 0.085;
      const warpU = (micro - 0.5) * cfg.irregularity * 0.045;
      const vw = (((v + warpV) % 1) + 1) % 1;
      const uw = (((u + warpU) % 1) + 1) % 1;

      let row = 0;
      for (let r = 0; r < cfg.rows; r += 1) {
        if (vw >= rowStarts[r] && vw < rowStarts[r + 1]) {
          row = r;
          break;
        }
      }
      const r0 = rowStarts[row];
      const r1 = rowStarts[row + 1];
      const lv = (vw - r0) / Math.max(0.001, r1 - r0);

      const shiftedU = (((uw + rowOffsets[row] / cfg.cols) % 1) + 1) % 1;
      const colF = shiftedU * cfg.cols;
      const col = Math.floor(colF) % cfg.cols;
      const lu = colF - Math.floor(colF);

      const sIdx = row * cfg.cols + col;
      const edgeU = Math.min(lu, 1 - lu);
      const edgeV = Math.min(lv, 1 - lv);
      const gap = cfg.mortarGap * (0.75 + 0.5 * micro);
      const bevelU = Math.min(1, Math.max(0, (edgeU - gap * 0.5) / (gap * 1.4)));
      const bevelV = Math.min(1, Math.max(0, (edgeV - gap * 0.5) / (gap * 1.4)));
      const mask = bevelU * bevelV;
      const bevelCurve = Math.sqrt(mask);

      // Height combines mortar recess + stone pillow + surface grit
      const grit = (micro - 0.5) * 0.14 + (macro - 0.5) * 0.18;
      const h = mask * (stoneHeight[sIdx] + grit * 0.55) + (1 - mask) * (0.08 + micro * 0.08);
      heightBuf[py * size + px] = h;

      // Color selection per preset
      let tone = stoneTone[sIdx];
      let sr = cfg.baseRgb[0] * (1 - tone) + cfg.altRgb[0] * tone;
      let sg = cfg.baseRgb[1] * (1 - tone) + cfg.altRgb[1] * tone;
      let sb = cfg.baseRgb[2] * (1 - tone) + cfg.altRgb[2] * tone;

      if (cfg.quoinAccent && (col === 0 || col === cfg.cols - 1) && row % 2 === 0) {
        sr += 10;
        sg += 9;
        sb += 7;
      }
      if (cfg.patchedMix) {
        // Larger, softer repair zones (eliminates distance speckling!)
        const patchZone = tileableNoise(u, v, 2, cfg.seed + 503);
        const fresh = patchZone > 0.54 ? stoneIsFresh[sIdx] === 1 || patchZone > 0.68 : false;
        if (fresh) {
          sr = 186 + (tone - 0.5) * 8;
          sg = 175 + (tone - 0.5) * 8;
          sb = 154 + (tone - 0.5) * 7;
        } else {
          sr = 158 + (tone - 0.5) * 9;
          sg = 147 + (tone - 0.5) * 9;
          sb = 128 + (tone - 0.5) * 8;
        }
      }

      // Bake crevice AO right into albedo near mortar joints (weathering moved to world-space shader!)
      const ao = 0.68 + 0.32 * bevelCurve;
      const grainMod = 0.88 + macro * 0.2 + (micro - 0.5) * 0.08;
      const mr = cfg.mortarRgb[0] * (0.85 + micro * 0.3);
      const mg = cfg.mortarRgb[1] * (0.85 + micro * 0.3);
      const mb = cfg.mortarRgb[2] * (0.85 + micro * 0.3);

      cImg.data[idx4] = clampByte((mr * (1 - bevelCurve) + sr * bevelCurve) * ao * grainMod);
      cImg.data[idx4 + 1] = clampByte((mg * (1 - bevelCurve) + sg * bevelCurve) * ao * grainMod);
      cImg.data[idx4 + 2] = clampByte((mb * (1 - bevelCurve) + sb * bevelCurve) * ao * grainMod);
      cImg.data[idx4 + 3] = 255;

      const rough = bevelCurve > 0.5 ? cfg.roughBase + (macro - 0.5) * 28 : 244;
      const rb = clampByte(rough);
      rImg.data[idx4] = rb;
      rImg.data[idx4 + 1] = rb;
      rImg.data[idx4 + 2] = rb;
      rImg.data[idx4 + 3] = 255;
    }
  }

  // Pass 2: 3×3 Sobel normal derivation (tangent-space RGB)
  const sampleH = (x: number, y: number) =>
    heightBuf[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const k = cfg.bumpStrength;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const tl = sampleH(px - 1, py - 1);
      const t = sampleH(px, py - 1);
      const tr = sampleH(px + 1, py - 1);
      const l = sampleH(px - 1, py);
      const r = sampleH(px + 1, py);
      const bl = sampleH(px - 1, py + 1);
      const b = sampleH(px, py + 1);
      const br = sampleH(px + 1, py + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * k;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * k;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const idx4 = (py * size + px) * 4;
      nImg.data[idx4] = clampByte((-dx * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx4 + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx4 + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx4 + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const wrap = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    tex.generateMipmaps = true;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: wrap(cCan, true),
    normalMap: wrap(nCan, false),
    roughnessMap: wrap(rCan, false),
  };
}

export interface MasonryMaterialOptions {
  vertexColors?: boolean;
  tintHex?: string;
  normalScale?: number;
  roughness?: number;
  repeatX?: number;
  repeatY?: number;
}

/**
 * Creates a fresh per-era PBR `MeshStandardMaterial` backed by baked Sobel normal + AO maps.
 * Intentionally uncached globally so `disposeObject3D` cleanly frees GPU memory per era swap.
 */
export function createMasonryMaterial(
  preset: MasonryPreset,
  quality: 'standard' | 'cinematic' = 'standard',
  options: MasonryMaterialOptions = {},
): THREE.MeshStandardMaterial {
  const tex = createMasonryTextureSet(
    preset,
    quality,
    options.repeatX ?? 1,
    options.repeatY ?? 1,
  );
  const cfg = MASONRY_PRESETS[preset];
  const fallbackColor = new THREE.Color(
    options.tintHex ??
      `rgb(${cfg.baseRgb[0]},${cfg.baseRgb[1]},${cfg.baseRgb[2]})`,
  );
  const ns = options.normalScale ?? (quality === 'cinematic' ? 1.15 : 0.9);
  const mat = new THREE.MeshStandardMaterial({
    color: tex.map ? (options.tintHex ? new THREE.Color(options.tintHex) : 0xffffff) : fallbackColor,
    vertexColors: options.vertexColors ?? false,
    roughness: options.roughness ?? 0.94,
    metalness: 0.02,
    ...(tex.map ? { map: tex.map } : {}),
    ...(tex.normalMap ? { normalMap: tex.normalMap, normalScale: new THREE.Vector2(ns, ns) } : {}),
    ...(tex.roughnessMap ? { roughnessMap: tex.roughnessMap } : {}),
  });
  if (cfg.weatherCloud) {
    // Non-repeating world-space weathering modulation (preserves MeshStandardMaterial shadows & PMREM!)
    mat.customProgramCacheKey = () => 'masonry-world-weather-v1';
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vWorldPosMasonry;',
        )
        .replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\nvWorldPosMasonry = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vWorldPosMasonry;
float mwHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
float mwNoise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.0-2.0*f);return mix(mix(mwHash(i),mwHash(i+vec2(1,0)),u.x),mix(mwHash(i+vec2(0,1)),mwHash(i+vec2(1,1)),u.x),u.y);}`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
float mwLo = mwNoise(vWorldPosMasonry.xz * 0.017);
float mwMid = mwNoise(vWorldPosMasonry.xz * 0.055 + 4.3);
float mwHi = mwNoise(vWorldPosMasonry.xz * 0.16 - 2.1);
float mwDrift = 0.78 + 0.24 * mwLo + 0.12 * mwMid + 0.07 * (mwHi - 0.5);
vec3 mwDust = mix(vec3(0.96, 0.93, 0.87), vec3(1.04, 1.01, 0.96), mwMid);
diffuseColor.rgb *= mwDrift * mwDust;`,
        );
    };
  }
  return mat;
}

/**
 * Clones a PBR masonry material while preserving custom `onBeforeCompile` world-space weathering
 * (Three.js's built-in `.clone()` drops `onBeforeCompile` and `customProgramCacheKey`!).
 */
export function cloneMasonryMaterial(
  src: THREE.MeshStandardMaterial,
  tintHex?: string,
): THREE.MeshStandardMaterial {
  const cloned = src.clone();
  if (tintHex) cloned.color.set(tintHex);
  cloned.onBeforeCompile = src.onBeforeCompile;
  cloned.customProgramCacheKey = src.customProgramCacheKey;
  cloned.envMapIntensity = src.envMapIntensity;
  return cloned;
}
