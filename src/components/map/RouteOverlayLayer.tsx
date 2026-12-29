import { useEffect, useRef } from 'react';
import maplibregl, {
  type GeoJSONSource,
  type Map as MapLibreMap,
  type Marker,
} from 'maplibre-gl';

export interface RoutePoint {
  id: string;
  lng: number;
  lat: number;
  label: string;
  stepNumber: number;
}

export interface RouteOverlayLayerProps {
  map: MapLibreMap | null;
  points: readonly RoutePoint[];
  activeStepIndex?: number;
  accentColor?: string;
  showStepBadges?: boolean;
  pauseAnimation?: boolean;
}

const LINE_SOURCE_ID = 'bible-route-line-src';
const ACTIVE_SOURCE_ID = 'bible-route-active-src';
const POINTS_SOURCE_ID = 'bible-route-points-src';

const GLOW_LAYER_ID = 'bible-route-glow-layer';
const LINE_LAYER_ID = 'bible-route-line-layer';
const ACTIVE_LAYER_ID = 'bible-route-active-layer';
const POINTS_LAYER_ID = 'bible-route-points-layer';

const ALL_LAYER_IDS = [
  POINTS_LAYER_ID,
  ACTIVE_LAYER_ID,
  LINE_LAYER_ID,
  GLOW_LAYER_ID,
] as const;

const ALL_SOURCE_IDS = [
  POINTS_SOURCE_ID,
  ACTIVE_SOURCE_ID,
  LINE_SOURCE_ID,
] as const;

/**
 * Dash pattern sequence producing a smooth forward-flowing dashed line animation
 * without relying on symbol/text layers (map style has no glyphs URL).
 */
const DASH_SEQUENCE: readonly (readonly number[])[] = [
  [0, 4, 3],
  [0.5, 4, 2.5],
  [1, 4, 2],
  [1.5, 4, 1.5],
  [2, 4, 1],
  [2.5, 4, 0.5],
  [3, 4, 0],
  [0, 0.5, 3, 3.5],
  [0, 1, 3, 3],
  [0, 1.5, 3, 2.5],
  [0, 2, 3, 2],
  [0, 2.5, 3, 1.5],
  [0, 3, 3, 1],
  [0, 3.5, 3, 0.5],
];

const EMPTY_COLLECTION = {
  type: 'FeatureCollection' as const,
  features: [],
};

function buildLineGeoJson(coords: readonly [number, number][]) {
  if (coords.length < 2) {
    return EMPTY_COLLECTION;
  }

  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: {},
        geometry: {
          type: 'LineString' as const,
          coordinates: coords.map(([lng, lat]) => [lng, lat]),
        },
      },
    ],
  };
}

function buildPointsGeoJson(
  points: readonly RoutePoint[],
  activeStepIndex: number,
) {
  return {
    type: 'FeatureCollection' as const,
    features: points.map((pt, index) => ({
      type: 'Feature' as const,
      properties: {
        id: pt.id,
        stepNumber: pt.stepNumber,
        state:
          index === activeStepIndex
            ? 'active'
            : index < activeStepIndex
              ? 'completed'
              : 'upcoming',
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [pt.lng, pt.lat],
      },
    })),
  };
}

function removeOverlayArtifacts(map: MapLibreMap): void {
  for (const layerId of ALL_LAYER_IDS) {
    try {
      if (map.getLayer(layerId)) {
        map.removeLayer(layerId);
      }
    } catch {
      // Ignore if map style was already disposed.
    }
  }

  for (const sourceId of ALL_SOURCE_IDS) {
    try {
      if (map.getSource(sourceId)) {
        map.removeSource(sourceId);
      }
    } catch {
      // Ignore if map style was already disposed.
    }
  }
}

function ensureSourcesAndLayers(
  map: MapLibreMap,
  accentColor: string,
): boolean {
  try {
    if (!map.getStyle()) {
      return false;
    }

    if (!map.getSource(LINE_SOURCE_ID)) {
      map.addSource(LINE_SOURCE_ID, {
        type: 'geojson',
        data: EMPTY_COLLECTION,
      });
    }
    if (!map.getSource(ACTIVE_SOURCE_ID)) {
      map.addSource(ACTIVE_SOURCE_ID, {
        type: 'geojson',
        data: EMPTY_COLLECTION,
      });
    }
    if (!map.getSource(POINTS_SOURCE_ID)) {
      map.addSource(POINTS_SOURCE_ID, {
        type: 'geojson',
        data: EMPTY_COLLECTION,
      });
    }

    if (!map.getLayer(GLOW_LAYER_ID)) {
      map.addLayer({
        id: GLOW_LAYER_ID,
        type: 'line',
        source: LINE_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': accentColor,
          'line-width': 12,
          'line-blur': 7,
          'line-opacity': 0.36,
        },
      });
    }

    if (!map.getLayer(LINE_LAYER_ID)) {
      map.addLayer({
        id: LINE_LAYER_ID,
        type: 'line',
        source: LINE_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': accentColor,
          'line-width': 3.5,
          'line-opacity': 0.9,
          'line-dasharray': [0, 4, 3],
        },
      });
    }

    if (!map.getLayer(ACTIVE_LAYER_ID)) {
      map.addLayer({
        id: ACTIVE_LAYER_ID,
        type: 'line',
        source: ACTIVE_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#fef3c7',
          'line-width': 4,
          'line-opacity': 0.95,
        },
      });
    }

    if (!map.getLayer(POINTS_LAYER_ID)) {
      map.addLayer({
        id: POINTS_LAYER_ID,
        type: 'circle',
        source: POINTS_SOURCE_ID,
        paint: {
          'circle-radius': [
            'match',
            ['get', 'state'],
            'active',
            8.5,
            'completed',
            6.5,
            5.5,
          ],
          'circle-color': [
            'match',
            ['get', 'state'],
            'active',
            '#fef3c7',
            'completed',
            accentColor,
            '#1c1917',
          ],
          'circle-stroke-width': [
            'match',
            ['get', 'state'],
            'active',
            3,
            2,
          ],
          'circle-stroke-color': [
            'match',
            ['get', 'state'],
            'active',
            accentColor,
            'completed',
            '#fef3c7',
            accentColor,
          ],
        },
      });
    }

    return true;
  } catch {
    return false;
  }
}

function createStepBadgeElement(
  point: RoutePoint,
  state: 'active' | 'completed' | 'upcoming',
  accentColor: string,
): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.setAttribute('role', 'img');
  wrapper.setAttribute('aria-label', `${point.stepNumber}. ${point.label}`);
  wrapper.title = `${point.stepNumber}. ${point.label}`;
  wrapper.style.pointerEvents = 'none';
  wrapper.style.display = 'flex';
  wrapper.style.alignItems = 'center';
  wrapper.style.justifyContent = 'center';
  wrapper.style.width = state === 'active' ? '26px' : '22px';
  wrapper.style.height = state === 'active' ? '26px' : '22px';
  wrapper.style.borderRadius = '9999px';
  wrapper.style.fontFamily = '"Noto Sans KR", ui-sans-serif, system-ui, sans-serif';
  wrapper.style.fontSize = state === 'active' ? '12px' : '11px';
  wrapper.style.fontWeight = '700';
  wrapper.style.lineHeight = '1';
  wrapper.style.boxSizing = 'border-box';
  wrapper.style.transition = 'transform 0.2s ease, opacity 0.2s ease';

  if (state === 'active') {
    wrapper.style.backgroundColor = accentColor;
    wrapper.style.color = '#0c0a09';
    wrapper.style.border = '2px solid #fef3c7';
    wrapper.style.boxShadow = `0 0 0 4px rgba(251, 191, 36, 0.28), 0 4px 12px rgba(0, 0, 0, 0.5)`;
  } else if (state === 'completed') {
    wrapper.style.backgroundColor = 'rgba(28, 25, 23, 0.92)';
    wrapper.style.color = '#fde68a';
    wrapper.style.border = `2px solid ${accentColor}`;
    wrapper.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.45)';
  } else {
    wrapper.style.backgroundColor = 'rgba(12, 10, 9, 0.86)';
    wrapper.style.color = '#e7e5e4';
    wrapper.style.border = '1.5px solid rgba(168, 162, 158, 0.75)';
    wrapper.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.45)';
  }

  const label = document.createElement('span');
  label.textContent = String(point.stepNumber);
  wrapper.appendChild(label);

  return wrapper;
}

/**
 * Renders a 3D-compatible route overlay using GeoJSON line/circle layers
 * plus optional safe DOM Marker badges (zero symbol/text-field layers).
 */
export function RouteOverlayLayer({
  map,
  points,
  activeStepIndex = -1,
  accentColor = '#f59e0b',
  showStepBadges = true,
  pauseAnimation = false,
}: RouteOverlayLayerProps) {
  const markersRef = useRef<Marker[]>([]);
  const dashRafRef = useRef<number | null>(null);
  const legRafRef = useRef<number | null>(null);
  const prevActiveIdxRef = useRef<number>(-1);
  const syncAllRef = useRef<(() => void) | null>(null);

  // Lifecycle effect: only attach styledata listener and tear down artifacts when `map` changes or unmounts.
  useEffect(() => {
    if (!map) return;

    const handleStyleData = () => {
      try {
        if (map.getStyle() && !map.getSource(LINE_SOURCE_ID)) {
          syncAllRef.current?.();
        }
      } catch {
        // Ignore if map style is unavailable during teardown.
      }
    };

    map.on('styledata', handleStyleData);

    return () => {
      if (dashRafRef.current !== null) {
        window.cancelAnimationFrame(dashRafRef.current);
        dashRafRef.current = null;
      }
      if (legRafRef.current !== null) {
        window.cancelAnimationFrame(legRafRef.current);
        legRafRef.current = null;
      }
      for (const marker of markersRef.current) {
        try {
          marker.remove();
        } catch {
          // Ignore already-removed markers.
        }
      }
      markersRef.current = [];
      map.off('styledata', handleStyleData);
      removeOverlayArtifacts(map);
      prevActiveIdxRef.current = -1;
    };
  }, [map]);

  // Data-sync effect: reuse existing GeoJSON sources via setData() without tearing down layers.
  useEffect(() => {
    const clearMarkers = () => {
      for (const marker of markersRef.current) {
        try {
          marker.remove();
        } catch {
          // Ignore already-removed markers.
        }
      }
      markersRef.current = [];
    };

    const stopAnimations = () => {
      if (dashRafRef.current !== null) {
        window.cancelAnimationFrame(dashRafRef.current);
        dashRafRef.current = null;
      }
      if (legRafRef.current !== null) {
        window.cancelAnimationFrame(legRafRef.current);
        legRafRef.current = null;
      }
    };

    if (!map) {
      clearMarkers();
      stopAnimations();
      syncAllRef.current = null;
      prevActiveIdxRef.current = -1;
      return;
    }

    if (points.length === 0) {
      clearMarkers();
      stopAnimations();
      syncAllRef.current = null;
      prevActiveIdxRef.current = -1;
      try {
        (map.getSource(LINE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
          EMPTY_COLLECTION,
        );
        (map.getSource(ACTIVE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
          EMPTY_COLLECTION,
        );
        (map.getSource(POINTS_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
          EMPTY_COLLECTION,
        );
      } catch {
        // Ignore if sources are not present.
      }
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shouldAnimate = !pauseAnimation && !prefersReducedMotion;

    const allCoords: [number, number][] = points.map((pt) => [pt.lng, pt.lat]);
    const clampedActiveIdx =
      activeStepIndex >= 0
        ? Math.min(activeStepIndex, points.length - 1)
        : -1;
    const fullActiveCoords: [number, number][] =
      clampedActiveIdx >= 1 ? allCoords.slice(0, clampedActiveIdx + 1) : [];
    const prevIdx = prevActiveIdxRef.current;
    const animateLeg =
      shouldAnimate &&
      clampedActiveIdx >= 1 &&
      prevIdx !== clampedActiveIdx &&
      prevIdx >= 0 &&
      clampedActiveIdx === prevIdx + 1;
    prevActiveIdxRef.current = clampedActiveIdx;

    const syncDataAndPaint = (activeOverride?: [number, number][]) => {
      if (!ensureSourcesAndLayers(map, accentColor)) {
        return false;
      }

      try {
        const lineSrc = map.getSource(LINE_SOURCE_ID) as
          | GeoJSONSource
          | undefined;
        const activeSrc = map.getSource(ACTIVE_SOURCE_ID) as
          | GeoJSONSource
          | undefined;
        const pointsSrc = map.getSource(POINTS_SOURCE_ID) as
          | GeoJSONSource
          | undefined;

        lineSrc?.setData(buildLineGeoJson(allCoords));
        activeSrc?.setData(
          buildLineGeoJson(activeOverride ?? fullActiveCoords),
        );
        pointsSrc?.setData(buildPointsGeoJson(points, clampedActiveIdx));

        if (map.getLayer(GLOW_LAYER_ID)) {
          map.setPaintProperty(GLOW_LAYER_ID, 'line-color', accentColor);
        }
        if (map.getLayer(LINE_LAYER_ID)) {
          map.setPaintProperty(LINE_LAYER_ID, 'line-color', accentColor);
        }
        if (map.getLayer(POINTS_LAYER_ID)) {
          map.setPaintProperty(POINTS_LAYER_ID, 'circle-color', [
            'match',
            ['get', 'state'],
            'active',
            '#fef3c7',
            'completed',
            accentColor,
            '#1c1917',
          ]);
          map.setPaintProperty(POINTS_LAYER_ID, 'circle-stroke-color', [
            'match',
            ['get', 'state'],
            'active',
            accentColor,
            'completed',
            '#fef3c7',
            accentColor,
          ]);
        }
        return true;
      } catch {
        return false;
      }
    };

    const syncMarkers = () => {
      clearMarkers();
      if (!showStepBadges) return;

      for (let i = 0; i < points.length; i += 1) {
        const point = points[i];
        const state: 'active' | 'completed' | 'upcoming' =
          i === clampedActiveIdx
            ? 'active'
            : i < clampedActiveIdx
              ? 'completed'
              : 'upcoming';
        const el = createStepBadgeElement(point, state, accentColor);
        try {
          const marker = new maplibregl.Marker({
            element: el,
            anchor: 'center',
            offset: [0, -18],
          })
            .setLngLat([point.lng, point.lat])
            .addTo(map);
          markersRef.current.push(marker);
        } catch {
          // Ignore marker errors if map is tearing down.
        }
      }
    };

    const startLegAnimation = () => {
      if (legRafRef.current !== null) {
        window.cancelAnimationFrame(legRafRef.current);
        legRafRef.current = null;
      }
      if (!animateLeg) return;

      const baseCoords = allCoords.slice(0, clampedActiveIdx);
      const from = allCoords[clampedActiveIdx - 1];
      const to = allCoords[clampedActiveIdx];
      const startTime = performance.now();
      const durationMs = 650;

      const stepLeg = (now: number) => {
        const rawT = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - rawT, 3);
        const interp: [number, number] = [
          from[0] + (to[0] - from[0]) * eased,
          from[1] + (to[1] - from[1]) * eased,
        ];
        try {
          const activeSrc = map.getSource(ACTIVE_SOURCE_ID) as
            | GeoJSONSource
            | undefined;
          activeSrc?.setData(buildLineGeoJson([...baseCoords, interp]));
        } catch {
          legRafRef.current = null;
          return;
        }
        if (rawT < 1) {
          legRafRef.current = window.requestAnimationFrame(stepLeg);
        } else {
          legRafRef.current = null;
        }
      };

      legRafRef.current = window.requestAnimationFrame(stepLeg);
    };

    const startDashAnimation = () => {
      if (dashRafRef.current !== null) {
        window.cancelAnimationFrame(dashRafRef.current);
        dashRafRef.current = null;
      }
      if (points.length < 2 || !shouldAnimate) return;

      let step = 0;
      let lastTime = 0;

      const animateDash = (timestamp: number) => {
        if (timestamp - lastTime >= 75) {
          lastTime = timestamp;
          step = (step + 1) % DASH_SEQUENCE.length;
          try {
            if (map.getLayer(LINE_LAYER_ID)) {
              map.setPaintProperty(
                LINE_LAYER_ID,
                'line-dasharray',
                [...DASH_SEQUENCE[step]],
              );
            }
          } catch {
            dashRafRef.current = null;
            return;
          }
        }
        dashRafRef.current = window.requestAnimationFrame(animateDash);
      };

      dashRafRef.current = window.requestAnimationFrame(animateDash);
    };

    const init = () => {
      const initialActive = animateLeg
        ? allCoords.slice(0, clampedActiveIdx)
        : undefined;
      if (syncDataAndPaint(initialActive)) {
        syncMarkers();
        startLegAnimation();
        startDashAnimation();
      }
    };

    syncAllRef.current = () => {
      if (syncDataAndPaint()) {
        syncMarkers();
      }
    };

    if (map.isStyleLoaded()) {
      init();
    } else {
      map.once('load', init);
    }

    return () => {
      stopAnimations();
      map.off('load', init);
    };
  }, [map, points, activeStepIndex, accentColor, showStepBadges, pauseAnimation]);

  return null;
}
