import type {
  Map as MapLibreMap,
  RasterDEMSourceSpecification,
  StyleSpecification,
} from 'maplibre-gl';
import type { BasemapId } from '../../types/bibleMap';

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

export const AWS_TERRARIUM_SOURCE_ID = 'aws-terrain';

export const DEFAULT_TERRAIN_EXAGGERATION = 1.8;
export const MIN_TERRAIN_EXAGGERATION = 1.0;
export const MAX_TERRAIN_EXAGGERATION = 3.5;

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
};

export const BASEMAP_IDS: readonly BasemapId[] = ['esri-satellite', 'eox-sentinel2'];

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
): StyleSpecification {
  const safeExaggeration = clampExaggeration(exaggeration);

  return {
    version: 8,
    name: 'Bible 3D Globe',
    projection: {
      type: 'globe',
    },
    sky: {
      'sky-color': '#10243d',
      'sky-horizon-blend': 0.55,
      'horizon-color': '#7ea6cc',
      'horizon-fog-blend': 0.72,
      'fog-color': '#c7d6e4',
      'fog-ground-blend': 0.45,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 7, 0.9, 11, 0.35, 13, 0],
    },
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
      [AWS_TERRARIUM_SOURCE_ID]: AWS_TERRARIUM_SOURCE,
    },
    layers: [
      {
        id: 'background-space',
        type: 'background',
        paint: {
          'background-color': '#0b1929',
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
