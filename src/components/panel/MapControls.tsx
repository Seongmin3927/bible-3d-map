import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Compass,
  Info,
  Layers,
  Minus,
  Mountain,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type { BasemapId } from '../../types/bibleMap';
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
  onToggleHillshade?: () => void;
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
  onToggleHillshade,
  onZoomIn,
  onZoomOut,
  onResetNorth,
  onResetOverview,
  onChangeExaggeration,
  onChangeBasemap,
  onOpenAttribution,
  extraControls,
}: MapControlsProps) {
  const [sliderOpen, setSliderOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sliderOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setSliderOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setSliderOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [sliderOpen]);

  const iconBtnClass =
    'flex h-8 w-8 items-center justify-center text-stone-200 transition hover:bg-stone-800/80 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-amber-300 md:h-9 md:w-9';

  const isBelowSea = liveElevation ? liveElevation.elevationMeters < 0 : false;

  return (
    <div className="flex flex-col items-end gap-1.5 md:gap-2">
      {/* Live terrain elevation HUD chip */}
      {liveElevation && (
        <div
          aria-live="polite"
          title="마우스 커서 또는 화면 중심의 실시간 해발고도"
          className={`flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[10.5px] font-semibold shadow-xl backdrop-blur-md tabular-nums sm:text-[11px] ${
            isBelowSea
              ? 'border-sky-400/45 bg-stone-950/84 text-sky-200'
              : 'border-emerald-400/40 bg-stone-950/84 text-emerald-200'
          }`}
        >
          <Mountain className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{formatElevationLabel(liveElevation.elevationMeters)}</span>
        </div>
      )}

      {/* Basemap segmented pill */}
      <div
        className="flex overflow-hidden rounded-xl border border-stone-700/60 bg-stone-950/80 p-0.5 shadow-xl backdrop-blur-md"
        role="group"
        aria-label="위성 베이스맵 선택"
      >
        <button
          type="button"
          onClick={() => onChangeBasemap('esri-satellite')}
          aria-pressed={basemap === 'esri-satellite'}
          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
            basemap === 'esri-satellite'
              ? 'bg-amber-400 text-stone-950 shadow-sm'
              : 'text-stone-300 hover:bg-stone-800/70 hover:text-stone-100'
          }`}
        >
          위성
        </button>
        <button
          type="button"
          onClick={() => onChangeBasemap('eox-sentinel2')}
          aria-pressed={basemap === 'eox-sentinel2'}
          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
            basemap === 'eox-sentinel2'
              ? 'bg-amber-400 text-stone-950 shadow-sm'
              : 'text-stone-300 hover:bg-stone-800/70 hover:text-stone-100'
          }`}
        >
          구름없음
        </button>
      </div>

      {/* Terrain exaggeration popover trigger */}
      <div ref={popoverRef} className="relative">
        <button
          type="button"
          onClick={() => setSliderOpen((prev) => !prev)}
          aria-expanded={sliderOpen}
          title="3D 지형 과장 배율 조절"
          className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold shadow-xl backdrop-blur-md transition ${
            sliderOpen
              ? 'border-amber-400/70 bg-stone-900/95 text-amber-300'
              : 'border-stone-700/60 bg-stone-950/80 text-stone-200 hover:border-amber-400/40 hover:text-amber-300'
          }`}
        >
          <Mountain className="h-3.5 w-3.5 text-amber-400" />
          <span className="tabular-nums">{exaggeration.toFixed(1)}x</span>
        </button>

        {sliderOpen && (
          <div className="absolute right-0 bottom-full mb-2 w-52 rounded-xl border border-stone-700/70 bg-stone-950/92 p-3 shadow-2xl backdrop-blur-md">
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-stone-200">지형 입체 과장</span>
              <span className="font-semibold text-amber-300 tabular-nums">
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
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-stone-700 accent-amber-400"
            />
            <div className="mt-1.5 flex justify-between text-[10px] text-stone-400 tabular-nums">
              <span>{MIN_TERRAIN_EXAGGERATION.toFixed(1)}x 실제</span>
              <span>{MAX_TERRAIN_EXAGGERATION.toFixed(1)}x 강조</span>
            </div>
          </div>
        )}
      </div>

      {/* Main vertical control stack */}
      <div className="flex flex-col overflow-hidden rounded-xl border border-stone-700/60 bg-stone-950/80 shadow-xl backdrop-blur-md divide-y divide-stone-800/80">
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
        {onToggleHillshade && (
          <button
            type="button"
            onClick={onToggleHillshade}
            aria-pressed={hillshadeEnabled}
            aria-label={hillshadeEnabled ? '음영기복 끄기' : '음영기복 켜기'}
            title={hillshadeEnabled ? '지형 음영기복 켜짐 (클릭하여 끄기)' : '지형 음영기복 꺼짐 (클릭하여 켜기)'}
            className={`flex h-8 w-8 cursor-pointer items-center justify-center transition focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-amber-300 md:h-9 md:w-9 ${
              hillshadeEnabled
                ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'text-stone-400 hover:bg-stone-800/80 hover:text-stone-100'
            }`}
          >
            <Layers className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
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
    </div>
  );
}
