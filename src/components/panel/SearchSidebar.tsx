import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import {
  Clock,
  MapPin,
  Mountain,
  PanelLeftClose,
  Play,
  Plus,
  Route,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CustomJourneyDraft } from '../../utils/customJourney';
import type {
  BiblePlace,
  FilterState,
  PlaceCategory,
  StoryTour,
  TestamentEra,
} from '../../types/bibleMap';
import { POPULAR_COMPARE_PAIRS } from '../../utils/terrainProfile';
import { CATEGORY_META, CATEGORY_ORDER, ERA_LABEL } from '../common/placeMeta';

export type SidebarTab = 'places' | 'tours' | 'profile';

export interface SearchSidebarProps {
  places: readonly BiblePlace[];
  totalCount: number;
  filter: FilterState;
  selectedPlaceId: string | null;
  regionStatus?: 'active' | 'planned';
  regionPreviewNote?: string;
  activeTab?: SidebarTab;
  onChangeTab?: (tab: SidebarTab) => void;
  tours?: readonly StoryTour[];
  activeTourId?: string | null;
  onStartTour?: (tour: StoryTour) => void;
  savedCustomJourneys?: readonly CustomJourneyDraft[];
  onOpenBuilder?: () => void;
  onPlayCustomJourney?: (draft: CustomJourneyDraft) => void;
  onDeleteCustomJourney?: (id: string) => void;
  compareOpen?: boolean;
  onOpenComparePair?: (fromId: string, toId: string) => void;
  onChangeFilter: (next: FilterState) => void;
  onResetFilters: () => void;
  onSelectPlace: (place: BiblePlace) => void;
  onCollapse: () => void;
  onReturnToActiveRegion?: () => void;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  headerSlot?: ReactNode;
}

const ERA_OPTIONS: readonly { value: 'all' | TestamentEra; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'old-testament', label: '구약' },
  { value: 'new-testament', label: '신약' },
];

export function SearchSidebar({
  places,
  totalCount,
  filter,
  selectedPlaceId,
  regionStatus = 'active',
  regionPreviewNote,
  activeTab = 'places',
  onChangeTab,
  tours = [],
  activeTourId = null,
  onStartTour,
  savedCustomJourneys = [],
  onOpenBuilder,
  onPlayCustomJourney,
  onDeleteCustomJourney,
  compareOpen = false,
  onOpenComparePair,
  onChangeFilter,
  onResetFilters,
  onSelectPlace,
  onCollapse,
  onReturnToActiveRegion,
  searchInputRef,
  headerSlot,
}: SearchSidebarProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    if (!filtersOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setFiltersOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [filtersOpen]);

  const hasSubFilter = filter.era !== 'all' || filter.category !== 'all';
  const hasActiveFilter = filter.query.trim().length > 0 || hasSubFilter;

  const handleCategoryClick = (category: 'all' | PlaceCategory) => {
    onChangeFilter({ ...filter, category });
  };

  const effectiveTab: SidebarTab =
    regionStatus === 'active' ? activeTab : 'places';
  const showTabSwitcher = regionStatus === 'active' && Boolean(onChangeTab);

  return (
    <aside
      aria-label="성경 지명 검색 및 필터"
      className="glass-panel apple-enter flex h-full w-full flex-col overflow-hidden rounded-3xl text-[#f5f5f7]"
    >
      {/* Minimal 3-row Apple Maps header */}
      <div className="border-b border-white/[0.08] px-4 pt-4 pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="truncate text-[16px] font-semibold tracking-[-0.02em] text-[#f5f5f7]">
              성경 3D 아틀라스
            </h1>
            <p className="mt-0.5 text-[11px] text-[#8e8e93]">
              이스라엘 · 로마 · 고대 근동 지형
            </p>
          </div>
          <button
            type="button"
            onClick={onCollapse}
            aria-label="검색 사이드바 접기"
            title="사이드바 접기"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#a1a1a6] transition hover:bg-white/[0.09] hover:text-[#f5f5f7] focus-visible:outline-2 focus-visible:outline-[#e5b869]"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        {/* Region segmented capsule */}
        {headerSlot && <div className="mt-3">{headerSlot}</div>}

        {/* 3-tab Apple segmented control */}
        {showTabSwitcher && (
          <div
            className="seg-track mt-2 grid grid-cols-3 gap-0.5"
            role="tablist"
            aria-label="탐색 모드 선택"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'places'}
              onClick={() => onChangeTab?.('places')}
              className={`h-8 cursor-pointer rounded-[9px] px-1.5 text-[11.5px] font-medium whitespace-nowrap transition-all duration-200 ${
                effectiveTab === 'places'
                  ? 'seg-active'
                  : 'text-[#a1a1a6] hover:text-[#f5f5f7]'
              }`}
            >
              지명{' '}
              <span className="text-[10px] text-[#8e8e93] tabular-nums">
                {totalCount}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'tours'}
              onClick={() => onChangeTab?.('tours')}
              className={`h-8 cursor-pointer rounded-[9px] px-1.5 text-[11.5px] font-medium whitespace-nowrap transition-all duration-200 ${
                effectiveTab === 'tours'
                  ? 'seg-active'
                  : 'text-[#a1a1a6] hover:text-[#f5f5f7]'
              }`}
            >
              여정{' '}
              <span className="text-[10px] text-[#8e8e93] tabular-nums">
                {tours.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'profile'}
              onClick={() => onChangeTab?.('profile')}
              className={`h-8 cursor-pointer rounded-[9px] px-1.5 text-[11.5px] font-medium whitespace-nowrap transition-all duration-200 ${
                effectiveTab === 'profile'
                  ? 'seg-active'
                  : 'text-[#a1a1a6] hover:text-[#f5f5f7]'
              }`}
            >
              고도·거리
            </button>
          </div>
        )}

        {/* Search capsule + progressive-disclosure filter button */}
        {effectiveTab === 'places' && (
          <>
            <div className="mt-2.5 flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8e8e93]"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={filter.query}
                  onChange={(event) =>
                    onChangeFilter({ ...filter, query: event.target.value })
                  }
                  placeholder="지명, 성경 구절 검색"
                  aria-label="지명 또는 성경 구절 검색"
                  className="glass-well h-9 w-full rounded-xl py-1.5 pr-8 pl-8.5 text-[13px] text-[#f5f5f7] placeholder:text-[#6e6e73] transition focus:bg-white/[0.09] focus:outline-none focus:ring-1 focus:ring-[#e5b869]/55"
                />
                {filter.query ? (
                  <button
                    type="button"
                    onClick={() => onChangeFilter({ ...filter, query: '' })}
                    aria-label="검색어 지우기"
                    className="absolute top-1/2 right-2 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#8e8e93] transition hover:bg-white/[0.1] hover:text-[#f5f5f7]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                ) : (
                  <kbd
                    className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[10px] font-medium text-[#6e6e73]"
                    aria-hidden="true"
                  >
                    /
                  </kbd>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFiltersOpen((prev) => !prev)}
                aria-expanded={filtersOpen}
                aria-label="필터 열기 또는 닫기"
                title="시대 · 지형 필터"
                className={`relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl transition ${
                  filtersOpen || hasSubFilter
                    ? 'bg-white/[0.14] text-[#f5f5f7]'
                    : 'glass-well text-[#a1a1a6] hover:bg-white/[0.1] hover:text-[#f5f5f7]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                {hasSubFilter && (
                  <span
                    className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#e5b869]"
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>

            {/* Collapsible Era & Category filters (balanced 3-col chips — no orphan wrap) */}
            {filtersOpen && (
              <div className="apple-enter mt-2.5 space-y-2 rounded-2xl bg-white/[0.04] p-2.5">
                <div
                  className="seg-track grid grid-cols-3"
                  role="group"
                  aria-label="성경 시대 필터"
                >
                  {ERA_OPTIONS.map((option) => {
                    const active = filter.era === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() =>
                          onChangeFilter({ ...filter, era: option.value })
                        }
                        aria-pressed={active}
                        className={`h-7 cursor-pointer rounded-[9px] text-[11px] font-medium transition ${
                          active
                            ? 'seg-active'
                            : 'text-[#a1a1a6] hover:text-[#f5f5f7]'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                <div
                  className="grid grid-cols-3 gap-1"
                  role="group"
                  aria-label="지형 유형 필터"
                >
                  <button
                    type="button"
                    onClick={() => handleCategoryClick('all')}
                    aria-pressed={filter.category === 'all'}
                    className={`h-7 cursor-pointer rounded-full text-[11px] font-medium transition ${
                      filter.category === 'all'
                        ? 'bg-[#f5f5f7] text-[#141418]'
                        : 'bg-white/[0.05] text-[#a1a1a6] hover:bg-white/[0.1] hover:text-[#f5f5f7]'
                    }`}
                  >
                    전체
                  </button>
                  {CATEGORY_ORDER.map((category) => {
                    const meta = CATEGORY_META[category];
                    const active = filter.category === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => handleCategoryClick(category)}
                        aria-pressed={active}
                        className={`inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-full text-[11px] font-medium whitespace-nowrap transition ${
                          active
                            ? 'bg-white/[0.18] text-[#f5f5f7]'
                            : 'bg-white/[0.05] text-[#a1a1a6] hover:bg-white/[0.1] hover:text-[#f5f5f7]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dotClass}`}
                        />
                        {meta.chipLabelKo}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Subtle status row */}
      {effectiveTab === 'places' && (hasActiveFilter || regionStatus === 'planned') && (
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-1.5 text-[11px]">
          <span className="text-[#8e8e93] tabular-nums">
            {regionStatus === 'planned' ? (
              '확장 예정 지역'
            ) : (
              <>
                <span className="font-medium text-[#f5f5f7]">{places.length}</span>
                {' / '}
                {totalCount}곳
              </>
            )}
          </span>
          {hasActiveFilter && regionStatus === 'active' && (
            <button
              type="button"
              onClick={onResetFilters}
              className="cursor-pointer font-medium text-[#e5b869] transition hover:text-[#f0d095]"
            >
              초기화
            </button>
          )}
        </div>
      )}

      {/* Body content per active tab */}
      <div className="thin-scroll flex-1 overflow-y-auto px-2 py-2">
        {regionStatus === 'planned' ? (
          <div className="glass-well m-2 rounded-2xl p-5 text-center">
            <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-[#e5b869]">
              <Sparkles className="h-4 w-4" />
            </div>
            <h2 className="font-serif text-[15px] font-semibold text-[#f5f5f7]">
              로마 전역 · 확장 예정
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#a1a1a6]">
              {regionPreviewNote ??
                '지중해 전역 데이터 연결을 위한 확장 슬롯이 준비되어 있습니다.'}
            </p>
            {onReturnToActiveRegion && (
              <button
                type="button"
                onClick={onReturnToActiveRegion}
                className="btn-primary-apple mt-4 inline-flex cursor-pointer items-center justify-center rounded-full px-4 py-1.5 text-xs"
              >
                이스라엘로 돌아가기
              </button>
            )}
          </div>
        ) : effectiveTab === 'tours' ? (
          <div className="space-y-2 p-1" role="list" aria-label="성경 스토리 여정 목록">
            {onOpenBuilder && (
              <button
                type="button"
                onClick={onOpenBuilder}
                className="btn-primary-apple flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-3 text-[12px] font-semibold"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>나만의 설교 동선 만들기</span>
              </button>
            )}

            {savedCustomJourneys.length > 0 && (
              <div className="space-y-1.5 pb-1">
                <p className="px-2 pt-1 text-[10.5px] font-medium text-[#e5b869]">
                  저장된 내 동선 · {savedCustomJourneys.length}
                </p>
                {savedCustomJourneys.map((draft) => (
                  <div
                    key={draft.id}
                    className="glass-well flex items-center justify-between gap-2 rounded-2xl px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => onPlayCustomJourney?.(draft)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <p className="truncate text-[12.5px] font-medium text-[#f5f5f7]">
                        {draft.title}
                      </p>
                      <p className="text-[10.5px] text-[#8e8e93]">
                        {draft.stops.length}곳 · 재생하기
                      </p>
                    </button>
                    {onDeleteCustomJourney && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomJourney(draft.id)}
                        aria-label={`${draft.title} 삭제`}
                        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#8e8e93] hover:bg-red-500/20 hover:text-red-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {tours.map((tour) => {
              const isActive = activeTourId === tour.id;
              return (
                <article
                  key={tour.id}
                  role="listitem"
                  className={`relative overflow-hidden rounded-2xl p-3.5 transition ${
                    isActive
                      ? 'bg-white/[0.11]'
                      : 'bg-white/[0.04] hover:bg-white/[0.08]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-3 bottom-3 left-0 w-[3px] rounded-r-full"
                    style={{ backgroundColor: tour.accentColor }}
                  />
                  <div className="pl-2">
                    <div className="flex items-center gap-2 text-[10.5px] text-[#8e8e93] tabular-nums">
                      <span>{ERA_LABEL[tour.era]}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <MapPin className="h-2.5 w-2.5" aria-hidden="true" />
                        {tour.steps.length}곳
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                        약 {tour.estimatedMinutes}분
                      </span>
                    </div>

                    <h3 className="mt-1 font-serif text-[14.5px] font-semibold tracking-tight text-[#f5f5f7]">
                      {tour.titleKo}
                    </h3>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-[#a1a1a6]">
                      {tour.subtitle}
                    </p>

                    <button
                      type="button"
                      onClick={() => onStartTour?.(tour)}
                      className={`mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[11.5px] font-semibold transition ${
                        isActive
                          ? 'btn-primary-apple'
                          : 'bg-white/[0.08] text-[#f5f5f7] hover:bg-white/[0.16]'
                      }`}
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      <span>{isActive ? '진행 중 · 처음부터' : '여정 시작'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : effectiveTab === 'profile' ? (
          <div className="space-y-3 p-1">
            <div className="glass-well rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#f5f5f7]">
                <Route className="h-3.5 w-3.5 shrink-0 text-[#74b9e8]" aria-hidden="true" />
                <span>실제 지형 고도·도보 비교</span>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#a1a1a6]">
                두 성경 지명 사이의 실제 DEM 해발고도 낙차와 고대 산길 도보 시간을 그래프로 비교합니다.
              </p>
              <button
                type="button"
                onClick={() =>
                  onOpenComparePair?.(
                    POPULAR_COMPARE_PAIRS[0].fromId,
                    POPULAR_COMPARE_PAIRS[0].toId,
                  )
                }
                className={`mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  compareOpen
                    ? 'bg-white/[0.12] text-[#f5f5f7]'
                    : 'btn-primary-apple'
                }`}
              >
                <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{compareOpen ? '단면도 열림' : '단면도 열기'}</span>
              </button>
            </div>

            <div>
              <h3 className="mb-1.5 px-2 text-[11px] font-medium text-[#8e8e93]">
                추천 비교 구간
              </h3>
              <div className="divide-y divide-white/[0.06]">
                {POPULAR_COMPARE_PAIRS.map((pair) => (
                  <button
                    key={pair.id}
                    type="button"
                    onClick={() => onOpenComparePair?.(pair.fromId, pair.toId)}
                    className="group w-full cursor-pointer rounded-xl px-2.5 py-2.5 text-left transition hover:bg-white/[0.06]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-[#f5f5f7] group-hover:text-[#e5b869]">
                        {pair.labelKo}
                      </span>
                      <span className="shrink-0 text-[10.5px] text-[#74b9e8]">
                        비교
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#8e8e93]">
                      {pair.subtitle}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : places.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <Search className="mb-2.5 h-5 w-5 text-[#6e6e73]" />
            <p className="text-[13px] font-medium text-[#f5f5f7]">
              검색 결과가 없습니다
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#8e8e93]">
              다른 검색어나 필터를 선택해 보세요.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 cursor-pointer rounded-full bg-white/[0.1] px-4 py-1.5 text-xs font-medium text-[#f5f5f7] transition hover:bg-white/[0.18]"
            >
              필터 초기화
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.06]" role="list">
            {places.map((place) => {
              const meta = CATEGORY_META[place.category];
              const isSelected = place.id === selectedPlaceId;
              return (
                <li key={place.id}>
                  <button
                    type="button"
                    onClick={() => onSelectPlace(place)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`group relative flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-[#e5b869] ${
                      isSelected
                        ? 'bg-white/[0.1]'
                        : 'hover:bg-white/[0.055]'
                    }`}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute top-2.5 bottom-2.5 left-0 w-[2.5px] rounded-r-full bg-[#e5b869]"
                      />
                    )}
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass} opacity-90`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-1.5">
                          <span
                            className={`truncate text-[13.5px] font-medium tracking-[-0.01em] ${
                              isSelected
                                ? 'text-[#f5f5f7]'
                                : 'text-[#e5e5ea] group-hover:text-white'
                            }`}
                          >
                            {place.nameKo}
                          </span>
                          <span className="truncate text-[11px] text-[#8e8e93]">
                            {place.nameEn}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[#a1a1a6] tabular-nums">
                          {place.elevationNote ?? place.summary}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 text-[10.5px] text-[#8e8e93] tabular-nums">
                      {place.verses.length}구절
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
