import * as THREE from 'three';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';
import type { ShaderLightingUniforms } from '../../shared/sharedShaders';

export const HEZEKIAH_SILOAM_X = -42;
export const HEZEKIAH_SILOAM_Z = 782;

/** Plan of the rock-cut channel: west under the ridge, then the double bend south to the pool. */
const TUNNEL_PLAN: ReadonlyArray<[number, number]> = [
  [GIHON_SPRING_X - 5, GIHON_SPRING_Z],
  [48, 558], [18, 570], [-4, 598], [-2, 630], [12, 660], [4, 694], [-14, 716], [-22, 742],
  [HEZEKIAH_SILOAM_X + 10, HEZEKIAH_SILOAM_Z - 14],
];
/** Ceiling above the water line; drawn taller than the real ~2 m so it reads from the hillside. */
export const TUNNEL_CEILING_M = 2.0;
export const TUNNEL_FLOOR_M = 0.9;

/** Lifts the pool terrace so its water stands at 23.96 m, 0.34 m below the spring. */
export const POOL_TERRACE_LIFT_M = 2.95;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function distToPlan(x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < TUNNEL_PLAN.length - 1; i += 1) {
    const [ax, az] = TUNNEL_PLAN[i];
    const [bx, bz] = TUNNEL_PLAN[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/**
 * Hezekiah-only terrain. The shared heightfield lets the southern City of David ridge sink
 * below the water table, which would leave the tunnel in the open; here the ridge keeps its
 * crest between spring and pool. Other eras and AD 30 never see this function.
 */
export function createHezekiahHeightfield(): (x: number, z: number) => number {
  const base = createJerusalemHeightfield('hezekiah').getHeight;
  return (x, z) => {
    const poolDist = Math.hypot(x - HEZEKIAH_SILOAM_X, z - HEZEKIAH_SILOAM_Z);
    const h = base(x, z) + POOL_TERRACE_LIFT_M * (1 - smooth(34, 66, poolDist));
    if (x < -90 || x > 90 || z < 510 || z > 820) return h;
    const d = distToPlan(x, z);
    if (d >= 52) return h;
    const crest = 47 - 12 * smooth(580, 745, z);
    const keepSpring = smooth(24, 42, Math.hypot(x - GIHON_SPRING_X, z - GIHON_SPRING_Z));
    const keepPool = smooth(25, 41, poolDist);
    const k = (1 - smooth(5, 52, d)) * keepSpring * keepPool;
    return h >= crest ? h : h + (crest - h) * k;
  };
}

export interface TunnelStation {
  x: number;
  z: number;
  waterY: number;
  groundY: number;
  /** Rock between the channel ceiling and the surface. */
  coverM: number;
  s: number;
}

export function createTunnelCurve(poolWaterY: number): THREE.CatmullRomCurve3 {
  const yStart = GIHON_WATER_Y;
  const yEnd = Math.min(GIHON_WATER_Y - 0.34, poolWaterY);
  const acc = [0];
  for (let i = 1; i < TUNNEL_PLAN.length; i += 1) {
    acc.push(acc[i - 1] + Math.hypot(TUNNEL_PLAN[i][0] - TUNNEL_PLAN[i - 1][0], TUNNEL_PLAN[i][1] - TUNNEL_PLAN[i - 1][1]));
  }
  const total = acc[acc.length - 1];
  return new THREE.CatmullRomCurve3(
    TUNNEL_PLAN.map(([x, z], i) => new THREE.Vector3(x, yStart + (yEnd - yStart) * (acc[i] / total), z)),
    false,
    'centripetal',
    0.5,
  );
}

export function sampleTunnel(
  curve: THREE.CatmullRomCurve3,
  getH: (x: number, z: number) => number,
  count = 120,
): TunnelStation[] {
  const len = curve.getLength();
  return Array.from({ length: count + 1 }, (_, i) => {
    const p = curve.getPointAt(i / count);
    const groundY = getH(p.x, p.z);
    return { x: p.x, z: p.z, waterY: p.y, groundY, coverM: groundY - (p.y + TUNNEL_CEILING_M), s: (i / count) * len };
  });
}

/**
 * X-ray view: a long section of the hill along the tunnel (bedding, channel, running water),
 * drawn over the scene. The ground itself is never cut open.
 */
export function createTunnelSectionMesh(
  stations: ReadonlyArray<TunnelStation>,
  shaftS: number,
  shared: ShaderLightingUniforms,
): THREE.Mesh {
  const pos: number[] = [];
  const sec: number[] = [];
  const idx: number[] = [];
  const bottom = 11;
  stations.forEach((st, i) => {
    const top = Math.max(st.groundY, st.waterY + TUNNEL_CEILING_M + 0.5);
    for (const y of [bottom, top]) {
      pos.push(st.x, y, st.z);
      sec.push(st.s, y - st.waterY, top - st.waterY);
    }
    if (i > 0) {
      const b = (i - 1) * 2;
      idx.push(b, b + 2, b + 3, b, b + 3, b + 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSection', new THREE.Float32BufferAttribute(sec, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: shared.uTime,
      uNightFactor: shared.uNightFactor,
      uShaftS: { value: shaftS },
      uLength: { value: stations[stations.length - 1].s },
      uCeil: { value: TUNNEL_CEILING_M },
      uFloor: { value: TUNNEL_FLOOR_M },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSection;
      varying vec3 vSec;
      void main() {
        vSec = aSection;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime, uNightFactor, uShaftS, uLength, uCeil, uFloor;
      varying vec3 vSec;
      float h21(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
      float ns(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0)), u.x), u.y); }
      void main() {
        float s = vSec.x, y = vSec.y, depth = vSec.z - vSec.y;
        // Limestone beds dipping gently, split by joints
        float bed = y * 0.55 + sin(s * 0.018) * 1.3 + ns(vec2(s * 0.05, y * 0.12)) * 0.9;
        float layer = h21(vec2(floor(bed), 3.0));
        float seam = smoothstep(0.0, 0.10, fract(bed)) * smoothstep(1.0, 0.93, fract(bed));
        float joint = smoothstep(0.02, 0.10, abs(fract(s * 0.11 + h21(vec2(floor(bed), 9.0))) - 0.5));
        vec3 col = mix(vec3(0.30, 0.235, 0.165), vec3(0.52, 0.43, 0.31), layer);
        col *= (0.66 + 0.34 * seam) * (0.84 + 0.16 * joint) * (0.84 + 0.3 * ns(vec2(s, y) * 0.8));
        col = mix(vec3(0.17, 0.115, 0.07), col, smoothstep(0.5, 1.7, depth)); // soil line
        float alpha = 0.93 * smoothstep(-13.0, -9.0, y);
        float chisel = (ns(vec2(s * 1.4, 2.0)) - 0.5) * 0.35;
        float shaft = (1.0 - smoothstep(0.75, 1.05, abs(s - uShaftS))) * step(0.0, y);
        float bore = step(-uFloor, y) * step(y, uCeil + chisel);
        float open = max(bore, shaft);
        col = mix(col, vec3(0.022, 0.026, 0.03), open);
        float rim = smoothstep(0.55, 0.0, abs(y - uCeil - chisel)) * (1.0 - shaft);
        col += vec3(0.30, 0.25, 0.17) * rim * (1.0 - open) * 0.8;
        // Water runs from the spring (s = 0) to the pool
        float water = bore * step(y, 0.12);
        float run = fract(s * 0.085 - uTime * 0.55 - abs(y + 0.4) * 0.35);
        float chev = smoothstep(0.0, 0.16, run) * (1.0 - smoothstep(0.24, 0.5, run));
        col = mix(col, mix(vec3(0.03, 0.34, 0.50), vec3(0.45, 0.92, 1.0), chev), water);
        alpha = max(alpha, open * 0.97);
        col *= 1.0 - 0.62 * uNightFactor;
        alpha *= smoothstep(0.0, 5.0, s) * smoothstep(0.0, 5.0, uLength - s);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 30;
  mesh.name = 'hezekiah-tunnel-section';
  return mesh;
}
