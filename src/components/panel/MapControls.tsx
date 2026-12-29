import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Compass,
  Info,
  Layers,
  Minus,
  Plus,
  RotateCcw,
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
  bearing: number;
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
  dimmed?: boolean;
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
  bearing,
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
  dimmed = false,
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
  const popoverRef = useRef<HTMLDivElement | null>(null);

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
    'flex h-8 w-8 cursor-pointer items-center justify-center text-[#d1d1d6] transition hover:bg-white/[0.1] hover:text-white focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e5b869] md:h-9 md:w-9';

  const isBelowSea = liveElevation ? liveElevation.elevationMeters < 0 : false;

  return (
    <div
      className={`flex flex-col items-end gap-2 transition-opacity duration-300 ${
        dimmed ? 'opacity-50 hover:opacity-100 focus-within:opacity-100' : ''
      }`}
    >
      {/* Quiet monochrome elevation readout */}
      {liveElevation && (
        <div
          aria-live="polite"
          title="마우스 커서 또는 화면 중심의 실시간 해발고도"
          className={`glass-island rounded-full px-2.5 py-1 text-[10.5px] font-medium tabular-nums ${
            isBelowSea ? 'text-[#b7dbf4]' : 'text-[#d1d1d6]'
          }`}
        >
          {formatElevationLabel(liveElevation.elevationMeters)}
        </div>
      )}

      {/* Unified vertical Apple Maps control capsule */}
      <div
        ref={popoverRef}
        className="relative flex flex-col items-end"
      >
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
            type="button"
            onClick={onResetNorth}
            aria-label="정북 방향으로 정렬"
            title={`나침반 (정북 리셋 · 현재 ${Math.round(bearing)}°)`}
            className={iconBtnClass}
          >
            <Compass
              className="h-4 w-4 transition-transform duration-150"
              style={{ transform: `rotate(${-bearing}deg)` }}
            />
          </button>
          <button
            type="button"
            onClick={onResetOverview}
            aria-label="3D 전경으로 리셋"
            title="3D 전경 리셋 (R)"
            className={iconBtnClass}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setLayersOpen((prev) => !prev)}
            aria-expanded={layersOpen}
            aria-label="지도 레이어 및 지형 설정"
            title={`지도 레이어 · 과장 ${exaggeration.toFixed(1)}x`}
            className={`flex h-8 w-8 cursor-pointer items-center justify-center transition focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e5b869] md:h-9 md:w-9 ${
              layersOpen
                ? 'bg-white/[0.16] text-[#e5b869]'
                : 'text-[#d1d1d6] hover:bg-white/[0.1] hover:text-white'
            }`}
          >
            <Layers className="h-4 w-4" aria-hidden="true" />
          </button>
          {extraControls}
          <button
            type="button"
            onClick={onOpenAttribution}
            aria-label="데이터 출처 및 저작권 안내"
            title="출처 및 저작권 안내"
            className={iconBtnClass}
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Consolidated Layers & Terrain popover */}
        {layersOpen && (
          <div className="glass-popover apple-enter absolute right-full bottom-0 mr-2.5 w-60 space-y-3 rounded-2xl p-3.5 text-[#f5f5f7]">
            <div>
              <p className="mb-1.5 text-[10.5px] font-medium text-[#8e8e93]">
                위성 베이스맵
              </p>
              <div
                className="seg-track grid grid-cols-2 gap-0.5"
                role="group"
                aria-label="위성 베이스맵 선택"
              >
                <button
                  type="button"
                  onClick={() => onChangeBasemap('esri-satellite')}
                  aria-pressed={basemap === 'esri-satellite'}
                  className={`h-7 cursor-pointer rounded-[9px] text-[11px] font-medium transition ${
                    basemap === 'esri-satellite'
                      ? 'seg-active'
                      : 'text-[#a1a1a6] hover:text-white'
                  }`}
                >
                  위성
                </button>
                <button
                  type="button"
                  onClick={() => onChangeBasemap('eox-sentinel2')}
                  aria-pressed={basemap === 'eox-sentinel2'}
                  className={`h-7 cursor-pointer rounded-[9px] text-[11px] font-medium transition ${
                    basemap === 'eox-sentinel2'
                      ? 'seg-active'
                      : 'text-[#a1a1a6] hover:text-white'
                  }`}
                >
                  구름없음
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
                <span className="font-medium text-[#8e8e93]">지형 입체 과장</span>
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
                className="h-1 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-[#e5b869]"
              />
              <div className="mt-1 flex justify-between text-[10px] text-[#6e6e73] tabular-nums">
                <span>{MIN_TERRAIN_EXAGGERATION.toFixed(1)}x 실제</span>
                <span>{MAX_TERRAIN_EXAGGERATION.toFixed(1)}x 강조</span>
              </div>
            </div>

            {onToggleHillshade && (
              <div className="flex items-center justify-between border-t border-white/[0.08] pt-2.5">
                <span className="text-[11.5px] font-medium text-[#d1d1d6]">
                  지형 음영기복
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hillshadeEnabled}
                  aria-label={hillshadeEnabled ? '음영기복 끄기' : '음영기복 켜기'}
                  onClick={onToggleHillshade}
                  className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors ${
                    hillshadeEnabled ? 'bg-[#e5b869]' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                      hillshadeEnabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            )}

            {onChangeLabelMode && (
              <div className="border-t border-white/[0.08] pt-2.5">
                <p className="mb-1.5 text-[10.5px] font-medium text-[#8e8e93]">
                  지명 라벨 표기
                </p>
                <div
                  className="seg-track grid grid-cols-3 gap-0.5"
                  role="group"
                  aria-label="지명 라벨 표기 모드"
                >
                  {(
                    [
                      ['ko-en', '한영'],
                      ['ko', '한글만'],
                      ['hidden', '숨김'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChangeLabelMode(mode)}
                      aria-pressed={labelMode === mode}
                      className={`h-7 cursor-pointer rounded-[9px] text-[11px] font-medium transition ${
                        labelMode === mode
                          ? 'seg-active'
                          : 'text-[#a1a1a6] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {onToggleModernBorders && (
              <div className="flex items-center justify-between border-t border-white/[0.08] pt-2.5">
                <span className="text-[11.5px] font-medium text-[#d1d1d6]">
                  현대 국경선
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showModernBorders}
                  aria-label={showModernBorders ? '현대 국경선 숨기기' : '현대 국경선 표시'}
                  onClick={onToggleModernBorders}
                  className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors ${
                    showModernBorders ? 'bg-[#e5b869]' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                      showModernBorders ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            )}

            {onApplyGeoPreset && (
              <div className="border-t border-white/[0.08] pt-2.5">
                <p className="mb-1.5 text-[10.5px] font-medium text-[#8e8e93]">
                  성경 지형 테마 프리셋 <span className="text-[#6e6e73]">(1클릭)</span>
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      ['ot-geo', '구약 지형·도로'],
                      ['tribes-water', '12지파·수계'],
                      ['nt-roads', '신약 로마 도로'],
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

            {(onToggleLandforms || onToggleWaterways || onToggleAncientRoads) && (
              <div className="space-y-2 border-t border-white/[0.08] pt-2.5">
                <p className="text-[10.5px] font-medium text-[#8e8e93]">
                  성경 지형 레이어 <span className="text-[#6e6e73]">(줌 자동 조절)</span>
                </p>
                {onToggleLandforms && (
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#d1d1d6]">자연 지형 권역</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showLandforms}
                      aria-label="자연 지형 권역 토글"
                      onClick={onToggleLandforms}
                      className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors ${
                        showLandforms ? 'bg-[#e5b869]' : 'bg-white/15'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          showLandforms ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )}
                {onToggleWaterways && (
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#d1d1d6]">강 · 골짜기 · 바다</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showWaterways}
                      aria-label="강 골짜기 바다 토글"
                      onClick={onToggleWaterways}
                      className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors ${
                        showWaterways ? 'bg-[#e5b869]' : 'bg-white/15'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          showWaterways ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )}
                {onToggleAncientRoads && (
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#d1d1d6]">고대 도로망</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showAncientRoads}
                      aria-label="고대 도로망 토글"
                      onClick={onToggleAncientRoads}
                      className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors ${
                        showAncientRoads ? 'bg-[#e5b869]' : 'bg-white/15'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          showAncientRoads ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>
            )}

            {onChangeBorderEra && (
              <div className="border-t border-white/[0.08] pt-2.5">
                <p className="mb-1.5 text-[10.5px] font-medium text-[#8e8e93]">
                  시대별 성경 경계 <span className="text-[#6e6e73]">(개략)</span>
                </p>
                <div className="space-y-1" role="radiogroup" aria-label="시대별 성경 경계">
                  {(
                    [
                      ['none', '꺼짐'],
                      ['twelve-tribes', '이스라엘 12지파 (구약)'],
                      ['divided-kingdom', '남북 분열왕국 (BC 930~)'],
                      ['jesus-era', '예수님 시대 (AD 30년경)'],
                      ['roman-provinces', '바울 시대 (로마 속주)'],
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
                          borderEra === era
                            ? 'border-[#e5b869] bg-[#e5b869]'
                            : 'border-white/30'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
