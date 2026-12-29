import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const PLACE_FILES = [
  'src/data/places/israel-core.json',
  'src/data/places/roman-empire.json',
  'src/data/places/exodus-mesopotamia.json',
];
const TOURS_FILE = 'src/data/journeys/tours.json';

const VALID_REGIONS = new Set([
  'israel-core',
  'roman-empire',
  'exodus-mesopotamia',
]);
const VALID_ERAS = new Set(['old-testament', 'new-testament', 'both']);
const VALID_CATEGORIES = new Set([
  'city',
  'mountain',
  'water',
  'wilderness',
  'region',
]);
const VALID_CERTAINTIES = new Set([
  'certain',
  'probable',
  'traditional',
  'disputed',
]);
const VALID_REVIEW_STATUS = new Set(['draft', 'verified']);
const VALID_TRANSLATIONS = new Set(['KRV', 'SUMMARY', 'CUSTOM']);
const VALID_TRAVEL_MODES = new Set(['walk', 'sea']);

const FORBIDDEN_COPYRIGHT_TERMS = ['개역개정', 'NKRV', '대한성서공회'];
const VERBATIM_SUMMARY_ENDINGS = /(하리라|이로다|이니라|하였느니라|하시니라|되었느니라|하리로다)$/;

const errors = [];
const warnings = [];

function checkCopyrightText(label, text) {
  if (typeof text !== 'string') return;
  for (const term of FORBIDDEN_COPYRIGHT_TERMS) {
    if (text.includes(term)) {
      errors.push(`[copyright] ${label}: forbidden term "${term}" detected.`);
    }
  }
}

function readJson(relPath) {
  const fullPath = join(ROOT, relPath);
  const raw = readFileSync(fullPath, 'utf8');
  return JSON.parse(raw);
}

function assertNonEmptyString(label, value) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    errors.push(`[missing] ${label}: must be a non-empty string.`);
  }
}

// 1. Validate places
const placeIds = new Set();
const allPlaces = [];

for (const relPath of PLACE_FILES) {
  let list;
  try {
    list = readJson(relPath);
  } catch (err) {
    errors.push(`[json] Failed to read/parse ${relPath}: ${err.message}`);
    continue;
  }

  if (!Array.isArray(list)) {
    errors.push(`[schema] ${relPath}: root value must be an array.`);
    continue;
  }

  list.forEach((place, idx) => {
    const label = `${relPath}[${idx}](${place?.id ?? 'unknown'})`;
    if (!place || typeof place !== 'object') {
      errors.push(`[schema] ${label}: must be an object.`);
      return;
    }

    assertNonEmptyString(`${label}.id`, place.id);
    if (typeof place.id === 'string') {
      if (!/^[a-z0-9-]+$/.test(place.id)) {
        errors.push(`[schema] ${label}.id: must match /^[a-z0-9-]+$/.`);
      }
      if (placeIds.has(place.id)) {
        errors.push(`[duplicate] ${label}: duplicate place id "${place.id}".`);
      }
      placeIds.add(place.id);
    }

    assertNonEmptyString(`${label}.nameKo`, place.nameKo);
    assertNonEmptyString(`${label}.nameEn`, place.nameEn);
    assertNonEmptyString(`${label}.scaleCompare`, place.scaleCompare);
    assertNonEmptyString(`${label}.youthInsight`, place.youthInsight);
    assertNonEmptyString(`${label}.summary`, place.summary);
    assertNonEmptyString(`${label}.modernInfo`, place.modernInfo);

    if (!VALID_REGIONS.has(place.region)) {
      errors.push(`[schema] ${label}.region: invalid "${place.region}".`);
    }
    if (!VALID_ERAS.has(place.era)) {
      errors.push(`[schema] ${label}.era: invalid "${place.era}".`);
    }
    if (!VALID_CATEGORIES.has(place.category)) {
      errors.push(`[schema] ${label}.category: invalid "${place.category}".`);
    }
    if (!VALID_CERTAINTIES.has(place.certainty)) {
      errors.push(`[schema] ${label}.certainty: invalid "${place.certainty}".`);
    }
    if (
      place.reviewStatus !== undefined &&
      !VALID_REVIEW_STATUS.has(place.reviewStatus)
    ) {
      errors.push(
        `[schema] ${label}.reviewStatus: invalid "${place.reviewStatus}".`,
      );
    }

    if (
      typeof place.lat !== 'number' ||
      !Number.isFinite(place.lat) ||
      place.lat < -90 ||
      place.lat > 90
    ) {
      errors.push(`[coords] ${label}.lat: invalid ${place.lat}.`);
    }
    if (
      typeof place.lng !== 'number' ||
      !Number.isFinite(place.lng) ||
      place.lng < -180 ||
      place.lng > 180
    ) {
      errors.push(`[coords] ${label}.lng: invalid ${place.lng}.`);
    }
    if (
      typeof place.elevationMeters !== 'number' ||
      !Number.isFinite(place.elevationMeters)
    ) {
      errors.push(
        `[coords] ${label}.elevationMeters: must be a finite number.`,
      );
    }

    checkCopyrightText(`${label}.summary`, place.summary);
    checkCopyrightText(`${label}.youthInsight`, place.youthInsight);
    checkCopyrightText(`${label}.modernInfo`, place.modernInfo);

    if (!Array.isArray(place.verses) || place.verses.length === 0) {
      errors.push(`[schema] ${label}.verses: must have at least 1 verse.`);
    } else {
      place.verses.forEach((verse, vIdx) => {
        const vLabel = `${label}.verses[${vIdx}]`;
        assertNonEmptyString(`${vLabel}.id`, verse?.id);
        assertNonEmptyString(`${vLabel}.reference`, verse?.reference);
        assertNonEmptyString(`${vLabel}.text`, verse?.text);
        if (!VALID_TRANSLATIONS.has(verse?.translation)) {
          errors.push(
            `[schema] ${vLabel}.translation: invalid "${verse?.translation}".`,
          );
        }
        checkCopyrightText(`${vLabel}.text`, verse?.text);

        if (
          verse?.translation === 'SUMMARY' &&
          typeof verse.text === 'string' &&
          verse.text.trim().length > 45 &&
          VERBATIM_SUMMARY_ENDINGS.test(verse.text.trim())
        ) {
          warnings.push(
            `[summary-check] ${vLabel}: long SUMMARY ends like a verbatim quote — verify it is an original paraphrase.`,
          );
        }
      });
    }

    allPlaces.push(place);
  });
}

// 2. Validate tours
let tours = [];
try {
  tours = readJson(TOURS_FILE);
} catch (err) {
  errors.push(`[json] Failed to read/parse ${TOURS_FILE}: ${err.message}`);
}

const tourIds = new Set();
const stepIds = new Set();

if (!Array.isArray(tours)) {
  errors.push(`[schema] ${TOURS_FILE}: root value must be an array.`);
} else {
  tours.forEach((tour, idx) => {
    const label = `${TOURS_FILE}[${idx}](${tour?.id ?? 'unknown'})`;
    assertNonEmptyString(`${label}.id`, tour?.id);
    if (typeof tour?.id === 'string') {
      if (tourIds.has(tour.id)) {
        errors.push(`[duplicate] ${label}: duplicate tour id "${tour.id}".`);
      }
      tourIds.add(tour.id);
    }
    assertNonEmptyString(`${label}.titleKo`, tour?.titleKo);
    assertNonEmptyString(`${label}.subtitle`, tour?.subtitle);
    if (!VALID_ERAS.has(tour?.era)) {
      errors.push(`[schema] ${label}.era: invalid "${tour?.era}".`);
    }

    if (!Array.isArray(tour?.steps) || tour.steps.length === 0) {
      errors.push(`[schema] ${label}.steps: must have at least 1 step.`);
      return;
    }

    tour.steps.forEach((step, sIdx) => {
      const sLabel = `${label}.steps[${sIdx}](${step?.id ?? 'unknown'})`;
      assertNonEmptyString(`${sLabel}.id`, step?.id);
      if (typeof step?.id === 'string') {
        if (stepIds.has(step.id)) {
          errors.push(`[duplicate] ${sLabel}: duplicate step id "${step.id}".`);
        }
        stepIds.add(step.id);
      }
      assertNonEmptyString(`${sLabel}.placeId`, step?.placeId);
      if (typeof step?.placeId === 'string' && !placeIds.has(step.placeId)) {
        errors.push(
          `[ref] ${sLabel}.placeId: unknown placeId "${step.placeId}".`,
        );
      }
      assertNonEmptyString(`${sLabel}.titleKo`, step?.titleKo);
      assertNonEmptyString(`${sLabel}.narration`, step?.narration);

      if (
        step?.travelMode !== undefined &&
        !VALID_TRAVEL_MODES.has(step.travelMode)
      ) {
        errors.push(
          `[schema] ${sLabel}.travelMode: invalid "${step.travelMode}".`,
        );
      }
      if (
        step?.verseTranslation !== undefined &&
        !VALID_TRANSLATIONS.has(step.verseTranslation)
      ) {
        errors.push(
          `[schema] ${sLabel}.verseTranslation: invalid "${step.verseTranslation}".`,
        );
      }

      checkCopyrightText(`${sLabel}.narration`, step?.narration);
      checkCopyrightText(`${sLabel}.verseSnippet`, step?.verseSnippet);

      if (
        step?.verseTranslation === 'SUMMARY' &&
        typeof step.verseSnippet === 'string' &&
        step.verseSnippet.trim().length > 45 &&
        VERBATIM_SUMMARY_ENDINGS.test(step.verseSnippet.trim())
      ) {
        warnings.push(
          `[summary-check] ${sLabel}: long SUMMARY verseSnippet ends like a verbatim quote — verify it is an original paraphrase.`,
        );
      }
    });
  });
}

if (warnings.length > 0) {
  console.warn(`Content validation warnings (${warnings.length}):`);
  for (const w of warnings) console.warn(`  WARN  ${w}`);
}

// 3. Validate GeoJSON geography & new OT border overlays
const GEOJSON_FILES = [
  'public/data/geography/landforms.geojson',
  'public/data/geography/waterways.geojson',
  'public/data/geography/ancient-roads.geojson',
  'public/data/borders/twelve-tribes.geojson',
  'public/data/borders/divided-kingdom.geojson',
];

const geoFeatureIds = new Set();
let geoFeatureCount = 0;

function checkCoordPair(label, pair) {
  if (!Array.isArray(pair) || pair.length < 2) {
    errors.push(`[geojson] ${label}: invalid coordinate pair.`);
    return;
  }
  const [lng, lat] = pair;
  if (
    typeof lng !== 'number' ||
    !Number.isFinite(lng) ||
    lng < -180 ||
    lng > 180 ||
    typeof lat !== 'number' ||
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90
  ) {
    errors.push(`[geojson] ${label}: out-of-range [lng, lat] (${lng}, ${lat}).`);
  }
}

for (const relPath of GEOJSON_FILES) {
  const fullPath = join(ROOT, relPath);
  let raw;
  try {
    raw = readFileSync(fullPath, 'utf8');
  } catch (err) {
    errors.push(`[geojson] Failed to read ${relPath}: ${err.message}`);
    continue;
  }
  if (Buffer.byteLength(raw, 'utf8') > 250 * 1024) {
    errors.push(`[geojson] ${relPath}: exceeds 250 kB size cap.`);
  }
  let fc;
  try {
    fc = JSON.parse(raw);
  } catch (err) {
    errors.push(`[geojson] Failed to parse ${relPath}: ${err.message}`);
    continue;
  }
  if (fc?.type !== 'FeatureCollection' || !Array.isArray(fc.features)) {
    errors.push(`[geojson] ${relPath}: root must be a FeatureCollection.`);
    continue;
  }
  fc.features.forEach((feat, idx) => {
    const props = feat?.properties ?? {};
    const label = `${relPath}[${idx}](${props.id ?? 'unknown'})`;
    assertNonEmptyString(`${label}.id`, props.id);
    if (typeof props.id === 'string') {
      if (geoFeatureIds.has(props.id)) {
        errors.push(`[geojson-dup] ${label}: duplicate feature id "${props.id}".`);
      }
      geoFeatureIds.add(props.id);
    }
    assertNonEmptyString(`${label}.nameKo`, props.nameKo);
    if (!VALID_CERTAINTIES.has(props.certainty)) {
      errors.push(`[geojson] ${label}.certainty: invalid "${props.certainty}".`);
    }
    if (!Array.isArray(props.eras) || props.eras.length === 0) {
      errors.push(`[geojson] ${label}.eras: must be a non-empty array.`);
    }
    checkCopyrightText(`${label}.summary`, props.summary);
    checkCopyrightText(`${label}.verseText`, props.verseText);

    const geom = feat?.geometry;
    if (!geom) {
      errors.push(`[geojson] ${label}: missing geometry.`);
      return;
    }
    if (geom.type === 'Point') {
      checkCoordPair(`${label}.Point`, geom.coordinates);
    } else if (geom.type === 'LineString') {
      if (!Array.isArray(geom.coordinates) || geom.coordinates.length < 2) {
        errors.push(`[geojson] ${label}.LineString: needs >= 2 coords.`);
      } else {
        geom.coordinates.forEach((c, ci) => checkCoordPair(`${label}.Line[${ci}]`, c));
      }
    } else if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates ?? []) {
        if (!Array.isArray(ring) || ring.length < 4) {
          errors.push(`[geojson] ${label}.Polygon: ring needs >= 4 coords.`);
          continue;
        }
        ring.forEach((c, ci) => checkCoordPair(`${label}.Ring[${ci}]`, c));
        const first = ring[0];
        const last = ring[ring.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
          errors.push(`[geojson] ${label}.Polygon: ring is not closed.`);
        }
      }
    }
    geoFeatureCount += 1;
  });
}

// 4. Copyright guard on scenes.ts and all 3D scene modules (exempting explicit policy comments)
function scanCodeFileForCopyright(relPath) {
  const fullPath = join(ROOT, relPath);
  const raw = readFileSync(fullPath, 'utf8');
  const lines = raw.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*')) return;
    checkCopyrightText(`${relPath}:${idx + 1}`, line);
  });
}

function collectSceneTsFiles(relDir) {
  const out = [];
  const entries = readdirSync(join(ROOT, relDir), { withFileTypes: true });
  for (const entry of entries) {
    const childRel = `${relDir}/${entry.name}`;
    if (entry.isDirectory()) {
      out.push(...collectSceneTsFiles(childRel));
    } else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push(childRel);
    }
  }
  return out;
}

try {
  scanCodeFileForCopyright('src/data/scenes.ts');
  for (const relFile of collectSceneTsFiles('src/components/scene')) {
    scanCodeFileForCopyright(relFile);
  }
} catch (err) {
  errors.push(`[scenes] Failed to scan 3D scene files: ${err.message}`);
}

if (errors.length > 0) {
  console.error(`Content validation FAILED (${errors.length} errors):`);
  for (const e of errors) console.error(`  ERROR ${e}`);
  process.exit(1);
}

const verifiedCount = allPlaces.filter((p) => p.reviewStatus !== 'draft').length;
console.log(
  `Content validation PASSED: ${allPlaces.length} places (${verifiedCount} verified), ${tours.length} tours, ${geoFeatureCount} geo features, ${warnings.length} warnings.`,
);
