import * as THREE from 'three';
import { expect } from 'vitest';
import { disposeObject3D } from './sharedGeometry';
import type { PlacedHouseRecord } from './sharedHouseKit';
import type { SceneAtmosphereParams, ShaderLightingUniforms } from './sharedShaders';

/** Assertions every upgraded scene shares. Test-only: never imported by the app. */
export const TEST_DAY_ATMO: SceneAtmosphereParams = {
  sunDir: [0.58, 0.72, 0.38],
  sunColor: '#fff5e0',
  sunIntensity: 2.35,
  ambientColor: '#bed7f2',
  ambientIntensity: 0.92,
  skyTop: '#23599c',
  skyHorizon: '#d8e6f2',
  fogColor: '#d9ccb6',
  fogDensity: 0.00033,
  nightFactor: 0,
  sepiaFactor: 0,
  exposure: 1.0,
  envIntensity: 0.75,
  altarLightIntensity: 0,
};

export function expectSharedSun(group: THREE.Object3D, shared: ShaderLightingUniforms): void {
  const broken: string[] = [];
  let checked = 0;
  group.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
      const u = (mat as THREE.ShaderMaterial).uniforms;
      if (!u?.uSunDir) continue;
      checked += 1;
      if (u.uSunDir.value !== shared.uSunDir.value) broken.push(o.name || o.type);
    }
  });
  expect(checked).toBeGreaterThan(0);
  expect(broken).toEqual([]);
}

/** Every instanced custom shader must read instance data (instanceMatrix or its own attributes). */
export function expectInstancingSafe(group: THREE.Object3D): void {
  const broken: string[] = [];
  group.traverse((o) => {
    if (!(o instanceof THREE.InstancedMesh) || !(o.material instanceof THREE.ShaderMaterial)) return;
    const vs = o.material.vertexShader;
    if (!vs.includes('instanceMatrix') && !vs.includes('attribute vec3 aPos')) broken.push(o.name || o.geometry.type);
  });
  expect(broken).toEqual([]);
}

export function expectHousesGrounded(
  houses: ReadonlyArray<PlacedHouseRecord>,
  getH: (x: number, z: number) => number,
): void {
  const bad = houses.filter((h) => {
    const g = getH(h.doorWX, h.doorWZ);
    return (
      h.doorSillY < Math.max(g, h.padTopY) + 0.1 ||
      h.doorSillY > g + 1.85 ||
      h.rawPadExposedM > 1.55 ||
      h.baseBottomY > h.minCornerY + 0.01
    );
  });
  expect(bad.map((h) => [Math.round(h.x), Math.round(h.z)])).toEqual([]);
}

/** Disposes the world and proves every geometry and material was released exactly through it. */
export function expectFullyDisposed(group: THREE.Object3D): void {
  const live = new Set<THREE.EventDispatcher<{ dispose: object }>>();
  const watch = (r: unknown) => {
    const res = r as THREE.EventDispatcher<{ dispose: object }>;
    if (live.has(res)) return;
    live.add(res);
    res.addEventListener('dispose', () => live.delete(res));
  };
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) watch(mesh.geometry);
    for (const m of Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []) watch(m);
  });
  expect(live.size).toBeGreaterThan(5);
  disposeObject3D(group);
  expect(live.size).toBe(0);
}
