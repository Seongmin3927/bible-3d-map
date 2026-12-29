import { describe, expect, it } from 'vitest';
import { getTerrainHeight } from './jerusalemMath';

/**
 * Golden AD 30 heightfield snapshot captured at commit 562ced6 (pre-Wave 1a).
 * Ensures pure structural refactors (createHeightfield factory) preserve exact heights.
 * Update intentionally ONLY in the dedicated Kidron Valley西 shift commit.
 */
const AD30_GOLDEN_SAMPLES: ReadonlyArray<[number, number, number]> = [
  [-600, -600, 146.02995653],
  [-600, -300, 141.17283814],
  [-600, 0, 176.26397983],
  [-600, 300, 147.24660642],
  [-600, 600, 112.15413513],
  [-600, 900, 31.73011268],
  [-300, -600, 142.87050766],
  [-300, -300, 145.85943384],
  [-300, 0, 157.95442675],
  [-300, 300, 136.9896056],
  [-300, 600, 98.08733048],
  [-300, 900, 6.90855064],
  [0, -600, 136.90016227],
  [0, -300, 130.97050826],
  [0, 0, 142.93775358],
  [0, 300, 116.05079859],
  [0, 600, 88.09852485],
  [0, 900, 17.84937839],
  [300, -600, 50.67150952],
  [300, -300, 37.69678399],
  [300, 0, 34.60840004],
  [300, 300, 25.07184354],
  [300, 600, 7.31869462],
  [300, 900, 6],
  [600, -600, 218.4246223],
  [600, -300, 193.392448],
  [600, 0, 191.77966433],
  [600, 300, 179.5211045],
  [600, 600, 141.61380903],
  [600, 900, 105.41396304],
];

describe('AD 30 Jerusalem golden heightfield baseline', () => {
  it('matches all 30 golden samples within 1e-7m', () => {
    for (const [x, z, expected] of AD30_GOLDEN_SAMPLES) {
      expect(
        getTerrainHeight(x, z),
        `height mismatch at (${x}, ${z})`,
      ).toBeCloseTo(expected, 7);
    }
  });
});
