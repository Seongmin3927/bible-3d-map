/**
 * Shared custom GLSL shader re-exports and generic biome terrain/water helpers
 * for all Wave 1–3 biblical 3D scenes. Preserves M23 shadow chunks, ACES/sRGB
 * output, live shared uniform references, and `uEventLight*` sermon lighting.
 */
export {
  createSharedUniforms,
  createLimestoneTerrainMaterial,
  createHerodianAshlarMaterial,
  createNaturalQuarryRockMaterial,
  createAtmosphericSkyMaterial,
  createSiloamWaterMaterial,
  createWindOliveFoliageMaterial,
  createAltarSmokeAndEmbers,
  type ShaderLightingUniforms,
  type SceneAtmosphereParams,
  type LandscapeDetailOptions,
} from '../jerusalemShaders';
import * as THREE from 'three';
import {
  LANDSCAPE_DETAIL_GLSL,
  createLandscapeDetailUniforms,
  type LandscapeDetailOptions,
  type ShaderLightingUniforms,
} from '../jerusalemShaders';

export interface BiomeTerrainOptions {
  soilWarm: string;
  soilCool: string;
  cliffDark: string;
  cliffLight: string;
  vegColor: string;
  vegMinY?: number;
  vegStrength?: number;
  noiseScale?: number;
  /** Opt-in terraces, shrubs and bedrock (all 0 by default). */
  landscape?: LandscapeDetailOptions;
}

/**
 * Parameterized triplanar/stratified terrain ShaderMaterial receiving real
 * directional shadows AND shared `uEventLight*` sermon event illumination.
 */
export function createBiomeTerrainMaterial(
  shared: ShaderLightingUniforms,
  opts: BiomeTerrainOptions,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uSunDir: shared.uSunDir,
      uSunColor: shared.uSunColor,
      uSunIntensity: shared.uSunIntensity,
      uAmbientColor: shared.uAmbientColor,
      uAmbientIntensity: shared.uAmbientIntensity,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
      uSepiaFactor: shared.uSepiaFactor,
      uEventLightPos: shared.uEventLightPos,
      uEventLightColor: shared.uEventLightColor,
      uEventLightRadius: shared.uEventLightRadius,
      uEventLightIntensity: shared.uEventLightIntensity,
      uSoilWarm: { value: new THREE.Color(opts.soilWarm) },
      uSoilCool: { value: new THREE.Color(opts.soilCool) },
      uCliffDark: { value: new THREE.Color(opts.cliffDark) },
      uCliffLight: { value: new THREE.Color(opts.cliffLight) },
      uVegColor: { value: new THREE.Color(opts.vegColor) },
      uVegMinY: { value: opts.vegMinY ?? -1000 },
      uVegStrength: { value: opts.vegStrength ?? 0.35 },
      uNoiseScale: { value: opts.noiseScale ?? 0.008 },
      ...createLandscapeDetailUniforms(opts.landscape),
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vViewDist;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec3 transformedNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        #ifndef HAS_NORMAL
          #define HAS_NORMAL
        #endif
        vec4 mvPosition = viewMatrix * worldPosition;
        vViewDist = -mvPosition.z;
        #include <shadowmap_vertex>
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      #include <common>
      #include <packing>
      #include <shadowmap_pars_fragment>

      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform vec3 uAmbientColor;
      uniform float uAmbientIntensity;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uSepiaFactor;
      uniform vec3 uEventLightPos;
      uniform vec3 uEventLightColor;
      uniform float uEventLightRadius;
      uniform float uEventLightIntensity;
      uniform vec3 uSoilWarm;
      uniform vec3 uSoilCool;
      uniform vec3 uCliffDark;
      uniform vec3 uCliffLight;
      uniform vec3 uVegColor;
      uniform float uVegMinY;
      uniform float uVegStrength;
      uniform float uNoiseScale;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vViewDist;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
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
        float v = 0.0; float a = 0.5;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 3; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.05 + vec2(2.3, 5.1);
          a *= 0.5;
        }
        return v;
      }
      ${LANDSCAPE_DETAIL_GLSL}
      float getDirShadow() {
        float shadow = 1.0;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          DirectionalLightShadow dirShadow;
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
            dirShadow = directionalLightShadows[ i ];
            shadow *= getShadow(
              directionalShadowMap[ i ],
              dirShadow.shadowMapSize,
              dirShadow.shadowIntensity,
              dirShadow.shadowBias,
              dirShadow.shadowRadius,
              vDirectionalShadowCoord[ i ]
            );
          }
          #pragma unroll_loop_end
        #endif
        return shadow;
      }
      vec3 getEventLight(vec3 worldPos, vec3 normal) {
        if (uEventLightIntensity <= 0.001) return vec3(0.0);
        vec3 toLight = uEventLightPos - worldPos;
        float dist = length(toLight);
        float att = clamp(1.0 - dist / max(uEventLightRadius, 1.0), 0.0, 1.0);
        att = att * att;
        float ndl = max(dot(normalize(normal), toLight / max(dist, 0.001)), 0.15);
        return uEventLightColor * uEventLightIntensity * att * ndl;
      }
      vec3 applySepia(vec3 col, float amt) {
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        return mix(col, vec3(lum * 1.10, lum * 0.96, lum * 0.72), amt);
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        float slope = clamp(1.0 - max(N.y, 0.0), 0.0, 1.0);
        float macro = fbm3(vWorldPos.xz * uNoiseScale);
        float med = fbm3(vWorldPos.xz * uNoiseScale * 6.0);
        float micro = vnoise(vWorldPos.xz * 0.24);
        float strataWave = sin(vWorldPos.y * 0.14 + macro * 5.2 + med * 2.4) * 0.5 + 0.5;
        float strata = mix(med, strataWave, 0.28);

        vec3 albedo = mix(uSoilWarm, uSoilCool, macro * 0.55 + med * 0.45);
        float rockMask = smoothstep(0.14, 0.44, slope);
        albedo = mix(albedo, mix(uCliffDark, uCliffLight, strata * 0.62 + macro * 0.38), rockMask);

        float vegNoise = smoothstep(0.35, 0.78, macro * 0.7 + med * 0.3);
        float vegAlt = smoothstep(uVegMinY, uVegMinY + 6.0, vWorldPos.y);
        albedo = mix(albedo, uVegColor, vegNoise * vegAlt * (1.0 - rockMask) * uVegStrength);

        albedo = applyLandscapeDetail(albedo, vWorldPos, slope, vViewDist, uSunDir);

        float nearFade = 1.0 - smoothstep(140.0, 750.0, vViewDist);
        albedo *= mix(0.94 + 0.12 * med, 0.82 + 0.30 * micro, nearFade * 0.8);

        float shadow = getDirShadow();
        float ndl = max(dot(N, uSunDir), 0.0);
        vec3 sunTerm = uSunColor * uSunIntensity * (0.14 + 0.86 * ndl) * 0.62 * shadow;
        vec3 skyTerm = uAmbientColor * uAmbientIntensity * (0.55 + 0.45 * max(N.y, 0.0)) * 0.72;
        vec3 color = albedo * (sunTerm + skyTerm + getEventLight(vWorldPos, N));

        float fogAmt = 1.0 - exp(-pow(vViewDist * uFogDensity, 1.65));
        color = mix(color, uFogColor, clamp(fogAmt, 0.0, 0.92));
        color = applySepia(color, uSepiaFactor);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Animated wave water surface shader for Sea of Galilee / Mediterranean scenes.
 * CPU uses matching `sampleWaveHeight(x, z, time, storm)` so boats bob cleanly!
 */
export function sampleGalileeWaveHeight(
  x: number,
  z: number,
  time: number,
  stormFactor: number,
): number {
  const amp = 0.25 + stormFactor * 1.95;
  const speed = 1.1 + stormFactor * 1.4;
  return (
    Math.sin(x * 0.045 + time * speed) * 0.45 * amp +
    Math.sin(z * 0.06 - time * speed * 1.2) * 0.35 * amp +
    Math.sin((x + z) * 0.08 + time * speed * 0.85) * 0.2 * amp
  );
}

export function createWaveWaterMaterial(
  shared: ShaderLightingUniforms,
  stormUniform: { value: number },
  shallowColor = '#2d7d8a',
  deepColor = '#0c3554',
  shoreFoam = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uSunDir: shared.uSunDir,
      uSunColor: shared.uSunColor,
      uSunIntensity: shared.uSunIntensity,
      uAmbientColor: shared.uAmbientColor,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
      uTime: shared.uTime,
      uNightFactor: shared.uNightFactor,
      uSepiaFactor: shared.uSepiaFactor,
      uStorm: stormUniform,
      uShallow: { value: new THREE.Color(shallowColor) },
      uDeep: { value: new THREE.Color(deepColor) },
      uShoreFoam: { value: shoreFoam ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uStorm;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vViewDist;
      varying float vCrest;
      void main() {
        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 wp = modelMatrix * vec4(position, 1.0);
        #endif
        float amp = 0.25 + uStorm * 1.95;
        float speed = 1.1 + uStorm * 1.4;
        float w1 = sin(wp.x * 0.045 + uTime * speed) * 0.45;
        float w2 = sin(wp.z * 0.06 - uTime * speed * 1.2) * 0.35;
        float w3 = sin((wp.x + wp.z) * 0.08 + uTime * speed * 0.85) * 0.20;
        float h = (w1 + w2 + w3) * amp;
        wp.y += h;
        float dx = (cos(wp.x * 0.045 + uTime * speed) * 0.045 * 0.45 + cos((wp.x + wp.z) * 0.08 + uTime * speed * 0.85) * 0.08 * 0.20) * amp;
        float dz = (cos(wp.z * 0.06 - uTime * speed * 1.2) * 0.06 * 0.35 + cos((wp.x + wp.z) * 0.08 + uTime * speed * 0.85) * 0.08 * 0.20) * amp;
        vNormal = normalize(vec3(-dx, 1.0, -dz));
        vWorldPos = wp.xyz;
        vCrest = clamp((h / max(amp, 0.1)) * 0.5 + 0.5, 0.0, 1.0);
        vec4 mv = viewMatrix * wp;
        vViewDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform vec3 uAmbientColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uTime;
      uniform float uNightFactor;
      uniform float uSepiaFactor;
      uniform float uStorm;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform float uShoreFoam;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vViewDist;
      varying float vCrest;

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

      void main() {
        vec2 uv1 = vWorldPos.xz * 0.14 + vec2(uTime * (0.28 + uStorm * 0.55), -uTime * (0.16 + uStorm * 0.35));
        vec2 uv2 = vWorldPos.xz * 0.36 + vec2(-uTime * (0.22 + uStorm * 0.45), uTime * (0.31 + uStorm * 0.52));
        vec2 uv3 = vWorldPos.xz * 1.15 + vec2(uTime * (0.35 + uStorm * 0.4), uTime * (0.27 + uStorm * 0.35));
        float n1 = fbm3(uv1);
        float n2 = fbm3(uv2);
        float n3 = vnoise(uv3);
        float chop = (n1 - 0.5) * 0.26 + (n2 - 0.5) * 0.18 + (n3 - 0.5) * 0.12;
        vec3 rippleOff = vec3(
          chop * (0.72 + uStorm * 0.95),
          0.0,
          ((n2 - 0.5) * 0.32 + (n3 - 0.5) * 0.14) * (0.72 + uStorm * 0.95)
        );
        vec3 N = normalize(vNormal + rippleOff);

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);
        float detail = n1 * 0.48 + n2 * 0.32 + n3 * 0.20;
        // Subtle turquoise-to-deep-teal caustic depth modulation
        float caustic = smoothstep(0.42, 0.86, n2 * 0.6 + n3 * 0.4);
        vec3 col = mix(uDeep, uShallow, 0.18 + 0.38 * vCrest * (1.0 - uStorm * 0.35) + 0.20 * detail + 0.16 * caustic);
        vec3 skyRef = mix(vec3(0.32, 0.52, 0.72), vec3(0.05, 0.08, 0.14), max(uNightFactor, uStorm * 0.52));
        col = mix(col, skyRef, fresnel * 0.68);

        vec3 H = normalize(uSunDir + V);
        float specSharp = pow(max(dot(N, H), 0.0), mix(112.0, 44.0, uStorm)) * uSunIntensity * (1.0 - uStorm * 0.42);
        float specBroad = pow(max(dot(N, H), 0.0), 20.0) * uSunIntensity * 0.22 * (1.0 - uStorm * 0.5);
        col += uSunColor * (specSharp * 1.15 + specBroad);
        col += vec3(0.55, 0.84, 0.92) * caustic * (1.0 - uStorm * 0.5) * 0.10;

        // Crisp multi-frequency streaky whitecaps during storm
        float ridge = fbm3(vec2(vWorldPos.x * 0.09 + uTime * 0.42, vWorldPos.z * 0.22 - uTime * 0.58));
        float whitecapMask = smoothstep(0.55, 0.88, vCrest * 0.65 + (n1 * 0.55 + n2 * 0.45) * 0.55);
        float streakFoam = smoothstep(0.58, 0.82, ridge * 0.85 + vCrest * 0.25);
        float foam = (whitecapMask * 0.82 + streakFoam * 0.45) * uStorm;

        // Subtle animated shoreline surf foam near the northern Capernaum beach
        float shoreZ = 86.0 + sin(vWorldPos.x * 0.005) * 24.0;
        float distShore = vWorldPos.z - shoreZ;
        float surfBand = exp(-pow(max(distShore, 0.0) / (6.0 + uStorm * 9.0), 2.0)) * step(-6.0, distShore);
        float surfWave = 0.5 + 0.5 * sin(distShore * 0.65 - uTime * (1.8 + uStorm * 1.4) + n2 * 4.0);
        float surfFoam = uShoreFoam * surfBand * smoothstep(0.35, 0.85, surfWave * 0.75 + n2 * 0.45) * (0.35 + uStorm * 0.45);

        col = mix(col, vec3(0.86, 0.91, 0.95), clamp(foam + surfFoam, 0.0, 0.82));
        col *= mix(1.0, 0.56, uStorm * 0.42);

        float fogAmt = 1.0 - exp(-pow(vViewDist * uFogDensity, 1.65));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 0.92));
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, vec3(lum * 1.10, lum * 0.96, lum * 0.72), uSepiaFactor);
        gl_FragColor = vec4(col, 0.93);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
