import { describe, expect, it } from 'vitest';
import {
  TEST_DAY_ATMO,
  expectFullyDisposed,
  expectHousesGrounded,
  expectInstancingSafe,
  expectSharedSun,
} from '../shared/sceneTestKit';
import { createSharedUniforms } from '../shared/sharedShaders';
import { EPHESUS_LANDMARKS, EPHESUS_THEATRE, getEphesusHeight } from './ephesusMath';
import { buildEphesusWorld } from './ephesusWorld';

describe('Ephesus, about AD 55', () => {
  const shared = createSharedUniforms(TEST_DAY_ATMO);

  it.each([
    ['standard', false, 250_000], ['standard', true, 250_000], ['cinematic', false, 380_000], ['cinematic', true, 380_000],
  ] as const)('%s (riot %s) stays in budget and releases everything', (quality, riot, cap) => {
    const w = buildEphesusWorld(quality, shared, () => riot);
    expect(w.stats.drawCalls).toBeLessThan(80);
    expect(w.stats.triangles).toBeLessThanOrEqual(cap);
    if (riot) expect(w.eventLight).not.toBeNull();
    else expect(w.eventLight).toBeNull();
    expectSharedSun(w.group, shared);
    expectInstancingSafe(w.group);
    expectFullyDisposed(w.group);
  }, 20_000);

  it('cuts the theatre into the hill and runs the street level down to the quay', () => {
    const t = EPHESUS_THEATRE;
    // Seats rise toward the hill (east); natural ground behind the top row is at least as high
    expect(getEphesusHeight(t.x + t.rOut + 8, t.z)).toBeGreaterThan(t.y + t.rise * 0.8);
    for (let x = -176; x <= 52; x += 6) expect(Math.abs(getEphesusHeight(x, 0) - 3)).toBeLessThan(1.5);
    expect(getEphesusHeight(-240, 0)).toBeLessThan(-6);
    const { artemis, theater, upperAgora, agora } = EPHESUS_LANDMARKS;
    expect(artemis[2]).toBeLessThan(theater[2]);
    expect(artemis[0]).toBeGreaterThan(theater[0]);
    expect(upperAgora[1]).toBeGreaterThan(agora[1] + 25);
  });

  it('has the buildings of the date, grounded, and nothing later', () => {
    const w = buildEphesusWorld('standard', shared, () => false);
    const names = w.buildings.map((b) => b.name);
    for (const n of ['great-theatre', 'artemision', 'agora-west-stoa', 'basilica-stoa', 'prytaneion', 'hall-of-tyrannus']) expect(names).toContain(n);
    expect(names.join(' ')).not.toMatch(/celsus|domitian|hadrian|bath|arcadi/i);
    for (const b of w.buildings) {
      expect(b.foundationY, b.name).toBeLessThan(b.groundMin);
      if (b.name !== 'great-theatre') expect(b.floorY, b.name).toBeGreaterThan(b.groundMax);
      if (b.name !== 'great-theatre') expect(b.groundMax - b.groundMin, b.name).toBeLessThan(6);
    }
    const a = w.buildings[names.indexOf('artemision')];
    expect(a.l).toBeGreaterThan(100);
    expect(w.houses.length).toBeGreaterThan(280);
    expectHousesGrounded(w.houses, w.getTerrainHeight);
    for (const r of w.cityWall) expect(r.bottom).toBeLessThan(getEphesusHeight(r.x, r.z));
  });

  it('seats the crowd of Acts 19 in the theatre only when asked', () => {
    const t = EPHESUS_THEATRE;
    const inTheatre = (riot: boolean) =>
      buildEphesusWorld('standard', shared, () => riot).feet.filter(([x, , z]) => Math.hypot(x - t.x, z - t.z) < t.rOut);
    expect(inTheatre(false).length).toBeLessThan(30);
    const crowd = inTheatre(true);
    expect(crowd.length).toBeGreaterThan(400);
    for (const [, y] of crowd) expect(y).toBeGreaterThanOrEqual(t.y);
  });
});
