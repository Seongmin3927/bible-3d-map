import * as THREE from 'three';

/**
 * Lightweight deterministic procedural CanvasTexture sets (256x256) for
 * MeshStandardMaterial surfaces so receiveShadow and PMREM scene.environment
 * reflections remain intact without external image downloads.
 */

export interface ProceduralTextureSet {
  map?: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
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

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Warm ivory Jerusalem marble / finely dressed limestone blocks:
 * subtle sedimentary veins, tight ashlar joints, polished faces (~0.38)
 * vs rougher mortar/weathered seams (~0.68).
 */
export function createMarbleTextureSet(
  repeatX = 3,
  repeatY = 3,
): ProceduralTextureSet {
  if (typeof document === 'undefined') return {};

  const size = 256;
  const rng = mulberry32(1017);

  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  if (!cCtx || !bCtx || !rCtx) return {};

  // Base polished ivory stone
  cCtx.fillStyle = '#ece3d2';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#cfcfcf';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#626262'; // ~0.38 roughness
  rCtx.fillRect(0, 0, size, size);

  // Per-block warm tonal variation (4 rows x 2 staggered columns)
  const rows = 4;
  const rowH = size / rows;
  const cols = 2;
  const colW = size / cols;

  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col += 1) {
      const bx = col * colW + offset;
      const by = row * rowH;
      const shift = (rng() - 0.5) * 16;
      const r = Math.min(250, Math.max(210, Math.round(235 + shift)));
      const g = Math.min(242, Math.max(198, Math.round(225 + shift * 0.92)));
      const b = Math.min(228, Math.max(178, Math.round(206 + shift * 0.85)));
      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(bx, by, colW, rowH);

      const roughVal = Math.round(92 + rng() * 26); // ~0.36..0.46
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(bx, by, colW, rowH);

      const bumpVal = Math.round(196 + (rng() - 0.5) * 18);
      bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bCtx.fillRect(bx, by, colW, rowH);
    }
  }

  // Subtle horizontal sedimentary veining
  for (let i = 0; i < 42; i += 1) {
    const y0 = rng() * size;
    const amp = 1.5 + rng() * 4.5;
    const freq = 0.02 + rng() * 0.035;
    const phase = rng() * Math.PI * 2;
    const light = rng() > 0.45;
    cCtx.strokeStyle = light
      ? `rgba(248, 243, 232, ${0.14 + rng() * 0.14})`
      : `rgba(196, 179, 152, ${0.1 + rng() * 0.14})`;
    cCtx.lineWidth = 0.8 + rng() * 1.8;
    cCtx.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const y = y0 + Math.sin(x * freq + phase) * amp;
      if (x === 0) cCtx.moveTo(x, y);
      else cCtx.lineTo(x, y);
    }
    cCtx.stroke();
  }

  // Fine chiseled mineral speckles
  for (let i = 0; i < 650; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const alpha = 0.04 + rng() * 0.07;
    cCtx.fillStyle = rng() > 0.5 ? `rgba(255,250,240,${alpha})` : `rgba(155,138,112,${alpha})`;
    cCtx.fillRect(x, y, 2, 2);

    const bShade = rng() > 0.5 ? 216 : 178;
    bCtx.fillStyle = `rgba(${bShade},${bShade},${bShade},0.22)`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Fine tight ashlar seams (subtle ivory-tan, never harsh black grid)
  cCtx.strokeStyle = 'rgba(182, 166, 140, 0.58)';
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = 'rgba(92, 92, 92, 0.72)';
  bCtx.lineWidth = 2.5;
  rCtx.strokeStyle = 'rgb(174, 174, 174)'; // ~0.68 roughness in seams
  rCtx.lineWidth = 3;

  for (let row = 0; row < rows; row += 1) {
    const y = row * rowH;
    for (const ctx of [cCtx, bCtx, rCtx]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = 0; col <= cols; col += 1) {
      const x = (col * colW + offset) % size;
      for (const ctx of [cCtx, bCtx, rCtx]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  }

  return {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
    roughnessMap: configureTexture(roughCanvas, repeatX, repeatY, false),
  };
}

/**
 * Herodian / Roman terracotta roof tiles:
 * corrugated barrel-tile vertical ribs, horizontal overlap shadows,
 * sun-baked clay crests (~0.66 roughness) vs dusty troughs (~0.92).
 */
export function createTerracottaTextureSet(
  repeatX = 5,
  repeatY = 2,
): ProceduralTextureSet {
  if (typeof document === 'undefined') return {};

  const size = 256;
  const rng = mulberry32(2049);

  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  if (!cCtx || !bCtx || !rCtx) return {};

  const cols = 12;
  const colW = size / cols;
  const rows = 4;
  const rowH = size / rows;

  for (let row = 0; row < rows; row += 1) {
    const y = row * rowH;
    for (let col = 0; col < cols; col += 1) {
      const x = col * colW;
      const kiln = (rng() - 0.5) * 26;
      const rBase = Math.min(182, Math.max(118, Math.round(148 + kiln)));
      const gBase = Math.min(96, Math.max(52, Math.round(72 + kiln * 0.45)));
      const bBase = Math.min(68, Math.max(32, Math.round(45 + kiln * 0.3)));

      // Corrugated barrel tile gradient (trough -> ridge -> trough)
      const cGrad = cCtx.createLinearGradient(x, 0, x + colW, 0);
      cGrad.addColorStop(0, `rgb(${Math.max(0, rBase - 32)},${Math.max(0, gBase - 18)},${Math.max(0, bBase - 12)})`);
      cGrad.addColorStop(0.5, `rgb(${Math.min(255, rBase + 18)},${Math.min(255, gBase + 12)},${Math.min(255, bBase + 8)})`);
      cGrad.addColorStop(1, `rgb(${Math.max(0, rBase - 30)},${Math.max(0, gBase - 17)},${Math.max(0, bBase - 11)})`);
      cCtx.fillStyle = cGrad;
      cCtx.fillRect(x, y, colW + 0.5, rowH + 0.5);

      const bGrad = bCtx.createLinearGradient(x, 0, x + colW, 0);
      bGrad.addColorStop(0, '#3a3a3a');
      bGrad.addColorStop(0.5, '#eaeaea');
      bGrad.addColorStop(1, '#3a3a3a');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(x, y, colW + 0.5, rowH + 0.5);

      const rGrad = rCtx.createLinearGradient(x, 0, x + colW, 0);
      rGrad.addColorStop(0, '#ebebeb'); // ~0.92 dusty trough
      rGrad.addColorStop(0.5, '#a8a8a8'); // ~0.66 baked crest
      rGrad.addColorStop(1, '#ebebeb');
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(x, y, colW + 0.5, rowH + 0.5);
    }

    // Horizontal overlap shadow edge between tile rows
    const shadowGrad = cCtx.createLinearGradient(0, y, 0, y + 9);
    shadowGrad.addColorStop(0, 'rgba(38, 16, 10, 0.56)');
    shadowGrad.addColorStop(1, 'rgba(38, 16, 10, 0)');
    cCtx.fillStyle = shadowGrad;
    cCtx.fillRect(0, y, size, 9);

    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, y, size, 3);
    rCtx.fillStyle = '#f0f0f0';
    rCtx.fillRect(0, y, size, 4);
  }

  // Subtle dust/weathering flecks
  for (let i = 0; i < 420; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    cCtx.fillStyle =
      rng() > 0.5
        ? `rgba(210, 182, 146, ${0.05 + rng() * 0.08})`
        : `rgba(54, 24, 16, ${0.05 + rng() * 0.08})`;
    cCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: configureTexture(colorCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bumpCanvas, repeatX, repeatY, false),
    roughnessMap: configureTexture(roughCanvas, repeatX, repeatY, false),
  };
}

/**
 * Josephus's 1st-century Babylonian Outer Veil (Wars 5.212):
 * woven sapphire blue, royal purple, crimson scarlet, and gold/white linen
 * with subtle vertical drapery folds.
 */
export function createTempleVeilTexture(): ProceduralTextureSet {
  if (typeof document === 'undefined') return {};

  const size = 256;
  const rng = mulberry32(3079);

  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  if (!cCtx || !bCtx) return {};

  // Deep sapphire base tapestry
  cCtx.fillStyle = '#1b3164';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Rich horizontal woven bands (blue, purple, crimson, fine linen & gold)
  const bands: Array<[number, number, string]> = [
    [0, 26, '#4c2159'],
    [26, 36, '#d9aa3c'],
    [36, 78, '#8c1d24'],
    [78, 86, '#e8d8b0'],
    [86, 134, '#1d356b'],
    [134, 144, '#d9aa3c'],
    [144, 178, '#4c2159'],
    [178, 186, '#e8d8b0'],
    [186, 224, '#8c1d24'],
    [224, 234, '#d9aa3c'],
    [234, 256, '#1b3164'],
  ];
  for (const [y0, y1, col] of bands) {
    cCtx.fillStyle = col;
    cCtx.fillRect(0, y0, size, y1 - y0);
  }

  // Embroidered celestial gold star-like linen diamond motifs
  cCtx.fillStyle = '#e8d08c';
  for (let row = 0; row < 4; row += 1) {
    const cy = 56 + row * 48;
    for (let col = 0; col < 6; col += 1) {
      const cx = 22 + col * 42 + (row % 2 === 0 ? 0 : 14);
      cCtx.beginPath();
      cCtx.moveTo(cx, cy - 6);
      cCtx.lineTo(cx + 5, cy);
      cCtx.lineTo(cx, cy + 6);
      cCtx.lineTo(cx - 5, cy);
      cCtx.closePath();
      cCtx.fill();
    }
  }

  // Fine woven vertical & horizontal linen thread grain
  for (let i = 0; i < size; i += 4) {
    const a = 0.08 + rng() * 0.08;
    cCtx.fillStyle = i % 8 === 0 ? `rgba(232,216,176,${a})` : `rgba(18,12,26,${a})`;
    cCtx.fillRect(i, 0, 1, size);
    bCtx.fillStyle = i % 8 === 0 ? '#9c9c9c' : '#686868';
    bCtx.fillRect(i, 0, 1, size);
  }
  for (let y = 0; y < size; y += 6) {
    cCtx.fillStyle = 'rgba(20,10,18,0.08)';
    cCtx.fillRect(0, y, size, 1);
  }

  // Gentle vertical drapery fold shading
  for (let x = 0; x < size; x += 2) {
    const fold = Math.sin((x / size) * Math.PI * 10);
    cCtx.fillStyle = fold > 0 ? `rgba(255,244,220,${fold * 0.14})` : `rgba(10,6,14,${-fold * 0.22})`;
    cCtx.fillRect(x, 0, 2, size);
    const bv = Math.round(128 + fold * 48);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, 0, 2, size);
  }

  return {
    map: configureTexture(colorCanvas, 1, 1, true),
    bumpMap: configureTexture(bumpCanvas, 1, 1, false),
  };
}
