import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { HEROD_WALL_PATH, buildJerusalemWorld, type JerusalemWorld } from '../jerusalemArchitecture';
import {
  HEROD_FORECOURT,
  HEROD_MARKET,
  HEROD_PLAZA_FLOOR_LIFT_M,
  TEMPLE_MOUNT_SKEW_RAD,
  getTerrainHeight,
} from '../jerusalemMath';
import { createHerodianAshlarMaterial, createLimestoneTerrainMaterial } from '../jerusalemShaders';
import { isPointInsidePolygon, minDistToPolyline } from '../shared/sharedFortification';
import { createSharedUniforms, type SceneAtmosphereParams } from '../shared/sharedShaders';
import { HEROD_STREETS, getHerodTreeGroundY, isInsidePad } from './herodCityDetails';

const atmo: SceneAtmosphereParams = {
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
  exposure: 1,
  envIntensity: 0.75,
  altarLightIntensity: 0,
};

describe('AD 30 city details', () => {
  let world: JerusalemWorld;
  beforeAll(() => {
    world = buildJerusalemWorld('standard', atmo, createSharedUniforms(atmo), true);
  }, 60_000);

  it('keeps every plaza wall on the rotated plaza edge, on all four sides', () => {
    expect(HEROD_MARKET.rot).toBe(TEMPLE_MOUNT_SKEW_RAD);
    for (const plaza of world.urban.plazas) {
      const { pad } = plaza;
      const sides = new Set<string>();
      for (const w of plaza.walls) {
        const c = Math.cos(pad.rot);
        const s = Math.sin(pad.rot);
        const lx = (w.x - pad.x) * c - (w.z - pad.z) * s;
        const lz = (w.x - pad.x) * s + (w.z - pad.z) * c;
        const ex = pad.w * 0.5 - Math.abs(lx);
        const ez = pad.d * 0.5 - Math.abs(lz);
        expect(Math.min(Math.abs(ex), Math.abs(ez))).toBeLessThan(0.7);
        sides.add(Math.abs(ex) < 0.7 ? (lx > 0 ? 'e' : 'w') : lz > 0 ? 's' : 'n');
        expect(w.baseY).toBeLessThan(plaza.floorY);
      }
      expect([...sides].sort()).toEqual(['e', 'n', 's', 'w']);
    }
  });

  it('seats plaza trees in raised beds and leaves other trees on the terrain', () => {
    for (const plaza of world.urban.plazas) {
      expect(plaza.floorY).toBeCloseTo(plaza.pad.groundY + HEROD_PLAZA_FLOOR_LIFT_M, 6);
      expect(plaza.trees.length).toBeGreaterThan(0);
      for (const t of plaza.trees) {
        expect(isInsidePad(plaza.pad, t.x, t.z)).toBe(true);
        expect(t.groundY - plaza.floorY).toBeGreaterThan(0.3);
        expect(t.groundY - plaza.floorY).toBeLessThan(0.8);
      }
    }
    expect(getHerodTreeGroundY(-300, 600)).toBe(getTerrainHeight(-300, 600));
  });

  it('places no house on a plaza or street', () => {
    for (const h of world.placedHouses) {
      const c = Math.cos(h.rot);
      const s = Math.sin(h.rot);
      for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [0, 0]]) {
        const x = h.x + a * h.w * c + b * h.d * s;
        const z = h.z - a * h.w * s + b * h.d * c;
        expect(isInsidePad(HEROD_FORECOURT, x, z)).toBe(false);
        expect(isInsidePad(HEROD_MARKET, x, z)).toBe(false);
        expect(Math.min(...HEROD_STREETS.map((st) => minDistToPolyline(x, z, st)))).toBeGreaterThan(3.2);
      }
    }
  });

  it('gives leftover ground a use, without overlapping houses or leaving the walls', () => {
    const poly: Array<[number, number]> = [...HEROD_WALL_PATH, HEROD_WALL_PATH[0]];
    expect(new Set(world.urban.pockets.map((p) => p.use)).size).toBe(5);
    for (const p of world.urban.pockets) {
      expect(isPointInsidePolygon(p.x, p.z, poly)).toBe(true);
      const overlapping = world.placedHouses.filter(
        (h) => Math.hypot(h.x - p.x, h.z - p.z) <= Math.min(h.w, h.d) * 0.5,
      );
      expect(overlapping).toHaveLength(0);
    }
  });

  it('keeps the new shader controls neutral by default', () => {
    const shared = createSharedUniforms(atmo);
    const terrain = createLimestoneTerrainMaterial(shared);
    const ashlar = createHerodianAshlarMaterial('#ffffff', '#000000', 3, 1, shared);
    expect(terrain.uniforms.uValleyFill.value).toBe(0);
    expect(terrain.uniforms.uUrbanPale.value).toBe(0);
    expect(ashlar.uniforms.uToneVariation.value).toBe(0);
    expect(terrain.uniforms.uSunDir).toBe(shared.uSunDir);
    (terrain.uniforms.uUrbanMaskTex.value as THREE.Texture).dispose();
    terrain.dispose();
    ashlar.dispose();
  });
});
