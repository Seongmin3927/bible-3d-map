import { describe, expect, it } from 'vitest';
import { createSharedUniforms } from '../shared/sharedShaders';
import type { SceneAtmosphereParams } from '../shared/sharedShaders';
import { buildCarmelWorld } from './carmelWorld';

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

describe('Wave 3: Mount Carmel', () => {
  it('builds calm and fire-from-heaven modes strictly under 80 draw calls', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const std = buildCarmelWorld('standard', shared, false);
    const fire = buildCarmelWorld('cinematic', shared, true);
    expect(std.stats.drawCalls).toBeLessThan(80);
    expect(fire.stats.drawCalls).toBeLessThan(80);
    expect(std.eventLight).toBeNull();
    expect(fire.eventLight).not.toBeNull();
    // Verify choreographed descending fireball sequence advances cleanly from descent -> impact blaze
    fire.onFrame?.(0.5, 0.016);
    const midDropY = fire.eventLight!.position[1];
    fire.onFrame?.(1.6, 0.016);
    const impactY = fire.eventLight!.position[1];
    expect(midDropY).toBeGreaterThan(impactY + 40);
  });
});
