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
  Presentation,
  Search,
  X,
} from 'lucide-react';
import { AttributionModal } from './components/common/AttributionModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import {
  BordersOverlayLayer,
  type BorderEra,
} from './components/map/BordersOverlayLayer';
import {
  GeographyOverlayLayer,
  type GeographyFeatureInfo,
} from './components/map/GeographyOverlayLayer';
import {
  Map3DView,
  type MapTargetCamera,
} from './components/map/Map3DView';
import {
  FirstPersonMinimap,
  type FirstPersonMinimapHandle,
} from './components/map/FirstPersonMinimap';
import {
  computeFirstPersonCameraCenter,
  computeFirstPersonZoom,
  computeSlopeReactivePitch,
  lerpAngleDeg,
  offsetLngLat,
  samplePathElevationProfile,
  type JourneyViewMode,
  type LegElevationSample,
  type LngLat,
  type TravelSpeed,
} from './utils/routePathing';
import {
  ATMOSPHERE_IDS,
  DEFAULT_TERRAIN_EXAGGERATION,
} from './components/map/mapStyle';
import { PlaceMarkers, type LabelMode } from './components/map/PlaceMarkers';
import {
  RouteOverlayLayer,
  getFocusLegIndices,
  type HoverAnchor,
  type LegPathsPayload,
  type RoutePoint,
  type TravelerFrame,
} from './components/map/RouteOverlayLayer';
import { CinematicSubtitleBar } from './components/panel/CinematicSubtitleBar';
import { CustomJourneyBuilder } from './components/panel/CustomJourneyBuilder';
import { ElevationProfileDrawer } from './components/panel/ElevationProfileDrawer';
import { FeatureInfoCard } from './components/panel/FeatureInfoCard';
import { MapControls } from './components/panel/MapControls';
import { PlaceDetailPanel } from './components/panel/PlaceDetailPanel';
import { RegionSwitcher } from './components/panel/RegionSwitcher';
import {
  SearchSidebar,
  type SidebarTab,
} from './components/panel/SearchSidebar';
import { SermonToolbar } from './components/panel/SermonToolbar';
import {
  TourPlayerBar,
  type LiveTelemetryDomHandle,
} from './components/panel/TourPlayerBar';
import {
  ALL_PLACES,
  getAdjacentPlaceIds,
  getPlaceById,
  getPlacesByRegion,
} from './data/places';
import { ALL_REGIONS_CAMERA, DEFAULT_REGION_ID, REGIONS, getRegionById } from './data/regions';
import { getManifestEntry, hasManifest3DScene } from './components/scene/sceneManifest';
import { getSceneLoader } from './components/scene/registry';
import { STORY_TOURS, getTourById } from './data/tours';
import { useFilteredPlaces } from './hooks/useFilteredPlaces';
import { useFullscreen } from './hooks/useFullscreen';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import type {
  AtmospherePreset,
  BasemapId,
  BiblePlace,
  CameraView,
  ElevationPoint,
  FilterState,
  FontScale,
  RegionId,
  StoryTour,
  ViewPerspective,
} from './types/bibleMap';
import { copyTextSafely } from './utils/clipboard';
import {
  MAX_CUSTOM_STOPS,
  decodeCustomJourney,
  deleteCustomJourney,
  draftToStoryTour,
  loadSavedCustomJourneys,
  saveCustomJourney,
  type CustomJourneyDraft,
} from './utils/customJourney';
import { captureMapSlidePng } from './utils/slideCapture';
import { sampleTerrainProfile } from './utils/terrainProfile';
import {
  buildPlaceShareUrl,
  parseRouteFromLocation,
  syncPlaceParamInUrl,
  syncRouteInUrl,
} from './utils/urlParams';

const VALID_PLACE_IDS = new Set(ALL_PLACES.map((place) => place.id));
const VALID_TOUR_IDS = new Set([
  ...STORY_TOURS.map((tour) => tour.id),
  'paul-missionary-journeys',
]);
const DEFAULT_COMPARE_FROM = 'jerusalem';
const DEFAULT_COMPARE_TO = 'jericho';

function getInitialDeepLink(): {
  place: BiblePlace | null;
  tour: StoryTour | null;
} {
  if (typeof window === 'undefined') return { place: null, tour: null };
  const route = parseRouteFromLocation(
    window.location.pathname,
    window.location.search,
    VALID_PLACE_IDS,
    VALID_TOUR_IDS,
  );
  if (route.customParam) {
    const customTour = decodeCustomJourney(
      route.customParam,
      VALID_PLACE_IDS,
      getPlaceById,
    );
    if (customTour) {
      const firstPlace = getPlaceById(customTour.steps[0]?.placeId) ?? null;
      return { place: firstPlace, tour: customTour };
    }
  }
  if (route.tourId) {
    const tour = getTourById(route.tourId) ?? null;
    if (tour) {
      const firstPlace = getPlaceById(tour.steps[0]?.placeId) ?? null;
      return { place: firstPlace, tour };
    }
  }
  const place = route.placeId ? (getPlaceById(route.placeId) ?? null) : null;
  return { place, tour: null };
}

function getInitialSidebarOpen(_hasDeepLink: boolean): boolean {
  return false;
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

type ActiveOverlayState =
  | { kind: 'none' }
  | { kind: 'journey'; tour: StoryTour; stepIndex: number }
  | { kind: 'elevation'; fromId: string; toId: string }
  | { kind: 'builder' };

function BibleMapApp() {
  const initialStateRef = useRef<{
    place: BiblePlace | null;
    tour: StoryTour | null;
    camera: CameraView;
    sidebarOpen: boolean;
  } | null>(null);

  if (initialStateRef.current === null) {
    const deepLink = getInitialDeepLink();
    const defaultRegion = getRegionById(DEFAULT_REGION_ID) ?? REGIONS[0];
    const initialCamera: CameraView = deepLink.place
      ? getAerialCamera(deepLink.place)
      : defaultRegion.initialCamera;

    initialStateRef.current = {
      place: deepLink.place,
      tour: deepLink.tour,
      camera: initialCamera,
      sidebarOpen: getInitialSidebarOpen(Boolean(deepLink.place || deepLink.tour)),
    };
  }

  const initialPlace = initialStateRef.current.place;
  const initialTour = initialStateRef.current.tour;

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
  const [basemap, setBasemap] = useState<BasemapId>('antique-relief');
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
  const [attributionOpen, setAttributionOpen] = useState(false);
  const { fullscreenSupported, isFullscreen, toggleFullscreen: handleToggleFullscreen } =
    useFullscreen();
  const { canInstall, isStandalone, promptInstall } = useInstallPrompt();
  const mainContainerRef = useRef<HTMLElement | null>(null);
  const mapMoveEndTimerRef = useRef<number | null>(null);
  const lastSlopeSampleRef = useRef<{ at: number; slopePct: number }>({ at: 0, slopePct: 0 });
  const [tileError, setTileError] = useState<string | null>(null);
  const [dismissedTileError, setDismissedTileError] = useState<string | null>(
    null,
  );
  const [linkCopied, setLinkCopied] = useState(false);

  // Unified mutually exclusive overlay state
  const [activeOverlay, setActiveOverlay] = useState<ActiveOverlayState>(() =>
    initialTour
      ? { kind: 'journey', tour: initialTour, stepIndex: 0 }
      : { kind: 'none' },
  );
  const activeTour = activeOverlay.kind === 'journey' ? activeOverlay.tour : null;
  const tourStepIndex = activeOverlay.kind === 'journey' ? activeOverlay.stepIndex : 0;
  const compareOpen = activeOverlay.kind === 'elevation';
  const builderOpen = activeOverlay.kind === 'builder';
  const compareFromId =
    activeOverlay.kind === 'elevation' ? activeOverlay.fromId : DEFAULT_COMPARE_FROM;
  const compareToId =
    activeOverlay.kind === 'elevation' ? activeOverlay.toId : DEFAULT_COMPARE_TO;
  const [terrainRevision, setTerrainRevision] = useState(0);
  const [capturingSlide, setCapturingSlide] = useState(false);

  // Custom no-DB sermon journey builder state (Phase 4)
  const [savedCustomJourneys, setSavedCustomJourneys] = useState<CustomJourneyDraft[]>(
    () => loadSavedCustomJourneys(),
  );
  const [builderDraft, setBuilderDraft] = useState<CustomJourneyDraft>({
    id: `custom-${Date.now()}`,
    title: '나만의 설교 동선',
    stops: [],
  });

  // Layer & border controls (Phase 1)
  const [labelMode, setLabelMode] = useState<LabelMode>('ko');
  const [showModernBorders, setShowModernBorders] = useState(false);
  const [pastPresentCompare, setPastPresentCompare] = useState(false);
  const prevModernBordersRef = useRef<boolean | null>(null);
  const [borderEra, setBorderEra] = useState<BorderEra>('none');
  const [borderError, setBorderError] = useState<string | null>(null);
  const [showLandforms, setShowLandforms] = useState(false);
  const [showWaterways, setShowWaterways] = useState(false);
  const [showAncientRoads, setShowAncientRoads] = useState(false);
  const [roadEraFilter, setRoadEraFilter] = useState<'all' | 'old-testament' | 'new-testament'>('all');
  const [selectedFeature, setSelectedFeature] = useState<GeographyFeatureInfo | null>(null);
  const hoverMarkerRef = useRef<maplibregl.Marker | null>(null);

  const preTourStateRef = useRef<{
    atmosphere: AtmospherePreset;
    exaggeration: number;
  } | null>(null);

  // M28.5/M28.6 3-Mode Journey Viewpoints, 2D Atlas Mode, Minimap & Live Terrain Telemetry
  const [journeyViewMode, setJourneyViewMode] = useState<JourneyViewMode>('focus');
  const [tourTransitionDir, setTourTransitionDir] = useState<'forward' | 'reverse'>('forward');
  const [tourInspectOpen, setTourInspectOpen] = useState(false);
  const [is2DMode, setIs2DMode] = useState(false);
  const [travelSpeed, setTravelSpeed] = useState<TravelSpeed>(1);
  const [travelPaused, setTravelPaused] = useState(false);
  const [replaySeq, setReplaySeq] = useState(0);
  const [legPaths, setLegPaths] = useState<LegPathsPayload>({
    legs: [],
    allCoords: [],
    focusLegIndex: -1,
  });
  const [minimapAnchor, setMinimapAnchor] = useState<HoverAnchor | null>(null);
  const journeyViewModeRef = useRef<JourneyViewMode>(journeyViewMode);
  const is2DModeRef = useRef(is2DMode);
  const mapInstanceRef = useRef<MapLibreMap | null>(null);
  const userDetachedCameraRef = useRef(false);
  const hoverAnchorRef = useRef<HoverAnchor | null>(null);
  const prevTourStepRef = useRef<{ tourId: string; stepIndex: number } | null>(null);
  const deepLinkTourFramedRef = useRef(false);
  const resumeTourOnMapReadyRef = useRef(false);
  const pre2DStateRef = useRef<{ basemap: BasemapId; pitch: number; bearing: number } | null>(null);
  const preFirstPersonExagRef = useRef<number | null>(null);
  const liveTelemetryRef = useRef<LiveTelemetryDomHandle | null>(null);
  const minimapRef = useRef<FirstPersonMinimapHandle | null>(null);
  const lastTelemetryEmitAtRef = useRef(0);

  journeyViewModeRef.current = journeyViewMode;
  is2DModeRef.current = is2DMode;
  mapInstanceRef.current = mapInstance;

  // 1-context WebGL switch: active 3D diorama scene (loaded lazily via manifest/registry)
  const [activeScenePlaceId, setActiveScenePlaceId] = useState<string | null>(null);
  const [sceneRetryKey, setSceneRetryKey] = useState(0);
  const lastMapCameraRef = useRef<CameraView>(initialStateRef.current.camera);

  const activeRegion = useMemo(
    () => (filter.region === 'all' ? null : (getRegionById(filter.region) ?? REGIONS[0])),
    [filter.region],
  );
  const activeRegionCamera = activeRegion?.initialCamera ?? ALL_REGIONS_CAMERA;
  const regionCounts = useMemo<Record<'all' | RegionId, number>>(
    () => ({
      all: ALL_PLACES.length,
      'israel-core': getPlacesByRegion('israel-core').length,
      'roman-empire': getPlacesByRegion('roman-empire').length,
      'exodus-mesopotamia': getPlacesByRegion('exodus-mesopotamia').length,
    }),
    [],
  );

  const [targetCamera, setTargetCamera] = useState<MapTargetCamera | null>(null);

  const flySeqRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const linkCopyTimerRef = useRef<number | null>(null);
  const sidebarBeforeSermonRef = useRef<boolean>(sidebarOpen);

  useEffect(() => {
    if (!mapInstance) {
      mainContainerRef.current?.removeAttribute('data-map-interacting');
      return;
    }
    const handleMoveStart = () => {
      if (mapMoveEndTimerRef.current !== null) {
        window.clearTimeout(mapMoveEndTimerRef.current);
        mapMoveEndTimerRef.current = null;
      }
      mainContainerRef.current?.setAttribute('data-map-interacting', 'true');
    };
    const handleMoveEnd = () => {
      if (mapMoveEndTimerRef.current !== null) {
        window.clearTimeout(mapMoveEndTimerRef.current);
      }
      mapMoveEndTimerRef.current = window.setTimeout(() => {
        mapMoveEndTimerRef.current = null;
        mainContainerRef.current?.removeAttribute('data-map-interacting');
      }, 180);
    };
    mapInstance.on('movestart', handleMoveStart);
    mapInstance.on('moveend', handleMoveEnd);
    return () => {
      mapInstance.off('movestart', handleMoveStart);
      mapInstance.off('moveend', handleMoveEnd);
      mainContainerRef.current?.removeAttribute('data-map-interacting');
      if (mapMoveEndTimerRef.current !== null) {
        window.clearTimeout(mapMoveEndTimerRef.current);
        mapMoveEndTimerRef.current = null;
      }
    };
  }, [mapInstance]);

  useEffect(() => {
    return () => {
      if (linkCopyTimerRef.current !== null) {
        window.clearTimeout(linkCopyTimerRef.current);
      }
    };
  }, []);

  // Re-sample live DEM elevation profile on map moveend while drawer is open
  useEffect(() => {
    if (!mapInstance || !compareOpen) {
      if (hoverMarkerRef.current) {
        hoverMarkerRef.current.remove();
        hoverMarkerRef.current = null;
      }
      return;
    }
    const handleMoveEnd = () => {
      setTerrainRevision((prev) => prev + 1);
    };
    mapInstance.on('moveend', handleMoveEnd);
    return () => {
      mapInstance.off('moveend', handleMoveEnd);
      if (hoverMarkerRef.current) {
        hoverMarkerRef.current.remove();
        hoverMarkerRef.current = null;
      }
    };
  }, [mapInstance, compareOpen]);

  const handleElevationHoverPoint = useCallback(
    (point: ElevationPoint | null) => {
      if (!mapInstance || !point) {
        if (hoverMarkerRef.current) {
          hoverMarkerRef.current.remove();
          hoverMarkerRef.current = null;
        }
        return;
      }
      if (!hoverMarkerRef.current) {
        const el = document.createElement('div');
        el.style.width = '14px';
        el.style.height = '14px';
        el.style.borderRadius = '9999px';
        el.style.backgroundColor = '#f0d095';
        el.style.border = '2.5px solid #141418';
        el.style.boxShadow = '0 0 0 4px rgba(240, 208, 149, 0.35), 0 4px 12px rgba(0,0,0,0.5)';
        el.style.pointerEvents = 'none';
        hoverMarkerRef.current = new maplibregl.Marker({
          element: el,
          anchor: 'center',
        })
          .setLngLat([point.lng, point.lat])
          .addTo(mapInstance);
      } else {
        hoverMarkerRef.current.setLngLat([point.lng, point.lat]);
      }
    },
    [mapInstance],
  );

  const handleTogglePastPresent = useCallback(() => {
    setPastPresentCompare((prev) => {
      const next = !prev;
      if (next) {
        prevModernBordersRef.current = showModernBorders;
        setShowModernBorders(true);
      } else if (prevModernBordersRef.current !== null) {
        setShowModernBorders(prevModernBordersRef.current);
        prevModernBordersRef.current = null;
      }
      return next;
    });
  }, [showModernBorders]);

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

  // Ensure all stops in an active journey always render pins regardless of region filter.
  const markerPlaces = useMemo(() => {
    if (!activeTour) return filteredPlaces;
    const seen = new Set(filteredPlaces.map((p) => p.id));
    const merged = [...filteredPlaces];
    for (const step of activeTour.steps) {
      if (seen.has(step.placeId)) continue;
      const place = getPlaceById(step.placeId);
      if (place) {
        seen.add(place.id);
        merged.push(place);
      }
    }
    return merged;
  }, [activeTour, filteredPlaces]);

  const selectedPlace = useMemo(
    () => getPlaceById(selectedPlaceId) ?? null,
    [selectedPlaceId],
  );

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

  const journeyPlaceIds = useMemo(() => {
    if (!activeTour) return null;
    return new Set(activeTour.steps.map((s) => s.placeId));
  }, [activeTour]);

  const activeFocusLegPair = useMemo<[BiblePlace, BiblePlace] | null>(() => {
    if (!activeTour) return null;
    const validPlaces: BiblePlace[] = [];
    let mappedActiveIdx = -1;
    activeTour.steps.forEach((step, idx) => {
      const place = getPlaceById(step.placeId);
      if (!place) return;
      if (idx === tourStepIndex) mappedActiveIdx = validPlaces.length;
      validPlaces.push(place);
    });
    const legIdx = getFocusLegIndices(validPlaces.length, mappedActiveIdx, tourTransitionDir);
    if (!legIdx) return null;
    return [validPlaces[legIdx[0]], validPlaces[legIdx[1]]];
  }, [activeTour, tourStepIndex, tourTransitionDir]);

  const visibleJourneyPlaceIds = useMemo(() => {
    if (!activeTour) return null;
    if (journeyViewMode === 'focus') {
      if (activeFocusLegPair) {
        return new Set([activeFocusLegPair[0].id, activeFocusLegPair[1].id]);
      }
      const single = tourCurrentPlace?.id;
      return single ? new Set([single]) : null;
    }
    if (journeyViewMode === 'first-person') {
      return journeyPlaceIds;
    }
    return null;
  }, [activeTour, journeyViewMode, activeFocusLegPair, tourCurrentPlace, journeyPlaceIds]);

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
          travelMode: step.travelMode,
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

  const FIRST_PERSON_BASE_PITCH = 64;
  const ZERO_PADDING = useMemo(() => ({ top: 0, bottom: 0, left: 0, right: 0 }), []);

  const setMapProjectionSafe = useCallback((type: 'globe' | 'mercator') => {
    const map = mapInstanceRef.current;
    if (!map) return;
    try {
      if (map.getStyle() && typeof map.setProjection === 'function') {
        map.setProjection({ type });
      }
    } catch {
      // Ignore disposed or unsupported map state
    }
  }, []);

  // Switch to mercator in 1st-person mode (eliminates MapLibre v5 globe+terrain black horizon band) & 2D mode
  useEffect(() => {
    if (!mapInstance) return;
    const desired: 'globe' | 'mercator' =
      is2DMode || (activeTour && journeyViewMode === 'first-person') ? 'mercator' : 'globe';
    setMapProjectionSafe(desired);
  }, [mapInstance, activeTour, journeyViewMode, is2DMode, setMapProjectionSafe]);

  // Boost terrain exaggeration >= 2.2x during 1st-person flight so valleys & climbs read dramatically
  useEffect(() => {
    const inFirstPerson = Boolean(activeTour) && journeyViewMode === 'first-person' && !is2DMode;
    if (inFirstPerson) {
      setExaggeration((cur) => {
        if (preFirstPersonExagRef.current === null) {
          preFirstPersonExagRef.current = cur;
        }
        return cur < 2.2 ? 2.2 : cur;
      });
    } else if (preFirstPersonExagRef.current !== null) {
      const prev = preFirstPersonExagRef.current;
      preFirstPersonExagRef.current = null;
      setExaggeration(prev);
    }
  }, [activeTour, journeyViewMode, is2DMode]);

  const handleLegPathsChange = useCallback((payload: LegPathsPayload) => {
    setLegPaths(payload);
  }, []);

  const activeLegSamples = useMemo<{
    samples: LegElevationSample[];
    fromLabel: string;
    toLabel: string;
    legCoords: LngLat[];
    initialProgress: number;
  }>(() => {
    if (!activeTour || activeTour.steps.length < 2) {
      return { samples: [], fromLabel: '', toLabel: '', legCoords: [], initialProgress: 0 };
    }
    const legIdx = getFocusLegIndices(activeTour.steps.length, tourStepIndex, tourTransitionDir);
    if (!legIdx) {
      return { samples: [], fromLabel: '', toLabel: '', legCoords: [], initialProgress: 0 };
    }
    const fromPlace = getPlaceById(activeTour.steps[legIdx[0]]?.placeId);
    const toPlace = getPlaceById(activeTour.steps[legIdx[1]]?.placeId);
    if (!fromPlace || !toPlace) {
      return { samples: [], fromLabel: '', toLabel: '', legCoords: [], initialProgress: 0 };
    }
    const coords =
      legPaths.legs[legIdx[0]] && legPaths.legs[legIdx[0]].length >= 2
        ? legPaths.legs[legIdx[0]]
        : [
            [fromPlace.lng, fromPlace.lat] as LngLat,
            [toPlace.lng, toPlace.lat] as LngLat,
          ];
    const map = mapInstanceRef.current;
    const queryElev =
      map && typeof map.queryTerrainElevation === 'function'
        ? (lng: number, lat: number): number | null => {
            try {
              const raw = map.queryTerrainElevation([lng, lat]);
              if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
              const div = map.getTerrain?.()?.exaggeration ?? Math.max(1, exaggeration);
              return div > 0 ? raw / div : raw;
            } catch {
              return null;
            }
          }
        : undefined;
    const samples = samplePathElevationProfile(
      coords,
      fromPlace.elevationMeters,
      toPlace.elevationMeters,
      queryElev,
      32,
    );
    return {
      samples,
      fromLabel: fromPlace.nameKo,
      toLabel: toPlace.nameKo,
      legCoords: coords,
      initialProgress: tourStepIndex > legIdx[0] ? 1 : 0,
    };
  }, [activeTour, tourStepIndex, tourTransitionDir, legPaths.legs, exaggeration]);

  const resetMapPadding = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    try {
      map.setPadding(ZERO_PADDING);
    } catch {
      // Ignore disposed map
    }
  }, [ZERO_PADDING]);

  const frameSatelliteOverview = useCallback(
    (tour: StoryTour) => {
      const map = mapInstanceRef.current;
      if (!map) return;
      const bounds = new maplibregl.LngLatBounds();
      let count = 0;
      for (const step of tour.steps) {
        const p = getPlaceById(step.placeId);
        if (!p) continue;
        bounds.extend([p.lng, p.lat]);
        count += 1;
      }
      if (count === 0) return;
      setMapProjectionSafe(is2DModeRef.current ? 'mercator' : 'globe');
      resetMapPadding();
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      if (count === 1) {
        const only = getPlaceById(tour.steps[0].placeId);
        if (only) flyToCamera(getAerialCamera(only));
        return;
      }
      map.fitBounds(bounds, {
        padding: isMobile
          ? { top: 76, bottom: 220, left: 32, right: 32 }
          : { top: 90, bottom: 220, left: sidebarOpen ? 340 : 84, right: 92 },
        pitch: is2DModeRef.current ? 0 : 32,
        bearing: 0,
        maxZoom: 9.8,
        duration: 850,
      });
    },
    [flyToCamera, resetMapPadding, setMapProjectionSafe, sidebarOpen],
  );

  const frameFocusLeg = useCallback(
    (placeA: BiblePlace, placeB: BiblePlace | null) => {
      const map = mapInstanceRef.current;
      if (!map) return;
      setMapProjectionSafe(is2DModeRef.current ? 'mercator' : 'globe');
      resetMapPadding();
      if (!placeB || placeA.id === placeB.id) {
        flyToCamera(getAerialCamera(placeA));
        return;
      }
      const bounds = new maplibregl.LngLatBounds();
      bounds.extend([placeA.lng, placeA.lat]);
      bounds.extend([placeB.lng, placeB.lat]);
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      map.fitBounds(bounds, {
        padding: isMobile
          ? { top: 84, bottom: 240, left: 42, right: 42 }
          : { top: 96, bottom: 240, left: sidebarOpen ? 340 : 96, right: 96 },
        pitch: is2DModeRef.current ? 0 : 48,
        bearing: 0,
        maxZoom: 11.4,
        duration: 750,
      });
    },
    [flyToCamera, resetMapPadding, setMapProjectionSafe, sidebarOpen],
  );

  const easeToFirstPersonAnchor = useCallback(
    (anchor: HoverAnchor) => {
      const map = mapInstanceRef.current;
      if (!map) return;
      setMapProjectionSafe('mercator');
      resetMapPadding();
      const targetZoom = computeFirstPersonZoom(anchor.legKm, anchor.isSea);
      const viewH = typeof window !== 'undefined' ? window.innerHeight : 800;
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      const lookAheadCenter = computeFirstPersonCameraCenter(
        anchor.point,
        anchor.bearingDeg,
        targetZoom,
        FIRST_PERSON_BASE_PITCH,
        viewH,
        isMobile,
      );
      map.easeTo({
        center: lookAheadCenter,
        zoom: targetZoom,
        pitch: FIRST_PERSON_BASE_PITCH,
        bearing: anchor.bearingDeg,
        padding: ZERO_PADDING,
        duration: 750,
        essential: true,
      });
    },
    [ZERO_PADDING, resetMapPadding, setMapProjectionSafe],
  );

  const handleHoverAnchorChange = useCallback((anchor: HoverAnchor | null) => {
    hoverAnchorRef.current = anchor;
    setMinimapAnchor(anchor);
  }, []);

  const handleTravelerFrame = useCallback(
    (frame: TravelerFrame) => {
      // Update live elevation/slope HUD & circular 2D minimap imperatively (0 React re-renders!)
      const now = performance.now();
      if (now - lastTelemetryEmitAtRef.current >= 32 || frame.progress === 0 || frame.progress >= 1) {
        lastTelemetryEmitAtRef.current = now;
        liveTelemetryRef.current?.update(frame.rawLegProgress);
      }
      minimapRef.current?.update(frame.point, frame.bearingDeg);

      if (journeyViewModeRef.current !== 'first-person' || is2DModeRef.current) return;
      if (userDetachedCameraRef.current) return;
      const map = mapInstanceRef.current;
      if (!map) return;

      const targetZoom = computeFirstPersonZoom(frame.legKm, frame.isSea);
      const curZoom = map.getZoom();
      const curPitch = map.getPitch();
      const curBearing = map.getBearing();
      const alpha = frame.dtSec > 0 ? 1 - Math.exp(-frame.dtSec * 6) : 0.35;

      const nextZoom = curZoom + (targetZoom - curZoom) * alpha;
      const nextBearing = lerpAngleDeg(curBearing, frame.bearingDeg, alpha);

      // Compute slope-reactive pitch from live DEM ahead of marker (sampled at 10Hz to avoid main-thread stalls)
      let slopePct = lastSlopeSampleRef.current.slopePct;
      if (frame.isSea) {
        slopePct = 0;
        lastSlopeSampleRef.current = { at: now, slopePct: 0 };
      } else if (
        (frame.progress === 0 || now - lastSlopeSampleRef.current.at >= 100) &&
        typeof map.queryTerrainElevation === 'function'
      ) {
        try {
          const exag = map.getTerrain?.()?.exaggeration ?? 1;
          const div = exag > 0 ? exag : 1;
          const aheadPt = offsetLngLat(frame.point, nextBearing, 1500);
          const eHere = map.queryTerrainElevation(frame.point);
          const eAhead = map.queryTerrainElevation(aheadPt);
          if (
            typeof eHere === 'number' &&
            Number.isFinite(eHere) &&
            typeof eAhead === 'number' &&
            Number.isFinite(eAhead)
          ) {
            slopePct = Math.max(-25, Math.min(25, ((eAhead - eHere) / div / 1500) * 100));
          } else {
            slopePct = 0;
          }
        } catch {
          slopePct = 0;
        }
        lastSlopeSampleRef.current = { at: now, slopePct };
      }
      const targetPitch = computeSlopeReactivePitch(slopePct, frame.isSea);
      const nextPitch = curPitch + (targetPitch - curPitch) * alpha;

      const viewH = typeof window !== 'undefined' ? window.innerHeight : 800;
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      const lookAheadCenter = computeFirstPersonCameraCenter(
        frame.point,
        nextBearing,
        nextZoom,
        nextPitch,
        viewH,
        isMobile,
      );

      map.jumpTo({
        center: lookAheadCenter,
        zoom: nextZoom,
        pitch: nextPitch,
        bearing: nextBearing,
        padding: ZERO_PADDING,
      });
    },
    [ZERO_PADDING],
  );

  const getTourFocusPair = useCallback(
    (tour: StoryTour, index: number, dir: 'forward' | 'reverse'): [BiblePlace, BiblePlace | null] | null => {
      const validPlaces: BiblePlace[] = [];
      let mappedActiveIdx = -1;
      tour.steps.forEach((s, idx) => {
        const p = getPlaceById(s.placeId);
        if (!p) return;
        if (idx === index) mappedActiveIdx = validPlaces.length;
        validPlaces.push(p);
      });
      if (validPlaces.length === 0 || mappedActiveIdx < 0) return null;
      const legIdx = getFocusLegIndices(validPlaces.length, mappedActiveIdx, dir);
      if (!legIdx) return [validPlaces[mappedActiveIdx], null];
      return [validPlaces[legIdx[0]], validPlaces[legIdx[1]]];
    },
    [],
  );

  const applyTourStep = useCallback(
    (tour: StoryTour, index: number) => {
      if (index < 0 || index >= tour.steps.length) return;
      const step = tour.steps[index];
      const place = getPlaceById(step.placeId);
      const prevTourInfo = prevTourStepRef.current;
      const isInitialEntry =
        prevTourInfo === null || prevTourInfo.tourId !== tour.id;
      const isReverseLeg =
        !isInitialEntry && prevTourInfo !== null && index === prevTourInfo.stepIndex - 1;
      const isForwardLeg =
        !isInitialEntry && prevTourInfo !== null && index === prevTourInfo.stepIndex + 1;
      const dir: 'forward' | 'reverse' = isReverseLeg ? 'reverse' : 'forward';
      prevTourStepRef.current = { tourId: tour.id, stepIndex: index };

      // New journey ALWAYS starts in 'focus' mode (user decision #1)
      const effectiveMode: JourneyViewMode = isInitialEntry
        ? 'focus'
        : journeyViewModeRef.current;
      if (isInitialEntry) {
        setJourneyViewMode('focus');
        journeyViewModeRef.current = 'focus';
        preTourStateRef.current = { atmosphere, exaggeration };
      }

      setTourTransitionDir(dir);
      setTourInspectOpen(false);
      setTravelPaused(false);
      userDetachedCameraRef.current = false;
      setActiveOverlay({ kind: 'journey', tour, stepIndex: index });
      if (typeof window !== 'undefined' && window.innerWidth < 1440) {
        setSidebarOpen(false);
      }

      if (step.atmosphere) {
        setAtmosphere(step.atmosphere);
      }
      if (typeof step.exaggeration === 'number' && Number.isFinite(step.exaggeration)) {
        setExaggeration(step.exaggeration);
      }

      if (place) {
        setSelectedPlaceId(place.id);
        setDetailOpen(true);
        if (!tour.id.startsWith('custom-')) {
          syncRouteInUrl({ tourId: tour.id });
        }
        setViewPerspective(step.useEyeLevel && place.eyeLevelView ? 'eye-level' : 'aerial');

        if (effectiveMode === 'satellite') {
          // Stay fixed in satellite overview on subsequent steps while marker glides
          if (isInitialEntry) {
            frameSatelliteOverview(tour);
          }
        } else if (effectiveMode === 'focus') {
          // Frame ONLY active A→B leg and KEEP it framed after arrival (user decision #2)
          const pair = getTourFocusPair(tour, index, dir);
          if (pair) {
            frameFocusLeg(pair[0], pair[1]);
          } else {
            flyToCamera(getAerialCamera(place));
          }
        } else if (effectiveMode === 'first-person') {
          // Adjacent forward/reverse legs are driven frame-by-frame by handleTravelerFrame!
          if (!isForwardLeg && !isReverseLeg) {
            const nextStep = tour.steps[index + 1];
            const nextPlace = nextStep ? getPlaceById(nextStep.placeId) : null;
            const prevStep = index > 0 ? tour.steps[index - 1] : null;
            const prevPlace = prevStep ? getPlaceById(prevStep.placeId) : null;
            const targetAnchor = hoverAnchorRef.current;
            if (targetAnchor && Math.hypot(targetAnchor.point[0] - place.lng, targetAnchor.point[1] - place.lat) < 0.01) {
              easeToFirstPersonAnchor(targetAnchor);
            } else {
              const refFrom: LngLat = nextPlace ? [place.lng, place.lat] : prevPlace ? [prevPlace.lng, prevPlace.lat] : [place.lng, place.lat];
              const refTo: LngLat = nextPlace ? [nextPlace.lng, nextPlace.lat] : [place.lng, place.lat];
              const dy = refTo[1] - refFrom[1];
              const dx = (refTo[0] - refFrom[0]) * Math.max(0.25, Math.cos((place.lat * Math.PI) / 180));
              const bearingDeg = Math.hypot(dx, dy) > 1e-6 ? (Math.atan2(dx, dy) * 180) / Math.PI : 0;
              easeToFirstPersonAnchor({
                point: [place.lng, place.lat],
                bearingDeg,
                legKm: 18,
                isSea: (nextPlace ? nextStep?.travelMode : step.travelMode) === 'sea',
              });
            }
          }
        }
      }
    },
    [
      atmosphere,
      easeToFirstPersonAnchor,
      exaggeration,
      flyToCamera,
      frameFocusLeg,
      frameSatelliteOverview,
      getTourFocusPair,
    ],
  );

  // Frame deep-linked initialTour in 'focus' A→B mode once mapInstance is ready
  useEffect(() => {
    if (!mapInstance || !initialTour || deepLinkTourFramedRef.current) return;
    if (!activeTour || activeTour.id !== initialTour.id) return;
    deepLinkTourFramedRef.current = true;
    prevTourStepRef.current = { tourId: initialTour.id, stepIndex: tourStepIndex };
    const pair = getTourFocusPair(initialTour, tourStepIndex, 'forward');
    if (pair) {
      frameFocusLeg(pair[0], pair[1]);
    }
  }, [mapInstance, initialTour, activeTour, tourStepIndex, getTourFocusPair, frameFocusLeg]);

  const handleChangeJourneyViewMode = useCallback(
    (nextMode: JourneyViewMode) => {
      setJourneyViewMode(nextMode);
      journeyViewModeRef.current = nextMode;
      userDetachedCameraRef.current = false;
      if (!activeTour) return;

      if (nextMode === 'satellite') {
        frameSatelliteOverview(activeTour);
      } else if (nextMode === 'focus') {
        const pair = getTourFocusPair(activeTour, tourStepIndex, tourTransitionDir);
        if (pair) {
          frameFocusLeg(pair[0], pair[1]);
        }
      } else if (nextMode === 'first-person') {
        // Automatically exit flat 2D atlas mode when entering 1st-person terrain flight
        if (is2DModeRef.current) {
          setIs2DMode(false);
          is2DModeRef.current = false;
        }
        if (hoverAnchorRef.current) {
          easeToFirstPersonAnchor(hoverAnchorRef.current);
        } else if (tourCurrentPlace) {
          easeToFirstPersonAnchor({
            point: [tourCurrentPlace.lng, tourCurrentPlace.lat],
            bearingDeg: 0,
            legKm: 18,
            isSea: false,
          });
        }
      }
    },
    [
      activeTour,
      easeToFirstPersonAnchor,
      frameFocusLeg,
      frameSatelliteOverview,
      getTourFocusPair,
      tourCurrentPlace,
      tourStepIndex,
      tourTransitionDir,
    ],
  );

  const handleToggle2DMode = useCallback(() => {
    const map = mapInstanceRef.current;
    if (!is2DModeRef.current) {
      pre2DStateRef.current = {
        basemap,
        pitch: map ? map.getPitch() : 52,
        bearing: map ? map.getBearing() : 0,
      };
      setIs2DMode(true);
      is2DModeRef.current = true;
      setMapProjectionSafe('mercator');
      resetMapPadding();
      if (map) {
        map.easeTo({
          pitch: 0,
          bearing: 0,
          duration: 550,
          essential: true,
        });
      }
    } else {
      const saved = pre2DStateRef.current;
      pre2DStateRef.current = null;
      setIs2DMode(false);
      is2DModeRef.current = false;
      if (!activeTour || journeyViewModeRef.current !== 'first-person') {
        setMapProjectionSafe('globe');
      }
      if (map) {
        map.easeTo({
          pitch: Math.max(42, saved?.pitch ?? 52),
          bearing: saved?.bearing ?? 0,
          duration: 600,
          essential: true,
        });
      }
    }
  }, [activeTour, basemap, resetMapPadding, setMapProjectionSafe]);

  const handleUserInteract = useCallback(() => {
    userDetachedCameraRef.current = true;
  }, []);

  const handleStartTour = useCallback(
    (tour: StoryTour) => {
      prevTourStepRef.current = null;
      deepLinkTourFramedRef.current = true;
      setJourneyViewMode('focus');
      journeyViewModeRef.current = 'focus';
      setTourTransitionDir('forward');
      setTourInspectOpen(false);
      applyTourStep(tour, 0);
    },
    [applyTourStep],
  );

  const handleExitTour = useCallback(() => {
    prevTourStepRef.current = null;
    hoverAnchorRef.current = null;
    setMinimapAnchor(null);
    setTourInspectOpen(false);
    userDetachedCameraRef.current = false;
    setTravelPaused(false);
    setTourTransitionDir('forward');
    if (!is2DModeRef.current) {
      setMapProjectionSafe('globe');
    }
    resetMapPadding();
    setActiveOverlay({ kind: 'none' });
    syncRouteInUrl({ placeId: selectedPlaceId });
    if (preTourStateRef.current) {
      setAtmosphere(preTourStateRef.current.atmosphere);
      setExaggeration(preTourStateRef.current.exaggeration);
      preTourStateRef.current = null;
    }
  }, [resetMapPadding, selectedPlaceId, setMapProjectionSafe]);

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
      setActiveOverlay({ kind: 'elevation', fromId, toId });
      setTerrainRevision((prev) => prev + 1);

      if (typeof window !== 'undefined' && window.innerWidth < 1440) {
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
      setActiveOverlay({ kind: 'elevation', fromId: nextFromId, toId: nextToId });
      setTerrainRevision((prev) => prev + 1);
    },
    [],
  );

  const handleSwapCompare = useCallback(() => {
    setActiveOverlay({ kind: 'elevation', fromId: compareToId, toId: compareFromId });
    setTerrainRevision((prev) => prev + 1);
  }, [compareFromId, compareToId]);

  const handleFitCompareRoute = useCallback(() => {
    if (compareFromPlace && compareToPlace) {
      fitRouteBounds(compareFromPlace, compareToPlace);
    }
  }, [compareFromPlace, compareToPlace, fitRouteBounds]);

  const handleApplyGeoPreset = useCallback(
    (preset: 'off' | 'ot-geo' | 'tribes-water' | 'nt-roads') => {
      setSelectedFeature(null);
      if (preset === 'off') {
        setShowLandforms(false);
        setShowWaterways(false);
        setShowAncientRoads(false);
        setBorderEra('none');
        setRoadEraFilter('all');
      } else if (preset === 'ot-geo') {
        setShowLandforms(true);
        setShowWaterways(true);
        setShowAncientRoads(true);
        setRoadEraFilter('old-testament');
        setBorderEra('none');
      } else if (preset === 'tribes-water') {
        setShowLandforms(false);
        setShowWaterways(true);
        setShowAncientRoads(false);
        setRoadEraFilter('old-testament');
        setBorderEra('twelve-tribes');
      } else if (preset === 'nt-roads') {
        setShowLandforms(false);
        setShowWaterways(false);
        setShowAncientRoads(true);
        setRoadEraFilter('new-testament');
        setBorderEra('roman-provinces');
      }
    },
    [],
  );

  const handleSelectGeoFeature = useCallback((info: GeographyFeatureInfo | null) => {
    setSelectedFeature(info);
    if (info) {
      setDetailOpen(false);
    }
  }, []);

  const handleSelectPlace = useCallback(
    (place: BiblePlace) => {
      setSelectedFeature(null);
      if (builderOpen) {
        setBuilderDraft((prev) => {
          if (prev.stops.length >= MAX_CUSTOM_STOPS) return prev;
          return {
            ...prev,
            stops: [
              ...prev.stops,
              { placeId: place.id, perspective: 'aerial', memo: '' },
            ],
          };
        });
        flyToCamera(getAerialCamera(place));
        return;
      }
      if (activeTour !== null) {
        // Preserve active journey so user can inspect a city & enter/exit 3D diorama without losing progress (#2)
        setSelectedPlaceId(place.id);
        setDetailOpen(true);
        setTourInspectOpen(true);
        setSidebarOpen(false);
        setViewPerspective('aerial');
        resetMapPadding();
        flyToCamera(getAerialCamera(place));
        return;
      }
      setActiveOverlay({ kind: 'none' });
      setTourInspectOpen(false);
      setSelectedPlaceId(place.id);
      setDetailOpen(true);
      setViewPerspective('aerial');
      syncPlaceParamInUrl(place.id);
      setSidebarOpen(false);
      flyToCamera(getAerialCamera(place));
    },
    [activeTour, builderOpen, flyToCamera, resetMapPadding],
  );

  const handleOpenBuilder = useCallback(() => {
    setBuilderDraft({
      id: `custom-${Date.now()}`,
      title: '나만의 설교 동선',
      stops: [],
    });
    setActiveOverlay({ kind: 'builder' });
    if (typeof window !== 'undefined' && window.innerWidth < 1440) {
      setSidebarOpen(false);
    }
  }, []);

  const handleSaveCustomDraft = useCallback((draft: CustomJourneyDraft) => {
    const next = saveCustomJourney(draft);
    setSavedCustomJourneys(next);
  }, []);

  const handlePlayCustomDraft = useCallback(
    (draft: CustomJourneyDraft) => {
      const tour = draftToStoryTour(draft, getPlaceById);
      applyTourStep(tour, 0);
    },
    [applyTourStep],
  );

  const handleDeleteCustomDraft = useCallback((id: string) => {
    setSavedCustomJourneys(deleteCustomJourney(id));
  }, []);

  const handleCaptureMapSlide = useCallback(async () => {
    if (!mapInstance) return;
    setCapturingSlide(true);
    try {
      const activePlace = activeTour ? tourCurrentPlace : selectedPlace;
      const featuredVerse = activeTour
        ? tourCurrentStep
          ? {
              ref: tourCurrentStep.verseRef,
              text: tourCurrentStep.verseSnippet,
            }
          : null
        : activePlace
          ? (() => {
              const v =
                activePlace.verses.find((item) => item.translation === 'KRV') ??
                activePlace.verses[0];
              return v ? { ref: v.reference, text: v.text } : null;
            })()
          : null;

      await captureMapSlidePng({
        map: mapInstance,
        title: activeTour ? activeTour.titleKo : activePlace?.nameKo,
        subtitle: activeTour
          ? tourCurrentStep?.titleKo
          : activePlace?.elevationNote ?? activePlace?.nameEn,
        verseRef: featuredVerse?.ref,
        verseText: featuredVerse?.text,
        places: filteredPlaces,
        selectedPlaceId: activePlace?.id ?? null,
        labelMode,
        routePoints: routeOverlay.points,
        activeStepIndex: routeOverlay.activeStepIndex,
        accentColor: routeOverlay.accentColor,
      });
    } finally {
      setCapturingSlide(false);
    }
  }, [
    mapInstance,
    activeTour,
    tourCurrentPlace,
    tourCurrentStep,
    selectedPlace,
    filteredPlaces,
    labelMode,
    routeOverlay,
  ]);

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
    setTourInspectOpen(false);
    setViewPerspective('aerial');
    if (!activeTour) {
      syncPlaceParamInUrl(null);
    }
  }, [activeTour]);

  const activeSceneConfig = useMemo(
    () => getManifestEntry(activeScenePlaceId) ?? null,
    [activeScenePlaceId],
  );

  const ActiveSceneComponent = useMemo(() => {
    void sceneRetryKey;
    const loader = getSceneLoader(activeScenePlaceId);
    return loader ? lazy(loader) : null;
  }, [activeScenePlaceId, sceneRetryKey]);

  const handleEnter3DScene = useCallback(
    (placeId: string) => {
      if (!hasManifest3DScene(placeId)) return;
      if (activeTour !== null) {
        // Remember active journey so returning from the 3D scene seamlessly restores step & mode (#2)
        resumeTourOnMapReadyRef.current = true;
      }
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
      setSceneRetryKey((k) => k + 1);
      setActiveScenePlaceId(placeId);
    },
    [activeTour, mapInstance],
  );

  const handleExit3DScene = useCallback(() => {
    setActiveScenePlaceId(null);
  }, []);

  // Restore exact active journey framing when returning from a 3D diorama scene (#2)
  useEffect(() => {
    if (!mapInstance || !resumeTourOnMapReadyRef.current || !activeTour) return;
    resumeTourOnMapReadyRef.current = false;
    prevTourStepRef.current = { tourId: activeTour.id, stepIndex: tourStepIndex };
    const mode = journeyViewModeRef.current;
    if (mode === 'satellite') {
      frameSatelliteOverview(activeTour);
    } else if (mode === 'focus') {
      const pair = getTourFocusPair(activeTour, tourStepIndex, tourTransitionDir);
      if (pair) frameFocusLeg(pair[0], pair[1]);
    } else if (mode === 'first-person') {
      if (hoverAnchorRef.current) {
        easeToFirstPersonAnchor(hoverAnchorRef.current);
      } else if (tourCurrentPlace) {
        easeToFirstPersonAnchor({
          point: [tourCurrentPlace.lng, tourCurrentPlace.lat],
          bearingDeg: 0,
          legKm: 18,
          isSea: false,
        });
      }
    }
  }, [
    mapInstance,
    activeTour,
    tourStepIndex,
    tourTransitionDir,
    tourCurrentPlace,
    easeToFirstPersonAnchor,
    frameFocusLeg,
    frameSatelliteOverview,
    getTourFocusPair,
  ]);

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
    (regionId: 'all' | RegionId) => {
      if (regionId === 'all') {
        setFilter({
          query: '',
          region: 'all',
          era: 'all',
          category: 'all',
        });
        flyToCamera(ALL_REGIONS_CAMERA);
        return;
      }

      const nextRegion = getRegionById(regionId);
      if (!nextRegion) return;

      setFilter({
        query: '',
        region: nextRegion.id,
        era: 'all',
        category: 'all',
      });

      if (nextRegion.status === 'planned') {
        setActiveOverlay({ kind: 'none' });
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
    flyToCamera(activeRegionCamera);
  }, [activeRegionCamera, flyToCamera]);

  const visibleTileError =
    tileError && tileError !== dismissedTileError ? tileError : null;
  const isPlannedRegion = activeRegion?.status === 'planned';
  const effectiveFontScale: FontScale = sermonMode ? fontScale : 'md';

  // Mutually exclusive bottom-center overlay priority:
  // 1. hudHidden -> hide all UI, show subtle restore chip
  // 2. activeTour -> TourPlayerBar only
  // 3. compareOpen -> ElevationProfileDrawer only
  // 4. sermonMode && subtitleMode && selectedPlace && detailOpen -> CinematicSubtitleBar only
  // 5. Default -> Jerusalem CTA (when detail closed) or right PlaceDetailPanel
  // Independent subtitle bar works BOTH for single places AND alongside compact TourPlayerBar
  const showTourPlayer = !hudHidden && activeTour !== null;
  const showCompareDrawer = !hudHidden && !showTourPlayer && compareOpen;
  const showBuilderDrawer = !hudHidden && !showTourPlayer && !showCompareDrawer && builderOpen;
  const showSubtitleBar =
    !hudHidden &&
    !showCompareDrawer &&
    !showBuilderDrawer &&
    sermonMode &&
    subtitleMode &&
    Boolean((showTourPlayer && tourCurrentPlace) || (selectedPlace && detailOpen));
  const showDetailPanel =
    !hudHidden &&
    !showCompareDrawer &&
    !showBuilderDrawer &&
    !showSubtitleBar &&
    Boolean(selectedPlace && detailOpen && (!showTourPlayer || tourInspectOpen));
  const showFirstPersonMinimap =
    showTourPlayer && Boolean(activeTour) && journeyViewMode === 'first-person' && !is2DMode;
  const hasBottomOverlay = showTourPlayer || showCompareDrawer || showBuilderDrawer || showSubtitleBar;
  const canFadeMapChrome =
    !sidebarOpen &&
    !showDetailPanel &&
    !hasBottomOverlay &&
    !attributionOpen;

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
        if (selectedFeature) {
          event.preventDefault();
          setSelectedFeature(null);
          return;
        }
        if (activeTour) {
          event.preventDefault();
          handleExitTour();
          return;
        }
        if (compareOpen) {
          event.preventDefault();
          setActiveOverlay({ kind: 'none' });
          return;
        }
        if (builderOpen) {
          event.preventDefault();
          setActiveOverlay({ kind: 'none' });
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

      const isActionableFocus =
        event.target instanceof HTMLButtonElement ||
        event.target instanceof HTMLAnchorElement;

      if (event.code === 'KeyH') {
        event.preventDefault();
        setHudHidden((prev) => !prev);
        return;
      }

      if (event.code === 'KeyF') {
        event.preventDefault();
        handleToggleFullscreen();
        return;
      }

      if (event.code === 'KeyC') {
        event.preventDefault();
        if (sermonMode) handleToggleSubtitleMode();
        return;
      }

      if (event.code === 'KeyV') {
        const place = activeTour ? tourCurrentPlace : selectedPlace;
        if (place?.eyeLevelView && (activeTour || showDetailPanel || showSubtitleBar)) {
          event.preventDefault();
          handleTogglePerspective();
        }
        return;
      }

      // Atmosphere presets 1-5 on the MapLibre view
      if (/^Digit[1-5]$/.test(event.code)) {
        const idx = Number(event.code.slice(5)) - 1;
        const preset = ATMOSPHERE_IDS[idx];
        if (preset) {
          event.preventDefault();
          setAtmosphere(preset);
          return;
        }
      }

      // Active Story Tour navigation shortcuts
      if (activeTour) {
        if (
          event.code === 'PageDown' ||
          (!isActionableFocus && event.code === 'Space') ||
          event.code === 'ArrowRight'
        ) {
          event.preventDefault();
          if (tourStepIndex < activeTour.steps.length - 1) {
            handleTourNext();
          }
          return;
        }
        if (event.code === 'PageUp' || event.code === 'ArrowLeft') {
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

      if (event.code === 'KeyR') {
        event.preventDefault();
        handleResetOverview();
        return;
      }

      if (
        (showDetailPanel || showSubtitleBar) &&
        (event.code === 'ArrowLeft' || event.code === 'PageUp') &&
        adjacentPlaces.prevPlace
      ) {
        event.preventDefault();
        handleNavigateAdjacent(adjacentPlaces.prevPlace.id);
        return;
      }

      if (
        (showDetailPanel || showSubtitleBar) &&
        (event.code === 'ArrowRight' || event.code === 'PageDown' || (!isActionableFocus && event.code === 'Space')) &&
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
    selectedFeature,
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
    handleToggleFullscreen,
    handleToggleSubtitleMode,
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

  if (activeSceneConfig && ActiveSceneComponent) {
    return (
      <main className="relative h-full w-full overflow-hidden bg-[#0c0c0f] font-sans text-[#f5f5f7]">
        <ErrorBoundary
          key={`${activeSceneConfig.placeId}-${sceneRetryKey}`}
          title="3D 현장 뷰어를 불러오지 못했습니다"
          description="네트워크 상태가 불안정하거나 새 버전이 반영되었을 수 있습니다. 페이지를 새로고침하거나 3D 지도로 돌아가 다시 시도해 주세요."
          resetLabel="지도로 돌아가기"
          onReset={handleExit3DScene}
        >
          <Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-[#0c0c0f] text-sm text-[#e5b869]">
                3D 현장 뷰어 준비 중...
              </div>
            }
          >
            <ActiveSceneComponent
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
    <main
      ref={mainContainerRef}
      data-chrome-fade-allowed={canFadeMapChrome ? 'true' : 'false'}
      className="relative h-full w-full overflow-hidden bg-[#0c0c0f] font-sans text-[#f5f5f7]"
    >
      <Map3DView
        initialCamera={lastMapCameraRef.current}
        targetCamera={targetCamera}
        basemap={basemap}
        atmosphere={atmosphere}
        exaggeration={exaggeration}
        hillshadeEnabled={hillshadeEnabled}
        journeyFocus={Boolean(activeTour) && journeyViewMode === 'focus'}
        is2DMode={is2DMode}
        autoRotate={autoRotate}
        onMapReady={handleMapReady}
        onTileError={handleTileError}
        onUserInteract={handleUserInteract}
      >
        <GeographyOverlayLayer
          map={mapInstance}
          showLandforms={showLandforms}
          showWaterways={showWaterways}
          showAncientRoads={showAncientRoads}
          roadEraFilter={roadEraFilter}
          visiblePlaces={markerPlaces}
          onSelectFeature={handleSelectGeoFeature}
          onError={setBorderError}
        />

        <BordersOverlayLayer
          map={mapInstance}
          borderEra={borderEra}
          showModernBorders={showModernBorders}
          onError={setBorderError}
        />

        <RouteOverlayLayer
          map={mapInstance}
          points={routeOverlay.points}
          activeStepIndex={routeOverlay.activeStepIndex}
          accentColor={routeOverlay.accentColor}
          showStepBadges={routeOverlay.showStepBadges}
          pauseAnimation={capturingSlide}
          journeyViewMode={activeTour ? journeyViewMode : 'satellite'}
          transitionDirection={tourTransitionDir}
          speedMultiplier={travelSpeed}
          isPaused={travelPaused}
          replaySeq={replaySeq}
          onTravelerFrame={handleTravelerFrame}
          onHoverAnchorChange={handleHoverAnchorChange}
          onLegPathsChange={handleLegPathsChange}
        />

        <PlaceMarkers
          map={mapInstance}
          places={markerPlaces}
          selectedPlaceId={highlightedMarkerId}
          labelScale={effectiveFontScale}
          labelMode={labelMode}
          journeyPlaceIds={visibleJourneyPlaceIds}
          journeyFocusMode={Boolean(activeTour) && journeyViewMode !== 'satellite'}
          onSelectPlace={handleSelectPlace}
        />

        {/* HUD hidden mode: show ONLY subtle restore chip */}
        {hudHidden ? (
          <div className="pointer-events-auto absolute right-4 bottom-4 z-40">
            <button
              type="button"
              onClick={() => setHudHidden(false)}
              aria-label="UI 복원"
              className="glass-island flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-[#f5f5f7] transition hover:bg-white/[0.14]"
            >
              <Eye className="h-3.5 w-3.5 text-[#e5b869]" aria-hidden="true" />
              <span>UI 복원</span>
              <kbd className="text-[10px] text-[#8e8e93]">H</kbd>
            </button>
          </div>
        ) : (
          <>
            {/* Top center stacked status bar: SermonToolbar, planned region banner, tile error */}
            {(sermonMode || isPlannedRegion || visibleTileError) && (
              <div
                className={`pointer-events-none absolute top-3 right-3 left-3 z-30 flex flex-col items-center gap-2 sm:top-4 ${
                  sidebarOpen || showDetailPanel
                    ? !sermonMode
                      ? 'sm:right-[112px] sm:left-[332px]'
                      : 'sm:right-4 sm:left-[332px]'
                    : !sermonMode
                      ? 'sm:right-[112px] sm:left-[268px]'
                      : 'sm:right-4 sm:left-[268px]'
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
                    onCaptureSlide={() => void handleCaptureMapSlide()}
                    onHideHud={() => setHudHidden(true)}
                    onExit={handleExitSermonMode}
                  />
                )}

                {isPlannedRegion && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="glass-island pointer-events-auto flex max-w-[min(620px,92vw)] flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 rounded-full px-4 py-2 text-center text-xs text-[#e5e5ea]"
                  >
                    <span className="inline-flex items-center gap-1.5 leading-snug">
                      <Globe2 className="h-4 w-4 shrink-0 text-[#e5b869]" />
                      <span>
                        신약 로마 전역 및 바울 전도여행 경로는 추후{' '}
                        <code className="rounded bg-white/[0.08] px-1 py-0.5 font-mono text-[11px] text-[#f0d095]">
                          roman-empire.ts
                        </code>{' '}
                        데이터 추가로 확장됩니다.
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={handleReturnToActiveRegion}
                      className="btn-primary-apple inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px]"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      이스라엘로 복귀
                    </button>
                  </div>
                )}

                {visibleTileError && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="glass-island pointer-events-auto flex max-w-[92vw] items-center gap-2 rounded-full px-4 py-2 text-xs text-[#f5f5f7]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#e5b869]" />
                    <span className="leading-snug">{visibleTileError}</span>
                    <button
                      type="button"
                      onClick={() => setDismissedTileError(visibleTileError)}
                      aria-label="알림 닫기"
                      className="ml-1 cursor-pointer rounded-full p-1 text-[#a1a1a6] transition hover:bg-white/[0.1] hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Left search sidebar (desktop floating card / mobile bottom sheet) OR compact Apple Maps search pill */}
            {sidebarOpen ? (
              <>
                <div
                  className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px] sm:hidden"
                  onClick={() => setSidebarOpen(false)}
                  aria-hidden="true"
                />
                <div className="pointer-events-auto fixed right-0 bottom-0 left-0 z-35 h-[74dvh] max-h-[74dvh] sm:absolute sm:top-4 sm:right-auto sm:bottom-4 sm:left-4 sm:z-20 sm:h-auto sm:max-h-none sm:w-[280px]">
                  <SearchSidebar
                    places={filteredPlaces}
                    totalCount={regionPlaces.length}
                    filter={filter}
                    selectedPlaceId={selectedPlaceId}
                    regionStatus={activeRegion?.status ?? 'active'}
                    regionPreviewNote={activeRegion?.previewNote}
                    activeTab={sidebarTab}
                    onChangeTab={setSidebarTab}
                    tours={STORY_TOURS}
                    activeTourId={activeTour?.id ?? null}
                    onStartTour={handleStartTour}
                    savedCustomJourneys={savedCustomJourneys}
                    onOpenBuilder={handleOpenBuilder}
                    onPlayCustomJourney={handlePlayCustomDraft}
                    onDeleteCustomJourney={handleDeleteCustomDraft}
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
                        regionCounts={regionCounts}
                        onSelectRegion={handleSelectRegion}
                      />
                    }
                  />
                </div>
              </>
            ) : (
              <div
                className={`chrome-fade-target pt-safe pointer-events-auto absolute left-3 z-20 flex items-center gap-2 sm:left-4 ${
                  sermonMode || isPlannedRegion || visibleTileError
                    ? 'top-[58px] md:top-4'
                    : 'top-3 sm:top-4'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setTourInspectOpen(false);
                    setDetailOpen(false);
                    setSidebarOpen(true);
                  }}
                  aria-label="성경 지명 및 여정 검색 열기"
                  className="glass-island touch-target-safe flex h-9 w-[204px] cursor-pointer items-center justify-between gap-2 rounded-full px-3.5 text-[12.5px] font-medium text-[#d1d1d6] transition hover:bg-white/[0.12] hover:text-white sm:w-[238px]"
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <Search className="h-3.5 w-3.5 shrink-0 text-[#e5b869]" />
                    <span className="truncate">성경 지명 · 여정</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-[10.5px] text-[#8e8e93] tabular-nums">
                    <span>{filteredPlaces.length}</span>
                    <kbd className="hidden rounded bg-white/[0.08] px-1 text-[9.5px] text-[#8e8e93] sm:inline">
                      /
                    </kbd>
                  </span>
                </button>
              </div>
            )}

            {/* Single top-right Sermon Mode trigger (permanently anchored — never jumps on city click!) */}
            {!sermonMode && (
              <div
                className="chrome-fade-target pt-safe pointer-events-auto absolute top-3 right-3 z-25 sm:top-4 sm:right-4"
              >
                <button
                  type="button"
                  onClick={handleToggleSermonMode}
                  aria-label="설교 모드 켜기"
                  title="설교 모드"
                  className="glass-island touch-target-safe flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-[#f5f5f7] transition hover:bg-white/[0.12]"
                >
                  <Presentation className="h-3.5 w-3.5 text-[#e5b869]" />
                  <span className="hidden sm:inline">설교</span>
                </button>
              </div>
            )}

            {borderError && (
              <div
                role="alert"
                className="glass-island pointer-events-auto absolute top-[62px] left-1/2 z-35 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-xs text-[#f0cdb6]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{borderError}</span>
                <button
                  type="button"
                  onClick={() => {
                    const prevEra = borderEra;
                    const prevModern = showModernBorders;
                    setBorderError(null);
                    setBorderEra('none');
                    setShowModernBorders(false);
                    window.requestAnimationFrame(() => {
                      setBorderEra(prevEra);
                      setShowModernBorders(prevModern);
                    });
                  }}
                  className="shrink-0 cursor-pointer rounded-full bg-white/[0.12] px-2.5 py-0.5 text-[10.5px] font-medium text-[#f0d095] hover:bg-white/[0.2]"
                >
                  재시도
                </button>
                <button
                  type="button"
                  onClick={() => setBorderError(null)}
                  aria-label="경계선 오류 닫기"
                  className="cursor-pointer rounded-full p-0.5 hover:bg-white/[0.12]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* 1st-Person North-Up Circular 2D Radar Minimap (0 extra WebGL contexts!) */}
            {showFirstPersonMinimap && activeTour && (
              <div className="pointer-events-none fixed bottom-[198px] left-3 z-25 sm:bottom-[184px] sm:left-4 lg:bottom-4">
                <FirstPersonMinimap
                  ref={minimapRef}
                  points={routeOverlay.points}
                  allSnappedCoords={legPaths.allCoords}
                  activeLegCoords={activeLegSamples.legCoords}
                  initialPoint={
                    minimapAnchor?.point ??
                    (tourCurrentPlace ? [tourCurrentPlace.lng, tourCurrentPlace.lat] : null)
                  }
                  initialBearingDeg={minimapAnchor?.bearingDeg ?? 0}
                  accentColor={activeTour.accentColor}
                />
              </div>
            )}

            {/* Priority 2: Active Story Tour Player (+ independent Subtitle Bar when active!) */}
            {showTourPlayer && activeTour && (
              <div
                className={`pointer-events-none absolute right-3 bottom-3 left-3 z-25 flex flex-col items-center gap-2 sm:right-[72px] sm:bottom-4 ${
                  showFirstPersonMinimap
                    ? 'sm:left-4 lg:left-[156px]'
                    : sidebarOpen || showDetailPanel
                      ? 'sm:left-[332px]'
                      : 'sm:left-4'
                }`}
              >
                <div className="w-full max-w-[780px]">
                  <TourPlayerBar
                    ref={liveTelemetryRef}
                    tour={activeTour}
                    stepIndex={tourStepIndex}
                    currentPlace={tourCurrentPlace}
                    prevPlace={tourPrevPlace}
                    viewPerspective={viewPerspective}
                    compact={showSubtitleBar}
                    journeyViewMode={journeyViewMode}
                    onChangeJourneyViewMode={handleChangeJourneyViewMode}
                    canReplay={tourTransitionDir === 'reverse' && activeTour.steps.length > 1}
                    has3DScene={Boolean(tourCurrentPlace && hasManifest3DScene(tourCurrentPlace.id))}
                    onEnter3DScene={
                      tourCurrentPlace ? () => handleEnter3DScene(tourCurrentPlace.id) : undefined
                    }
                    legElevationSamples={activeLegSamples.samples}
                    legFromLabel={activeLegSamples.fromLabel}
                    legToLabel={activeLegSamples.toLabel}
                    initialTelemetryProgress={activeLegSamples.initialProgress}
                    travelSpeed={travelSpeed}
                    onChangeTravelSpeed={setTravelSpeed}
                    travelPaused={travelPaused}
                    onToggleTravelPaused={() => setTravelPaused((v) => !v)}
                    onReplayLeg={() => {
                      userDetachedCameraRef.current = false;
                      setTravelPaused(false);
                      setReplaySeq((n) => n + 1);
                    }}
                    onTogglePerspective={handleTogglePerspective}
                    onPrev={handleTourPrev}
                    onNext={handleTourNext}
                    onExit={handleExitTour}
                  />
                </div>
                {showSubtitleBar && tourCurrentPlace && (
                  <div className="w-full max-w-[820px]">
                    <CinematicSubtitleBar
                      place={tourCurrentPlace}
                      fontScale={effectiveFontScale}
                      viewPerspective={viewPerspective}
                      prevPlace={null}
                      nextPlace={null}
                      onTogglePerspective={handleTogglePerspective}
                      onOpenDetail={handleOpenDetailFromSubtitle}
                      has3DScene={hasManifest3DScene(tourCurrentPlace.id)}
                      onEnter3DScene={handleEnter3DScene}
                      onNavigate={handleNavigateAdjacent}
                      onClose={() => setSubtitleMode(false)}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Priority 3: Elevation Profile & Walking Distance Drawer */}
            {showCompareDrawer && (
              <div
                className={`pointer-events-none absolute right-0 bottom-0 left-0 z-25 flex justify-center md:right-[84px] md:bottom-4 ${
                  sidebarOpen ? 'md:left-[332px]' : 'md:left-4'
                }`}
              >
                <div className="pointer-events-auto w-full max-w-[760px]">
                  <ElevationProfileDrawer
                    places={ALL_PLACES}
                    fromId={compareFromId}
                    toId={compareToId}
                    profile={terrainProfile}
                    onChangePair={handleChangeComparePair}
                    onSwap={handleSwapCompare}
                    onFitRoute={handleFitCompareRoute}
                    onHoverPoint={handleElevationHoverPoint}
                    onClose={() => setActiveOverlay({ kind: 'none' })}
                  />
                </div>
              </div>
            )}

            {/* Priority 3b: Custom Journey Builder (No-DB + QR) */}
            {showBuilderDrawer && (
              <div
                className={`pointer-events-none absolute right-0 bottom-0 left-0 z-25 flex justify-center md:right-[84px] md:bottom-4 ${
                  sidebarOpen ? 'md:left-[332px]' : 'md:left-4'
                }`}
              >
                <div className="pointer-events-auto w-full max-w-[760px]">
                  <CustomJourneyBuilder
                    places={ALL_PLACES}
                    draft={builderDraft}
                    onChangeDraft={setBuilderDraft}
                    onSaveDraft={handleSaveCustomDraft}
                    onPlayDraft={handlePlayCustomDraft}
                    onClose={() => setActiveOverlay({ kind: 'none' })}
                  />
                </div>
              </div>
            )}

            {/* Priority 4: Cinematic Subtitle Bar (Sermon + Subtitle mode for single place) */}
            {!showTourPlayer && showSubtitleBar && selectedPlace && (
              <div
                className={`pointer-events-none absolute right-3 bottom-3 left-3 z-25 flex justify-center sm:right-4 sm:bottom-4 sm:left-4 md:right-[84px] ${
                  sidebarOpen ? 'md:left-[332px]' : 'md:left-4'
                }`}
              >
                <div className="w-full max-w-[820px]">
                  <CinematicSubtitleBar
                    place={selectedPlace}
                    fontScale={effectiveFontScale}
                    viewPerspective={viewPerspective}
                    prevPlace={adjacentPlaces.prevPlace}
                    nextPlace={adjacentPlaces.nextPlace}
                    onTogglePerspective={handleTogglePerspective}
                    onOpenDetail={handleOpenDetailFromSubtitle}
                    has3DScene={hasManifest3DScene(selectedPlace.id)}
                    onEnter3DScene={handleEnter3DScene}
                    onNavigate={handleNavigateAdjacent}
                    onClose={handleCloseDetail}
                  />
                </div>
              </div>
            )}

            {/* Lightweight clickable geography mini-card (non-overlapping) */}
            {!hudHidden &&
              selectedFeature &&
              activeOverlay.kind === 'none' &&
              !showSubtitleBar && (
                <div
                  className={`pointer-events-none absolute right-3 bottom-4 left-3 z-25 flex justify-center md:right-[84px] ${
                    sidebarOpen ? 'md:left-[332px]' : 'md:left-4'
                  }`}
                >
                  <FeatureInfoCard
                    feature={selectedFeature}
                    onClose={() => setSelectedFeature(null)}
                  />
                </div>
              )}

            {/* Priority 5: Apple/Google Maps Left-Docked Place Card (PC & Tablet >= 640px) / 3-Detent Bottom Sheet (Mobile) */}
            {showDetailPanel && selectedPlace && (
              <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 sm:absolute sm:inset-x-auto sm:top-[60px] sm:left-4 sm:bottom-auto sm:z-25 sm:w-[308px] lg:w-[324px]">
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
                  has3DScene={hasManifest3DScene(selectedPlace.id)}
                  onEnter3DScene={handleEnter3DScene}
                  pastPresentCompare={pastPresentCompare}
                  onTogglePastPresent={handleTogglePastPresent}
                  headerAction={
                    <button
                      type="button"
                      onClick={() => void handleCopyPlaceLink()}
                      aria-label={linkCopied ? '링크 복사됨' : '장소 공유 링크 복사'}
                      title={linkCopied ? '링크가 복사되었습니다' : '링크 복사'}
                      className={`touch-target-safe inline-flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-full transition focus-visible:outline-2 focus-visible:outline-[#e5b869] ${
                        linkCopied
                          ? 'bg-white/[0.16] text-[#bfe4d4]'
                          : 'bg-white/[0.06] text-[#a1a1a6] hover:bg-white/[0.14] hover:text-[#f5f5f7]'
                      }`}
                    >
                      {linkCopied ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  }
                />
              </div>
            )}

            {/* Permanently anchored floating map controls (PC & Tablet NEVER jump on city click!) */}
            <div
              className={`chrome-fade-target pb-safe pointer-events-auto absolute right-3 z-20 transition-opacity duration-200 sm:top-auto sm:right-4 sm:bottom-4 ${
                showDetailPanel || hasBottomOverlay
                  ? sermonMode || isPlannedRegion || visibleTileError
                    ? 'top-[58px]'
                    : 'top-14'
                  : 'bottom-4'
              }`}
            >
              <MapControls
                map={mapInstance}
                basemap={basemap}
                exaggeration={exaggeration}
                hillshadeEnabled={hillshadeEnabled}
                labelMode={labelMode}
                showModernBorders={showModernBorders}
                borderEra={borderEra}
                showLandforms={showLandforms}
                showWaterways={showWaterways}
                showAncientRoads={showAncientRoads}
                is2DMode={is2DMode}
                onToggle2DMode={handleToggle2DMode}
                dimmed={sermonMode}
                isFullscreen={isFullscreen}
                fullscreenSupported={fullscreenSupported}
                onToggleFullscreen={handleToggleFullscreen}
                canInstall={canInstall}
                isStandalone={isStandalone}
                onPromptInstall={() => void promptInstall()}
                onToggleHillshade={() => setHillshadeEnabled((prev) => !prev)}
                onChangeLabelMode={setLabelMode}
                onToggleModernBorders={() => setShowModernBorders((prev) => !prev)}
                onChangeBorderEra={setBorderEra}
                onToggleLandforms={() => setShowLandforms((prev) => !prev)}
                onToggleWaterways={() => setShowWaterways((prev) => !prev)}
                onToggleAncientRoads={() => {
                  setShowAncientRoads((prev) => {
                    const next = !prev;
                    if (next) setRoadEraFilter('all');
                    return next;
                  });
                }}
                onApplyGeoPreset={handleApplyGeoPreset}
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onResetNorth={handleResetNorth}
                onResetOverview={handleResetOverview}
                onChangeExaggeration={setExaggeration}
                onChangeBasemap={setBasemap}
                onOpenAttribution={() => setAttributionOpen(true)}
              />
            </div>

            {/* Quiet bottom attribution pill */}
            {!hasBottomOverlay && !selectedFeature && (
              <button
                type="button"
                onClick={() => setAttributionOpen(true)}
                className={`chrome-fade-target glass-island pointer-events-auto absolute bottom-3 z-10 hidden cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[9.5px] whitespace-nowrap text-[#a1a1a6]/80 transition hover:text-[#f5f5f7] ${
                  sidebarOpen ? 'left-[312px] lg:inline-flex' : 'left-4 md:inline-flex'
                }`}
              >
                <Compass className="h-3 w-3 text-[#e5b869]/75" />
                <span>Natural Earth · AWS · AWMC · OpenBible</span>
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
