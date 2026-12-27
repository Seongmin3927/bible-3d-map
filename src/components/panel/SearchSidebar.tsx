import type { ReactNode, RefObject } from 'react';
import {
  BookOpen,
  Clock,
  Compass,
  MapPin,
  Mountain,
  PanelLeftClose,
  Play,
  Route,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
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
  const hasActiveFilter =
    filter.query.trim().length > 0 ||
    filter.era !== 'all' ||
    filter.category !== 'all';

  const handleCategoryClick = (category: 'all' | PlaceCategory) => {
    onChangeFilter({ ...filter, category });
  };

  const effectiveTab: SidebarTab =
    regionStatus === 'active' ? activeTab : 'places';
  const showTabSwitcher = regionStatus === 'active' && Boolean(onChangeTab);

  return (
    <aside
      aria-label="성경 지명 검색 및 필터"
      className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-stone-700/60 bg-stone-950/82 text-stone-100 shadow-2xl backdrop-blur-md"
    >
      {/* Header */}
      <div className="border-b border-stone-800/80 px-4 pt-4 pb-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/30">
                <Compass className="h-4 w-4" />
              </span>
              <h1 className="truncate font-serif text-[17px] font-bold tracking-tight text-amber-200">
                성경 3D 지형 지도
              </h1>
            </div>
            <p className="mt-1 pl-9 text-[11px] font-medium tracking-wide text-stone-400">
              이스라엘 · 중동 아틀라스
            </p>
          </div>
          <button
            type="button"
            onClick={onCollapse}
            aria-label="검색 사이드바 접기"
            title="사이드바 접기"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-800/80 hover:text-stone-100 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        {/* Extension slot for M5 region selector / sermon tools */}
        {headerSlot && <div className="mt-3">{headerSlot}</div>}

        {/* 3-tab switcher (places / story tours / elevation profile) */}
        {showTabSwitcher && (
          <div
            className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl border border-stone-800/90 bg-stone-900/75 p-0.5"
            role="tablist"
            aria-label="탐색 모드 선택"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'places'}
              onClick={() => onChangeTab?.('places')}
              className={`cursor-pointer rounded-lg px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
                effectiveTab === 'places'
                  ? 'bg-amber-400 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              지명 {totalCount}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'tours'}
              onClick={() => onChangeTab?.('tours')}
              className={`cursor-pointer rounded-lg px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
                effectiveTab === 'tours'
                  ? 'bg-amber-400 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              스토리 여정 {tours.length}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'profile'}
              onClick={() => onChangeTab?.('profile')}
              className={`cursor-pointer rounded-lg px-1.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition ${
                effectiveTab === 'profile'
                  ? 'bg-amber-400 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              고도·거리
            </button>
          </div>
        )}

        {/* Search & filter controls (places tab only) */}
        {effectiveTab === 'places' && (
          <>
            {/* Search input */}
            <div className="relative mt-3">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={filter.query}
                onChange={(event) =>
                  onChangeFilter({ ...filter, query: event.target.value })
                }
                placeholder="지명, 별칭, 성경 구절 검색..."
                aria-label="지명 또는 성경 구절 검색"
                className="w-full rounded-xl border border-stone-700/70 bg-stone-900/85 py-2 pr-14 pl-9 text-sm text-stone-100 placeholder:text-stone-500 transition focus:border-amber-400/70 focus:bg-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
              />
              {filter.query ? (
                <button
                  type="button"
                  onClick={() => onChangeFilter({ ...filter, query: '' })}
                  aria-label="검색어 지우기"
                  className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-stone-400 transition hover:bg-stone-800 hover:text-stone-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd
                  className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-stone-700/80 bg-stone-800/80 px-1.5 py-0.5 text-[10px] font-medium text-stone-400"
                  aria-hidden="true"
                >
                  /
                </kbd>
              )}
            </div>

            {/* Era segmented control */}
            <div
              className="mt-2.5 grid grid-cols-3 rounded-xl border border-stone-800 bg-stone-900/75 p-0.5"
              role="group"
              aria-label="성경 시대 필터"
            >
              {ERA_OPTIONS.map((option) => {
                const active = filter.era === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onChangeFilter({ ...filter, era: option.value })}
                    aria-pressed={active}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-amber-400 text-stone-950 shadow-sm'
                        : 'text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            {/* Category filter chips */}
            <div
              className="mt-2.5 flex flex-wrap gap-1.5"
              role="group"
              aria-label="지형 유형 필터"
            >
              <button
                type="button"
                onClick={() => handleCategoryClick('all')}
                aria-pressed={filter.category === 'all'}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  filter.category === 'all'
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                    : 'border-stone-700/70 bg-stone-900/60 text-stone-400 hover:border-stone-600 hover:text-stone-200'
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
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? `${meta.borderClass} ${meta.bgClass} ${meta.textClass}`
                        : 'border-stone-700/70 bg-stone-900/60 text-stone-400 hover:border-stone-600 hover:text-stone-200'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                    {meta.chipLabelKo}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Result count bar (places tab only) */}
      {effectiveTab === 'places' && (
        <div className="flex items-center justify-between border-b border-stone-800/70 bg-stone-900/40 px-4 py-2 text-[11px]">
          <span className="text-stone-400">
            {regionStatus === 'planned' ? (
              '확장 예정 지역 미리보기'
            ) : (
              <>
                총 <strong className="font-semibold text-stone-200">{totalCount}</strong>곳 중{' '}
                <strong className="font-semibold text-amber-300">{places.length}</strong>곳 표시
              </>
            )}
          </span>
          {hasActiveFilter && regionStatus === 'active' && (
            <button
              type="button"
              onClick={onResetFilters}
              className="font-medium text-amber-300/90 transition hover:text-amber-200"
            >
              초기화
            </button>
          )}
        </div>
      )}

      {/* Body content per active tab */}
      <div className="thin-scroll flex-1 overflow-y-auto px-3 py-2.5">
        {regionStatus === 'planned' ? (
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/8 p-4 text-center">
            <div className="mx-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-amber-500/15 text-amber-300">
              <Sparkles className="h-4 w-4" />
            </div>
            <h2 className="font-serif text-sm font-semibold text-amber-200">
              로마 전역 · 바울 전도여행 확장 슬롯
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-300">
              {regionPreviewNote ??
                '지중해 전역 데이터 연결을 위한 확장 슬롯이 준비되어 있습니다.'}
            </p>
            {onReturnToActiveRegion && (
              <button
                type="button"
                onClick={onReturnToActiveRegion}
                className="mt-3.5 inline-flex items-center justify-center rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-stone-950 transition hover:bg-amber-300"
              >
                이스라엘 핵심으로 돌아가기
              </button>
            )}
          </div>
        ) : effectiveTab === 'tours' ? (
          <div className="space-y-2.5" role="list" aria-label="성경 스토리 여정 목록">
            {tours.map((tour) => {
              const isActive = activeTourId === tour.id;
              return (
                <article
                  key={tour.id}
                  role="listitem"
                  className={`relative overflow-hidden rounded-xl border bg-stone-900/65 p-3 transition ${
                    isActive
                      ? 'border-amber-400/70 bg-amber-500/12 shadow-[0_0_0_1px_rgba(251,191,36,0.22)]'
                      : 'border-stone-800/85 hover:border-stone-600/80 hover:bg-stone-800/65'
                  }`}
                >
                  {/* Color accent bar */}
                  <span
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 left-0 w-1"
                    style={{ backgroundColor: tour.accentColor }}
                  />

                  <div className="pl-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-stone-700/80 bg-stone-950/75 px-2 py-0.5 text-[10px] font-medium text-stone-300">
                        {ERA_LABEL[tour.era]}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-stone-400 tabular-nums">
                        <MapPin className="h-2.5 w-2.5" aria-hidden="true" />
                        {tour.steps.length}곳
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-stone-400 tabular-nums">
                        <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                        약 {tour.estimatedMinutes}분
                      </span>
                    </div>

                    <h3 className="mt-1.5 font-serif text-[14.5px] font-bold tracking-tight text-stone-100">
                      {tour.titleKo}
                    </h3>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-stone-400">
                      {tour.subtitle}
                    </p>

                    <button
                      type="button"
                      onClick={() => onStartTour?.(tour)}
                      className={`mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11.5px] font-bold transition ${
                        isActive
                          ? 'border-amber-300/70 bg-amber-400 text-stone-950 shadow-sm'
                          : 'border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-400 hover:text-stone-950'
                      }`}
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isActive ? '진행 중 · 처음부터' : '여정 시작'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : effectiveTab === 'profile' ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-sky-400/25 bg-sky-500/10 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200">
                <Route className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>실제 지형 고도·도보 비교</span>
              </div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-stone-300">
                두 성경 지명 사이의 실제 DEM 해발고도 낙차와 고대 산길 도보 시간을 그래프로 비교하고 3D 경로를 한눈에 봅니다.
              </p>
              <button
                type="button"
                onClick={() =>
                  onOpenComparePair?.(
                    POPULAR_COMPARE_PAIRS[0].fromId,
                    POPULAR_COMPARE_PAIRS[0].toId,
                  )
                }
                className="mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-400 px-3 py-2 text-xs font-bold text-stone-950 shadow-sm transition hover:bg-amber-300"
              >
                <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{compareOpen ? '단면도 보기 (열림)' : '단면도 열기'}</span>
              </button>
            </div>

            <div>
              <h3 className="mb-2 px-0.5 text-[11px] font-semibold tracking-wide text-stone-400">
                추천 비교 구간
              </h3>
              <div className="space-y-1.5">
                {POPULAR_COMPARE_PAIRS.map((pair) => (
                  <button
                    key={pair.id}
                    type="button"
                    onClick={() => onOpenComparePair?.(pair.fromId, pair.toId)}
                    className="group w-full cursor-pointer rounded-xl border border-stone-800/85 bg-stone-900/55 px-3 py-2.5 text-left transition hover:border-amber-400/50 hover:bg-stone-800/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif text-[13.5px] font-semibold text-stone-100 group-hover:text-amber-200">
                        {pair.labelKo}
                      </span>
                      <span className="shrink-0 rounded-full border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-[10px] font-medium text-sky-200">
                        비교
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-stone-400">
                      {pair.subtitle}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : places.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-700/70 bg-stone-900/40 px-4 py-10 text-center">
            <Search className="mb-2.5 h-6 w-6 text-stone-500" />
            <p className="font-serif text-sm font-semibold text-stone-200">
              조건에 맞는 지명이 없습니다
            </p>
            <p className="mt-1 text-xs leading-relaxed text-stone-400">
              검색어나 시대·유형 필터를 조정해 다시 찾아보세요.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
            >
              필터 초기화
            </button>
          </div>
        ) : (
          <ul className="space-y-1.5" role="list">
            {places.map((place) => {
              const meta = CATEGORY_META[place.category];
              const isSelected = place.id === selectedPlaceId;
              return (
                <li key={place.id}>
                  <button
                    type="button"
                    onClick={() => onSelectPlace(place)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`group w-full rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                      isSelected
                        ? 'border-amber-400/70 bg-amber-500/12 shadow-[0_0_0_1px_rgba(251,191,36,0.2)]'
                        : 'border-stone-800/80 bg-stone-900/45 hover:border-stone-600/80 hover:bg-stone-800/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-serif text-[15px] font-semibold tracking-tight ${
                              isSelected
                                ? 'text-amber-200'
                                : 'text-stone-100 group-hover:text-amber-100'
                            }`}
                          >
                            {place.nameKo}
                          </span>
                          <span className="truncate text-[11px] text-stone-400">
                            {place.nameEn}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.borderClass} ${meta.bgClass} ${meta.textClass}`}
                      >
                        {meta.labelKo}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-stone-400">
                      <span className="flex min-w-0 items-center gap-1 truncate">
                        {place.elevationNote ? (
                          <>
                            <Mountain className="h-3 w-3 shrink-0 text-stone-500" />
                            <span className="truncate">{place.elevationNote}</span>
                          </>
                        ) : (
                          <span className="truncate text-stone-500">
                            {place.summary}
                          </span>
                        )}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-stone-400">
                        <BookOpen className="h-3 w-3 text-amber-400/75" />
                        {place.verses.length}구절
                      </span>
                    </div>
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
