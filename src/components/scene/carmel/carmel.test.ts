import { describe, expect, it } from 'vitest';
import { createSharedUniforms } from '../shared/sharedShaders';
import {
  TEST_DAY_ATMO,
  expectFullyDisposed,
  expectHousesGrounded,
  expectInstancingSafe,
  expectSharedSun,
} from '../shared/sceneTestKit';
import { buildCarmelWorld } from './carmelWorld';

describe('Mount Carmel (1 Kings 18)', () => {
  const shared = createSharedUniforms(TEST_DAY_ATMO);

  it('stays inside the draw-call and triangle budgets in both modes', () => {
    for (const [quality, cap] of [['standard', 250_000], ['cinematic', 380_000]] as const) {
      for (const fire of [false, true]) {
        const w = buildCarmelWorld(quality, shared, fire);
        expect(w.stats.drawCalls).toBeLessThan(80);
        expect(w.stats.triangles).toBeLessThanOrEqual(cap);
        expectSharedSun(w.group, shared);
        expectInstancingSafe(w.group);
        expectFullyDisposed(w.group);
      }
    }
  });

  it('builds the altar the text describes, set into the ground', () => {
    const w = buildCarmelWorld('standard', shared, false);
    expect(w.altar.stones).toBe(12);
    expect(w.altar.moundBottomY).toBeLessThan(w.altar.groundMin);
    expect(w.altar.trenchBottomY).toBeGreaterThan(w.altar.groundMax);
    // Water lies inside the trench: above its floor, below its rim
    expect(w.altar.waterY).toBeGreaterThan(w.altar.trenchBottomY);
    expect(w.altar.waterY).toBeLessThan(w.altar.trenchRimY);
    expect(w.crowd.israel).toBeGreaterThan(w.crowd.prophets);
    const floating = w.feet.filter(([x, y, z]) => Math.abs(y - w.getTerrainHeight(x, z)) > 0.01);
    expect(floating).toEqual([]);
    expectHousesGrounded(w.houses, w.getTerrainHeight);
  });

  it('drops the fire from the sky only when asked, from any start time', () => {
    const calm = buildCarmelWorld('standard', shared, false);
    expect(calm.eventLight).toBeNull();
    const fire = buildCarmelWorld('cinematic', shared, true);
    const light = fire.eventLight;
    expect(light).toBeTruthy();
    fire.onFrame?.(10.0, 0.016);
    fire.onFrame?.(10.5, 0.016);
    const falling = light!.position[1];
    fire.onFrame?.(11.8, 0.016);
    expect(falling).toBeGreaterThan(light!.position[1] + 40);
    expect(light!.intensity).toBeGreaterThan(0.5);
  });
});
