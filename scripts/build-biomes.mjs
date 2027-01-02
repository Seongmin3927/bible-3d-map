/**
 * Builds public/data/geography/biomes.geojson:
 * Chaikin-smoothed organic biome zones covering the biblical & Roman Mediterranean world
 * [lng -10..56, lat 16..46] for antique-parchment visual differentiation:
 *   - 'sand-desert'            (Eastern Sahara, Sinai, Arabian/Nefud, southern Negev)
 *   - 'rocky-wilderness'       (Judean Wilderness, Negev, Syrian/Transjordan steppe, Central Anatolia, dry Spain)
 *   - 'fertile-alluvial'       (Nile Delta/Valley, Fertile Crescent, Jezreel/Sharon, Upper Jordan/Hula, Po, Guadalquivir)
 *   - 'mediterranean-woodland' (Lebanon/Hermon, Galilee, Carmel, Bashan/Gilead, Aegean/Greek/Asia Minor, Italy, Iberia)
 *
 * Output is placed between `color-relief` and `hillshade` in mapStyle.ts so 3D DEM
 * shading shines cleanly through soft feathered watercolor tints.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '../public/data/geography/biomes.geojson');

const roundCoord = (c, prec = 3) => {
  const f = Math.pow(10, prec);
  return [Math.round(c[0] * f) / f, Math.round(c[1] * f) / f];
};

function chaikinClosed(ring, iterations = 2) {
  let cur = ring.slice(0, -1); // remove closing dup
  for (let it = 0; it < iterations; it += 1) {
    const next = [];
    const n = cur.length;
    for (let i = 0; i < n; i += 1) {
      const a = cur[i];
      const b = cur[(i + 1) % n];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    cur = next;
  }
  const rounded = cur.map((c) => roundCoord(c, 3));
  rounded.push([rounded[0][0], rounded[0][1]]);
  return rounded;
}

const BIOME_DEFS = [
  // Order matters: broader deserts/wilderness first, narrower fertile valleys & woodland layered on top
  // --- 1. SAND DESERT ---
  {
    id: 'biome-eastern-sahara',
    biome: 'sand-desert',
    nameKo: '사하라 동부 사막',
    ring: [[10.0, 22.0], [30.7, 22.0], [30.9, 25.0], [30.5, 29.8], [29.4, 30.8], [24.8, 31.3], [19.5, 30.2], [11.5, 31.8], [10.0, 30.0], [10.0, 22.0]],
  },
  {
    id: 'biome-egypt-eastern-desert',
    biome: 'sand-desert',
    nameKo: '이집트 동부 사막',
    ring: [[31.4, 29.8], [32.7, 29.7], [34.4, 26.8], [35.4, 23.0], [32.9, 23.0], [32.3, 25.7], [31.5, 28.0], [31.4, 29.8]],
  },
  {
    id: 'biome-arabian-desert',
    biome: 'sand-desert',
    nameKo: '아라비아·네푸드 사막',
    ring: [[35.5, 29.2], [38.2, 31.0], [43.5, 31.0], [47.2, 29.8], [49.0, 27.0], [52.0, 22.0], [36.2, 22.0], [35.5, 29.2]],
  },
  {
    id: 'biome-sinai-desert',
    biome: 'sand-desert',
    nameKo: '시나이 사막',
    ring: [[32.65, 30.85], [34.25, 30.8], [34.68, 29.45], [34.22, 27.95], [33.25, 28.15], [32.62, 29.8], [32.65, 30.85]],
  },

  // --- 2. ROCKY WILDERNESS & DRY STEPPE ---
  {
    id: 'biome-syrian-steppe',
    biome: 'rocky-wilderness',
    nameKo: '시리아 광야·건조 스텝',
    ring: [[36.15, 31.3], [36.5, 34.0], [38.5, 35.6], [42.0, 34.5], [44.2, 32.0], [42.5, 30.5], [37.0, 30.2], [36.15, 31.3]],
  },
  {
    id: 'biome-judean-negev-wilderness',
    biome: 'rocky-wilderness',
    nameKo: '유다 광야·네게브',
    ring: [[34.32, 31.25], [35.22, 31.35], [35.25, 31.95], [35.48, 31.88], [35.46, 30.95], [35.12, 29.65], [34.35, 29.8], [34.2, 30.7], [34.32, 31.25]],
  },
  {
    id: 'biome-transjordan-steppe',
    biome: 'rocky-wilderness',
    nameKo: '모압·에돔 건조 고원',
    ring: [[35.56, 31.85], [36.2, 31.85], [36.2, 29.6], [35.3, 29.6], [35.45, 31.1], [35.56, 31.85]],
  },
  {
    id: 'biome-central-anatolia',
    biome: 'rocky-wilderness',
    nameKo: '중앙 아나톨리아 건조 고원',
    ring: [[30.2, 39.2], [32.0, 40.2], [35.6, 39.8], [36.4, 38.0], [34.2, 37.2], [31.2, 37.5], [30.2, 39.2]],
  },
  {
    id: 'biome-meseta-iberia',
    biome: 'rocky-wilderness',
    nameKo: '이베리아 내륙 건조 고원',
    ring: [[-5.6, 40.9], [-1.8, 41.0], [-1.2, 38.4], [-4.8, 38.2], [-6.2, 39.6], [-5.6, 40.9]],
  },

  // --- 3. MEDITERRANEAN WOODLAND & GREEN HIGHLANDS ---
  {
    id: 'biome-levant-woodland',
    biome: 'mediterranean-woodland',
    nameKo: '레바논·갈릴리·길르앗 산림',
    ring: [[35.0, 32.35], [35.55, 33.9], [36.35, 36.2], [36.8, 35.6], [36.05, 32.1], [35.55, 31.95], [34.85, 31.95], [35.0, 32.35]],
  },
  {
    id: 'biome-aegean-anatolia-woodland',
    biome: 'mediterranean-woodland',
    nameKo: '소아시아 해안·에게해 산림',
    ring: [[26.2, 40.2], [29.0, 40.5], [30.5, 39.2], [30.2, 37.0], [35.4, 37.0], [36.4, 36.2], [34.5, 36.1], [29.5, 36.3], [26.8, 37.3], [26.2, 40.2]],
  },
  {
    id: 'biome-greece-woodland',
    biome: 'mediterranean-woodland',
    nameKo: '그리스·마게도냐 산림',
    ring: [[20.0, 41.4], [25.6, 41.3], [24.2, 39.2], [24.0, 37.6], [22.4, 36.5], [21.3, 37.5], [19.8, 39.6], [20.0, 41.4]],
  },
  {
    id: 'biome-italy-woodland',
    biome: 'mediterranean-woodland',
    nameKo: '이탈리아 반도 산림',
    ring: [[9.0, 44.3], [12.5, 44.2], [16.8, 41.2], [18.2, 40.1], [15.8, 38.0], [13.5, 40.8], [10.3, 43.3], [9.0, 44.3]],
  },
  {
    id: 'biome-iberia-coast-woodland',
    biome: 'mediterranean-woodland',
    nameKo: '이베리아 해안 녹지',
    ring: [[-9.2, 42.6], [-6.8, 42.2], [-6.6, 38.0], [-7.5, 37.0], [-9.2, 38.4], [-9.2, 42.6]],
  },

  // --- 4. FERTILE ALLUVIAL PLAINS & DELTAS ---
  // Single continuous polygon merging Nile Delta and Nile Valley (eliminates overlap seam south of Cairo)
  {
    id: 'biome-nile-alluvial',
    biome: 'fertile-alluvial',
    nameKo: '나일 삼각주·강변 옥토',
    ring: [
      [29.95, 31.38],
      [31.1, 31.58],
      [32.35, 31.22],
      [32.15, 30.30],
      [31.54, 29.65],
      [31.48, 28.4],
      [31.35, 27.1],
      [32.9, 25.9],
      [33.15, 24.0],
      [32.62, 24.0],
      [32.42, 25.7],
      [30.92, 27.1],
      [30.75, 28.4],
      [30.72, 29.85],
      [30.12, 30.75],
      [29.95, 31.38],
    ],
  },
  {
    id: 'biome-fertile-crescent',
    biome: 'fertile-alluvial',
    nameKo: '메소포타미아 비옥한 초승달',
    ring: [[38.0, 36.2], [40.2, 37.4], [43.5, 37.2], [45.0, 35.2], [47.2, 33.2], [48.7, 30.2], [47.4, 29.8], [45.6, 30.7], [43.8, 32.1], [42.0, 34.0], [39.6, 35.3], [38.0, 36.2]],
  },
  {
    id: 'biome-israel-fertile-plains',
    biome: 'fertile-alluvial',
    nameKo: '샤론·이스르엘·요단 평야',
    ring: [[34.72, 31.92], [35.06, 32.02], [35.12, 32.48], [35.58, 32.48], [35.64, 33.18], [35.42, 32.92], [35.1, 32.72], [34.86, 32.56], [34.72, 31.92]],
  },
  {
    id: 'biome-jordan-valley-floor',
    biome: 'fertile-alluvial',
    nameKo: '요단강 범람원',
    ring: [[35.46, 32.72], [35.65, 32.72], [35.63, 31.78], [35.46, 31.78], [35.46, 32.72]],
  },
  {
    id: 'biome-po-valley',
    biome: 'fertile-alluvial',
    nameKo: '포 강 평야',
    ring: [[7.8, 45.2], [12.8, 45.6], [12.9, 44.3], [8.2, 44.4], [7.8, 45.2]],
  },
  {
    id: 'biome-guadalquivir-valley',
    biome: 'fertile-alluvial',
    nameKo: '과달키비르 평야 (다시스 배후)',
    ring: [[-7.05, 37.35], [-5.2, 38.05], [-3.8, 37.95], [-4.1, 37.1], [-6.1, 36.6], [-7.05, 37.35]],
  },
];

const features = BIOME_DEFS.map((def) => ({
  type: 'Feature',
  properties: {
    id: def.id,
    biome: def.biome,
    nameKo: def.nameKo,
  },
  geometry: {
    type: 'Polygon',
    coordinates: [chaikinClosed(def.ring, 2)],
  },
}));

const fc = { type: 'FeatureCollection', features };
const payload = JSON.stringify(fc);
fs.writeFileSync(OUT_PATH, payload, 'utf8');
console.log(
  `[build-biomes] wrote ${OUT_PATH} | ${(payload.length / 1024).toFixed(1)} KB | zones=${features.length}`,
);
