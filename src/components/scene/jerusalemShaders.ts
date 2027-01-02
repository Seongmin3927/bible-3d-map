import * as THREE from 'three';

/**
 * Custom GLSL shaders for the pure-code 1st-century Jerusalem 3D scene:
 *  - Infinite-detail triplanar Judean limestone terrain shader
 *  - World-space bossed Herodian ashlar masonry shader
 *  - Physical Rayleigh/Mie atmospheric sky + drifting FBM clouds + night stars
 *  - Real-time animated Siloam water with Fresnel sky reflection & caustics
 *  - Wind-swaying olive foliage shader
 *  - Lightweight GPU particle plume for the Temple Bronze Altar
 */

export interface ShaderLightingUniforms {
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSunIntensity: { value: number };
  uAmbientColor: { value: THREE.Color };
  uAmbientIntensity: { value: number };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
  uTime: { value: number };
  uNightFactor: { value: number };
  uSepiaFactor: { value: number };
  // Shared dynamic sermon event light (fire pillar, glory light, fire from heaven, spotlight)
  uEventLightPos: { value: THREE.Vector3 };
  uEventLightColor: { value: THREE.Color };
  uEventLightRadius: { value: number };
  uEventLightIntensity: { value: number };
}

export interface SceneAtmosphereParams {
  sunDir: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  nightFactor: number;
  sepiaFactor: number;
  exposure: number;
  envIntensity: number;
  altarLightIntensity: number;
}

const NOISE_GLSL = /* glsl */ `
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
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm4(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.06 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.04 + vec2(3.1, 4.7);
    a *= 0.5;
  }
  return v;
}

vec3 applySepia(vec3 col, float amt) {
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 sep = vec3(lum * 1.10, lum * 0.96, lum * 0.72);
  return mix(col, sep, amt);
}

vec3 srgbToLin(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}
`;

const DIR_SHADOW_HELPER_GLSL = /* glsl */ `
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

uniform vec3 uEventLightPos;
uniform vec3 uEventLightColor;
uniform float uEventLightRadius;
uniform float uEventLightIntensity;

vec3 getEventLight(vec3 worldPos, vec3 normal) {
  if (uEventLightIntensity <= 0.001) return vec3(0.0);
  vec3 toLight = uEventLightPos - worldPos;
  float dist = length(toLight);
  float att = clamp(1.0 - dist / max(uEventLightRadius, 1.0), 0.0, 1.0);
  att = att * att;
  float ndl = max(dot(normalize(normal), toLight / max(dist, 0.001)), 0.15);
  return uEventLightColor * uEventLightIntensity * att * ndl;
}
`;

export function createSharedUniforms(p: SceneAtmosphereParams): ShaderLightingUniforms {
  const dir = new THREE.Vector3(...p.sunDir).normalize();
  return {
    uSunDir: { value: dir },
    uSunColor: { value: new THREE.Color(p.sunColor) },
    uSunIntensity: { value: p.sunIntensity },
    uAmbientColor: { value: new THREE.Color(p.ambientColor) },
    uAmbientIntensity: { value: p.ambientIntensity },
    uFogColor: { value: new THREE.Color(p.fogColor) },
    uFogDensity: { value: p.fogDensity },
    uTime: { value: 0 },
    uNightFactor: { value: p.nightFactor },
    uSepiaFactor: { value: p.sepiaFactor },
    uEventLightPos: { value: new THREE.Vector3(0, 0, 0) },
    uEventLightColor: { value: new THREE.Color('#ffaa44') },
    uEventLightRadius: { value: 180 },
    uEventLightIntensity: { value: 0 },
  };
}

/** Opt-in ground cover for terrain shaders; every control defaults to 0 (original look). */
export interface LandscapeDetailOptions {
  /** Contour-following dry-stone farm terraces. */
  terraces?: number;
  /** Individual low shrubs with their own shade. */
  scrub?: number;
  /** Bedrock breaking through the soil. */
  outcrop?: number;
  scrubHex?: string;
  stoneHex?: string;
  /** Ploughed plots on flat ground below `fieldMaxY`. */
  fields?: number;
  fieldMaxY?: number;
  fieldHex?: string;
  cropHex?: string;
  /** Up to four trodden ellipses [x, z, rx, rz] kept free of shrubs, rock and plots. */
  clear?: ReadonlyArray<readonly [number, number, number, number]>;
}

export function createLandscapeDetailUniforms(opts: LandscapeDetailOptions = {}) {
  return {
    uLandscape: {
      value: new THREE.Vector3(opts.terraces ?? 0, opts.scrub ?? 0, opts.outcrop ?? 0),
    },
    uClear: {
      value: Array.from({ length: 4 }, (_, i) => new THREE.Vector4(...(opts.clear?.[i] ?? [0, 0, 0, 0]))),
    },
    uFields: { value: new THREE.Vector2(opts.fields ?? 0, opts.fieldMaxY ?? 1e4) },
    uFieldColor: { value: new THREE.Color(opts.fieldHex ?? '#8a6f45') },
    uCropColor: { value: new THREE.Color(opts.cropHex ?? '#7c8244') },
    uScrubColor: { value: new THREE.Color(opts.scrubHex ?? '#4a5230') },
    uOutcropColor: { value: new THREE.Color(opts.stoneHex ?? '#b5a68c') },
  };
}

export const LANDSCAPE_DETAIL_GLSL = /* glsl */ `
  uniform vec3 uLandscape;
  uniform vec3 uScrubColor;
  uniform vec3 uOutcropColor;
  uniform vec2 uFields;
  uniform vec4 uClear[4];
  uniform vec3 uFieldColor;
  uniform vec3 uCropColor;
  float ldHash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }
  float ldNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(ldHash(i), ldHash(i + vec2(1.0, 0.0)), u.x), mix(ldHash(i + vec2(0.0, 1.0)), ldHash(i + vec2(1.0)), u.x), u.y);
  }
  vec3 applyLandscapeDetail(vec3 albedo, vec3 wp, float slope, float viewDist, vec3 sunDir) {
    float open = 1.0;
    for (int i = 0; i < 4; i++) {
      if (uClear[i].z > 0.0) open *= smoothstep(0.86, 1.06, length((wp.xz - uClear[i].xy) / uClear[i].zw) + (ldNoise(wp.xz * 0.05) - 0.5) * 0.12);
    }
    float tilled = 0.0;
    if (uFields.x > 0.001 && wp.y < uFields.y) {
      // Irregular strip fields: each block of plots turns a little against its neighbours
      vec2 blk = floor(wp.xz / 118.0 + (ldNoise(wp.xz * 0.011) - 0.5) * 0.5);
      float an = (ldHash(blk + 2.0) - 0.5) * 1.1;
      vec2 q = mat2(cos(an), -sin(an), sin(an), cos(an)) * wp.xz + (ldNoise(wp.xz * 0.03) - 0.5) * 5.0;
      vec2 cellSize = vec2(44.0, 19.0) * (0.8 + 0.5 * ldHash(blk + 8.0));
      vec2 pid = floor(q / cellSize), pf = fract(q / cellSize);
      float kind = ldHash(pid + blk * 7.0);
      vec2 edgeM = min(pf, 1.0 - pf) * cellSize;
      float bank = 1.0 - smoothstep(0.5, 1.5, min(edgeM.x, edgeM.y));
      float fur = 0.5 + 0.5 * sin(q.y * 4.2);
      float furFade = 1.0 - smoothstep(60.0, 260.0, viewDist);
      vec3 plot = mix(uFieldColor * (0.78 + 0.4 * ldHash(pid + 3.0)), uCropColor * (0.8 + 0.4 * ldHash(pid + 5.0)), step(0.52, kind));
      plot *= 1.0 - 0.16 * fur * furFade;
      plot *= 0.9 + 0.2 * ldNoise(wp.xz * 0.3);
      plot = mix(plot, albedo * 0.72, bank * 0.75);
      float mask = (1.0 - smoothstep(0.004, 0.02, slope)) * (1.0 - smoothstep(uFields.y - 3.0, uFields.y, wp.y)) * step(ldHash(blk + 0.7), 0.82);
      tilled = mask * uFields.x * open;
      albedo = mix(albedo, plot, tilled);
    }
    if (uLandscape.x + uLandscape.y + uLandscape.z <= 0.001) return albedo;
    float region = ldNoise(wp.xz * 0.0065 + 7.3);
    // Dry-stone terraces: a pale wall face with a shaded foot every 3.4 m of rise
    float tanS = sqrt(max(1.0 - (1.0 - slope) * (1.0 - slope), 0.0)) / max(1.0 - slope, 0.05);
    float hgt = (wp.y + (ldNoise(wp.xz * 0.045) - 0.5) * 2.6) / 3.4;
    float aa = max(fwidth(hgt), 1e-4);
    float band = fract(hgt);
    float wallW = clamp(1.15 * tanS / 3.4, 0.05, 0.4);
    float onSlope = smoothstep(0.004, 0.022, slope) * (1.0 - smoothstep(0.24, 0.42, slope));
    float farmed = open * smoothstep(0.34, 0.50, region) * onSlope * uLandscape.x * (1.0 - smoothstep(0.22, 0.6, aa));
    float wall = 1.0 - smoothstep(wallW, wallW + aa * 1.5, band);
    float foot = smoothstep(1.0 - wallW * 1.1 - aa, 1.0 - aa * 0.4, band);
    float plot = ldHash(vec2(floor(hgt), floor(ldNoise(wp.xz * 0.02) * 7.0)));
    albedo *= mix(1.0, 0.86 + 0.24 * plot, farmed * 0.8);
    float gap = smoothstep(0.24, 0.40, ldNoise(wp.xz * 0.075 + 3.1));
    vec3 stone = uOutcropColor * (0.66 + 0.46 * ldNoise(wp.xz * 1.1 + wp.y));
    albedo = mix(albedo, stone, wall * farmed * gap * 0.72);
    albedo *= 1.0 - foot * farmed * gap * 0.5;
    // Bedrock shelves
    float chip = ldNoise(wp.xz * 0.62) * 0.55 + ldNoise(wp.xz * 1.9) * 0.45;
    float rk = ldNoise(wp.xz * 0.047 + 11.0) * 0.5 + ldNoise(wp.xz * 0.17) * 0.3 + chip * 0.34 + slope * 0.3;
    float rockM = smoothstep(0.66, 0.86, rk) * uLandscape.z * (1.0 - tilled) * mix(0.25, 1.0, open) * (1.0 - farmed * 0.7);
    float fissure = smoothstep(0.03, 0.10, abs(ldNoise(wp.xz * 0.34 + wp.y * 0.2) - 0.5));
    albedo = mix(albedo, uOutcropColor * (0.58 + 0.50 * chip) * (0.72 + 0.28 * fissure), rockM * 0.72);
    // Shrubs: one jittered bush per cell, cast shade on the side away from the sun
    float scrubFade = 1.0 - smoothstep(260.0, 900.0, viewDist);
    float density = open * (1.0 - tilled) * smoothstep(0.28, 0.72, 1.0 - region * 0.55 + (ldNoise(wp.xz * 0.02 + 5.0) - 0.5) * 0.9);
    albedo = mix(albedo, uScrubColor, density * uLandscape.y * (1.0 - scrubFade) * 0.30);
    if (scrubFade > 0.01) {
      for (int k = 0; k < 2; k++) {
        float cell = k == 0 ? 6.3 : 3.1;
        vec2 cp = wp.xz / cell + float(k) * 17.0;
        vec2 id = floor(cp);
        float hs = ldHash(id + 0.37);
        vec2 c = id + 0.5 + (vec2(ldHash(id + 4.1), ldHash(id + 9.7)) - 0.5) * 0.46;
        float rad = (0.13 + 0.15 * ldHash(id + 2.2)) * (k == 0 ? 1.0 : 0.8);
        vec2 dv = cp - c;
        float wob = 0.62 + 0.76 * ldNoise(wp.xz * 1.7 + float(k) * 5.0);
        float keep = step(1.0 - density * 0.62 * uLandscape.y, hs) * step(0.01, density) * scrubFade * (1.0 - smoothstep(0.35, 0.6, slope));
        float shade = 1.0 - smoothstep(rad * 0.7, rad * 1.25, length(dv + normalize(sunDir.xz + 1e-3) * rad * 0.75) * wob);
        albedo *= 1.0 - shade * keep * 0.3;
        float bush = 1.0 - smoothstep(rad * 0.45, rad, length(dv) * wob);
        float lit = 0.72 + 0.55 * clamp(dot(dv / rad, normalize(sunDir.xz + 1e-3)) * 0.5 + 0.5, 0.0, 1.0);
        albedo = mix(albedo, uScrubColor * lit * (0.8 + 0.5 * ldHash(id + 6.6)), bush * keep * 0.72);
      }
    }
    return albedo;
  }
`;

export function createLimestoneTerrainMaterial(
  shared: ShaderLightingUniforms,
  golgothaMaskStrength = 1.0,
  urbanMaskTex?: THREE.DataTexture,
  /** Opt-in tonal controls; the zero defaults reproduce the original look exactly. */
  tone: { valleyFill?: number; urbanPale?: number; landscape?: LandscapeDetailOptions } = {},
): THREE.ShaderMaterial {
  const maskTex =
    urbanMaskTex ??
    new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
  if (!urbanMaskTex) maskTex.needsUpdate = true;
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
      uGolgothaMaskStrength: { value: golgothaMaskStrength },
      uUrbanMaskTex: { value: maskTex },
      uUrbanMaskBounds: {
        value:
          (urbanMaskTex?.userData?.bounds as THREE.Vector4 | undefined)?.clone() ??
          new THREE.Vector4(-1300, -1300, 1300, 1300),
      },
      uValleyFill: { value: tone.valleyFill ?? 0 },
      uUrbanPale: { value: tone.urbanPale ?? 0 },
      ...createLandscapeDetailUniforms(tone.landscape),
      uTunnelCutaway: { value: 0.0 },
      uTunnelPts: {
        value: Array.from({ length: 10 }, () => new THREE.Vector3()),
      },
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
      uniform float uGolgothaMaskStrength;
      uniform sampler2D uUrbanMaskTex;
      uniform vec4 uUrbanMaskBounds;
      uniform float uValleyFill;
      uniform float uUrbanPale;
      uniform float uTunnelCutaway;
      uniform vec3 uTunnelPts[10];

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vViewDist;

      ${NOISE_GLSL}
      ${DIR_SHADOW_HELPER_GLSL}

      ${LANDSCAPE_DETAIL_GLSL}

      float segDistXZ(vec2 p, vec2 a, vec2 b) {
        vec2 ab = b - a;
        float denom = max(dot(ab, ab), 1e-4);
        float t = clamp(dot(p - a, ab) / denom, 0.0, 1.0);
        return length(p - (a + ab * t));
      }

      float rockMicroHeight(vec2 p) {
        return vnoise(p * 0.32) * 0.50 + vnoise(p * 1.15) * 0.32 + vnoise(p * 2.8) * 0.18;
      }

      void main() {
        float tunnelRimCut = 0.0;
        if (uTunnelCutaway > 0.5) {
          vec2 pXZ = vWorldPos.xz;
          float tDist = segDistXZ(pXZ, uTunnelPts[0].xz, uTunnelPts[1].xz);
          tDist = min(tDist, segDistXZ(pXZ, uTunnelPts[1].xz, uTunnelPts[2].xz));
          tDist = min(tDist, segDistXZ(pXZ, uTunnelPts[2].xz, uTunnelPts[3].xz));
          tDist = min(tDist, segDistXZ(pXZ, uTunnelPts[3].xz, uTunnelPts[4].xz));
          tDist = min(tDist, segDistXZ(pXZ, uTunnelPts[4].xz, uTunnelPts[5].xz));
          tDist = min(tDist, segDistXZ(pXZ, uTunnelPts[5].xz, uTunnelPts[6].xz));
          tDist = min(tDist, segDistXZ(pXZ, uTunnelPts[6].xz, uTunnelPts[7].xz));
          tDist = min(tDist, segDistXZ(pXZ, uTunnelPts[7].xz, uTunnelPts[8].xz));
          tDist = min(tDist, segDistXZ(pXZ, uTunnelPts[8].xz, uTunnelPts[9].xz));
          if (tDist < 3.0) discard;
          if (tDist < 6.2) tunnelRimCut = 1.0 - smoothstep(3.0, 6.2, tDist);
        }
        vec3 N = normalize(vWorldNormal);
        float slope = clamp(1.0 - max(N.y, 0.0), 0.0, 1.0);

        // Multi-scale procedural noise for crisp detail from 2km down to 5m!
        float macro = fbm4(vWorldPos.xz * 0.0042);
        float med = fbm3(vWorldPos.xz * 0.028 + macro * 2.0);
        float micro = vnoise(vWorldPos.xz * 0.24) * 0.6 + vnoise(vWorldPos.xz * 0.92) * 0.4;
        float wallGrain = fbm3(vec2(vWorldPos.x * 0.035 + vWorldPos.z * 0.035, vWorldPos.y * 0.14));

        // Judean sedimentary limestone organic strata bands on cliffs (zero zebra stripes!)
        float strataWave = sin(vWorldPos.y * 0.16 + macro * 5.2 + wallGrain * 2.8) * 0.5 + 0.5;
        float strata = mix(wallGrain, strataWave, 0.30);
        float crack = smoothstep(0.68, 0.88, fbm3(vec2((vWorldPos.x + vWorldPos.z) * 0.09, vWorldPos.y * 0.03)));

        // Palette (converted sRGB -> linear for accurate ACES tone mapping + colorspace output)
        vec3 soilWarm = srgbToLin(vec3(0.49, 0.39, 0.27));
        vec3 dustPale = srgbToLin(vec3(0.64, 0.54, 0.41));
        vec3 cliffDark = srgbToLin(vec3(0.32, 0.26, 0.20));
        vec3 cliffLight = srgbToLin(vec3(0.60, 0.52, 0.41));
        vec3 oliveScrub = srgbToLin(vec3(0.22, 0.28, 0.13));
        vec3 wadiBed = srgbToLin(vec3(0.29, 0.24, 0.18));

        vec3 albedo = mix(soilWarm, dustPale, macro * 0.6 + med * 0.4);

        // Slope rock strata exposure (subtle even on moderate Judean hills)
        float rockMask = smoothstep(0.08, 0.34, slope);
        vec3 rockCol = mix(cliffDark, cliffLight, strata * 0.70 + wallGrain * 0.24);
        rockCol *= (1.0 - crack * 0.28);
        albedo = mix(albedo, rockCol, rockMask);

        // Exposed pale quarry limestone around Golgotha (-545, -55)
        float golgDist = length(vWorldPos.xz - vec2(-545.0, -55.0));
        float gd = golgDist / 96.0;
        float golgMask = exp(-(gd * gd)) * uGolgothaMaskStrength;
        vec3 golgRock = mix(srgbToLin(vec3(0.46, 0.38, 0.28)), srgbToLin(vec3(0.71, 0.62, 0.49)), strata * 0.65 + med * 0.35);
        albedo = mix(albedo, golgRock, golgMask * (0.55 + 0.35 * rockMask));

        // Olive grove scrubland on Mount of Olives (east side) & Gethsemane
        float olivesEast = smoothstep(235.0, 560.0, vWorldPos.x);
        float vegNoise = smoothstep(0.32, 0.72, macro * 0.7 + med * 0.3);
        float vegMask = olivesEast * vegNoise * (1.0 - rockMask * 0.8) * 0.78;
        albedo = mix(albedo, oliveScrub, vegMask);

        // Kidron Valley dry stony bed (matches getKidronCenterX in jerusalemMath.ts)
        float kidronSouthCurve = smoothstep(80.0, 620.0, vWorldPos.z) * 168.0;
        float kidronX = 252.0 - 0.05 * vWorldPos.z - kidronSouthCurve + 18.0 * sin(vWorldPos.z * 0.0032);
        float kd = (vWorldPos.x - kidronX) / 56.0;
        float kidronMask = exp(-(kd * kd));
        albedo = mix(albedo, wadiBed, kidronMask * 0.58);

        albedo = applyLandscapeDetail(albedo, vWorldPos, slope, vViewDist, uSunDir);

        // Trodden-earth urban neighborhood ground & crisp city-fitted alley cobble mask (0 extra draw calls!)
        vec2 urbanUv = (vWorldPos.xz - uUrbanMaskBounds.xy) / max(vec2(1.0), uUrbanMaskBounds.zw - uUrbanMaskBounds.xy);
        if (urbanUv.x >= 0.0 && urbanUv.x <= 1.0 && urbanUv.y >= 0.0 && urbanUv.y <= 1.0) {
          vec2 urbanMask = texture2D(uUrbanMaskTex, urbanUv).rg;
          if (urbanMask.r > 0.01 || urbanMask.g > 0.01) {
            float gritFine = vnoise(vWorldPos.xz * 2.15);
            float cobble = fbm3(vWorldPos.xz * 0.65) * 0.48 + micro * 0.28 + gritFine * 0.24;
            float flagstones = smoothstep(0.42, 0.62, vnoise(vWorldPos.xz * 1.15));
            vec3 urbanDirt = mix(
              srgbToLin(vec3(0.38, 0.31, 0.22)),
              srgbToLin(vec3(0.52, 0.44, 0.32)),
              cobble
            );
            vec3 alleyStone = mix(
              srgbToLin(vec3(0.30, 0.25, 0.18)),
              srgbToLin(vec3(0.43, 0.37, 0.28)),
              flagstones * 0.55 + cobble * 0.45
            );
            // Crushed-limestone dust of the Herodian city (opt-in)
            urbanDirt = mix(urbanDirt, srgbToLin(mix(vec3(0.55, 0.48, 0.38), vec3(0.70, 0.63, 0.51), cobble)), uUrbanPale);
            alleyStone = mix(alleyStone, srgbToLin(mix(vec3(0.50, 0.45, 0.37), vec3(0.74, 0.68, 0.57), flagstones)), uUrbanPale);
            albedo = mix(albedo, urbanDirt, clamp(urbanMask.r * (1.0 - rockMask * 0.35) * 0.78, 0.0, 0.82));
            albedo = mix(albedo, alleyStone, clamp(urbanMask.g * 0.72, 0.0, 0.76));
          }
        }

        // Micro pebble & soil darkening + crisp foreground limestone grit (stays sharp when zoomed in!)
        float nearFade = 1.0 - smoothstep(140.0, 780.0, vViewDist);
        float gritHill = vnoise(vWorldPos.xz * 0.62) * 0.45 + vnoise(vWorldPos.xz * 1.95) * 0.35 + vnoise(vWorldPos.xz * 4.2) * 0.20;
        albedo *= mix(0.92 + 0.16 * med, 0.76 + 0.36 * micro + (gritHill - 0.5) * 0.32, nearFade * 0.92);

        // Subtle crevice AO at bottom of slopes (lifted slightly so sunset valleys stay sculpted)
        float valleyAO = mix(0.78, 1.04, smoothstep(15.0, 175.0, vWorldPos.y));
        albedo *= valleyAO;

        // Exposed dark limestone rim bevel where Hezekiah Tunnel cutaway slices the hillside
        if (tunnelRimCut > 0.001) {
          albedo = mix(albedo, srgbToLin(vec3(0.24, 0.19, 0.14)), tunnelRimCut * 0.72);
        }

        // True X/Z finite-difference normal perturbation using identical rockMicroHeight() (ZERO blotches!)
        float eps = 0.22;
        float rh0 = rockMicroHeight(vWorldPos.xz);
        float dRx = (rockMicroHeight(vWorldPos.xz + vec2(eps, 0.0)) - rh0) / eps;
        float dRz = (rockMicroHeight(vWorldPos.xz + vec2(0.0, eps)) - rh0) / eps;
        float bumpStr = 0.26 * nearFade * (0.55 + 0.65 * rockMask);
        float strataWaveNext = sin((vWorldPos.y + 0.2) * 0.16 + macro * 5.2 + wallGrain * 2.8) * 0.5 + 0.5;
        float bumpGradY = (strataWave - strataWaveNext) * 0.34 * rockMask;
        vec3 Np = normalize(N + vec3(-dRx * bumpStr, bumpGradY, -dRz * bumpStr));

        // Shadowed wrap-diffuse sunlight + cool sky fill + warm stone bounce
        float shadow = getDirShadow();
        float ndl = max(dot(Np, uSunDir), 0.0);
        float wrap = max((dot(Np, uSunDir) + 0.22) / 1.22, 0.0);
        vec3 sunTerm = uSunColor * uSunIntensity * mix(ndl, wrap, 0.28) * 0.62 * shadow;
        vec3 skyTerm = uAmbientColor * uAmbientIntensity * (0.52 + 0.48 * max(Np.y, 0.0)) * 0.72;
        vec3 bounceTerm = srgbToLin(vec3(0.28, 0.20, 0.14)) * max(-Np.y, 0.0) * 0.35;

        // Low-sun valley light (opt-in): the lit opposite slope and sky glow reach shaded ground,
        // weighted by the perturbed normal so terraces, paths and gullies keep their relief.
        float lowSun = 1.0 - smoothstep(0.30, 0.52, uSunDir.y);
        float fillFacing = 0.45 + 0.55 * max(dot(Np, normalize(vec3(-uSunDir.x, 0.85, -uSunDir.z))), 0.0);
        float valley = 1.0 - smoothstep(70.0, 190.0, vWorldPos.y);
        vec3 fillTerm = uSunColor * uSunIntensity * uValleyFill * lowSun * fillFacing * (0.45 + 0.55 * valley) * (1.0 - 0.75 * shadow * ndl);

        vec3 color = albedo * (sunTerm + skyTerm + bounceTerm + fillTerm + getEventLight(vWorldPos, Np));

        // Exponential distance haze synced with atmospheric sky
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

export function createHerodianAshlarMaterial(
  baseHex: string,
  mortarHex: string,
  blockWidth: number,
  blockHeight: number,
  shared: ShaderLightingUniforms,
  weatheringBaseY = 0,
  mortarStrength = 0.58,
  /** Opt-in block-to-block colour variety (0 = original uniform masonry). */
  toneVariation = 0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uBaseColor: { value: new THREE.Color(baseHex) },
      uMortarColor: { value: new THREE.Color(mortarHex) },
      uBlockSize: { value: new THREE.Vector2(blockWidth, blockHeight) },
      uWeatherBaseY: { value: weatheringBaseY },
      uMortarStrength: { value: mortarStrength },
      uToneVariation: { value: toneVariation },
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
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vViewDist;
      void main() {
        #ifdef USE_INSTANCING
          vec4 worldPosition = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        #else
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
        #endif
        vec3 transformedNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        #ifndef HAS_NORMAL
          #define HAS_NORMAL
        #endif
        vWorldPos = worldPosition.xyz;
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

      uniform vec3 uBaseColor;
      uniform vec3 uMortarColor;
      uniform vec2 uBlockSize;
      uniform float uWeatherBaseY;
      uniform float uMortarStrength;
      uniform float uToneVariation;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform vec3 uAmbientColor;
      uniform float uAmbientIntensity;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uSepiaFactor;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vViewDist;

      ${NOISE_GLSL}
      ${DIR_SHADOW_HELPER_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 an = abs(N);

        // Triplanar projection coordinates in world meters
        vec2 uv = (an.y > an.x && an.y > an.z)
          ? vWorldPos.xz
          : (an.x > an.z ? vWorldPos.zy : vWorldPos.xy);

        vec2 cell = uv / uBlockSize;
        float rowIdx = floor(cell.y);
        float stagger = mod(rowIdx, 2.0) * 0.5;
        vec2 bCoord = vec2(cell.x + stagger, cell.y);
        vec2 id = floor(bCoord);
        vec2 f = fract(bCoord);

        // Subtle dry-laid Herodian masonry joints (no heavy black grid!)
        float edgeX = min(f.x, 1.0 - f.x);
        float edgeY = min(f.y, 1.0 - f.y);
        float nearFade = 1.0 - smoothstep(260.0, 920.0, vViewDist);
        float rawMortar = 1.0 - smoothstep(0.012, 0.036, min(edgeX, edgeY * 0.78));
        float mortar = rawMortar * uMortarStrength * (0.35 + 0.65 * nearFade);
        float marginBevel = smoothstep(0.03, 0.11, min(edgeX, edgeY * 0.85));

        float stoneVar = hash21(id) - 0.5;
        float fine = fbm3(uv * 0.52 + id * 0.31);
        float dustGrime = (1.0 - smoothstep(uWeatherBaseY, uWeatherBaseY + 26.0, vWorldPos.y)) * 0.18;

        vec3 stoneCol = uBaseColor * (0.94 + stoneVar * 0.11 + (fine - 0.5) * 0.14);
        // Mixed meleke/mizzi courses plus broad rain staining break up the repeating grid
        float warmCool = hash21(id + 17.3) - 0.5;
        float stain = fbm3(vec2(uv.x * 0.045, uv.y * 0.016) + 3.7) - 0.5;
        stoneCol *= 1.0 + uToneVariation * (stoneVar * 0.26 + stain * 0.42);
        stoneCol *= mix(vec3(1.0), vec3(1.0 + warmCool * 0.10, 1.0, 1.0 - warmCool * 0.16), uToneVariation);
        stoneCol *= (0.95 + 0.05 * marginBevel);
        stoneCol = mix(stoneCol, uMortarColor * (0.92 + 0.14 * fine), mortar);
        stoneCol *= (1.0 - dustGrime);

        // Subtle stone bevel shading along courses with real directional shadow reception
        vec3 Np = normalize(N + vec3(0.0, (0.5 - f.y) * 0.12 * (1.0 - marginBevel) * uMortarStrength, 0.0));
        float shadow = getDirShadow();
        float ndl = max(dot(Np, uSunDir), 0.0);
        vec3 sunTerm = uSunColor * uSunIntensity * (0.10 + 0.90 * ndl) * 0.58 * shadow;
        vec3 skyTerm = uAmbientColor * uAmbientIntensity * (0.58 + 0.42 * max(N.y, 0.0)) * 0.72;

        vec3 color = stoneCol * (sunTerm + skyTerm + getEventLight(vWorldPos, Np));
        float fogAmt = 1.0 - exp(-pow(vViewDist * uFogDensity, 1.65));
        color = mix(color, uFogColor, clamp(fogAmt, 0.0, 0.90));
        color = applySepia(color, uSepiaFactor);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Natural stratified Judean limestone quarry cliff shader (for Golgotha & Garden Tomb). */
export function createNaturalQuarryRockMaterial(
  shared: ShaderLightingUniforms,
  tintHex = '#ffffff',
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uTint: { value: new THREE.Color(tintHex) },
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
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vViewDist;
      void main() {
        #ifdef USE_INSTANCING
          vec4 worldPosition = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        #else
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
        #endif
        vec3 transformedNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        #ifndef HAS_NORMAL
          #define HAS_NORMAL
        #endif
        vWorldPos = worldPosition.xyz;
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

      uniform vec3 uTint;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform vec3 uAmbientColor;
      uniform float uAmbientIntensity;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uSepiaFactor;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vViewDist;

      ${NOISE_GLSL}
      ${DIR_SHADOW_HELPER_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        float slope = clamp(1.0 - max(N.y, 0.0), 0.0, 1.0);

        float macro = fbm4(vWorldPos.xz * 0.032 + vec2(vWorldPos.y * 0.025, 0.0));
        float detail = fbm3(vec2((vWorldPos.x + vWorldPos.z) * 0.14, vWorldPos.y * 0.28));
        float micro = vnoise(vWorldPos.xz * 0.55 + vWorldPos.y * 0.4);

        // Organic sedimentary limestone ledges + natural vertical fissures
        float strataWave = sin(vWorldPos.y * 0.85 + macro * 5.2 + detail * 1.9);
        float strata = smoothstep(-0.55, 0.6, strataWave);
        float fissure = smoothstep(0.68, 0.9, fbm3(vec2((vWorldPos.x - vWorldPos.z) * 0.18, vWorldPos.y * 0.055)));

        vec3 paleLimestone = srgbToLin(vec3(0.66, 0.57, 0.45));
        vec3 ochreQuarry = srgbToLin(vec3(0.51, 0.41, 0.30));
        vec3 darkShadowRock = srgbToLin(vec3(0.30, 0.25, 0.20));
        vec3 dustTop = srgbToLin(vec3(0.61, 0.50, 0.37));

        vec3 col = mix(ochreQuarry, paleLimestone, strata * 0.68 + detail * 0.28);
        col = mix(col, darkShadowRock, fissure * 0.52 * slope);
        col = mix(col, dustTop, (1.0 - slope) * 0.55 * macro);
        col *= (0.86 + 0.24 * micro) * uTint;

        // Subtle crevice bump shading with real directional shadow reception
        vec3 Np = normalize(N + vec3((detail - 0.5) * 0.22, (strata - 0.5) * 0.28 * slope, (micro - 0.5) * 0.18));
        float shadow = getDirShadow();
        float ndl = max(dot(Np, uSunDir), 0.0);
        vec3 sunTerm = uSunColor * uSunIntensity * (0.10 + 0.90 * ndl) * 0.62 * shadow;
        vec3 skyTerm = uAmbientColor * uAmbientIntensity * (0.54 + 0.46 * max(Np.y, 0.0)) * 0.72;

        vec3 color = col * (sunTerm + skyTerm + getEventLight(vWorldPos, Np));
        float fogAmt = 1.0 - exp(-pow(vViewDist * uFogDensity, 1.65));
        color = mix(color, uFogColor, clamp(fogAmt, 0.0, 0.90));
        color = applySepia(color, uSepiaFactor);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createAtmosphericSkyMaterial(
  initial: SceneAtmosphereParams,
  shared: ShaderLightingUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(initial.skyTop) },
      uHorizonColor: { value: new THREE.Color(initial.skyHorizon) },
      uSunDir: shared.uSunDir,
      uSunColor: shared.uSunColor,
      uTime: shared.uTime,
      uNightFactor: shared.uNightFactor,
      uSepiaFactor: shared.uSepiaFactor,
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform float uNightFactor;
      uniform float uSepiaFactor;

      varying vec3 vDir;

      ${NOISE_GLSL}

      void main() {
        vec3 d = normalize(vDir);
        float elev = max(d.y, 0.0);

        // Rayleigh-like zenith -> horizon gradient
        float grad = pow(elev, 0.58);
        vec3 sky = mix(uHorizonColor, uTopColor, grad);

        // Mie forward scattering glow & solar disc
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float mieHalo = pow(sunCos, 10.0) * 0.42 + pow(sunCos, 96.0) * 0.85;
        float sunDisc = smoothstep(0.9985, 0.9996, sunCos) * 2.2 * (1.0 - uNightFactor * 0.85);
        sky += uSunColor * (mieHalo * (1.0 - uNightFactor * 0.72) + sunDisc);

        // Drifting soft FBM clouds above horizon
        if (d.y > 0.03) {
          vec2 cloudUv = (d.xz / (d.y + 0.16)) * 1.45 + vec2(uTime * 0.0045, uTime * 0.0018);
          float cl = fbm4(cloudUv);
          float cloudMask = smoothstep(0.49, 0.77, cl) * smoothstep(0.03, 0.22, d.y) * (1.0 - smoothstep(0.82, 1.0, d.y) * 0.35);
          vec3 cloudLit = mix(srgbToLin(vec3(0.95, 0.93, 0.90)), uSunColor * 1.18, 0.45 + 0.4 * pow(sunCos, 3.0));
          cloudLit = mix(cloudLit, srgbToLin(vec3(0.16, 0.21, 0.32)), uNightFactor * 0.85);
          sky = mix(sky, cloudLit, cloudMask * 0.62);
        }

        // Twinkling Judean desert night starfield
        if (uNightFactor > 0.05 && d.y > 0.02) {
          vec2 sp = floor((d.xz / (d.y + 0.15)) * 190.0);
          float st = hash21(sp);
          if (st > 0.9935) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.4 + st * 400.0);
            float starAlpha = smoothstep(0.02, 0.28, d.y) * twinkle * uNightFactor;
            sky += srgbToLin(vec3(0.92, 0.95, 1.0)) * starAlpha * 1.15;
          }
        }

        sky = applySepia(sky, uSepiaFactor);
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createSiloamWaterMaterial(
  shared: ShaderLightingUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: shared.uTime,
      uSunDir: shared.uSunDir,
      uSunColor: shared.uSunColor,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
      uNightFactor: shared.uNightFactor,
      uSepiaFactor: shared.uSepiaFactor,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vViewDist;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(p.x * 0.28 + uTime * 1.6) * 0.09 + cos(p.z * 0.34 - uTime * 1.3) * 0.07;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uNightFactor;
      uniform float uSepiaFactor;

      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vViewDist;

      ${NOISE_GLSL}

      void main() {
        vec2 p = vWorldPos.xz * 0.24;
        // Multi-directional ripples
        float w1 = vnoise(p + vec2(uTime * 0.38, uTime * 0.14));
        float w2 = vnoise(p * 1.9 - vec2(uTime * 0.26, uTime * 0.31));
        float w3 = vnoise(p * 3.8 + vec2(-uTime * 0.18, uTime * 0.44));
        float wave = w1 * 0.5 + w2 * 0.32 + w3 * 0.18;

        vec3 N = normalize(vec3((w1 - w2) * 0.35, 1.0, (w2 - w3) * 0.35));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(normalize(uSunDir) + V);

        // Fresnel reflection
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        float spec = pow(max(dot(N, H), 0.0), 96.0) * (1.2 - uNightFactor * 0.7);

        // Edge shallow turquoise -> deep teal center (sRGB -> linear)
        vec2 ed = min(vUv, 1.0 - vUv);
        float depth = smoothstep(0.0, 0.24, min(ed.x, ed.y));
        vec3 shallowCol = srgbToLin(vec3(0.18, 0.58, 0.62));
        vec3 deepCol = srgbToLin(vec3(0.04, 0.25, 0.34));
        vec3 waterCol = mix(shallowCol, deepCol, depth);

        // Animated underwater caustics shimmer!
        float caust = pow(smoothstep(0.42, 0.90, wave), 2.0);
        waterCol += srgbToLin(vec3(0.28, 0.56, 0.58)) * caust * (0.48 - uNightFactor * 0.35);

        vec3 skyRefl = mix(srgbToLin(vec3(0.55, 0.72, 0.88)), uSunColor * 0.95, 0.35);
        skyRefl = mix(skyRefl, srgbToLin(vec3(0.09, 0.16, 0.28)), uNightFactor * 0.85);
        vec3 color = mix(waterCol, skyRefl, clamp(fresnel * 0.65, 0.0, 0.68));
        color += uSunColor * spec * 1.35;

        float fogAmt = 1.0 - exp(-pow(vViewDist * uFogDensity, 1.65));
        color = mix(color, uFogColor, clamp(fogAmt, 0.0, 0.90));
        color = applySepia(color, uSepiaFactor);
        gl_FragColor = vec4(color, mix(0.76, 0.93, depth));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createWindOliveFoliageMaterial(
  shared: ShaderLightingUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uTime: shared.uTime,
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
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vViewDist;
      varying float vTint;
      void main() {
        vec3 p = position;
        #ifdef USE_INSTANCING
          vec4 instOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float phase = instOrigin.x * 0.08 + instOrigin.z * 0.06;
          p.x += sin(uTime * 1.25 + phase) * max(0.0, position.y + 0.4) * 0.38;
          p.z += cos(uTime * 1.05 + phase * 1.3) * max(0.0, position.y + 0.4) * 0.32;
          vec4 worldPosition = modelMatrix * instanceMatrix * vec4(p, 1.0);
          mat3 instMat3 = mat3(instanceMatrix);
          vec3 instNormal = transpose(inverse(instMat3)) * normal;
          vWorldNormal = normalize(mat3(modelMatrix) * instNormal);
          vTint = fract(sin(dot(instOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);
        #else
          vec4 worldPosition = modelMatrix * vec4(p, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vTint = 0.5;
        #endif
        vec3 transformedNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        #ifndef HAS_NORMAL
          #define HAS_NORMAL
        #endif
        vWorldPos = worldPosition.xyz;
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

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vViewDist;
      varying float vTint;

      ${NOISE_GLSL}
      ${DIR_SHADOW_HELPER_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        float leafTex = vnoise(vWorldPos.xz * 0.8 + vWorldPos.y * 0.6);
        vec3 deepOlive = srgbToLin(vec3(0.18, 0.25, 0.11));
        vec3 silverOlive = srgbToLin(vec3(0.35, 0.42, 0.24));
        vec3 baseCol = mix(deepOlive, silverOlive, vTint * 0.55 + leafTex * 0.45);

        float shadow = getDirShadow();
        float ndl = max(dot(N, uSunDir), 0.0);
        float sss = pow(max(dot(-N, uSunDir), 0.0), 2.0) * 0.22; // sunlit canopy translucency
        vec3 sunTerm = uSunColor * uSunIntensity * (ndl * 0.62 + sss) * shadow;
        vec3 skyTerm = uAmbientColor * uAmbientIntensity * (0.58 + 0.42 * max(N.y, 0.0)) * 0.72;
        vec3 color = baseCol * (sunTerm + skyTerm + getEventLight(vWorldPos, N));

        float fogAmt = 1.0 - exp(-pow(vViewDist * uFogDensity, 1.65));
        color = mix(color, uFogColor, clamp(fogAmt, 0.0, 0.90));
        color = applySepia(color, uSepiaFactor);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createAltarSmokeAndEmbers(origin: THREE.Vector3): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
} {
  const count = 90;
  const seeds = new Float32Array(count * 3);
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    seeds[i * 3] = Math.random(); // phase
    seeds[i * 3 + 1] = Math.random() * 6.283; // angle
    seeds[i * 3 + 2] = Math.random() < 0.28 ? 1.0 : 0.0; // 1 = ember, 0 = smoke
    pos[i * 3] = origin.x;
    pos[i * 3 + 1] = origin.y;
    pos[i * 3 + 2] = origin.z;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uOrigin: { value: origin.clone() },
      uNightFactor: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform vec3 uOrigin;
      varying float vLife;
      varying float vIsEmber;
      void main() {
        float life = fract(aSeed.x + uTime * (aSeed.z > 0.5 ? 0.32 : 0.14));
        vLife = life;
        vIsEmber = aSeed.z;
        float spread = mix(2.2, aSeed.z > 0.5 ? 9.0 : 28.0, life);
        float rise = life * (aSeed.z > 0.5 ? 42.0 : 96.0);
        float swirl = aSeed.y + uTime * 0.45 + life * 2.2;
        vec3 wp = uOrigin + vec3(
          cos(swirl) * spread * life - life * 16.0,
          rise,
          sin(swirl) * spread * life * 0.8
        );
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        gl_PointSize = (aSeed.z > 0.5 ? 4.5 : mix(14.0, 56.0, life)) * (320.0 / max(-mv.z, 20.0));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uNightFactor;
      varying float vLife;
      varying float vIsEmber;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float soft = pow(1.0 - d, 1.8);
        if (vIsEmber > 0.5) {
          float alpha = soft * (1.0 - vLife) * (0.65 + 0.35 * uNightFactor);
          gl_FragColor = vec4(pow(vec3(1.0, 0.58, 0.14), vec3(2.2)) * 2.2, alpha);
        } else {
          float alpha = soft * sin(vLife * 3.14159) * 0.28;
          vec3 smokeCol = mix(pow(vec3(0.76, 0.72, 0.68), vec3(2.2)), pow(vec3(0.32, 0.30, 0.34), vec3(2.2)), uNightFactor);
          gl_FragColor = vec4(smokeCol, alpha);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  return { points, material };
}
