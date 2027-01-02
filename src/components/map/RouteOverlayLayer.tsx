import { useEffect, useRef, useState } from 'react';
import maplibregl, {
  type GeoJSONSource,
  type Map as MapLibreMap,
  type Marker,
} from 'maplibre-gl';
import {
  approxDistanceKm,
  buildSnappedLegPath,
  buildSpotlightMaskGeoJson,
  loadAncientRoads,
  samplePathAtProgress,
  type AncientRoadLine,
  type LngLat,
  type TravelSpeed,
} from '../../utils/routePathing';

export interface RoutePoint {
  id: string;
  lng: number;
  lat: number;
  label: string;
  stepNumber: number;
  travelMode?: 'walk' | 'sea';
}

export interface RouteOverlayLayerProps {
  map: MapLibreMap | null;
  points: readonly RoutePoint[];
  activeStepIndex?: number;
  accentColor?: string;
  showStepBadges?: boolean;
  pauseAnimation?: boolean;
  journeyFocusMode?: boolean;
  speedMultiplier?: TravelSpeed;
  isPaused?: boolean;
  replaySeq?: number;
  onLegArrival?: (stepIndex: number) => void;
}

const DIM_SOURCE_ID = 'bible-route-dim-src';
const LINE_SOURCE_ID = 'bible-route-line-src';
const ACTIVE_SOURCE_ID = 'bible-route-active-src';
const POINTS_SOURCE_ID = 'bible-route-points-src';

const DIM_LAYER_ID = 'bible-route-dim-layer';
const GLOW_LAYER_ID = 'bible-route-glow-layer';
const LINE_LAYER_ID = 'bible-route-line-layer';
const ACTIVE_LAYER_ID = 'bible-route-active-layer';
const POINTS_LAYER_ID = 'bible-route-points-layer';

const ALL_LAYER_IDS = [
  POINTS_LAYER_ID,
  ACTIVE_LAYER_ID,
  LINE_LAYER_ID,
  GLOW_LAYER_ID,
  DIM_LAYER_ID,
] as const;

const ALL_SOURCE_IDS = [
  POINTS_SOURCE_ID,
  ACTIVE_SOURCE_ID,
  LINE_SOURCE_ID,
  DIM_SOURCE_ID,
] as const;

const EMPTY_COLLECTION: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

function buildLineGeoJson(coords: readonly LngLat[]): GeoJSON.FeatureCollection {
  if (coords.length < 2) {
    return EMPTY_COLLECTION;
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: coords.map(([lng, lat]) => [lng, lat]),
        },
      },
    ],
  };
}

function buildPointsGeoJson(
  points: readonly RoutePoint[],
  activeStepIndex: number,
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: points.map((pt, index) => ({
      type: 'Feature',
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
        type: 'Point',
        coordinates: [pt.lng, pt.lat],
      },
    })),
  };
}

function removeOverlayArtifacts(map: MapLibreMap): void {
  for (const layerId of ALL_LAYER_IDS) {
    try {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
    } catch {
      // Ignore disposed map style
    }
  }
  for (const sourceId of ALL_SOURCE_IDS) {
    try {
      if (map.getSource(sourceId)) map.removeSource(sourceId);
    } catch {
      // Ignore disposed map style
    }
  }
}

function ensureSourcesAndLayers(map: MapLibreMap, accentColor: string): boolean {
  try {
    if (!map.getStyle()) return false;

    if (!map.getSource(DIM_SOURCE_ID)) {
      map.addSource(DIM_SOURCE_ID, { type: 'geojson', data: EMPTY_COLLECTION });
    }
    if (!map.getSource(LINE_SOURCE_ID)) {
      map.addSource(LINE_SOURCE_ID, { type: 'geojson', data: EMPTY_COLLECTION });
    }
    if (!map.getSource(ACTIVE_SOURCE_ID)) {
      map.addSource(ACTIVE_SOURCE_ID, { type: 'geojson', data: EMPTY_COLLECTION });
    }
    if (!map.getSource(POINTS_SOURCE_ID)) {
      map.addSource(POINTS_SOURCE_ID, { type: 'geojson', data: EMPTY_COLLECTION });
    }

    if (!map.getLayer(DIM_LAYER_ID)) {
      map.addLayer({
        id: DIM_LAYER_ID,
        type: 'fill',
        source: DIM_SOURCE_ID,
        paint: {
          'fill-color': '#090b10',
          'fill-opacity': 0.42,
        },
      });
    }

    if (!map.getLayer(GLOW_LAYER_ID)) {
      map.addLayer({
        id: GLOW_LAYER_ID,
        type: 'line',
        source: LINE_SOURCE_ID,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': accentColor,
          'line-width': 13,
          'line-blur': 7,
          'line-opacity': 0.34,
        },
      });
    }

    if (!map.getLayer(LINE_LAYER_ID)) {
      map.addLayer({
        id: LINE_LAYER_ID,
        type: 'line',
        source: LINE_SOURCE_ID,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': accentColor,
          'line-width': 3.2,
          'line-opacity': 0.84,
          'line-dasharray': [2.2, 1.8],
        },
      });
    }

    if (!map.getLayer(ACTIVE_LAYER_ID)) {
      map.addLayer({
        id: ACTIVE_LAYER_ID,
        type: 'line',
        source: ACTIVE_SOURCE_ID,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#fef3c7',
          'line-width': 4.2,
          'line-opacity': 0.96,
        },
      });
    }

    if (!map.getLayer(POINTS_LAYER_ID)) {
      map.addLayer({
        id: POINTS_LAYER_ID,
        type: 'circle',
        source: POINTS_SOURCE_ID,
        paint: {
          'circle-radius': ['match', ['get', 'state'], 'active', 8.5, 'completed', 6.5, 5.5],
          'circle-color': ['match', ['get', 'state'], 'active', '#fef3c7', 'completed', accentColor, '#1c1917'],
          'circle-stroke-width': ['match', ['get', 'state'], 'active', 3, 2],
          'circle-stroke-color': ['match', ['get', 'state'], 'active', accentColor, 'completed', '#fef3c7', accentColor],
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
    wrapper.style.boxShadow = '0 0 0 4px rgba(251, 191, 36, 0.28), 0 4px 12px rgba(0, 0, 0, 0.5)';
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

function createTravelerMarkerElement(accentColor: string, isSea: boolean): HTMLDivElement {
  const outer = document.createElement('div');
  outer.style.pointerEvents = 'none';
  outer.style.width = '18px';
  outer.style.height = '18px';
  outer.style.borderRadius = '9999px';
  outer.style.backgroundColor = isSea ? '#e0f2fe' : '#fffbeb';
  outer.style.border = `3px solid ${isSea ? '#38bdf8' : accentColor}`;
  outer.style.boxShadow = isSea
    ? '0 0 0 6px rgba(56, 189, 248, 0.32), 0 4px 16px rgba(0, 0, 0, 0.6)'
    : '0 0 0 6px rgba(245, 184, 72, 0.35), 0 4px 16px rgba(0, 0, 0, 0.6)';
  outer.style.willChange = 'transform';
  return outer;
}

/**
 * M28.5 RouteOverlayLayer:
 * - Zero idle 75ms dash repaint loop (massive Intel UHD / mobile GPU win!).
 * - Ancient-road snapped polylines + curved sea arcs.
 * - Optional documentary spotlight dimming mask around active journey.
 * - Glowing circular traveler marker gliding at constant arc-length speed
 *   with live speedMultiplier (`0.5x | 1x | 2x`), pause/resume, replay, & arrival callback.
 */
export function RouteOverlayLayer({
  map,
  points,
  activeStepIndex = -1,
  accentColor = '#f59e0b',
  showStepBadges = true,
  pauseAnimation = false,
  journeyFocusMode = false,
  speedMultiplier = 1,
  isPaused = false,
  replaySeq = 0,
  onLegArrival,
}: RouteOverlayLayerProps) {
  const [roads, setRoads] = useState<AncientRoadLine[]>([]);
  const markersRef = useRef<Marker[]>([]);
  const travelerRef = useRef<Marker | null>(null);
  const legRafRef = useRef<number | null>(null);
  const prevActiveIdxRef = useRef<number>(-1);
  const prevReplaySeqRef = useRef<number>(replaySeq);
  const syncAllRef = useRef<(() => void) | null>(null);

  const speedRef = useRef<TravelSpeed>(speedMultiplier);
  const pausedRef = useRef<boolean>(isPaused);
  const onArrivalRef = useRef(onLegArrival);
  speedRef.current = speedMultiplier;
  pausedRef.current = isPaused;
  onArrivalRef.current = onLegArrival;

  // Fetch & cache ancient road network once
  useEffect(() => {
    let active = true;
    void loadAncientRoads().then((loaded) => {
      if (active && loaded.length > 0) {
        setRoads(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Lifecycle effect: tear down artifacts only when `map` changes or unmounts
  useEffect(() => {
    if (!map) return;

    const handleStyleData = () => {
      try {
        if (map.getStyle() && !map.getSource(LINE_SOURCE_ID)) {
          syncAllRef.current?.();
        }
      } catch {
        // Ignore disposed style
      }
    };

    map.on('styledata', handleStyleData);

    return () => {
      if (legRafRef.current !== null) {
        window.cancelAnimationFrame(legRafRef.current);
        legRafRef.current = null;
      }
      travelerRef.current?.remove();
      travelerRef.current = null;
      for (const marker of markersRef.current) {
        try {
          marker.remove();
        } catch {
          // Ignore removed marker
        }
      }
      markersRef.current = [];
      map.off('styledata', handleStyleData);
      removeOverlayArtifacts(map);
      prevActiveIdxRef.current = -1;
    };
  }, [map]);

  // Data-sync & gliding traveler marker animation
  useEffect(() => {
    const clearMarkers = () => {
      for (const marker of markersRef.current) {
        try {
          marker.remove();
        } catch {
          // Ignore
        }
      }
      markersRef.current = [];
    };

    const clearTraveler = () => {
      if (travelerRef.current) {
        try {
          travelerRef.current.remove();
        } catch {
          // Ignore
        }
        travelerRef.current = null;
      }
    };

    const stopLegAnim = () => {
      if (legRafRef.current !== null) {
        window.cancelAnimationFrame(legRafRef.current);
        legRafRef.current = null;
      }
    };

    if (!map) {
      clearMarkers();
      clearTraveler();
      stopLegAnim();
      syncAllRef.current = null;
      prevActiveIdxRef.current = -1;
      return;
    }

    if (points.length === 0) {
      clearMarkers();
      clearTraveler();
      stopLegAnim();
      syncAllRef.current = null;
      prevActiveIdxRef.current = -1;
      try {
        (map.getSource(DIM_SOURCE_ID) as GeoJSONSource | undefined)?.setData(EMPTY_COLLECTION);
        (map.getSource(LINE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(EMPTY_COLLECTION);
        (map.getSource(ACTIVE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(EMPTY_COLLECTION);
        (map.getSource(POINTS_SOURCE_ID) as GeoJSONSource | undefined)?.setData(EMPTY_COLLECTION);
      } catch {
        // Ignore
      }
      return;
    }

    // Build ancient-road-snapped leg polylines
    const legs: LngLat[][] = [];
    const allSnappedCoords: LngLat[] = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const legCoords = buildSnappedLegPath(
        [a.lng, a.lat],
        [b.lng, b.lat],
        b.travelMode === 'sea' ? 'sea' : 'walk',
        roads,
      );
      legs.push(legCoords);
      if (i === 0) {
        allSnappedCoords.push(...legCoords);
      } else {
        allSnappedCoords.push(...legCoords.slice(1));
      }
    }
    if (points.length === 1) {
      allSnappedCoords.push([points[0].lng, points[0].lat]);
    }

    const clampedActiveIdx =
      activeStepIndex >= 0 ? Math.min(activeStepIndex, points.length - 1) : -1;

    const completedCoordsBeforeActive: LngLat[] = [];
    if (clampedActiveIdx >= 2) {
      for (let i = 0; i < clampedActiveIdx - 1; i += 1) {
        const leg = legs[i];
        if (!leg) continue;
        if (i === 0) completedCoordsBeforeActive.push(...leg);
        else completedCoordsBeforeActive.push(...leg.slice(1));
      }
    }
    const fullActiveCoords: LngLat[] = [];
    if (clampedActiveIdx >= 1) {
      for (let i = 0; i < clampedActiveIdx; i += 1) {
        const leg = legs[i];
        if (!leg) continue;
        if (i === 0) fullActiveCoords.push(...leg);
        else fullActiveCoords.push(...leg.slice(1));
      }
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shouldAnimate = !pauseAnimation && !prefersReducedMotion;

    const prevIdx = prevActiveIdxRef.current;
    const replayTriggered = replaySeq !== prevReplaySeqRef.current;
    prevReplaySeqRef.current = replaySeq;

    const animateLeg =
      shouldAnimate &&
      clampedActiveIdx >= 1 &&
      (replayTriggered || (prevIdx !== clampedActiveIdx && prevIdx >= 0 && clampedActiveIdx === prevIdx + 1));
    prevActiveIdxRef.current = clampedActiveIdx;

    const dimGeoJson =
      journeyFocusMode && allSnappedCoords.length >= 2
        ? buildSpotlightMaskGeoJson(allSnappedCoords)
        : EMPTY_COLLECTION;

    const syncDataAndPaint = (activeOverride?: LngLat[]) => {
      if (!ensureSourcesAndLayers(map, accentColor)) return false;
      try {
        (map.getSource(DIM_SOURCE_ID) as GeoJSONSource | undefined)?.setData(dimGeoJson);
        if (map.getLayer(DIM_LAYER_ID)) {
          map.setLayoutProperty(
            DIM_LAYER_ID,
            'visibility',
            journeyFocusMode ? 'visible' : 'none',
          );
        }
        (map.getSource(LINE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
          buildLineGeoJson(allSnappedCoords),
        );
        (map.getSource(ACTIVE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
          buildLineGeoJson(activeOverride ?? fullActiveCoords),
        );
        (map.getSource(POINTS_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
          buildPointsGeoJson(points, clampedActiveIdx),
        );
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
          i === clampedActiveIdx ? 'active' : i < clampedActiveIdx ? 'completed' : 'upcoming';
        const el = createStepBadgeElement(point, state, accentColor);
        try {
          const marker = new maplibregl.Marker({ element: el, anchor: 'center', offset: [0, -18] })
            .setLngLat([point.lng, point.lat])
            .addTo(map);
          markersRef.current.push(marker);
        } catch {
          // Ignore
        }
      }
    };

    const startLegAnimation = () => {
      stopLegAnim();
      clearTraveler();
      if (!animateLeg || clampedActiveIdx < 1) return;
      const activeLeg = legs[clampedActiveIdx - 1];
      if (!activeLeg || activeLeg.length < 2) return;

      const fromPt = points[clampedActiveIdx - 1];
      const toPt = points[clampedActiveIdx];
      const isSea = toPt.travelMode === 'sea';
      const legKm = approxDistanceKm([fromPt.lng, fromPt.lat], [toPt.lng, toPt.lat]);
      const baseDurationMs = Math.max(1600, Math.min(3800, 1000 + legKm * 18));

      const travelerEl = createTravelerMarkerElement(accentColor, isSea);
      const travelerMarker = new maplibregl.Marker({ element: travelerEl, anchor: 'center' })
        .setLngLat(activeLeg[0])
        .addTo(map);
      travelerRef.current = travelerMarker;

      let progress = 0;
      let lastTs = performance.now();

      const step = (now: number) => {
        const dtMs = Math.min(80, Math.max(0, now - lastTs));
        lastTs = now;

        if (!pausedRef.current) {
          progress = Math.min(1, progress + (dtMs * speedRef.current) / baseDurationMs);
          // Smooth ease-in-out cubic for natural departure/arrival feel
          const eased =
            progress < 0.5
              ? 2 * progress * progress
              : 1 - Math.pow(-2 * progress + 2, 2) / 2;
          const sampled = samplePathAtProgress(activeLeg, eased);
          try {
            travelerMarker.setLngLat(sampled.point);
            const activeSrc = map.getSource(ACTIVE_SOURCE_ID) as GeoJSONSource | undefined;
            const merged =
              completedCoordsBeforeActive.length > 0
                ? [...completedCoordsBeforeActive, ...sampled.partialCoords]
                : sampled.partialCoords;
            activeSrc?.setData(buildLineGeoJson(merged));
          } catch {
            legRafRef.current = null;
            return;
          }
        }

        if (progress < 1) {
          legRafRef.current = window.requestAnimationFrame(step);
        } else {
          legRafRef.current = null;
          onArrivalRef.current?.(clampedActiveIdx);
        }
      };

      legRafRef.current = window.requestAnimationFrame(step);
    };

    const init = () => {
      const initialActive = animateLeg ? completedCoordsBeforeActive : undefined;
      if (syncDataAndPaint(initialActive)) {
        syncMarkers();
        startLegAnimation();
      }
    };

    syncAllRef.current = () => {
      if (syncDataAndPaint()) syncMarkers();
    };

    // Only wait for initial 'load' if style object does not exist yet;
    // do NOT gate on map.isStyleLoaded(), which returns false whenever raster/DEM tiles are in flight!
    if (map.getStyle()) {
      init();
    } else {
      map.once('load', init);
    }

    return () => {
      stopLegAnim();
      clearTraveler();
      map.off('load', init);
    };
  }, [map, points, activeStepIndex, accentColor, showStepBadges, pauseAnimation, journeyFocusMode, roads, replaySeq]);

  return null;
}
