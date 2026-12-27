import { useEffect, useRef } from 'react';
import maplibregl, { type Map as MapLibreMap, type Marker } from 'maplibre-gl';
import type { BiblePlace, FontScale, PlaceCategory } from '../../types/bibleMap';
import { CATEGORY_META } from '../common/placeMeta';

export interface PlaceMarkersProps {
  map: MapLibreMap | null;
  places: readonly BiblePlace[];
  selectedPlaceId: string | null;
  onSelectPlace: (place: BiblePlace) => void;
  labelScale?: FontScale;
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
    width: '13',
    height: '13',
    fill: 'none',
    stroke: '#0c0a09',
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

function applyMarkerVisualState(
  entry: MarkerEntry,
  isSelected: boolean,
  labelScale: FontScale,
): void {
  const meta = CATEGORY_META[entry.place.category];

  entry.root.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  entry.root.style.zIndex = isSelected ? '40' : '10';
  entry.root.dataset.selected = isSelected ? 'true' : 'false';

  // Inner wrapper scales smoothly without touching MapLibre's outer transform
  entry.inner.style.transform = isSelected ? 'scale(1.16)' : 'scale(1)';

  entry.label.style.fontSize = getLabelFontSize(labelScale);
  entry.label.style.background = isSelected
    ? 'rgba(28, 25, 23, 0.96)'
    : 'rgba(12, 10, 9, 0.8)';
  entry.label.style.color = isSelected ? '#fde68a' : '#f5f5f4';
  entry.label.style.borderColor = isSelected
    ? 'rgba(251, 191, 36, 0.85)'
    : 'rgba(168, 162, 158, 0.35)';
  entry.label.style.boxShadow = isSelected
    ? '0 6px 18px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(251, 191, 36, 0.35)'
    : '0 2px 10px rgba(0, 0, 0, 0.45)';
  entry.label.style.fontWeight = isSelected ? '700' : '600';

  entry.pulse.style.display = isSelected ? 'block' : 'none';
  entry.pulse.style.background = meta.color;

  entry.pin.style.background = meta.color;
  entry.pin.style.border = isSelected
    ? '2.5px solid #fef3c7'
    : '1.5px solid rgba(255, 255, 255, 0.85)';
  entry.pin.style.boxShadow = isSelected
    ? `0 0 0 3px rgba(251, 191, 36, 0.45), 0 6px 18px rgba(0, 0, 0, 0.65)`
    : '0 3px 10px rgba(0, 0, 0, 0.55)';

  entry.stem.style.background = isSelected ? '#fef3c7' : meta.color;
}

function createMarkerEntry(
  place: BiblePlace,
  onSelect: (place: BiblePlace) => void,
  labelScale: FontScale,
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

  // Korean place label pill
  const label = document.createElement('span');
  label.textContent = place.nameKo;
  label.style.fontFamily = '"Noto Sans KR", ui-sans-serif, system-ui, sans-serif';
  label.style.whiteSpace = 'nowrap';
  label.style.padding = '2px 7px';
  label.style.borderRadius = '9999px';
  label.style.borderStyle = 'solid';
  label.style.borderWidth = '1px';
  label.style.marginBottom = '4px';
  label.style.letterSpacing = '-0.01em';
  label.style.backdropFilter = 'blur(6px)';
  label.style.transition = 'background-color 150ms ease, color 150ms ease, border-color 150ms ease';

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
    if (root.dataset.selected !== 'true') {
      root.style.zIndex = '30';
      inner.style.transform = 'scale(1.1)';
    }
  });

  root.addEventListener('mouseleave', () => {
    if (root.dataset.selected !== 'true') {
      root.style.zIndex = '10';
      inner.style.transform = 'scale(1)';
    }
  });

  applyMarkerVisualState(entry, false, labelScale);
  return entry;
}

export function PlaceMarkers({
  map,
  places,
  selectedPlaceId,
  onSelectPlace,
  labelScale = 'md',
}: PlaceMarkersProps) {
  const markersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const onSelectRef = useRef(onSelectPlace);
  const selectedIdRef = useRef(selectedPlaceId);
  const labelScaleRef = useRef(labelScale);

  onSelectRef.current = onSelectPlace;
  selectedIdRef.current = selectedPlaceId;
  labelScaleRef.current = labelScale;

  // Clear all markers when map instance changes or unmounts (StrictMode safe)
  useEffect(() => {
    const entries = markersRef.current;
    return () => {
      for (const entry of entries.values()) {
        entry.marker.remove();
      }
      entries.clear();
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
        );
      } else {
        const entry = createMarkerEntry(
          place,
          (clickedPlace) => onSelectRef.current(clickedPlace),
          labelScaleRef.current,
        );
        entry.marker.addTo(map);
        applyMarkerVisualState(
          entry,
          place.id === selectedIdRef.current,
          labelScaleRef.current,
        );
        entries.set(place.id, entry);
      }
    }
  }, [map, places]);

  // Update visual selection & label scale in place without rebuilding DOM markers
  useEffect(() => {
    for (const [id, entry] of markersRef.current.entries()) {
      applyMarkerVisualState(entry, id === selectedPlaceId, labelScale);
    }
  }, [selectedPlaceId, labelScale]);

  return null;
}
