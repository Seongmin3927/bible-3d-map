import type {
  DataDrivenPropertyValueSpecification,
  ExpressionSpecification,
  Map as MapLibreMap,
  RasterDEMSourceSpecification,
  SkySpecification,
  StyleSpecification,
} from 'maplibre-gl';
import type { AtmospherePreset, BasemapId } from '../../types/bibleMap';

export interface BasemapOption {
  id: BasemapId;
  labelKo: string;
  shortLabelKo: string;
  description: string;
  attribution: string;
}

export interface AtmosphereHillshadeConfig {
  exaggeration: number;
  shadowColor: string;
  highlightColor: string;
  accentColor: string;
  illuminationDirection: number;
}

export interface AtmosphereBiomePalette {
  sandDesert: string;
  rockyWilderness: string;
  fertileAlluvial: string;
  woodland: string;
  riparianHalo: string;
}

export interface AtmosphereReliefPalette {
  /** Elevation stops [meters, hex] for native GPU `color-relief` hypsometric parchment ramp. */
  stops: ReadonlyArray<readonly [number, string]>;
  opacity: number;
  waterFill: string;
  coastLine: string;
  riverLine: string;
  biomes: AtmosphereBiomePalette;
}

export interface AtmosphereConfig {
  id: AtmospherePreset;
  labelKo: string;
  shortLabelKo: string;
  description: string;
  sky: SkySpecification;
  hillshade: AtmosphereHillshadeConfig;
  relief: AtmosphereReliefPalette;
  backgroundColor: string;
}

export const AWS_TERRARIUM_SOURCE_ID = 'aws-terrain';
export const COLOR_RELIEF_LAYER_ID = 'antique-color-relief';
export const BIOMES_SOURCE_ID = 'natural-biomes';
export const BIOMES_FILL_LAYER_ID = 'biomes-fill';
export const BIOMES_FEATHER_LAYER_ID = 'biomes-feather';
export const HILLSHADE_LAYER_ID = 'terrain-hillshade';
export const WATER_POLYGONS_SOURCE_ID = 'ne-water-polygons';
export const WATER_FILL_LAYER_ID = 'water-polygons-fill';
export const WATER_LINE_LAYER_ID = 'water-polygons-line';
export const BASE_RIVERS_SOURCE_ID = 'base-rivers';
export const RIVER_RIPARIAN_LAYER_ID = 'river-riparian-halo';
export const BASE_RIVERS_CASING_LAYER_ID = 'base-rivers-casing';
export const BASE_RIVERS_LAYER_ID = 'base-rivers-line';
export const BIBLICAL_RIVERS_SOURCE_ID = 'biblical-rivers';
export const BIBLICAL_RIVERS_CASING_LAYER_ID = 'biblical-rivers-casing';
export const BIBLICAL_RIVERS_LAYER_ID = 'biblical-rivers-line';
export const RIVER_POLYGONS_SOURCE_ID = 'river-polygons';
export const RIVER_POLYGONS_FILL_LAYER_ID = 'river-polygons-fill';
export const RIVER_POLYGONS_LINE_LAYER_ID = 'river-polygons-line';
export const BACKGROUND_LAYER_ID = 'background-space';

export const DEFAULT_TERRAIN_EXAGGERATION = 1.8;
export const MIN_TERRAIN_EXAGGERATION = 1.0;
export const MAX_TERRAIN_EXAGGERATION = 3.5;

export const ATMOSPHERE_IDS: readonly AtmospherePreset[] = [
  'day',
  'dawn',
  'sunset',
  'night',
  'sepia',
];

export const ATMOSPHERE_PRESETS: Record<AtmospherePreset, AtmosphereConfig> = {
  day: {
    id: 'day',
    labelKo: '맑은 한낮',
    shortLabelKo: '한낮',
    description: '산맥과 계곡 윤곽이 또렷하게 드러나는 양피지 고지도 입체',
    sky: {
      'sky-color': '#1a3654',
      'sky-horizon-blend': 0.55,
      'horizon-color': '#a8c3d8',
      'horizon-fog-blend': 0.72,
      'fog-color': '#d7d5cb',
      'fog-ground-blend': 0.44,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.85, 11, 0.32, 13, 0],
    },
    hillshade: {
      exaggeration: 0.52,
      shadowColor: '#3d3328',
      highlightColor: '#fff6e0',
      accentColor: '#7a6852',
      illuminationDirection: 315,
    },
    relief: {
      stops: [
        [-430, '#a39574'],
        [0, '#cabd9c'],
        [260, '#d7c59e'],
        [750, '#bfa076'],
        [1450, '#9d7c59'],
        [2600, '#dfd6c5'],
      ],
      opacity: 1,
      waterFill: '#6d94a6',
      coastLine: '#486270',
      riverLine: '#63899b',
      biomes: {
        sandDesert: '#e3c690',
        rockyWilderness: '#c49664',
        fertileAlluvial: '#7da569',
        woodland: '#8aa26e',
        riparianHalo: '#6d965d',
      },
    },
    backgroundColor: '#12202f',
  },
  dawn: {
    id: 'dawn',
    labelKo: '새벽 안개',
    shortLabelKo: '새벽',
    description: '갈릴리 새벽을 닮은 청아한 푸른빛과 분홍빛 양피지 고지도',
    sky: {
      'sky-color': '#1d2d4e',
      'sky-horizon-blend': 0.62,
      'horizon-color': '#e2aab0',
      'horizon-fog-blend': 0.78,
      'fog-color': '#cdd4df',
      'fog-ground-blend': 0.58,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.9, 11, 0.44, 13, 0.1],
    },
    hillshade: {
      exaggeration: 0.52,
      shadowColor: '#2a334a',
      highlightColor: '#ffdad0',
      accentColor: '#66718c',
      illuminationDirection: 95,
    },
    relief: {
      stops: [
        [-430, '#918e8d'],
        [0, '#c0b6ac'],
        [260, '#d1c2b2'],
        [750, '#b89f93'],
        [1450, '#917d7c'],
        [2600, '#e3dce0'],
      ],
      opacity: 1,
      waterFill: '#5c7a91',
      coastLine: '#3d5466',
      riverLine: '#5a788f',
      biomes: {
        sandDesert: '#cfbaa2',
        rockyWilderness: '#b0917e',
        fertileAlluvial: '#6e8c74',
        woodland: '#748d75',
        riparianHalo: '#5e7e67',
      },
    },
    backgroundColor: '#111a2e',
  },
  sunset: {
    id: 'sunset',
    labelKo: '붉은 노을',
    shortLabelKo: '노을',
    description: '유다 광야와 예루살렘을 황금빛으로 물들이는 골든아워 고지도',
    sky: {
      'sky-color': '#2f1e3b',
      'sky-horizon-blend': 0.68,
      'horizon-color': '#ed9b5a',
      'horizon-fog-blend': 0.8,
      'fog-color': '#e8c499',
      'fog-ground-blend': 0.52,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.9, 11, 0.42, 13, 0.08],
    },
    hillshade: {
      exaggeration: 0.58,
      shadowColor: '#3f241f',
      highlightColor: '#ffd28c',
      accentColor: '#9c5a34',
      illuminationDirection: 260,
    },
    relief: {
      stops: [
        [-430, '#9c7c57'],
        [0, '#c9a678'],
        [260, '#dbb37e'],
        [750, '#bd8656'],
        [1450, '#8f5d3e'],
        [2600, '#ebd3b0'],
      ],
      opacity: 1,
      waterFill: '#4d6a78',
      coastLine: '#334852',
      riverLine: '#52707e',
      biomes: {
        sandDesert: '#e0b072',
        rockyWilderness: '#b87649',
        fertileAlluvial: '#7c8b55',
        woodland: '#838852',
        riparianHalo: '#687947',
      },
    },
    backgroundColor: '#19101f',
  },
  night: {
    id: 'night',
    labelKo: '베들레헴 밤하늘',
    shortLabelKo: '밤하늘',
    description: '깊은 남색 밤하늘과 은빛 달빛 아래 선명한 성지 능선',
    sky: {
      'sky-color': '#060b18',
      'sky-horizon-blend': 0.48,
      'horizon-color': '#25375d',
      'horizon-fog-blend': 0.68,
      'fog-color': '#18243f',
      'fog-ground-blend': 0.5,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.85, 11, 0.36, 13, 0.08],
    },
    hillshade: {
      exaggeration: 0.48,
      shadowColor: '#0b1224',
      highlightColor: '#bcd0ee',
      accentColor: '#2d3f68',
      illuminationDirection: 220,
    },
    relief: {
      stops: [
        [-430, '#2a303f'],
        [0, '#3a4254'],
        [260, '#464f63'],
        [750, '#3f4556'],
        [1450, '#363a49'],
        [2600, '#6a748b'],
      ],
      opacity: 1,
      waterFill: '#182a42',
      coastLine: '#3a5578',
      riverLine: '#2c4768',
      biomes: {
        sandDesert: '#4b443b',
        rockyWilderness: '#3d3533',
        fertileAlluvial: '#2a3d38',
        woodland: '#2c3d3b',
        riparianHalo: '#27403a',
      },
    },
    backgroundColor: '#050814',
  },
  sepia: {
    id: 'sepia',
    labelKo: '고대 세피아',
    shortLabelKo: '세피아',
    description: '고지도 감성의 따뜻한 앰버·양피지 색조로 설교 집중도 강화',
    sky: {
      'sky-color': '#35281c',
      'sky-horizon-blend': 0.58,
      'horizon-color': '#c9a97f',
      'horizon-fog-blend': 0.76,
      'fog-color': '#d7c3a3',
      'fog-ground-blend': 0.52,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.86, 11, 0.4, 13, 0.06],
    },
    hillshade: {
      exaggeration: 0.56,
      shadowColor: '#3a291a',
      highlightColor: '#f5e2bc',
      accentColor: '#7a5a36',
      illuminationDirection: 305,
    },
    relief: {
      stops: [
        [-430, '#99825c'],
        [0, '#bfa77e'],
        [260, '#cfb689'],
        [750, '#ad8d62'],
        [1450, '#856542'],
        [2600, '#e3d0ad'],
      ],
      opacity: 1,
      waterFill: '#6d7b74',
      coastLine: '#4a4337',
      riverLine: '#637169',
      biomes: {
        sandDesert: '#d8bc8b',
        rockyWilderness: '#b48d61',
        fertileAlluvial: '#8c9466',
        woodland: '#929164',
        riparianHalo: '#788055',
      },
    },
    backgroundColor: '#1b140d',
  },
};

export const BASEMAP_OPTIONS: Record<BasemapId, BasemapOption> = {
  'antique-relief': {
    id: 'antique-relief',
    labelKo: '성경 고지도 입체',
    shortLabelKo: '고지도 입체',
    description: '현대 도로·건물 없는 순수 DEM 고지도 입체 + 자연 해안선·호수 벡터',
    attribution: 'Elevation: AWS Terrarium · Water & Coastlines: Natural Earth (Public Domain)',
  },
};

export const BASEMAP_IDS: readonly BasemapId[] = ['antique-relief'];

export const AWS_TERRARIUM_SOURCE: RasterDEMSourceSpecification = {
  type: 'raster-dem',
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  encoding: 'terrarium',
  tileSize: 256,
  maxzoom: 15,
  attribution: 'Elevation: AWS Open Data Terrarium Tiles (Mapzen/Tilezen)',
};

function buildColorReliefExpression(
  stops: ReadonlyArray<readonly [number, string]>,
  dimForFocus: boolean,
): ExpressionSpecification {
  const flat: (string | number | string[])[] = ['interpolate', ['linear'], ['elevation']];
  for (const [elev, hex] of stops) {
    flat.push(elev, dimForFocus ? darkenHex(hex, 0.56) : hex);
  }
  return flat as unknown as ExpressionSpecification;
}

function darkenHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function buildBiomeColorExpression(
  biomes: AtmosphereBiomePalette,
  dimForFocus: boolean,
): ExpressionSpecification {
  const pick = (hex: string) => (dimForFocus ? darkenHex(hex, 0.56) : hex);
  return [
    'match',
    ['get', 'biome'],
    'sand-desert',
    pick(biomes.sandDesert),
    'rocky-wilderness',
    pick(biomes.rockyWilderness),
    'fertile-alluvial',
    pick(biomes.fertileAlluvial),
    'mediterranean-woodland',
    pick(biomes.woodland),
    pick(biomes.rockyWilderness),
  ] as unknown as ExpressionSpecification;
}

export function getBasemapLayerId(_basemapId: BasemapId): string {
  return COLOR_RELIEF_LAYER_ID;
}

export function clampExaggeration(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_TERRAIN_EXAGGERATION;
  return Math.min(MAX_TERRAIN_EXAGGERATION, Math.max(MIN_TERRAIN_EXAGGERATION, value));
}

export function buildBibleMapStyle(
  _basemapId: BasemapId,
  exaggeration: number = DEFAULT_TERRAIN_EXAGGERATION,
  atmosphere: AtmospherePreset = 'day',
  hillshadeEnabled: boolean = true,
): StyleSpecification {
  const safeExaggeration = clampExaggeration(exaggeration);
  const preset = ATMOSPHERE_PRESETS[atmosphere] ?? ATMOSPHERE_PRESETS.day;

  return {
    version: 8,
    name: 'Bible 3D Antique Relief',
    projection: {
      type: 'globe',
    },
    sky: preset.sky,
    sources: {
      [AWS_TERRARIUM_SOURCE_ID]: AWS_TERRARIUM_SOURCE,
      [WATER_POLYGONS_SOURCE_ID]: {
        type: 'geojson',
        data: '/data/geography/water-polygons.geojson',
        maxzoom: 11,
        tolerance: 0.45,
        buffer: 64,
        attribution: 'Water & Coastlines: Natural Earth (Public Domain)',
      },
      [BIOMES_SOURCE_ID]: {
        type: 'geojson',
        data: '/data/geography/biomes.geojson',
        maxzoom: 9,
        tolerance: 0.6,
        buffer: 64,
      },
      [BASE_RIVERS_SOURCE_ID]: {
        type: 'geojson',
        data: '/data/geography/ne-rivers.geojson',
        maxzoom: 11,
        tolerance: 0.45,
        buffer: 64,
        attribution: 'Rivers: Natural Earth 1:10m (Public Domain) & OpenStreetMap (ODbL 1.0)',
      },
      [BIBLICAL_RIVERS_SOURCE_ID]: {
        type: 'geojson',
        data: '/data/geography/waterways.geojson',
        maxzoom: 12,
        tolerance: 0.35,
        buffer: 64,
      },
      [RIVER_POLYGONS_SOURCE_ID]: {
        type: 'geojson',
        data: '/data/geography/river-polygons.geojson',
        maxzoom: 12,
        tolerance: 0.35,
        buffer: 64,
      },
    },
    layers: [
      {
        id: BACKGROUND_LAYER_ID,
        type: 'background',
        paint: {
          'background-color': preset.backgroundColor,
        },
      },
      {
        id: COLOR_RELIEF_LAYER_ID,
        type: 'color-relief',
        source: AWS_TERRARIUM_SOURCE_ID,
        paint: {
          'color-relief-color': buildColorReliefExpression(preset.relief.stops, false),
          'color-relief-opacity': preset.relief.opacity,
        },
      },
      // Soft antique-parchment biome tints BEFORE hillshade so 3D terrain shadows shine through.
      {
        id: BIOMES_FILL_LAYER_ID,
        type: 'fill',
        source: BIOMES_SOURCE_ID,
        paint: {
          'fill-color': buildBiomeColorExpression(preset.relief.biomes, false),
          'fill-opacity': [
            'match',
            ['get', 'biome'],
            'sand-desert',
            0.24,
            'rocky-wilderness',
            0.20,
            'fertile-alluvial',
            0.26,
            'mediterranean-woodland',
            0.18,
            0.18,
          ],
          'fill-antialias': true,
        },
      },
      {
        id: BIOMES_FEATHER_LAYER_ID,
        type: 'line',
        source: BIOMES_SOURCE_ID,
        maxzoom: 11.5,
        paint: {
          'line-color': buildBiomeColorExpression(preset.relief.biomes, false),
          'line-width': ['interpolate', ['linear'], ['zoom'], 3, 22, 6, 36, 9, 48],
          'line-blur': ['interpolate', ['linear'], ['zoom'], 3, 18, 6, 28, 9, 36],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 3, 0.22, 8.5, 0.2, 11, 0.04],
        } as {
          'line-color': ExpressionSpecification;
          'line-width': DataDrivenPropertyValueSpecification<number>;
          'line-blur': DataDrivenPropertyValueSpecification<number>;
          'line-opacity': DataDrivenPropertyValueSpecification<number>;
        },
      },
      {
        id: HILLSHADE_LAYER_ID,
        type: 'hillshade',
        source: AWS_TERRARIUM_SOURCE_ID,
        layout: {
          visibility: hillshadeEnabled ? 'visible' : 'none',
        },
        paint: {
          'hillshade-exaggeration': preset.hillshade.exaggeration,
          'hillshade-shadow-color': preset.hillshade.shadowColor,
          'hillshade-highlight-color': preset.hillshade.highlightColor,
          'hillshade-accent-color': preset.hillshade.accentColor,
          'hillshade-illumination-direction': preset.hillshade.illuminationDirection,
          'hillshade-illumination-anchor': 'map',
        },
      },
      // 4-tier hydrology drawn BEFORE water polygons so river mouths cleanly meet lakes/seas:
      // (1) Riparian green valley halo -> (2) Riverbank casing -> (3) Ranked stream lines -> (4) Tapered polygons
      {
        id: RIVER_RIPARIAN_LAYER_ID,
        type: 'line',
        source: BIBLICAL_RIVERS_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'river'],
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': preset.relief.biomes.riparianHalo,
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 4, 7, 9, 10, 15, 12, 20],
          'line-blur': ['interpolate', ['linear'], ['zoom'], 4, 3, 8, 6, 12, 9],
          'line-opacity': 0.26,
        } as {
          'line-color': string;
          'line-width': DataDrivenPropertyValueSpecification<number>;
          'line-blur': DataDrivenPropertyValueSpecification<number>;
          'line-opacity': number;
        },
      },
      {
        id: BASE_RIVERS_CASING_LAYER_ID,
        type: 'line',
        source: BASE_RIVERS_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': preset.relief.coastLine,
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3,
            ['match', ['get', 'widthClass'], 1, 2.0, 2, 1.5, 3, 1.1, 0.8],
            6,
            ['match', ['get', 'widthClass'], 1, 3.6, 2, 2.6, 3, 1.9, 1.3],
            10,
            ['match', ['get', 'widthClass'], 1, 5.8, 2, 4.2, 3, 3.0, 2.1],
          ],
          'line-opacity': 0.48,
        } as {
          'line-color': string;
          'line-width': DataDrivenPropertyValueSpecification<number>;
          'line-opacity': number;
        },
      },
      {
        id: BIBLICAL_RIVERS_CASING_LAYER_ID,
        type: 'line',
        source: BIBLICAL_RIVERS_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'river'],
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': preset.relief.coastLine,
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4,
            ['match', ['get', 'tier'], 'major', 2.6, 1.8],
            8,
            ['match', ['get', 'tier'], 'major', 4.6, 3.2],
            12,
            ['match', ['get', 'tier'], 'major', 7.4, 5.0],
          ],
          'line-opacity': 0.56,
        } as {
          'line-color': string;
          'line-width': DataDrivenPropertyValueSpecification<number>;
          'line-opacity': number;
        },
      },
      {
        id: BASE_RIVERS_LAYER_ID,
        type: 'line',
        source: BASE_RIVERS_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': preset.relief.waterFill,
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3,
            ['match', ['get', 'widthClass'], 1, 1.3, 2, 0.9, 3, 0.6, 0.4],
            6,
            ['match', ['get', 'widthClass'], 1, 2.5, 2, 1.7, 3, 1.1, 0.7],
            10,
            ['match', ['get', 'widthClass'], 1, 4.2, 2, 2.9, 3, 1.9, 1.2],
          ],
          'line-opacity': 0.88,
        } as {
          'line-color': string;
          'line-width': DataDrivenPropertyValueSpecification<number>;
          'line-opacity': number;
        },
      },
      {
        id: BIBLICAL_RIVERS_LAYER_ID,
        type: 'line',
        source: BIBLICAL_RIVERS_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'river'],
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': preset.relief.waterFill,
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            4,
            ['match', ['get', 'tier'], 'major', 1.7, 1.1],
            8,
            ['match', ['get', 'tier'], 'major', 3.2, 2.1],
            12,
            ['match', ['get', 'tier'], 'major', 5.2, 3.4],
          ],
          'line-opacity': 0.92,
        } as {
          'line-color': string;
          'line-width': DataDrivenPropertyValueSpecification<number>;
          'line-opacity': number;
        },
      },
      {
        id: RIVER_POLYGONS_FILL_LAYER_ID,
        type: 'fill',
        source: RIVER_POLYGONS_SOURCE_ID,
        paint: {
          'fill-color': preset.relief.waterFill,
          'fill-opacity': 0.95,
          'fill-antialias': true,
        },
      },
      {
        id: RIVER_POLYGONS_LINE_LAYER_ID,
        type: 'line',
        source: RIVER_POLYGONS_SOURCE_ID,
        paint: {
          'line-color': preset.relief.coastLine,
          'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.5, 8, 1.0, 12, 1.5],
          'line-opacity': 0.68,
        },
      },
      {
        id: WATER_FILL_LAYER_ID,
        type: 'fill',
        source: WATER_POLYGONS_SOURCE_ID,
        paint: {
          'fill-color': preset.relief.waterFill,
          'fill-opacity': 0.96,
          'fill-antialias': true,
        },
      },
      {
        id: WATER_LINE_LAYER_ID,
        type: 'line',
        source: WATER_POLYGONS_SOURCE_ID,
        paint: {
          'line-color': preset.relief.coastLine,
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.7, 7, 1.2, 11, 1.8],
          'line-opacity': 0.78,
        },
      },
    ],
    terrain: {
      source: AWS_TERRARIUM_SOURCE_ID,
      exaggeration: safeExaggeration,
    },
  };
}

/** Retained as a safe no-op for the single native antique-relief style. */
export function switchBasemapLayer(_map: MapLibreMap, _basemapId: BasemapId): void {
  // Single native `antique-relief` style; 2D/3D is toggled via terrain exaggeration & pitch.
}

/**
 * Applies native GPU color-relief & water toning for atmosphere presets and
 * optional documentary journey spotlight dimming (zero CSS filter offscreen copies).
 */
export function applyBasemapColorGrading(
  map: MapLibreMap,
  preset: AtmospherePreset,
  journeyFocus: boolean,
): void {
  if (!map.getStyle()) return;
  const config = ATMOSPHERE_PRESETS[preset] ?? ATMOSPHERE_PRESETS.day;

  if (map.getLayer(COLOR_RELIEF_LAYER_ID)) {
    map.setPaintProperty(
      COLOR_RELIEF_LAYER_ID,
      'color-relief-color',
      buildColorReliefExpression(config.relief.stops, journeyFocus),
    );
    map.setPaintProperty(COLOR_RELIEF_LAYER_ID, 'color-relief-opacity', config.relief.opacity);
  }
  if (map.getLayer(BIOMES_FILL_LAYER_ID)) {
    map.setPaintProperty(
      BIOMES_FILL_LAYER_ID,
      'fill-color',
      buildBiomeColorExpression(config.relief.biomes, journeyFocus),
    );
  }
  if (map.getLayer(BIOMES_FEATHER_LAYER_ID)) {
    map.setPaintProperty(
      BIOMES_FEATHER_LAYER_ID,
      'line-color',
      buildBiomeColorExpression(config.relief.biomes, journeyFocus),
    );
  }
  const waterFill = journeyFocus ? darkenHex(config.relief.waterFill, 0.56) : config.relief.waterFill;
  const coastLine = journeyFocus ? darkenHex(config.relief.coastLine, 0.58) : config.relief.coastLine;
  const riparianHalo = journeyFocus
    ? darkenHex(config.relief.biomes.riparianHalo, 0.58)
    : config.relief.biomes.riparianHalo;

  if (map.getLayer(RIVER_RIPARIAN_LAYER_ID)) {
    map.setPaintProperty(RIVER_RIPARIAN_LAYER_ID, 'line-color', riparianHalo);
  }
  if (map.getLayer(BASE_RIVERS_CASING_LAYER_ID)) {
    map.setPaintProperty(BASE_RIVERS_CASING_LAYER_ID, 'line-color', coastLine);
  }
  if (map.getLayer(BIBLICAL_RIVERS_CASING_LAYER_ID)) {
    map.setPaintProperty(BIBLICAL_RIVERS_CASING_LAYER_ID, 'line-color', coastLine);
  }
  if (map.getLayer(BASE_RIVERS_LAYER_ID)) {
    map.setPaintProperty(BASE_RIVERS_LAYER_ID, 'line-color', waterFill);
  }
  if (map.getLayer(BIBLICAL_RIVERS_LAYER_ID)) {
    map.setPaintProperty(BIBLICAL_RIVERS_LAYER_ID, 'line-color', waterFill);
  }
  if (map.getLayer(RIVER_POLYGONS_FILL_LAYER_ID)) {
    map.setPaintProperty(RIVER_POLYGONS_FILL_LAYER_ID, 'fill-color', waterFill);
  }
  if (map.getLayer(RIVER_POLYGONS_LINE_LAYER_ID)) {
    map.setPaintProperty(RIVER_POLYGONS_LINE_LAYER_ID, 'line-color', coastLine);
  }
  if (map.getLayer(WATER_FILL_LAYER_ID)) {
    map.setPaintProperty(WATER_FILL_LAYER_ID, 'fill-color', waterFill);
  }
  if (map.getLayer(WATER_LINE_LAYER_ID)) {
    map.setPaintProperty(WATER_LINE_LAYER_ID, 'line-color', coastLine);
  }
}

/**
 * Applies sky, hillshade lighting, native color-relief/water ramp, and space backdrop
 * for the chosen atmosphere preset without reloading the map style.
 */
export function applyAtmospherePreset(
  map: MapLibreMap,
  preset: AtmospherePreset,
  journeyFocus: boolean = false,
): void {
  if (!map.getStyle()) return;
  const config = ATMOSPHERE_PRESETS[preset] ?? ATMOSPHERE_PRESETS.day;

  if (typeof map.setSky === 'function') {
    try {
      map.setSky(config.sky);
    } catch {
      // Ignore sky setter errors if style is transitioning
    }
  }

  if (map.getLayer(HILLSHADE_LAYER_ID)) {
    map.setPaintProperty(HILLSHADE_LAYER_ID, 'hillshade-exaggeration', config.hillshade.exaggeration);
    map.setPaintProperty(HILLSHADE_LAYER_ID, 'hillshade-shadow-color', config.hillshade.shadowColor);
    map.setPaintProperty(HILLSHADE_LAYER_ID, 'hillshade-highlight-color', config.hillshade.highlightColor);
    map.setPaintProperty(HILLSHADE_LAYER_ID, 'hillshade-accent-color', config.hillshade.accentColor);
    map.setPaintProperty(
      HILLSHADE_LAYER_ID,
      'hillshade-illumination-direction',
      config.hillshade.illuminationDirection,
    );
  }

  applyBasemapColorGrading(map, preset, journeyFocus);

  if (map.getLayer(BACKGROUND_LAYER_ID)) {
    map.setPaintProperty(BACKGROUND_LAYER_ID, 'background-color', config.backgroundColor);
  }
}

/**
 * Safely toggles DEM hillshade overlay visibility without resetting terrain or markers.
 */
export function setHillshadeVisibility(map: MapLibreMap, enabled: boolean): void {
  if (!map.getStyle() || !map.getLayer(HILLSHADE_LAYER_ID)) return;
  const visibility = enabled ? 'visible' : 'none';
  if (map.getLayoutProperty(HILLSHADE_LAYER_ID, 'visibility') !== visibility) {
    map.setLayoutProperty(HILLSHADE_LAYER_ID, 'visibility', visibility);
  }
}

export function isWebGLSupported(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    if (typeof canvas.getContext !== 'function') {
      return false;
    }

    const gl2 = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (gl2 && typeof gl2.isContextLost === 'function' && !gl2.isContextLost()) {
      return true;
    }

    const gl =
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl', { failIfMajorPerformanceCaveat: false });

    if (!gl) return false;
    const renderingContext = gl as WebGLRenderingContext;
    if (typeof renderingContext.isContextLost === 'function') {
      return !renderingContext.isContextLost();
    }
    return true;
  } catch {
    return false;
  }
}
