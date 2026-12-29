import * as THREE from 'three';
export {
  createMarbleTextureSet,
  createTerracottaTextureSet,
  type ProceduralTextureSet,
} from '../jerusalemTextures';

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

function makeTextureSet(
  seed: number,
  drawBlock: (
    cCtx: CanvasRenderingContext2D,
    bCtx: CanvasRenderingContext2D,
    rCtx: CanvasRenderingContext2D,
    size: number,
    rng: () => number,
  ) => void,
  repeatX = 2,
  repeatY = 2,
) {
  if (typeof document === 'undefined') return {};
  const size = 256;
  const rng = mulberry32(seed);
  const cCan = document.createElement('canvas');
  const bCan = document.createElement('canvas');
  const rCan = document.createElement('canvas');
  cCan.width = bCan.width = rCan.width = size;
  cCan.height = bCan.height = rCan.height = size;
  const cCtx = cCan.getContext('2d');
  const bCtx = bCan.getContext('2d');
  const rCtx = rCan.getContext('2d');
  if (!cCtx || !bCtx || !rCtx) return {};

  drawBlock(cCtx, bCtx, rCtx, size, rng);

  const wrap = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  return {
    map: wrap(cCan, true),
    bumpMap: wrap(bCan, false),
    roughnessMap: wrap(rCan, false),
  };
}

function drawAshlarGrid(
  cCtx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  size: number,
  rng: () => number,
  rows: number,
  cols: number,
  baseRgb: [number, number, number],
  mortarHex: string,
  roughBase: number,
  variance: number,
) {
  cCtx.fillStyle = mortarHex;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#3a3a3a';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(230,230,230)';
  rCtx.fillRect(0, 0, size, size);

  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r += 1) {
    const shift = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c += 1) {
      const x = c * cw + shift + 2;
      const y = r * rh + 2;
      const w = cw - 4;
      const h = rh - 4;
      const v = (rng() - 0.5) * variance;
      const R = Math.max(0, Math.min(255, Math.round(baseRgb[0] + v)));
      const G = Math.max(0, Math.min(255, Math.round(baseRgb[1] + v * 0.95)));
      const B = Math.max(0, Math.min(255, Math.round(baseRgb[2] + v * 0.9)));
      cCtx.fillStyle = `rgb(${R},${G},${B})`;
      cCtx.fillRect(x, y, w, h);

      const bv = Math.round(165 + (rng() - 0.5) * 45);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, w, h);

      const rv = Math.round(roughBase + (rng() - 0.5) * 30);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, w, h);
    }
  }
}

/** Dark Galilean volcanic basalt masonry (1st-c. Capernaum houses & synagogue!). */
export function createBasaltTextureSet(repeatX = 3, repeatY = 2) {
  return makeTextureSet(
    3041,
    (c, b, r, size, rng) =>
      drawAshlarGrid(c, b, r, size, rng, 6, 4, [58, 56, 54], '#262321', 210, 26),
    repeatX,
    repeatY,
  );
}

/** Coarse reddish Sinai granite block texture. */
export function createGraniteTextureSet(repeatX = 2, repeatY = 2) {
  return makeTextureSet(
    4093,
    (c, b, r, size, rng) =>
      drawAshlarGrid(c, b, r, size, rng, 5, 4, [132, 92, 74], '#5b3f33', 200, 32),
    repeatX,
    repeatY,
  );
}

/** Sun-dried mudbrick texture (Tell es-Sultan / Jericho walls). */
export function createMudbrickTextureSet(repeatX = 4, repeatY = 2) {
  return makeTextureSet(
    5107,
    (c, b, r, size, rng) =>
      drawAshlarGrid(c, b, r, size, rng, 8, 5, [176, 142, 102], '#8e6e4c', 228, 22),
    repeatX,
    repeatY,
  );
}

/** Woven linen / tabernacle courtyard fabric texture. */
export function createFabricTextureSet(
  baseRgb: [number, number, number] = [232, 222, 200],
  repeatX = 4,
  repeatY = 2,
) {
  return makeTextureSet(
    6211,
    (c, b, r, size) => {
      c.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
      c.fillRect(0, 0, size, size);
      b.fillStyle = '#808080';
      b.fillRect(0, 0, size, size);
      r.fillStyle = '#e6e6e6';
      r.fillRect(0, 0, size, size);
      c.fillStyle = 'rgba(0,0,0,0.06)';
      b.fillStyle = '#a0a0a0';
      for (let i = 0; i < size; i += 6) {
        c.fillRect(i, 0, 1, size);
        c.fillRect(0, i, size, 1);
        b.fillRect(i, 0, 2, size);
      }
    },
    repeatX,
    repeatY,
  );
}
