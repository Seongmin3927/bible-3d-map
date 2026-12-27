import { useCallback, useMemo, useRef, useState } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { AlertCircle, Compass, MapPin, PanelLeftOpen, X } from 'lucide-react';
import { AttributionModal } from './components/common/AttributionModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Map3DView, type MapTargetCamera } from './components/map/Map3DView';
import { DEFAULT_TERRAIN_EXAGGERATION } from './components/map/mapStyle';
import { PlaceMarkers } from './components/map/PlaceMarkers';
import { MapControls } from './components/panel/MapControls';
import { PlaceDetailPanel } from './components/panel/PlaceDetailPanel';
import { SearchSidebar } from './components/panel/SearchSidebar';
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
} from './types/bibleMap';

function createDefaultFilter(): FilterState {
  return {
    query: '',
    region: DEFAULT_REGION_ID,
    era: 'all',
    category: 'all',
  };
}

function getInitialSidebarOpen(): boolean {
  if (typeof window === 'undefined') return true;
  return window.innerWidth >= 768;
}

function BibleMapApp() {
  const [mapInstance, setMapInstance] = useState<MapLibreMap | null>(null);
  const [filter, setFilter] = useState<FilterState>(createDefaultFilter);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(getInitialSidebarOpen);
  const [basemap, setBasemap] = useState<BasemapId>('esri-satellite');
  const [exaggeration, setExaggeration] = useState<number>(
    DEFAULT_TERRAIN_EXAGGERATION,
  );
  const [attributionOpen, setAttributionOpen] = useState(false);
  const [tileError, setTileError] = useState<string | null>(null);
  const [dismissedTileError, setDismissedTileError] = useState<string | null>(
    null,
  );

  const activeRegion = useMemo(
    () => getRegionById(filter.region) ?? REGIONS[0],
    [filter.region],
  );

  const [bearing, setBearing] = useState<number>(
    activeRegion.initialCamera.bearing,
  );
  const [targetCamera, setTargetCamera] = useState<MapTargetCamera | null>(null);

  const flySeqRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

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
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilter((prev) => ({
      ...prev,
      query: '',
      era: 'all',
      category: 'all',
    }));
  }, []);

  const handleReturnToActiveRegion = useCallback(() => {
    const region = getRegionById(DEFAULT_REGION_ID) ?? REGIONS[0];
    setFilter({
      query: '',
      region: region.id,
      era: 'all',
      category: 'all',
    });
    flyToCamera(region.initialCamera);
  }, [flyToCamera]);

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

  return (
    <main className="relative h-full w-full overflow-hidden bg-stone-950 font-sans text-stone-100">
      <Map3DView
        initialCamera={activeRegion.initialCamera}
        targetCamera={targetCamera}
        basemap={basemap}
        tone="satellite"
        exaggeration={exaggeration}
        autoRotate={false}
        onMapReady={handleMapReady}
        onCameraChange={handleCameraChange}
        onTileError={handleTileError}
      >
        <PlaceMarkers
          map={mapInstance}
          places={filteredPlaces}
          selectedPlaceId={showDetailPanel ? selectedPlaceId : null}
          onSelectPlace={handleSelectPlace}
        />

        {/* Tile error banner */}
        {visibleTileError && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto absolute top-4 left-1/2 z-30 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-400/45 bg-stone-950/90 px-3.5 py-2 text-xs text-amber-100 shadow-2xl backdrop-blur-md"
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

        {/* Left search sidebar / collapsed toggle pill */}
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
            />
          </div>
        ) : (
          <div className="pointer-events-auto absolute top-3 left-3 z-20 sm:top-4 sm:left-4">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="지명 검색 사이드바 열기"
              className="flex items-center gap-2 rounded-xl border border-stone-700/60 bg-stone-950/82 px-3.5 py-2 text-xs font-semibold text-stone-100 shadow-xl backdrop-blur-md transition hover:border-amber-400/50 hover:text-amber-200"
            >
              <PanelLeftOpen className="h-4 w-4 text-amber-400" />
              <span className="font-serif text-[13px]">성경 지명</span>
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 tabular-nums">
                {filteredPlaces.length}
              </span>
            </button>
          </div>
        )}

        {/* Highlighted quick-start button on initial unobstructed view */}
        {!showDetailPanel && jerusalemPlace && (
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
          <div className="pointer-events-auto absolute right-3 bottom-3 left-3 z-20 h-[54vh] max-h-[520px] md:top-4 md:right-4 md:bottom-4 md:left-auto md:h-auto md:max-h-none md:w-[356px] lg:w-[384px]">
            <PlaceDetailPanel
              place={selectedPlace}
              fontScale="md"
              prevPlace={adjacentPlaces.prevPlace}
              nextPlace={adjacentPlaces.nextPlace}
              onNavigate={handleNavigateAdjacent}
              onClose={handleCloseDetail}
              onFocusPlace={handleSelectPlace}
            />
          </div>
        )}

        {/* Floating map controls (auto-shifts left when desktop detail panel is open) */}
        <div
          className={`pointer-events-auto absolute z-20 transition-all duration-200 ${
            showDetailPanel
              ? 'top-3 right-3 md:top-auto md:right-[384px] md:bottom-4 lg:right-[412px]'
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
