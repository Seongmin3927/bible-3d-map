import { describe, expect, it } from 'vitest';
import { createSharedUniforms, sampleGalileeWaveHeight } from '../shared/sharedShaders';
import type { SceneAtmosphereParams } from '../shared/sharedShaders';
import { TEST_DAY_ATMO, expectFullyDisposed, expectInstancingSafe, expectSharedSun } from '../shared/sceneTestKit';
import { CAPERNAUM_LANDMARKS, getCapernaumHeight, getShoreZ } from './capernaumMath';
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

  it('floors every room above its ground and founds it below the lowest corner', () => {
    const w = buildCapernaumWorld('standard', createSharedUniforms(TEST_DAY_ATMO), () => false);
    expect(w.rooms.length).toBeGreaterThan(300);
    for (const r of w.rooms) {
      for (const i of [-1, 1]) {
        for (const j of [-1, 1]) {
          const g = getCapernaumHeight(r.x + i * r.halfW, r.z + j * r.halfD);
          expect(r.baseY).toBeLessThan(g);
          expect(r.floorY).toBeGreaterThanOrEqual(g);
        }
      }
      expect(Math.hypot(r.x - CAPERNAUM_LANDMARKS.synagogue[0], r.z - CAPERNAUM_LANDMARKS.synagogue[2])).toBeGreaterThan(14);
    }
    for (const [x, y, z] of w.feet) expect(y).toBeGreaterThan(getCapernaumHeight(x, z) - 0.05);
    expect(getCapernaumHeight(0, getShoreZ(0) - 1)).toBeGreaterThan(0);
  }, 20_000);

  it.each(['standard', 'cinematic'] as const)('stays in budget, shares lighting and disposes cleanly (%s)', (quality) => {
    const shared = createSharedUniforms(TEST_DAY_ATMO);
    const w = buildCapernaumWorld(quality, shared, () => true);
    expect(w.stats.triangles).toBeLessThanOrEqual(quality === 'standard' ? 250_000 : 380_000);
    expectSharedSun(w.group, shared);
    expectInstancingSafe(w.group);
    // The boat rides the waves instead of sinking or hovering
    for (let t = 0; t < 8; t += 0.5) {
      w.onFrame?.(t, 0.5);
      const wave = sampleGalileeWaveHeight(w.boat.position.x, w.boat.position.z, t, 1);
      expect(Math.abs(w.boat.position.y - 0.3 - wave)).toBeLessThan(0.2);
    }
    expectFullyDisposed(w.group);
  }, 20_000);
});
