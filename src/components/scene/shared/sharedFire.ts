import * as THREE from 'three';
import type { ShaderLightingUniforms } from './sharedShaders';

/**
 * Procedural fire, smoke, steam and cloud billboards. Colours are premultiplied so stacked
 * flames keep their orange body instead of adding up to a white blob.
 */
const NOISE = /* glsl */ `
  float fh(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
  float fn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), u.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + vec2(1.0)), u.x), u.y); }
  float fbm(vec2 p) { return fn(p) * 0.53 + fn(p * 2.07 + 3.1) * 0.29 + fn(p * 4.3 + 7.7) * 0.18; }
`;

const PREMULT = {
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;

interface Quad {
  pos: [number, number, number];
  size: [number, number];
  seed: number;
  kind: number;
}

function billboards(quads: ReadonlyArray<Quad>, mat: THREE.ShaderMaterial, centred: boolean): THREE.InstancedMesh {
  const geo = new THREE.PlaneGeometry(2, centred ? 2 : 1);
  if (!centred) geo.translate(0, 0.5, 0);
  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(quads.flatMap((q) => q.pos)), 3));
  geo.setAttribute('aData', new THREE.InstancedBufferAttribute(new Float32Array(quads.flatMap((q) => [...q.size, q.seed, q.kind])), 4));
  const im = new THREE.InstancedMesh(geo, mat, quads.length);
  const id = new THREE.Matrix4();
  quads.forEach((_, i) => im.setMatrixAt(i, id));
  im.frustumCulled = false;
  im.raycast = () => {};
  return im;
}

/** Upright camera-facing flames. `kind` 1 is a sky-high fire column descending onto its base. */
function createFlameMaterial() {
  return new THREE.ShaderMaterial({
    ...PREMULT,
    uniforms: { uTime: { value: 0 }, uFlame: { value: 1 }, uColumn: { value: 0 }, uFront: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aPos;
      attribute vec4 aData;
      uniform float uFlame;
      varying vec2 vQ;
      varying vec2 vD;
      void main() {
        vQ = vec2(position.x, position.y);
        vD = aData.zw;
        vec3 base = (modelMatrix * vec4(aPos, 1.0)).xyz;
        vec2 toCam = cameraPosition.xz - base.xz;
        vec3 right = normalize(vec3(toCam.y, 0.0, -toCam.x) + vec3(1e-4, 0.0, 0.0));
        float grow = aData.w > 0.5 ? 1.0 : mix(0.35, 1.0, uFlame);
        vec3 wp = base + right * position.x * aData.x + vec3(0.0, position.y * aData.y * grow, 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime, uFlame, uColumn, uFront;
      varying vec2 vQ;
      varying vec2 vD;
      ${NOISE}
      void main() {
        float x = vQ.x, y = vQ.y, heat, gain;
        if (vD.y > 0.5) {
          float n = fbm(vec2(x * 1.6 + 3.0, y * 26.0 + uTime * 3.4));
          float n2 = fbm(vec2(x * 3.5 - 9.0, y * 60.0 + uTime * 6.0));
          float bend = (fn(vec2(y * 7.0 + uTime * 0.9, 2.0)) - 0.5) * 0.35;
          float w = mix(0.62, 0.30, smoothstep(0.0, 0.5, y)) + 0.30 * exp(-y * 26.0);
          float d = abs(x + bend + (n - 0.5) * 0.42) / w;
          heat = (1.0 - smoothstep(0.12, 1.0, d)) * (0.50 + 0.62 * n2);
          heat *= smoothstep(uFront - 0.02, uFront + 0.05, y) * (1.0 - smoothstep(0.55, 1.0, y));
          heat += (1.0 - smoothstep(0.0, 0.05, abs(y - uFront))) * (1.0 - smoothstep(0.1, 0.9, abs(x) * 1.3)) * step(0.01, uFront);
          gain = uColumn;
        } else {
          float t = uTime * (1.15 + vD.x * 0.5) + vD.x * 31.0;
          float n = fbm(vec2(x * 1.25 + vD.x * 17.0, y * 1.9 - t * 1.5));
          float n2 = fbm(vec2(x * 3.1 - vD.x * 9.0, y * 3.8 - t * 2.6));
          float xx = x + (n - 0.5) * 1.5 * y + sin(t * 1.7 + y * 4.0) * 0.10 * y;
          float w = mix(0.66, 0.10, pow(y, 0.8)) * (1.0 - 0.3 * exp(-y * 9.0));
          float body = 1.0 - smoothstep(0.15, 1.0, abs(xx) / w);
          heat = body * (1.0 - smoothstep(0.25, 0.95, y + (n2 - 0.5) * 0.75)) * (0.72 + 0.6 * n2);
          heat *= smoothstep(0.0, 0.05, y);
          gain = uFlame;
        }
        heat = clamp(heat * mix(0.75, 1.0, gain), 0.0, 1.0);
        float a = smoothstep(0.06, 0.42, heat) * gain;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(0.50, 0.035, 0.0), vec3(1.0, 0.20, 0.008), smoothstep(0.06, 0.38, heat));
        col = mix(col, vec3(1.0, 0.50, 0.05), smoothstep(0.42, 0.86, heat));
        col = mix(col, vec3(1.0, 0.86, 0.45), smoothstep(0.84, 1.0, heat));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.82);
      }
    `,
  });
}

/** Rising puffs: kind 0 dark smoke, 1 steam, 2 heat shimmer. */
function createPuffMaterial(shared: ShaderLightingUniforms) {
  return new THREE.ShaderMaterial({
    ...PREMULT,
    uniforms: {
      uTime: { value: 0 },
      uSmoke: { value: 1 },
      uSteam: { value: 0 },
      uWind: { value: new THREE.Vector2(0.32, -0.12) },
      uNightFactor: shared.uNightFactor,
      uSunColor: shared.uSunColor,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aPos;
      attribute vec4 aData;
      uniform float uTime, uSmoke, uSteam;
      uniform vec2 uWind;
      varying vec2 vQ;
      varying vec3 vD;
      void main() {
        float kind = aData.w;
        float rate = kind < 0.5 ? 0.085 : (kind < 1.5 ? 0.30 : 0.42);
        float life = fract(uTime * rate + aData.z);
        float height = aData.y;
        vec3 c = (modelMatrix * vec4(aPos, 1.0)).xyz;
        c.y += life * height;
        c.xz += uWind * life * life * height;
        c.x += sin(life * 5.0 + aData.z * 40.0) * height * 0.03;
        float size = aData.x * mix(0.45, kind < 0.5 ? 3.0 : 1.8, pow(life, 0.75));
        vec4 mv = viewMatrix * vec4(c, 1.0);
        mv.xy += position.xy * size;
        vQ = position.xy;
        vD = vec3(aData.z, kind, life);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime, uSmoke, uSteam, uNightFactor;
      uniform vec3 uSunColor;
      varying vec2 vQ;
      varying vec3 vD;
      ${NOISE}
      void main() {
        float r = length(vQ);
        float n = fbm(vQ * 1.5 + vD.x * 23.0 + vec2(0.0, -uTime * 0.25));
        float a = (1.0 - smoothstep(0.25, 1.0, r + (n - 0.5) * 0.9)) * smoothstep(0.0, 0.10, vD.z) * (1.0 - smoothstep(0.45, 1.0, vD.z));
        vec3 col;
        float day = 1.0 - 0.72 * uNightFactor;
        if (vD.y < 0.5) {
          col = mix(vec3(0.075, 0.066, 0.06), vec3(0.23, 0.215, 0.20), vD.z + (vQ.y - vQ.x) * 0.16) * day;
          col += vec3(0.60, 0.17, 0.02) * exp(-vD.z * 13.0) * uSmoke;
          a *= 0.62 * uSmoke;
        } else if (vD.y < 1.5) {
          col = mix(vec3(0.62), uSunColor * 0.86, 0.4 + vQ.y * 0.2) * day;
          a *= 0.78 * uSteam;
        } else {
          col = vec3(0.85, 0.42, 0.14);
          a *= 0.10 * uSmoke * smoothstep(0.5, 0.75, n + 0.2);
        }
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a);
      }
    `,
  });
}

function createEmbers(center: [number, number, number], radius: number, height: number, count: number) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = i * 2.39996;
    const r = Math.sqrt(((i * 73) % 97) / 97) * radius;
    pos.set([center[0] + Math.cos(a) * r, center[1], center[2] + Math.sin(a) * r], i * 3);
    seed[i] = (i * 0.618034) % 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uGain: { value: 0 }, uHeight: { value: height } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime, uGain, uHeight;
      varying float vA;
      void main() {
        float life = fract(uTime * (0.16 + aSeed * 0.2) + aSeed * 7.0);
        vec3 p = position;
        p.y += life * uHeight * (0.5 + aSeed * 0.7);
        p.x += sin(uTime * 1.7 + aSeed * 50.0) * 1.1 * life + life * life * uHeight * 0.25;
        p.z += cos(uTime * 1.4 + aSeed * 37.0) * 1.1 * life;
        vA = uGain * (1.0 - life) * smoothstep(0.0, 0.05, life) * (0.6 + 0.4 * sin(uTime * 19.0 + aSeed * 90.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((34.0 + 40.0 * aSeed) / max(-mv.z, 1.0), 1.2, 5.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(vec3(1.0, 0.56, 0.16), (1.0 - smoothstep(0.3, 1.0, d)) * vA);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, mat };
}

export interface FlameSpec {
  x: number;
  y: number;
  z: number;
  /** Radius of the burning bed and height of the tallest tongue, metres. */
  radius: number;
  height: number;
  tongues?: number;
}

function flameQuads(f: FlameSpec): Quad[] {
  const n = f.tongues ?? 9;
  return Array.from({ length: n }, (_, i) => {
    const a = i * 2.39996 + f.x;
    const r = Math.sqrt(i / n) * f.radius;
    const k = 1 - 0.5 * (r / Math.max(0.01, f.radius));
    return {
      pos: [f.x + Math.cos(a) * r, f.y - 0.1, f.z + Math.sin(a) * r],
      size: [f.radius * (0.62 + 0.25 * k), f.height * (0.62 + 0.38 * k) * (0.85 + ((i * 7) % 5) * 0.06)],
      seed: (i * 0.618034 + f.z * 0.13) % 1,
      kind: 0,
    };
  });
}

/** Steady fires (hearths, altars, torches) in two draw calls, whatever their number. */
export function createSteadyFires(
  fires: ReadonlyArray<FlameSpec>,
  shared: ShaderLightingUniforms,
  smokeHeightM = 14,
): { group: THREE.Group; update: (elapsed: number) => void; setGain: (g: number) => void } {
  const group = new THREE.Group();
  const flameMat = createFlameMaterial();
  const puffMat = createPuffMaterial(shared);
  const flames = billboards(fires.flatMap(flameQuads), flameMat, false);
  const puffs = billboards(
    fires.flatMap((f, k) =>
      Array.from({ length: 7 }, (_, i): Quad => ({
        pos: [f.x, f.y + f.height * 0.6, f.z],
        size: [f.radius * 0.9, smokeHeightM * (0.8 + ((i + k) % 3) * 0.15)],
        seed: (i / 7 + k * 0.37) % 1,
        kind: 0,
      })),
    ),
    puffMat,
    true,
  );
  puffs.renderOrder = 4;
  flames.renderOrder = 5;
  group.add(puffs, flames);
  return {
    group,
    update: (t) => {
      flameMat.uniforms.uTime.value = t;
      puffMat.uniforms.uTime.value = t;
    },
    setGain: (g) => {
      flameMat.uniforms.uFlame.value = g;
      puffMat.uniforms.uSmoke.value = g;
      group.visible = g > 0.01;
    },
  };
}

export interface DivineFireState {
  position: [number, number, number];
  intensity: number;
  radius: number;
  /** Seconds since the sequence began. */
  t: number;
  /** 0..1 heat on the altar stones. */
  burn: number;
  /** 1 = trench full, 0 = licked dry. */
  water: number;
}

const ramp = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * 1 Kings 18:38 as a sequence: a column of fire falls (0-1.5 s), wood and offering blaze,
 * steam bursts from the trench until it is dry (about 9 s), the column lifts, the altar burns on.
 */
export function createDivineFire(
  altar: [number, number, number],
  trenchRadius: number,
  shared: ShaderLightingUniforms,
  dropHeight = 210,
): { group: THREE.Group; update: (elapsed: number) => DivineFireState } {
  const group = new THREE.Group();
  const [x, y, z] = altar;
  const flameMat = createFlameMaterial();
  const puffMat = createPuffMaterial(shared);
  const column: Quad = { pos: [x, y - 0.6, z], size: [3.0, dropHeight], seed: 0.4, kind: 1 };
  const flames = billboards(
    [column, ...flameQuads({ x, y, z, radius: 2.0, height: 7.2, tongues: 16 })],
    flameMat,
    false,
  );
  const puffs: Quad[] = [];
  for (let i = 0; i < 26; i += 1) puffs.push({ pos: [x, y + 3.4, z], size: [2.1, 46], seed: i / 26, kind: 0 });
  for (let i = 0; i < 34; i += 1) {
    const a = i * 2.39996;
    puffs.push({ pos: [x + Math.cos(a) * trenchRadius, y - 1.9, z + Math.sin(a) * trenchRadius], size: [1.35, 8.5], seed: (i * 0.618034) % 1, kind: 1 });
  }
  for (let i = 0; i < 8; i += 1) puffs.push({ pos: [x, y + 2, z], size: [2.4, 15], seed: i / 8, kind: 2 });
  const puffMesh = billboards(puffs, puffMat, true);
  const embers = createEmbers([x, y + 0.6, z], 1.9, 30, 110);
  puffMesh.renderOrder = 4;
  flames.renderOrder = 5;
  embers.points.renderOrder = 6;
  group.add(puffMesh, flames, embers.points);

  let start: number | null = null;
  const state: DivineFireState = { position: [x, y + dropHeight * 0.55, z], intensity: 0, radius: 260, t: 0, burn: 0, water: 1 };
  return {
    group,
    update: (elapsed) => {
      if (start === null) start = elapsed;
      const t = elapsed - start;
      const fall = Math.pow(Math.min(1, t / 1.5), 1.6);
      const hit = ramp(1.35, 1.75, t);
      const columnGain = ramp(0, 0.2, t) * (1 - 0.35 * ramp(3, 6, t)) * (1 - ramp(10, 14, t));
      const f = flameMat.uniforms;
      f.uTime.value = elapsed;
      f.uFront.value = 0.55 * (1 - fall);
      f.uColumn.value = columnGain;
      f.uFlame.value = hit * (1 - 0.22 * ramp(9, 15, t));
      puffMat.uniforms.uTime.value = elapsed;
      puffMat.uniforms.uSmoke.value = ramp(2.2, 5, t);
      puffMat.uniforms.uSteam.value = ramp(1.6, 2.2, t) * (1 - ramp(8.5, 11, t));
      embers.mat.uniforms.uTime.value = elapsed;
      embers.mat.uniforms.uGain.value = hit;
      const flash = Math.exp(-Math.pow((t - 1.6) / 0.35, 2));
      const flicker = 0.9 + 0.1 * Math.sin(elapsed * 13.1) * Math.sin(elapsed * 7.3);
      state.t = t;
      state.position[1] = y + 4 + dropHeight * 0.55 * (1 - fall);
      state.intensity = (0.55 * ramp(0, 0.3, t) + 0.75 * hit + flash * 0.9) * flicker;
      state.radius = 120 + 60 * hit;
      state.burn = hit;
      state.water = 1 - ramp(3, 9, t);
      return state;
    },
  };
}

/** Distant cumulus built from soft billboards. `grow` 0 leaves one small cloud on the horizon. */
export function createCloudBank(
  centre: [number, number, number],
  spread: [number, number, number],
  count: number,
  shared: ShaderLightingUniforms,
  stormy = true,
): { mesh: THREE.InstancedMesh; setGrow: (g: number) => void; update: (elapsed: number) => void } {
  const mat = new THREE.ShaderMaterial({
    ...PREMULT,
    uniforms: {
      uTime: { value: 0 },
      uGrow: { value: 0 },
      uStorm: { value: stormy ? 1 : 0 },
      uBaseY: { value: centre[1] - spread[1] * 0.5 },
      uRange: { value: spread[1] * 1.5 },
      uSunColor: shared.uSunColor,
      uFogColor: shared.uFogColor,
      uNightFactor: shared.uNightFactor,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aPos;
      attribute vec4 aData;
      uniform float uTime, uGrow;
      varying vec2 vQ;
      varying vec2 vD;
      varying float vY;
      void main() {
        float g = smoothstep(aData.w * 0.75, aData.w * 0.75 + 0.25, uGrow + 0.001 * step(aData.w, 0.0));
        vec3 c = aPos;
        if (aData.w <= 0.0) { g = 1.0; }
        c.x += sin(uTime * 0.05 + aData.z * 6.0) * 4.0;
        float size = aData.x * (aData.w <= 0.0 ? mix(0.22, 1.0, uGrow) : mix(0.3, 1.0, g));
        vec4 mv = viewMatrix * vec4(c, 1.0);
        mv.xy += position.xy * vec2(size, size * 0.72);
        vQ = position.xy;
        vD = vec2(aData.z, g);
        vY = c.y + position.y * size * 0.72;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime, uGrow, uStorm, uBaseY, uRange, uNightFactor;
      uniform vec3 uSunColor, uFogColor;
      varying vec2 vQ;
      varying vec2 vD;
      varying float vY;
      ${NOISE}
      void main() {
        float n = fbm(vQ * 1.35 + vD.x * 19.0 + uTime * 0.012);
        float a = (1.0 - smoothstep(0.30, 0.92, length(vQ) + (n - 0.5) * 0.85)) * vD.y;
        if (a < 0.004) discard;
        float lift = clamp((vY - uBaseY) / uRange, 0.0, 1.0);
        float lit = clamp(lift * 0.9 + (n - 0.45) * 0.8 + vQ.y * 0.18, 0.0, 1.0);
        vec3 dark = mix(vec3(0.42, 0.45, 0.50), vec3(0.10, 0.115, 0.14), uStorm * uGrow);
        vec3 bright = uSunColor * mix(0.82, 0.55, uStorm * uGrow);
        vec3 col = mix(dark, bright, lit) * (1.0 - 0.85 * uNightFactor);
        col = mix(col, uFogColor, 0.22);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        a *= 0.9;
        gl_FragColor = vec4(gl_FragColor.rgb * a, a);
      }
    `,
  });
  const quads: Quad[] = [];
  for (let i = 0; i < count; i += 1) {
    const u = (i * 0.618034) % 1;
    const v = (i * 0.754878) % 1;
    const w = (i * 0.569841) % 1;
    const edge = 1 - Math.abs(u - 0.5) * 1.5;
    quads.push({
      pos: i === 0 ? [centre[0], centre[1] - spread[1] * 0.25, centre[2]] : [centre[0] + (w - 0.5) * spread[0], centre[1] + (v * edge - 0.4) * spread[1], centre[2] + (u - 0.5) * spread[2]],
      size: [i === 0 ? spread[1] * 0.5 : spread[1] * (0.42 + 0.4 * edge * (1 - v * 0.5)), 0],
      seed: (i * 0.381966) % 1,
      kind: i === 0 ? 0 : 0.08 + 0.92 * Math.min(1, Math.abs(u - 0.5) * 2),
    });
  }
  const mesh = billboards(quads, mat, true);
  mesh.renderOrder = 1;
  return {
    mesh,
    setGrow: (g) => {
      mat.uniforms.uGrow.value = g;
    },
    update: (t) => {
      mat.uniforms.uTime.value = t;
    },
  };
}
