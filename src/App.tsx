import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Compass,
  Globe2,
  Link2,
  MapPin,
  PanelLeftOpen,
  Presentation,
  X,
} from 'lucide-react';
import { AttributionModal } from './components/common/AttributionModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Map3DView, type MapTargetCamera } from './components/map/Map3DView';
import { DEFAULT_TERRAIN_EXAGGERATION } from './components/map/mapStyle';
import { PlaceMarkers } from './components/map/PlaceMarkers';
import { MapControls } from './components/panel/MapControls';
import { PlaceDetailPanel } from './components/panel/PlaceDetailPanel';
import { RegionSwitcher } from './components/panel/RegionSwitcher';
import { SearchSidebar } from './components/panel/SearchSidebar';
import { SermonToolbar } from './components/panel/SermonToolbar';
import {
  ALL_PLACES,
  getAdjacentPlaceIds,
  getPlaceById,
  getPlacesByRegion,
} from './data/places';
import { DEFAULT_REGION_ID, REGIONS, getRegionById } from './data/regions';
import { useFilteredPlaces } from './hooks/useFilteredPlaces';
import type {
  BasemapId,
  BiblePlace,
  CameraView,
  FilterState,
  FontScale,
  MapTone,
  RegionId,
} from './types/bibleMap';
import { copyTextSafely } from './utils/clipboard';
import {
  buildPlaceShareUrl,
  parsePlaceIdFromSearch,
  syncPlaceParamInUrl,
} from './utils/urlParams';

const VALID_PLACE_IDS = new Set(ALL_PLACES.map((place) => place.id));
const ISRAEL_PLACE_COUNT = getPlacesByRegion('israel-core').length;

function getInitialDeepLinkPlace(): BiblePlace | null {
  if (typeof window === 'undefined') return null;
  const parsedId = parsePlaceIdFromSearch(window.location.search, VALID_PLACE_IDS);
  return parsedId ? (getPlaceById(parsedId) ?? null) : null;
}

function getInitialSidebarOpen(hasDeepLink: boolean): boolean {
  if (typeof window === 'undefined') return true;
  if (hasDeepLink && window.innerWidth < 768) return false;
  return window.innerWidth >= 768;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable ||
    target.closest('[contenteditable="true"]') !== null
  );
}

function BibleMapApp() {
  const initialStateRef = useRef<{
    place: BiblePlace | null;
    camera: CameraView;
    sidebarOpen: boolean;
  } | null>(null);

  if (initialStateRef.current === null) {
    const deepLinkPlace = getInitialDeepLinkPlace();
    const defaultRegion = getRegionById(DEFAULT_REGION_ID) ?? REGIONS[0];
    const initialCamera: CameraView = deepLinkPlace
      ? {
          center: [deepLinkPlace.lng, deepLinkPlace.lat],
          zoom: deepLinkPlace.camera.zoom,
          pitch: deepLinkPlace.camera.pitch,
          bearing: deepLinkPlace.camera.bearing,
        }
      : defaultRegion.initialCamera;

    initialStateRef.current = {
      place: deepLinkPlace,
      camera: initialCamera,
      sidebarOpen: getInitialSidebarOpen(Boolean(deepLinkPlace)),
    };
  }

  const initialPlace = initialStateRef.current.place;

  const [mapInstance, setMapInstance] = useState<MapLibreMap | null>(null);
  const [filter, setFilter] = useState<FilterState>(() => ({
    query: '',
    region: initialPlace?.region ?? DEFAULT_REGION_ID,
    era: 'all',
    category: 'all',
  }));
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(
    () => initialPlace?.id ?? null,
  );
  const [detailOpen, setDetailOpen] = useState<boolean>(() => Boolean(initialPlace));
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(
    () => initialStateRef.current?.sidebarOpen ?? true,
  );
  const [basemap, setBasemap] = useState<BasemapId>('esri-satellite');
  const [exaggeration, setExaggeration] = useState<number>(
    DEFAULT_TERRAIN_EXAGGERATION,
  );
  const [sermonMode, setSermonMode] = useState(false);
  const [fontScale, setFontScale] = useState<FontScale>('md');
  const [autoRotate, setAutoRotate] = useState(false);
  const [tone, setTone] = useState<MapTone>('satellite');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [attributionOpen, setAttributionOpen] = useState(false);
  const [tileError, setTileError] = useState<string | null>(null);
  const [dismissedTileError, setDismissedTileError] = useState<string | null>(
    null,
  );
  const [linkCopied, setLinkCopied] = useState(false);

  const activeRegion = useMemo(
    () => getRegionById(filter.region) ?? REGIONS[0],
    [filter.region],
  );

  const [bearing, setBearing] = useState<number>(
    initialStateRef.current.camera.bearing,
  );
  const [targetCamera, setTargetCamera] = useState<MapTargetCamera | null>(null);

  const flySeqRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const linkCopyTimerRef = useRef<number | null>(null);
  const sidebarBeforeSermonRef = useRef<boolean>(sidebarOpen);

  const fullscreenSupported = useMemo(() => {
    if (typeof document === 'undefined') return false;
    return typeof document.documentElement.requestFullscreen === 'function';
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (linkCopyTimerRef.current !== null) {
        window.clearTimeout(linkCopyTimerRef.current);
      }
    };
  }, []);

  // Reset link-copied state when changing selected place
  useEffect(() => {
    setLinkCopied(false);
    if (linkCopyTimerRef.current !== null) {
      window.clearTimeout(linkCopyTimerRef.current);
      linkCopyTimerRef.current = null;
    }
  }, [selectedPlaceId]);

  const regionPlaces = useMemo(
    () => getPlacesByRegion(filter.region),
    [filter.region],
  );

  const filteredPlaces = useFilteredPlaces(ALL_PLACES, filter);

  const selectedPlace = useMemo(
    () => getPlaceById(selectedPlaceId) ?? null,
    [selectedPlaceId],
  );

  const jerusalemPlace = useMemo(() => getPlaceById('jerusalem') ?? null, []);

  const navigationList = useMemo(() => {
    if (
      selectedPlaceId &&
      filteredPlaces.some((place) => place.id === selectedPlaceId)
    ) {
      return filteredPlaces;
    }
    return regionPlaces;
  }, [filteredPlaces, regionPlaces, selectedPlaceId]);

  const adjacentPlaces = useMemo(() => {
    const { prevId, nextId } = getAdjacentPlaceIds(
      navigationList,
      selectedPlaceId,
    );
    const prev = prevId ? getPlaceById(prevId) : undefined;
    const next = nextId ? getPlaceById(nextId) : undefined;
    return {
      prevPlace: prev ? { id: prev.id, nameKo: prev.nameKo } : null,
      nextPlace: next ? { id: next.id, nameKo: next.nameKo } : null,
    };
  }, [navigationList, selectedPlaceId]);

  const flyToCamera = useCallback((camera: CameraView) => {
    flySeqRef.current += 1;
    setTargetCamera({
      camera,
      seq: flySeqRef.current,
    });
  }, []);

  const handleSelectPlace = useCallback(
    (place: BiblePlace) => {
      setSelectedPlaceId(place.id);
      setDetailOpen(true);
      syncPlaceParamInUrl(place.id);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setSidebarOpen(false);
      }
      flyToCamera({
        center: [place.lng, place.lat],
        zoom: place.camera.zoom,
        pitch: place.camera.pitch,
        bearing: place.camera.bearing,
      });
    },
    [flyToCamera],
  );

  const handleNavigateAdjacent = useCallback(
    (placeId: string) => {
      const place = getPlaceById(placeId);
      if (place) {
        handleSelectPlace(place);
      }
    },
    [handleSelectPlace],
  );

  const handleCloseDetail = useCallback(() => {
    setDetailOpen(false);
    syncPlaceParamInUrl(null);
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilter((prev) => ({
      ...prev,
      query: '',
      era: 'all',
      category: 'all',
    }));
  }, []);

  const handleSelectRegion = useCallback(
    (regionId: RegionId) => {
      const nextRegion = getRegionById(regionId);
      if (!nextRegion) return;

      setFilter({
        query: '',
        region: nextRegion.id,
        era: 'all',
        category: 'all',
      });

      if (nextRegion.status === 'planned') {
        setDetailOpen(false);
        setSelectedPlaceId(null);
        syncPlaceParamInUrl(null);
      }

      flyToCamera(nextRegion.initialCamera);
    },
    [flyToCamera],
  );

  const handleReturnToActiveRegion = useCallback(() => {
    handleSelectRegion(DEFAULT_REGION_ID);
  }, [handleSelectRegion]);

  const handleEnterSermonMode = useCallback(() => {
    sidebarBeforeSermonRef.current = sidebarOpen;
    setSermonMode(true);
    setSidebarOpen(false);
    setFontScale('lg');
  }, [sidebarOpen]);

  const handleExitSermonMode = useCallback(() => {
    setSermonMode(false);
    setAutoRotate(false);
    setFontScale('md');
    setTone('satellite');
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      setSidebarOpen(sidebarBeforeSermonRef.current);
    }
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {
        // Ignore fullscreen exit rejection
      });
    }
  }, []);

  const handleToggleSermonMode = useCallback(() => {
    if (sermonMode) {
      handleExitSermonMode();
    } else {
      handleEnterSermonMode();
    }
  }, [sermonMode, handleEnterSermonMode, handleExitSermonMode]);

  const handleToggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {
        // Ignore fullscreen exit rejection
      });
      return;
    }
    const requestFn = document.documentElement.requestFullscreen;
    if (typeof requestFn === 'function') {
      void requestFn.call(document.documentElement).catch(() => {
        // Ignore fullscreen rejection (e.g., restricted iframe or browser policy)
      });
    }
  }, []);

  const handleCopyPlaceLink = useCallback(async () => {
    if (!selectedPlace || typeof window === 'undefined') return;
    const originAndPath = `${window.location.origin}${window.location.pathname}`;
    const shareUrl = buildPlaceShareUrl(originAndPath, selectedPlace.id);
    const ok = await copyTextSafely(shareUrl);
    if (!ok) return;

    setLinkCopied(true);
    if (linkCopyTimerRef.current !== null) {
      window.clearTimeout(linkCopyTimerRef.current);
    }
    linkCopyTimerRef.current = window.setTimeout(() => {
      setLinkCopied(false);
      linkCopyTimerRef.current = null;
    }, 1800);
  }, [selectedPlace]);

  const handleMapReady = useCallback((map: MapLibreMap) => {
    setMapInstance(map);
  }, []);

  const handleCameraChange = useCallback((camera: CameraView) => {
    setBearing(camera.bearing);
  }, []);

  const handleTileError = useCallback((message: string | null) => {
    setTileError(message);
    if (message === null) {
      setDismissedTileError(null);
    }
  }, []);

  const handleZoomIn = useCallback(() => {
    mapInstance?.zoomIn({ duration: 280 });
  }, [mapInstance]);

  const handleZoomOut = useCallback(() => {
    mapInstance?.zoomOut({ duration: 280 });
  }, [mapInstance]);

  const handleResetNorth = useCallback(() => {
    mapInstance?.easeTo({ bearing: 0, duration: 550 });
  }, [mapInstance]);

  const handleResetOverview = useCallback(() => {
    flyToCamera(activeRegion.initialCamera);
  }, [activeRegion.initialCamera, flyToCamera]);

  const visibleTileError =
    tileError && tileError !== dismissedTileError ? tileError : null;
  const showDetailPanel = Boolean(selectedPlace && detailOpen);
  const isPlannedRegion = activeRegion.status === 'planned';
  const effectiveFontScale: FontScale = sermonMode ? fontScale : 'md';

  // Global keyboard shortcuts: `/`, `Esc`, `R`/`r`, `ArrowLeft`/`ArrowRight`
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;

      // Priority Esc closing: modal -> detail panel -> sermon mode
      if (event.key === 'Escape') {
        if (attributionOpen) {
          event.preventDefault();
          setAttributionOpen(false);
          return;
        }
        if (showDetailPanel) {
          event.preventDefault();
          handleCloseDetail();
          return;
        }
        if (sermonMode) {
          event.preventDefault();
          handleExitSermonMode();
        }
        return;
      }

      // Ignore non-Esc shortcuts when typing or holding modifier keys
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isEditableElement(event.target)
      ) {
        return;
      }

      if (attributionOpen) return;

      if (event.key === '/') {
        event.preventDefault();
        setSidebarOpen(true);
        window.requestAnimationFrame(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        });
        return;
      }

      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        handleResetOverview();
        return;
      }

      if (showDetailPanel && event.key === 'ArrowLeft' && adjacentPlaces.prevPlace) {
        event.preventDefault();
        handleNavigateAdjacent(adjacentPlaces.prevPlace.id);
        return;
      }

      if (showDetailPanel && event.key === 'ArrowRight' && adjacentPlaces.nextPlace) {
        event.preventDefault();
        handleNavigateAdjacent(adjacentPlaces.nextPlace.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    attributionOpen,
    showDetailPanel,
    sermonMode,
    adjacentPlaces,
    handleCloseDetail,
    handleExitSermonMode,
    handleResetOverview,
    handleNavigateAdjacent,
  ]);

  return (
    <main className="relative h-full w-full overflow-hidden bg-stone-950 font-sans text-stone-100">
      <Map3DView
        initialCamera={initialStateRef.current.camera}
        targetCamera={targetCamera}
        basemap={basemap}
        tone={tone}
        exaggeration={exaggeration}
        autoRotate={autoRotate}
        onMapReady={handleMapReady}
        onCameraChange={handleCameraChange}
        onTileError={handleTileError}
      >
        <PlaceMarkers
          map={mapInstance}
          places={filteredPlaces}
          selectedPlaceId={showDetailPanel ? selectedPlaceId : null}
          labelScale={effectiveFontScale}
          onSelectPlace={handleSelectPlace}
        />

        {/* Top center stacked status bar: SermonToolbar, planned region banner, tile error */}
        {(sermonMode || isPlannedRegion || visibleTileError) && (
          <div
            className={`pointer-events-none absolute top-3 right-3 left-3 z-30 flex flex-col items-center gap-2 sm:top-4 ${
              sidebarOpen
                ? showDetailPanel
                  ? 'md:right-[388px] md:left-[352px] lg:right-[416px]'
                  : !sermonMode
                    ? 'md:right-[132px] md:left-[352px]'
                    : 'md:right-4 md:left-[352px]'
                : showDetailPanel
                  ? 'md:right-[388px] md:left-[152px] lg:right-[416px]'
                  : !sermonMode
                    ? 'md:right-[132px] md:left-[152px]'
                    : 'md:right-4 md:left-[152px]'
            }`}
          >
            {sermonMode && (
              <SermonToolbar
                fontScale={fontScale}
                autoRotate={autoRotate}
                tone={tone}
                isFullscreen={isFullscreen}
                fullscreenSupported={fullscreenSupported}
                onChangeFontScale={setFontScale}
                onToggleAutoRotate={() => setAutoRotate((prev) => !prev)}
                onChangeTone={setTone}
                onToggleFullscreen={handleToggleFullscreen}
                onExit={handleExitSermonMode}
              />
            )}

            {isPlannedRegion && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-auto flex max-w-[min(640px,92vw)] flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 rounded-2xl border border-amber-400/45 bg-stone-950/90 px-3.5 py-2 text-center text-xs text-amber-100 shadow-2xl backdrop-blur-md"
              >
                <span className="inline-flex items-center gap-1.5 leading-snug">
                  <Globe2 className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    신약 로마 전역 및 바울 전도여행 경로는 추후{' '}
                    <code className="rounded bg-stone-800/90 px-1 py-0.5 font-mono text-[11px] text-amber-200">
                      roman-empire.ts
                    </code>{' '}
                    데이터 추가로 확장됩니다.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleReturnToActiveRegion}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-stone-950 transition hover:bg-amber-300"
                >
                  <ArrowLeft className="h-3 w-3" />
                  이스라엘로 돌아가기
                </button>
              </div>
            )}

            {visibleTileError && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-auto flex max-w-[92vw] items-center gap-2 rounded-xl border border-amber-400/45 bg-stone-950/90 px-3.5 py-2 text-xs text-amber-100 shadow-2xl backdrop-blur-md"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="leading-snug">{visibleTileError}</span>
                <button
                  type="button"
                  onClick={() => setDismissedTileError(visibleTileError)}
                  aria-label="알림 닫기"
                  className="ml-1 rounded-md p-1 text-stone-400 transition hover:bg-stone-800 hover:text-stone-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Left search sidebar / collapsed toggle pill (+ mobile sermon mode button) */}
        {sidebarOpen ? (
          <div className="pointer-events-auto absolute top-3 bottom-3 left-3 z-20 w-[min(324px,calc(100vw-1.5rem))] sm:top-4 sm:bottom-4 sm:left-4">
            <SearchSidebar
              places={filteredPlaces}
              totalCount={regionPlaces.length}
              filter={filter}
              selectedPlaceId={selectedPlaceId}
              regionStatus={activeRegion.status}
              regionPreviewNote={activeRegion.previewNote}
              onChangeFilter={setFilter}
              onResetFilters={handleResetFilters}
              onSelectPlace={handleSelectPlace}
              onCollapse={() => setSidebarOpen(false)}
              onReturnToActiveRegion={handleReturnToActiveRegion}
              searchInputRef={searchInputRef}
              headerSlot={
                <RegionSwitcher
                  regions={REGIONS}
                  activeRegionId={filter.region}
                  activeRegionCount={ISRAEL_PLACE_COUNT}
                  onSelectRegion={handleSelectRegion}
                />
              }
            />
          </div>
        ) : (
          <div
            className={`pointer-events-auto absolute left-3 z-20 flex items-center gap-2 sm:left-4 ${
              sermonMode || isPlannedRegion || visibleTileError
                ? 'top-[62px] md:top-4'
                : 'top-3 sm:top-4'
            }`}
          >
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="지명 검색 사이드바 열기"
              className="flex items-center gap-2 rounded-xl border border-stone-700/60 bg-stone-950/82 px-3 py-2 text-xs font-semibold text-stone-100 shadow-xl backdrop-blur-md transition hover:border-amber-400/50 hover:text-amber-200 sm:px-3.5"
            >
              <PanelLeftOpen className="h-4 w-4 text-amber-400" />
              <span className="font-serif text-[13px]">성경 지명</span>
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 tabular-nums">
                {filteredPlaces.length}
              </span>
            </button>

            {!sermonMode && (
              <button
                type="button"
                onClick={handleToggleSermonMode}
                aria-label="설교 프레젠테이션 모드 켜기"
                title="강대상 프로젝터용 설교 모드"
                className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-stone-950/82 px-2.5 py-2 text-xs font-semibold text-amber-200 shadow-xl backdrop-blur-md transition hover:border-amber-300 hover:bg-amber-500/15 md:hidden"
              >
                <Presentation className="h-4 w-4 text-amber-400" />
                <span className="hidden sm:inline">설교 모드</span>
              </button>
            )}
          </div>
        )}

        {/* Desktop top-right one-click Sermon Mode trigger (when not active & detail panel closed) */}
        {!sermonMode && !showDetailPanel && (
          <div className="pointer-events-auto absolute top-4 right-4 z-20 hidden md:block">
            <button
              type="button"
              onClick={handleToggleSermonMode}
              aria-label="설교 프레젠테이션 모드 켜기"
              title="강대상 프로젝터용 설교 모드 (큰 글씨 · 자동 회전 · 세피아 · 전체화면)"
              className="flex items-center gap-2 rounded-xl border border-amber-400/45 bg-stone-950/84 px-3.5 py-2 text-xs font-semibold text-amber-200 shadow-xl backdrop-blur-md transition hover:border-amber-300 hover:bg-stone-900"
            >
              <Presentation className="h-4 w-4 text-amber-400" />
              <span>설교 모드</span>
            </button>
          </div>
        )}

        {/* Highlighted quick-start button on initial unobstructed view */}
        {!showDetailPanel && !isPlannedRegion && jerusalemPlace && (
          <div className="pointer-events-auto absolute bottom-10 left-1/2 z-10 -translate-x-1/2 md:bottom-11">
            <button
              type="button"
              onClick={() => handleSelectPlace(jerusalemPlace)}
              className="flex items-center gap-2 rounded-full border border-amber-400/55 bg-stone-950/85 px-4 py-2 text-xs font-semibold text-amber-200 shadow-2xl backdrop-blur-md transition hover:scale-[1.03] hover:border-amber-300 hover:bg-stone-900"
            >
              <MapPin className="h-3.5 w-3.5 text-amber-400" />
              <span>예루살렘 3D로 보기</span>
            </button>
          </div>
        )}

        {/* Right place detail panel (bottom sheet on mobile) */}
        {showDetailPanel && selectedPlace && (
          <div className="pointer-events-auto absolute right-0 bottom-0 left-0 z-20 h-[50vh] max-h-[470px] sm:right-3 sm:bottom-3 sm:left-3 md:top-4 md:right-4 md:bottom-4 md:left-auto md:h-auto md:max-h-none md:w-[356px] lg:w-[384px]">
            <PlaceDetailPanel
              place={selectedPlace}
              fontScale={effectiveFontScale}
              prevPlace={adjacentPlaces.prevPlace}
              nextPlace={adjacentPlaces.nextPlace}
              onNavigate={handleNavigateAdjacent}
              onClose={handleCloseDetail}
              onFocusPlace={handleSelectPlace}
              headerAction={
                <button
                  type="button"
                  onClick={() => void handleCopyPlaceLink()}
                  aria-label="장소 공유 링크 복사"
                  title="장소 링크 복사 (?place=...)"
                  className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    linkCopied
                      ? 'border-emerald-400/55 bg-emerald-500/18 text-emerald-300'
                      : 'border-stone-700/80 bg-stone-900/80 text-stone-300 hover:border-amber-400/45 hover:text-amber-200'
                  }`}
                >
                  {linkCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>링크 복사됨</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">링크 복사</span>
                    </>
                  )}
                </button>
              }
            />
          </div>
        )}

        {/* Floating map controls (auto-shifts left when desktop detail panel is open) */}
        <div
          className={`pointer-events-auto absolute z-20 transition-all duration-200 ${
            showDetailPanel
              ? `${
                  sermonMode || isPlannedRegion || visibleTileError
                    ? 'top-[62px] right-3 md:top-auto'
                    : 'top-3 right-3 md:top-auto'
                } md:right-[384px] md:bottom-4 lg:right-[412px]`
              : 'right-3 bottom-4 sm:right-4'
          }`}
        >
          <MapControls
            bearing={bearing}
            basemap={basemap}
            exaggeration={exaggeration}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onResetNorth={handleResetNorth}
            onResetOverview={handleResetOverview}
            onChangeExaggeration={setExaggeration}
            onChangeBasemap={setBasemap}
            onOpenAttribution={() => setAttributionOpen(true)}
            extraControls={
              <button
                type="button"
                onClick={handleToggleSermonMode}
                aria-pressed={sermonMode}
                aria-label={sermonMode ? '설교 모드 종료' : '설교 모드 켜기'}
                title={sermonMode ? '설교 모드 종료 (Esc)' : '설교 프레젠테이션 모드'}
                className={`flex h-8 w-8 items-center justify-center transition focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-amber-300 md:h-9 md:w-9 ${
                  sermonMode
                    ? 'bg-amber-400/20 text-amber-300 hover:bg-amber-400/30'
                    : 'text-stone-200 hover:bg-stone-800/80 hover:text-amber-300'
                }`}
              >
                <Presentation className="h-4 w-4" />
              </button>
            }
          />
        </div>

        {/* Compact bottom attribution pill */}
        <button
          type="button"
          onClick={() => setAttributionOpen(true)}
          className={`pointer-events-auto absolute bottom-2.5 z-10 hidden items-center gap-1.5 rounded-full border border-stone-700/50 bg-stone-950/65 px-2.5 py-1 text-[10px] whitespace-nowrap text-stone-300/85 backdrop-blur-md transition hover:border-amber-400/40 hover:text-amber-200 ${
            sidebarOpen ? 'left-[352px] lg:inline-flex' : 'left-4 sm:inline-flex'
          }`}
        >
          <Compass className="h-3 w-3 text-amber-400/80" />
          <span>Esri · EOX · AWS Terrarium · OpenBible.info</span>
        </button>
      </Map3DView>

      <AttributionModal
        open={attributionOpen}
        onClose={() => setAttributionOpen(false)}
      />
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BibleMapApp />
    </ErrorBoundary>
  );
}
