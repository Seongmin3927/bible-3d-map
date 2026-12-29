import { describe, expect, it } from 'vitest';
import { createSharedUniforms, sampleGalileeWaveHeight } from '../shared/sharedShaders';
import type { SceneAtmosphereParams } from '../shared/sharedShaders';
import { CAPERNAUM_LANDMARKS, getCapernaumHeight } from './capernaumMath';
import { CAPERNAUM_HOUSE_SPOTS, buildCapernaumWorld } from './capernaumWorld';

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
  altarLightIntensity: 0,
};

describe('Capernaum & Sea of Galilee 3D scene (Wave 2a)', () => {
  it('grounds key landmarks cleanly on the northern basalt shoreline and slopes underwater south', () => {
    expect(getCapernaumHeight(0, -35)).toBeGreaterThan(2.0);
    expect(getCapernaumHeight(42, 18)).toBeGreaterThan(2.0);
    expect(getCapernaumHeight(0, 180)).toBeLessThan(0);
    expect(CAPERNAUM_LANDMARKS.synagogue[1]).toBeGreaterThan(2.0);
  });

  it('builds both standard and cinematic worlds strictly under 80 draw calls', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const std = buildCapernaumWorld('standard', shared, () => false);
    const cin = buildCapernaumWorld('cinematic', shared, () => true);
    expect(std.stats.drawCalls).toBeLessThan(80);
    expect(cin.stats.drawCalls).toBeLessThan(80);
    expect(std.stats.triangles).toBeGreaterThan(20000);
  });

  it('increases wave amplitude significantly when Galilee storm toggle is enabled', () => {
    let maxCalm = 0;
    let maxStorm = 0;
    for (let t = 0; t < 6; t += 0.25) {
      maxCalm = Math.max(maxCalm, Math.abs(sampleGalileeWaveHeight(18, 152, t, 0)));
      maxStorm = Math.max(maxStorm, Math.abs(sampleGalileeWaveHeight(18, 152, t, 1)));
    }
    expect(maxStorm).toBeGreaterThan(maxCalm * 4);
  });

  it('prevents any tree from overlapping houses, synagogue, paralytic house, or jetty', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const treeCoords: Array<[number, number]> = [];
    buildCapernaumWorld('standard', shared, () => false, { outTreeCoords: treeCoords });
    expect(treeCoords.length).toBeGreaterThan(25);
    for (const [tx, tz] of treeCoords) {
      expect(Math.hypot(tx - CAPERNAUM_LANDMARKS.synagogue[0], tz - CAPERNAUM_LANDMARKS.synagogue[2])).toBeGreaterThanOrEqual(28);
      expect(Math.hypot(tx - CAPERNAUM_LANDMARKS.paralyticHouse[0], tz - CAPERNAUM_LANDMARKS.paralyticHouse[2])).toBeGreaterThanOrEqual(20);
      if (tz > 60) {
        expect(Math.abs(tx - CAPERNAUM_LANDMARKS.jettyHead[0])).toBeGreaterThanOrEqual(10);
      }
      for (const [hx, hz] of CAPERNAUM_HOUSE_SPOTS) {
        expect(Math.hypot(tx - hx, tz - hz)).toBeGreaterThanOrEqual(13);
      }
    }
  });
});
