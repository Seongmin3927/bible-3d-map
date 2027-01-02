import { useEffect, useRef } from 'react';
import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import type { BiblePlace, PlaceCertainty, VerseTranslation } from '../../types/bibleMap';
import { loadGeoJson } from '../../utils/geoJsonLoader';

export interface GeographyFeatureInfo {
  id: string;
  nameKo: string;
  nameEn: string;
  kind: string;
  summary: string;
  verseRef?: string;
  verseText?: string;
  verseTranslation?: VerseTranslation;
  certainty?: PlaceCertainty;
}

export interface GeographyOverlayLayerProps {
  map: MapLibreMap | null;
  showLandforms: boolean;
  showWaterways: boolean;
  showAncientRoads: boolean;
  roadEraFilter?: 'all' | 'old-testament' | 'new-testament';
  visiblePlaces: readonly BiblePlace[];
  onSelectFeature?: (info: GeographyFeatureInfo | null) => void;
  onError?: (message: string | null) => void;
}

const ANCHOR_IDS = [
  'bible-anchor-fills',
  'bible-anchor-borders',
  'bible-anchor-waterways',
  'bible-anchor-roads',
  'bible-anchor-routes',
  'bible-anchor-labels',
] as const;

const LANDFORMS_SRC = 'bible-geo-landforms-src';
const LANDFORMS_FILL = 'bible-geo-landforms-fill';
const LANDFORMS_LINE = 'bible-geo-landforms-line';
const LANDFORMS_LABEL_SRC = 'bible-geo-landforms-lbl-src';
const LANDFORMS_LABEL = 'bible-geo-landforms-lbl';

const WATERWAYS_SRC = 'bible-geo-waterways-src';
const WATERWAYS_LINE = 'bible-geo-waterways-line';
const WATERWAYS_LABEL_SRC = 'bible-geo-waterways-lbl-src';
const WATERWAYS_LABEL = 'bible-geo-waterways-lbl';

const ROADS_SRC = 'bible-geo-roads-src';
const ROADS_LINE = 'bible-geo-roads-line';
const AWMC_ROADS_SRC = 'bible-geo-awmc-roads-src';
const AWMC_ROADS_LINE = 'bible-geo-awmc-roads-line';
const ROADS_LABEL_SRC = 'bible-geo-roads-lbl-src';
const ROADS_LABEL = 'bible-geo-roads-lbl';

let cachedAwmcRoadsFcPromise: Promise<GeoJSON.FeatureCollection> | null = null;
function loadAwmcRoadWebGeoJson(): Promise<GeoJSON.FeatureCollection> {
  if (cachedAwmcRoadsFcPromise) return cachedAwmcRoadsFcPromise;
  cachedAwmcRoadsFcPromise = fetch('/data/geography/awmc-roads-network.json')
    .then(async (res) => {
      if (!res.ok) return { type: 'FeatureCollection', features: [] } as GeoJSON.FeatureCollection;
      const data = (await res.json()) as { lines?: [number, number][][] };
      return {
        type: 'FeatureCollection',
        features: (data.lines ?? []).map((coords, idx) => ({
          type: 'Feature',
          properties: { id: `awmc-${idx}` },
          geometry: { type: 'LineString', coordinates: coords },
        })),
      } as GeoJSON.FeatureCollection;
    })
    .catch(() => {
      cachedAwmcRoadsFcPromise = null;
      return { type: 'FeatureCollection', features: [] } as GeoJSON.FeatureCollection;
    });
  return cachedAwmcRoadsFcPromise;
}

const PIN_RESERVE_SRC = 'bible-geo-pin-reserve-src';
const PIN_RESERVE_LAYER = 'bible-geo-pin-reserve-lbl';

const CLICKABLE_PRIORITY = [
  LANDFORMS_LABEL,
  WATERWAYS_LABEL,
  ROADS_LABEL,
  ROADS_LINE,
  WATERWAYS_LINE,
] as const;

const FONT_STACK = ['Pretendard Variable', 'Noto Sans KR', 'sans-serif'];

function ensureAnchorLayers(map: MapLibreMap): void {
  if (!map.getStyle()) return;
  for (const id of ANCHOR_IDS) {
    if (!map.getLayer(id)) {
      map.addLayer({
        id,
        type: 'background',
        paint: { 'background-opacity': 0 },
      });
    }
  }
}

function buildLabelPoints(
  fc: GeoJSON.FeatureCollection,
  filterFn?: (props: Record<string, unknown>) => boolean,
): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (const feat of fc.features) {
    const props = (feat.properties ?? {}) as Record<string, unknown>;
    if (filterFn && !filterFn(props)) continue;
    const lng = Number(props.labelLng);
    const lat = Number(props.labelLat);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
    features.push({
      type: 'Feature',
      properties: { ...props },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    });
  }
  return { type: 'FeatureCollection', features };
}

function featureToInfo(props: Record<string, unknown>): GeographyFeatureInfo | null {
  const id = String(props.id ?? '');
  const nameKo = String(props.nameKo ?? '');
  if (!id || !nameKo) return null;
  return {
    id,
    nameKo,
    nameEn: String(props.nameEn ?? ''),
    kind: String(props.kind ?? 'region'),
    summary: String(props.summary ?? ''),
    verseRef: props.verseRef ? String(props.verseRef) : undefined,
    verseText: props.verseText ? String(props.verseText) : undefined,
    verseTranslation: (props.verseTranslation as VerseTranslation | undefined) ?? 'SUMMARY',
    certainty: (props.certainty as PlaceCertainty | undefined) ?? 'probable',
  };
}

async function warmKoreanGlyphs(fc: GeoJSON.FeatureCollection): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  const text = fc.features
    .map((f) => String(f.properties?.nameKo ?? ''))
    .join('');
  if (!text) return;
  try {
    await Promise.race([
      document.fonts.load('600 13px "Pretendard Variable"', text),
      new Promise<void>((r) => window.setTimeout(r, 900)),
    ]);
  } catch {
    // Fallback to browser default local font
  }
}

function safeRemove(map: MapLibreMap, layers: string[], sources: string[]): void {
  for (const id of layers) {
    try {
      if (map.getLayer(id)) map.removeLayer(id);
    } catch {
      // Ignore disposed
    }
  }
  for (const id of sources) {
    try {
      if (map.getSource(id)) map.removeSource(id);
    } catch {
      // Ignore disposed
    }
  }
}

export function GeographyOverlayLayer({
  map,
  showLandforms,
  showWaterways,
  showAncientRoads,
  roadEraFilter = 'all',
  visiblePlaces,
  onSelectFeature,
  onError,
}: GeographyOverlayLayerProps) {
  const onSelectRef = useRef(onSelectFeature);
  onSelectRef.current = onSelectFeature;

  // Create anchors & single priority-ordered click handler once per map
  useEffect(() => {
    if (!map) return;

    const setupAnchors = () => {
      try {
        ensureAnchorLayers(map);
      } catch {
        // Ignore teardown
      }
    };

    if (map.isStyleLoaded()) setupAnchors();
    else map.once('load', setupAnchors);
    map.on('styledata', setupAnchors);

    const handleClick = (e: MapMouseEvent) => {
      const placeLayers = ['place-pins-layer', 'place-labels-layer'].filter((id) => {
        try {
          return Boolean(map.getLayer(id));
        } catch {
          return false;
        }
      });
      if (placeLayers.length > 0) {
        try {
          if (map.queryRenderedFeatures(e.point, { layers: placeLayers }).length > 0) {
            return;
          }
        } catch {
          // Ignore query errors on transitioning style
        }
      }

      const existingLayers = CLICKABLE_PRIORITY.filter((id) => {
        try {
          return Boolean(map.getLayer(id));
        } catch {
          return false;
        }
      });
      if (existingLayers.length === 0) return;

      const bbox: [[number, number], [number, number]] = [
        [e.point.x - 6, e.point.y - 6],
        [e.point.x + 6, e.point.y + 6],
      ];
      let hits: GeoJSON.Feature[] = [];
      try {
        hits = map.queryRenderedFeatures(bbox, { layers: existingLayers });
      } catch {
        return;
      }
      if (hits.length === 0) return;

      // Pick highest-priority feature hit
      for (const layerId of existingLayers) {
        const hit = hits.find(
          (f) => (f as { layer?: { id?: string } }).layer?.id === layerId,
        );
        if (hit && hit.properties) {
          const info = featureToInfo(hit.properties as Record<string, unknown>);
          if (info) {
            onSelectRef.current?.(info);
            return;
          }
        }
      }
    };

    map.on('click', handleClick);

    return () => {
      map.off('load', setupAnchors);
      map.off('styledata', setupAnchors);
      map.off('click', handleClick);
    };
  }, [map]);

  // Transparent pin-reservation symbol layer so MapLibre TinySDF labels avoid city pins
  useEffect(() => {
    if (!map) return;
    const anyActive = showLandforms || showWaterways || showAncientRoads;
    if (!anyActive) {
      safeRemove(map, [PIN_RESERVE_LAYER], [PIN_RESERVE_SRC]);
      return;
    }

    const syncReserve = () => {
      try {
        ensureAnchorLayers(map);
        const fc: GeoJSON.FeatureCollection = {
          type: 'FeatureCollection',
          features: visiblePlaces.map((p) => ({
            type: 'Feature',
            properties: { nameKo: p.nameKo },
            geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
          })),
        };
        const existing = map.getSource(PIN_RESERVE_SRC) as GeoJSONSource | undefined;
        if (existing) {
          existing.setData(fc);
        } else {
          map.addSource(PIN_RESERVE_SRC, { type: 'geojson', data: fc });
          map.addLayer({
            id: PIN_RESERVE_LAYER,
            type: 'symbol',
            source: PIN_RESERVE_SRC,
            layout: {
              'text-field': ['get', 'nameKo'],
              'text-font': FONT_STACK,
              'text-size': 12,
              'text-offset': [0, -1.6],
              'text-padding': 6,
              'text-allow-overlap': true,
              'text-ignore-placement': false,
            },
            paint: {
              'text-opacity': 0,
            },
          });
        }
      } catch {
        // Ignore teardown
      }
    };

    if (map.isStyleLoaded()) syncReserve();
    else map.once('load', syncReserve);

    return () => {
      map.off('load', syncReserve);
    };
  }, [map, visiblePlaces, showLandforms, showWaterways, showAncientRoads]);

  // 1. Landforms (polygons + subtle dashed outline + TinySDF symbol labels)
  useEffect(() => {
    if (!map) return;
    let cancelled = false;
    if (!showLandforms) {
      safeRemove(
        map,
        [LANDFORMS_LABEL, LANDFORMS_LINE, LANDFORMS_FILL],
        [LANDFORMS_LABEL_SRC, LANDFORMS_SRC],
      );
      return;
    }

    void loadGeoJson('/data/geography/landforms.geojson?v=1')
      .then(async (fc) => {
        await warmKoreanGlyphs(fc);
        if (cancelled || !map.getStyle()) return;
        ensureAnchorLayers(map);
        const lblData = buildLabelPoints(fc);

        const polySrc = map.getSource(LANDFORMS_SRC) as GeoJSONSource | undefined;
        if (polySrc) {
          polySrc.setData(fc);
        } else {
          map.addSource(LANDFORMS_SRC, { type: 'geojson', data: fc });
          map.addLayer(
            {
              id: LANDFORMS_FILL,
              type: 'fill',
              source: LANDFORMS_SRC,
              paint: {
                'fill-color': ['coalesce', ['get', 'color'], '#c9b086'],
                'fill-opacity': 0.12,
              },
            },
            'bible-anchor-borders',
          );
          map.addLayer(
            {
              id: LANDFORMS_LINE,
              type: 'line',
              source: LANDFORMS_SRC,
              paint: {
                'line-color': ['coalesce', ['get', 'color'], '#c9b086'],
                'line-width': 1.1,
                'line-opacity': 0.38,
                'line-dasharray': [3, 3],
              },
            },
            'bible-anchor-borders',
          );
        }

        const lblSrc = map.getSource(LANDFORMS_LABEL_SRC) as GeoJSONSource | undefined;
        if (lblSrc) {
          lblSrc.setData(lblData);
        } else {
          map.addSource(LANDFORMS_LABEL_SRC, { type: 'geojson', data: lblData });
          map.addLayer(
            {
              id: LANDFORMS_LABEL,
              type: 'symbol',
              source: LANDFORMS_LABEL_SRC,
              layout: {
                'text-field': ['get', 'nameKo'],
                'text-font': FONT_STACK,
                'text-size': [
                  'case',
                  ['==', ['get', 'tier'], 'major'],
                  13,
                  11,
                ],
                'text-letter-spacing': 0.12,
                'text-padding': 10,
                'symbol-sort-key': [
                  'case',
                  ['==', ['get', 'tier'], 'major'],
                  1,
                  5,
                ],
              },
              paint: {
                'text-color': ['coalesce', ['get', 'color'], '#e5d4b3'],
                'text-opacity': [
                  'step',
                  ['zoom'],
                  0,
                  5.2,
                  ['case', ['==', ['get', 'tier'], 'major'], 0.85, 0],
                  6.6,
                  0.82,
                ],
                'text-halo-color': 'rgba(10, 10, 14, 0.88)',
                'text-halo-width': 1.6,
              },
            },
            PIN_RESERVE_LAYER && map.getLayer(PIN_RESERVE_LAYER) ? PIN_RESERVE_LAYER : undefined,
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load landforms GeoJSON:', err);
          onError?.('자연 지형 데이터를 불러오지 못했습니다.');
        }
      });

    return () => {
      cancelled = true;
      safeRemove(
        map,
        [LANDFORMS_LABEL, LANDFORMS_LINE, LANDFORMS_FILL],
        [LANDFORMS_LABEL_SRC, LANDFORMS_SRC],
      );
    };
  }, [map, showLandforms, onError]);

  // 2. Waterways & Valleys (lines + TinySDF labels, deduplicating active place pins)
  useEffect(() => {
    if (!map) return;
    let cancelled = false;
    if (!showWaterways) {
      safeRemove(map, [WATERWAYS_LABEL, WATERWAYS_LINE], [WATERWAYS_LABEL_SRC, WATERWAYS_SRC]);
      return;
    }

    const visiblePlaceIds = new Set(visiblePlaces.map((p) => p.id));

    void loadGeoJson('/data/geography/waterways.geojson?v=1')
      .then(async (fc) => {
        await warmKoreanGlyphs(fc);
        if (cancelled || !map.getStyle()) return;
        ensureAnchorLayers(map);
        const lblData = buildLabelPoints(fc, (props) => {
          const rel = props.relatedPlaceId;
          return !(typeof rel === 'string' && visiblePlaceIds.has(rel));
        });

        const src = map.getSource(WATERWAYS_SRC) as GeoJSONSource | undefined;
        if (src) {
          src.setData(fc);
        } else {
          map.addSource(WATERWAYS_SRC, { type: 'geojson', data: fc });
          map.addLayer(
            {
              id: WATERWAYS_LINE,
              type: 'line',
              source: WATERWAYS_SRC,
              filter: ['==', ['geometry-type'], 'LineString'],
              layout: { 'line-cap': 'round', 'line-join': 'round' },
              paint: {
                'line-color': ['coalesce', ['get', 'color'], '#5fb7e8'],
                'line-width': [
                  'case',
                  ['==', ['get', 'kind'], 'valley'],
                  2.0,
                  2.6,
                ],
                'line-opacity': 0.78,
                'line-dasharray': [
                  'case',
                  ['==', ['get', 'kind'], 'valley'],
                  ['literal', [3, 2]],
                  ['literal', [1, 0]],
                ],
              },
            },
            'bible-anchor-roads',
          );
        }

        const lblSrc = map.getSource(WATERWAYS_LABEL_SRC) as GeoJSONSource | undefined;
        if (lblSrc) {
          lblSrc.setData(lblData);
        } else {
          map.addSource(WATERWAYS_LABEL_SRC, { type: 'geojson', data: lblData });
          map.addLayer(
            {
              id: WATERWAYS_LABEL,
              type: 'symbol',
              source: WATERWAYS_LABEL_SRC,
              layout: {
                'text-field': ['get', 'nameKo'],
                'text-font': FONT_STACK,
                'text-size': [
                  'case',
                  ['==', ['get', 'tier'], 'major'],
                  12.5,
                  11,
                ],
                'text-letter-spacing': 0.08,
                'text-padding': 8,
                'symbol-sort-key': [
                  'case',
                  ['==', ['get', 'tier'], 'major'],
                  2,
                  6,
                ],
              },
              paint: {
                'text-color': ['coalesce', ['get', 'color'], '#8ad2fa'],
                'text-opacity': [
                  'step',
                  ['zoom'],
                  0,
                  3.5,
                  ['case', ['==', ['get', 'tier'], 'major'], 0.88, 0],
                  6.8,
                  0.85,
                ],
                'text-halo-color': 'rgba(8, 12, 18, 0.92)',
                'text-halo-width': 1.6,
              },
            },
            map.getLayer(PIN_RESERVE_LAYER) ? PIN_RESERVE_LAYER : undefined,
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load waterways GeoJSON:', err);
          onError?.('강·골짜기 데이터를 불러오지 못했습니다.');
        }
      });

    return () => {
      cancelled = true;
      safeRemove(map, [WATERWAYS_LABEL, WATERWAYS_LINE], [WATERWAYS_LABEL_SRC, WATERWAYS_SRC]);
    };
  }, [map, showWaterways, visiblePlaces, onError]);

  // 3. Ancient Roads (filtered by era so Roman roads don't appear in OT preset)
  useEffect(() => {
    if (!map) return;
    let cancelled = false;
    if (!showAncientRoads) {
      safeRemove(
        map,
        [ROADS_LABEL, ROADS_LINE, AWMC_ROADS_LINE],
        [ROADS_LABEL_SRC, ROADS_SRC, AWMC_ROADS_SRC],
      );
      return;
    }

    const eraPass = (props: Record<string, unknown>): boolean => {
      if (roadEraFilter === 'all') return true;
      const eras = props.eras;
      return Array.isArray(eras) && eras.includes(roadEraFilter);
    };

    // Archaeological AWMC secondary road web beneath the 5 named biblical highways
    void loadAwmcRoadWebGeoJson().then((awmcFc) => {
      if (cancelled || !map.getStyle() || awmcFc.features.length === 0) return;
      ensureAnchorLayers(map);
      const awmcSrc = map.getSource(AWMC_ROADS_SRC) as GeoJSONSource | undefined;
      if (awmcSrc) {
        awmcSrc.setData(awmcFc);
      } else {
        map.addSource(AWMC_ROADS_SRC, { type: 'geojson', data: awmcFc });
        map.addLayer(
          {
            id: AWMC_ROADS_LINE,
            type: 'line',
            source: AWMC_ROADS_SRC,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#d9b578',
              'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.7, 9, 1.35, 13, 2.0],
              'line-opacity': 0.42,
            },
          },
          map.getLayer(ROADS_LINE) ? ROADS_LINE : 'bible-anchor-routes',
        );
      }
    });

    void loadGeoJson('/data/geography/ancient-roads.geojson?v=1')
      .then(async (fc) => {
        await warmKoreanGlyphs(fc);
        if (cancelled || !map.getStyle()) return;
        ensureAnchorLayers(map);
        const filtered: GeoJSON.FeatureCollection = {
          type: 'FeatureCollection',
          features: fc.features.filter((f) =>
            eraPass((f.properties ?? {}) as Record<string, unknown>),
          ),
        };
        const lblData = buildLabelPoints(filtered);

        const src = map.getSource(ROADS_SRC) as GeoJSONSource | undefined;
        if (src) {
          src.setData(filtered);
        } else {
          map.addSource(ROADS_SRC, { type: 'geojson', data: filtered });
          map.addLayer(
            {
              id: ROADS_LINE,
              type: 'line',
              source: ROADS_SRC,
              layout: { 'line-cap': 'round', 'line-join': 'round' },
              paint: {
                'line-color': ['coalesce', ['get', 'color'], '#f2c179'],
                'line-width': 2.3,
                'line-opacity': 0.8,
                'line-dasharray': [6, 3],
              },
            },
            'bible-anchor-routes',
          );
        }

        const lblSrc = map.getSource(ROADS_LABEL_SRC) as GeoJSONSource | undefined;
        if (lblSrc) {
          lblSrc.setData(lblData);
        } else {
          map.addSource(ROADS_LABEL_SRC, { type: 'geojson', data: lblData });
          map.addLayer(
            {
              id: ROADS_LABEL,
              type: 'symbol',
              source: ROADS_LABEL_SRC,
              layout: {
                'text-field': ['get', 'nameKo'],
                'text-font': FONT_STACK,
                'text-size': 11.5,
                'text-letter-spacing': 0.06,
                'text-padding': 8,
                'symbol-sort-key': 3,
              },
              paint: {
                'text-color': ['coalesce', ['get', 'color'], '#f5d79b'],
                'text-opacity': [
                  'step',
                  ['zoom'],
                  0,
                  4.0,
                  ['case', ['==', ['get', 'tier'], 'major'], 0.9, 0],
                  6.2,
                  0.88,
                ],
                'text-halo-color': 'rgba(12, 10, 8, 0.92)',
                'text-halo-width': 1.6,
              },
            },
            map.getLayer(PIN_RESERVE_LAYER) ? PIN_RESERVE_LAYER : undefined,
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load ancient roads GeoJSON:', err);
          onError?.('고대 도로망 데이터를 불러오지 못했습니다.');
        }
      });

    return () => {
      cancelled = true;
      safeRemove(
        map,
        [ROADS_LABEL, ROADS_LINE, AWMC_ROADS_LINE],
        [ROADS_LABEL_SRC, ROADS_SRC, AWMC_ROADS_SRC],
      );
    };
  }, [map, showAncientRoads, roadEraFilter, onError]);

  return null;
}
