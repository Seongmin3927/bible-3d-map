import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  StaticBoxBatcher,
  createWorldScaledBoxGeometry,
} from './sharedGeometry';
import type { SceneEventLightState } from './SceneViewerShell';

const GLSL_NOISE = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.07 + vec2(3.1, 1.7);
      a *= 0.5;
    }
    return v;
  }
`;

export interface FireballSequenceController {
  group: THREE.Group;
  update: (elapsedSec: number, dt: number) => SceneEventLightState;
  replay: (elapsedSec: number) => void;
  /** Returns normalized storm progress 0..1 after impact */
  getIntensity: () => number;
}

/**
 * Mount Carmel Choreographed "Fire from Heaven" sequence (1 Kings 18:38):
 *  - 0.00 - 1.15s: Blazing meteoric fireball & comet plasma trail streak down from heaven
 *  - 1.15 - 1.85s: Impact shockwave ring + blinding amber-white flash
 *  - 1.15s+      : Sustained roaring GPU flames, flying embers, dark smoke plume,
 *                  and sizzling white steam curling off the altar water trench!
 */
export function createDescendingFireballAndAltarBlaze(
  targetPos: [number, number, number],
  startTimeSec = 0,
  dropHeight = 230,
  trenchRadius = 5.6,
): FireballSequenceController {
  const group = new THREE.Group();
  const [tx, ty, tz] = targetPos;
  void startTimeSec;
  let seqStart: number | null = null;
  let intensity = 0;

  // 1. Meteoric plasma fireball core
  const coreMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        float wobble = 1.0 + 0.09 * sin(position.x * 2.2 + uTime * 22.0) * cos(position.y * 2.5 - uTime * 19.0);
        vec4 mv = modelViewMatrix * vec4(position * wobble, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocal;
      ${GLSL_NOISE}
      void main() {
        float fres = 1.0 - max(dot(normalize(vNormal), normalize(vViewPos)), 0.0);
        float n = fbm3(vLocal.xy * 0.5 + vec2(uTime * 3.0, -uTime * 4.5));
        vec3 inner = vec3(1.8, 1.55, 0.95);
        vec3 outer = vec3(1.5, 0.35, 0.04);
        vec3 col = mix(inner, outer, clamp(fres * 0.85 + n * 0.4, 0.0, 1.0));
        gl_FragColor = vec4(col * (1.2 + fres * 0.8), clamp((0.85 + fres * 0.4) * uOpacity, 0.0, 1.0));
      }
    `,
  });
  const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(4.4, 18, 14), coreMat);
  group.add(coreMesh);

  // 2. Streaking plasma comet trail above fireball
  const trailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      ${GLSL_NOISE}
      void main() {
        float edge = abs(dot(normalize(vNormal), normalize(vViewPos)));
        float n = fbm3(vec2(vUv.x * 6.0, vUv.y * 4.0 - uTime * 9.5));
        float tailFade = pow(max(1.0 - vUv.y, 0.0), 1.35) * smoothstep(0.0, 0.14, vUv.y);
        float alpha = tailFade * smoothstep(0.05, 0.65, edge) * (0.45 + 0.85 * n) * uOpacity;
        vec3 col = mix(vec3(1.5, 0.38, 0.05), vec3(1.8, 1.35, 0.65), (1.0 - vUv.y) * 0.8 + n * 0.25);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
  const trailMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 4.6, 68, 16, 1, true), trailMat);
  group.add(trailMesh);

  // 3. Expanding impact shockwave ring
  const shockMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float ring = smoothstep(0.45, 0.78, d) * (1.0 - smoothstep(0.78, 1.0, d));
        gl_FragColor = vec4(vec3(1.9, 1.05, 0.32), ring * uOpacity);
      }
    `,
  });
  const shockRing = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), shockMat);
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.set(tx, ty + 0.5, tz);
  group.add(shockRing);

  // 4. Multi-layered roaring GPU altar flames + flying embers (ONE Points draw call!)
  const flameCount = 150;
  const fPos = new Float32Array(flameCount * 3);
  const fSeed = new Float32Array(flameCount * 3);
  for (let i = 0; i < flameCount; i += 1) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = ((i * 73) % 100) / 100;
    const isEmber = i >= 105;
    fPos[i * 3] = tx + Math.cos(a) * (isEmber ? r * 4.5 : r * 3.1);
    fPos[i * 3 + 1] = ty + (isEmber ? 1.5 : 0.2);
    fPos[i * 3 + 2] = tz + Math.sin(a) * (isEmber ? r * 4.5 : r * 3.1);
    fSeed[i * 3] = (i * 0.618033) % 1;
    fSeed[i * 3 + 1] = isEmber ? 1.0 : 0.0; // ember flag
    fSeed[i * 3 + 2] = 0.7 + ((i * 19) % 100) / 120;
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fGeo.setAttribute('aSeed', new THREE.BufferAttribute(fSeed, 3));
  const flameMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uStrength;
      varying float vLife;
      varying float vEmber;
      void main() {
        float isEmber = aSeed.y;
        float speed = mix(0.95, 0.55, isEmber) * aSeed.z;
        float life = fract(uTime * speed + aSeed.x);
        vLife = life;
        vEmber = isEmber;
        vec3 p = position;
        float swirl = sin(uTime * 3.8 + aSeed.x * 18.0 + life * 6.0);
        p.x += swirl * life * mix(1.4, 5.2, isEmber);
        p.z += cos(uTime * 3.2 + aSeed.x * 14.0 + life * 5.0) * life * mix(1.4, 5.2, isEmber);
        p.y += life * mix(16.0, 42.0, isEmber) * (0.4 + 0.6 * uStrength);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float baseSize = mix(115.0, 26.0, isEmber) * mix(1.0, 0.25, life) * uStrength;
        gl_PointSize = clamp(baseSize * (160.0 / max(-mv.z, 12.0)), 0.0, 120.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vLife;
      varying float vEmber;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float soft = pow(1.0 - d, mix(1.8, 2.6, vEmber));
        vec3 hot = vec3(1.9, 1.55, 0.72);
        vec3 mid = vec3(1.5, 0.52, 0.06);
        vec3 tip = vec3(0.45, 0.08, 0.02);
        vec3 col = vLife < 0.35 ? mix(hot, mid, vLife / 0.35) : mix(mid, tip, (vLife - 0.35) / 0.65);
        float alpha = soft * (1.0 - vLife) * mix(0.88, 1.0, vEmber);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const flamePoints = new THREE.Points(fGeo, flameMat);
  flamePoints.frustumCulled = false;
  group.add(flamePoints);

  // 5. Rising dark smoke plume + sizzling white trench steam (ONE Points draw call!)
  const smokeCount = 96;
  const sPos = new Float32Array(smokeCount * 3);
  const sSeed = new Float32Array(smokeCount * 3);
  for (let i = 0; i < smokeCount; i += 1) {
    const isSteam = i >= 54;
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = isSteam ? trenchRadius * (0.9 + ((i * 17) % 100) / 500) : ((i * 41) % 100) / 100 * 3.0;
    sPos[i * 3] = tx + Math.cos(a) * r;
    sPos[i * 3 + 1] = isSteam ? ty - 1.5 : ty + 5.5;
    sPos[i * 3 + 2] = tz + Math.sin(a) * r;
    sSeed[i * 3] = (i * 0.4317) % 1;
    sSeed[i * 3 + 1] = isSteam ? 1.0 : 0.0;
    sSeed[i * 3 + 2] = 0.65 + ((i * 29) % 100) / 180;
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 3));
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uStrength;
      varying float vLife;
      varying float vSteam;
      void main() {
        float isSteam = aSeed.y;
        float life = fract(uTime * mix(0.18, 0.42, isSteam) * aSeed.z + aSeed.x);
        vLife = life;
        vSteam = isSteam;
        vec3 p = position;
        p.x += life * mix(22.0, 5.5, isSteam) + sin(uTime * 0.9 + aSeed.x * 12.0) * mix(6.0, 1.5, isSteam);
        p.z += cos(uTime * 0.7 + aSeed.x * 9.0) * mix(5.0, 1.8, isSteam);
        p.y += life * mix(68.0, 14.0, isSteam);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float sz = mix(64.0, 38.0, isSteam) * (0.45 + 1.15 * life) * uStrength;
        gl_PointSize = clamp(sz * (160.0 / max(-mv.z, 12.0)), 0.0, 96.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vLife;
      varying float vSteam;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float soft = pow(1.0 - d, 1.9);
        float fade = smoothstep(0.0, 0.16, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
        vec3 col = mix(vec3(0.14, 0.12, 0.11), vec3(0.84, 0.88, 0.92), vSteam);
        gl_FragColor = vec4(col, soft * fade * mix(0.46, 0.40, vSteam));
      }
    `,
  });
  const smokePoints = new THREE.Points(sGeo, smokeMat);
  smokePoints.frustumCulled = false;
  group.add(smokePoints);

  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const eventLight: SceneEventLightState = {
    position: [tx, ty + 24, tz],
    color: '#ff9633',
    radius: 240,
    intensity: 0,
  };

  return {
    group,
    replay: (elapsedSec: number) => {
      seqStart = elapsedSec;
    },
    getIntensity: () => intensity,
    update: (elapsedSec: number) => {
      if (seqStart === null) seqStart = elapsedSec;
      const localT = Math.max(0, elapsedSec - seqStart);
      coreMat.uniforms.uTime.value = elapsedSec;
      trailMat.uniforms.uTime.value = elapsedSec;
      flameMat.uniforms.uTime.value = elapsedSec;
      smokeMat.uniforms.uTime.value = elapsedSec;

      const dropDur = 1.15;
      if (localT < dropDur) {
        const u = localT / dropDur;
        // Accelerating gravity dive!
        const eased = u * u;
        const fy = ty + dropHeight * (1 - eased);
        const fx = tx - 28 * (1 - eased);
        coreMesh.visible = true;
        coreMesh.scale.set(1, 1, 1);
        trailMesh.visible = true;
        coreMesh.position.set(fx, fy, tz);
        trailMesh.position.set(fx - 4, fy + 34, tz);
        trailMesh.rotation.z = 0.12;
        coreMat.uniforms.uOpacity.value = 1;
        trailMat.uniforms.uOpacity.value = 1;
        shockMat.uniforms.uOpacity.value = 0;
        flameMat.uniforms.uStrength.value = 0.0;
        smokeMat.uniforms.uStrength.value = 0.0;
        intensity = 0.25 + 0.75 * u;
        eventLight.position = [fx, fy + 2, tz];
        eventLight.intensity = 1.8 + u * 2.2;
        eventLight.radius = 220;
      } else {
        const after = localT - dropDur;
        coreMesh.visible = after < 0.35;
        trailMesh.visible = after < 0.4;
        if (coreMesh.visible) {
          const s = 1 + after * 7.5;
          coreMesh.scale.set(s, s, s);
          coreMesh.position.set(tx, ty + 2, tz);
          coreMat.uniforms.uOpacity.value = Math.max(0, 1 - after / 0.35);
          trailMat.uniforms.uOpacity.value = Math.max(0, 1 - after / 0.4);
        } else {
          coreMesh.scale.set(1, 1, 1);
        }
        // Impact shockwave ring expands over 0.8s
        if (after < 0.85) {
          const k = after / 0.85;
          const sc = 0.6 + k * 5.2;
          shockRing.visible = true;
          shockRing.scale.set(sc, sc, sc);
          shockMat.uniforms.uOpacity.value = (1 - k) * 0.95;
        } else {
          shockRing.visible = false;
        }
        const burnUp = Math.min(1, after / 0.45);
        flameMat.uniforms.uStrength.value = burnUp * (0.9 + 0.1 * Math.sin(elapsedSec * 7.5));
        smokeMat.uniforms.uStrength.value = Math.min(1, after / 0.95);
        const flashSpike = Math.max(0, 1 - after / 0.65) * (reducedMotion ? 1.1 : 3.8);
        const flicker = 0.88 + 0.12 * Math.sin(elapsedSec * 8.3) * Math.cos(elapsedSec * 5.1);
        intensity = 1;
        eventLight.position = [tx, ty + 14, tz];
        eventLight.intensity = 2.6 * flicker + flashSpike;
        eventLight.radius = 250 + flashSpike * 35;
      }
      return eventLight;
    },
  };
}

/**
 * Swirling volumetric Cloud / Fire Pillar shader (Mount Sinai Exodus 40:38).
 * Zero hard cylinder edges — soft Fresnel falloff + vertical billowing fBM noise!
 */
export function createVolumetricPillar(
  height: number,
  topR: number,
  botR: number,
  isFire: boolean,
): { mesh: THREE.Mesh; update: (elapsedSec: number) => void } {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: isFire ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uIsFire: { value: isFire ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uIsFire;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      ${GLSL_NOISE}
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewPos))), 1.65);
        float n1 = fbm3(vec2(vUv.x * 5.0 + uTime * 0.14, vUv.y * 3.8 - uTime * (0.35 + uIsFire * 0.55)));
        float n2 = fbm3(vec2(vUv.x * 9.0 - uTime * 0.18, vUv.y * 7.2 - uTime * (0.55 + uIsFire * 0.8)));
        float wisps = clamp(n1 * 0.65 + n2 * 0.55, 0.0, 1.0);
        float botFade = smoothstep(0.0, 0.12, vUv.y);
        float topFade = 1.0 - smoothstep(0.84, 1.0, vUv.y);
        vec3 cloudCol = mix(vec3(0.76, 0.81, 0.88), vec3(0.98, 0.99, 1.0), wisps);
        vec3 fireCol = mix(vec3(1.15, 0.25, 0.04), vec3(1.85, 1.25, 0.45), pow(wisps, 1.25));
        vec3 col = mix(cloudCol, fireCol, uIsFire);
        float alpha = edge * wisps * botFade * topFade * mix(0.68, 0.72, uIsFire);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, height, 24, 1, true), mat);
  return {
    mesh,
    update: (elapsedSec: number) => {
      mat.uniforms.uTime.value = elapsedSec;
      mesh.rotation.y = elapsedSec * (isFire ? 0.22 : 0.08);
    },
  };
}

/**
 * Single-draw-call flickering campfires / oil-lamp flames / torches across a scene.
 */
export function createCampfirePoints(
  centers: ReadonlyArray<[number, number, number]>,
  scale = 1.0,
): { points: THREE.Points; update: (elapsedSec: number) => void } {
  const perFire = 10;
  const total = centers.length * perFire;
  const pos = new Float32Array(total * 3);
  const seed = new Float32Array(total * 2);
  let k = 0;
  centers.forEach(([cx, cy, cz], ci) => {
    for (let j = 0; j < perFire; j += 1) {
      const a = (j / perFire) * Math.PI * 2;
      pos[k * 3] = cx + Math.cos(a) * 0.45 * scale;
      pos[k * 3 + 1] = cy + 0.15 * scale;
      pos[k * 3 + 2] = cz + Math.sin(a) * 0.45 * scale;
      seed[k * 2] = ((ci * 0.37 + j * 0.618) % 1);
      seed[k * 2 + 1] = 0.75 + ((ci + j * 7) % 10) * 0.05;
      k += 1;
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: scale } },
    vertexShader: /* glsl */ `
      attribute vec2 aSeed;
      uniform float uTime;
      uniform float uScale;
      varying float vLife;
      void main() {
        float life = fract(uTime * 1.15 * aSeed.y + aSeed.x);
        vLife = life;
        vec3 p = position;
        p.x += sin(uTime * 4.2 + aSeed.x * 20.0) * 0.38 * life * uScale;
        p.y += life * 2.8 * uScale;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(24.0 * uScale * (1.0 - life * 0.6) * (160.0 / max(-mv.z, 10.0)), 2.0, 56.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        vec3 col = mix(vec3(1.8, 1.4, 0.55), vec3(1.3, 0.28, 0.04), vLife);
        gl_FragColor = vec4(col, pow(1.0 - d, 2.0) * (1.0 - vLife));
      }
    `,
  });
  return {
    points: new THREE.Points(geo, mat),
    update: (elapsedSec: number) => {
      mat.uniforms.uTime.value = elapsedSec;
    },
  };
}

/**
 * Animated billowing dust & smoke ring for Jericho wall collapse.
 */
export function createDustBurstPlume(
  rx: number,
  rz: number,
  getH: (x: number, z: number) => number,
  startTimeSec = 0,
): { points: THREE.Points; update: (elapsedSec: number) => void; replay: (elapsedSec: number) => void } {
  const count = 140;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i += 1) {
    const ang = (i / count) * Math.PI * 2;
    const x = Math.cos(ang) * (rx + 6);
    const z = Math.sin(ang) * (rz + 6);
    // Keep dust lighter around Rahab's northern standing section
    pos[i * 3] = x;
    pos[i * 3 + 1] = getH(x, z) + 2;
    pos[i * 3 + 2] = z;
    seed[i * 2] = (i * 0.61803) % 1;
    seed[i * 2 + 1] = x < -25 && z < -45 ? 0.0 : 1.0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uElapsed: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec2 aSeed;
      uniform float uElapsed;
      varying float vAlpha;
      void main() {
        float t = clamp(uElapsed / 4.2, 0.0, 1.0);
        float spread = sin(t * 3.14159);
        vec3 p = position;
        p.y += t * 28.0 * (0.4 + 0.6 * aSeed.x);
        p.x += sign(p.x) * t * 14.0 * aSeed.x;
        p.z += sign(p.z) * t * 14.0 * aSeed.x;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vAlpha = aSeed.y * (1.0 - smoothstep(0.55, 1.0, t)) * smoothstep(0.0, 0.1, t) * 0.62;
        gl_PointSize = clamp((75.0 + spread * 120.0) * (160.0 / max(-mv.z, 18.0)), 0.0, 160.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        gl_FragColor = vec4(vec3(0.76, 0.64, 0.48), pow(1.0 - d, 1.6) * vAlpha);
      }
    `,
  });
  void startTimeSec;
  let seqStart: number | null = null;
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return {
    points: pts,
    replay: (elapsedSec: number) => {
      seqStart = elapsedSec;
      pts.visible = true;
    },
    update: (elapsedSec: number) => {
      if (seqStart === null) seqStart = elapsedSec;
      const localT = Math.max(0, elapsedSec - seqStart);
      mat.uniforms.uElapsed.value = localT;
      pts.visible = localT <= 4.3;
    },
  };
}

/**
 * Radiant multi-ray Star of Bethlehem & soft descending heavenly beam.
 */
export function createBethlehemStarGroup(
  x: number,
  topY: number,
  groundY: number,
  z: number,
): { group: THREE.Group; update: (elapsedSec: number) => void } {
  const group = new THREE.Group();
  const h = Math.max(30, topY - groundY);

  // Volumetric soft golden light beam
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewPos))), 2.2);
        float pulse = 0.88 + 0.12 * sin(uTime * 2.2);
        float fade = smoothstep(0.0, 0.25, vUv.y) * (0.45 + 0.55 * vUv.y);
        gl_FragColor = vec4(vec3(1.5, 1.25, 0.65), edge * fade * 0.36 * pulse);
      }
    `,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 16, h, 20, 1, true), beamMat);
  beam.position.set(x, groundY + h * 0.5, z);
  group.add(beam);

  // Core star + 4 elongated diffraction rays
  const starGroup = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({ color: '#fff8db' });
  starGroup.add(new THREE.Mesh(new THREE.OctahedronGeometry(3.8, 0), starMat));
  const rayGeoV = new THREE.ConeGeometry(1.0, 19, 6);
  for (let i = 0; i < 4; i += 1) {
    const ray = new THREE.Mesh(rayGeoV, starMat);
    const a = (i / 4) * Math.PI * 2;
    ray.rotation.z = a;
    ray.position.set(-Math.sin(a) * 9.5, Math.cos(a) * 9.5, 0);
    starGroup.add(ray);
  }
  starGroup.position.set(x, topY, z);
  group.add(starGroup);

  return {
    group,
    update: (elapsedSec: number) => {
      beamMat.uniforms.uTime.value = elapsedSec;
      starGroup.rotation.y = elapsedSec * 0.35;
      const p = 0.92 + 0.1 * Math.sin(elapsedSec * 2.8);
      starGroup.scale.set(p, p, p);
    },
  };
}

/**
 * Adds a detailed courtyard/village house into StaticBoxBatcher:
 *  - Deep grounded foundation skirt (prevents floating on any hillside!)
 *  - Recessed dark doorway + small windows + corner parapet or pitched terracotta roof
 *  - Optional timber pergola on flat roofs
 */
export function addDetailedHouse(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rotY: number,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  trimMat: THREE.Material,
  darkMat: THREE.Material,
  opts?: { pitchedRoof?: boolean; pergola?: boolean; skirtDepth?: number; woodMat?: THREE.Material },
): void {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const skirt = opts?.skirtDepth ?? 8.5;
  // Main wall block sinking cleanly below terrain
  batcher.add(
    group,
    createWorldScaledBoxGeometry(w, h + skirt, d, 5),
    x,
    y + (h - skirt) * 0.5,
    z,
    wallMat,
    rotY,
  );
  // Recessed dark doorway (+Z local)
  const dz = d * 0.5 + 0.08;
  batcher.add(
    group,
    createWorldScaledBoxGeometry(Math.min(1.6, w * 0.25), Math.min(2.3, h * 0.55), 0.22, 2),
    x + dz * sinR,
    y + Math.min(1.15, h * 0.28),
    z + dz * cosR,
    darkMat,
    rotY,
  );
  // Two small upper windows on front wall
  if (h >= 3.8 && w >= 6.5) {
    for (const wx of [-w * 0.28, w * 0.28]) {
      batcher.add(
        group,
        createWorldScaledBoxGeometry(0.9, 0.9, 0.22, 2),
        x + wx * cosR + dz * sinR,
        y + h * 0.68,
        z - wx * sinR + dz * cosR,
        darkMat,
        rotY,
      );
    }
  }
  if (opts?.pitchedRoof) {
    // Low layered pitched terracotta roof silhouette
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.9, 0.55, d + 0.9, 4), x, y + h + 0.28, z, roofMat, rotY);
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.5, 0.85, d * 0.68, 4), x, y + h + 0.9, z, roofMat, rotY);
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.2, 0.65, d * 0.34, 4), x, y + h + 1.55, z, roofMat, rotY);
  } else {
    // Flat earthen/plaster roof + parapet rim
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.5, 0.45, d + 0.5, 4), x, y + h + 0.22, z, roofMat, rotY);
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.6, 0.55, 0.45, 3), x + (d * 0.5 + 0.05) * sinR, y + h + 0.65, z + (d * 0.5 + 0.05) * cosR, trimMat, rotY);
    batcher.add(group, createWorldScaledBoxGeometry(w + 0.6, 0.55, 0.45, 3), x - (d * 0.5 + 0.05) * sinR, y + h + 0.65, z - (d * 0.5 + 0.05) * cosR, trimMat, rotY);
    if (opts?.pergola && opts.woodMat) {
      batcher.add(group, createWorldScaledBoxGeometry(w * 0.55, 0.16, d * 0.42, 3), x, y + h + 2.35, z, roofMat, rotY);
      for (const px of [-w * 0.24, w * 0.24]) {
        batcher.add(
          group,
          createWorldScaledBoxGeometry(0.22, 1.9, 0.22, 2),
          x + px * cosR,
          y + h + 1.35,
          z - px * sinR,
          opts.woodMat,
          rotY,
        );
      }
    }
  }
}

/**
 * Adds a true triangular Greek pediment (extruded triangle + raking cornice)
 * to Classical temples (Parthenon, Erechtheion, Artemis, Basileios, Capernaum synagogue!).
 */
export function addClassicalPediment(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  cx: number,
  baseY: number,
  cz: number,
  width: number,
  height: number,
  depth: number,
  marbleMat: THREE.Material,
  roofMat: THREE.Material,
  rotY = 0,
): void {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);
  shape.lineTo(0, height);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  extrude.translate(0, 0, -depth * 0.5);
  batcher.add(group, extrude, cx, baseY, cz, marbleMat, rotY);

  // Sloped terracotta roof planes slightly wider than the pediment
  const slopeLen = Math.hypot(width * 0.5, height) + 0.8;
  const slopeAng = Math.atan2(height, width * 0.5);
  for (const side of [-1, 1]) {
    const slab = createWorldScaledBoxGeometry(slopeLen, 0.48, depth + 1.2, 5);
    slab.rotateZ(-side * slopeAng);
    batcher.add(
      group,
      slab,
      cx + side * (width * 0.25) * Math.cos(rotY),
      baseY + height * 0.5 + 0.28,
      cz - side * (width * 0.25) * Math.sin(rotY),
      roofMat,
      rotY,
    );
  }
}

/**
 * Adds a pitched ridge-pole Bedouin goat-hair tent (NOT a box!) with timber poles.
 */
export function addPitchedTent(
  group: THREE.Group,
  batcher: StaticBoxBatcher,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rotY: number,
  fabricMat: THREE.Material,
  poleMat: THREE.Material,
): void {
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.5, 0);
  shape.lineTo(0, h);
  shape.lineTo(w * 0.5, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d * 0.5);
  batcher.add(group, geo, x, y - 0.15, z, fabricMat, rotY);
  // Central ridge beam
  batcher.add(group, createWorldScaledBoxGeometry(0.18, 0.18, d + 0.5, 2), x, y + h, z, poleMat, rotY);
}

type TreeAssetPair = { bark: THREE.BufferGeometry; foliage: THREE.BufferGeometry };
export const OLIVE_GLB_TRIS = 324;
export const CYPRESS_GLB_TRIS = 174;
const treeAssetCache = new Map<'olive' | 'cypress', TreeAssetPair>();
const treeAssetPromises = new Map<'olive' | 'cypress', Promise<TreeAssetPair | null>>();

function loadTreeAsset(kind: 'olive' | 'cypress'): Promise<TreeAssetPair | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return Promise.resolve(null);
  const cached = treeAssetCache.get(kind);
  if (cached) return Promise.resolve(cached);
  const existing = treeAssetPromises.get(kind);
  if (existing) return existing;
  const loader = new GLTFLoader();
  const promise = loader
    .loadAsync(`/models/trees/${kind}.glb`)
    .then((gltf) => {
      let bark: THREE.BufferGeometry | null = null;
      let foliage: THREE.BufferGeometry | null = null;
      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.name === 'bark') bark = obj.geometry.clone();
          else if (obj.name === 'foliage') foliage = obj.geometry.clone();
        }
      });
      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
      if (bark && foliage) {
        const pair = { bark, foliage };
        treeAssetCache.set(kind, pair);
        return pair;
      }
      return null;
    })
    .catch(() => null);
  treeAssetPromises.set(kind, promise);
  return promise;
}

function isTreeGroupAttached(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur instanceof THREE.Scene) return true;
    cur = cur.parent;
  }
  return false;
}

function buildProceduralOliveGeos(): TreeAssetPair {
  const mkNorm = (g: THREE.BufferGeometry) => {
    const out = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(out.attributes)) {
      if (k !== 'position' && k !== 'normal') out.deleteAttribute(k);
    }
    if (!out.attributes.normal) out.computeVertexNormals();
    return out;
  };
  const parts: THREE.BufferGeometry[] = [];
  const main = new THREE.CylinderGeometry(0.28, 0.5, 4.0, 6);
  main.translate(0, 1.65, 0);
  parts.push(mkNorm(main));
  main.dispose();
  for (const side of [-1, 1]) {
    const limb = new THREE.CylinderGeometry(0.16, 0.28, 2.35, 5);
    limb.rotateZ(-0.52 * side);
    limb.translate(side * 0.62, 3.4, 0);
    parts.push(mkNorm(limb));
    limb.dispose();
  }
  const bark = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());

  const lobeSpecs: Array<[number, number, number, number, number, number]> = [
    [0.0, 4.8, 0.0, 2.35, 1.45, 2.15],
    [1.45, 4.4, 0.75, 1.65, 1.18, 1.55],
    [-1.35, 4.3, -0.65, 1.68, 1.12, 1.52],
    [0.45, 5.5, -1.05, 1.48, 1.05, 1.44],
    [-0.55, 5.2, 1.1, 1.4, 1.02, 1.38],
  ];
  const lobeParts: THREE.BufferGeometry[] = [];
  for (let li = 0; li < lobeSpecs.length; li += 1) {
    const [lx, ly, lz, sx, sy, sz] = lobeSpecs[li];
    const g = new THREE.DodecahedronGeometry(1.0, 0);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < p.count; vi += 1) {
      const px = p.getX(vi);
      const py = p.getY(vi);
      const pz = p.getZ(vi);
      const jitter = 0.86 + 0.22 * Math.sin(px * 3.1 + pz * 2.3 + li) * Math.cos(py * 2.7);
      p.setXYZ(vi, px * sx * jitter + lx, py * sy * jitter + ly, pz * sz * jitter + lz);
    }
    g.computeVertexNormals();
    lobeParts.push(mkNorm(g));
    g.dispose();
  }
  const foliage = mergeGeometries(lobeParts, false);
  lobeParts.forEach((p) => p.dispose());
  return { bark, foliage };
}

function buildProceduralCypressGeos(): TreeAssetPair {
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 3.0, 5);
  trunkGeo.translate(0, 1.2, 0);
  const leafGeo = new THREE.CylinderGeometry(0.18, 1.45, 11.5, 9, 7);
  const lPos = leafGeo.attributes.position as THREE.BufferAttribute;
  for (let vi = 0; vi < lPos.count; vi += 1) {
    const px = lPos.getX(vi);
    const py = lPos.getY(vi);
    const pz = lPos.getZ(vi);
    const t = (py + 5.75) / 11.5;
    const baseEnv = Math.sin(Math.pow(Math.max(0.0, t), 0.72) * Math.PI * 0.94 + 0.12);
    const tier = 0.84 + 0.2 * Math.sin(t * Math.PI * 6.0);
    const ang = Math.atan2(pz, px);
    const ruffle = 0.88 + 0.2 * Math.sin(ang * 3.0 + t * 9.0);
    const rTarget = 1.42 * baseEnv * tier * ruffle;
    const curR = Math.hypot(px, pz);
    if (curR > 1e-3) {
      const s = rTarget / curR;
      lPos.setXYZ(vi, px * s, py, pz * s);
    }
  }
  leafGeo.translate(0, 7.2, 0);
  leafGeo.computeVertexNormals();
  return { bark: trunkGeo, foliage: leafGeo };
}

/**
 * Instanced Mediterranean Olive / Oak, Cypress, or Palm groves (2 draw calls total!).
 * Olive & Cypress use ez-tree baked binary GLBs (`/models/trees/*.glb`) asynchronously
 * with synchronous merged low-poly fallbacks so Node/Vitest & first-frame render stay instant.
 */
export function addTreeGroves(
  group: THREE.Group,
  coords: ReadonlyArray<[number, number, number]>, // [x, z, scale]
  getH: (x: number, z: number) => number,
  kind: 'olive' | 'cypress' | 'palm',
): void {
  if (coords.length === 0) return;
  const dummy = new THREE.Object3D();
  const mTrunk = new THREE.MeshStandardMaterial({
    color: kind === 'palm' ? '#6b4c30' : '#4a3726',
    roughness: 0.95,
    envMapIntensity: 0.18,
  });

  if (kind === 'cypress') {
    const mCypress = new THREE.MeshStandardMaterial({
      color: '#25341c',
      roughness: 0.93,
      metalness: 0.01,
      envMapIntensity: 0.2,
    });
    const cached = treeAssetCache.get('cypress');
    const geos = cached ? { bark: cached.bark.clone(), foliage: cached.foliage.clone() } : buildProceduralCypressGeos();
    const trunks = new THREE.InstancedMesh(geos.bark, mTrunk, coords.length);
    const leaves = new THREE.InstancedMesh(geos.foliage, mCypress, coords.length);
    trunks.castShadow = true;
    leaves.castShadow = true;
    leaves.receiveShadow = true;
    coords.forEach(([x, z, sc], i) => {
      const y = getH(x, z);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, (i * 1.13) % (Math.PI * 2), 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      leaves.setMatrixAt(i, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    group.add(trunks, leaves);
    if (!cached) {
      void loadTreeAsset('cypress').then((pair) => {
        if (!pair || !isTreeGroupAttached(trunks)) return;
        const oldB = trunks.geometry;
        const oldF = leaves.geometry;
        trunks.geometry = pair.bark.clone();
        leaves.geometry = pair.foliage.clone();
        oldB.dispose();
        oldF.dispose();
      });
    }
    return;
  }

  if (kind === 'palm') {
    const mLeaf = new THREE.MeshStandardMaterial({
      color: '#3b662c',
      roughness: 0.92,
      envMapIntensity: 0.22,
    });
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 10.0, 6);
    const frondGeo = new THREE.BoxGeometry(0.85, 0.16, 4.6);
    frondGeo.translate(0, 0, 2.2);
    const frondsPer = 6;
    const trunks = new THREE.InstancedMesh(trunkGeo, mTrunk, coords.length);
    const fronds = new THREE.InstancedMesh(frondGeo, mLeaf, coords.length * frondsPer);
    trunks.castShadow = true;
    fronds.castShadow = true;
    let fi = 0;
    coords.forEach(([x, z, sc], i) => {
      const y = getH(x, z);
      dummy.position.set(x, y + 4.8 * sc, z);
      dummy.rotation.set(0, (i * 0.7) % 6.28, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      for (let f = 0; f < frondsPer; f += 1) {
        dummy.position.set(x, y + 9.7 * sc, z);
        dummy.rotation.set(0.45, (f / frondsPer) * Math.PI * 2 + (i % 5) * 0.3, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        fronds.setMatrixAt(fi++, dummy.matrix);
      }
    });
    trunks.instanceMatrix.needsUpdate = true;
    fronds.instanceMatrix.needsUpdate = true;
    group.add(trunks, fronds);
    return;
  }

  // Olive / Oak gnarled multi-branch trunk + muted dusty Mediterranean olive-sage canopy
  const mOliveLeaf = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.96,
    metalness: 0.01,
    envMapIntensity: 0.2,
  });
  const cached = treeAssetCache.get('olive');
  const geos = cached ? { bark: cached.bark.clone(), foliage: cached.foliage.clone() } : buildProceduralOliveGeos();
  const trunks = new THREE.InstancedMesh(geos.bark, mTrunk, coords.length);
  const canopies = new THREE.InstancedMesh(geos.foliage, mOliveLeaf, coords.length);
  trunks.castShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;
  const palette = ['#494e30', '#565836', '#3e4427', '#5e603d'].map((hex) => new THREE.Color(hex));
  const tmpCol = new THREE.Color();
  coords.forEach(([x, z, sc], i) => {
    const y = getH(x, z);
    const yaw = (i * 1.37) % (Math.PI * 2);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0.05 * Math.sin(i), yaw, 0.05 * Math.cos(i));
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    canopies.setMatrixAt(i, dummy.matrix);
    tmpCol.copy(palette[i % palette.length]);
    canopies.setColorAt(i, tmpCol);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  group.add(trunks, canopies);
  if (!cached) {
    void loadTreeAsset('olive').then((pair) => {
      if (!pair || !isTreeGroupAttached(trunks)) return;
      const oldB = trunks.geometry;
      const oldF = canopies.geometry;
      trunks.geometry = pair.bark.clone();
      canopies.geometry = pair.foliage.clone();
      oldB.dispose();
      oldF.dispose();
    });
  }
}

/**
 * Detailed wool sheep flock (2 InstancedMesh draw calls: bodies + heads/legs).
 */
export function addSheepFlock(
  group: THREE.Group,
  coords: ReadonlyArray<[number, number, number]>, // [x, z, rotY]
  getH: (x: number, z: number) => number,
): void {
  if (coords.length === 0) return;
  const dummy = new THREE.Object3D();
  const mWool = new THREE.MeshStandardMaterial({ color: '#f2ece0', roughness: 0.96 });
  const mHead = new THREE.MeshStandardMaterial({ color: '#3b332c', roughness: 0.92 });
  const bodies = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.68, 0), mWool, coords.length);
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.56), mHead, coords.length);
  bodies.castShadow = true;
  heads.castShadow = true;
  coords.forEach(([x, z, rot], i) => {
    const y = getH(x, z);
    dummy.position.set(x, y + 0.75, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(0.82, 0.72, 1.25);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x + Math.sin(rot) * 0.82, y + 0.95, z + Math.cos(rot) * 0.82);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  });
  bodies.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  group.add(bodies, heads);
}

/**
 * Subtle reverent distant human silhouettes (ONLY for scale, zero awkward close-up faces!).
 */
export function addDistantSilhouettes(
  group: THREE.Group,
  coords: ReadonlyArray<[number, number]>,
  getH: (x: number, z: number) => number,
  color = '#3b3129',
): void {
  if (coords.length === 0) return;
  const dummy = new THREE.Object3D();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  const body = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.44, 1.55, 6), mat, coords.length);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 5), mat, coords.length);
  body.castShadow = true;
  coords.forEach(([x, z], i) => {
    const y = getH(x, z);
    const sc = 0.88 + ((i * 37) % 100) / 420;
    dummy.position.set(x, y + 0.78 * sc, z);
    dummy.rotation.set(0, i * 0.8, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    body.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, y + 1.66 * sc, z);
    dummy.updateMatrix();
    head.setMatrixAt(i, dummy.matrix);
  });
  body.instanceMatrix.needsUpdate = true;
  head.instanceMatrix.needsUpdate = true;
  group.add(body, head);
}
