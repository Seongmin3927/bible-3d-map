import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, '..', 'public', 'data', 'geography', 'awmc-roads-network.json');
const AWMC_ROADS_URL =
  'https://raw.githubusercontent.com/AWMC/geodata/master/Cultural-Data/roads/roads.geojson';

// Biblical world bounding box (Rome -> Mesopotamia, Sinai -> Thrace/Black Sea)
const MIN_LNG = 11.5;
const MAX_LNG = 48.5;
const MIN_LAT = 27.5;
const MAX_LAT = 43.0;

// Higher geometric detail inside the Levant / Israel core
function isLevant(line) {
  return line.some(([lng, lat]) => lng >= 34.0 && lng <= 36.8 && lat >= 30.2 && lat <= 33.9);
}

function rdpSimplify(pts, tol) {
  if (pts.length <= 2) return pts;
  const a = pts[0];
  const b = pts[pts.length - 1];
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const lenSq = abx * abx + aby * aby;

  let maxD = 0;
  let splitIdx = 0;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const p = pts[i];
    const t =
      lenSq > 1e-12
        ? Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / lenSq))
        : 0;
    const d = Math.hypot(p[0] - (a[0] + abx * t), p[1] - (a[1] + aby * t));
    if (d > maxD) {
      maxD = d;
      splitIdx = i;
    }
  }

  if (maxD > tol) {
    const left = rdpSimplify(pts.slice(0, splitIdx + 1), tol);
    const right = rdpSimplify(pts.slice(splitIdx), tol);
    return [...left.slice(0, -1), ...right];
  }
  return [a, b];
}

function roundCoord([lng, lat]) {
  return [Number(lng.toFixed(4)), Number(lat.toFixed(4))];
}

function isValidCoord(raw) {
  return (
    Array.isArray(raw) &&
    raw.length >= 2 &&
    typeof raw[0] === 'number' &&
    typeof raw[1] === 'number' &&
    Number.isFinite(raw[0]) &&
    Number.isFinite(raw[1])
  );
}

async function main() {
  console.log(`Fetching AWMC Barrington Atlas roads from ${AWMC_ROADS_URL}...`);
  const res = await fetch(AWMC_ROADS_URL);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching AWMC roads.geojson`);
  }
  const fc = await res.json();
  const lines = [];
  let totalVertices = 0;

  for (const feat of fc.features ?? []) {
    const geom = feat?.geometry;
    if (!geom) continue;
    const rawLines =
      geom.type === 'MultiLineString'
        ? geom.coordinates
        : geom.type === 'LineString'
          ? [geom.coordinates]
          : [];

    for (const rawLine of rawLines) {
      if (!Array.isArray(rawLine) || rawLine.length < 2) continue;
      const valid = rawLine.filter(isValidCoord);
      if (valid.length < 2) continue;
      const inBox = valid.some(
        ([lng, lat]) =>
          lng >= MIN_LNG && lng <= MAX_LNG && lat >= MIN_LAT && lat <= MAX_LAT,
      );
      if (!inBox) continue;

      const tol = isLevant(valid) ? 0.004 : 0.014;
      const simplified = rdpSimplify(valid, tol).map(roundCoord);
      if (simplified.length >= 2) {
        lines.push(simplified);
        totalVertices += simplified.length;
      }
    }
  }

  const payload = {
    source: 'Ancient World Mapping Center (AWMC) / Barrington Atlas of the Greek and Roman World',
    license: 'ODbL-1.0',
    url: 'https://github.com/AWMC/geodata',
    lines,
  };

  const json = JSON.stringify(payload);
  writeFileSync(OUT_PATH, json, 'utf8');
  console.log(
    `Wrote ${lines.length} polylines (${totalVertices} vertices, ${(Buffer.byteLength(json, 'utf8') / 1024).toFixed(1)} kB) -> ${OUT_PATH}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
