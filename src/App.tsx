import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl, { type Map as MapLibreMap } from 'maplibre-gl';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Compass,
  Eye,
  Globe2,
  Link2,
  MapPin,
  PanelLeftOpen,
  Presentation,
  X,
} from 'lucide-react';
import { AttributionModal } from './components/common/AttributionModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import {
  Map3DView,
  type ElevationSample,
  type MapTargetCamera,
} from './components/map/Map3DView';
import { DEFAULT_TERRAIN_EXAGGERATION } from './components/map/mapStyle';
import { PlaceMarkers } from './components/map/PlaceMarkers';
import {
  RouteOverlayLayer,
  type RoutePoint,
} from './components/map/RouteOverlayLayer';
import { CinematicSubtitleBar } from './components/panel/CinematicSubtitleBar';
import { ElevationProfileDrawer } from './components/panel/ElevationProfileDrawer';
import { MapControls } from './components/panel/MapControls';
import { PlaceDetailPanel } from './components/panel/PlaceDetailPanel';
import { RegionSwitcher } from './components/panel/RegionSwitcher';
import {
  SearchSidebar,
  type SidebarTab,
} from './components/panel/SearchSidebar';
import { SermonToolbar } from './components/panel/SermonToolbar';
import { TourPlayerBar } from './components/panel/TourPlayerBar';
import {
  ALL_PLACES,
  getAdjacentPlaceIds,
  getPlaceById,
  getPlacesByRegion,
} from './data/places';
import { DEFAULT_REGION_ID, REGIONS, getRegionById } from './data/regions';
import { getSceneByPlaceId, has3DScene } from './data/scenes';
import { STORY_TOURS } from './data/tours';

const JerusalemSceneViewer = lazy(
  () => import('./components/scene/JerusalemSceneViewer'),
);
import { useFilteredPlaces } from './hooks/useFilteredPlaces';
import type {
  AtmospherePreset,
  BasemapId,
  BiblePlace,
  CameraView,
  FilterState,
  FontScale,
  RegionId,
  StoryTour,
  ViewPerspective,
} from './types/bibleMap';
import { copyTextSafely } from './utils/clipboard';
import { sampleTerrainProfile } from './utils/terrainProfile';
import {
  buildPlaceShareUrl,
  parsePlaceIdFromSearch,
  syncPlaceParamInUrl,
} from './utils/urlParams';

const VALID_PLACE_IDS = new Set(ALL_PLACES.map((place) => place.id));
const ISRAEL_PLACE_COUNT = getPlacesByRegion('israel-core').length;
const DEFAULT_COMPARE_FROM = 'jerusalem';
const DEFAULT_COMPARE_TO = 'jericho';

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

function getAerialCamera(place: BiblePlace): CameraView {
  return {
    center: [place.lng, place.lat],
    zoom: place.camera.zoom,
    pitch: place.camera.pitch,
    bearing: place.camera.bearing,
  };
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
      ? getAerialCamera(deepLinkPlace)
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
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('places');
  const [basemap, setBasemap] = useState<BasemapId>('esri-satellite');
  const [exaggeration, setExaggeration] = useState<number>(
    DEFAULT_TERRAIN_EXAGGERATION,
  );
  const [atmosphere, setAtmosphere] = useState<AtmospherePreset>('day');
  const [hillshadeEnabled, setHillshadeEnabled] = useState(true);
  const [viewPerspective, setViewPerspective] =
    useState<ViewPerspective>('aerial');
  const [sermonMode, setSermonMode] = useState(false);
  const [subtitleMode, setSubtitleMode] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [fontScale, setFontScale] = useState<FontScale>('md');
  const [autoRotate, setAutoRotate] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [attributionOpen, setAttributionOpen] = useState(false);
  const [tileError, setTileError] = useState<string | null>(null);
  const [dismissedTileError, setDismissedTileError] = useState<string | null>(
    null,
  );
  const [linkCopied, setLinkCopied] = useState(false);

  // Story Tour state
  const [activeTour, setActiveTour] = useState<StoryTour | null>(null);
  const [tourStepIndex, setTourStepIndex] = useState(0);

  // Terrain elevation comparison state
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareFromId, setCompareFromId] = useState<string>(DEFAULT_COMPARE_FROM);
  const [compareToId, setCompareToId] = useState<string>(DEFAULT_COMPARE_TO);
  const [terrainRevision, setTerrainRevision] = useState(0);

  // Live terrain elevation HUD readout
  const [liveElevation, setLiveElevation] = useState<ElevationSample | null>(null);

  // 1-context WebGL switch: active 1st-century 3D diorama scene
  const [activeScenePlaceId, setActiveScenePlaceId] = useState<string | null>(null);
  const lastMapCameraRef = useRef<CameraView>(initialStateRef.current.camera);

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

  // Re-sample live DEM elevation profile on map moveend while drawer is open
  useEffect(() => {
    if (!mapInstance || !compareOpen) return;
    const handleMoveEnd = () => {
      setTerrainRevision((prev) => prev + 1);
    };
    mapInstance.on('moveend', handleMoveEnd);
    return () => {
      mapInstance.off('moveend', handleMoveEnd);
    };
  }, [mapInstance, compareOpen]);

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

  const israelPlaces = useMemo(() => getPlacesByRegion('israel-core'), []);

  const filteredPlaces = useFilteredPlaces(ALL_PLACES, filter);

  const selectedPlace = useMemo(
    () => getPlaceById(selectedPlaceId) ?? null,
    [selectedPlaceId],
  );

  const jerusalemPlace = useMemo(() => getPlaceById('jerusalem') ?? null, []);

  const compareFromPlace = useMemo(
    () => getPlaceById(compareFromId) ?? null,
    [compareFromId],
  );

  const compareToPlace = useMemo(
    () => getPlaceById(compareToId) ?? null,
    [compareToId],
  );

  const terrainProfile = useMemo(() => {
    if (!compareOpen || !compareFromPlace || !compareToPlace) return null;
    void terrainRevision;
    return sampleTerrainProfile(mapInstance, compareFromPlace, compareToPlace);
  }, [compareOpen, compareFromPlace, compareToPlace, mapInstance, terrainRevision]);

  const tourCurrentStep = useMemo(() => {
    if (!activeTour) return null;
    return activeTour.steps[tourStepIndex] ?? null;
  }, [activeTour, tourStepIndex]);

  const tourCurrentPlace = useMemo(() => {
    if (!tourCurrentStep) return null;
    return getPlaceById(tourCurrentStep.placeId) ?? null;
  }, [tourCurrentStep]);

  const tourPrevPlace = useMemo(() => {
    if (!activeTour || tourStepIndex <= 0) return null;
    const prevStep = activeTour.steps[tourStepIndex - 1];
    return prevStep ? (getPlaceById(prevStep.placeId) ?? null) : null;
  }, [activeTour, tourStepIndex]);

  const routeOverlay = useMemo<{
    points: RoutePoint[];
    activeStepIndex: number;
    accentColor: string;
    showStepBadges: boolean;
  }>(() => {
    if (activeTour) {
      const points: RoutePoint[] = [];
      let mappedActiveIdx = -1;
      activeTour.steps.forEach((step, idx) => {
        const place = getPlaceById(step.placeId);
        if (!place) return;
        if (idx === tourStepIndex) {
          mappedActiveIdx = points.length;
        }
        points.push({
          id: step.id,
          lng: place.lng,
          lat: place.lat,
          label: place.nameKo,
          stepNumber: idx + 1,
        });
      });
      return {
        points,
        activeStepIndex: mappedActiveIdx,
        accentColor: activeTour.accentColor,
        showStepBadges: true,
      };
    }

    if (compareOpen && compareFromPlace && compareToPlace) {
      return {
        points: [
          {
            id: `cmp-from-${compareFromPlace.id}`,
            lng: compareFromPlace.lng,
            lat: compareFromPlace.lat,
            label: compareFromPlace.nameKo,
            stepNumber: 1,
          },
          {
            id: `cmp-to-${compareToPlace.id}`,
            lng: compareToPlace.lng,
            lat: compareToPlace.lat,
            label: compareToPlace.nameKo,
            stepNumber: 2,
          },
        ],
        activeStepIndex: 1,
        accentColor: '#38bdf8',
        showStepBadges: false,
      };
    }

    return {
      points: [],
      activeStepIndex: -1,
      accentColor: '#f59e0b',
      showStepBadges: false,
    };
  }, [activeTour, tourStepIndex, compareOpen, compareFromPlace, compareToPlace]);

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

  const fitRouteBounds = useCallback(
    (fromPlace: BiblePlace, toPlace: BiblePlace) => {
      if (!mapInstance) return;
      const bounds = new maplibregl.LngLatBounds();
      bounds.extend([fromPlace.lng, fromPlace.lat]);
      bounds.extend([toPlace.lng, toPlace.lat]);

      const isMobile =
        typeof window !== 'undefined' && window.innerWidth < 768;
      mapInstance.fitBounds(bounds, {
        padding: isMobile
          ? { top: 76, bottom: 320, left: 36, right: 36 }
          : {
              top: 96,
              bottom: 340,
              left: sidebarOpen ? 372 : 96,
              right: 120,
            },
        pitch: 50,
        duration: 1400,
        maxZoom: 12.2,
      });
    },
    [mapInstance, sidebarOpen],
  );

  const applyTourStep = useCallback(
    (tour: StoryTour, index: number) => {
      if (index < 0 || index >= tour.steps.length) return;
      const step = tour.steps[index];
      const place = getPlaceById(step.placeId);

      setActiveTour(tour);
      setTourStepIndex(index);
      setCompareOpen(false);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setSidebarOpen(false);
      }

      if (step.atmosphere) {
        setAtmosphere(step.atmosphere);
      }

      if (place) {
        setSelectedPlaceId(place.id);
        setDetailOpen(true);
        syncPlaceParamInUrl(place.id);
        if (step.useEyeLevel && place.eyeLevelView) {
          setViewPerspective('eye-level');
          flyToCamera(place.eyeLevelView.camera);
        } else {
          setViewPerspective('aerial');
          flyToCamera(getAerialCamera(place));
        }
      }
    },
    [flyToCamera],
  );

  const handleStartTour = useCallback(
    (tour: StoryTour) => {
      applyTourStep(tour, 0);
    },
    [applyTourStep],
  );

  const handleExitTour = useCallback(() => {
    setActiveTour(null);
    setTourStepIndex(0);
  }, []);

  const handleTourPrev = useCallback(() => {
    if (!activeTour || tourStepIndex <= 0) return;
    applyTourStep(activeTour, tourStepIndex - 1);
  }, [activeTour, tourStepIndex, applyTourStep]);

  const handleTourNext = useCallback(() => {
    if (!activeTour || tourStepIndex >= activeTour.steps.length - 1) return;
    applyTourStep(activeTour, tourStepIndex + 1);
  }, [activeTour, tourStepIndex, applyTourStep]);

  const handleOpenComparePair = useCallback(
    (fromId: string, toId: string) => {
      setActiveTour(null);
      setCompareFromId(fromId);
      setCompareToId(toId);
      setCompareOpen(true);
      setTerrainRevision((prev) => prev + 1);

      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setSidebarOpen(false);
      }

      const fromPlace = getPlaceById(fromId);
      const toPlace = getPlaceById(toId);
      if (fromPlace && toPlace) {
        fitRouteBounds(fromPlace, toPlace);
      }
    },
    [fitRouteBounds],
  );

  const handleStartCompareFromPlace = useCallback(
    (placeId: string) => {
      const partnerId =
        placeId === DEFAULT_COMPARE_FROM
          ? DEFAULT_COMPARE_TO
          : DEFAULT_COMPARE_FROM;
      handleOpenComparePair(placeId, partnerId);
    },
    [handleOpenComparePair],
  );

  const handleChangeComparePair = useCallback(
    (nextFromId: string, nextToId: string) => {
      setCompareFromId(nextFromId);
      setCompareToId(nextToId);
      setTerrainRevision((prev) => prev + 1);
    },
    [],
  );

  const handleSwapCompare = useCallback(() => {
    setCompareFromId(compareToId);
    setCompareToId(compareFromId);
    setTerrainRevision((prev) => prev + 1);
  }, [compareFromId, compareToId]);

  const handleFitCompareRoute = useCallback(() => {
    if (compareFromPlace && compareToPlace) {
      fitRouteBounds(compareFromPlace, compareToPlace);
    }
  }, [compareFromPlace, compareToPlace, fitRouteBounds]);

  const handleSelectPlace = useCallback(
    (place: BiblePlace) => {
      setActiveTour(null);
      setCompareOpen(false);
      setSelectedPlaceId(place.id);
      setDetailOpen(true);
      setViewPerspective('aerial');
      syncPlaceParamInUrl(place.id);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setSidebarOpen(false);
      }
      flyToCamera(getAerialCamera(place));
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
    setViewPerspective('aerial');
    syncPlaceParamInUrl(null);
  }, []);

  const activeSceneConfig = useMemo(
    () => getSceneByPlaceId(activeScenePlaceId) ?? null,
    [activeScenePlaceId],
  );

  const handleEnter3DScene = useCallback(
    (placeId: string) => {
      if (!has3DScene(placeId)) return;
      if (mapInstance) {
        const c = mapInstance.getCenter();
        lastMapCameraRef.current = {
          center: [c.lng, c.lat],
          zoom: mapInstance.getZoom(),
          pitch: mapInstance.getPitch(),
          bearing: mapInstance.getBearing(),
        };
      }
      setAutoRotate(false);
      setMapInstance(null);
      setActiveScenePlaceId(placeId);
    },
    [mapInstance],
  );

  const handleExit3DScene = useCallback(() => {
    setActiveScenePlaceId(null);
  }, []);

  const handleTogglePerspective = useCallback(() => {
    const place = activeTour ? tourCurrentPlace : selectedPlace;
    if (!place?.eyeLevelView) return;

    if (viewPerspective === 'eye-level') {
      setViewPerspective('aerial');
      flyToCamera(getAerialCamera(place));
    } else {
      setViewPerspective('eye-level');
      flyToCamera(place.eyeLevelView.camera);
    }
  }, [activeTour, tourCurrentPlace, selectedPlace, viewPerspective, flyToCamera]);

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
        setActiveTour(null);
        setCompareOpen(false);
        setDetailOpen(false);
        setSelectedPlaceId(null);
        setViewPerspective('aerial');
        setSidebarTab('places');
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
    setSubtitleMode(true);
    setSidebarOpen(false);
    setFontScale('lg');
  }, [sidebarOpen]);

  const handleExitSermonMode = useCallback(() => {
    setSermonMode(false);
    setSubtitleMode(false);
    setAutoRotate(false);
    setFontScale('md');
    setAtmosphere('day');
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

  const handleToggleSubtitleMode = useCallback(() => {
    setSubtitleMode((prev) => {
      const next = !prev;
      if (next && selectedPlaceId) {
        setDetailOpen(true);
      }
      return next;
    });
  }, [selectedPlaceId]);

  const handleOpenDetailFromSubtitle = useCallback(() => {
    setSubtitleMode(false);
    setDetailOpen(true);
  }, []);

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
    setViewPerspective('aerial');
    flyToCamera(activeRegion.initialCamera);
  }, [activeRegion.initialCamera, flyToCamera]);

  const visibleTileError =
    tileError && tileError !== dismissedTileError ? tileError : null;
  const isPlannedRegion = activeRegion.status === 'planned';
  const effectiveFontScale: FontScale = sermonMode ? fontScale : 'md';

  // Mutually exclusive bottom-center overlay priority:
  // 1. hudHidden -> hide all UI, show subtle restore chip
  // 2. activeTour -> TourPlayerBar only
  // 3. compareOpen -> ElevationProfileDrawer only
  // 4. sermonMode && subtitleMode && selectedPlace && detailOpen -> CinematicSubtitleBar only
  // 5. Default -> Jerusalem CTA (when detail closed) or right PlaceDetailPanel
  const showTourPlayer = !hudHidden && activeTour !== null;
  const showCompareDrawer = !hudHidden && !showTourPlayer && compareOpen;
  const showSubtitleBar =
    !hudHidden &&
    !showTourPlayer &&
    !showCompareDrawer &&
    sermonMode &&
    subtitleMode &&
    Boolean(selectedPlace && detailOpen);
  const showDetailPanel =
    !hudHidden &&
    !showTourPlayer &&
    !showCompareDrawer &&
    !showSubtitleBar &&
    Boolean(selectedPlace && detailOpen);
  const showJerusalemCta =
    !hudHidden &&
    !showTourPlayer &&
    !showCompareDrawer &&
    !showSubtitleBar &&
    !showDetailPanel &&
    !isPlannedRegion &&
    Boolean(jerusalemPlace);
  const hasBottomOverlay = showTourPlayer || showCompareDrawer || showSubtitleBar;

  // Global keyboard shortcuts (skipped when inside Three.js 3D diorama)
  useEffect(() => {
    if (activeSceneConfig) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;

      // Priority Esc closing: modal -> hudHidden -> tour -> compare -> detail -> sermon mode
      if (event.key === 'Escape') {
        if (attributionOpen) {
          event.preventDefault();
          setAttributionOpen(false);
          return;
        }
        if (hudHidden) {
          event.preventDefault();
          setHudHidden(false);
          return;
        }
        if (activeTour) {
          event.preventDefault();
          handleExitTour();
          return;
        }
        if (compareOpen) {
          event.preventDefault();
          setCompareOpen(false);
          return;
        }
        if (showDetailPanel || showSubtitleBar) {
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

      if (event.key === 'h' || event.key === 'H') {
        event.preventDefault();
        setHudHidden((prev) => !prev);
        return;
      }

      if (event.key === 'v' || event.key === 'V') {
        const place = activeTour ? tourCurrentPlace : selectedPlace;
        if (place?.eyeLevelView && (activeTour || showDetailPanel || showSubtitleBar)) {
          event.preventDefault();
          handleTogglePerspective();
        }
        return;
      }

      // Active Story Tour navigation shortcuts
      if (activeTour) {
        if (
          event.key === 'PageDown' ||
          event.key === ' ' ||
          event.key === 'ArrowRight'
        ) {
          event.preventDefault();
          if (tourStepIndex < activeTour.steps.length - 1) {
            handleTourNext();
          }
          return;
        }
        if (event.key === 'PageUp' || event.key === 'ArrowLeft') {
          event.preventDefault();
          if (tourStepIndex > 0) {
            handleTourPrev();
          }
          return;
        }
      }

      if (event.key === '/') {
        event.preventDefault();
        setHudHidden(false);
        setSidebarOpen(true);
        setSidebarTab('places');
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

      if (
        (showDetailPanel || showSubtitleBar) &&
        event.key === 'ArrowLeft' &&
        adjacentPlaces.prevPlace
      ) {
        event.preventDefault();
        handleNavigateAdjacent(adjacentPlaces.prevPlace.id);
        return;
      }

      if (
        (showDetailPanel || showSubtitleBar) &&
        event.key === 'ArrowRight' &&
        adjacentPlaces.nextPlace
      ) {
        event.preventDefault();
        handleNavigateAdjacent(adjacentPlaces.nextPlace.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeSceneConfig,
    attributionOpen,
    hudHidden,
    activeTour,
    tourCurrentPlace,
    tourStepIndex,
    compareOpen,
    showDetailPanel,
    showSubtitleBar,
    sermonMode,
    selectedPlace,
    adjacentPlaces,
    handleExitTour,
    handleCloseDetail,
    handleExitSermonMode,
    handleTogglePerspective,
    handleTourNext,
    handleTourPrev,
    handleResetOverview,
    handleNavigateAdjacent,
  ]);

  const highlightedMarkerId = activeTour
    ? tourCurrentPlace?.id ?? null
    : showDetailPanel || showSubtitleBar
      ? selectedPlaceId
      : null;

  if (activeSceneConfig) {
    return (
      <main className="relative h-full w-full overflow-hidden bg-stone-950 font-sans text-stone-100">
        <ErrorBoundary
          key={activeSceneConfig.glbUrl}
          title="3D 현장 뷰어를 불러오지 못했습니다"
          description="로컬 미리보기 서버(npm run preview 또는 npm run dev)가 실행 중인지 확인하거나, 3D 지도로 돌아가 다시 시도해 주세요."
          resetLabel="지도로 돌아가기"
          onReset={handleExit3DScene}
        >
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-stone-950 text-sm text-amber-200">
                3D 현장 뷰어 준비 중...
              </div>
            }
          >
            <JerusalemSceneViewer
              scene={activeSceneConfig}
              atmosphere={atmosphere}
              onChangeAtmosphere={setAtmosphere}
              onExit={handleExit3DScene}
            />
          </Suspense>
        </ErrorBoundary>
      </main>
    );
  }

  return (
    <main className="relative h-full w-full overflow-hidden bg-stone-950 font-sans text-stone-100">
      <Map3DView
        initialCamera={lastMapCameraRef.current}
        targetCamera={targetCamera}
        basemap={basemap}
        atmosphere={atmosphere}
        exaggeration={exaggeration}
        hillshadeEnabled={hillshadeEnabled}
        autoRotate={autoRotate}
        onMapReady={handleMapReady}
        onCameraChange={handleCameraChange}
        onElevationSample={setLiveElevation}
        onTileError={handleTileError}
      >
        <RouteOverlayLayer
          map={mapInstance}
          points={routeOverlay.points}
          activeStepIndex={routeOverlay.activeStepIndex}
          accentColor={routeOverlay.accentColor}
          showStepBadges={routeOverlay.showStepBadges}
        />

        <PlaceMarkers
          map={mapInstance}
          places={filteredPlaces}
          selectedPlaceId={highlightedMarkerId}
          labelScale={effectiveFontScale}
          onSelectPlace={handleSelectPlace}
        />

        {/* HUD hidden mode: show ONLY subtle restore chip */}
        {hudHidden ? (
          <div className="pointer-events-auto absolute right-4 bottom-4 z-40">
            <button
              type="button"
              onClick={() => setHudHidden(false)}
              aria-label="UI 복원"
              className="flex cursor-pointer items-center gap-2 rounded-full border border-stone-600/60 bg-stone-950/72 px-3.5 py-2 text-xs font-semibold text-stone-200 shadow-xl backdrop-blur-md transition hover:border-amber-400/60 hover:bg-stone-950/90 hover:text-amber-200"
            >
              <Eye className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>UI 복원</span>
              <kbd className="rounded bg-stone-800/90 px-1.5 py-0.5 text-[10px] text-stone-300">
                H
              </kbd>
            </button>
          </div>
        ) : (
          <>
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
                    atmosphere={atmosphere}
                    hillshadeEnabled={hillshadeEnabled}
                    subtitleMode={subtitleMode}
                    isFullscreen={isFullscreen}
                    fullscreenSupported={fullscreenSupported}
                    onChangeFontScale={setFontScale}
                    onToggleAutoRotate={() => setAutoRotate((prev) => !prev)}
                    onChangeAtmosphere={setAtmosphere}
                    onToggleHillshade={() =>
                      setHillshadeEnabled((prev) => !prev)
                    }
                    onToggleSubtitleMode={handleToggleSubtitleMode}
                    onToggleFullscreen={handleToggleFullscreen}
                    onHideHud={() => setHudHidden(true)}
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
                  activeTab={sidebarTab}
                  onChangeTab={setSidebarTab}
                  tours={STORY_TOURS}
                  activeTourId={activeTour?.id ?? null}
                  onStartTour={handleStartTour}
                  compareOpen={compareOpen}
                  onOpenComparePair={handleOpenComparePair}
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
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-700/60 bg-stone-950/82 px-3 py-2 text-xs font-semibold text-stone-100 shadow-xl backdrop-blur-md transition hover:border-amber-400/50 hover:text-amber-200 sm:px-3.5"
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
                    className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/40 bg-stone-950/82 px-2.5 py-2 text-xs font-semibold text-amber-200 shadow-xl backdrop-blur-md transition hover:border-amber-300 hover:bg-amber-500/15 md:hidden"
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
                  title="강대상 프로젝터용 설교 모드 (큰 글씨 · 5종 분위기 · 자막 모드 · 전체화면)"
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-400/45 bg-stone-950/84 px-3.5 py-2 text-xs font-semibold text-amber-200 shadow-xl backdrop-blur-md transition hover:border-amber-300 hover:bg-stone-900"
                >
                  <Presentation className="h-4 w-4 text-amber-400" />
                  <span>설교 모드</span>
                </button>
              </div>
            )}

            {/* Priority 2: Active Story Tour Player */}
            {showTourPlayer && activeTour && (
              <div
                className={`pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 z-25 flex justify-center sm:right-4 sm:bottom-4 sm:left-4 md:right-[116px] ${
                  sidebarOpen ? 'md:left-[352px]' : 'md:left-4'
                }`}
              >
                <div className="w-full max-w-[820px]">
                  <TourPlayerBar
                    tour={activeTour}
                    stepIndex={tourStepIndex}
                    currentPlace={tourCurrentPlace}
                    prevPlace={tourPrevPlace}
                    viewPerspective={viewPerspective}
                    onTogglePerspective={handleTogglePerspective}
                    onPrev={handleTourPrev}
                    onNext={handleTourNext}
                    onExit={handleExitTour}
                  />
                </div>
              </div>
            )}

            {/* Priority 3: Elevation Profile & Walking Distance Drawer */}
            {showCompareDrawer && (
              <div
                className={`pointer-events-none absolute right-0 bottom-0 left-0 z-25 flex justify-center md:right-[116px] md:bottom-4 ${
                  sidebarOpen ? 'md:left-[352px]' : 'md:left-4'
                }`}
              >
                <div className="pointer-events-auto w-full max-w-[780px]">
                  <ElevationProfileDrawer
                    places={israelPlaces}
                    fromId={compareFromId}
                    toId={compareToId}
                    profile={terrainProfile}
                    onChangePair={handleChangeComparePair}
                    onSwap={handleSwapCompare}
                    onFitRoute={handleFitCompareRoute}
                    onClose={() => setCompareOpen(false)}
                  />
                </div>
              </div>
            )}

            {/* Priority 4: Cinematic Subtitle Bar (Sermon + Subtitle mode) */}
            {showSubtitleBar && selectedPlace && (
              <div
                className={`pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 z-25 flex justify-center sm:right-4 sm:bottom-4 sm:left-4 md:right-[116px] ${
                  sidebarOpen ? 'md:left-[352px]' : 'md:left-4'
                }`}
              >
                <div className="w-full max-w-[840px]">
                  <CinematicSubtitleBar
                    place={selectedPlace}
                    fontScale={effectiveFontScale}
                    viewPerspective={viewPerspective}
                    prevPlace={adjacentPlaces.prevPlace}
                    nextPlace={adjacentPlaces.nextPlace}
                    onTogglePerspective={handleTogglePerspective}
                    onOpenDetail={handleOpenDetailFromSubtitle}
                    has3DScene={has3DScene(selectedPlace.id)}
                    onEnter3DScene={handleEnter3DScene}
                    onNavigate={handleNavigateAdjacent}
                    onClose={handleCloseDetail}
                  />
                </div>
              </div>
            )}

            {/* Priority 5a: Highlighted quick-start button on unobstructed view */}
            {showJerusalemCta && jerusalemPlace && (
              <div className="pointer-events-auto absolute bottom-10 left-1/2 z-10 -translate-x-1/2 md:bottom-11">
                <button
                  type="button"
                  onClick={() => handleSelectPlace(jerusalemPlace)}
                  className="flex cursor-pointer items-center gap-2 rounded-full border border-amber-400/55 bg-stone-950/85 px-4 py-2 text-xs font-semibold text-amber-200 shadow-2xl backdrop-blur-md transition hover:scale-[1.03] hover:border-amber-300 hover:bg-stone-900"
                >
                  <MapPin className="h-3.5 w-3.5 text-amber-400" />
                  <span>예루살렘 3D로 보기</span>
                </button>
              </div>
            )}

            {/* Priority 5b: Right place detail panel (bottom sheet on mobile) */}
            {showDetailPanel && selectedPlace && (
              <div className="pointer-events-auto absolute right-0 bottom-0 left-0 z-20 h-[54vh] max-h-[500px] sm:right-3 sm:bottom-3 sm:left-3 md:top-4 md:right-4 md:bottom-4 md:left-auto md:h-auto md:max-h-none md:w-[356px] lg:w-[384px]">
                <PlaceDetailPanel
                  place={selectedPlace}
                  fontScale={effectiveFontScale}
                  viewPerspective={viewPerspective}
                  prevPlace={adjacentPlaces.prevPlace}
                  nextPlace={adjacentPlaces.nextPlace}
                  onNavigate={handleNavigateAdjacent}
                  onClose={handleCloseDetail}
                  onFocusPlace={handleSelectPlace}
                  onTogglePerspective={handleTogglePerspective}
                  onStartCompare={handleStartCompareFromPlace}
                  has3DScene={has3DScene(selectedPlace.id)}
                  onEnter3DScene={handleEnter3DScene}
                  headerAction={
                    <button
                      type="button"
                      onClick={() => void handleCopyPlaceLink()}
                      aria-label="장소 공유 링크 복사"
                      title="장소 링크 복사 (?place=...)"
                      className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-amber-300 ${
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

            {/* Floating map controls (auto-shifts left when desktop detail panel is open, moves top on mobile when bottom sheet active) */}
            <div
              className={`pointer-events-auto absolute z-20 transition-all duration-200 ${
                showDetailPanel
                  ? `${
                      sermonMode || isPlannedRegion || visibleTileError
                        ? 'top-[62px] right-3 md:top-auto'
                        : 'top-3 right-3 md:top-auto'
                    } md:right-[384px] md:bottom-4 lg:right-[412px]`
                  : hasBottomOverlay
                    ? `${
                        sermonMode || isPlannedRegion || visibleTileError
                          ? 'top-[62px] right-3 md:top-auto'
                          : 'top-3 right-3 md:top-auto'
                      } md:right-4 md:bottom-4`
                    : 'right-3 bottom-4 sm:right-4'
              }`}
            >
              <MapControls
                bearing={bearing}
                basemap={basemap}
                exaggeration={exaggeration}
                liveElevation={liveElevation}
                hillshadeEnabled={hillshadeEnabled}
                onToggleHillshade={() => setHillshadeEnabled((prev) => !prev)}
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
                    title={
                      sermonMode
                        ? '설교 모드 종료 (Esc)'
                        : '설교 프레젠테이션 모드'
                    }
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center transition focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-amber-300 md:h-9 md:w-9 ${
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

            {/* Compact bottom attribution pill (hidden when bottom-center overlay occupies space on smaller widths) */}
            {!hasBottomOverlay && (
              <button
                type="button"
                onClick={() => setAttributionOpen(true)}
                className={`pointer-events-auto absolute bottom-2.5 z-10 hidden cursor-pointer items-center gap-1.5 rounded-full border border-stone-700/50 bg-stone-950/65 px-2.5 py-1 text-[10px] whitespace-nowrap text-stone-300/85 backdrop-blur-md transition hover:border-amber-400/40 hover:text-amber-200 ${
                  sidebarOpen ? 'left-[352px] lg:inline-flex' : 'left-4 sm:inline-flex'
                }`}
              >
                <Compass className="h-3 w-3 text-amber-400/80" />
                <span>Esri · EOX · AWS Terrarium · OpenBible.info</span>
              </button>
            )}
          </>
        )}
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
