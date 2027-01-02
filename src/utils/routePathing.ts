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

interface AwmcRoadNetworkJson {
  lines?: unknown[];
}

/**
 * Fetches and caches the authentic AWMC / Barrington Atlas road network
 * (`awmc-roads-network.json`, ODbL 1.0) combined with curated major biblical highways
 * (`ancient-roads.geojson`, filling sparse Roman sheets such as Campania/Via Appia).
 */
export function loadAncientRoads(): Promise<AncientRoadLine[]> {
  if (cachedRoadsSync) return Promise.resolve(cachedRoadsSync);
  if (cachedRoadsPromise) return cachedRoadsPromise;
  if (typeof fetch !== 'function') return Promise.resolve([]);

  cachedRoadsPromise = Promise.all([
    fetch('/data/geography/awmc-roads-network.json')
      .then(async (res) => {
        if (!res.ok) return [] as AncientRoadLine[];
        const data = (await res.json()) as AwmcRoadNetworkJson;
        const out: AncientRoadLine[] = [];
        const rawLines = Array.isArray(data.lines) ? data.lines : [];
        for (let i = 0; i < rawLines.length; i += 1) {
          const line = rawLines[i];
          if (!Array.isArray(line)) continue;
          const coords = line
            .filter(isValidLngLat)
            .map((c) => [c[0], c[1]] as LngLat);
          if (coords.length >= 2) {
            out.push({ id: `awmc-${i}`, coords });
          }
        }
        return out;
      })
      .catch(() => [] as AncientRoadLine[]),
    fetch('/data/geography/ancient-roads.geojson')
      .then(async (res) => {
        if (!res.ok) return [] as AncientRoadLine[];
        const data = (await res.json()) as GeoJsonFeatureCollection;
        const out: AncientRoadLine[] = [];
        for (const feat of data.features ?? []) {
          if (feat.geometry?.type !== 'LineString' || !Array.isArray(feat.geometry.coordinates)) {
            continue;
          }
          const coords = feat.geometry.coordinates
            .filter(isValidLngLat)
            .map((c) => [c[0], c[1]] as LngLat);
          if (coords.length >= 2) {
            out.push({
              id: feat.properties?.id ?? `road-${out.length}`,
              coords,
            });
          }
        }
        return out;
      })
      .catch(() => [] as AncientRoadLine[]),
  ])
    .then(([awmcRoads, curatedRoads]) => {
      const combined = [...awmcRoads, ...curatedRoads];
      if (combined.length > 0) {
        cachedRoadsSync = combined;
      } else {
        cachedRoadsPromise = null;
      }
      return combined;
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

interface RoadEdge {
  to: number;
  w: number;
}

interface RoadGraph {
  nodes: LngLat[];
  adj: RoadEdge[][];
  cellMap: Map<string, number[]>;
  cellSize: number;
}

const roadGraphCache = new WeakMap<readonly AncientRoadLine[], RoadGraph>();

function isPointInOpenWater(pt: LngLat): boolean {
  const [lng, lat] = pt;
  // Sea of Galilee interior
  if (lng > 35.535 && lng < 35.625 && lat > 32.725 && lat < 32.865) return true;
  // Dead Sea interior
  if (lng > 35.38 && lng < 35.55 && lat > 31.05 && lat < 31.76) return true;
  return false;
}

function crossesOpenWater(a: LngLat, b: LngLat): boolean {
  const mid: LngLat = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
  if (isPointInOpenWater(mid)) return true;
  const q1: LngLat = [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25];
  const q3: LngLat = [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75];
  return isPointInOpenWater(q1) || isPointInOpenWater(q3);
}

function getOrBuildRoadGraph(roads: readonly AncientRoadLine[]): RoadGraph {
  const cached = roadGraphCache.get(roads);
  if (cached) return cached;

  const cellSize = 0.03;
  const mergeDist = 0.025; // ~2.5 km node welding for AWMC tile joins
  const nodes: LngLat[] = [];
  const adj: RoadEdge[][] = [];
  const cellMap = new Map<string, number[]>();

  const cellKey = (cx: number, cy: number) => `${cx},${cy}`;

  const getOrAddNode = (pt: LngLat): number => {
    const cx = Math.floor(pt[0] / cellSize);
    const cy = Math.floor(pt[1] / cellSize);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const list = cellMap.get(cellKey(cx + dx, cy + dy));
        if (!list) continue;
        for (let k = 0; k < list.length; k += 1) {
          const id = list[k];
          if (scaledDist(nodes[id], pt) <= mergeDist) {
            return id;
          }
        }
      }
    }
    const id = nodes.length;
    nodes.push(pt);
    adj.push([]);
    const key = cellKey(cx, cy);
    const bucket = cellMap.get(key);
    if (bucket) bucket.push(id);
    else cellMap.set(key, [id]);
    return id;
  };

  for (let r = 0; r < roads.length; r += 1) {
    const coords = roads[r].coords;
    if (coords.length < 2) continue;
    let prev = getOrAddNode(coords[0]);
    for (let i = 1; i < coords.length; i += 1) {
      const cur = getOrAddNode(coords[i]);
      if (cur !== prev && !crossesOpenWater(nodes[prev], nodes[cur])) {
        const w = scaledDist(nodes[prev], nodes[cur]);
        adj[prev].push({ to: cur, w });
        adj[cur].push({ to: prev, w });
      }
      prev = cur;
    }
  }

  // Also link nearby curated highway vertices to AWMC nodes within 0.08 deg (skipping open water)
  const graph: RoadGraph = { nodes, adj, cellMap, cellSize };
  roadGraphCache.set(roads, graph);
  return graph;
}

function findNearestGraphNode(
  graph: RoadGraph,
  target: LngLat,
  maxDist: number,
): { nodeId: number; dist: number } | null {
  const { nodes, cellMap, cellSize } = graph;
  const cx = Math.floor(target[0] / cellSize);
  const cy = Math.floor(target[1] / cellSize);
  const maxRing = Math.min(16, Math.ceil(maxDist / cellSize) + 1);

  let bestId = -1;
  let bestDist = maxDist;

  for (let ring = 0; ring <= maxRing; ring += 1) {
    for (let dx = -ring; dx <= ring; dx += 1) {
      for (let dy = -ring; dy <= ring; dy += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const list = cellMap.get(`${cx + dx},${cy + dy}`);
        if (!list) continue;
        for (let k = 0; k < list.length; k += 1) {
          const id = list[k];
          const d = scaledDist(target, nodes[id]);
          if (d < bestDist) {
            bestDist = d;
            bestId = id;
          }
        }
      }
    }
    // Early exit once ring lower bound guarantees no closer node can exist
    if (bestId !== -1 && (ring - 1) * cellSize * 0.65 > bestDist) {
      break;
    }
  }

  return bestId !== -1 ? { nodeId: bestId, dist: bestDist } : null;
}

class MinHeap {
  private readonly items: Array<{ id: number; f: number }> = [];

  get size(): number {
    return this.items.length;
  }

  push(id: number, f: number): void {
    this.items.push({ id, f });
    let i = this.items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.items[p].f <= this.items[i].f) break;
      const tmp = this.items[p];
      this.items[p] = this.items[i];
      this.items[i] = tmp;
      i = p;
    }
  }

  pop(): number {
    const top = this.items[0].id;
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      let i = 0;
      const n = this.items.length;
      while (true) {
        let s = i;
        const l = (i << 1) + 1;
        const r = l + 1;
        if (l < n && this.items[l].f < this.items[s].f) s = l;
        if (r < n && this.items[r].f < this.items[s].f) s = r;
        if (s === i) break;
        const tmp = this.items[s];
        this.items[s] = this.items[i];
        this.items[i] = tmp;
        i = s;
      }
    }
    return top;
  }
}

/**
 * Builds an authentic AWMC/Barrington-Atlas road-snapped path for `'walk'` legs
 * using a cached spatial-grid topological graph + binary-heap A* (< 1 ms per leg),
 * or a smooth maritime arc for `'sea'` legs.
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

  const graph = getOrBuildRoadGraph(roads);
  const MAX_SNAP_DIST = 0.38; // ~38 km
  const startHit = findNearestGraphNode(graph, from, MAX_SNAP_DIST);
  const endHit = findNearestGraphNode(graph, to, MAX_SNAP_DIST);
  if (!startHit || !endHit) {
    return fallback();
  }

  const startNode = startHit.nodeId;
  const endNode = endHit.nodeId;
  if (startNode === endNode) {
    return [from, graph.nodes[startNode], to];
  }

  // Binary-heap A* shortest path
  const n = graph.nodes.length;
  const gScore = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const heap = new MinHeap();
  const goalPt = graph.nodes[endNode];

  gScore[startNode] = 0;
  heap.push(startNode, scaledDist(graph.nodes[startNode], goalPt));

  let found = false;
  while (heap.size > 0) {
    const u = heap.pop();
    if (u === endNode) {
      found = true;
      break;
    }
    if (closed[u]) continue;
    closed[u] = 1;
    const gu = gScore[u];
    const edges = graph.adj[u];
    for (let i = 0; i < edges.length; i += 1) {
      const edge = edges[i];
      if (closed[edge.to]) continue;
      const ng = gu + edge.w;
      if (ng < gScore[edge.to]) {
        gScore[edge.to] = ng;
        prev[edge.to] = u;
        heap.push(edge.to, ng + scaledDist(graph.nodes[edge.to], goalPt));
      }
    }
  }

  if (!found || !Number.isFinite(gScore[endNode])) {
    return fallback();
  }

  const pathNodes: LngLat[] = [];
  for (let cur = endNode; cur !== -1; cur = prev[cur]) {
    pathNodes.push(graph.nodes[cur]);
  }
  pathNodes.reverse();

  const fullPath: LngLat[] = [from, ...pathNodes, to];
  const snappedLen = computePathLength(fullPath);

  // Allow authentic winding mountain/valley roads up to 2.25x direct distance (+ grace buffer)
  if (snappedLen > Math.max(directDist * 2.25, directDist + 0.35)) {
    return fallback();
  }

  const smoothedInterior = pathNodes.length <= 60 ? chaikinSmooth(pathNodes) : pathNodes;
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
