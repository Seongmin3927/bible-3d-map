export type LngLat = [number, number];
export type TravelSpeed = 0.5 | 1 | 2;
export type JourneyViewMode = 'satellite' | 'focus' | 'first-person';

export interface LegElevationSample {
  progress: number;
  distanceKm: number;
  elevationMeters: number;
}

export interface LegTelemetrySnapshot {
  elevationMeters: number;
  distanceKm: number;
  totalKm: number;
  slopePercent: number;
  slopeLabelKo: string;
  walkedHours: number;
  totalWalkHours: number;
}

/** Wraps any angle in degrees into (-180, 180]. */
export function normalizeAngleDeg(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return a;
}

/** Shortest-arc interpolation between two compass bearings across ±180°. */
export function lerpAngleDeg(fromDeg: number, toDeg: number, alpha: number): number {
  const t = Math.max(0, Math.min(1, alpha));
  const delta = normalizeAngleDeg(toDeg - fromDeg);
  return normalizeAngleDeg(fromDeg + delta * t);
}

/** Latitude cos-corrected compass bearing in degrees (0=N, 90=E, 180=S, -90=W). */
export function computeBearingDeg(from: LngLat, to: LngLat): number {
  const midLatRad = (((from[1] + to[1]) * 0.5) * Math.PI) / 180;
  const dx = (to[0] - from[0]) * Math.max(0.25, Math.cos(midLatRad));
  const dy = to[1] - from[1];
  if (Math.hypot(dx, dy) < 1e-10) return 0;
  return normalizeAngleDeg((Math.atan2(dx, dy) * 180) / Math.PI);
}

/** Distance-adaptive low-altitude hover zoom for 1st-person drone tracking. */
export function computeFirstPersonZoom(legKm: number, isSea: boolean): number {
  if (isSea) {
    return Math.max(8.2, Math.min(10.8, 10.9 - Math.log10(Math.max(1, legKm / 40)) * 1.35));
  }
  return Math.max(10.8, Math.min(13.4, 13.5 - Math.log10(Math.max(1, legKm / 14)) * 1.45));
}

/** Offsets a [lng, lat] coordinate along compass bearingDeg (0=N, 90=E) by distanceMeters. */
export function offsetLngLat(point: LngLat, bearingDeg: number, distanceMeters: number): LngLat {
  const rad = (bearingDeg * Math.PI) / 180;
  const latRad = (point[1] * Math.PI) / 180;
  const northMeters = Math.cos(rad) * distanceMeters;
  const eastMeters = Math.sin(rad) * distanceMeters;
  const dLat = northMeters / 111_320;
  const dLng = eastMeters / (111_320 * Math.max(0.25, Math.cos(latRad)));
  return [
    Math.max(-179.9, Math.min(179.9, point[0] + dLng)),
    Math.max(-85, Math.min(85, point[1] + dLat)),
  ];
}

/**
 * Computes a geographic look-ahead camera target so the circular traveler marker
 * rests cleanly in the bottom ~1/3 of the viewport with ZERO padding.top distortion.
 */
export function computeFirstPersonCameraCenter(
  markerPoint: LngLat,
  bearingDeg: number,
  zoom: number,
  pitchDeg: number,
  viewHeightPx: number,
  isMobile: boolean,
): LngLat {
  const latRad = (markerPoint[1] * Math.PI) / 180;
  const pitchRad = (pitchDeg * Math.PI) / 180;
  const metersPerPx =
    (40_075_016.686 * Math.max(0.25, Math.cos(latRad))) / (512 * Math.pow(2, zoom));
  const screenFrac = isMobile ? 0.12 : 0.16;
  const aheadMeters =
    (screenFrac * Math.max(400, viewHeightPx) * metersPerPx) /
    Math.max(0.3, Math.cos(pitchRad));
  return offsetLngLat(markerPoint, bearingDeg, aheadMeters);
}

/**
 * Samples an elevation profile along a snapped leg polyline (`A → B`).
 * Uses live DEM `queryElev(lng, lat)` when available and guards unloaded flat-0m tiles.
 */
export function samplePathElevationProfile(
  coords: readonly LngLat[],
  fromElev: number,
  toElev: number,
  queryElev?: (lng: number, lat: number) => number | null,
  sampleCount = 32,
): LegElevationSample[] {
  if (coords.length === 0) return [];
  const count = Math.max(2, Math.floor(sampleCount));
  if (coords.length === 1) {
    return [
      { progress: 0, distanceKm: 0, elevationMeters: Math.round(fromElev) },
      { progress: 1, distanceKm: 0, elevationMeters: Math.round(toElev) },
    ];
  }

  let totalKm = 0;
  for (let i = 0; i < coords.length - 1; i += 1) {
    totalKm += approxDistanceKm(coords[i], coords[i + 1]);
  }

  const raw: Array<{ progress: number; distanceKm: number; elev: number | null }> = [];
  const validIndices: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const progress = i / (count - 1);
    const { point } = samplePathAtProgress(coords, progress);
    let elev: number | null = null;
    if (queryElev) {
      try {
        const val = queryElev(point[0], point[1]);
        if (typeof val === 'number' && Number.isFinite(val)) {
          elev = val;
        }
      } catch {
        elev = null;
      }
    }
    if (elev !== null) validIndices.push(i);
    raw.push({ progress, distanceKm: totalKm * progress, elev });
  }

  // Guard unloaded DEM tiles returning flat 0m for non-sea-level legs
  let effectiveValid = validIndices;
  if (
    validIndices.length > 0 &&
    Math.max(Math.abs(fromElev), Math.abs(toElev)) > 30 &&
    validIndices.every((idx) => Math.abs(raw[idx].elev ?? 0) < 0.01)
  ) {
    effectiveValid = [];
    for (const idx of validIndices) raw[idx].elev = null;
  }

  const resolved = new Array<number>(count);
  if (effectiveValid.length === 0) {
    for (let i = 0; i < count; i += 1) {
      resolved[i] = fromElev + (toElev - fromElev) * raw[i].progress;
    }
  } else {
    for (const idx of effectiveValid) {
      resolved[idx] = raw[idx].elev as number;
    }
    const first = effectiveValid[0];
    if (first > 0) {
      const endE = resolved[first];
      for (let i = 0; i < first; i += 1) {
        resolved[i] = fromElev + (endE - fromElev) * (i / first);
      }
    }
    for (let v = 0; v < effectiveValid.length - 1; v += 1) {
      const l = effectiveValid[v];
      const r = effectiveValid[v + 1];
      const span = r - l;
      for (let i = l + 1; i < r; i += 1) {
        resolved[i] = resolved[l] + (resolved[r] - resolved[l]) * ((i - l) / span);
      }
    }
    const last = effectiveValid[effectiveValid.length - 1];
    if (last < count - 1) {
      const startE = resolved[last];
      const span = count - 1 - last;
      for (let i = last + 1; i < count; i += 1) {
        resolved[i] = startE + (toElev - startE) * ((i - last) / span);
      }
    }
    // Pin endpoints smoothly toward verified place reference elevations
    resolved[0] = fromElev;
    resolved[count - 1] = toElev;
  }

  return raw.map((item, i) => ({
    progress: item.progress,
    distanceKm: item.distanceKm,
    elevationMeters: Math.round(resolved[i]),
  }));
}

function getSlopeLabelKo(slopePercent: number, isSea: boolean): string {
  if (isSea) return '해상 항해';
  if (slopePercent <= -3.5) return '가파른 내리막';
  if (slopePercent <= -1.2) return '완만한 내리막';
  if (slopePercent >= 3.5) return '가파른 오르막';
  if (slopePercent >= 1.2) return '완만한 오르막';
  return '완만한 평지';
}

/**
 * Interpolates live elevation, local slope grade, and Naismith walking/sailing hours
 * at normalized leg progress (`0..1` along `A → B`).
 */
export function interpolateLegTelemetry(
  samples: readonly LegElevationSample[],
  progress: number,
  isSea: boolean,
): LegTelemetrySnapshot {
  if (samples.length < 2) {
    return {
      elevationMeters: samples[0]?.elevationMeters ?? 0,
      distanceKm: 0,
      totalKm: 0,
      slopePercent: 0,
      slopeLabelKo: getSlopeLabelKo(0, isSea),
      walkedHours: 0,
      totalWalkHours: 0,
    };
  }

  const t = Math.max(0, Math.min(1, progress));
  const totalKm = samples[samples.length - 1].distanceKm;

  // Cumulative ancient travel hours (walk: 4.2km/h * 1.25 detour + +600m/h gain; sea: 120km/day ~ 5km/h)
  let totalGainM = 0;
  let gainUpToT = 0;
  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1];
    const cur = samples[i];
    const dg = Math.max(0, cur.elevationMeters - prev.elevationMeters);
    totalGainM += dg;
    if (cur.progress <= t) {
      gainUpToT += dg;
    } else if (prev.progress < t) {
      const frac = (t - prev.progress) / Math.max(1e-6, cur.progress - prev.progress);
      gainUpToT += dg * frac;
    }
  }

  const computeHours = (km: number, gainM: number) =>
    isSea ? km / 5.0 : (km * 1.25) / 4.2 + gainM / 600;

  const evalElev = (p: number): number => {
    const cp = Math.max(0, Math.min(1, p));
    const exact = cp * (samples.length - 1);
    const idx = Math.min(samples.length - 2, Math.floor(exact));
    const frac = exact - idx;
    return (
      samples[idx].elevationMeters +
      (samples[idx + 1].elevationMeters - samples[idx].elevationMeters) * frac
    );
  };

  const elevationMeters = Math.round(evalElev(t));
  const distanceKm = totalKm * t;

  // Local grade over a ±0.04 progress window (~smooth, free of single-tile spikes)
  const w = 0.04;
  const pA = Math.max(0, t - w);
  const pB = Math.min(1, t + w);
  const dKm = Math.max(0.05, totalKm * (pB - pA));
  const dElev = evalElev(pB) - evalElev(pA);
  const slopePercent = isSea ? 0 : Math.max(-25, Math.min(25, (dElev / (dKm * 1000)) * 100));

  return {
    elevationMeters,
    distanceKm,
    totalKm,
    slopePercent,
    slopeLabelKo: getSlopeLabelKo(slopePercent, isSea),
    walkedHours: computeHours(distanceKm, gainUpToT),
    totalWalkHours: computeHours(totalKm, totalGainM),
  };
}

/**
 * Slope-reactive 1st-person drone pitch (`58°..68°`):
 * tilts downward into valleys on descent and lifts upward on ascent.
 */
export function computeSlopeReactivePitch(slopePercent: number, isSea: boolean): number {
  if (isSea) return 64;
  return Math.max(58, Math.min(68, 64 + slopePercent * 1.1));
}

export interface AncientRoadLine {
  id: string;
  coords: LngLat[];
}

interface GeoJsonRoadFeature {
  properties?: { id?: string };
  geometry?: { type?: string; coordinates?: unknown };
}

interface GeoJsonFeatureCollection {
  features?: GeoJsonRoadFeature[];
}

let cachedRoadsPromise: Promise<AncientRoadLine[]> | null = null;
let cachedRoadsSync: AncientRoadLine[] | null = null;

function isValidLngLat(raw: unknown): raw is LngLat {
  return (
    Array.isArray(raw) &&
    raw.length >= 2 &&
    typeof raw[0] === 'number' &&
    typeof raw[1] === 'number' &&
    Number.isFinite(raw[0]) &&
    Number.isFinite(raw[1])
  );
}

/**
 * Fetches and caches `/data/geography/ancient-roads.geojson` once per session.
 */
export function loadAncientRoads(): Promise<AncientRoadLine[]> {
  if (cachedRoadsSync) return Promise.resolve(cachedRoadsSync);
  if (cachedRoadsPromise) return cachedRoadsPromise;
  if (typeof fetch !== 'function') return Promise.resolve([]);

  cachedRoadsPromise = fetch('/data/geography/ancient-roads.geojson')
    .then(async (res) => {
      if (!res.ok) return [];
      const data = (await res.json()) as GeoJsonFeatureCollection;
      const roads: AncientRoadLine[] = [];
      for (const feat of data.features ?? []) {
        if (feat.geometry?.type !== 'LineString' || !Array.isArray(feat.geometry.coordinates)) {
          continue;
        }
        const coords = feat.geometry.coordinates
          .filter(isValidLngLat)
          .map((c) => [c[0], c[1]] as LngLat);
        if (coords.length >= 2) {
          roads.push({
            id: feat.properties?.id ?? `road-${roads.length}`,
            coords,
          });
        }
      }
      cachedRoadsSync = roads;
      return roads;
    })
    .catch(() => {
      cachedRoadsPromise = null;
      return [];
    });

  return cachedRoadsPromise;
}

/** Approximate degree distance corrected for latitude cos-scaling. */
export function scaledDist(a: LngLat, b: LngLat): number {
  const midLatRad = (((a[1] + b[1]) * 0.5) * Math.PI) / 180;
  const dx = (b[0] - a[0]) * Math.max(0.25, Math.cos(midLatRad));
  const dy = b[1] - a[1];
  return Math.hypot(dx, dy);
}

/** Approximate great-circle distance in km (used for travel duration tuning). */
export function approxDistanceKm(a: LngLat, b: LngLat): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * sinDLng * sinDLng;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

function buildQuadraticArc(from: LngLat, to: LngLat, archFactor: number, maxOffset: number, steps: number): LngLat[] {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-5) return [from, to];

  const offset = Math.min(maxOffset, len * archFactor);
  // Perpendicular normal
  const nx = -dy / len;
  const ny = dx / len;
  const ctrl: LngLat = [
    (from[0] + to[0]) * 0.5 + nx * offset,
    (from[1] + to[1]) * 0.5 + ny * offset,
  ];

  const out: LngLat[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const inv = 1 - t;
    out.push([
      inv * inv * from[0] + 2 * inv * t * ctrl[0] + t * t * to[0],
      inv * inv * from[1] + 2 * inv * t * ctrl[1] + t * t * to[1],
    ]);
  }
  return out;
}

interface RoadProjection {
  roadIdx: number;
  segIdx: number;
  t: number;
  point: LngLat;
  dist: number;
}

function projectOntoRoads(target: LngLat, roads: readonly AncientRoadLine[]): RoadProjection | null {
  let best: RoadProjection | null = null;
  for (let r = 0; r < roads.length; r += 1) {
    const coords = roads[r].coords;
    for (let s = 0; s < coords.length - 1; s += 1) {
      const a = coords[s];
      const b = coords[s + 1];
      const midLatRad = (((a[1] + b[1]) * 0.5) * Math.PI) / 180;
      const cosLat = Math.max(0.25, Math.cos(midLatRad));
      const abx = (b[0] - a[0]) * cosLat;
      const aby = b[1] - a[1];
      const lenSq = abx * abx + aby * aby;
      let t = 0;
      if (lenSq > 1e-12) {
        const apx = (target[0] - a[0]) * cosLat;
        const apy = target[1] - a[1];
        t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / lenSq));
      }
      const pt: LngLat = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const d = scaledDist(target, pt);
      if (!best || d < best.dist) {
        best = { roadIdx: r, segIdx: s, t, point: pt, dist: d };
      }
    }
  }
  return best;
}

function chaikinSmooth(coords: readonly LngLat[]): LngLat[] {
  if (coords.length < 3) return [...coords];
  const out: LngLat[] = [coords[0]];
  for (let i = 0; i < coords.length - 1; i += 1) {
    const a = coords[i];
    const b = coords[i + 1];
    out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
    out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
  }
  out.push(coords[coords.length - 1]);
  return out;
}

function computePathLength(coords: readonly LngLat[]): number {
  let total = 0;
  for (let i = 0; i < coords.length - 1; i += 1) {
    total += scaledDist(coords[i], coords[i + 1]);
  }
  return total;
}

/**
 * Builds an ancient-road-snapped path for `'walk'` legs (Dijkstra over road network +
 * light smoothing + detour guard) or a smooth maritime arc for `'sea'` legs.
 */
export function buildSnappedLegPath(
  from: LngLat,
  to: LngLat,
  travelMode: 'walk' | 'sea',
  roads: readonly AncientRoadLine[],
): LngLat[] {
  const directDist = scaledDist(from, to);
  if (directDist < 1e-4) return [from, to];

  if (travelMode === 'sea') {
    return buildQuadraticArc(from, to, 0.09, 0.6, 28);
  }

  const fallback = () => buildQuadraticArc(from, to, 0.055, 0.22, 20);
  if (roads.length === 0) return fallback();

  const startProj = projectOntoRoads(from, roads);
  const endProj = projectOntoRoads(to, roads);
  const MAX_SNAP_DIST = 0.42; // ~42 km
  if (!startProj || !endProj || startProj.dist > MAX_SNAP_DIST || endProj.dist > MAX_SNAP_DIST) {
    return fallback();
  }

  // Fast path: same road segment
  if (startProj.roadIdx === endProj.roadIdx && startProj.segIdx === endProj.segIdx) {
    return [from, startProj.point, endProj.point, to];
  }

  // Build undirected graph of all road vertices + cross-road intersections within 0.18 deg
  const nodes: LngLat[] = [];
  const adj: Array<Array<{ to: number; w: number }>> = [];
  const roadNodeOffsets: number[] = [];

  const addNode = (pt: LngLat) => {
    const id = nodes.length;
    nodes.push(pt);
    adj.push([]);
    return id;
  };
  const connect = (a: number, b: number, w: number) => {
    adj[a].push({ to: b, w });
    adj[b].push({ to: a, w });
  };

  for (let r = 0; r < roads.length; r += 1) {
    roadNodeOffsets.push(nodes.length);
    const coords = roads[r].coords;
    for (let i = 0; i < coords.length; i += 1) {
      const idx = addNode(coords[i]);
      if (i > 0) {
        connect(idx - 1, idx, scaledDist(coords[i - 1], coords[i]));
      }
    }
  }

  // Connect nearby vertices across different roads (e.g. Via Maris <-> Way of the Patriarchs)
  const INTERSECT_DIST = 0.18;
  for (let r1 = 0; r1 < roads.length; r1 += 1) {
    const o1 = roadNodeOffsets[r1];
    const l1 = roads[r1].coords.length;
    for (let r2 = r1 + 1; r2 < roads.length; r2 += 1) {
      const o2 = roadNodeOffsets[r2];
      const l2 = roads[r2].coords.length;
      for (let i = 0; i < l1; i += 1) {
        for (let j = 0; j < l2; j += 1) {
          const d = scaledDist(nodes[o1 + i], nodes[o2 + j]);
          if (d <= INTERSECT_DIST) {
            connect(o1 + i, o2 + j, d);
          }
        }
      }
    }
  }

  const startNode = addNode(startProj.point);
  const startSegA = roadNodeOffsets[startProj.roadIdx] + startProj.segIdx;
  connect(startNode, startSegA, scaledDist(startProj.point, nodes[startSegA]));
  connect(startNode, startSegA + 1, scaledDist(startProj.point, nodes[startSegA + 1]));

  const endNode = addNode(endProj.point);
  const endSegA = roadNodeOffsets[endProj.roadIdx] + endProj.segIdx;
  connect(endNode, endSegA, scaledDist(endProj.point, nodes[endSegA]));
  connect(endNode, endSegA + 1, scaledDist(endProj.point, nodes[endSegA + 1]));

  // Dijkstra shortest path
  const n = nodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const visited = new Uint8Array(n);
  dist[startNode] = 0;

  for (let step = 0; step < n; step += 1) {
    let u = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i += 1) {
      if (!visited[i] && dist[i] < bestD) {
        bestD = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === endNode) break;
    visited[u] = 1;
    for (const edge of adj[u]) {
      const nd = bestD + edge.w;
      if (nd < dist[edge.to]) {
        dist[edge.to] = nd;
        prev[edge.to] = u;
      }
    }
  }

  if (!Number.isFinite(dist[endNode])) {
    return fallback();
  }

  const pathNodes: LngLat[] = [];
  for (let cur = endNode; cur !== -1; cur = prev[cur]) {
    pathNodes.push(nodes[cur]);
  }
  pathNodes.reverse();

  const fullPath: LngLat[] = [from, ...pathNodes, to];
  const snappedLen = computePathLength(fullPath);

  // Reject unnatural detours (> 1.95x direct distance + small grace buffer)
  if (snappedLen > Math.max(directDist * 1.95, directDist + 0.35)) {
    return fallback();
  }

  const smoothedInterior = chaikinSmooth(pathNodes);
  return [from, ...smoothedInterior, to];
}

/**
 * Constant arc-length progress sampler (`t` in `[0, 1]`).
 */
export function samplePathAtProgress(
  coords: readonly LngLat[],
  t: number,
): { point: LngLat; partialCoords: LngLat[]; bearingDeg: number } {
  if (coords.length === 0) {
    return { point: [0, 0], partialCoords: [], bearingDeg: 0 };
  }
  if (coords.length === 1) {
    return { point: coords[0], partialCoords: [coords[0]], bearingDeg: 0 };
  }

  const clampedT = Math.max(0, Math.min(1, t));
  const cum: number[] = [0];
  let total = 0;
  for (let i = 0; i < coords.length - 1; i += 1) {
    total += scaledDist(coords[i], coords[i + 1]);
    cum.push(total);
  }

  if (total < 1e-8) {
    return { point: coords[coords.length - 1], partialCoords: [...coords], bearingDeg: 0 };
  }

  const target = clampedT * total;
  let seg = 0;
  while (seg < coords.length - 2 && cum[seg + 1] < target) {
    seg += 1;
  }

  const segLen = cum[seg + 1] - cum[seg];
  const localT = segLen > 1e-10 ? Math.max(0, Math.min(1, (target - cum[seg]) / segLen)) : 0;
  const a = coords[seg];
  const b = coords[seg + 1];
  const point: LngLat = [
    a[0] + (b[0] - a[0]) * localT,
    a[1] + (b[1] - a[1]) * localT,
  ];
  const partialCoords: LngLat[] = [...coords.slice(0, seg + 1), point];
  const bearingDeg = computeBearingDeg(a, b);
  return { point, partialCoords, bearingDeg };
}

function cross(o: LngLat, a: LngLat, b: LngLat): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function convexHull(points: readonly LngLat[]): LngLat[] {
  const sorted = [...points].sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
  if (sorted.length <= 2) return sorted;

  const lower: LngLat[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: LngLat[] = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/**
 * Generates a guaranteed-simple world dimming polygon with a smooth clockwise oval hole
 * framing the active journey (zero self-intersection on zig-zag routes).
 */
export function buildSpotlightMaskGeoJson(
  allCoords: readonly LngLat[],
  options?: { localized?: boolean },
): GeoJSON.FeatureCollection {
  if (allCoords.length < 2) {
    return { type: 'FeatureCollection', features: [] };
  }

  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of allCoords) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  const localized = Boolean(options?.localized);
  const hull = convexHull(allCoords);
  const cx = (minLng + maxLng) * 0.5;
  const cy = (minLat + maxLat) * 0.5;
  const minSpan = localized ? 0.14 : 0.4;
  const spanLng = Math.max(minSpan, maxLng - minLng);
  const spanLat = Math.max(minSpan, maxLat - minLat);
  const margin = localized
    ? Math.max(0.12, Math.min(0.95, Math.max(spanLng, spanLat) * 0.26))
    : Math.max(0.28, Math.min(1.45, Math.max(spanLng, spanLat) * 0.24));

  // Build smooth clockwise hole around expanded convex hull radial envelope (36 samples)
  const sampleCount = 36;
  const hole: LngLat[] = [];
  const baseFloor = localized ? 0.22 : 0.28;
  for (let i = 0; i < sampleCount; i += 1) {
    // Negative angle stepping = clockwise winding (opposite of CCW outer ring)
    const theta = (-i / sampleCount) * Math.PI * 2;
    const dx = Math.cos(theta);
    const dy = Math.sin(theta);

    // Support distance of hull in direction (dx, dy)
    let maxProj = Math.hypot(spanLng, spanLat) * baseFloor;
    for (const p of hull) {
      const proj = (p[0] - cx) * dx + (p[1] - cy) * dy;
      if (proj > maxProj) maxProj = proj;
    }
    const r = maxProj + margin;
    const lng = Math.max(-178, Math.min(178, cx + dx * r * 1.12));
    const lat = Math.max(-82, Math.min(82, cy + dy * r * 0.92));
    hole.push([lng, lat]);
  }
  hole.push([hole[0][0], hole[0][1]]);

  // Large regional outer ring (avoids MapLibre globe/DEM horizon clipping artifacts at steep 3D pitch)
  const outerHalfLng = Math.max(22, spanLng * 8);
  const outerHalfLat = Math.max(16, spanLat * 8);
  const oMinLng = Math.max(-175, cx - outerHalfLng);
  const oMaxLng = Math.min(175, cx + outerHalfLng);
  const oMinLat = Math.max(-78, cy - outerHalfLat);
  const oMaxLat = Math.min(78, cy + outerHalfLat);
  const outer: LngLat[] = [
    [oMinLng, oMinLat],
    [oMaxLng, oMinLat],
    [oMaxLng, oMaxLat],
    [oMinLng, oMaxLat],
    [oMinLng, oMinLat],
  ];

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [outer, hole],
        },
      },
    ],
  };
}
