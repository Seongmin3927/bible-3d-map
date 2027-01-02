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

const isBibleCore = (lng, lat) => lng >= 10 && lng <= 54 && lat >= 12 && lat <= 46;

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

// 2. Ancient natural lakes ONLY inside Bible world [10..54, 18..46] (exclude modern dam reservoirs!)
const lakesJson = JSON.parse(fs.readFileSync(lakesSrc, 'utf8'));
const EXCLUDE_MODERN = /nasser|assad|ataturk|keban|habbaniyah|tharthar|razazah|mingevir|qadisiyah|karakaya|tishrin|sadd|reservoir/i;
const lakeFeatures = [];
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
  lakeFeatures.push({
    type: 'Feature',
    properties: { kind: 'lake', name },
    geometry: outPolys.length === 1
      ? { type: 'Polygon', coordinates: outPolys[0] }
      : { type: 'MultiPolygon', coordinates: outPolys },
  });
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
