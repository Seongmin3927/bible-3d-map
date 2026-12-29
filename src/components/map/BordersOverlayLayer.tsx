import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type Map as MapLibreMap, type Marker } from 'maplibre-gl';

export type BorderEra = 'none' | 'jesus-era' | 'roman-provinces';

export interface BordersOverlayLayerProps {
  map: MapLibreMap | null;
  borderEra: BorderEra;
  showModernBorders: boolean;
  onError?: (message: string | null) => void;
}

const ERA_SRC = 'bible-era-borders-src';
const ERA_FILL = 'bible-era-borders-fill';
const ERA_LINE = 'bible-era-borders-line';
const MODERN_SRC = 'bible-modern-borders-src';
const MODERN_LINE = 'bible-modern-borders-line';
const MODERN_DISPUTED_LINE = 'bible-modern-disputed-line';

const geoJsonCache = new Map<string, GeoJSON.FeatureCollection>();

async function loadGeoJson(url: string): Promise<GeoJSON.FeatureCollection> {
  const cached = geoJsonCache.get(url);
  if (cached) return cached;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading ${url}`);
  }
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('text/html')) {
    throw new Error(`Unexpected HTML fallback for ${url}`);
  }
  const data = (await res.json()) as GeoJSON.FeatureCollection;
  geoJsonCache.set(url, data);
  return data;
}

function clearEraMarkers(markers: Marker[]): void {
  while (markers.length > 0) {
    markers.pop()?.remove();
  }
}

export function BordersOverlayLayer({
  map,
  borderEra,
  showModernBorders,
  onError,
}: BordersOverlayLayerProps) {
  const eraMarkersRef = useRef<Marker[]>([]);

  // Historical Bible-era border overlay (lazy-fetched)
  useEffect(() => {
    if (!map) return;
    let cancelled = false;

    const removeEra = () => {
      clearEraMarkers(eraMarkersRef.current);
      try {
        if (map.getLayer(ERA_FILL)) map.removeLayer(ERA_FILL);
        if (map.getLayer(ERA_LINE)) map.removeLayer(ERA_LINE);
        if (map.getSource(ERA_SRC)) map.removeSource(ERA_SRC);
      } catch {
        // Ignore if disposed
      }
    };

    if (borderEra === 'none') {
      removeEra();
      return;
    }

    const url =
      borderEra === 'jesus-era'
        ? '/data/borders/jesus-era.geojson'
        : '/data/borders/roman-provinces.geojson';

    void loadGeoJson(url)
      .then((data) => {
        if (cancelled || !map.getStyle()) return;
        onError?.(null);

        const existing = map.getSource(ERA_SRC) as GeoJSONSource | undefined;
        if (existing) {
          existing.setData(data);
        } else {
          map.addSource(ERA_SRC, { type: 'geojson', data });
          const beforeId = map.getLayer('bible-route-glow-layer')
            ? 'bible-route-glow-layer'
            : undefined;
          map.addLayer(
            {
              id: ERA_FILL,
              type: 'fill',
              source: ERA_SRC,
              paint: {
                'fill-color': ['coalesce', ['get', 'color'], '#e5b869'],
                'fill-opacity': 0.16,
              },
            },
            beforeId,
          );
          map.addLayer(
            {
              id: ERA_LINE,
              type: 'line',
              source: ERA_SRC,
              paint: {
                'line-color': ['coalesce', ['get', 'color'], '#e5b869'],
                'line-width': 2.2,
                'line-opacity': 0.78,
                'line-dasharray': [4, 2],
              },
            },
            beforeId,
          );
        }

        clearEraMarkers(eraMarkersRef.current);
        for (const feat of data.features) {
          const props = feat.properties ?? {};
          const lng = Number(props.labelLng);
          const lat = Number(props.labelLat);
          const name = String(props.name ?? '');
          if (!Number.isFinite(lng) || !Number.isFinite(lat) || !name) continue;
          const el = document.createElement('div');
          el.textContent = name;
          el.style.pointerEvents = 'none';
          el.style.fontSize = '11px';
          el.style.fontWeight = '600';
          el.style.color = String(props.color ?? '#f5f5f7');
          el.style.textShadow = '0 1px 4px rgba(0,0,0,0.92), 0 0 8px rgba(0,0,0,0.75)';
          el.style.letterSpacing = '0.02em';
          el.style.whiteSpace = 'nowrap';
          el.style.opacity = '0.92';
          const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([lng, lat])
            .addTo(map);
          eraMarkersRef.current.push(marker);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load historical border GeoJSON:', err);
          onError?.('시대별 경계 데이터를 불러오지 못했습니다. 다시 시도해 주세요.');
        }
      });

    return () => {
      cancelled = true;
      removeEra();
    };
  }, [map, borderEra, onError]);

  // Modern country borders overlay (lazy-fetched dashed lines + disputed styling)
  useEffect(() => {
    if (!map) return;
    let cancelled = false;

    const removeModern = () => {
      try {
        if (map.getLayer(MODERN_LINE)) map.removeLayer(MODERN_LINE);
        if (map.getLayer(MODERN_DISPUTED_LINE)) map.removeLayer(MODERN_DISPUTED_LINE);
        if (map.getSource(MODERN_SRC)) map.removeSource(MODERN_SRC);
      } catch {
        // Ignore if disposed
      }
    };

    if (!showModernBorders) {
      removeModern();
      return;
    }

    void loadGeoJson('/data/borders/modern-borders.geojson')
      .then((data) => {
        if (cancelled || !map.getStyle()) return;
        const existing = map.getSource(MODERN_SRC) as GeoJSONSource | undefined;
        if (existing) {
          existing.setData(data);
        } else {
          map.addSource(MODERN_SRC, { type: 'geojson', data });
          const beforeId = map.getLayer('bible-route-glow-layer')
            ? 'bible-route-glow-layer'
            : undefined;
          map.addLayer(
            {
              id: MODERN_LINE,
              type: 'line',
              source: MODERN_SRC,
              filter: ['==', ['get', 'kind'], 'border'],
              paint: {
                'line-color': '#f5f5f7',
                'line-width': 1.6,
                'line-opacity': 0.72,
                'line-dasharray': [5, 3],
              },
            },
            beforeId,
          );
          map.addLayer(
            {
              id: MODERN_DISPUTED_LINE,
              type: 'line',
              source: MODERN_SRC,
              filter: ['==', ['get', 'kind'], 'disputed'],
              paint: {
                'line-color': '#cbd5e1',
                'line-width': 1.2,
                'line-opacity': 0.52,
                'line-dasharray': [2, 3],
              },
            },
            beforeId,
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load modern border GeoJSON:', err);
          onError?.('현대 국경선 데이터를 불러오지 못했습니다.');
        }
      });

    return () => {
      cancelled = true;
      removeModern();
    };
  }, [map, showModernBorders, onError]);

  return null;
}
