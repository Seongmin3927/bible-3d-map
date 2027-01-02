import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GIHON_SPRING_X, GIHON_SPRING_Z, GIHON_WATER_Y, createJerusalemHeightfield } from '../../jerusalemMath';
import { isPointInsidePolygon } from '../../shared/sharedFortification';
import { disposeObject3D } from '../../shared/sharedGeometry';
import { createSharedUniforms, type SceneAtmosphereParams } from '../../shared/sharedShaders';
import { HEZEKIAH_SILOAM_X, HEZEKIAH_SILOAM_Z, POOL_TERRACE_LIFT_M, createHezekiahHeightfield } from './hezekiahTunnel';
import { HEZEKIAH_WALL_PATH, buildHezekiahWorld } from './hezekiahWorld';

const DAY_ATMO: SceneAtmosphereParams = {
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
  altarLightIntensity: 650,
};

describe('Hezekiah BC 701 tunnel', () => {
  const shared = createSharedUniforms(DAY_ATMO);

  it('runs inside the ridge with at least 3 m of rock over the whole interior', () => {
    const w = buildHezekiahWorld('standard', shared, () => false, false, true);
    const total = w.tunnelStations[w.tunnelStations.length - 1].s;
    // Both mouths open at pool level; everything between them is underground.
    const interior = w.tunnelStations.filter((s) => s.s >= 26 && s.s <= total - 24);
    expect(interior.length / w.tunnelStations.length).toBeGreaterThan(0.8);
    expect(Math.min(...interior.map((s) => s.coverM))).toBeGreaterThanOrEqual(3);
    const poly = [...HEZEKIAH_WALL_PATH, HEZEKIAH_WALL_PATH[0]] as Array<[number, number]>;
    expect(interior.filter((s) => !isPointInsidePolygon(s.x, s.z, poly))).toEqual([]);
    // The stations describe the terrain that is actually rendered
    for (const s of interior) expect(w.getTerrainHeight(s.x, s.z)).toBeCloseTo(s.groundY, 5);

    // Water only ever falls, by roughly the surveyed 0.3 m
    for (let i = 1; i < w.tunnelStations.length; i += 1) {
      expect(w.tunnelStations[i].waterY).toBeLessThanOrEqual(w.tunnelStations[i - 1].waterY + 1e-3);
    }
    const drop = w.tunnelStations[0].waterY - w.tunnelStations[w.tunnelStations.length - 1].waterY;
    expect(w.tunnelStations[0].waterY).toBeCloseTo(GIHON_WATER_Y, 2);
    expect(drop).toBeGreaterThan(0.2);
    expect(drop).toBeLessThan(0.6);
    expect(w.siloamMetrics.waterY).toBeCloseTo(w.tunnelStations[w.tunnelStations.length - 1].waterY, 1);

    expect(w.stats.drawCalls).toBeLessThan(80);
    expect(w.stats.triangles).toBeLessThanOrEqual(250_000);
    w.group.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
        const u = (mat as THREE.ShaderMaterial).uniforms;
        if (u?.uSunDir) expect(u.uSunDir.value).toBe(shared.uSunDir.value);
      }
    });
    disposeObject3D(w.group);
  });

  it('draws the section only when the X-ray toggle is on', () => {
    const off = buildHezekiahWorld('standard', shared, () => false, false, false);
    expect(off.group.getObjectByName('hezekiah-tunnel-section')).toBeUndefined();
    disposeObject3D(off.group);
  });

  it('keeps the ridge correction local to this era and clear of the spring and pool', () => {
    const hez = createHezekiahHeightfield();
    const base = createJerusalemHeightfield('hezekiah').getHeight;
    for (const [x, z] of [[-300, 300], [0, 200], [95, 600], [60, 825], [-120, 700]]) expect(hez(x, z)).toBe(base(x, z));
    for (let a = 0; a < 12; a += 1) {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      expect(hez(GIHON_SPRING_X + c * 20, GIHON_SPRING_Z + s * 20)).toBeCloseTo(base(GIHON_SPRING_X + c * 20, GIHON_SPRING_Z + s * 20), 6);
      expect(hez(HEZEKIAH_SILOAM_X + c * 22, HEZEKIAH_SILOAM_Z + s * 22)).toBeCloseTo(base(HEZEKIAH_SILOAM_X + c * 22, HEZEKIAH_SILOAM_Z + s * 22) + POOL_TERRACE_LIFT_M, 6);
    }
  });
});
