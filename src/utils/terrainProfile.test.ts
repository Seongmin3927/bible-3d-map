import { describe, expect, it, vi } from 'vitest';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { getPlaceById } from '../data/places';
import {
  POPULAR_COMPARE_PAIRS,
  buildKoreaComparison,
  estimateWalkingStats,
  haversineDistanceKm,
  sampleTerrainProfile,
} from './terrainProfile';

function requirePlace(id: string) {
  const place = getPlaceById(id);
  if (!place) {
    throw new Error(`Missing test fixture place: ${id}`);
  }
  return place;
}

describe('terrainProfile utilities', () => {
  it('defines all four popular comparison presets pointing to valid places', () => {
    expect(POPULAR_COMPARE_PAIRS.map((p) => p.id)).toEqual([
      'jerusalem-jericho',
      'nazareth-bethlehem',
      'galilee-jerusalem',
      'hermon-deadsea',
    ]);

    for (const preset of POPULAR_COMPARE_PAIRS) {
      expect(getPlaceById(preset.fromId)).toBeDefined();
      expect(getPlaceById(preset.toId)).toBeDefined();
    }
  });

  it('calculates haversine distances accurately for [lng, lat] pairs', () => {
    const jerusalem = requirePlace('jerusalem');
    const jericho = requirePlace('jericho');
    const nazareth = requirePlace('nazareth');
    const bethlehem = requirePlace('bethlehem');

    const jToJericho = haversineDistanceKm(
      [jerusalem.lng, jerusalem.lat],
      [jericho.lng, jericho.lat],
    );
    expect(jToJericho).toBeGreaterThanOrEqual(20);
    expect(jToJericho).toBeLessThanOrEqual(25);

    const nToBethlehem = haversineDistanceKm(
      [nazareth.lng, nazareth.lat],
      [bethlehem.lng, bethlehem.lat],
    );
    expect(nToBethlehem).toBeGreaterThanOrEqual(108);
    expect(nToBethlehem).toBeLessThanOrEqual(120);

    const zero = haversineDistanceKm(
      [jerusalem.lng, jerusalem.lat],
      [jerusalem.lng, jerusalem.lat],
    );
    expect(zero).toBe(0);
  });

  it('estimates walking stats using detour factor and Naismith rule', () => {
    const downhill = estimateWalkingStats(20, 0, 1000);
    expect(downhill.straightKm).toBe(20);
    expect(downhill.walkKm).toBeCloseTo(25, 5);
    expect(downhill.walkHours).toBeCloseTo(25 / 4.2, 5);
    expect(downhill.walkDays).toBe(1);

    const uphill = estimateWalkingStats(20, 1200, 0);
    expect(uphill.walkHours).toBeCloseTo(25 / 4.2 + 2, 5);
    expect(uphill.walkHours).toBeGreaterThan(downhill.walkHours);
    expect(uphill.walkDays).toBeGreaterThanOrEqual(0.5);

    const shortWalk = estimateWalkingStats(1, 0, 0);
    expect(shortWalk.walkDays).toBe(0.5);
  });

  it('builds Korean distance and Lotte World Tower elevation comparisons', () => {
    const drop = buildKoreaComparison(22.5, -1008);
    expect(drop.distanceCompare).toContain('여의도~잠실');
    expect(drop.elevationCompare).toContain('롯데월드타워(555m)');
    expect(drop.elevationCompare).toContain('1.8배');
    expect(drop.elevationCompare).toContain('하강');

    const longClimb = buildKoreaComparison(142, 960);
    expect(longClimb.distanceCompare).toContain('서울~대전');
    expect(longClimb.elevationCompare).toContain('상승');

    const crossCountry = buildKoreaComparison(330, -3244);
    expect(crossCountry.distanceCompare).toContain('서울~부산');
    expect(crossCountry.elevationCompare).toContain('백두산(2,744m)');

    expect(buildKoreaComparison(450, 200).distanceCompare).toContain('서울~제주');
    expect(buildKoreaComparison(1150, 200).distanceCompare).toContain('서울~도쿄');
    expect(buildKoreaComparison(2100, 200).distanceCompare).toContain('서울~홍콩');
  });

  it('treats all-zero DEM samples as unloaded when endpoints are away from sea level', () => {
    const jerusalem = requirePlace('jerusalem');
    const jericho = requirePlace('jericho');

    const mockMap = {
      getTerrain: vi.fn(() => ({ source: 'aws-terrain', exaggeration: 1.5 })),
      queryTerrainElevation: vi.fn(() => 0),
    } as unknown as MapLibreMap;

    const result = sampleTerrainProfile(mockMap, jerusalem, jericho, 10);
    expect(result.usedLiveTerrainCount).toBe(0);
    expect(result.points[0].elevationMeters).toBe(jerusalem.elevationMeters);
    expect(result.points[9].elevationMeters).toBe(jericho.elevationMeters);
    expect(result.points.every((p) => !p.sampledFromTerrain)).toBe(true);
  });

  it('falls back to smooth endpoint interpolation when map is null', () => {
    const jerusalem = requirePlace('jerusalem');
    const jericho = requirePlace('jericho');

    const result = sampleTerrainProfile(null, jerusalem, jericho, 28);

    expect(result.points).toHaveLength(28);
    expect(result.usedLiveTerrainCount).toBe(0);
    expect(result.points[0].elevationMeters).toBe(jerusalem.elevationMeters);
    expect(result.points[27].elevationMeters).toBe(jericho.elevationMeters);
    expect(result.elevationDiffMeters).toBe(-1008);
    expect(result.minElevationMeters).toBe(jericho.elevationMeters);
    expect(result.maxElevationMeters).toBe(jerusalem.elevationMeters);
    expect(result.gainMeters).toBe(0);
    expect(result.lossMeters).toBe(1008);
    expect(result.points.every((p) => !p.sampledFromTerrain)).toBe(true);
    expect(result.comparison.elevationCompare).toContain('롯데월드타워(555m)');
  });

  it('samples live terrain elevation and interpolates unloaded gaps safely', () => {
    const jerusalem = requirePlace('jerusalem');
    const jericho = requirePlace('jericho');

    let callIndex = 0;
    const mockMap = {
      getTerrain: vi.fn(() => ({ source: 'aws-terrain', exaggeration: 1.5 })),
      queryTerrainElevation: vi.fn((coords) => {
        expect(coords).toHaveLength(2);
        callIndex += 1;
        // Return null for a gap, throw once, and return exaggerated live values otherwise.
        if (callIndex === 2) return null;
        if (callIndex === 4) throw new Error('tile not loaded');
        return callIndex === 3 ? 900 : 150 * (callIndex % 5);
      }),
    } as unknown as MapLibreMap;

    const result = sampleTerrainProfile(mockMap, jerusalem, jericho, 6);

    expect(result.points).toHaveLength(6);
    expect(result.usedLiveTerrainCount).toBe(4);
    expect(result.points[1].sampledFromTerrain).toBe(false);
    expect(result.points[3].sampledFromTerrain).toBe(false);
    expect(result.points[2].sampledFromTerrain).toBe(true);
    // Exaggerated 900m / 1.5 = 600m true elevation.
    expect(result.points[2].elevationMeters).toBe(600);
    // Interpolated gap between index 0 (150 / 1.5 = 100) and index 2 (600) should equal 350.
    expect(result.points[1].elevationMeters).toBe(350);
    expect(result.minElevationMeters).toBeLessThanOrEqual(result.maxElevationMeters);
    expect(result.gainMeters + result.lossMeters).toBeGreaterThan(0);
  });
});
