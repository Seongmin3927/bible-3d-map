import { describe, expect, it } from 'vitest';
import {
  buildSnappedLegPath,
  buildSpotlightMaskGeoJson,
  samplePathAtProgress,
  scaledDist,
  type AncientRoadLine,
} from './routePathing';

const SAMPLE_ROADS: AncientRoadLine[] = [
  {
    id: 'road-patriarchs',
    coords: [
      [35.3, 32.7],
      [35.28, 32.21],
      [35.29, 32.05],
      [35.22, 31.93],
      [35.23, 31.78],
      [35.21, 31.7],
      [35.11, 31.52],
      [34.84, 31.24],
    ],
  },
  {
    id: 'road-via-egnatia',
    coords: [
      [19.45, 41.32],
      [20.75, 41.12],
      [21.4, 40.82],
      [22.94, 40.64],
      [23.85, 40.82],
      [24.28, 41.01],
    ],
  },
];

describe('M28.5 routePathing', () => {
  it('snaps Jerusalem -> Hebron walk leg onto the Way of the Patriarchs', () => {
    const path = buildSnappedLegPath([35.235, 31.778], [35.108, 31.526], 'walk', SAMPLE_ROADS);
    expect(path.length).toBeGreaterThanOrEqual(4);
    expect(path[0]).toEqual([35.235, 31.778]);
    expect(path[path.length - 1]).toEqual([35.108, 31.526]);
    for (const [lng, lat] of path) {
      expect(Number.isFinite(lng) && Number.isFinite(lat)).toBe(true);
    }
  });

  it('snaps Philippi -> Thessalonica along Via Egnatia', () => {
    const path = buildSnappedLegPath([24.29, 41.01], [22.94, 40.64], 'walk', SAMPLE_ROADS);
    expect(path.length).toBeGreaterThanOrEqual(4);
    // Midpoint should stay near northern Aegean corridor around lat 40.75-41.05
    const mid = path[Math.floor(path.length / 2)];
    expect(mid[1]).toBeGreaterThan(40.6);
    expect(mid[1]).toBeLessThan(41.1);
  });

  it('creates smooth maritime arc for sea legs', () => {
    const path = buildSnappedLegPath([34.89, 32.5], [27.22, 37.95], 'sea', SAMPLE_ROADS);
    expect(path.length).toBeGreaterThanOrEqual(20);
    expect(path[0]).toEqual([34.89, 32.5]);
    expect(path[path.length - 1]).toEqual([27.22, 37.95]);
  });

  it('falls back cleanly for off-road walk legs', () => {
    const path = buildSnappedLegPath([33.97, 28.54], [34.8, 31.24], 'walk', SAMPLE_ROADS);
    expect(path.length).toBeGreaterThanOrEqual(10);
    for (const [lng, lat] of path) {
      expect(Number.isFinite(lng) && Number.isFinite(lat)).toBe(true);
    }
  });

  it('samples path at constant arc-length speed', () => {
    // Deliberately uneven vertex spacing
    const line: [number, number][] = [
      [0, 0],
      [0.1, 0],
      [0.2, 0],
      [1.0, 0],
    ];
    const s0 = samplePathAtProgress(line, 0);
    const sMid = samplePathAtProgress(line, 0.5);
    const sEnd = samplePathAtProgress(line, 1);

    expect(s0.point).toEqual([0, 0]);
    expect(sMid.point[0]).toBeCloseTo(0.5, 4);
    expect(sEnd.point).toEqual([1.0, 0]);
    expect(scaledDist(s0.point, sMid.point)).toBeCloseTo(scaledDist(sMid.point, sEnd.point), 4);
  });

  it('builds a valid 2-ring spotlight dimming mask GeoJSON', () => {
    const mask = buildSpotlightMaskGeoJson([
      [35.2, 31.7],
      [35.57, 32.88],
      [35.45, 31.87],
    ]);
    expect(mask.features).toHaveLength(1);
    const geom = mask.features[0].geometry as GeoJSON.Polygon;
    expect(geom.type).toBe('Polygon');
    expect(geom.coordinates).toHaveLength(2);
    expect(geom.coordinates[0]).toHaveLength(5);
    expect(geom.coordinates[1].length).toBeGreaterThan(20);
    // Hole closes cleanly
    const hole = geom.coordinates[1];
    expect(hole[0]).toEqual(hole[hole.length - 1]);
  });
});
