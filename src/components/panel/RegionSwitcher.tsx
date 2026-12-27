import { Globe2, MapPin } from 'lucide-react';
import type { RegionConfig, RegionId } from '../../types/bibleMap';

export interface RegionSwitcherProps {
  regions: readonly RegionConfig[];
  activeRegionId: RegionId;
  activeRegionCount: number;
  onSelectRegion: (regionId: RegionId) => void;
}

export function RegionSwitcher({
  regions,
  activeRegionId,
  activeRegionCount,
  onSelectRegion,
}: RegionSwitcherProps) {
  return (
    <div
      className="grid grid-cols-2 gap-1.5 rounded-xl border border-stone-800/90 bg-stone-900/75 p-1"
      role="group"
      aria-label="성경 지도 지역 전환"
    >
      {regions.map((region) => {
        const isSelected = region.id === activeRegionId;
        const isPlanned = region.status === 'planned';
        const Icon = isPlanned ? Globe2 : MapPin;

        return (
          <button
            key={region.id}
            type="button"
            onClick={() => onSelectRegion(region.id)}
            aria-pressed={isSelected}
            title={region.description}
            className={`flex min-w-0 flex-col items-start rounded-lg border px-2.5 py-1.5 text-left transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
              isSelected
                ? isPlanned
                  ? 'border-amber-400/55 bg-amber-500/18 text-amber-100 shadow-sm'
                  : 'border-amber-400/70 bg-amber-400 text-stone-950 shadow-sm'
                : 'border-transparent bg-transparent text-stone-300 hover:bg-stone-800/70 hover:text-stone-100'
            }`}
          >
            <div className="flex w-full items-center gap-1">
              <Icon
                className={`h-3 w-3 shrink-0 ${
                  isSelected
                    ? isPlanned
                      ? 'text-amber-300'
                      : 'text-stone-950'
                    : isPlanned
                      ? 'text-stone-500'
                      : 'text-amber-400'
                }`}
              />
              <span className="truncate text-[11px] font-bold leading-tight">
                {region.id === 'israel-core' ? '이스라엘 핵심' : '로마 전역 · 신약'}
              </span>
            </div>
            <span
              className={`mt-0.5 pl-4 text-[10px] font-medium leading-none tabular-nums ${
                isSelected
                  ? isPlanned
                    ? 'text-amber-200/90'
                    : 'text-stone-900/80'
                  : isPlanned
                    ? 'text-stone-500'
                    : 'text-stone-400'
              }`}
            >
              {isPlanned ? '준비 중' : `${activeRegionCount}곳 · 활성`}
            </span>
          </button>
        );
      })}
    </div>
  );
}
