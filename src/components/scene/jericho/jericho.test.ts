import { describe, expect, it } from 'vitest';
import {
  TEST_DAY_ATMO,
  expectFullyDisposed,
  expectHousesGrounded,
  expectInstancingSafe,
  expectSharedSun,
} from '../shared/sceneTestKit';
import { createSharedUniforms } from '../shared/sharedShaders';
import {
  CANALS, CREST_Y, JERICHO_LANDMARKS, LOWER_FILL_Y, NORTH_SECTOR, PLAIN_Y, SPRING, canalLevel, getJerichoHeight, tellCoords, tellPoint,
} from './jerichoMath';
import { buildJerichoWorld } from './jerichoWorld';

describe('Jericho (Tell es-Sultan)', () => {
  const shared = createSharedUniforms(TEST_DAY_ATMO);

  it.each([
    ['standard', false, 250_000], ['standard', true, 250_000], ['cinematic', false, 380_000], ['cinematic', true, 380_000],
  ] as const)('%s (fallen %s) stays in budget and releases everything', (quality, fallen, cap) => {
    const w = buildJerichoWorld(quality, shared, fallen);
    expect(w.stats.drawCalls).toBeLessThan(80);
    expect(w.stats.triangles).toBeLessThanOrEqual(cap);
    if (fallen) expect(w.eventLight).not.toBeNull();
    else expect(w.eventLight).toBeNull();
    w.onFrame?.(1.2, 0.016);
    expectSharedSun(w.group, shared);
    expectInstancingSafe(w.group);
    expectFullyDisposed(w.group);
  }, 20_000);

  it('follows the excavated section: plain, retained fill, embankment, crest', () => {
    for (const a of [0, 0.5, 2.6, Math.PI, 3.6]) {
      const h = (d: number) => getJerichoHeight(...tellPoint(a, d));
      expect(Math.abs(h(1.1) - PLAIN_Y)).toBeLessThan(0.6);
      expect(h(0.975)).toBeGreaterThan(LOWER_FILL_Y - 0.5);
      expect(h(0.74)).toBeGreaterThan(CREST_Y - 0.5);
      for (let d = 0.75; d < 0.97; d += 0.02) expect(h(d)).toBeGreaterThan(h(d + 0.02) - 0.01);
    }
  });

  it('lets the canals fall from the spring to the fields, above the ground they water', () => {
    for (const c of CANALS) {
      let prev = SPRING.level + 1e-6;
      for (const [x, z] of c) {
        const y = canalLevel(x);
        expect(y).toBeLessThanOrEqual(prev);
        if (x < 300) expect(y).toBeGreaterThan(getJerichoHeight(x, z));
        prev = y;
      }
    }
  });

  it('founds walls and houses in the ground', () => {
    const w = buildJerichoWorld('standard', shared, false);
    for (const r of w.revetment) {
      expect(r.bottom).toBeLessThan(getJerichoHeight(r.x, r.z));
      expect(r.top).toBeGreaterThan(LOWER_FILL_Y);
    }
    for (const b of w.lowerBrick) expect(b.bottom).toBeLessThanOrEqual(w.revetment[0].top);
    expect(w.houses.length).toBeGreaterThan(120);
    expectHousesGrounded(w.houses, w.getTerrainHeight);
  });

  it('drops the brick walls on collapse but keeps the northern stretch with Rahab’s house', () => {
    const up = buildJerichoWorld('standard', shared, false);
    const down = buildJerichoWorld('standard', shared, true);
    const north = (p: { x: number; z: number }) => Math.abs(tellCoords(p.x, p.z).a + Math.PI / 2) < NORTH_SECTOR + 0.05;
    expect(down.lowerBrick.length).toBeGreaterThan(5);
    expect(down.lowerBrick.every(north)).toBe(true);
    expect(up.lowerBrick.length).toBeGreaterThan(down.lowerBrick.length * 2);
    const avg = (l: typeof up.upperBrick) => l.reduce((s, p) => s + p.top - p.bottom, 0) / l.length;
    expect(avg(down.upperBrick.filter((p) => !north(p)))).toBeLessThan(avg(up.upperBrick) * 0.55);
    // The stone revetment stays: it is what the fallen brick leans against
    expect(down.revetment.length).toBe(up.revetment.length);
    const [rx, , rz] = JERICHO_LANDMARKS.rahabHouse;
    expect(north({ x: rx, z: rz })).toBe(true);
  });
});
