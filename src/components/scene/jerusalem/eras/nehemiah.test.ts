import { describe, expect, it } from 'vitest';
import { createSharedUniforms } from '../../shared/sharedShaders';
import { TEST_DAY_ATMO, expectFullyDisposed, expectHousesGrounded, expectInstancingSafe, expectSharedSun } from '../../shared/sceneTestKit';
import { NEHEMIAH_GATES, WATER_GATE_SQUARE, buildNehemiahWorld } from './nehemiahWorld';

describe('Nehemiah, BC 445', () => {
  const shared = createSharedUniforms(TEST_DAY_ATMO);

  it('names the gates of Nehemiah 3 in circuit order from the Sheep Gate', () => {
    expect(NEHEMIAH_GATES.map((g) => g.labelKo)).toEqual([
      '양문', '어문', '옛 문', '골짜기 문', '분문', '샘문', '수문', '마문', '동문', '함밉갓 문',
    ]);
  });

  it('builds standing scaffolds, half-empty lots and the square, all grounded', () => {
    const w = buildNehemiahWorld('standard', shared);
    const getH = w.getTerrainHeight;
    expect(w.fortification.resolvedGates).toHaveLength(NEHEMIAH_GATES.length);

    expect(w.worksites.centres).toHaveLength(9);
    expect(w.worksites.posts.length).toBeGreaterThan(100);
    for (const p of w.worksites.posts) {
      expect(p.bottom).toBeLessThan(getH(p.x, p.z) - 0.4);
      expect(p.top).toBeGreaterThan(getH(p.x, p.z) + 2);
    }
    for (const d of w.worksites.decks) expect(d.y).toBeGreaterThan(d.groundY + 1.4);
    // At least three sites face the opening view from the south-east
    expect(w.worksites.centres.filter((c) => c.nx > 0.9 && c.z > 220 && c.z < 400)).toHaveLength(3);

    const lived = w.placedHouses.length - w.ruinedLots.length;
    expect(w.ruinedLots.length).toBeGreaterThan(w.placedHouses.length * 0.3);
    expect(lived).toBeGreaterThan(200);
    expectHousesGrounded(w.placedHouses, getH);
    const sq = WATER_GATE_SQUARE;
    expect(w.placedHouses.filter((h) => Math.abs(h.x - sq.x) < sq.w / 2 + 3 && Math.abs(h.z - sq.z) < sq.d / 2 + 3)).toEqual([]);
    for (const [x, y, z] of w.feet) expect(y).toBeGreaterThan(getH(x, z) - 0.05);

    expect(w.stats.triangles).toBeLessThanOrEqual(250_000);
    expect(w.stats.drawCalls).toBeLessThan(80);
    expectSharedSun(w.group, shared);
    expectInstancingSafe(w.group);
    expectFullyDisposed(w.group);
  }, 20_000);
});
