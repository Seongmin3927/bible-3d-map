import { Globe2, MapPin } from 'lucide-react';
import type { RegionConfig, RegionId } from '../../types/bibleMap';

export interface RegionSwitcherProps {
  regions: readonly RegionConfig[];
  activeRegionId: 'all' | RegionId;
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
      className="seg-track grid grid-cols-2 gap-1"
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
            className={`flex h-8 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] px-2 text-[11.5px] font-medium whitespace-nowrap transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[#e5b869] ${
              isSelected
                ? 'seg-active'
                : 'text-[#a1a1a6] hover:text-[#f5f5f7]'
            }`}
          >
            <Icon
              className={`h-3 w-3 shrink-0 ${
                isSelected
                  ? isPlanned
                    ? 'text-[#a1a1a6]'
                    : 'text-[#e5b869]'
                  : 'text-[#6e6e73]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">
              {region.id === 'israel-core' ? '이스라엘' : '로마 전역'}
            </span>
            <span
              className={`shrink-0 text-[10px] tabular-nums ${
                isSelected ? 'text-[#d1d1d6]' : 'text-[#6e6e73]'
              }`}
            >
              {isPlanned ? '준비중' : activeRegionCount}
            </span>
          </button>
        );
      })}
    </div>
  );
}
