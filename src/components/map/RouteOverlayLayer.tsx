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
  computeBearingDeg,
  lerpAngleDeg,
  loadAncientRoads,
  samplePathAtProgress,
  type AncientRoadLine,
  type JourneyViewMode,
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

export interface TravelerFrame {
  point: LngLat;
  bearingDeg: number;
  progress: number;
  rawLegProgress: number;
  legIndex: number;
  direction: 'forward' | 'reverse';
  legKm: number;
  isSea: boolean;
  dtSec: number;
}

export interface LegPathsPayload {
  legs: LngLat[][];
  allCoords: LngLat[];
  focusLegIndex: number;
}

export interface HoverAnchor {
  point: LngLat;
  bearingDeg: number;
  legKm: number;
  isSea: boolean;
}

export function getFocusLegIndices(
  pointCount: number,
  activeIdx: number,
  dir: 'forward' | 'reverse',
): [number, number] | null {
  if (pointCount < 2 || activeIdx < 0) return null;
  const clamped = Math.min(activeIdx, pointCount - 1);
  if (dir === 'reverse' && clamped + 1 < pointCount) {
    return [clamped, clamped + 1];
  }
  if (clamped === 0) return [0, 1];
  return [clamped - 1, clamped];
}

export interface RouteOverlayLayerProps {
  map: MapLibreMap | null;
  points: readonly RoutePoint[];
  activeStepIndex?: number;
  accentColor?: string;
  showStepBadges?: boolean;
  pauseAnimation?: boolean;
  journeyViewMode?: JourneyViewMode;
  transitionDirection?: 'forward' | 'reverse';
  speedMultiplier?: TravelSpeed;
  isPaused?: boolean;
  replaySeq?: number;
  onLegArrival?: (stepIndex: number) => void;
  onTravelerFrame?: (frame: TravelerFrame) => void;
  onHoverAnchorChange?: (anchor: HoverAnchor | null) => void;
  onLegPathsChange?: (payload: LegPathsPayload) => void;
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
  focusLeg: [number, number] | null,
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: points.map((pt, index) => ({
      type: 'Feature',
      properties: {
        id: pt.id,
        stepNumber: pt.stepNumber,
        inFocusLeg:
          focusLeg !== null && (index === focusLeg[0] || index === focusLeg[1]),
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

function applyTravelerMarkerStyle(
  el: HTMLDivElement,
  accentColor: string,
  isSea: boolean,
): void {
  el.style.backgroundColor = isSea ? '#e0f2fe' : '#fffbeb';
  el.style.border = `3px solid ${isSea ? '#38bdf8' : accentColor}`;
  el.style.boxShadow = isSea
    ? '0 0 0 6px rgba(56, 189, 248, 0.32), 0 4px 16px rgba(0, 0, 0, 0.6)'
    : '0 0 0 6px rgba(245, 184, 72, 0.35), 0 4px 16px rgba(0, 0, 0, 0.6)';
}

function createTravelerMarkerElement(accentColor: string, isSea: boolean): HTMLDivElement {
  const outer = document.createElement('div');
  outer.style.pointerEvents = 'none';
  outer.style.width = '18px';
  outer.style.height = '18px';
  outer.style.borderRadius = '9999px';
  outer.style.willChange = 'transform';
  applyTravelerMarkerStyle(outer, accentColor, isSea);
  return outer;
}

function concatLegs(legs: readonly LngLat[][], endExclusive: number): LngLat[] {
  const out: LngLat[] = [];
  const limit = Math.min(endExclusive, legs.length);
  for (let i = 0; i < limit; i += 1) {
    const leg = legs[i];
    if (!leg || leg.length === 0) continue;
    if (out.length === 0) out.push(...leg);
    else out.push(...leg.slice(1));
  }
  return out;
}

/**
 * M28.5 RouteOverlayLayer:
 * - Zero idle 75ms dash repaint loop (massive Intel UHD / mobile GPU win!).
 * - Ancient-road snapped polylines + curved sea arcs.
 * - 3-mode visual sync ('satellite' | 'focus' | 'first-person') decoupled from leg RAF
 *   so switching viewpoints mid-glide never cancels an active animation.
 * - Localized A→B spotlight dimming mask in 'focus' mode ONLY.
 * - Persistent glowing circular traveler marker gliding forward (A→B) or reverse (B→A)
 *   at constant arc-length speed with smoothed compass bearing for 1st-person hover tracking.
 */
export function RouteOverlayLayer({
  map,
  points,
  activeStepIndex = -1,
  accentColor = '#f59e0b',
  showStepBadges = true,
  pauseAnimation = false,
  journeyViewMode = 'satellite',
  transitionDirection = 'forward',
  speedMultiplier = 1,
  isPaused = false,
  replaySeq = 0,
  onLegArrival,
  onTravelerFrame,
  onHoverAnchorChange,
  onLegPathsChange,
}: RouteOverlayLayerProps) {
  const [roads, setRoads] = useState<AncientRoadLine[]>([]);
  const markersRef = useRef<Marker[]>([]);
  const travelerRef = useRef<Marker | null>(null);
  const travelerElRef = useRef<HTMLDivElement | null>(null);
  const legRafRef = useRef<number | null>(null);
  const prevActiveIdxRef = useRef<number>(-1);
  const prevReplaySeqRef = useRef<number>(replaySeq);
  const legsRef = useRef<LngLat[][]>([]);
  const allSnappedRef = useRef<LngLat[]>([]);
  const fullActiveRef = useRef<LngLat[]>([]);
  const focusLegRef = useRef<[number, number] | null>(null);
  const syncAllRef = useRef<(() => void) | null>(null);
  const syncModeVisualsRef = useRef<(() => void) | null>(null);

  const viewModeRef = useRef<JourneyViewMode>(journeyViewMode);
  const transitionDirRef = useRef<'forward' | 'reverse'>(transitionDirection);
  const speedRef = useRef<TravelSpeed>(speedMultiplier);
  const pausedRef = useRef<boolean>(isPaused);
  const onArrivalRef = useRef(onLegArrival);
  const onTravelerFrameRef = useRef(onTravelerFrame);
  const onHoverAnchorRef = useRef(onHoverAnchorChange);
  const onLegPathsChangeRef = useRef(onLegPathsChange);

  viewModeRef.current = journeyViewMode;
  transitionDirRef.current = transitionDirection;
  speedRef.current = speedMultiplier;
  pausedRef.current = isPaused;
  onArrivalRef.current = onLegArrival;
  onTravelerFrameRef.current = onTravelerFrame;
  onHoverAnchorRef.current = onHoverAnchorChange;
  onLegPathsChangeRef.current = onLegPathsChange;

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
      travelerElRef.current = null;
      for (const marker of markersRef.current) {
        try {
          marker.remove();
        } catch {
          // Ignore removed marker
        }
      }
      markersRef.current = [];
      legsRef.current = [];
      allSnappedRef.current = [];
      focusLegRef.current = null;
      syncAllRef.current = null;
      syncModeVisualsRef.current = null;
      map.off('styledata', handleStyleData);
      removeOverlayArtifacts(map);
      prevActiveIdxRef.current = -1;
    };
  }, [map]);

  // Mode-visual sync effect (decoupled from leg RAF so mode switches never interrupt gliding!)
  useEffect(() => {
    const applyModeVisuals = () => {
      if (!map || !map.getStyle()) return;
      if (points.length === 0) return;
      if (!ensureSourcesAndLayers(map, accentColor)) return;

      const clampedActiveIdx =
        activeStepIndex >= 0 ? Math.min(activeStepIndex, points.length - 1) : -1;
      const focusLeg = getFocusLegIndices(points.length, clampedActiveIdx, transitionDirection);
      focusLegRef.current = focusLeg;

      const legs = legsRef.current;
      const focusLegCoords =
        focusLeg !== null && legs[focusLeg[0]] ? legs[focusLeg[0]] : [];
      const isFocus = journeyViewMode === 'focus' && focusLegCoords.length >= 2;
      const dimGeoJson = isFocus
        ? buildSpotlightMaskGeoJson(focusLegCoords, { localized: true })
        : EMPTY_COLLECTION;

      try {
        (map.getSource(DIM_SOURCE_ID) as GeoJSONSource | undefined)?.setData(dimGeoJson);
        if (map.getLayer(DIM_LAYER_ID)) {
          map.setLayoutProperty(DIM_LAYER_ID, 'visibility', isFocus ? 'visible' : 'none');
        }
        if (map.getLayer(LINE_LAYER_ID)) {
          map.setPaintProperty(LINE_LAYER_ID, 'line-opacity', journeyViewMode === 'focus' ? 0.65 : 0.84);
        }
        if (map.getLayer(GLOW_LAYER_ID)) {
          map.setPaintProperty(GLOW_LAYER_ID, 'line-opacity', journeyViewMode === 'focus' ? 0.30 : 0.34);
        }
        // In 'focus' mode draw ONLY the active A→B leg (zero leaked criss-cross lines outside spotlight!)
        if (isFocus) {
          (map.getSource(LINE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
            buildLineGeoJson(focusLegCoords),
          );
          if (legRafRef.current === null && focusLeg !== null) {
            const activeLegDone = clampedActiveIdx > focusLeg[0];
            (map.getSource(ACTIVE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
              activeLegDone ? buildLineGeoJson(focusLegCoords) : EMPTY_COLLECTION,
            );
          }
        } else {
          (map.getSource(LINE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
            buildLineGeoJson(allSnappedRef.current),
          );
          if (legRafRef.current === null) {
            (map.getSource(ACTIVE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
              buildLineGeoJson(fullActiveRef.current),
            );
          }
        }
        (map.getSource(POINTS_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
          buildPointsGeoJson(points, clampedActiveIdx, focusLeg),
        );
        if (map.getLayer(POINTS_LAYER_ID)) {
          map.setPaintProperty(
            POINTS_LAYER_ID,
            'circle-opacity',
            journeyViewMode === 'focus' ? ['case', ['get', 'inFocusLeg'], 1, 0] : 1,
          );
          map.setPaintProperty(
            POINTS_LAYER_ID,
            'circle-stroke-opacity',
            journeyViewMode === 'focus' ? ['case', ['get', 'inFocusLeg'], 1, 0] : 1,
          );
        }
      } catch {
        // Ignore disposed style
      }

      // Show only A & B step badges in 'focus' mode; all badges in 'satellite' & 'first-person'
      for (let i = 0; i < markersRef.current.length; i += 1) {
        const el = markersRef.current[i].getElement();
        if (journeyViewMode === 'focus' && focusLeg !== null) {
          el.style.display = i === focusLeg[0] || i === focusLeg[1] ? 'flex' : 'none';
        } else {
          el.style.display = 'flex';
        }
      }
    };

    syncModeVisualsRef.current = applyModeVisuals;
    applyModeVisuals();
  }, [map, journeyViewMode, points, activeStepIndex, transitionDirection, accentColor, showStepBadges, roads]);

  // Data-sync & forward/reverse gliding traveler marker animation
  // Intentionally omits `journeyViewMode` so switching modes mid-glide never cancels RAF!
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
        travelerElRef.current = null;
      }
    };

    const stopLegAnim = () => {
      if (legRafRef.current !== null) {
        window.cancelAnimationFrame(legRafRef.current);
        legRafRef.current = null;
      }
    };

    const ensureTravelerMarker = (lngLat: LngLat, isSea: boolean): Marker => {
      if (travelerRef.current && travelerElRef.current) {
        applyTravelerMarkerStyle(travelerElRef.current, accentColor, isSea);
        travelerRef.current.setLngLat(lngLat);
        return travelerRef.current;
      }
      const el = createTravelerMarkerElement(accentColor, isSea);
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat(lngLat)
        .addTo(map!);
      travelerElRef.current = el;
      travelerRef.current = marker;
      return marker;
    };

    if (!map) {
      clearMarkers();
      clearTraveler();
      stopLegAnim();
      legsRef.current = [];
      allSnappedRef.current = [];
      fullActiveRef.current = [];
      focusLegRef.current = null;
      syncAllRef.current = null;
      prevActiveIdxRef.current = -1;
      onHoverAnchorRef.current?.(null);
      return;
    }

    if (points.length === 0) {
      clearMarkers();
      clearTraveler();
      stopLegAnim();
      legsRef.current = [];
      allSnappedRef.current = [];
      fullActiveRef.current = [];
      focusLegRef.current = null;
      syncAllRef.current = null;
      prevActiveIdxRef.current = -1;
      onHoverAnchorRef.current?.(null);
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
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      legs.push(
        buildSnappedLegPath(
          [a.lng, a.lat],
          [b.lng, b.lat],
          b.travelMode === 'sea' ? 'sea' : 'walk',
          roads,
        ),
      );
    }
    const allSnappedCoords: LngLat[] =
      legs.length > 0
        ? concatLegs(legs, legs.length)
        : [[points[0].lng, points[0].lat]];
    legsRef.current = legs;
    allSnappedRef.current = allSnappedCoords;

    const clampedActiveIdx =
      activeStepIndex >= 0 ? Math.min(activeStepIndex, points.length - 1) : -1;
    const initialFocusLeg = getFocusLegIndices(
      points.length,
      clampedActiveIdx,
      transitionDirRef.current,
    );
    onLegPathsChangeRef.current?.({
      legs,
      allCoords: allSnappedCoords,
      focusLegIndex: initialFocusLeg ? initialFocusLeg[0] : -1,
    });

    const fullActiveCoords: LngLat[] =
      clampedActiveIdx >= 1 ? concatLegs(legs, clampedActiveIdx) : [];
    fullActiveRef.current = fullActiveCoords;

    // Compute stationary resting hover anchor (forward lookahead bearing for 1st-person drone)
    const emitRestingAnchor = () => {
      if (clampedActiveIdx < 0) {
        onHoverAnchorRef.current?.(null);
        return;
      }
      const curPt = points[clampedActiveIdx];
      let bearingDeg = 0;
      let legKm = 18;
      let isSea = curPt.travelMode === 'sea';
      if (clampedActiveIdx < legs.length && legs[clampedActiveIdx].length >= 2) {
        const nextLeg = legs[clampedActiveIdx];
        bearingDeg = samplePathAtProgress(nextLeg, 0.08).bearingDeg;
        const nextPt = points[clampedActiveIdx + 1];
        legKm = approxDistanceKm([curPt.lng, curPt.lat], [nextPt.lng, nextPt.lat]);
        isSea = nextPt.travelMode === 'sea';
      } else if (clampedActiveIdx >= 1 && legs[clampedActiveIdx - 1].length >= 2) {
        const prevLeg = legs[clampedActiveIdx - 1];
        bearingDeg = computeBearingDeg(
          prevLeg[prevLeg.length - 2],
          prevLeg[prevLeg.length - 1],
        );
        const prevPt = points[clampedActiveIdx - 1];
        legKm = approxDistanceKm([prevPt.lng, prevPt.lat], [curPt.lng, curPt.lat]);
        isSea = curPt.travelMode === 'sea';
      }
      onHoverAnchorRef.current?.({
        point: [curPt.lng, curPt.lat],
        bearingDeg,
        legKm,
        isSea,
      });
    };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shouldAnimate = !pauseAnimation && !prefersReducedMotion;

    const prevIdx = prevActiveIdxRef.current;
    const replayTriggered = replaySeq !== prevReplaySeqRef.current;
    prevReplaySeqRef.current = replaySeq;

    const isForwardStep = prevIdx >= 0 && clampedActiveIdx === prevIdx + 1;
    const isReverseStep = prevIdx >= 0 && clampedActiveIdx === prevIdx - 1;
    const currentDir = transitionDirRef.current;
    const isReplay =
      replayTriggered &&
      (clampedActiveIdx >= 1 ||
        (currentDir === 'reverse' && clampedActiveIdx + 1 < points.length));

    let animDir: 'forward' | 'reverse' | null = null;
    if (shouldAnimate) {
      if (isReverseStep) animDir = 'reverse';
      else if (isForwardStep) animDir = 'forward';
      else if (isReplay) {
        animDir =
          currentDir === 'reverse' && clampedActiveIdx + 1 < points.length
            ? 'reverse'
            : clampedActiveIdx >= 1
              ? 'forward'
              : null;
      }
    }
    prevActiveIdxRef.current = clampedActiveIdx;

    const animLegIndex =
      animDir === 'forward'
        ? clampedActiveIdx - 1
        : animDir === 'reverse'
          ? clampedActiveIdx
          : -1;
    const hasAnimLeg =
      animDir !== null &&
      animLegIndex >= 0 &&
      animLegIndex < legs.length &&
      legs[animLegIndex].length >= 2;
    const completedBeforeAnimLeg: LngLat[] =
      hasAnimLeg && animLegIndex >= 1 ? concatLegs(legs, animLegIndex) : [];

    const syncBaseDataAndPaint = (activeOverride?: LngLat[]) => {
      if (!ensureSourcesAndLayers(map, accentColor)) return false;
      try {
        (map.getSource(LINE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
          buildLineGeoJson(allSnappedCoords),
        );
        (map.getSource(ACTIVE_SOURCE_ID) as GeoJSONSource | undefined)?.setData(
          buildLineGeoJson(activeOverride ?? fullActiveCoords),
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
      const focusLeg = getFocusLegIndices(points.length, clampedActiveIdx, transitionDirRef.current);
      for (let i = 0; i < points.length; i += 1) {
        const point = points[i];
        const state: 'active' | 'completed' | 'upcoming' =
          i === clampedActiveIdx ? 'active' : i < clampedActiveIdx ? 'completed' : 'upcoming';
        const el = createStepBadgeElement(point, state, accentColor);
        if (viewModeRef.current === 'focus' && focusLeg !== null) {
          el.style.display = i === focusLeg[0] || i === focusLeg[1] ? 'flex' : 'none';
        }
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
      emitRestingAnchor();

      if (!hasAnimLeg || animDir === null) {
        if (showStepBadges && clampedActiveIdx >= 0) {
          const curPt = points[clampedActiveIdx];
          ensureTravelerMarker([curPt.lng, curPt.lat], curPt.travelMode === 'sea');
        } else {
          clearTraveler();
        }
        return;
      }

      const rawLeg = legs[animLegIndex];
      const animPath: LngLat[] =
        animDir === 'reverse' ? [...rawLeg].reverse() : rawLeg;
      const fromPt = points[animDir === 'reverse' ? animLegIndex + 1 : animLegIndex];
      const toPt = points[animDir === 'reverse' ? animLegIndex : animLegIndex + 1];
      const isSea = points[animLegIndex + 1].travelMode === 'sea';
      const legKm = approxDistanceKm([fromPt.lng, fromPt.lat], [toPt.lng, toPt.lat]);
      // M28.6: Previous 0.5x is now the default 1x pace (sermon-friendly gliding speed)
      const baseDurationMs = Math.max(6400, Math.min(15200, 4000 + legKm * 72));

      const travelerMarker = ensureTravelerMarker(animPath[0], isSea);
      let smoothedBearing = samplePathAtProgress(animPath, 0.04).bearingDeg;
      let progress = 0;
      let lastTs = performance.now();

      // Emit initial frame immediately so 1st-person mode aligns at leg departure
      onTravelerFrameRef.current?.({
        point: animPath[0],
        bearingDeg: smoothedBearing,
        progress: 0,
        rawLegProgress: animDir === 'reverse' ? 1 : 0,
        legIndex: animLegIndex,
        direction: animDir,
        legKm,
        isSea,
        dtSec: 0,
      });

      const step = (now: number) => {
        const dtMs = Math.min(80, Math.max(0, now - lastTs));
        const dtSec = dtMs / 1000;
        lastTs = now;

        if (!pausedRef.current) {
          progress = Math.min(1, progress + (dtMs * speedRef.current) / baseDurationMs);
          // Smooth ease-in-out quadratic for natural departure/arrival feel
          const eased =
            progress < 0.5
              ? 2 * progress * progress
              : 1 - Math.pow(-2 * progress + 2, 2) / 2;
          const sampled = samplePathAtProgress(animPath, eased);
          const lookAhead = samplePathAtProgress(animPath, Math.min(1, eased + 0.04));
          const turnAlpha = dtSec > 0 ? 1 - Math.exp(-dtSec * 4.5) : 0;
          smoothedBearing = lerpAngleDeg(smoothedBearing, lookAhead.bearingDeg, turnAlpha);

          try {
            travelerMarker.setLngLat(sampled.point);
            const activeSrc = map.getSource(ACTIVE_SOURCE_ID) as GeoJSONSource | undefined;
            const isFocusView = viewModeRef.current === 'focus';
            if (animDir === 'forward') {
              const merged =
                !isFocusView && completedBeforeAnimLeg.length > 0
                  ? [...completedBeforeAnimLeg, ...sampled.partialCoords]
                  : sampled.partialCoords;
              activeSrc?.setData(buildLineGeoJson(merged));
            } else {
              // Reverse: retract golden completed trail smoothly backward with the marker
              const remaining = samplePathAtProgress(rawLeg, 1 - eased).partialCoords;
              const merged =
                !isFocusView && completedBeforeAnimLeg.length > 0
                  ? [...completedBeforeAnimLeg, ...remaining]
                  : remaining;
              activeSrc?.setData(buildLineGeoJson(merged));
            }
          } catch {
            legRafRef.current = null;
            return;
          }

          onTravelerFrameRef.current?.({
            point: sampled.point,
            bearingDeg: smoothedBearing,
            progress: eased,
            rawLegProgress: animDir === 'reverse' ? 1 - eased : eased,
            legIndex: animLegIndex,
            direction: animDir,
            legKm,
            isSea,
            dtSec,
          });
        }

        if (progress < 1) {
          legRafRef.current = window.requestAnimationFrame(step);
        } else {
          legRafRef.current = null;
          // Finalize trail & keep traveler marker resting at active stop
          try {
            const activeSrc = map.getSource(ACTIVE_SOURCE_ID) as GeoJSONSource | undefined;
            if (viewModeRef.current === 'focus') {
              const focusLeg = focusLegRef.current;
              const activeLegDone = focusLeg !== null && clampedActiveIdx > focusLeg[0];
              activeSrc?.setData(
                activeLegDone ? buildLineGeoJson(rawLeg) : EMPTY_COLLECTION,
              );
            } else {
              activeSrc?.setData(buildLineGeoJson(fullActiveCoords));
            }
            const curPt = points[clampedActiveIdx];
            travelerMarker.setLngLat([curPt.lng, curPt.lat]);
          } catch {
            // Ignore
          }
          onArrivalRef.current?.(clampedActiveIdx);
        }
      };

      legRafRef.current = window.requestAnimationFrame(step);
    };

    const init = () => {
      const initialActive =
        hasAnimLeg && animDir === 'forward'
          ? completedBeforeAnimLeg
          : hasAnimLeg && animDir === 'reverse'
            ? concatLegs(legs, animLegIndex + 1)
            : undefined;
      if (syncBaseDataAndPaint(initialActive)) {
        syncMarkers();
        syncModeVisualsRef.current?.();
        startLegAnimation();
      }
    };

    syncAllRef.current = () => {
      if (syncBaseDataAndPaint()) {
        syncMarkers();
        syncModeVisualsRef.current?.();
      }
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
      map.off('load', init);
    };
  }, [map, points, activeStepIndex, accentColor, showStepBadges, pauseAnimation, roads, replaySeq]);

  return null;
}
