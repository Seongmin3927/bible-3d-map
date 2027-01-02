import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import {
  Compass,
  Download,
  Info,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import type { BasemapId } from '../../types/bibleMap';
import type { BorderEra } from '../map/BordersOverlayLayer';
import type { LabelMode } from '../map/PlaceMarkers';
import { formatElevationLabel } from '../common/placeMeta';
import type { ElevationSample } from '../map/Map3DView';
import {
  MAX_TERRAIN_EXAGGERATION,
  MIN_TERRAIN_EXAGGERATION,
} from '../map/mapStyle';

export interface MapControlsProps {
  map?: MapLibreMap | null;
  bearing?: number;
  basemap: BasemapId;
  exaggeration: number;
  liveElevation?: ElevationSample | null;
  hillshadeEnabled?: boolean;
  labelMode?: LabelMode;
  showModernBorders?: boolean;
  borderEra?: BorderEra;
  showLandforms?: boolean;
  showWaterways?: boolean;
  showAncientRoads?: boolean;
  is2DMode?: boolean;
  onToggle2DMode?: () => void;
  dimmed?: boolean;
  isFullscreen?: boolean;
  fullscreenSupported?: boolean;
  onToggleFullscreen?: () => void;
  canInstall?: boolean;
  isStandalone?: boolean;
  onPromptInstall?: () => void;
  onToggleHillshade?: () => void;
  onChangeLabelMode?: (mode: LabelMode) => void;
  onToggleModernBorders?: () => void;
  onChangeBorderEra?: (era: BorderEra) => void;
  onToggleLandforms?: () => void;
  onToggleWaterways?: () => void;
  onToggleAncientRoads?: () => void;
  onApplyGeoPreset?: (preset: 'off' | 'ot-geo' | 'tribes-water' | 'nt-roads') => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetNorth: () => void;
  onResetOverview: () => void;
  onChangeExaggeration: (value: number) => void;
  onChangeBasemap: (basemap: BasemapId) => void;
  onOpenAttribution: () => void;
  extraControls?: ReactNode;
}

export function MapControls({
  map = null,
  bearing = 0,
  basemap,
  exaggeration,
  liveElevation = null,
  hillshadeEnabled = true,
  labelMode = 'ko',
  showModernBorders = false,
  borderEra = 'none',
  showLandforms = false,
  showWaterways = false,
  showAncientRoads = false,
  is2DMode = false,
  onToggle2DMode,
  dimmed = false,
  isFullscreen = false,
  fullscreenSupported = false,
  onToggleFullscreen,
  canInstall = false,
  isStandalone = false,
  onPromptInstall,
  onToggleHillshade,
  onChangeLabelMode,
  onToggleModernBorders,
  onChangeBorderEra,
  onToggleLandforms,
  onToggleWaterways,
  onToggleAncientRoads,
  onApplyGeoPreset,
  onZoomIn,
  onZoomOut,
  onResetNorth,
  onResetOverview,
  onChangeExaggeration,
  onChangeBasemap,
  onOpenAttribution,
  extraControls,
}: MapControlsProps) {
  const [layersOpen, setLayersOpen] = useState(false);
  const [layersTab, setLayersTab] = useState<'terrain' | 'bible'>('terrain');
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const compassIconRef = useRef<SVGSVGElement | null>(null);
  const compassBtnRef = useRef<HTMLButtonElement | null>(null);
  const elevationPillRef = useRef<HTMLDivElement | null>(null);
  const exaggerationRef = useRef(exaggeration);
  exaggerationRef.current = exaggeration;

  // Direct DOM subscription to MapLibre camera & DEM elevation (zero React re-renders while panning!)
  useEffect(() => {
    if (!map) return;
    let rafId: number | null = null;
    let elevTimer: number | null = null;
    let lastElevAt = 0;
    let pendingLngLat: { lng: number; lat: number } | null = null;

    const updateCompass = () => {
      rafId = null;
      const b = map.getBearing();
      if (compassIconRef.current) {
        compassIconRef.current.style.transform = `rotate(${-b}deg)`;
      }
      if (compassBtnRef.current) {
        compassBtnRef.current.title = `정북 리셋 (${Math.round(b)}°)`;
      }
    };

    const scheduleCompass = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateCompass);
    };

    const updateElevation = (lng: number, lat: number) => {
      const el = elevationPillRef.current;
      if (!el || typeof map.queryTerrainElevation !== 'function') return;
      try {
        const raw = map.queryTerrainElevation([lng, lat]);
        if (typeof raw !== 'number' || !Number.isFinite(raw)) return;
        const activeExag = map.getTerrain?.()?.exaggeration;
        const div =
          typeof activeExag === 'number' && Number.isFinite(activeExag) && activeExag > 0
            ? activeExag
            : Math.max(1, exaggerationRef.current);
        const meters = Math.round(raw / div);
        if (!Number.isFinite(meters)) return;
        el.textContent = formatElevationLabel(meters);
        el.style.display = 'flex';
        el.style.color = meters < 0 ? '#b7dbf4' : '#d1d1d6';
      } catch {
        // Ignore terrain query before tiles finish loading
      }
    };

    const handleMouseMove = (e: MapMouseEvent) => {
      const now = performance.now();
      if (now - lastElevAt >= 160) {
        lastElevAt = now;
        updateElevation(e.lngLat.lng, e.lngLat.lat);
      } else {
        pendingLngLat = { lng: e.lngLat.lng, lat: e.lngLat.lat };
        if (elevTimer === null) {
          elevTimer = window.setTimeout(() => {
            elevTimer = null;
            if (pendingLngLat) {
              lastElevAt = performance.now();
              updateElevation(pendingLngLat.lng, pendingLngLat.lat);
              pendingLngLat = null;
            }
          }, 160);
        }
      }
    };

    const handleMoveEnd = () => {
      scheduleCompass();
      const c = map.getCenter();
      updateElevation(c.lng, c.lat);
    };

    updateCompass();
    if (map.isStyleLoaded()) {
      const c = map.getCenter();
      updateElevation(c.lng, c.lat);
    }

    map.on('rotate', scheduleCompass);
    map.on('move', scheduleCompass);
    map.on('moveend', handleMoveEnd);
    map.on('mousemove', handleMouseMove);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (elevTimer !== null) window.clearTimeout(elevTimer);
      map.off('rotate', scheduleCompass);
      map.off('move', scheduleCompass);
      map.off('moveend', handleMoveEnd);
      map.off('mousemove', handleMouseMove);
    };
  }, [map]);

  useEffect(() => {
    if (!layersOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setLayersOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setLayersOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [layersOpen]);

  const iconBtnClass =
    'touch-target-safe flex h-8 w-8 cursor-pointer items-center justify-center text-[#d1d1d6] transition hover:bg-white/[0.1] hover:text-white focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e5b869]';

  const isBelowSea = liveElevation ? liveElevation.elevationMeters < 0 : false;

  const renderToggleRow = (
    label: string,
    checked: boolean,
    onToggle: () => void,
    ariaLabel: string,
  ) => (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-[11.5px] text-[#d1d1d6]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        onClick={onToggle}
        className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors ${
          checked ? 'bg-[#e5b869]' : 'bg-white/15'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );

  const renderLayersContent = (isMobileSheet: boolean) => (
    <div className="space-y-3 text-[#f5f5f7]">
      {isMobileSheet && (
        <div className="flex items-center justify-between pb-1">
          <span className="text-[13px] font-semibold">지도 레이어</span>
          <button
            type="button"
            onClick={() => setLayersOpen(false)}
            aria-label="레이어 닫기"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/[0.08] text-[#a1a1a6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 2-Tab Segmented Switch */}
      <div className="seg-track grid grid-cols-2 gap-0.5" role="tablist" aria-label="레이어 분류">
        <button
          type="button"
          role="tab"
          aria-selected={layersTab === 'terrain'}
          onClick={() => setLayersTab('terrain')}
          className={`h-7.5 cursor-pointer rounded-[9px] text-[11.5px] font-medium transition ${
            layersTab === 'terrain' ? 'seg-active' : 'text-[#a1a1a6] hover:text-white'
          }`}
        >
          지형
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={layersTab === 'bible'}
          onClick={() => setLayersTab('bible')}
          className={`h-7.5 cursor-pointer rounded-[9px] text-[11.5px] font-medium transition ${
            layersTab === 'bible' ? 'seg-active' : 'text-[#a1a1a6] hover:text-white'
          }`}
        >
          성경
        </button>
      </div>

      {layersTab === 'terrain' ? (
        <div className="space-y-2.5">
          <div>
            <p className="mb-1 text-[10.5px] font-medium text-[#8e8e93]">베이스맵</p>
            <div className="seg-track grid grid-cols-3 gap-0.5" role="group" aria-label="위성 베이스맵 선택">
              <button
                type="button"
                onClick={() => onChangeBasemap('esri-satellite')}
                aria-pressed={basemap === 'esri-satellite'}
                className={`h-7 cursor-pointer rounded-[9px] text-[10.5px] font-medium transition ${
                  basemap === 'esri-satellite' ? 'seg-active' : 'text-[#a1a1a6] hover:text-white'
                }`}
              >
                위성
              </button>
              <button
                type="button"
                onClick={() => onChangeBasemap('eox-sentinel2')}
                aria-pressed={basemap === 'eox-sentinel2'}
                className={`h-7 cursor-pointer rounded-[9px] text-[10.5px] font-medium transition ${
                  basemap === 'eox-sentinel2' ? 'seg-active' : 'text-[#a1a1a6] hover:text-white'
                }`}
              >
                구름없음
              </button>
              <button
                type="button"
                onClick={() => onChangeBasemap('esri-shaded-relief')}
                aria-pressed={basemap === 'esri-shaded-relief'}
                className={`h-7 cursor-pointer rounded-[9px] text-[10.5px] font-medium transition ${
                  basemap === 'esri-shaded-relief' ? 'seg-active' : 'text-[#a1a1a6] hover:text-white'
                }`}
              >
                지형도
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[10.5px]">
              <span className="font-medium text-[#8e8e93]">입체 과장</span>
              <span className="font-semibold text-[#e5b869] tabular-nums">
                {exaggeration.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={MIN_TERRAIN_EXAGGERATION}
              max={MAX_TERRAIN_EXAGGERATION}
              step={0.1}
              value={exaggeration}
              onChange={(event) => onChangeExaggeration(Number(event.target.value))}
              aria-label="지형 과장 배율"
              className="h-1 w-full cursor-pointer touch-none appearance-none rounded-full bg-white/15 accent-[#e5b869]"
            />
            <div className="mt-0.5 flex justify-between text-[9.5px] text-[#6e6e73] tabular-nums">
              <span>{MIN_TERRAIN_EXAGGERATION.toFixed(1)}x</span>
              <span>{MAX_TERRAIN_EXAGGERATION.toFixed(1)}x</span>
            </div>
          </div>

          {onToggleHillshade &&
            renderToggleRow(
              '음영기복',
              hillshadeEnabled,
              onToggleHillshade,
              hillshadeEnabled ? '음영기복 끄기' : '음영기복 켜기',
            )}

          {onChangeLabelMode && (
            <div className="border-t border-white/[0.08] pt-2">
              <p className="mb-1 text-[10.5px] font-medium text-[#8e8e93]">지명 라벨</p>
              <div className="seg-track grid grid-cols-3 gap-0.5" role="group" aria-label="지명 라벨 표기 모드">
                {(
                  [
                    ['ko-en', '한영'],
                    ['ko', '한글'],
                    ['hidden', '숨김'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeLabelMode(mode)}
                    aria-pressed={labelMode === mode}
                    className={`h-7 cursor-pointer rounded-[9px] text-[11px] font-medium transition ${
                      labelMode === mode ? 'seg-active' : 'text-[#a1a1a6] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {onApplyGeoPreset && (
            <div>
              <p className="mb-1 text-[10.5px] font-medium text-[#8e8e93]">테마 프리셋</p>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    ['ot-geo', '구약 지형'],
                    ['tribes-water', '12지파·수계'],
                    ['nt-roads', '로마 도로'],
                    ['off', '모두 끄기'],
                  ] as const
                ).map(([presetId, label]) => (
                  <button
                    key={presetId}
                    type="button"
                    onClick={() => onApplyGeoPreset(presetId)}
                    className="cursor-pointer rounded-xl bg-white/[0.06] px-2 py-1.5 text-[10.5px] font-medium text-[#d1d1d6] transition hover:bg-white/[0.16] hover:text-[#f0d095]"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(onToggleLandforms || onToggleWaterways || onToggleAncientRoads || onToggleModernBorders) && (
            <div className="space-y-1.5 border-t border-white/[0.08] pt-2">
              <p className="text-[10.5px] font-medium text-[#8e8e93]">성경 레이어</p>
              {onToggleLandforms &&
                renderToggleRow('자연 지형', showLandforms, onToggleLandforms, '자연 지형 권역 토글')}
              {onToggleWaterways &&
                renderToggleRow('강·골짜기·바다', showWaterways, onToggleWaterways, '강 골짜기 바다 토글')}
              {onToggleAncientRoads &&
                renderToggleRow('고대 도로', showAncientRoads, onToggleAncientRoads, '고대 도로망 토글')}
              {onToggleModernBorders &&
                renderToggleRow(
                  '현대 국경선',
                  showModernBorders,
                  onToggleModernBorders,
                  showModernBorders ? '현대 국경선 숨기기' : '현대 국경선 표시',
                )}
            </div>
          )}

          {onChangeBorderEra && (
            <div className="border-t border-white/[0.08] pt-2">
              <p className="mb-1 text-[10.5px] font-medium text-[#8e8e93]">시대 경계</p>
              <div className="space-y-0.5" role="radiogroup" aria-label="시대별 성경 경계">
                {(
                  [
                    ['none', '꺼짐'],
                    ['twelve-tribes', '12지파'],
                    ['divided-kingdom', '분열왕국'],
                    ['jesus-era', '예수님 시대'],
                    ['roman-provinces', '로마 속주'],
                  ] as const
                ).map(([era, label]) => (
                  <button
                    key={era}
                    type="button"
                    role="radio"
                    aria-checked={borderEra === era}
                    onClick={() => onChangeBorderEra(era)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                      borderEra === era
                        ? 'bg-white/[0.16] text-[#f0d095]'
                        : 'text-[#a1a1a6] hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    <span>{label}</span>
                    <span
                      className={`h-2 w-2 rounded-full border ${
                        borderEra === era ? 'border-[#e5b869] bg-[#e5b869]' : 'border-white/30'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {canInstall && !isStandalone && onPromptInstall && (
        <button
          type="button"
          onClick={() => {
            onPromptInstall();
            setLayersOpen(false);
          }}
          className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-t border-white/[0.08] bg-[#e5b869]/14 px-2.5 text-[11.5px] font-medium text-[#f0d095] transition hover:bg-[#e5b869]/24"
        >
          <Download className="h-3.5 w-3.5" />
          앱으로 설치 (주소창 숨김)
        </button>
      )}
    </div>
  );

  return (
    <div
      className={`flex flex-col items-end gap-1.5 transition-opacity duration-300 ${
        dimmed ? 'opacity-50 hover:opacity-100 focus-within:opacity-100' : ''
      }`}
    >
      {(map || liveElevation) && !layersOpen && (
        <div
          ref={elevationPillRef}
          aria-live="polite"
          title="실시간 해발고도"
          style={{ display: liveElevation ? 'flex' : 'none' }}
          className={`glass-island h-7 items-center rounded-full px-2.5 text-[10px] font-medium tabular-nums ${
            isBelowSea ? 'text-[#b7dbf4]' : 'text-[#d1d1d6]'
          }`}
        >
          {liveElevation ? formatElevationLabel(liveElevation.elevationMeters) : ''}
        </div>
      )}

      <div ref={popoverRef} className="relative flex flex-col items-end">
        <div className="glass-island flex flex-col divide-y divide-white/[0.08] overflow-hidden rounded-2xl">
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="지도 확대"
            title="확대 (+)"
            className={iconBtnClass}
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="지도 축소"
            title="축소 (-)"
            className={iconBtnClass}
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            ref={compassBtnRef}
            type="button"
            onClick={onResetNorth}
            aria-label="정북 방향으로 정렬"
            title={`정북 리셋 (${Math.round(bearing)}°)`}
            className={iconBtnClass}
          >
            <Compass
              ref={compassIconRef}
              className="h-4 w-4 transition-transform duration-150"
              style={{ transform: `rotate(${-bearing}deg)` }}
            />
          </button>
          <button
            type="button"
            onClick={onResetOverview}
            aria-label="3D 전경으로 리셋"
            title="전경 리셋 (R)"
            className={iconBtnClass}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          {onToggle2DMode && (
            <button
              type="button"
              onClick={onToggle2DMode}
              aria-pressed={is2DMode}
              aria-label={is2DMode ? '3D 입체 위성 지도로 전환' : '2D 평면 지형도로 전환'}
              title={is2DMode ? '3D 입체 지도로 복귀' : '2D 평면 지형도로 전환'}
              className={`touch-target-safe flex h-8 w-8 cursor-pointer items-center justify-center text-[10.5px] font-bold tracking-tight transition focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e5b869] ${
                is2DMode
                  ? 'bg-[#e5b869]/24 text-[#f0d095]'
                  : 'text-[#d1d1d6] hover:bg-white/[0.1] hover:text-white'
              }`}
            >
              {is2DMode ? '3D' : '2D'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setLayersOpen((prev) => !prev)}
            aria-expanded={layersOpen}
            aria-label="지도 레이어"
            title="지도 레이어"
            className={`touch-target-safe flex h-8 w-8 cursor-pointer items-center justify-center transition focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e5b869] ${
              layersOpen
                ? 'bg-white/[0.16] text-[#e5b869]'
                : 'text-[#d1d1d6] hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            <Layers className="h-4 w-4" aria-hidden="true" />
          </button>
          {fullscreenSupported && onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? '전체화면 종료' : '전체화면'}
              title={isFullscreen ? '전체화면 종료' : '전체화면'}
              className={iconBtnClass}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
          {extraControls}
          <button
            type="button"
            onClick={onOpenAttribution}
            aria-label="출처 및 단축키"
            title="출처 및 단축키"
            className={iconBtnClass}
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Desktop compact 2-tab popover */}
        {layersOpen && (
          <div className="glass-popover apple-enter absolute right-full bottom-0 z-40 mr-2.5 hidden w-56 rounded-2xl bg-[#101016]/[0.95] p-3 md:block">
            {renderLayersContent(false)}
          </div>
        )}
      </div>

      {/* Mobile full-width bottom sheet */}
      {layersOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-[2px] md:hidden"
          onClick={() => setLayersOpen(false)}
        >
          <div
            className="glass-popover mobile-bottom-sheet apple-enter max-h-[82dvh] w-full overflow-y-auto rounded-t-3xl px-4 pt-3 pb-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-white/25" aria-hidden="true" />
            {renderLayersContent(true)}
          </div>
        </div>
      )}
    </div>
  );
}
