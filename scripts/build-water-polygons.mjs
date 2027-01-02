/**
 * Builds public/data/geography/water-polygons.geojson from Natural Earth (public domain):
 *   - ne_50m_ocean.geojson (full global ocean for seamless 3D globe zoom-out; Bible bbox preserves full detail)
 *   - ne_10m_lakes.geojson (natural ancient lakes ONLY inside Bible region — modern dam reservoirs excluded!)
 *
 * Usage:
 *   node scripts/build-water-polygons.mjs <path-to-ne_50m_ocean.geojson> <path-to-ne_10m_lakes.geojson>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '../public/data/geography/water-polygons.geojson');

const oceanSrc = process.argv[2];
const lakesSrc = process.argv[3];
if (!oceanSrc || !lakesSrc) {
  console.error('Usage: node scripts/build-water-polygons.mjs <ne_50m_ocean.geojson> <ne_10m_lakes.geojson>');
  process.exit(1);
}

const isBibleCore = (lng, lat) => lng >= -10 && lng <= 54 && lat >= 12 && lat <= 46;

function roundCoord(c, prec = 3) {
  const f = Math.pow(10, prec);
  return [Math.round(c[0] * f) / f, Math.round(c[1] * f) / f];
}

function pointSegDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq)) : 0;
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
}

function rdp(pts, eps) {
  if (pts.length <= 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length > 0) {
    const [s, e] = stack.pop();
    let maxD = 0;
    let idx = -1;
    for (let i = s + 1; i < e; i += 1) {
      const d = pointSegDist(pts[i], pts[s], pts[e]);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > eps && idx !== -1) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i += 1) {
    if (keep[i]) out.push(pts[i]);
  }
  return out;
}

function simplifyRing(ring, inBible, precCore = 4, precGlobal = 2) {
  const corePts = ring.some((c) => isBibleCore(c[0], c[1])) || inBible;
  // Adaptive simplification: full detail inside biblical Levant/Mediterranean, lighter outside
  const simplified = corePts ? ring : rdp(ring, 0.12);
  const prec = corePts ? precCore : precGlobal;
  const rounded = [];
  for (let i = 0; i < simplified.length; i += 1) {
    const rc = roundCoord(simplified[i], prec);
    const prev = rounded[rounded.length - 1];
    if (!prev || prev[0] !== rc[0] || prev[1] !== rc[1]) {
      rounded.push(rc);
    }
  }
  if (rounded.length < 4) return null;
  const first = rounded[0];
  const last = rounded[rounded.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    rounded.push([first[0], first[1]]);
  }
  return rounded.length >= 4 ? rounded : null;
}

// 1. Global Ocean (ne_50m_ocean) — keeps crisp Mediterranean/Red Sea/Levant coastlines + full globe coverage!
const oceanJson = JSON.parse(fs.readFileSync(oceanSrc, 'utf8'));
const oceanPolys = [];
for (const feat of oceanJson.features) {
  const polys = feat.geometry.type === 'MultiPolygon' ? feat.geometry.coordinates : [feat.geometry.coordinates];
  for (const poly of polys) {
    const outRings = [];
    for (let ri = 0; ri < poly.length; ri += 1) {
      const sr = simplifyRing(poly[ri], false, 3, 2);
      if (sr) outRings.push(sr);
    }
    if (outRings.length > 0) oceanPolys.push(outRings);
  }
}

// Merge the two modern Dead Sea basins (separated since 1978) into a single
// continuous biblical basin connected through the historical Lynch Strait
// west of the Lisan Peninsula (no self-intersection, clockwise winding).
function mergeDeadSeaPolygons(deadSeaRings) {
  if (deadSeaRings.length < 2) return deadSeaRings;
  const sorted = [...deadSeaRings].sort((a, b) => {
    const maxYa = Math.max(...a.map((c) => c[1]));
    const maxYb = Math.max(...b.map((c) => c[1]));
    return maxYb - maxYa;
  });
  const north = sorted[0].slice(0, -1); // drop closing duplicate
  const south = sorted[1].slice(0, -1);

  const findIdx = (ring, targetLng, targetLat) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < ring.length; i += 1) {
      const d = Math.hypot(ring[i][0] - targetLng, ring[i][1] - targetLat);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  // Ensure clockwise orientation (negative signed area in lng/lat)
  const signedArea = (r) => {
    let s = 0;
    for (let i = 0; i < r.length; i += 1) {
      const a = r[i];
      const b = r[(i + 1) % r.length];
      s += (b[0] - a[0]) * (b[1] + a[1]);
    }
    return s;
  };
  const nRing = signedArea(north) >= 0 ? north : [...north].reverse();
  const sRing = signedArea(south) >= 0 ? south : [...south].reverse();

  // North basin splice: east of Lynch Strait (35.442, 31.322) -> west shore (35.406, 31.345)
  const nCutEast = findIdx(nRing, 35.4422, 31.3222);
  const nCutWest = findIdx(nRing, 35.406, 31.3449);
  // Walk north ring starting at nCutWest -> north -> east -> Lisan -> nCutEast
  const northArc = [];
  for (let i = nCutWest; ; i = (i + 1) % nRing.length) {
    northArc.push(nRing[i]);
    if (i === nCutEast) break;
    if (northArc.length > nRing.length + 1) break;
  }

  // South basin splice: east side of Lynch Strait (35.421, 31.252) -> west side (35.401, 31.230)
  const sCutEast = findIdx(sRing, 35.4213, 31.2516);
  const sCutWest = findIdx(sRing, 35.4007, 31.2304);
  // Walk south ring starting at sCutEast -> south tip -> west shore -> sCutWest
  const southArc = [];
  for (let i = sCutEast; ; i = (i + 1) % sRing.length) {
    southArc.push(sRing[i]);
    if (i === sCutWest) break;
    if (southArc.length > sRing.length + 1) break;
  }

  // East & west shorelines of the historical Lynch Strait (west of Lisan Peninsula)
  const straitEast = [
    [35.4435, 31.304],
    [35.4395, 31.281],
    [35.4315, 31.262],
  ];
  const straitWest = [
    [35.394, 31.252],
    [35.3955, 31.278],
    [35.3985, 31.305],
    [35.402, 31.327],
  ];

  const merged = [...northArc, ...straitEast, ...southArc, ...straitWest];
  merged.push([merged[0][0], merged[0][1]]);
  return [merged];
}

// Historical biblical Lake Hula (drained in 1950s; present throughout OT & NT)
const LAKE_HULA_FEATURE = {
  type: 'Feature',
  properties: { kind: 'lake', name: 'Lake Hula' },
  geometry: {
    type: 'Polygon',
    coordinates: [[
      [35.605, 33.106],
      [35.622, 33.095],
      [35.627, 33.074],
      [35.623, 33.053],
      [35.612, 33.040],
      [35.598, 33.042],
      [35.588, 33.056],
      [35.584, 33.078],
      [35.591, 33.098],
      [35.605, 33.106],
    ]],
  },
};

// 2. Ancient natural lakes ONLY inside Bible world [10..54, 18..46] (exclude modern dam reservoirs!)
const lakesJson = JSON.parse(fs.readFileSync(lakesSrc, 'utf8'));
const EXCLUDE_MODERN = /nasser|assad|ataturk|keban|habbaniyah|tharthar|razazah|mingevir|qadisiyah|karakaya|tishrin|sadd|reservoir/i;
const lakeFeatures = [];
const deadSeaRings = [];
let hasHula = false;
for (const feat of lakesJson.features) {
  const props = feat.properties || {};
  const name = String(props.name || '');
  const fcla = String(props.featurecla || '');
  if (/reservoir/i.test(fcla) || EXCLUDE_MODERN.test(name)) continue;
  const sr = Number(props.scalerank ?? 99);
  const geom = feat.geometry;
  const polys = geom.type === 'MultiPolygon' ? geom.coordinates : [geom.coordinates];
  const ring0 = polys[0]?.[0];
  if (!ring0 || ring0.length < 4) continue;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of ring0) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const isMajorBiblical = /\b(Dead Sea|Sea of Galilee|Tiberias|Kinneret|Lake Hula|Lake Van|Lake Urmia|Lake Tuz|Lake Qarun|Great Bitter Lake|Lake Sevan|Lake Hammar)\b/i.test(name);
  if (!isMajorBiblical && (cx < 12 || cx > 52 || cy < 20 || cy > 44 || sr > 6)) continue;
  if (cx < 10 || cx > 55 || cy < 15 || cy > 45) continue;

  const outPolys = [];
  for (const poly of polys) {
    const outRings = [];
    for (const r of poly) {
      const cleaned = simplifyRing(r, true, 4, 3);
      if (cleaned) outRings.push(cleaned);
    }
    if (outRings.length > 0) outPolys.push(outRings);
  }
  if (outPolys.length === 0) continue;

  if (/^Dead Sea$/i.test(name)) {
    deadSeaRings.push(outPolys[0][0]);
    continue;
  }
  if (/Hula/i.test(name)) hasHula = true;

  lakeFeatures.push({
    type: 'Feature',
    properties: { kind: 'lake', name },
    geometry: outPolys.length === 1
      ? { type: 'Polygon', coordinates: outPolys[0] }
      : { type: 'MultiPolygon', coordinates: outPolys },
  });
}

if (deadSeaRings.length > 0) {
  const mergedRings = mergeDeadSeaPolygons(deadSeaRings);
  lakeFeatures.push({
    type: 'Feature',
    properties: { kind: 'lake', name: 'Dead Sea' },
    geometry: { type: 'Polygon', coordinates: mergedRings },
  });
}
if (!hasHula) {
  lakeFeatures.push(LAKE_HULA_FEATURE);
}

const outFc = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { kind: 'ocean', name: 'Global Ocean & Seas' },
      geometry: { type: 'MultiPolygon', coordinates: oceanPolys },
    },
    ...lakeFeatures,
  ],
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
const payload = JSON.stringify(outFc);
fs.writeFileSync(OUT_PATH, payload, 'utf8');
console.log(
  `[water-polygons] wrote ${OUT_PATH} | ${(payload.length / 1024).toFixed(1)} KB | oceanPolys=${oceanPolys.length} | lakes=${lakeFeatures.length} (${lakeFeatures.map((f) => f.properties.name).join(', ')})`,
);
