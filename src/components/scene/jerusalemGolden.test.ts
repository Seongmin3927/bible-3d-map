import { describe, expect, it } from 'vitest';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  getKidronCenterX,
  getTerrainHeight,
} from './jerusalemMath';

/**
 * Golden AD 30 heightfield snapshot after Wave 1a-2 Kidron Valley west shift
 * (aligned through historical Gihon Spring at (80, 555), Y = 24.3 m).
 */
const AD30_GOLDEN_SAMPLES: ReadonlyArray<[number, number, number]> = [
  [-600, -600, 146.02995653],
  [-600, -300, 141.17283814],
  [-600, 0, 176.26397983],
  [-600, 300, 147.24660642],
  [-600, 600, 112.15413509],
  [-600, 900, 31.73011243],
  [-300, -600, 142.87048776],
  [-300, -300, 145.85939862],
  [-300, 0, 157.95439156],
  [-300, 300, 136.98864554],
  [-300, 600, 97.95805424],
  [-300, 900, 6.57443774],
  [0, -600, 134.93133069],
  [0, -300, 128.77548019],
  [0, 0, 142.33361135],
  [0, 300, 102.16505426],
  [0, 600, 21.76502149],
  [0, 900, 19.91265722],
  [300, -600, 64.89090469],
  [300, -300, 55.2605992],
  [300, 0, 51.80195145],
  [300, 300, 79.93138465],
  [300, 600, 93.2485161],
  [300, 900, 53.8612261],
  [600, -600, 219.2426839],
  [600, -300, 193.78588681],
  [600, 0, 192.15362872],
  [600, 300, 180.13166996],
  [600, 600, 141.94771792],
  [600, 900, 105.48874313],
];

describe('AD 30 Jerusalem heightfield (shifted Kidron + Gihon Spring)', () => {
  it('matches all 30 golden samples within 1e-7m', () => {
    for (const [x, z, expected] of AD30_GOLDEN_SAMPLES) {
      expect(
        getTerrainHeight(x, z),
        `height mismatch at (${x}, ${z})`,
      ).toBeCloseTo(expected, 7);
    }
  });

  it('aligns Kidron Valley thalweg directly through Gihon Spring at Y ~ 24.3 m', () => {
    const kidronX = getKidronCenterX(GIHON_SPRING_Z);
    expect(kidronX).toBeGreaterThanOrEqual(76);
    expect(kidronX).toBeLessThanOrEqual(85);
    const gihonY = getTerrainHeight(GIHON_SPRING_X, GIHON_SPRING_Z);
    expect(gihonY).toBeCloseTo(GIHON_WATER_Y, 1);
    // Anti-knoll gate: Kidron floor 75m south of Gihon stays smoothly graded (>= 20m, NOT clamped to 6m!)
    expect(getTerrainHeight(GIHON_SPRING_X, GIHON_SPRING_Z + 75)).toBeGreaterThanOrEqual(20.0);
  });
});
