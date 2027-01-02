import { describe, expect, it } from 'vitest';
import { TEST_DAY_ATMO, expectFullyDisposed, expectInstancingSafe, expectSharedSun } from '../shared/sceneTestKit';
import { createSharedUniforms } from '../shared/sharedShaders';
import { SINAI_CAMP, SINAI_LANDMARKS, SINAI_PLAIN_Y, getSinaiHeight } from './sinaiMath';
import { CUBIT, TABERNACLE_CUBITS, tabernacleLayout } from './sinaiTabernacle';
import { TRIBE_CAMPS, buildSinaiWorld } from './sinaiWorld';

describe('Mount Sinai and the tabernacle', () => {
  const shared = createSharedUniforms(TEST_DAY_ATMO);
  const [cx, cz] = SINAI_CAMP;

  it('follows the measures and order of Exodus 25-30', () => {
    const t = tabernacleLayout(cx, SINAI_PLAIN_Y, cz);
    expect(t.posts).toHaveLength(60);
    const xs = t.posts.map(([x]) => x);
    const zs = t.posts.map(([, z]) => z);
    expect((Math.max(...xs) - Math.min(...xs)) / CUBIT).toBeCloseTo(100, 5);
    expect((Math.max(...zs) - Math.min(...zs)) / CUBIT).toBeCloseTo(50, 5);
    for (let i = 0; i < 60; i += 1) {
      const [ax, az] = t.posts[i];
      const [bx, bz] = t.posts[(i + 1) % 60];
      expect(Math.hypot(bx - ax, bz - az) / CUBIT).toBeCloseTo(5, 5);
    }
    expect((t.tent.east - t.tent.west) / CUBIT).toBeCloseTo(30, 5);
    expect((t.veilX - t.tent.west) / CUBIT).toBeCloseTo(TABERNACLE_CUBITS.mostHoly, 5);
    // From the east gate: altar, laver, tent; table north, lampstand south; ark behind the veil
    const order = [cx + 24, t.altar[0], t.laver[0], t.tent.east, t.lampstand[0], t.incense[0], t.veilX, t.ark[0]];
    for (let i = 1; i < order.length; i += 1) expect(order[i]).toBeLessThan(order[i - 1]);
    expect(t.table[2]).toBeLessThan(cz);
    expect(t.lampstand[2]).toBeGreaterThan(cz);
  });

  it('camps the tribes of Numbers 2 on level ground, the mountain to the south', () => {
    const w = buildSinaiWorld('standard', shared, { cutawayRoof: false, firePillar: false });
    for (const [side, tribes] of Object.entries(TRIBE_CAMPS)) {
      for (const tribe of tribes) {
        const own = w.tents.filter((t) => t.tribe === tribe);
        expect(own.length).toBeGreaterThan(12);
        for (const t of own) {
          const dx = t.x - cx;
          const dz = t.z - cz;
          if (side === 'east') expect(dx).toBeGreaterThan(60);
          if (side === 'west') expect(dx).toBeLessThan(-60);
          if (side === 'south') expect(dz).toBeGreaterThan(45);
          if (side === 'north') expect(dz).toBeLessThan(-45);
        }
      }
    }
    for (const t of w.tents) {
      const g = [[3, 2], [-3, 2], [3, -2], [-3, -2]].map(([i, j]) => getSinaiHeight(t.x + i, t.z + j));
      expect(Math.max(...g) - Math.min(...g)).toBeLessThan(0.5);
      expect(Math.abs(t.x - cx) > 26 || Math.abs(t.z - cz) > 14).toBe(true);
    }
    for (const [x, y, z] of w.feet) expect(y).toBeGreaterThan(getSinaiHeight(x, z) - 0.05);
    expect(SINAI_LANDMARKS.peak[2]).toBeGreaterThan(cz + 200);
    expect(SINAI_LANDMARKS.peak[1]).toBeGreaterThan(180);
  }, 20_000);

  it('shows no tabernacle on the day of the covenant', () => {
    const w = buildSinaiWorld('standard', shared, { cutawayRoof: false, firePillar: false, theophany: true });
    expect(w.tabernacle).toBeNull();
    let strikes = 0;
    let before = w.eventLight?.intensity ?? 0;
    for (let t = 0; t < 11; t += 0.1) {
      w.onFrame?.(t, 0.1);
      const now = w.eventLight?.intensity ?? 0;
      if (now > 2.5 && before <= 2.5) strikes += 1;
      before = now;
    }
    expect(strikes).toBe(4); // well below three flashes a second
    expectFullyDisposed(w.group);
  }, 20_000);

  it.each([
    ['standard', { cutawayRoof: false, firePillar: false }],
    ['standard', { cutawayRoof: false, firePillar: false, theophany: true }],
    ['cinematic', { cutawayRoof: true, firePillar: true }],
  ] as const)('keeps budget, lighting and disposal (%s %o)', (quality, opts) => {
    const w = buildSinaiWorld(quality, shared, opts);
    expect(w.stats.drawCalls).toBeLessThan(80);
    expect(w.stats.triangles).toBeLessThanOrEqual(quality === 'standard' ? 250_000 : 380_000);
    expect(w.eventLight?.intensity ?? 0).toBeGreaterThan(0);
    expectSharedSun(w.group, shared);
    expectInstancingSafe(w.group);
    expectFullyDisposed(w.group);
  }, 20_000);
});
