import { describe, expect, it } from 'vitest';
import { createJerusalemHeightfield } from '../../jerusalemMath';
import { createSharedUniforms } from '../../shared/sharedShaders';
import { TEST_DAY_ATMO, expectFullyDisposed, expectHousesGrounded, expectInstancingSafe, expectSharedSun } from '../../shared/sceneTestKit';
import { PALACE_TERRACE, THRESHING_FLOOR, createDavidHeightfield } from './davidSite';
import { DAVID_WALL_PATH, buildDavidWorld } from './davidWorld';

describe('David, about BC 1000', () => {
  const shared = createSharedUniforms(TEST_DAY_ATMO);
  const getH = createDavidHeightfield();

  it('changes the shared ridge only at the palace terrace and the threshing floor', () => {
    const base = createJerusalemHeightfield('david').getHeight;
    for (let x = -600; x <= 600; x += 40) {
      for (let z = -600; z <= 800; z += 40) {
        const nearPalace = Math.abs(x - PALACE_TERRACE.x) < 43 && Math.abs(z - PALACE_TERRACE.z) < 39;
        const nearFloor = Math.hypot(x - THRESHING_FLOOR.x, z - THRESHING_FLOOR.z) < 25;
        if (!nearPalace && !nearFloor) expect(getH(x, z)).toBe(base(x, z));
      }
    }
  });

  it('keeps the floor level, outside the walls, with no temple or western hill', () => {
    const y = getH(THRESHING_FLOOR.x, THRESHING_FLOOR.z);
    for (let a = 0; a < 6.28; a += 0.5) {
      expect(getH(THRESHING_FLOOR.x + Math.cos(a) * 11, THRESHING_FLOOR.z + Math.sin(a) * 11)).toBeCloseTo(y, 2);
    }
    expect(Math.min(...DAVID_WALL_PATH.map(([, z]) => z))).toBeGreaterThan(200);
    expect(Math.min(...DAVID_WALL_PATH.map(([x]) => x))).toBeGreaterThan(-80);
  });

  it('stands the palace on a low podium and grounds every house and figure', () => {
    const w = buildDavidWorld('standard', shared);
    const { minCornerY, baseBottomY } = w.palaceBounds;
    expect(baseBottomY).toBeLessThan(minCornerY);
    // The podium used to be a 22 m tower on the slope
    expect(PALACE_TERRACE.y + 1.7 - minCornerY).toBeLessThan(3);
    expect(w.palaceStairMetrics.maxRiseM).toBeLessThanOrEqual(0.3);
    expect(w.placedHouses.length).toBeGreaterThan(170);
    expectHousesGrounded(w.placedHouses, getH);
    for (const [x, y, z] of w.feet) expect(y).toBeGreaterThan(getH(x, z) - 0.05);
    expect(w.stats.triangles).toBeLessThanOrEqual(250_000);
    expectSharedSun(w.group, shared);
    expectInstancingSafe(w.group);
    expectFullyDisposed(w.group);
  }, 20_000);
});
