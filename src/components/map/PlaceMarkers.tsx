import { useEffect, useRef } from 'react';
import maplibregl, {
  type GeoJSONSource,
  type Map as MapLibreMap,
  type MapLayerMouseEvent,
  type Marker,
} from 'maplibre-gl';
import type { BiblePlace, FontScale, PlaceCategory } from '../../types/bibleMap';
import { CATEGORY_META } from '../common/placeMeta';
import { AWS_TERRARIUM_SOURCE_ID } from './mapStyle';

const PLACE_MARKERS_SRC = 'place-markers-src';
const GROUND_ANCHOR_LAYER = 'place-ground-anchors-layer';
export const PLACE_PINS_LAYER = 'place-pins-layer';
export const PLACE_LABELS_LAYER = 'place-labels-layer';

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

const SVG_NS = 'http://www.w3.org/2000/svg';
const FONT_FAMILY =
  '"Pretendard Variable", "Pretendard", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", ui-sans-serif, system-ui, sans-serif';
const CATEGORIES: readonly PlaceCategory[] = [
  'city',
  'mountain',
  'water',
  'wilderness',
  'region',
];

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
  LABEL_PRIORITY.map((id, index) => [id, index + 1]),
);

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

function getLabelFontSizePx(scale: FontScale): number {
  if (scale === 'xl') return 13.5;
  if (scale === 'lg') return 12;
  return 11;
}

function getLabelText(place: BiblePlace, labelMode: LabelMode): string {
  if (labelMode === 'ko-en') return `${place.nameKo} · ${place.nameEn}`;
  return place.nameKo;
}

function getLabelImageId(
  placeId: string,
  labelMode: LabelMode,
  labelScale: FontScale,
): string {
  return `lbl|${labelMode}|${labelScale}|${placeId}`;
}

function getPinImageId(category: PlaceCategory): string {
  return `pin-${category}`;
}

function drawCategoryIcon2D(
  ctx: CanvasRenderingContext2D,
  category: PlaceCategory,
  cx: number,
  cy: number,
  size: number,
): void {
  const s = size / 24;
  const ox = cx - size / 2;
  const oy = cy - size / 2;
  const px = (x: number) => ox + x * s;
  const py = (y: number) => oy + y * s;

  ctx.save();
  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 2.3 * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();

  switch (category) {
    case 'city': {
      ctx.moveTo(px(3), py(21));
      ctx.lineTo(px(21), py(21));
      ctx.moveTo(px(5), py(21));
      ctx.lineTo(px(5), py(9));
      ctx.lineTo(px(12), py(4));
      ctx.lineTo(px(19), py(9));
      ctx.lineTo(px(19), py(21));
      ctx.moveTo(px(10), py(21));
      ctx.lineTo(px(10), py(16));
      ctx.lineTo(px(14), py(16));
      ctx.lineTo(px(14), py(21));
      break;
    }
    case 'mountain': {
      ctx.moveTo(px(3), py(19));
      ctx.lineTo(px(9.5), py(8));
      ctx.lineTo(px(13.5), py(14.5));
      ctx.lineTo(px(16), py(11));
      ctx.lineTo(px(21), py(19));
      ctx.closePath();
      break;
    }
    case 'water': {
      ctx.moveTo(px(3), py(9));
      ctx.bezierCurveTo(px(5), py(7), px(7), py(7), px(9), py(9));
      ctx.bezierCurveTo(px(11), py(11), px(13), py(11), px(15), py(9));
      ctx.bezierCurveTo(px(17), py(7), px(19), py(7), px(21), py(9));
      ctx.moveTo(px(3), py(15));
      ctx.bezierCurveTo(px(5), py(13), px(7), py(13), px(9), py(15));
      ctx.bezierCurveTo(px(11), py(17), px(13), py(17), px(15), py(15));
      ctx.bezierCurveTo(px(17), py(13), px(19), py(13), px(21), py(15));
      break;
    }
    case 'wilderness': {
      ctx.arc(px(12), py(9), 3 * s, 0, Math.PI * 2);
      ctx.moveTo(px(3), py(19));
      ctx.bezierCurveTo(px(6), py(15), px(9), py(15), px(12), py(18));
      ctx.bezierCurveTo(px(15), py(21), px(18), py(21), px(21), py(17));
      break;
    }
    case 'region': {
      ctx.arc(px(12), py(12), 8 * s, 0, Math.PI * 2);
      ctx.moveTo(px(12), py(7));
      ctx.lineTo(px(14), py(12));
      ctx.lineTo(px(12), py(17));
      ctx.lineTo(px(10), py(12));
      ctx.closePath();
      break;
    }
  }
  ctx.stroke();
  ctx.restore();
}

function renderPinSprite(category: PlaceCategory): ImageData {
  // 32x40 CSS px @ pixelRatio 2 => 64x80 px
  const w = 64;
  const h = 80;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const color = CATEGORY_META[category].color;

  const cx = w / 2;
  const pinR = 24; // 12 CSS px radius => 24 CSS px diameter
  const cy = 38; // leaves room for soft shadow above; bottom of circle at y = 62
  const stemTop = cy + pinR - 1;
  const stemBottom = 78; // 7 CSS px stem down to anchor tip at bottom

  // Stem shadow & stem
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.roundRect(cx - 2.5, stemTop, 5, stemBottom - stemTop, [0, 0, 3, 3]);
  ctx.fill();
  ctx.restore();

  // Circle badge with drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, pinR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp white border
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, pinR - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Category glyph
  drawCategoryIcon2D(ctx, category, cx, cy, 24);

  return ctx.getImageData(0, 0, w, h);
}

function renderLabelPillSprite(text: string, labelScale: FontScale): ImageData {
  const ratio = 2;
  const fontSize = getLabelFontSizePx(labelScale);
  const fontSpec = `500 ${fontSize * ratio}px ${FONT_FAMILY}`;
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;
  mctx.font = fontSpec;
  const metrics = mctx.measureText(text);
  const textW = Math.ceil(metrics.width);

  const padX = 8 * ratio;
  const pillH = Math.ceil((fontSize + 9) * ratio);
  const shadowPadX = 4 * ratio;
  const shadowPadTop = 2 * ratio;
  const shadowPadBottom = 6 * ratio;

  const pillW = Math.max(pillH, textW + padX * 2);
  const w = Math.ceil(pillW + shadowPadX * 2);
  const h = Math.ceil(pillH + shadowPadTop + shadowPadBottom);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const rx = shadowPadX;
  const ry = shadowPadTop;
  const r = pillH / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = 'rgba(18, 18, 22, 0.88)';
  ctx.beginPath();
  ctx.roundRect(rx, ry, pillW, pillH, r);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1 * ratio;
  ctx.beginPath();
  ctx.roundRect(rx + 1, ry + 1, pillW - 2, pillH - 2, r - 1);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.font = fontSpec;
  ctx.fillStyle = 'rgba(245, 245, 247, 0.94)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, rx + pillW / 2, ry + pillH / 2 + 1);
  ctx.restore();

  return ctx.getImageData(0, 0, w, h);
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

function createCategoryIconSvg(category: PlaceCategory): SVGElement {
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
      svg.appendChild(createSvgElement('path', { d: 'M3 21h18' }));
      svg.appendChild(createSvgElement('path', { d: 'M5 21V9l7-5 7 5v12' }));
      svg.appendChild(createSvgElement('path', { d: 'M10 21v-5h4v5' }));
      break;
    }
    case 'mountain': {
      svg.appendChild(createSvgElement('path', { d: 'M3 19l6.5-11 4 6.5 2.5-3.5 5 8z' }));
      break;
    }
    case 'water': {
      svg.appendChild(
        createSvgElement('path', { d: 'M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0' }),
      );
      svg.appendChild(
        createSvgElement('path', { d: 'M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0' }),
      );
      break;
    }
    case 'wilderness': {
      svg.appendChild(createSvgElement('circle', { cx: '12', cy: '9', r: '3' }));
      svg.appendChild(createSvgElement('path', { d: 'M3 19c3-4 6-4 9-1s6 3 9-1' }));
      break;
    }
    case 'region': {
      svg.appendChild(createSvgElement('circle', { cx: '12', cy: '12', r: '8' }));
      svg.appendChild(createSvgElement('path', { d: 'M12 7l2 5-2 5-2-5z' }));
      break;
    }
  }

  return svg;
}

function createSelectedMarkerElement(
  place: BiblePlace,
  labelScale: FontScale,
  labelMode: LabelMode,
  onClick: () => void,
): HTMLButtonElement {
  const meta = CATEGORY_META[place.category];
  const root = document.createElement('button');
  root.type = 'button';
  root.className = 'bible-marker';
  root.dataset.selected = 'true';
  root.setAttribute('aria-pressed', 'true');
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
  root.style.zIndex = '40';

  const inner = document.createElement('span');
  inner.style.display = 'inline-flex';
  inner.style.flexDirection = 'column';
  inner.style.alignItems = 'center';
  inner.style.transformOrigin = 'bottom center';
  inner.style.transform = 'scale(1.12)';

  const label = document.createElement('span');
  label.textContent = getLabelText(place, labelMode);
  label.style.fontFamily = FONT_FAMILY;
  label.style.fontSize = `${getLabelFontSizePx(labelScale)}px`;
  label.style.whiteSpace = 'nowrap';
  label.style.padding = '2.5px 8px';
  label.style.borderRadius = '9999px';
  label.style.border = '1px solid rgba(229, 184, 105, 0.78)';
  label.style.marginBottom = '4px';
  label.style.letterSpacing = '-0.015em';
  label.style.background = 'rgba(20, 20, 24, 0.94)';
  label.style.color = '#f5f5f7';
  label.style.fontWeight = '600';
  label.style.boxShadow =
    '0 8px 20px rgba(0, 0, 0, 0.50), inset 0 1px 0 rgba(255, 255, 255, 0.16)';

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
  pulse.style.background = meta.color;

  const pin = document.createElement('span');
  pin.style.position = 'relative';
  pin.style.display = 'inline-flex';
  pin.style.alignItems = 'center';
  pin.style.justifyContent = 'center';
  pin.style.width = '24px';
  pin.style.height = '24px';
  pin.style.borderRadius = '9999px';
  pin.style.background = meta.color;
  pin.style.border = '2px solid #f5f5f7';
  pin.style.boxShadow =
    '0 0 0 3px rgba(229, 184, 105, 0.42), 0 6px 18px rgba(0, 0, 0, 0.55)';
  pin.appendChild(createCategoryIconSvg(place.category));

  pinWrap.appendChild(pulse);
  pinWrap.appendChild(pin);

  const stem = document.createElement('span');
  stem.style.display = 'block';
  stem.style.width = '2.5px';
  stem.style.height = '7px';
  stem.style.borderBottomLeftRadius = '9999px';
  stem.style.borderBottomRightRadius = '9999px';
  stem.style.background = '#f5f5f7';
  stem.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.6)';

  inner.appendChild(label);
  inner.appendChild(pinWrap);
  inner.appendChild(stem);
  root.appendChild(inner);

  root.addEventListener('click', (event) => {
    event.stopPropagation();
    onClick();
  });

  return root;
}

function createHoverPillElement(): HTMLDivElement {
  const el = document.createElement('div');
  el.style.pointerEvents = 'none';
  el.style.fontFamily = FONT_FAMILY;
  el.style.whiteSpace = 'nowrap';
  el.style.padding = '3px 9px';
  el.style.borderRadius = '9999px';
  el.style.border = '1px solid rgba(229, 184, 105, 0.55)';
  el.style.background = 'rgba(18, 18, 22, 0.94)';
  el.style.color = '#f5f5f7';
  el.style.fontSize = '11px';
  el.style.fontWeight = '600';
  el.style.letterSpacing = '-0.015em';
  el.style.boxShadow = '0 6px 18px rgba(0, 0, 0, 0.48)';
  el.style.zIndex = '35';
  return el;
}

function buildMarkersGeoJson(
  places: readonly BiblePlace[],
  selectedPlaceId: string | null,
  labelMode: LabelMode,
  labelScale: FontScale,
  journeyPlaceIds: ReadonlySet<string> | null,
  journeyFocusMode: boolean,
): GeoJSON.FeatureCollection {
  const hideOutside =
    journeyFocusMode && journeyPlaceIds !== null && journeyPlaceIds.size > 0;
  const features: GeoJSON.Feature[] = [];
  for (const p of places) {
    if (hideOutside && p.id !== selectedPlaceId && !journeyPlaceIds!.has(p.id)) {
      continue;
    }
    const isSelected = p.id === selectedPlaceId;
    features.push({
      type: 'Feature',
      properties: {
        id: p.id,
        category: p.category,
        color: isSelected ? '#f5f5f7' : CATEGORY_META[p.category].color,
        labelImg: getLabelImageId(p.id, labelMode, labelScale),
        sortKey: LABEL_PRIORITY_MAP.get(p.id) ?? 100,
        isSelected,
      },
      geometry: {
        type: 'Point',
        coordinates: [p.lng, p.lat],
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

function ensureLayers(map: MapLibreMap, labelMode: LabelMode): boolean {
  try {
    if (!map.getStyle()) return false;
    if (!map.getSource(PLACE_MARKERS_SRC)) {
      map.addSource(PLACE_MARKERS_SRC, {
        type: 'geojson',
        data: EMPTY_FC,
        maxzoom: 12,
        buffer: 64,
      });
    }
    if (!map.getLayer(GROUND_ANCHOR_LAYER)) {
      map.addLayer({
        id: GROUND_ANCHOR_LAYER,
        type: 'circle',
        source: PLACE_MARKERS_SRC,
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
    if (!map.getLayer(PLACE_PINS_LAYER)) {
      map.addLayer({
        id: PLACE_PINS_LAYER,
        type: 'symbol',
        source: PLACE_MARKERS_SRC,
        filter: ['!', ['get', 'isSelected']],
        layout: {
          'icon-image': ['concat', 'pin-', ['get', 'category']],
          'icon-anchor': 'bottom',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'symbol-sort-key': ['get', 'sortKey'],
        },
      });
    }
    if (!map.getLayer(PLACE_LABELS_LAYER)) {
      map.addLayer({
        id: PLACE_LABELS_LAYER,
        type: 'symbol',
        source: PLACE_MARKERS_SRC,
        filter: ['!', ['get', 'isSelected']],
        layout: {
          visibility: labelMode === 'hidden' ? 'none' : 'visible',
          'icon-image': ['get', 'labelImg'],
          'icon-anchor': 'bottom',
          'icon-offset': [0, -34],
          'icon-allow-overlap': false,
          'icon-ignore-placement': false,
          'icon-padding': 4,
          'symbol-sort-key': ['get', 'sortKey'],
        },
      });
    } else {
      map.setLayoutProperty(
        PLACE_LABELS_LAYER,
        'visibility',
        labelMode === 'hidden' ? 'none' : 'visible',
      );
    }
    return true;
  } catch {
    return false;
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
  const onSelectRef = useRef(onSelectPlace);
  const selectedIdRef = useRef(selectedPlaceId);
  const labelScaleRef = useRef(labelScale);
  const labelModeRef = useRef(labelMode);
  const journeyIdsRef = useRef(journeyPlaceIds);
  const journeyFocusRef = useRef(journeyFocusMode);
  const placesRef = useRef(places);
  const placesByIdRef = useRef<Map<string, BiblePlace>>(new Map());
  const registeredLabelsRef = useRef<Set<string>>(new Set());
  const lastModeScaleRef = useRef<string>(`${labelMode}|${labelScale}`);
  const selectedMarkerRef = useRef<Marker | null>(null);
  const selectedMarkerKeyRef = useRef<string>('');
  const hoverMarkerRef = useRef<Marker | null>(null);
  const hoverPlaceIdRef = useRef<string | null>(null);
  const lastClickEventRef = useRef<Event | null>(null);
  const terrainSyncRafRef = useRef<number | null>(null);

  onSelectRef.current = onSelectPlace;
  selectedIdRef.current = selectedPlaceId;
  labelScaleRef.current = labelScale;
  labelModeRef.current = labelMode;
  journeyIdsRef.current = journeyPlaceIds;
  journeyFocusRef.current = journeyFocusMode;
  placesRef.current = places;

  const ensureSprites = (targetMap: MapLibreMap, forceRedrawLabels = false) => {
    try {
      if (!targetMap.getStyle()) return;
      for (const cat of CATEGORIES) {
        const pinId = getPinImageId(cat);
        if (!targetMap.hasImage(pinId)) {
          targetMap.addImage(pinId, renderPinSprite(cat), { pixelRatio: 2 });
        }
      }

      const mode = labelModeRef.current;
      const scale = labelScaleRef.current;
      const nextModeScale = `${mode}|${scale}`;
      if (nextModeScale !== lastModeScaleRef.current) {
        for (const oldId of registeredLabelsRef.current) {
          if (targetMap.hasImage(oldId)) {
            targetMap.removeImage(oldId);
          }
        }
        registeredLabelsRef.current.clear();
        lastModeScaleRef.current = nextModeScale;
      }

      if (mode === 'hidden') return;

      for (const place of placesRef.current) {
        const imgId = getLabelImageId(place.id, mode, scale);
        const exists = targetMap.hasImage(imgId);
        if (forceRedrawLabels && exists) {
          targetMap.updateImage(imgId, renderLabelPillSprite(getLabelText(place, mode), scale));
          registeredLabelsRef.current.add(imgId);
        } else if (!exists) {
          targetMap.addImage(
            imgId,
            renderLabelPillSprite(getLabelText(place, mode), scale),
            { pixelRatio: 2 },
          );
          registeredLabelsRef.current.add(imgId);
        }
      }
    } catch {
      // Ignore disposed style
    }
  };

  const syncSelectedDomMarker = (targetMap: MapLibreMap) => {
    const selId = selectedIdRef.current;
    const hideOutside =
      journeyFocusRef.current &&
      journeyIdsRef.current !== null &&
      journeyIdsRef.current.size > 0;
    const selPlace = selId ? placesByIdRef.current.get(selId) ?? null : null;
    const shouldShow =
      selPlace !== null &&
      (!hideOutside || selPlace.id === selId || journeyIdsRef.current!.has(selPlace.id));

    if (!shouldShow || !selPlace) {
      if (selectedMarkerRef.current) {
        selectedMarkerRef.current.remove();
        selectedMarkerRef.current = null;
        selectedMarkerKeyRef.current = '';
      }
      return;
    }

    const key = `${selPlace.id}|${labelModeRef.current}|${labelScaleRef.current}`;
    if (selectedMarkerRef.current && selectedMarkerKeyRef.current === key) {
      selectedMarkerRef.current.setLngLat([selPlace.lng, selPlace.lat]);
      return;
    }

    if (selectedMarkerRef.current) {
      selectedMarkerRef.current.remove();
      selectedMarkerRef.current = null;
    }

    const el = createSelectedMarkerElement(
      selPlace,
      labelScaleRef.current,
      labelModeRef.current,
      () => onSelectRef.current(selPlace),
    );
    selectedMarkerRef.current = new maplibregl.Marker({
      element: el,
      anchor: 'bottom',
      subpixelPositioning: true,
    })
      .setLngLat([selPlace.lng, selPlace.lat])
      .addTo(targetMap);
    selectedMarkerKeyRef.current = key;
  };

  const syncSourceData = (targetMap: MapLibreMap) => {
    if (!ensureLayers(targetMap, labelModeRef.current)) return;
    ensureSprites(targetMap);
    const fc = buildMarkersGeoJson(
      placesRef.current,
      selectedIdRef.current,
      labelModeRef.current,
      labelScaleRef.current,
      journeyIdsRef.current,
      journeyFocusRef.current,
    );
    try {
      (targetMap.getSource(PLACE_MARKERS_SRC) as GeoJSONSource | undefined)?.setData(fc);
    } catch {
      // Ignore disposed style
    }
    syncSelectedDomMarker(targetMap);
  };

  // Lifecycle: wire map events, fonts refresh, and full cleanup on unmount/map change
  useEffect(() => {
    if (!map) return;
    let disposed = false;

    const syncSelectedElevation = () => {
      const m = selectedMarkerRef.current;
      if (!m) return;
      const internal = m as unknown as { _update?: () => void };
      if (typeof internal._update === 'function') internal._update();
      else m.setLngLat(m.getLngLat());
    };

    const scheduleSelectedSync = () => {
      if (terrainSyncRafRef.current !== null) return;
      terrainSyncRafRef.current = window.requestAnimationFrame(() => {
        terrainSyncRafRef.current = null;
        if (!disposed) syncSelectedElevation();
      });
    };

    const handleSourceData = (e: { sourceId?: string }) => {
      if (e.sourceId === AWS_TERRARIUM_SOURCE_ID && selectedMarkerRef.current) {
        scheduleSelectedSync();
      }
    };

    const handleStyleData = () => {
      try {
        if (map.getStyle() && !map.getSource(PLACE_MARKERS_SRC)) {
          syncSourceData(map);
        }
      } catch {
        // Ignore disposed style
      }
    };

    const handleStyleImageMissing = (e: { id?: string }) => {
      const id = e.id;
      if (!id) return;
      try {
        if (id.startsWith('pin-')) {
          const cat = id.slice(4) as PlaceCategory;
          if (CATEGORIES.includes(cat) && !map.hasImage(id)) {
            map.addImage(id, renderPinSprite(cat), { pixelRatio: 2 });
          }
          return;
        }
        if (id.startsWith('lbl|')) {
          const parts = id.split('|');
          const mode = parts[1] as LabelMode;
          const scale = parts[2] as FontScale;
          const placeId = parts.slice(3).join('|');
          const place = placesByIdRef.current.get(placeId);
          if (place && mode !== 'hidden' && !map.hasImage(id)) {
            map.addImage(
              id,
              renderLabelPillSprite(getLabelText(place, mode), scale),
              { pixelRatio: 2 },
            );
            registeredLabelsRef.current.add(id);
          }
        }
      } catch {
        // Ignore
      }
    };

    const hideHover = () => {
      hoverPlaceIdRef.current = null;
      map.getCanvas().style.cursor = '';
      if (hoverMarkerRef.current) {
        hoverMarkerRef.current.remove();
        hoverMarkerRef.current = null;
      }
    };

    const handleFeatureHover = (e: MapLayerMouseEvent) => {
      const id = e.features?.[0]?.properties?.id as string | undefined;
      if (!id || id === selectedIdRef.current) {
        hideHover();
        return;
      }
      const place = placesByIdRef.current.get(id);
      if (!place) {
        hideHover();
        return;
      }
      map.getCanvas().style.cursor = 'pointer';
      if (hoverPlaceIdRef.current === id && hoverMarkerRef.current) return;
      hoverPlaceIdRef.current = id;
      if (!hoverMarkerRef.current) {
        hoverMarkerRef.current = new maplibregl.Marker({
          element: createHoverPillElement(),
          anchor: 'bottom',
          offset: [0, -34],
          subpixelPositioning: true,
        });
      }
      const el = hoverMarkerRef.current.getElement();
      el.textContent = getLabelText(place, labelModeRef.current === 'ko-en' ? 'ko-en' : 'ko');
      el.style.fontSize = `${getLabelFontSizePx(labelScaleRef.current)}px`;
      hoverMarkerRef.current.setLngLat([place.lng, place.lat]).addTo(map);
    };

    const handleFeatureClick = (e: MapLayerMouseEvent) => {
      if (e.originalEvent && lastClickEventRef.current === e.originalEvent) return;
      if (e.originalEvent) lastClickEventRef.current = e.originalEvent;
      const id = e.features?.[0]?.properties?.id as string | undefined;
      if (!id) return;
      const place = placesByIdRef.current.get(id);
      if (!place) return;
      hideHover();
      onSelectRef.current(place);
    };

    const handleSettle = () => {
      syncSelectedElevation();
    };

    map.on('sourcedata', handleSourceData);
    map.on('styledata', handleStyleData);
    map.on('styleimagemissing', handleStyleImageMissing);
    map.on('moveend', handleSettle);
    map.on('idle', handleSettle);
    map.on('click', PLACE_PINS_LAYER, handleFeatureClick);
    map.on('click', PLACE_LABELS_LAYER, handleFeatureClick);
    map.on('mousemove', PLACE_PINS_LAYER, handleFeatureHover);
    map.on('mousemove', PLACE_LABELS_LAYER, handleFeatureHover);
    map.on('mouseleave', PLACE_PINS_LAYER, hideHover);
    map.on('mouseleave', PLACE_LABELS_LAYER, hideHover);

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!disposed && map.getStyle()) {
          ensureSprites(map, true);
        }
      });
    }

    return () => {
      disposed = true;
      if (terrainSyncRafRef.current !== null) {
        window.cancelAnimationFrame(terrainSyncRafRef.current);
        terrainSyncRafRef.current = null;
      }
      if (selectedMarkerRef.current) {
        selectedMarkerRef.current.remove();
        selectedMarkerRef.current = null;
        selectedMarkerKeyRef.current = '';
      }
      if (hoverMarkerRef.current) {
        hoverMarkerRef.current.remove();
        hoverMarkerRef.current = null;
        hoverPlaceIdRef.current = null;
      }
      map.off('sourcedata', handleSourceData);
      map.off('styledata', handleStyleData);
      map.off('styleimagemissing', handleStyleImageMissing);
      map.off('moveend', handleSettle);
      map.off('idle', handleSettle);
      map.off('click', PLACE_PINS_LAYER, handleFeatureClick);
      map.off('click', PLACE_LABELS_LAYER, handleFeatureClick);
      map.off('mousemove', PLACE_PINS_LAYER, handleFeatureHover);
      map.off('mousemove', PLACE_LABELS_LAYER, handleFeatureHover);
      map.off('mouseleave', PLACE_PINS_LAYER, hideHover);
      map.off('mouseleave', PLACE_LABELS_LAYER, hideHover);
      try {
        map.getCanvas().style.cursor = '';
        if (map.getLayer(PLACE_LABELS_LAYER)) map.removeLayer(PLACE_LABELS_LAYER);
        if (map.getLayer(PLACE_PINS_LAYER)) map.removeLayer(PLACE_PINS_LAYER);
        if (map.getLayer(GROUND_ANCHOR_LAYER)) map.removeLayer(GROUND_ANCHOR_LAYER);
        if (map.getSource(PLACE_MARKERS_SRC)) map.removeSource(PLACE_MARKERS_SRC);
        for (const cat of CATEGORIES) {
          const pinId = getPinImageId(cat);
          if (map.hasImage(pinId)) map.removeImage(pinId);
        }
        for (const imgId of registeredLabelsRef.current) {
          if (map.hasImage(imgId)) map.removeImage(imgId);
        }
      } catch {
        // Ignore disposed map style
      }
      registeredLabelsRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // Synchronize source data, sprites, and single selected DOM pulse marker
  useEffect(() => {
    const byId = new Map<string, BiblePlace>();
    for (const p of places) byId.set(p.id, p);
    placesByIdRef.current = byId;

    if (!map || !map.getStyle()) return;
    if (hoverPlaceIdRef.current && hoverPlaceIdRef.current === selectedPlaceId && hoverMarkerRef.current) {
      hoverMarkerRef.current.remove();
      hoverMarkerRef.current = null;
      hoverPlaceIdRef.current = null;
    }
    syncSourceData(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, places, selectedPlaceId, labelScale, labelMode, journeyPlaceIds, journeyFocusMode]);

  return null;
}
