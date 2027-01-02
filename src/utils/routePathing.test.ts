import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildSnappedLegPath,
  buildSpotlightMaskGeoJson,
  computeBearingDeg,
  computeFirstPersonCameraCenter,
  computeFirstPersonZoom,
  computeSlopeReactivePitch,
  interpolateLegTelemetry,
  lerpAngleDeg,
  offsetLngLat,
  samplePathAtProgress,
  samplePathElevationProfile,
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

  it('interpolates compass bearings across the ±180° wraparound boundary', () => {
    expect(Math.abs(lerpAngleDeg(170, -170, 0.5))).toBeCloseTo(180, 4);
    expect(Math.abs(lerpAngleDeg(-175, 175, 0.5))).toBeCloseTo(180, 4);
    expect(lerpAngleDeg(350, 10, 0.5)).toBeCloseTo(0, 4);
    expect(lerpAngleDeg(-10, 10, 0.25)).toBeCloseTo(-5, 4);
  });

  it('computes cardinal bearings and flips by ~180° when reversing a leg', () => {
    expect(computeBearingDeg([35.2, 31.7], [35.2, 32.0])).toBeCloseTo(0, 2);
    expect(computeBearingDeg([35.2, 31.7], [35.5, 31.7])).toBeCloseTo(90, 2);
    expect(Math.abs(computeBearingDeg([35.2, 32.0], [35.2, 31.7]))).toBeCloseTo(180, 2);
    expect(computeBearingDeg([35.5, 31.7], [35.2, 31.7])).toBeCloseTo(-90, 2);

    const leg: [number, number][] = [
      [35.23, 31.78],
      [35.45, 31.87],
    ];
    const fwd = samplePathAtProgress(leg, 0.5).bearingDeg;
    const rev = samplePathAtProgress([...leg].reverse(), 0.5).bearingDeg;
    const diff = Math.abs(fwd - rev);
    expect(Math.min(diff, Math.abs(360 - diff))).toBeCloseTo(180, 1);
  });

  it('clamps distance-adaptive 1st-person zoom for walk and sea legs', () => {
    const shortWalk = computeFirstPersonZoom(5, false);
    const longWalk = computeFirstPersonZoom(120, false);
    const shortSea = computeFirstPersonZoom(30, true);
    const longSea = computeFirstPersonZoom(600, true);

    expect(shortWalk).toBeLessThanOrEqual(13.4);
    expect(shortWalk).toBeGreaterThan(longWalk);
    expect(longWalk).toBeGreaterThanOrEqual(10.8);

    expect(shortSea).toBeLessThanOrEqual(10.8);
    expect(shortSea).toBeGreaterThan(longSea);
    expect(longSea).toBeGreaterThanOrEqual(8.2);
  });

  it('creates a tighter localized spotlight hole for short A→B legs', () => {
    const shortLeg: [number, number][] = [
      [35.2, 31.7],
      [35.23, 31.78],
    ];
    const defaultMask = buildSpotlightMaskGeoJson(shortLeg);
    const localizedMask = buildSpotlightMaskGeoJson(shortLeg, { localized: true });

    const defaultHole = (defaultMask.features[0].geometry as GeoJSON.Polygon).coordinates[1];
    const localHole = (localizedMask.features[0].geometry as GeoJSON.Polygon).coordinates[1];
    const cx = 35.215;
    const cy = 31.74;
    const maxRadius = (ring: number[][]) =>
      Math.max(...ring.map(([lng, lat]) => Math.hypot(lng - cx, lat - cy)));

    expect(localHole.length).toBeGreaterThan(20);
    expect(localHole[0]).toEqual(localHole[localHole.length - 1]);
    expect(maxRadius(localHole)).toBeLessThan(maxRadius(defaultHole));
  });

  it('offsets coordinates along compass bearing with latitude cos-scaling', () => {
    const start: [number, number] = [35.23, 31.78];
    const north = offsetLngLat(start, 0, 10_000);
    expect(north[0]).toBeCloseTo(start[0], 5);
    expect(north[1] - start[1]).toBeCloseTo(10_000 / 111_320, 4);

    const east = offsetLngLat(start, 90, 10_000);
    expect(east[1]).toBeCloseTo(start[1], 5);
    expect(east[0] - start[0]).toBeGreaterThan(north[1] - start[1]);
  });

  it('places 1st-person look-ahead camera center strictly ahead along bearing', () => {
    const marker: [number, number] = [35.55, 32.1];
    const targetNorth = computeFirstPersonCameraCenter(marker, 0, 12.2, 65, 800, false);
    const targetSouth = computeFirstPersonCameraCenter(marker, 180, 12.2, 65, 800, false);

    expect(targetNorth[1]).toBeGreaterThan(marker[1]);
    expect(targetNorth[0]).toBeCloseTo(marker[0], 5);
    expect(targetSouth[1]).toBeLessThan(marker[1]);
    expect(targetSouth[0]).toBeCloseTo(marker[0], 5);
  });

  it('computes leg elevation telemetry and descent slope labels for Jerusalem -> Jericho', () => {
    const leg: [number, number][] = [
      [35.235, 31.778],
      [35.35, 31.82],
      [35.45, 31.86],
    ];
    const samples = samplePathElevationProfile(leg, 750, -258, undefined, 24);
    expect(samples).toHaveLength(24);
    expect(samples[0].elevationMeters).toBe(750);
    expect(samples[samples.length - 1].elevationMeters).toBe(-258);

    const mid = interpolateLegTelemetry(samples, 0.5, false);
    expect(mid.elevationMeters).toBeLessThan(400);
    expect(mid.elevationMeters).toBeGreaterThan(100);
    expect(mid.slopePercent).toBeLessThan(-3.5);
    expect(mid.slopeLabelKo).toBe('가파른 내리막');
    expect(mid.walkedHours).toBeGreaterThan(0);
    expect(mid.totalWalkHours).toBeGreaterThan(mid.walkedHours);

    const sea = interpolateLegTelemetry(samples, 0.5, true);
    expect(sea.slopeLabelKo).toBe('해상 항해');
  });

  it('computes clamped slope-reactive 1st-person pitch for descent, flat, and ascent', () => {
    const descent = computeSlopeReactivePitch(-4.5, false);
    const flat = computeSlopeReactivePitch(0, false);
    const ascent = computeSlopeReactivePitch(4.5, false);

    expect(descent).toBeLessThan(flat);
    expect(ascent).toBeGreaterThan(flat);
    expect(computeSlopeReactivePitch(-20, false)).toBe(58);
    expect(computeSlopeReactivePitch(20, false)).toBe(68);
    expect(computeSlopeReactivePitch(-10, true)).toBe(64);
  });

  it('ships authentic AWMC Barrington Atlas road network (>= 1000 polylines, < 200 kB)', () => {
    const rawPath = join(process.cwd(), 'public', 'data', 'geography', 'awmc-roads-network.json');
    const raw = readFileSync(rawPath, 'utf8');
    expect(Buffer.byteLength(raw, 'utf8')).toBeLessThan(200 * 1024);

    const json = JSON.parse(raw) as { license: string; lines: [number, number][][] };
    expect(json.license).toBe('ODbL-1.0');
    expect(json.lines.length).toBeGreaterThanOrEqual(1000);
  });

  it('routes key biblical walk legs via AWMC spatial-grid A* in < 150ms without crossing Galilee interior', () => {
    const rawPath = join(process.cwd(), 'public', 'data', 'geography', 'awmc-roads-network.json');
    const json = JSON.parse(readFileSync(rawPath, 'utf8')) as { lines: [number, number][][] };
    const awmcRoads: AncientRoadLine[] = json.lines.map((coords, idx) => ({
      id: `awmc-${idx}`,
      coords,
    }));

    const pathLen = (coords: [number, number][]) => {
      let sum = 0;
      for (let i = 0; i < coords.length - 1; i += 1) {
        sum += scaledDist(coords[i], coords[i + 1]);
      }
      return sum;
    };

    const t0 = performance.now();
    const cases: Array<{ name: string; a: [number, number]; b: [number, number]; maxRatio: number }> = [
      { name: 'Jerusalem -> Jericho', a: [35.235, 31.778], b: [35.444, 31.871], maxRatio: 1.5 },
      { name: 'Jordan -> Capernaum', a: [35.547, 31.838], b: [35.575, 32.881], maxRatio: 1.4 },
      { name: 'Bethlehem -> Nazareth', a: [35.202, 31.705], b: [35.303, 32.702], maxRatio: 1.9 },
      { name: 'Sinai -> Beersheba', a: [33.975, 28.539], b: [34.841, 31.245], maxRatio: 1.6 },
    ];

    for (const c of cases) {
      const path = buildSnappedLegPath(c.a, c.b, 'walk', awmcRoads);
      expect(path.length, c.name).toBeGreaterThanOrEqual(4);
      const ratio = pathLen(path) / scaledDist(c.a, c.b);
      expect(ratio, c.name).toBeLessThanOrEqual(c.maxRatio);

      // Zero vertices inside open Sea of Galilee interior
      for (const [lng, lat] of path) {
        const inGalilee = lng > 35.535 && lng < 35.625 && lat > 32.725 && lat < 32.865;
        expect(inGalilee, `${c.name} crossed Galilee at ${lng},${lat}`).toBe(false);
      }
    }
    const elapsed = performance.now() - t0;
    expect(elapsed).toBeLessThan(150);
  });
});
