import { useEffect, useRef } from 'react';
import maplibregl, {
  type GeoJSONSource,
  type Map as MapLibreMap,
  type Marker,
} from 'maplibre-gl';
import type { BiblePlace, FontScale, PlaceCategory } from '../../types/bibleMap';
import { CATEGORY_META } from '../common/placeMeta';
import { AWS_TERRARIUM_SOURCE_ID } from './mapStyle';

const GROUND_ANCHOR_SRC = 'place-ground-anchors-src';
const GROUND_ANCHOR_LAYER = 'place-ground-anchors-layer';

export type LabelMode = 'ko-en' | 'ko' | 'hidden';

export interface PlaceMarkersProps {
  map: MapLibreMap | null;
  places: readonly BiblePlace[];
  selectedPlaceId: string | null;
  onSelectPlace: (place: BiblePlace) => void;
  labelScale?: FontScale;
  labelMode?: LabelMode;
  showModernSubtitle?: boolean;
  journeyPlaceIds?: ReadonlySet<string> | null;
  journeyFocusMode?: boolean;
}

interface MarkerEntry {
  marker: Marker;
  root: HTMLButtonElement;
  inner: HTMLSpanElement;
  label: HTMLSpanElement;
  pinWrap: HTMLSpanElement;
  pin: HTMLSpanElement;
  pulse: HTMLSpanElement;
  stem: HTMLSpanElement;
  place: BiblePlace;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Higher priority labels remain visible first when zooming out (Google 3D Maps style).
 */
const LABEL_PRIORITY: readonly string[] = [
  'jerusalem',
  'sea-of-galilee',
  'dead-sea',
  'mount-sinai',
  'nazareth',
  'mount-hermon',
  'beersheba',
  'caesarea-maritima',
  'gaza',
  'mount-nebo',
  'masada',
  'capernaum',
  'mount-carmel',
  'joppa',
  'dan',
  'shechem',
  'hebron',
  'jericho',
  'bethlehem',
  'caesarea-philippi',
  'jordan-river',
  'mount-tabor',
  'en-gedi',
  'lachish',
  'tiberias',
  'cana',
  'bethel',
  'shiloh',
  'emmaus',
  'qumran',
  'megiddo',
  'samaria',
  'tyre',
  'sidon',
  'hazor',
  'gilgal',
  'gath',
  'ashdod',
  'bethsaida',
  'bethany',
  'rameses',
  'memphis',
  'alexandria',
  'carchemish',
  'smyrna',
  'pergamum',
  'laodicea',
  'colossae',
  'tarshish',
];

const LABEL_PRIORITY_MAP = new Map<string, number>(
  LABEL_PRIORITY.map((id, index) => [id, index]),
);

function estimateLabelWidth(text: string, fontSizePx: number): number {
  let width = 16; // horizontal padding + border
  for (const char of text) {
    width += /[가-힣]/.test(char) ? fontSizePx * 0.98 : fontSizePx * 0.56;
  }
  return width;
}

function createSvgElement(
  tag: string,
  attrs: Record<string, string>,
): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

/**
 * Creates a crisp category SVG icon using safe DOM APIs (no innerHTML).
 */
function createCategoryIcon(category: PlaceCategory): SVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 24 24',
    width: '12',
    height: '12',
    fill: 'none',
    stroke: '#141418',
    'stroke-width': '2.3',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  });

  switch (category) {
    case 'city': {
      // Landmark / citadel silhouette
      svg.appendChild(createSvgElement('path', { d: 'M3 21h18' }));
      svg.appendChild(createSvgElement('path', { d: 'M5 21V9l7-5 7 5v12' }));
      svg.appendChild(createSvgElement('path', { d: 'M10 21v-5h4v5' }));
      break;
    }
    case 'mountain': {
      // Mountain peak
      svg.appendChild(createSvgElement('path', { d: 'M3 19l6.5-11 4 6.5 2.5-3.5 5 8z' }));
      break;
    }
    case 'water': {
      // Gentle waves
      svg.appendChild(
        createSvgElement('path', { d: 'M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0' }),
      );
      svg.appendChild(
        createSvgElement('path', { d: 'M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0' }),
      );
      break;
    }
    case 'wilderness': {
      // Sun over dunes
      svg.appendChild(createSvgElement('circle', { cx: '12', cy: '9', r: '3' }));
      svg.appendChild(createSvgElement('path', { d: 'M3 19c3-4 6-4 9-1s6 3 9-1' }));
      break;
    }
    case 'region': {
      // Compass diamond
      svg.appendChild(createSvgElement('circle', { cx: '12', cy: '12', r: '8' }));
      svg.appendChild(createSvgElement('path', { d: 'M12 7l2 5-2 5-2-5z' }));
      break;
    }
  }

  return svg;
}

function getLabelFontSize(scale: FontScale): string {
  if (scale === 'xl') return '13.5px';
  if (scale === 'lg') return '12px';
  return '11px';
}

function getLabelText(place: BiblePlace, labelMode: LabelMode): string {
  if (labelMode === 'ko-en') return `${place.nameKo} · ${place.nameEn}`;
  return place.nameKo;
}

function applyMarkerVisualState(
  entry: MarkerEntry,
  isSelected: boolean,
  labelScale: FontScale,
  labelMode: LabelMode,
): void {
  const meta = CATEGORY_META[entry.place.category];

  entry.root.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  entry.root.style.zIndex = isSelected ? '40' : '10';
  entry.root.dataset.selected = isSelected ? 'true' : 'false';

  // Inner wrapper scales smoothly without touching MapLibre's outer transform
  entry.inner.style.transform = isSelected ? 'scale(1.12)' : 'scale(1)';

  entry.label.textContent = getLabelText(entry.place, labelMode);
  entry.label.style.fontSize = getLabelFontSize(labelScale);
  entry.label.style.display = labelMode === 'hidden' && !isSelected ? 'none' : 'inline-block';
  entry.label.style.background = isSelected
    ? 'rgba(20, 20, 24, 0.94)'
    : 'rgba(18, 18, 22, 0.86)';
  entry.label.style.color = isSelected ? '#f5f5f7' : 'rgba(245, 245, 247, 0.92)';
  entry.label.style.borderColor = isSelected
    ? 'rgba(229, 184, 105, 0.75)'
    : 'rgba(255, 255, 255, 0.16)';
  entry.label.style.boxShadow = isSelected
    ? '0 8px 20px rgba(0, 0, 0, 0.50), inset 0 1px 0 rgba(255, 255, 255, 0.16)'
    : '0 3px 12px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.10)';
  entry.label.style.fontWeight = isSelected ? '600' : '500';

  entry.pulse.style.display = isSelected ? 'block' : 'none';
  entry.pulse.style.background = meta.color;

  entry.pin.style.background = meta.color;
  entry.pin.style.border = isSelected
    ? '2px solid #f5f5f7'
    : '1.5px solid rgba(255, 255, 255, 0.85)';
  entry.pin.style.boxShadow = isSelected
    ? '0 0 0 3px rgba(229, 184, 105, 0.42), 0 6px 18px rgba(0, 0, 0, 0.55)'
    : '0 3px 10px rgba(0, 0, 0, 0.45)';

  entry.stem.style.background = isSelected ? '#f5f5f7' : meta.color;
}

function createMarkerEntry(
  place: BiblePlace,
  onSelect: (place: BiblePlace) => void,
  labelScale: FontScale,
  labelMode: LabelMode,
): MarkerEntry {
  const meta = CATEGORY_META[place.category];

  // Outer element owned by MapLibre positioning (never transform this element)
  const root = document.createElement('button');
  root.type = 'button';
  root.className = 'bible-marker';
  root.setAttribute('aria-label', `${place.nameKo} (${meta.labelKo}) — 상세 보기`);
  root.title = `${place.nameKo} · ${place.nameEn}`;
  root.style.background = 'transparent';
  root.style.border = 'none';
  root.style.padding = '0';
  root.style.margin = '0';
  root.style.lineHeight = '1';
  root.style.display = 'inline-flex';
  root.style.flexDirection = 'column';
  root.style.alignItems = 'center';

  // Inner wrapper handles hover/selected scale transitions
  const inner = document.createElement('span');
  inner.style.display = 'inline-flex';
  inner.style.flexDirection = 'column';
  inner.style.alignItems = 'center';
  inner.style.transformOrigin = 'bottom center';
  inner.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';

  // Korean place label pill (opaque frosted capsule — zero per-marker blur for Intel UHD 60fps!)
  const label = document.createElement('span');
  label.textContent = place.nameKo;
  label.style.fontFamily =
    '"Pretendard Variable", "Pretendard", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", ui-sans-serif, system-ui, sans-serif';
  label.style.whiteSpace = 'nowrap';
  label.style.padding = '2.5px 8px';
  label.style.borderRadius = '9999px';
  label.style.borderStyle = 'solid';
  label.style.borderWidth = '1px';
  label.style.marginBottom = '4px';
  label.style.letterSpacing = '-0.015em';
  label.style.transition =
    'background-color 180ms ease, color 180ms ease, border-color 180ms ease, opacity 180ms ease';

  // Pin wrapper holds pulse ring + circular pin badge
  const pinWrap = document.createElement('span');
  pinWrap.style.position = 'relative';
  pinWrap.style.display = 'inline-flex';
  pinWrap.style.alignItems = 'center';
  pinWrap.style.justifyContent = 'center';
  pinWrap.style.width = '24px';
  pinWrap.style.height = '24px';

  const pulse = document.createElement('span');
  pulse.className = 'marker-pulse-ring';
  pulse.style.position = 'absolute';
  pulse.style.inset = '0';
  pulse.style.borderRadius = '9999px';
  pulse.style.pointerEvents = 'none';
  pulse.style.display = 'none';

  const pin = document.createElement('span');
  pin.style.position = 'relative';
  pin.style.display = 'inline-flex';
  pin.style.alignItems = 'center';
  pin.style.justifyContent = 'center';
  pin.style.width = '24px';
  pin.style.height = '24px';
  pin.style.borderRadius = '9999px';
  pin.style.transition = 'box-shadow 180ms ease, border-color 180ms ease';
  pin.appendChild(createCategoryIcon(place.category));

  pinWrap.appendChild(pulse);
  pinWrap.appendChild(pin);

  // Pin stem anchored precisely at [lng, lat]
  const stem = document.createElement('span');
  stem.style.display = 'block';
  stem.style.width = '2.5px';
  stem.style.height = '7px';
  stem.style.borderBottomLeftRadius = '9999px';
  stem.style.borderBottomRightRadius = '9999px';
  stem.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.6)';

  inner.appendChild(label);
  inner.appendChild(pinWrap);
  inner.appendChild(stem);
  root.appendChild(inner);

  const entry: MarkerEntry = {
    marker: new maplibregl.Marker({
      element: root,
      anchor: 'bottom',
      subpixelPositioning: true,
    }).setLngLat([place.lng, place.lat]),
    root,
    inner,
    label,
    pinWrap,
    pin,
    pulse,
    stem,
    place,
  };

  root.addEventListener('click', (event) => {
    event.stopPropagation();
    onSelect(entry.place);
  });

  root.addEventListener('mouseenter', () => {
    label.style.opacity = '1';
    if (root.dataset.selected !== 'true') {
      root.style.zIndex = '35';
      inner.style.transform = 'scale(1.1)';
    }
  });

  root.addEventListener('mouseleave', () => {
    if (root.dataset.selected !== 'true') {
      root.style.zIndex = '10';
      inner.style.transform = 'scale(1)';
      if (label.dataset.decluttered === 'true') {
        label.style.opacity = '0';
      }
    }
  });

  applyMarkerVisualState(entry, false, labelScale, labelMode);
  return entry;
}

function syncGroundAnchors(
  map: MapLibreMap,
  places: readonly BiblePlace[],
  selectedPlaceId: string | null,
  journeyPlaceIds: ReadonlySet<string> | null,
  journeyFocusMode: boolean,
): void {
  try {
    if (!map.getStyle()) return;
    const hideOutside =
      journeyFocusMode && journeyPlaceIds !== null && journeyPlaceIds.size > 0;
    const features: GeoJSON.Feature[] = [];
    for (const p of places) {
      if (hideOutside && p.id !== selectedPlaceId && !journeyPlaceIds!.has(p.id)) {
        continue;
      }
      features.push({
        type: 'Feature',
        properties: {
          color: p.id === selectedPlaceId ? '#f5f5f7' : CATEGORY_META[p.category].color,
        },
        geometry: {
          type: 'Point',
          coordinates: [p.lng, p.lat],
        },
      });
    }
    const fc: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features };
    const existing = map.getSource(GROUND_ANCHOR_SRC) as GeoJSONSource | undefined;
    if (existing) {
      existing.setData(fc);
    } else {
      map.addSource(GROUND_ANCHOR_SRC, { type: 'geojson', data: fc });
      map.addLayer({
        id: GROUND_ANCHOR_LAYER,
        type: 'circle',
        source: GROUND_ANCHOR_SRC,
        paint: {
          'circle-radius': 3.5,
          'circle-color': ['get', 'color'],
          'circle-stroke-width': 1.5,
          'circle-stroke-color': 'rgba(12, 12, 16, 0.85)',
          'circle-opacity': 0.92,
          'circle-pitch-alignment': 'map',
          'circle-pitch-scale': 'viewport',
        },
      });
    }
  } catch {
    // Ignore disposed map style
  }
}

export function PlaceMarkers({
  map,
  places,
  selectedPlaceId,
  onSelectPlace,
  labelScale = 'md',
  labelMode = 'ko',
  journeyPlaceIds = null,
  journeyFocusMode = false,
}: PlaceMarkersProps) {
  const markersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const onSelectRef = useRef(onSelectPlace);
  const selectedIdRef = useRef(selectedPlaceId);
  const labelScaleRef = useRef(labelScale);
  const labelModeRef = useRef(labelMode);
  const journeyIdsRef = useRef(journeyPlaceIds);
  const journeyFocusRef = useRef(journeyFocusMode);
  const placesRef = useRef(places);
  const declutterRafRef = useRef<number | null>(null);
  const declutterTimerRef = useRef<number | null>(null);
  const lastDeclutterAtRef = useRef(0);
  const terrainSyncRafRef = useRef<number | null>(null);
  const terrainDirtyRef = useRef(false);

  onSelectRef.current = onSelectPlace;
  selectedIdRef.current = selectedPlaceId;
  labelScaleRef.current = labelScale;
  labelModeRef.current = labelMode;
  journeyIdsRef.current = journeyPlaceIds;
  journeyFocusRef.current = journeyFocusMode;
  placesRef.current = places;

  const scheduleDeclutter = useRef<() => void>(() => {});
  scheduleDeclutter.current = () => {
    if (!map) return;
    if (declutterRafRef.current !== null) return;

    declutterRafRef.current = window.requestAnimationFrame(() => {
      declutterRafRef.current = null;
      lastDeclutterAtRef.current = performance.now();
      const entries = Array.from(markersRef.current.values());
      if (entries.length === 0) return;

      const scale = labelScaleRef.current;
      const fontSizePx = scale === 'xl' ? 13.5 : scale === 'lg' ? 12 : 11;
      const labelHeight = fontSizePx + 8;
      const pinOffsetBottom = 35; // stem + pin height above [lng, lat]
      const padX = 5;
      const padY = 4;
      const hideOutside =
        journeyFocusRef.current &&
        journeyIdsRef.current !== null &&
        journeyIdsRef.current.size > 0;

      // Sort: selected first, then well-known priority landmarks
      entries.sort((a, b) => {
        const aSelected = a.place.id === selectedIdRef.current ? 0 : 1;
        const bSelected = b.place.id === selectedIdRef.current ? 0 : 1;
        if (aSelected !== bSelected) return aSelected - bSelected;
        const aPrio = LABEL_PRIORITY_MAP.get(a.place.id) ?? 999;
        const bPrio = LABEL_PRIORITY_MAP.get(b.place.id) ?? 999;
        return aPrio - bPrio;
      });

      const placed: Array<{ l: number; r: number; t: number; b: number }> = [];

      for (const entry of entries) {
        const isSelected = entry.place.id === selectedIdRef.current;
        if (hideOutside && !isSelected && !journeyIdsRef.current!.has(entry.place.id)) {
          entry.root.style.display = 'none';
          continue;
        }
        entry.root.style.display = 'inline-flex';
        if (labelModeRef.current === 'hidden' && !isSelected) {
          entry.label.dataset.decluttered = 'true';
          entry.label.style.opacity = '0';
          entry.label.style.pointerEvents = 'none';
          entry.root.style.zIndex = '6';
          continue;
        }
        const pt = map.project([entry.place.lng, entry.place.lat]);
        const width = estimateLabelWidth(
          getLabelText(entry.place, labelModeRef.current),
          fontSizePx,
        );
        const box = {
          l: pt.x - width / 2 - padX,
          r: pt.x + width / 2 + padX,
          t: pt.y - pinOffsetBottom - labelHeight - padY,
          b: pt.y - pinOffsetBottom + padY,
        };

        const overlaps =
          !isSelected &&
          placed.some(
            (p) => !(box.r < p.l || box.l > p.r || box.b < p.t || box.t > p.b),
          );

        if (overlaps) {
          entry.label.dataset.decluttered = 'true';
          entry.label.style.opacity = '0';
          entry.label.style.pointerEvents = 'none';
          entry.root.style.zIndex = '5';
        } else {
          const prio = LABEL_PRIORITY_MAP.get(entry.place.id) ?? 19;
          entry.label.dataset.decluttered = 'false';
          entry.label.style.opacity = '1';
          entry.label.style.pointerEvents = 'auto';
          entry.root.style.zIndex = isSelected ? '30' : String(Math.max(6, 25 - prio));
          placed.push(box);
        }
      }
    });
  };

  // Clear all markers and ground-anchor layer when map instance changes or unmounts (StrictMode safe)
  useEffect(() => {
    const entries = markersRef.current;
    return () => {
      if (declutterRafRef.current !== null) {
        window.cancelAnimationFrame(declutterRafRef.current);
        declutterRafRef.current = null;
      }
      if (terrainSyncRafRef.current !== null) {
        window.cancelAnimationFrame(terrainSyncRafRef.current);
        terrainSyncRafRef.current = null;
      }
      for (const entry of entries.values()) {
        entry.marker.remove();
      }
      entries.clear();
      if (map) {
        try {
          if (map.getLayer(GROUND_ANCHOR_LAYER)) map.removeLayer(GROUND_ANCHOR_LAYER);
          if (map.getSource(GROUND_ANCHOR_SRC)) map.removeSource(GROUND_ANCHOR_SRC);
        } catch {
          // Ignore disposed map style
        }
      }
    };
  }, [map]);

  // Re-run label collision decluttering & keep DOM pins tightly glued to latest DEM tile elevation
  useEffect(() => {
    if (!map) return;

    const syncMarkerElevations = () => {
      for (const entry of markersRef.current.values()) {
        if (entry.root.style.display === 'none') continue;
        const internal = entry.marker as unknown as { _update?: () => void };
        if (typeof internal._update === 'function') {
          internal._update();
        } else {
          entry.marker.setLngLat(entry.marker.getLngLat());
        }
      }
    };

    const scheduleTerrainSync = () => {
      if (terrainSyncRafRef.current !== null) return;
      terrainSyncRafRef.current = window.requestAnimationFrame(() => {
        terrainSyncRafRef.current = null;
        terrainDirtyRef.current = false;
        syncMarkerElevations();
      });
    };

    const handleSourceData = (e: { sourceId?: string }) => {
      if (e.sourceId === AWS_TERRARIUM_SOURCE_ID) {
        terrainDirtyRef.current = true;
        scheduleTerrainSync();
      }
    };

    const handleStyleData = () => {
      try {
        if (map.getStyle() && !map.getSource(GROUND_ANCHOR_SRC)) {
          syncGroundAnchors(
            map,
            placesRef.current,
            selectedIdRef.current,
            journeyIdsRef.current,
            journeyFocusRef.current,
          );
        }
      } catch {
        // Ignore disposed map style
      }
    };

    const handleRender = () => {
      if (markersRef.current.size === 0) return;
      if (map.isMoving() || terrainDirtyRef.current) {
        scheduleTerrainSync();
      }
    };

    const handleIdle = () => {
      terrainDirtyRef.current = false;
      syncMarkerElevations();
      scheduleDeclutter.current();
    };

    const onMoveThrottled = () => {
      const elapsed = performance.now() - lastDeclutterAtRef.current;
      if (elapsed >= 110) {
        scheduleDeclutter.current();
      } else if (declutterTimerRef.current === null) {
        declutterTimerRef.current = window.setTimeout(() => {
          declutterTimerRef.current = null;
          scheduleDeclutter.current();
        }, Math.max(0, 110 - elapsed));
      }
    };
    const onSettle = () => {
      if (declutterTimerRef.current !== null) {
        window.clearTimeout(declutterTimerRef.current);
        declutterTimerRef.current = null;
      }
      syncMarkerElevations();
      scheduleDeclutter.current();
    };
    map.on('move', onMoveThrottled);
    map.on('zoom', onMoveThrottled);
    map.on('moveend', onSettle);
    map.on('zoomend', onSettle);
    map.on('resize', onSettle);
    map.on('sourcedata', handleSourceData);
    map.on('styledata', handleStyleData);
    map.on('render', handleRender);
    map.on('idle', handleIdle);
    return () => {
      if (declutterTimerRef.current !== null) {
        window.clearTimeout(declutterTimerRef.current);
        declutterTimerRef.current = null;
      }
      if (terrainSyncRafRef.current !== null) {
        window.cancelAnimationFrame(terrainSyncRafRef.current);
        terrainSyncRafRef.current = null;
      }
      map.off('move', onMoveThrottled);
      map.off('zoom', onMoveThrottled);
      map.off('moveend', onSettle);
      map.off('zoomend', onSettle);
      map.off('resize', onSettle);
      map.off('sourcedata', handleSourceData);
      map.off('styledata', handleStyleData);
      map.off('render', handleRender);
      map.off('idle', handleIdle);
    };
  }, [map]);

  // Synchronize marker set when places or map change
  useEffect(() => {
    if (!map) return;

    const entries = markersRef.current;
    const nextIds = new Set(places.map((place) => place.id));

    for (const [id, entry] of entries.entries()) {
      if (!nextIds.has(id)) {
        entry.marker.remove();
        entries.delete(id);
      }
    }

    for (const place of places) {
      const existing = entries.get(place.id);
      if (existing) {
        existing.place = place;
        existing.marker.setLngLat([place.lng, place.lat]);
        applyMarkerVisualState(
          existing,
          place.id === selectedIdRef.current,
          labelScaleRef.current,
          labelModeRef.current,
        );
      } else {
        const entry = createMarkerEntry(
          place,
          (clickedPlace) => onSelectRef.current(clickedPlace),
          labelScaleRef.current,
          labelModeRef.current,
        );
        entry.marker.addTo(map);
        applyMarkerVisualState(
          entry,
          place.id === selectedIdRef.current,
          labelScaleRef.current,
          labelModeRef.current,
        );
        entries.set(place.id, entry);
      }
    }
    if (map.getStyle()) {
      syncGroundAnchors(
        map,
        places,
        selectedIdRef.current,
        journeyIdsRef.current,
        journeyFocusRef.current,
      );
    }
    scheduleDeclutter.current();
  }, [map, places]);

  // Update visual selection, label scale, label mode & journey focus filter in place
  useEffect(() => {
    for (const [id, entry] of markersRef.current.entries()) {
      applyMarkerVisualState(entry, id === selectedPlaceId, labelScale, labelMode);
    }
    if (map && map.getStyle()) {
      syncGroundAnchors(map, placesRef.current, selectedPlaceId, journeyPlaceIds, journeyFocusMode);
    }
    scheduleDeclutter.current();
  }, [map, selectedPlaceId, labelScale, labelMode, journeyPlaceIds, journeyFocusMode]);

  return null;
}
