import type {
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
  tiles: string[];
  tileSize: number;
  maxzoom: number;
  attribution: string;
}

export interface AtmosphereHillshadeConfig {
  exaggeration: number;
  shadowColor: string;
  highlightColor: string;
  accentColor: string;
  illuminationDirection: number;
}

export interface AtmosphereRasterGrading {
  saturation: number;
  contrast: number;
  brightnessMax: number;
  brightnessMin: number;
  hueRotate: number;
}

export interface AtmosphereConfig {
  id: AtmospherePreset;
  labelKo: string;
  shortLabelKo: string;
  description: string;
  sky: SkySpecification;
  hillshade: AtmosphereHillshadeConfig;
  rasterGrading: AtmosphereRasterGrading;
  backgroundColor: string;
}

export const AWS_TERRARIUM_SOURCE_ID = 'aws-terrain';
export const HILLSHADE_LAYER_ID = 'terrain-hillshade';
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
    description: '산맥과 계곡 윤곽이 또렷하게 드러나는 선명한 한낮 하늘',
    sky: {
      'sky-color': '#102a49',
      'sky-horizon-blend': 0.55,
      'horizon-color': '#8bb7dd',
      'horizon-fog-blend': 0.72,
      'fog-color': '#cfe0ee',
      'fog-ground-blend': 0.42,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.9, 11, 0.35, 13, 0],
    },
    hillshade: {
      exaggeration: 0.46,
      shadowColor: '#1f2c3d',
      highlightColor: '#fff9eb',
      accentColor: '#4b5563',
      illuminationDirection: 315,
    },
    rasterGrading: { saturation: 0.06, contrast: 0.04, brightnessMax: 1.0, brightnessMin: 0.0, hueRotate: 0 },
    backgroundColor: '#0b1929',
  },
  dawn: {
    id: 'dawn',
    labelKo: '새벽 안개',
    shortLabelKo: '새벽',
    description: '갈릴리 새벽을 닮은 청아한 푸른빛과 분홍빛 지평선',
    sky: {
      'sky-color': '#1b2b4d',
      'sky-horizon-blend': 0.62,
      'horizon-color': '#e5a6a8',
      'horizon-fog-blend': 0.78,
      'fog-color': '#cad8eb',
      'fog-ground-blend': 0.58,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.92, 11, 0.48, 13, 0.12],
    },
    hillshade: {
      exaggeration: 0.48,
      shadowColor: '#21304f',
      highlightColor: '#ffd9cc',
      accentColor: '#5f7299',
      illuminationDirection: 95,
    },
    rasterGrading: { saturation: -0.08, contrast: 0.04, brightnessMax: 0.92, brightnessMin: 0.0, hueRotate: -8 },
    backgroundColor: '#0f1830',
  },
  sunset: {
    id: 'sunset',
    labelKo: '붉은 노을',
    shortLabelKo: '노을',
    description: '유다 광야와 예루살렘을 황금빛으로 물들이는 골든아워',
    sky: {
      'sky-color': '#2c1d3d',
      'sky-horizon-blend': 0.68,
      'horizon-color': '#f09a59',
      'horizon-fog-blend': 0.8,
      'fog-color': '#f4cfa0',
      'fog-ground-blend': 0.52,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.92, 11, 0.45, 13, 0.1],
    },
    hillshade: {
      exaggeration: 0.56,
      shadowColor: '#3b2024',
      highlightColor: '#ffd08a',
      accentColor: '#9e4f2f',
      illuminationDirection: 260,
    },
    rasterGrading: { saturation: 0.18, contrast: 0.08, brightnessMax: 0.94, brightnessMin: 0.0, hueRotate: -10 },
    backgroundColor: '#170f21',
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
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.85, 11, 0.38, 13, 0.08],
    },
    hillshade: {
      exaggeration: 0.44,
      shadowColor: '#070d1f',
      highlightColor: '#c2d6f5',
      accentColor: '#2d3f68',
      illuminationDirection: 220,
    },
    rasterGrading: { saturation: -0.35, contrast: 0.12, brightnessMax: 0.66, brightnessMin: 0.0, hueRotate: 8 },
    backgroundColor: '#040711',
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
      'fog-color': '#dcc7a6',
      'fog-ground-blend': 0.52,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.88, 11, 0.42, 13, 0.06],
    },
    hillshade: {
      exaggeration: 0.52,
      shadowColor: '#3a2a1c',
      highlightColor: '#f7e6c4',
      accentColor: '#785b3a',
      illuminationDirection: 305,
    },
    rasterGrading: { saturation: -0.45, contrast: 0.06, brightnessMax: 0.92, brightnessMin: 0.02, hueRotate: -6 },
    backgroundColor: '#1b140d',
  },
};

export const BASEMAP_OPTIONS: Record<BasemapId, BasemapOption> = {
  'esri-satellite': {
    id: 'esri-satellite',
    labelKo: 'Esri 위성 영상',
    shortLabelKo: 'Esri 위성',
    description: '고해상도 위성 영상 (기본, 줌 18 지원)',
    tiles: [
      'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    maxzoom: 18,
    attribution:
      'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
  },
  'eox-sentinel2': {
    id: 'eox-sentinel2',
    labelKo: 'EOX Sentinel-2',
    shortLabelKo: 'Sentinel-2',
    description: '구름 없는 균일 색감 위성 지도 (줌 13 권장)',
    tiles: [
      'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg',
    ],
    tileSize: 256,
    maxzoom: 13,
    attribution:
      'Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data)',
  },
  'esri-shaded-relief': {
    id: 'esri-shaded-relief',
    labelKo: '2D 성경 지형도',
    shortLabelKo: '지형도',
    description: '현대 도로·라벨 없는 산맥·계곡 음영 지형도 (성경 지도책 감성)',
    tiles: [
      'https://services.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    maxzoom: 13,
    attribution: 'Tiles © Esri — World Shaded Relief',
  },
};

export const BASEMAP_IDS: readonly BasemapId[] = [
  'esri-satellite',
  'eox-sentinel2',
  'esri-shaded-relief',
];

export const AWS_TERRARIUM_SOURCE: RasterDEMSourceSpecification = {
  type: 'raster-dem',
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  encoding: 'terrarium',
  tileSize: 256,
  maxzoom: 15,
  attribution: 'Elevation: AWS Open Data Terrarium Tiles (Mapzen/Tilezen)',
};

export function getBasemapLayerId(basemapId: BasemapId): string {
  return `basemap-${basemapId}`;
}

export function clampExaggeration(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_TERRAIN_EXAGGERATION;
  return Math.min(MAX_TERRAIN_EXAGGERATION, Math.max(MIN_TERRAIN_EXAGGERATION, value));
}

export function buildBibleMapStyle(
  basemapId: BasemapId,
  exaggeration: number = DEFAULT_TERRAIN_EXAGGERATION,
  atmosphere: AtmospherePreset = 'day',
  hillshadeEnabled: boolean = true,
): StyleSpecification {
  const safeExaggeration = clampExaggeration(exaggeration);
  const preset = ATMOSPHERE_PRESETS[atmosphere] ?? ATMOSPHERE_PRESETS.day;

  return {
    version: 8,
    name: 'Bible 3D Globe',
    projection: {
      type: 'globe',
    },
    sky: preset.sky,
    sources: {
      'esri-satellite': {
        type: 'raster',
        tiles: BASEMAP_OPTIONS['esri-satellite'].tiles,
        tileSize: BASEMAP_OPTIONS['esri-satellite'].tileSize,
        maxzoom: BASEMAP_OPTIONS['esri-satellite'].maxzoom,
        attribution: BASEMAP_OPTIONS['esri-satellite'].attribution,
      },
      'eox-sentinel2': {
        type: 'raster',
        tiles: BASEMAP_OPTIONS['eox-sentinel2'].tiles,
        tileSize: BASEMAP_OPTIONS['eox-sentinel2'].tileSize,
        maxzoom: BASEMAP_OPTIONS['eox-sentinel2'].maxzoom,
        attribution: BASEMAP_OPTIONS['eox-sentinel2'].attribution,
      },
      'esri-shaded-relief': {
        type: 'raster',
        tiles: BASEMAP_OPTIONS['esri-shaded-relief'].tiles,
        tileSize: BASEMAP_OPTIONS['esri-shaded-relief'].tileSize,
        maxzoom: BASEMAP_OPTIONS['esri-shaded-relief'].maxzoom,
        attribution: BASEMAP_OPTIONS['esri-shaded-relief'].attribution,
      },
      [AWS_TERRARIUM_SOURCE_ID]: AWS_TERRARIUM_SOURCE,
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
        id: getBasemapLayerId('esri-satellite'),
        type: 'raster',
        source: 'esri-satellite',
        layout: {
          visibility: basemapId === 'esri-satellite' ? 'visible' : 'none',
        },
        paint: {
          'raster-fade-duration': 200,
        },
      },
      {
        id: getBasemapLayerId('eox-sentinel2'),
        type: 'raster',
        source: 'eox-sentinel2',
        layout: {
          visibility: basemapId === 'eox-sentinel2' ? 'visible' : 'none',
        },
        paint: {
          'raster-fade-duration': 200,
        },
      },
      {
        id: getBasemapLayerId('esri-shaded-relief'),
        type: 'raster',
        source: 'esri-shaded-relief',
        layout: {
          visibility: basemapId === 'esri-shaded-relief' ? 'visible' : 'none',
        },
        paint: {
          'raster-fade-duration': 200,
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
    ],
    terrain: {
      source: AWS_TERRARIUM_SOURCE_ID,
      exaggeration: safeExaggeration,
    },
  };
}

/**
 * Safely toggles pre-registered satellite raster layer visibility so terrain,
 * markers, and active camera transitions never flicker or reset.
 */
export function switchBasemapLayer(map: MapLibreMap, basemapId: BasemapId): void {
  if (!map.getStyle()) return;

  for (const id of BASEMAP_IDS) {
    const layerId = getBasemapLayerId(id);
    if (!map.getLayer(layerId)) continue;
    const visibility = id === basemapId ? 'visible' : 'none';
    if (map.getLayoutProperty(layerId, 'visibility') !== visibility) {
      map.setLayoutProperty(layerId, 'visibility', visibility);
    }
  }
}

/**
 * Applies native GPU raster color grading for atmosphere presets and optional
 * documentary journey spotlight dimming (zero CSS filter offscreen copies).
 */
export function applyBasemapColorGrading(
  map: MapLibreMap,
  preset: AtmospherePreset,
  journeyFocus: boolean,
): void {
  if (!map.getStyle()) return;
  const config = ATMOSPHERE_PRESETS[preset] ?? ATMOSPHERE_PRESETS.day;
  const grading = journeyFocus
    ? {
        saturation: -0.6,
        contrast: -0.04,
        brightnessMax: Math.min(config.rasterGrading.brightnessMax, 0.56),
        brightnessMin: 0.0,
        hueRotate: config.rasterGrading.hueRotate * 0.4,
      }
    : config.rasterGrading;

  for (const id of BASEMAP_IDS) {
    const layerId = getBasemapLayerId(id);
    if (!map.getLayer(layerId)) continue;
    map.setPaintProperty(layerId, 'raster-saturation', grading.saturation);
    map.setPaintProperty(layerId, 'raster-contrast', grading.contrast);
    map.setPaintProperty(layerId, 'raster-brightness-max', grading.brightnessMax);
    map.setPaintProperty(layerId, 'raster-brightness-min', grading.brightnessMin);
    map.setPaintProperty(layerId, 'raster-hue-rotate', grading.hueRotate);
  }
}

/**
 * Applies sky, hillshade lighting, native raster grading, and deep-space backdrop color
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
