import { describe, expect, it } from 'vitest';
import { createSharedUniforms } from '../shared/sharedShaders';
import {
  TEST_DAY_ATMO,
  expectFullyDisposed,
  expectHousesGrounded,
  expectInstancingSafe,
  expectSharedSun,
} from '../shared/sceneTestKit';
import { ATHENS_LANDMARKS, getAthensHeight } from './athensMath';
import { buildAthensWorld } from './athensWorld';

describe('Athens, about AD 50', () => {
  const shared = createSharedUniforms(TEST_DAY_ATMO);

  it.each([['standard', 250_000], ['cinematic', 380_000]] as const)('stays inside the %s budget and releases everything', (quality, cap) => {
    const w = buildAthensWorld(quality, shared, quality === 'cinematic');
    expect(w.stats.drawCalls).toBeLessThan(80);
    expect(w.stats.triangles).toBeLessThanOrEqual(cap);
    expectSharedSun(w.group, shared);
    expectInstancingSafe(w.group);
    expectFullyDisposed(w.group);
  }, 20_000);

  it('keeps north at -Z: Agora north-west of the Acropolis, theatre on its south side', () => {
    const { acropolis, agora, areopagus, kolonos } = ATHENS_LANDMARKS;
    expect(agora[0]).toBeLessThan(acropolis[0]);
    expect(agora[2]).toBeLessThan(acropolis[2]);
    expect(kolonos[0]).toBeLessThan(agora[0]);
    expect(areopagus[0]).toBeLessThan(acropolis[0]);
    expect(areopagus[2]).toBeGreaterThan(agora[2]);
    expect(acropolis[1]).toBeGreaterThan(areopagus[1] + 20);
    expect(areopagus[1]).toBeGreaterThan(agora[1] + 20);
  });

  it('has the monuments of the date, grounded, with correct orders and no later buildings', () => {
    const w = buildAthensWorld('standard', shared, false);
    const names = w.buildings.map((b) => b.name);
    for (const n of ['parthenon', 'erechtheion', 'propylaea', 'athena-nike', 'hephaisteion', 'stoa-of-attalos', 'stoa-basileios', 'theatre-of-dionysus', 'odeon-of-agrippa', 'roma-augustus']) {
      expect(names).toContain(n);
    }
    expect(names.join(' ')).not.toMatch(/hadrian|herodes|philopappos/i);
    for (const b of w.buildings) {
      expect(b.foundationY, b.name).toBeLessThan(b.groundMin);
      if (b.name !== 'theatre-of-dionysus') expect(b.floorY, b.name).toBeGreaterThan(b.groundMax);
      // No building stands on a cliff-like plinth
      expect(b.groundMax - b.groundMin, b.name).toBeLessThan(9);
    }
    const p = w.buildings[names.indexOf('parthenon')];
    expect([p.w, p.l]).toEqual([30.9, 69.5]);
    for (const r of w.rimWall) expect(r.bottom).toBeLessThan(getAthensHeight(r.x, r.z));
    expect(w.houses.length).toBeGreaterThan(450);
    expectHousesGrounded(w.houses, w.getTerrainHeight);
    const inside = w.houses.filter((h) =>
      w.buildings.some((b) => Math.hypot(b.x - h.x, b.z - h.z) < Math.min(b.w, b.l) / 2 + 3),
    );
    expect(inside.map((h) => [h.x, h.z])).toEqual([]);
    expect(w.feet.filter(([x, y, z]) => Math.abs(y - getAthensHeight(x, z)) > 0.01)).toEqual([]);
  });

  it('strengthens the speech light only when asked', () => {
    const std = buildAthensWorld('standard', shared, false);
    const spot = buildAthensWorld('standard', shared, true);
    expect(spot.eventLight?.intensity ?? 0).toBeGreaterThan(std.eventLight?.intensity ?? 0);
  });
});
