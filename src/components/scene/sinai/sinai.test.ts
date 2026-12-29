import { describe, expect, it } from 'vitest';
import { createSharedUniforms } from '../shared/sharedShaders';
import type { SceneAtmosphereParams } from '../shared/sharedShaders';
import { buildSinaiWorld } from './sinaiWorld';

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

describe('Wave 2b: Mount Sinai & Tabernacle', () => {
  it('builds closed/cutaway and cloud/fire modes strictly under 80 draw calls', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const std = buildSinaiWorld('standard', shared, { cutawayRoof: false, firePillar: false });
    const openFire = buildSinaiWorld('cinematic', shared, { cutawayRoof: true, firePillar: true });
    expect(std.stats.drawCalls).toBeLessThan(80);
    expect(openFire.stats.drawCalls).toBeLessThan(80);
    expect(openFire.eventLight?.intensity ?? 0).toBeGreaterThan(std.eventLight?.intensity ?? 0);
  });
});
