/**
 * Builds meandering real-world river & valley GeoJSON datasets:
 *   1. public/data/geography/ne-rivers.geojson (Natural Earth 1:10m, Public Domain)
 *      Full-map base hydrology across the biblical world [lng 10..52, lat 22..45],
 *      excluding modern canals (Suez, Ismailiya) and lake centerlines.
 *   2. public/data/geography/waterways.geojson
 *      Upgrades the 8 biblical rivers and 4 valleys in-place while preserving ALL
 *      existing feature properties, using Natural Earth 1:10m (Euphrates, Tigris, Nile)
 *      and OpenStreetMap river/wadi centerlines (Jordan, Yarmouk, Jabbok, Arnon, Kishon,
 *      Elah, Ayalon, Achor, Kidron).
 *
 * Usage:
 *   node scripts/build-rivers.mjs <ne_data_dir>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const NE_RIVERS_OUT = path.resolve(__dirname, '../public/data/geography/ne-rivers.geojson');
const RIVER_POLYGONS_OUT = path.resolve(__dirname, '../public/data/geography/river-polygons.geojson');
const WATERWAYS_PATH = path.resolve(__dirname, '../public/data/geography/waterways.geojson');

const neDir = process.argv[2];
if (!neDir) {
  console.error('Usage: node scripts/build-rivers.mjs <ne_data_dir>');
  process.exit(1);
}

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));

const roundCoord = (c, prec = 4) => {
  const f = Math.pow(10, prec);
  return [Math.round(c[0] * f) / f, Math.round(c[1] * f) / f];
};

function pointSegDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq)) : 0;
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
}

function rdp(pts, eps) {
  if (pts.length <= 3) return pts;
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

function cleanLine(pts, eps, prec = 4) {
  const simplified = rdp(pts, eps);
  const out = [];
  for (const c of simplified) {
    const rc = roundCoord(c, prec);
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== rc[0] || prev[1] !== rc[1]) {
      out.push(rc);
    }
  }
  return out;
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function lineLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i += 1) {
    len += dist(pts[i - 1], pts[i]);
  }
  return len;
}

/**
 * Stitches unordered LineString segments into continuous chains when endpoints
 * lie within `snapTol` degrees. Returns chains sorted longest-first.
 */
function stitchSegments(segments, snapTol = 0.01) {
  const pool = segments
    .filter((s) => Array.isArray(s) && s.length >= 2)
    .map((s) => s.map((c) => [c[0], c[1]]));
  const used = new Uint8Array(pool.length);
  const chains = [];

  for (let seed = 0; seed < pool.length; seed += 1) {
    if (used[seed]) continue;
    used[seed] = 1;
    let chain = [...pool[seed]];

    let extended = true;
    while (extended) {
      extended = false;
      const head = chain[0];
      const tail = chain[chain.length - 1];
      let bestIdx = -1;
      let bestMode = ''; // 'append' | 'append-rev' | 'prepend' | 'prepend-rev'
      let bestD = snapTol;

      for (let i = 0; i < pool.length; i += 1) {
        if (used[i]) continue;
        const seg = pool[i];
        const s0 = seg[0];
        const s1 = seg[seg.length - 1];

        const dTH = dist(tail, s0);
        if (dTH < bestD) { bestD = dTH; bestIdx = i; bestMode = 'append'; }
        const dTT = dist(tail, s1);
        if (dTT < bestD) { bestD = dTT; bestIdx = i; bestMode = 'append-rev'; }
        const dHH = dist(head, s1);
        if (dHH < bestD) { bestD = dHH; bestIdx = i; bestMode = 'prepend'; }
        const dHT = dist(head, s0);
        if (dHT < bestD) { bestD = dHT; bestIdx = i; bestMode = 'prepend-rev'; }
      }

      if (bestIdx !== -1) {
        used[bestIdx] = 1;
        const seg = pool[bestIdx];
        if (bestMode === 'append') chain.push(...seg.slice(1));
        else if (bestMode === 'append-rev') chain.push(...[...seg].reverse().slice(1));
        else if (bestMode === 'prepend') chain = [...seg.slice(0, -1), ...chain];
        else if (bestMode === 'prepend-rev') chain = [...[...seg].reverse().slice(0, -1), ...chain];
        extended = true;
      }
    }
    chains.push(chain);
  }

  chains.sort((a, b) => lineLength(b) - lineLength(a));
  return chains;
}

/**
 * Extracts OSM segments from Overpass JSON elements matching a predicate.
 */
function extractOsmSegments(elements, pred) {
  const segs = [];
  for (const el of elements) {
    if (!pred(el)) continue;
    if (el.type === 'way' && Array.isArray(el.geometry)) {
      segs.push(el.geometry.map((g) => [g.lon, g.lat]));
    } else if (el.type === 'relation' && Array.isArray(el.members)) {
      for (const m of el.members) {
        if (m.role === 'side_stream' || m.role === 'tributary') continue;
        if (Array.isArray(m.geometry)) {
          segs.push(m.geometry.map((g) => [g.lon, g.lat]));
        }
      }
    }
  }
  return segs;
}

/**
 * Clips a polyline to a bounding box [minX, minY, maxX, maxY], returning
 * contiguous sub-lines inside the box.
 */
function clipLineToBbox(pts, [minX, minY, maxX, maxY]) {
  const inside = (c) => c[0] >= minX && c[0] <= maxX && c[1] >= minY && c[1] <= maxY;
  const out = [];
  let cur = [];
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    if (inside(p)) {
      if (cur.length === 0 && i > 0 && !inside(pts[i - 1])) {
        cur.push(pts[i - 1]); // keep boundary crossing segment
      }
      cur.push(p);
    } else if (cur.length > 0) {
      cur.push(p);
      if (cur.length >= 2) out.push(cur);
      cur = [];
    }
  }
  if (cur.length >= 2) out.push(cur);
  return out;
}

// ---------------------------------------------------------------------------
// 1. Build public/data/geography/ne-rivers.geojson (full biblical world incl. Tarshish/Iberia)
// ---------------------------------------------------------------------------
const WORLD_BBOX = [-10, 22, 52, 45];
// Exclude modern canals AND coarse NE Jordan (replaced by 289-pt OSM river-jordan in waterways.geojson)
const EXCLUDE_MODERN_RIVERS = /suez|ismailiya|canal|^jordan$/i;

const neGlobal = readJson(path.join(neDir, 'ne_10m_rivers_lake_centerlines.geojson'));
const neEurope = readJson(path.join(neDir, 'ne_10m_rivers_europe.geojson'));

function getWidthClass(sr) {
  if (sr <= 3) return 1; // great rivers (Nile, Euphrates, Danube, Shatt al Arab)
  if (sr <= 6) return 2; // major regional (Tigris, Po, etc.)
  if (sr <= 8) return 3; // secondary (Tiber, Maeander, Halys, etc.)
  return 4; // tributaries & smaller streams
}

const baseFeatures = [];
const addNeRivers = (fc, maxRank, eps) => {
  for (const feat of fc.features) {
    const p = feat.properties || {};
    if (p.featurecla !== 'River') continue;
    const name = String(p.name || '');
    if (EXCLUDE_MODERN_RIVERS.test(name)) continue;
    const sr = Number(p.scalerank ?? 99);
    if (sr > maxRank) continue;
    const g = feat.geometry;
    if (!g) continue;
    const lines = g.type === 'MultiLineString' ? g.coordinates : [g.coordinates];
    const clipped = [];
    for (const line of lines) {
      for (const sub of clipLineToBbox(line, WORLD_BBOX)) {
        const cleaned = cleanLine(sub, eps, 3);
        if (cleaned.length >= 2 && lineLength(cleaned) >= 0.15) {
          clipped.push(cleaned);
        }
      }
    }
    if (clipped.length === 0) continue;
    baseFeatures.push({
      type: 'Feature',
      properties: { name, scalerank: sr, widthClass: getWidthClass(sr) },
      geometry: clipped.length === 1
        ? { type: 'LineString', coordinates: clipped[0] }
        : { type: 'MultiLineString', coordinates: clipped },
    });
  }
};

// Keep major + classic regional rivers across the entire Bible/Roman world
addNeRivers(neGlobal, 9, 0.008);
addNeRivers(neEurope, 10, 0.012);

const neRiversFc = { type: 'FeatureCollection', features: baseFeatures };
const neRiversPayload = JSON.stringify(neRiversFc);
fs.writeFileSync(NE_RIVERS_OUT, neRiversPayload, 'utf8');
console.log(
  `[build-rivers] wrote ${NE_RIVERS_OUT} | ${(neRiversPayload.length / 1024).toFixed(1)} KB | features=${baseFeatures.length}`,
);

// ---------------------------------------------------------------------------
// 2. Build upgraded meandering public/data/geography/waterways.geojson
// ---------------------------------------------------------------------------
const extractNeNamed = (namesRegex) => {
  const segs = [];
  for (const feat of neGlobal.features) {
    const p = feat.properties || {};
    if (p.featurecla !== 'River') continue;
    if (!namesRegex.test(String(p.name || ''))) continue;
    const g = feat.geometry;
    if (!g) continue;
    const lines = g.type === 'MultiLineString' ? g.coordinates : [g.coordinates];
    for (const l of lines) segs.push(l);
  }
  return segs;
};

const osmRivers = readJson(path.join(neDir, 'osm_israel_rivers.json')).elements || [];
const osmValleys = readJson(path.join(neDir, 'osm_israel_valleys.json')).elements || [];
const osmYQ = readJson(path.join(neDir, 'osm_yarmouk_qelt.json')).elements || [];

const maxStep = (pts) => {
  let m = 0;
  for (let i = 1; i < pts.length; i += 1) m = Math.max(m, dist(pts[i - 1], pts[i]));
  return m;
};

// Euphrates: Firat + Al Furat + Euphrates + Shatt al Arab
const euphratesChains = stitchSegments(extractNeNamed(/^(Firat|Al Furat|Euphrates|Shatt al Arab)$/i), 0.12);
const euphratesClipped = clipLineToBbox(euphratesChains[0], [37.5, 29.8, 48.7, 37.6])[0] || euphratesChains[0];
const euphratesLine = cleanLine(euphratesClipped, 0.006, 3);

// Tigris: Dicle + Tigris
const tigrisChains = stitchSegments(extractNeNamed(/^(Dicle|Tigris)$/i), 0.12);
const tigrisClipped = clipLineToBbox(tigrisChains[0], [39.5, 30.8, 48.6, 38.2])[0] || tigrisChains[0];
const tigrisLine = cleanLine(tigrisClipped, 0.006, 3);

// Nile: Nile + Rosetta Branch (north of lat 25.4)
const nileChains = stitchSegments(extractNeNamed(/^(Nile|Rosetta Branch)$/i), 0.08);
const nileClipped = clipLineToBbox(nileChains[0], [30.0, 25.4, 33.6, 31.6])[0] || nileChains[0];
const nileLine = cleanLine(nileClipped, 0.006, 3);

// Jordan River: stitch real OSM ways (Jordan + Dan/Upper -> Galilee -> Dead Sea)
const jordanOsmSegs = extractOsmSegments(osmValleys, (el) => {
  const n = el.tags?.['name:en'] || el.tags?.name || '';
  return /^River Jordan$/i.test(n);
});
const jordanChains = stitchSegments(jordanOsmSegs, 0.035);
// Keep chains along the Jordan Valley corridor (lng 35.48..35.72, lat 31.74..33.30)
const jordanCorridor = jordanChains.filter((c) => {
  const mid = c[Math.floor(c.length / 2)];
  return mid[0] >= 35.48 && mid[0] <= 35.72 && mid[1] >= 31.74 && mid[1] <= 33.30;
});
// Order corridor chains strictly North -> South, stitching from north headwaters down to Dead Sea
const orientNS = (pts) => (pts[0][1] < pts[pts.length - 1][1] ? [...pts].reverse() : pts);
const jordanSorted = jordanCorridor
  .map(orientNS)
  .sort((a, b) => b[0][1] - a[0][1]);
// Pick main non-overlapping N->S progression; bridge Galilee automatically through lake polygon
let jordanRaw = [];
for (const c of jordanSorted) {
  if (jordanRaw.length === 0) {
    jordanRaw.push(...c);
    continue;
  }
  const tail = jordanRaw[jordanRaw.length - 1];
  const head = c[0];
  // Avoid side braids that jump far back north
  if (head[1] <= tail[1] + 0.04 && dist(tail, head) <= 0.25) {
    jordanRaw.push(...c);
  }
}
// Guarantee upper headwaters (35.69, 33.24 -> 35.63) & Dead Sea mouth (35.55, 31.76)
const upperJordanNe = extractNeNamed(/^Jordan$/i);
const jordanNeBest = stitchSegments(upperJordanNe, 0.05)[0] || [];
const jordanNeNS = orientNS(jordanNeBest).filter((p) => p[1] >= 31.75 && p[1] <= 33.26);
// If OSM started south of Galilee or missed upper Hula reach, prepend NE upper reach
if (jordanRaw.length === 0 || jordanRaw[0][1] < 33.15) {
  const topY = jordanRaw.length > 0 ? jordanRaw[0][1] : 31.75;
  const upperPre = jordanNeNS.filter((p) => p[1] > topY + 0.01);
  jordanRaw = [...upperPre, ...jordanRaw];
}
if (jordanRaw[jordanRaw.length - 1][1] > 31.78) {
  jordanRaw.push([35.545, 31.762]);
}
const jordanLine = cleanLine(jordanRaw, 0.0018, 4);

// Yarmouk River: OSM Nahal Yarmukh / Yarmuk River / Arabic
const yarmoukSegs = extractOsmSegments(osmYQ, (el) => {
  const en = el.tags?.['name:en'] || '';
  const nm = el.tags?.name || '';
  return /Yarmuk/i.test(en) || /يرموك|ירמוך/.test(nm);
});
const yarmoukChains = stitchSegments(yarmoukSegs, 0.02);
const yarmoukLine = cleanLine(
  (yarmoukChains[0] || []).filter((p) => p[0] <= 36.15 && p[0] >= 35.54),
  0.0015,
  4,
);

// Jabbok (Zarqa River): use OSM relation 10323868 members directly & bridge King Talal Dam gap cleanly
const jabbokRelSegs = extractOsmSegments(osmRivers, (el) => el.type === 'relation' && /Zarqa/i.test(el.tags?.['name:en'] || ''));
const jabbokRaw = jabbokRelSegs.length > 0
  ? jabbokRelSegs
  : extractOsmSegments(osmRivers, (el) => /Zarqa/i.test(el.tags?.['name:en'] || ''));
const jabbokChains = stitchSegments(jabbokRaw, 0.05);
// Merge west-of-dam and east-of-dam chains east -> west if split by reservoir
const jabbokMerged = (() => {
  const orientEW = (pts) => (pts[0][0] < pts[pts.length - 1][0] ? [...pts].reverse() : pts);
  const relevant = jabbokChains
    .filter((c) => lineLength(c) >= 0.04)
    .map(orientEW)
    .sort((a, b) => b[0][0] - a[0][0]);
  const out = [];
  for (const c of relevant) {
    if (out.length === 0) out.push(...c);
    else if (c[0][0] <= out[out.length - 1][0] + 0.05) out.push(...c);
  }
  return out;
})();
const jabbokLine = cleanLine(jabbokMerged, 0.0015, 4);

// Arnon (Wadi Mujib): OSM relation/ways
const arnonSegs = extractOsmSegments(osmRivers, (el) => /Mujib/i.test(el.tags?.['name:en'] || ''));
const arnonChains = stitchSegments(arnonSegs, 0.025);
const arnonLine = cleanLine(arnonChains[0] || [], 0.0015, 4);

// Kishon River: OSM Nahal Kishon
const kishonSegs = extractOsmSegments(osmValleys, (el) => /Kishon/i.test(el.tags?.['name:en'] || ''));
const kishonChains = stitchSegments(kishonSegs, 0.02);
const kishonLine = cleanLine(kishonChains[0] || [], 0.0012, 4);

// Valleys from OSM
const elahSegs = extractOsmSegments(osmValleys, (el) => /HaEla/i.test(el.tags?.['name:en'] || ''));
const elahLine = cleanLine(stitchSegments(elahSegs, 0.02)[0] || [], 0.0012, 4);

const ayalonSegs = extractOsmSegments(osmValleys, (el) => /Ayalon/i.test(el.tags?.['name:en'] || ''));
const ayalonLine = cleanLine(stitchSegments(ayalonSegs, 0.02)[0] || [], 0.0015, 4);

const kidronSegs = extractOsmSegments(osmValleys, (el) => /Kidron/i.test(el.tags?.['name:en'] || ''));
const kidronLine = cleanLine(stitchSegments(kidronSegs, 0.02)[0] || [], 0.0012, 4);

// Valley of Achor (traditionally Wadi Qelt / Nahal Prat OR Nahal Og)
const pratSegs = extractOsmSegments(osmYQ, (el) => /Prat/i.test(el.tags?.['name:en'] || ''));
const pratLine = cleanLine(stitchSegments(pratSegs, 0.02)[0] || [], 0.0012, 4);

const UPGRADES = {
  'river-jordan': jordanLine,
  'river-yarmouk': yarmoukLine,
  'river-jabbok': jabbokLine,
  'river-arnon': arnonLine,
  'river-kishon': kishonLine,
  'river-euphrates': euphratesLine,
  'river-tigris': tigrisLine,
  'river-nile': nileLine,
  'valley-elah': elahLine,
  'valley-ayalon': ayalonLine,
  'valley-achor': pratLine,
  'valley-kidron': kidronLine,
};

const waterways = readJson(WATERWAYS_PATH);
for (const feat of waterways.features) {
  const id = feat.properties?.id;
  const coords = UPGRADES[id];
  if (coords && coords.length >= 4) {
    feat.geometry = { type: 'LineString', coordinates: coords };
    const xs = coords.map((c) => c[0]);
    const ys = coords.map((c) => c[1]);
    console.log(
      `  ${id.padEnd(16)} pts=${String(coords.length).padStart(4)} maxStep=${maxStep(coords).toFixed(4)} bbox=[${Math.min(...xs).toFixed(2)},${Math.min(...ys).toFixed(2)}..${Math.max(...xs).toFixed(2)},${Math.max(...ys).toFixed(2)}]`,
    );
  } else if (feat.geometry?.type === 'LineString') {
    console.log(`  ${id.padEnd(16)} SKIPPED (len=${coords?.length ?? 0})`);
  }
}

const wwPayload = JSON.stringify(waterways, null, 2);
fs.writeFileSync(WATERWAYS_PATH, wwPayload, 'utf8');
console.log(
  `[build-rivers] wrote ${WATERWAYS_PATH} | ${(Buffer.byteLength(wwPayload, 'utf8') / 1024).toFixed(1)} KB (limit 250 KB)`,
);

// ---------------------------------------------------------------------------
// 3. Build tapered real-width river polygons (river-polygons.geojson)
// ---------------------------------------------------------------------------
const METERS_PER_DEG_LAT = 111_320;

function toLocalMeters(pt, refLat) {
  const cosLat = Math.max(0.25, Math.cos((refLat * Math.PI) / 180));
  return [pt[0] * METERS_PER_DEG_LAT * cosLat, pt[1] * METERS_PER_DEG_LAT];
}

function fromLocalMeters(xy, refLat) {
  const cosLat = Math.max(0.25, Math.cos((refLat * Math.PI) / 180));
  return [xy[0] / (METERS_PER_DEG_LAT * cosLat), xy[1] / METERS_PER_DEG_LAT];
}

/**
 * Generates a smooth tapered polygon buffer along a polyline from `startHalfM`
 * (upstream) to `endHalfM` (downstream/mouth), with cos(lat) metric normals
 * and miter-length clamping to prevent spikes on sharp meanders.
 */
function buildTaperedRiverPolygon(pts, startHalfM, endHalfM, prec = 4) {
  if (!pts || pts.length < 2) return null;
  // Drop consecutive identical points
  const dedup = [pts[0]];
  for (let i = 1; i < pts.length; i += 1) {
    if (Math.hypot(pts[i][0] - dedup[dedup.length - 1][0], pts[i][1] - dedup[dedup.length - 1][1]) > 1e-5) {
      dedup.push(pts[i]);
    }
  }
  if (dedup.length < 2) return null;

  const refLat = dedup.reduce((s, p) => s + p[1], 0) / dedup.length;
  const xy = dedup.map((p) => toLocalMeters(p, refLat));

  const cum = [0];
  let total = 0;
  for (let i = 1; i < xy.length; i += 1) {
    total += Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]);
    cum.push(total);
  }
  if (total < 100) return null;

  const left = [];
  const right = [];

  for (let i = 0; i < xy.length; i += 1) {
    const t = cum[i] / total;
    // Slight smooth power curve so deltas flare naturally near mouth
    const halfW = startHalfM + (endHalfM - startHalfM) * Math.pow(t, 1.15);

    let nx = 0;
    let ny = 0;
    let miterScale = 1;

    if (i === 0) {
      const dx = xy[1][0] - xy[0][0];
      const dy = xy[1][1] - xy[0][1];
      const l = Math.hypot(dx, dy) || 1;
      nx = -dy / l;
      ny = dx / l;
    } else if (i === xy.length - 1) {
      const dx = xy[i][0] - xy[i - 1][0];
      const dy = xy[i][1] - xy[i - 1][1];
      const l = Math.hypot(dx, dy) || 1;
      nx = -dy / l;
      ny = dx / l;
    } else {
      const dx1 = xy[i][0] - xy[i - 1][0];
      const dy1 = xy[i][1] - xy[i - 1][1];
      const l1 = Math.hypot(dx1, dy1) || 1;
      const n1x = -dy1 / l1;
      const n1y = dx1 / l1;

      const dx2 = xy[i + 1][0] - xy[i][0];
      const dy2 = xy[i + 1][1] - xy[i][1];
      const l2 = Math.hypot(dx2, dy2) || 1;
      const n2x = -dy2 / l2;
      const n2y = dx2 / l2;

      const bx = n1x + n2x;
      const by = n1y + n2y;
      const bl = Math.hypot(bx, by);
      if (bl < 1e-4) {
        nx = n1x;
        ny = n1y;
      } else {
        nx = bx / bl;
        ny = by / bl;
        const dot = nx * n1x + ny * n1y;
        miterScale = dot > 0.25 ? Math.min(2.0, 1 / dot) : 1.5;
      }
      // Also prevent inner-corner foldback on tight meanders exceeding local segment length
      const minSeg = Math.min(l1, l2);
      if (halfW * miterScale > minSeg * 0.85 && minSeg > 10) {
        miterScale = Math.max(0.4, (minSeg * 0.85) / halfW);
      }
    }

    const offset = halfW * miterScale;
    left.push(roundCoord(fromLocalMeters([xy[i][0] + nx * offset, xy[i][1] + ny * offset], refLat), prec));
    right.push(roundCoord(fromLocalMeters([xy[i][0] - nx * offset, xy[i][1] - ny * offset], refLat), prec));
  }

  const ring = [...left, ...right.reverse()];
  ring.push([ring[0][0], ring[0][1]]);
  return ring.length >= 4 ? ring : null;
}

const orientTowards = (pts, endTarget) => {
  const dStart = dist(pts[0], endTarget);
  const dEnd = dist(pts[pts.length - 1], endTarget);
  return dStart < dEnd ? [...pts].reverse() : pts;
};

const extractNeLines = (fc, regex, bbox = WORLD_BBOX) => {
  const out = [];
  for (const feat of fc.features) {
    const p = feat.properties || {};
    if (p.featurecla !== 'River') continue;
    if (!regex.test(String(p.name || ''))) continue;
    const g = feat.geometry;
    if (!g) continue;
    const lines = g.type === 'MultiLineString' ? g.coordinates : [g.coordinates];
    for (const l of lines) {
      for (const sub of clipLineToBbox(l, bbox)) {
        if (sub.length >= 2 && lineLength(sub) >= 0.15) out.push(sub);
      }
    }
  }
  return out;
};

const polySpecs = [
  // Great Nile & Delta branches (wider downstream toward Mediterranean)
  { fc: neGlobal, re: /^Nile$/i, name: 'Nile', tier: 'great', mouth: [31.18, 30.18], w0: 350, w1: 1400, eps: 0.006, prec: 4 },
  { fc: neGlobal, re: /^Rosetta Branch$/i, name: 'Rosetta Branch', tier: 'great', mouth: [30.36, 31.46], w0: 450, w1: 1150, eps: 0.005, prec: 4 },
  { fc: neGlobal, re: /^Damietta Branch$/i, name: 'Damietta Branch', tier: 'great', mouth: [31.83, 31.54], w0: 450, w1: 1150, eps: 0.005, prec: 4 },
  // Mesopotamia
  { fc: neGlobal, re: /^(Firat|Al Furat|Euphrates)$/i, name: 'Euphrates', tier: 'great', mouth: [47.46, 31.0], w0: 220, w1: 1200, eps: 0.006, prec: 4 },
  { fc: neGlobal, re: /^(Dicle|Tigris)$/i, name: 'Tigris', tier: 'great', mouth: [47.46, 31.0], w0: 200, w1: 1100, eps: 0.006, prec: 4 },
  { fc: neGlobal, re: /^Shatt al Arab$/i, name: 'Shatt al Arab', tier: 'great', mouth: [48.55, 29.95], w0: 1000, w1: 2400, eps: 0.005, prec: 4 },
  // Roman & Anatolian great rivers + Iberia (Tarshish / Guadalquivir & Ebro)
  { fc: neGlobal, re: /^Danube$/i, name: 'Danube', tier: 'great', mouth: [29.7, 45.0], w0: 350, w1: 1500, eps: 0.008, prec: 3 },
  { fc: neGlobal, re: /^Po$/i, name: 'Po', tier: 'major', mouth: [12.5, 44.95], w0: 200, w1: 850, eps: 0.008, prec: 3 },
  { fc: neGlobal, re: /^Tevere$/i, name: 'Tiber', tier: 'major', mouth: [12.22, 41.74], w0: 160, w1: 620, eps: 0.006, prec: 4 },
  { fc: neGlobal, re: /^Kiz.?lirmak$/i, name: 'Halys (Kizilirmak)', tier: 'major', mouth: [35.95, 41.72], w0: 200, w1: 750, eps: 0.008, prec: 3 },
  { fc: neGlobal, re: /^Byk Menderes$/i, name: 'Maeander', tier: 'major', mouth: [27.18, 37.53], w0: 160, w1: 580, eps: 0.006, prec: 4 },
  { fc: neGlobal, re: /^Guadalquivir$/i, name: 'Guadalquivir', tier: 'major', mouth: [-6.36, 36.79], w0: 220, w1: 1100, eps: 0.008, prec: 3 },
  { fc: neGlobal, re: /^Ebro$/i, name: 'Ebro', tier: 'major', mouth: [0.87, 40.72], w0: 200, w1: 900, eps: 0.008, prec: 3 },
];

const riverPolyFeatures = [];
for (const spec of polySpecs) {
  const segs = extractNeLines(spec.fc, spec.re);
  if (segs.length === 0) continue;
  const chains = stitchSegments(segs, 0.14);
  const longest = chains[0];
  if (!longest || longest.length < 2) continue;
  const oriented = orientTowards(cleanLine(longest, spec.eps, spec.prec), spec.mouth);
  const ring = buildTaperedRiverPolygon(oriented, spec.w0, spec.w1, spec.prec);
  if (!ring) continue;
  riverPolyFeatures.push({
    type: 'Feature',
    properties: { name: spec.name, tier: spec.tier },
    geometry: { type: 'Polygon', coordinates: [ring] },
  });
}

// Add Upper & Lower Jordan polygons separately (NEVER bridging across Sea of Galilee!)
const upperJordanPts = cleanLine(
  jordanLine.filter((p) => p[1] >= 32.885),
  0.0018,
  4,
);
const lowerJordanPts = cleanLine(
  jordanLine.filter((p) => p[1] <= 32.725),
  0.0018,
  4,
);
const upperJordanRing = buildTaperedRiverPolygon(orientTowards(upperJordanPts, [35.61, 32.88]), 60, 130, 4);
if (upperJordanRing) {
  riverPolyFeatures.push({
    type: 'Feature',
    properties: { name: 'Upper Jordan', tier: 'major' },
    geometry: { type: 'Polygon', coordinates: [upperJordanRing] },
  });
}
const lowerJordanRing = buildTaperedRiverPolygon(orientTowards(lowerJordanPts, [35.545, 31.762]), 110, 260, 4);
if (lowerJordanRing) {
  riverPolyFeatures.push({
    type: 'Feature',
    properties: { name: 'Lower Jordan', tier: 'major' },
    geometry: { type: 'Polygon', coordinates: [lowerJordanRing] },
  });
}

// Add lower Yarmouk & Jabbok ribbons so major Jordan tributaries show real canyon width
const yarmoukRing = buildTaperedRiverPolygon(orientTowards(cleanLine(yarmoukLine, 0.002, 4), [35.56, 32.64]), 45, 135, 4);
if (yarmoukRing) {
  riverPolyFeatures.push({
    type: 'Feature',
    properties: { name: 'Yarmouk', tier: 'major' },
    geometry: { type: 'Polygon', coordinates: [yarmoukRing] },
  });
}
const jabbokRing = buildTaperedRiverPolygon(orientTowards(cleanLine(jabbokLine, 0.002, 4), [35.545, 32.107]), 45, 120, 4);
if (jabbokRing) {
  riverPolyFeatures.push({
    type: 'Feature',
    properties: { name: 'Jabbok', tier: 'major' },
    geometry: { type: 'Polygon', coordinates: [jabbokRing] },
  });
}

const rpPayload = JSON.stringify({ type: 'FeatureCollection', features: riverPolyFeatures });
fs.writeFileSync(RIVER_POLYGONS_OUT, rpPayload, 'utf8');
console.log(
  `[build-rivers] wrote ${RIVER_POLYGONS_OUT} | ${(rpPayload.length / 1024).toFixed(1)} KB | polygons=${riverPolyFeatures.length} (${riverPolyFeatures.map((f) => f.properties.name).join(', ')})`,
);
