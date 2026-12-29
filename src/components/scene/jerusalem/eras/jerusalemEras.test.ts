import { describe, expect, it } from 'vitest';
import { createSharedUniforms } from '../../shared/sharedShaders';
import type { SceneAtmosphereParams } from '../../shared/sharedShaders';
import { GIHON_SPRING_X, GIHON_SPRING_Z, GIHON_WATER_Y } from '../../jerusalemMath';
import { BROAD_WALL_POS, buildHezekiahWorld } from './hezekiahWorld';
import { FIRST_TEMPLE_DIMENSIONS } from './solomonTemple';
import { buildSolomonWorld } from './solomonWorld';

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

describe('Wave 1b: Solomon (BC 950) & Hezekiah (BC 701) Jerusalem eras', () => {
  it('uses canonical First Temple 60x20x30 cubit proportions and 7m Broad Wall', () => {
    expect(FIRST_TEMPLE_DIMENSIONS.lengthM).toBeCloseTo(29.0, 1);
    expect(FIRST_TEMPLE_DIMENSIONS.widthM).toBeCloseTo(10.0, 1);
    expect(FIRST_TEMPLE_DIMENSIONS.heightM).toBeCloseTo(14.5, 1);
    expect(FIRST_TEMPLE_DIMENSIONS.pillarHeightM).toBeCloseTo(8.7, 1);
    expect(BROAD_WALL_POS.thicknessM).toBeCloseTo(7.0, 1);
    expect(BROAD_WALL_POS.x).toBe(-370);
    expect(BROAD_WALL_POS.z).toBe(255);
  });

  it('builds Solomon (standard & cinematic) strictly under 80 draw calls with Gihon Y=24.3', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const std = buildSolomonWorld('standard', shared);
    const cin = buildSolomonWorld('cinematic', shared);
    expect(std.stats.drawCalls).toBeLessThan(80);
    expect(cin.stats.drawCalls).toBeLessThan(80);
    expect(std.getTerrainHeight(GIHON_SPRING_X, GIHON_SPRING_Z)).toBeCloseTo(GIHON_WATER_Y, 1);
  });

  it('builds Hezekiah (standard & cinematic) strictly under 80 draw calls with Gihon Y=24.3', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const std = buildHezekiahWorld('standard', shared);
    const cin = buildHezekiahWorld('cinematic', shared, () => true);
    expect(std.stats.drawCalls).toBeLessThan(80);
    expect(cin.stats.drawCalls).toBeLessThan(80);
    expect(std.getTerrainHeight(GIHON_SPRING_X, GIHON_SPRING_Z)).toBeCloseTo(GIHON_WATER_Y, 1);
    expect(cin.eventLight).not.toBeNull();
  });
});
