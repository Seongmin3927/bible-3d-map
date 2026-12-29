import { describe, expect, it } from 'vitest';
import { createSharedUniforms } from '../shared/sharedShaders';
import type { SceneAtmosphereParams } from '../shared/sharedShaders';
import { buildEphesusWorld } from './ephesusWorld';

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

describe('Wave 2b: AD 55 Ephesus', () => {
  it('builds calm and riot-focus modes strictly under 80 draw calls', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const std = buildEphesusWorld('standard', shared, () => false);
    const cin = buildEphesusWorld('cinematic', shared, () => true);
    expect(std.stats.drawCalls).toBeLessThan(80);
    expect(cin.stats.drawCalls).toBeLessThan(80);
    expect(std.eventLight).toBeNull();
    expect(cin.eventLight).not.toBeNull();
  });
});
