import { describe, expect, it } from 'vitest';
import { createSharedUniforms } from '../shared/sharedShaders';
import type { SceneAtmosphereParams } from '../shared/sharedShaders';
import { buildJerichoWorld } from './jerichoWorld';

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

describe('Wave 3: Jericho (Tell es-Sultan)', () => {
  it('builds intact and collapsed wall states strictly under 80 draw calls', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const intact = buildJerichoWorld('standard', shared, false);
    const collapsed = buildJerichoWorld('cinematic', shared, true);
    expect(intact.stats.drawCalls).toBeLessThan(80);
    expect(collapsed.stats.drawCalls).toBeLessThan(80);
    expect(intact.eventLight).toBeNull();
    expect(collapsed.eventLight).not.toBeNull();
    collapsed.onFrame?.(1.2, 0.016);
  });
});
