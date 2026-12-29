import { Compass, Globe2, Landmark, MapPin } from 'lucide-react';
import type { RegionConfig, RegionId } from '../../types/bibleMap';

export interface RegionSwitcherProps {
  regions: readonly RegionConfig[];
  activeRegionId: 'all' | RegionId;
  regionCounts: Record<'all' | RegionId, number>;
  onSelectRegion: (regionId: 'all' | RegionId) => void;
}

const SHORT_LABELS: Record<'all' | RegionId, string> = {
  all: '전체',
  'israel-core': '이스라엘',
  'roman-empire': '로마·지중해',
  'exodus-mesopotamia': '출애굽·고대',
};

export function RegionSwitcher({
  regions,
  activeRegionId,
  regionCounts,
  onSelectRegion,
}: RegionSwitcherProps) {
  const tabs: { id: 'all' | RegionId; title: string; icon: typeof Globe2 }[] = [
    {
      id: 'all',
      title: '전체 성경 권역 지명 보기',
      icon: Globe2,
    },
    ...regions.map((region) => ({
      id: region.id,
      title: region.description,
      icon:
        region.id === 'israel-core'
          ? MapPin
          : region.id === 'roman-empire'
            ? Compass
            : Landmark,
    })),
  ];

  return (
    <div
      className="seg-track grid grid-cols-2 gap-1"
      role="group"
      aria-label="성경 지도 권역 전환"
    >
      {tabs.map((tab) => {
        const isSelected = tab.id === activeRegionId;
        const Icon = tab.icon;
        const count = regionCounts[tab.id] ?? 0;

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectRegion(tab.id)}
            aria-pressed={isSelected}
            title={tab.title}
            className={`flex h-7.5 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-[9px] px-1.5 text-[11px] font-medium whitespace-nowrap transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[#e5b869] ${
              isSelected
                ? 'seg-active'
                : 'text-[#a1a1a6] hover:text-[#f5f5f7]'
            }`}
          >
            <Icon
              className={`h-3 w-3 shrink-0 ${
                isSelected ? 'text-[#e5b869]' : 'text-[#6e6e73]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">{SHORT_LABELS[tab.id]}</span>
            <span
              className={`shrink-0 text-[9.5px] tabular-nums ${
                isSelected ? 'text-[#d1d1d6]' : 'text-[#6e6e73]'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
