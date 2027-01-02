import { useEffect, useRef, useState, type ReactNode } from 'react';
import maplibregl, {
  type ErrorEvent as MapErrorEvent,
  type Map as MapLibreMap,
  type MapMouseEvent,
} from 'maplibre-gl';
import { Globe } from 'lucide-react';
import type { AtmospherePreset, BasemapId, CameraView, MapTone } from '../../types/bibleMap';
import {
  AWS_TERRARIUM_SOURCE_ID,
  applyAtmospherePreset,
  applyBasemapColorGrading,
  buildBibleMapStyle,
  clampExaggeration,
  isWebGLSupported,
  setHillshadeVisibility,
  switchBasemapLayer,
} from './mapStyle';

export interface MapTargetCamera {
  camera: CameraView;
  seq: number;
}

export interface ElevationSample {
  elevationMeters: number;
  lng: number;
  lat: number;
}

export interface Map3DViewProps {
  initialCamera: CameraView;
  targetCamera?: MapTargetCamera | null;
  basemap: BasemapId;
  atmosphere?: AtmospherePreset;
  /** @deprecated Use `atmosphere` for v2 5-preset lighting/sky control. */
  tone?: MapTone;
  exaggeration: number;
  hillshadeEnabled?: boolean;
  journeyFocus?: boolean;
  is2DMode?: boolean;
  autoRotate: boolean;
  onMapReady?: (map: MapLibreMap) => void;
  onCameraChange?: (camera: CameraView) => void;
  onElevationSample?: (sample: ElevationSample | null) => void;
  onTileError?: (message: string | null) => void;
  onUserInteract?: () => void;
  children?: ReactNode;
}

const TILE_ERROR_WINDOW_MS = 15_000;
const TILE_ERROR_THRESHOLD = 5;
const TILE_ERROR_RESET_MS = 10_000;
const CAMERA_THROTTLE_MS = 80;
const ELEVATION_THROTTLE_MS = 120;
const AUTO_ROTATE_DEG_PER_SEC = 4.5;

function sampleTerrainElevation(
  map: MapLibreMap,
  lng: number,
  lat: number,
  fallbackExaggeration: number,
): ElevationSample | null {
  try {
    if (typeof map.queryTerrainElevation !== 'function') return null;
    // MapLibre GL JS v5.5.0 takes 1 arg and returns DEM elevation multiplied by terrain exaggeration.
    const rawElev = map.queryTerrainElevation([lng, lat]);
    if (typeof rawElev !== 'number' || !Number.isFinite(rawElev)) return null;

    const activeExag = map.getTerrain?.()?.exaggeration;
    const divisor =
      typeof activeExag === 'number' && Number.isFinite(activeExag) && activeExag > 0
        ? activeExag
        : clampExaggeration(fallbackExaggeration);
    const trueMeters = rawElev / divisor;
    if (!Number.isFinite(trueMeters)) return null;

    return {
      elevationMeters: Math.round(trueMeters),
      lng,
      lat,
    };
  } catch {
    return null;
  }
}

function readCamera(map: MapLibreMap): CameraView {
  const center = map.getCenter();
  return {
    center: [center.lng, center.lat],
    zoom: map.getZoom(),
    pitch: map.getPitch(),
    bearing: map.getBearing(),
  };
}

function estimateDistanceKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

function getFlyOptions(current: CameraView, target: CameraView): {
  duration: number;
  curve: number;
} {
  const distanceKm = estimateDistanceKm(current.center, target.center);
  const zoomDelta = Math.abs(current.zoom - target.zoom);
  const isEyeLevel = target.pitch >= 74;

  if (distanceKm < 25) {
    return {
      duration: Math.round(Math.min(isEyeLevel ? 2200 : 2000, (isEyeLevel ? 1400 : 1250) + zoomDelta * 140)),
      curve: isEyeLevel ? 1.18 : 1.22,
    };
  }
  if (distanceKm < 300) {
    return {
      duration: Math.round(
        Math.min(isEyeLevel ? 3100 : 2900, (isEyeLevel ? 2000 : 1850) + distanceKm * 3.2 + zoomDelta * 110),
      ),
      curve: isEyeLevel ? 1.18 : 1.42,
    };
  }
  return {
    duration: Math.round(Math.min(isEyeLevel ? 3800 : 3600, (isEyeLevel ? 2600 : 2500) + Math.min(distanceKm, 2500) * 0.35)),
    curve: isEyeLevel ? 1.18 : 1.5,
  };
}

function isAbortLikeError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('abort') ||
    lower.includes('cancel') ||
    (!lower.includes('failed to fetch') && lower.includes('request was interrupted'))
  );
}

type TileErrorWithMeta = MapErrorEvent & {
  sourceId?: string;
  tile?: unknown;
};

export function Map3DView({
  initialCamera,
  targetCamera = null,
  basemap,
  atmosphere,
  tone,
  exaggeration,
  hillshadeEnabled = true,
  journeyFocus = false,
  is2DMode = false,
  autoRotate,
  onMapReady,
  onCameraChange,
  onElevationSample,
  onTileError,
  onUserInteract,
  children,
}: Map3DViewProps) {
  const effectiveAtmosphere: AtmospherePreset =
    atmosphere ?? (tone === 'sepia' ? 'sepia' : 'day');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const isLoadedRef = useRef(false);
  const isFlyingRef = useRef(false);
  const lastFlySeqRef = useRef<number | null>(null);

  const initialCameraRef = useRef(initialCamera);
  const basemapRef = useRef(basemap);
  const atmosphereRef = useRef(effectiveAtmosphere);
  const exaggerationRef = useRef(exaggeration);
  const hillshadeEnabledRef = useRef(hillshadeEnabled);
  const journeyFocusRef = useRef(journeyFocus);
  const is2DModeRef = useRef(is2DMode);
  const autoRotateRef = useRef(autoRotate);

  const onMapReadyRef = useRef(onMapReady);
  const onCameraChangeRef = useRef(onCameraChange);
  const onElevationSampleRef = useRef(onElevationSample);
  const onTileErrorRef = useRef(onTileError);
  const onUserInteractRef = useRef(onUserInteract);

  onMapReadyRef.current = onMapReady;
  onCameraChangeRef.current = onCameraChange;
  onElevationSampleRef.current = onElevationSample;
  onTileErrorRef.current = onTileError;
  onUserInteractRef.current = onUserInteract;
  basemapRef.current = basemap;
  atmosphereRef.current = effectiveAtmosphere;
  exaggerationRef.current = exaggeration;
  hillshadeEnabledRef.current = hillshadeEnabled;
  journeyFocusRef.current = journeyFocus;
  is2DModeRef.current = is2DMode;
  autoRotateRef.current = autoRotate;

  const [fallbackReason, setFallbackReason] = useState<'webgl' | 'context-lost' | 'init' | null>(
    () => (isWebGLSupported() ? null : 'webgl'),
  );
  const mapInitBlocked = fallbackReason === 'webgl' || fallbackReason === 'init';

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapInitBlocked) return;

    if (!isWebGLSupported()) {
      setFallbackReason('webgl');
      return;
    }

    let disposed = false;
    let throttleTimer: number | null = null;
    let elevationTimer: number | null = null;
    let errorResetTimer: number | null = null;
    let lastCameraEmitAt = 0;
    let lastElevationEmitAt = 0;
    let pendingElevationLngLat: { lng: number; lat: number } | null = null;
    let reportedError: string | null = null;
    const recentBasemapErrors: number[] = [];
    const recentTerrainErrors: number[] = [];

    const reportTileError = (nextMessage: string | null) => {
      if (disposed || reportedError === nextMessage) return;
      reportedError = nextMessage;
      onTileErrorRef.current?.(nextMessage);
    };

    const pruneOldErrors = (timestamps: number[], cutoff: number) => {
      while (timestamps.length > 0 && timestamps[0] < cutoff) {
        timestamps.shift();
      }
    };

    const scheduleErrorReset = () => {
      if (errorResetTimer !== null) {
        window.clearTimeout(errorResetTimer);
      }
      errorResetTimer = window.setTimeout(() => {
        errorResetTimer = null;
        if (disposed) return;
        recentBasemapErrors.length = 0;
        recentTerrainErrors.length = 0;
        reportTileError(null);
      }, TILE_ERROR_RESET_MS);
    };

    let map: MapLibreMap;
    try {
      const startCamera = initialCameraRef.current;
      map = new maplibregl.Map({
        container,
        style: buildBibleMapStyle(
          basemapRef.current,
          exaggerationRef.current,
          atmosphereRef.current,
          hillshadeEnabledRef.current,
        ),
        center: startCamera.center,
        zoom: startCamera.zoom,
        pitch: startCamera.pitch,
        bearing: startCamera.bearing,
        minZoom: 1.5,
        maxZoom: 17.5,
        maxPitch: 83,
        dragRotate: true,
        touchPitch: true,
        touchZoomRotate: true,
        pitchWithRotate: true,
        attributionControl: false,
        canvasContextAttributes: { antialias: true },
        pixelRatio: Math.min(
          window.devicePixelRatio || 1,
          (navigator.hardwareConcurrency ?? 8) <= 4 || window.innerWidth < 768 ? 1.25 : 1.5,
        ),
        maxTileCacheSize: 120,
        refreshExpiredTiles: false,
        fadeDuration: 0,
      });
    } catch (error) {
      console.error('MapLibre initialization failed:', error);
      setFallbackReason('init');
      return;
    }

    mapRef.current = map;
    isLoadedRef.current = false;
    isFlyingRef.current = false;

    const canvas = map.getCanvas();
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (!disposed) {
        setFallbackReason('context-lost');
      }
    };
    const handleContextRestored = () => {
      if (!disposed) {
        setFallbackReason(null);
      }
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    const emitCameraNow = () => {
      if (disposed) return;
      lastCameraEmitAt = performance.now();
      onCameraChangeRef.current?.(readCamera(map));
    };

    const handleMove = () => {
      if (disposed) return;
      const elapsed = performance.now() - lastCameraEmitAt;
      if (elapsed >= CAMERA_THROTTLE_MS) {
        emitCameraNow();
      } else if (throttleTimer === null) {
        throttleTimer = window.setTimeout(() => {
          throttleTimer = null;
          emitCameraNow();
        }, Math.max(0, CAMERA_THROTTLE_MS - elapsed));
      }
    };

    const emitElevationNow = (lng: number, lat: number) => {
      if (disposed || !isLoadedRef.current || !onElevationSampleRef.current) return;
      lastElevationEmitAt = performance.now();
      const sample = sampleTerrainElevation(map, lng, lat, exaggerationRef.current);
      onElevationSampleRef.current(sample);
    };

    const handleMouseMove = (event: MapMouseEvent) => {
      if (disposed || !isLoadedRef.current || !onElevationSampleRef.current) return;
      const { lng, lat } = event.lngLat;
      const elapsed = performance.now() - lastElevationEmitAt;
      if (elapsed >= ELEVATION_THROTTLE_MS) {
        emitElevationNow(lng, lat);
      } else {
        pendingElevationLngLat = { lng, lat };
        if (elevationTimer === null) {
          elevationTimer = window.setTimeout(() => {
            elevationTimer = null;
            const next = pendingElevationLngLat;
            pendingElevationLngLat = null;
            if (next) {
              emitElevationNow(next.lng, next.lat);
            }
          }, Math.max(0, ELEVATION_THROTTLE_MS - elapsed));
        }
      }
    };

    const handleMoveEnd = () => {
      isFlyingRef.current = false;
      if (throttleTimer !== null) {
        window.clearTimeout(throttleTimer);
        throttleTimer = null;
      }
      emitCameraNow();
      if (isLoadedRef.current) {
        const center = map.getCenter();
        emitElevationNow(center.lng, center.lat);
      }
    };

    const handleUserGestureStart = (event: { originalEvent?: Event }) => {
      if (!event.originalEvent || disposed) return;
      isFlyingRef.current = false;
      onUserInteractRef.current?.();
    };

    const handleMapError = (event: MapErrorEvent) => {
      if (disposed) return;
      const meta = event as TileErrorWithMeta;
      const rawMessage =
        event.error instanceof Error ? event.error.message : String(event.error ?? '');
      if (rawMessage && isAbortLikeError(rawMessage)) return;

      const sourceId = meta.sourceId;
      const isTerrainError = sourceId === AWS_TERRARIUM_SOURCE_ID;
      const isBasemapError =
        sourceId === 'ne-water-polygons' ||
        sourceId === 'base-rivers' ||
        sourceId === 'biblical-rivers' ||
        sourceId === 'river-polygons' ||
        sourceId === 'natural-biomes';
      const isTileError = Boolean(meta.tile) || isTerrainError || isBasemapError;

      if (!isTileError) return;

      const now = Date.now();
      const cutoff = now - TILE_ERROR_WINDOW_MS;

      if (isTerrainError) {
        recentTerrainErrors.push(now);
        pruneOldErrors(recentTerrainErrors, cutoff);
        if (recentTerrainErrors.length >= TILE_ERROR_THRESHOLD) {
          reportTileError(
            '3D 고도 타일 연결이 지연되고 있습니다. 지형 높낮이가 일부 평면으로 보일 수 있습니다.',
          );
          scheduleErrorReset();
        }
        return;
      }

      recentBasemapErrors.push(now);
      pruneOldErrors(recentBasemapErrors, cutoff);
      if (recentBasemapErrors.length >= TILE_ERROR_THRESHOLD) {
        reportTileError(
          '고지도 수계 벡터 데이터를 불러오는 중 문제가 발생했습니다. 네트워크 상태를 확인해 보세요.',
        );
        scheduleErrorReset();
      }
    };

    map.once('load', () => {
      if (disposed) return;
      isLoadedRef.current = true;
      try {
        if (is2DModeRef.current) {
          map.setTerrain(null);
          map.setMaxPitch(0);
        } else {
          map.setTerrain({
            source: AWS_TERRARIUM_SOURCE_ID,
            exaggeration: clampExaggeration(exaggerationRef.current),
          });
          map.setMaxPitch(83);
        }
      } catch (error) {
        console.warn('Failed to apply 3D terrain on load:', error);
      }
      switchBasemapLayer(map, basemapRef.current);
      applyAtmospherePreset(map, atmosphereRef.current, journeyFocusRef.current);
      setHillshadeVisibility(map, hillshadeEnabledRef.current);
      if (onCameraChangeRef.current) emitCameraNow();
      if (onElevationSampleRef.current) {
        const center = map.getCenter();
        emitElevationNow(center.lng, center.lat);
      }
      onMapReadyRef.current?.(map);
    });

    if (onCameraChangeRef.current) map.on('move', handleMove);
    map.on('moveend', handleMoveEnd);
    if (onElevationSampleRef.current) map.on('mousemove', handleMouseMove);
    map.on('dragstart', handleUserGestureStart);
    map.on('zoomstart', handleUserGestureStart);
    map.on('rotatestart', handleUserGestureStart);
    map.on('pitchstart', handleUserGestureStart);
    map.on('error', handleMapError);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (!disposed) {
          map.resize();
        }
      });
      resizeObserver.observe(container);
    }

    return () => {
      disposed = true;
      isLoadedRef.current = false;
      isFlyingRef.current = false;
      lastFlySeqRef.current = null;
      if (throttleTimer !== null) {
        window.clearTimeout(throttleTimer);
        throttleTimer = null;
      }
      if (elevationTimer !== null) {
        window.clearTimeout(elevationTimer);
        elevationTimer = null;
      }
      pendingElevationLngLat = null;
      if (errorResetTimer !== null) {
        window.clearTimeout(errorResetTimer);
        errorResetTimer = null;
      }
      resizeObserver?.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost, false);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored, false);
      mapRef.current = null;
      try {
        map.remove();
      } catch {
        // Ignore cleanup errors during StrictMode unmount
      }
    };
  }, [mapInitBlocked]);

  // Sync basemap visibility without reloading the entire style
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;
    switchBasemapLayer(map, basemap);
  }, [basemap]);

  // Sync 3D terrain exaggeration live (disabled cleanly in 2D flat atlas mode)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;
    try {
      if (is2DMode) {
        map.setTerrain(null);
        map.setMaxPitch(0);
      } else {
        map.setTerrain({
          source: AWS_TERRARIUM_SOURCE_ID,
          exaggeration: clampExaggeration(exaggeration),
        });
        map.setMaxPitch(83);
      }
    } catch (error) {
      console.warn('Failed to update terrain exaggeration:', error);
    }
  }, [exaggeration, is2DMode]);

  // Sync sky, hillshade lighting, native raster grading, and space backdrop without reloading style
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;
    applyAtmospherePreset(map, effectiveAtmosphere, journeyFocusRef.current);
  }, [effectiveAtmosphere]);

  // Sync documentary journey spotlight color grading independently
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;
    applyBasemapColorGrading(map, atmosphereRef.current, journeyFocus);
  }, [journeyFocus]);

  // Sync hillshade overlay visibility live
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;
    setHillshadeVisibility(map, hillshadeEnabled);
  }, [hillshadeEnabled]);

  // Execute smooth Fly-To whenever targetCamera.seq changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !targetCamera) return;
    if (lastFlySeqRef.current === targetCamera.seq) return;
    lastFlySeqRef.current = targetCamera.seq;

    const current = readCamera(map);
    const { duration, curve } = getFlyOptions(current, targetCamera.camera);

    isFlyingRef.current = true;
    map.flyTo({
      center: targetCamera.camera.center,
      zoom: targetCamera.camera.zoom,
      pitch: targetCamera.camera.pitch,
      bearing: targetCamera.camera.bearing,
      duration,
      curve,
      essential: true,
    });
  }, [targetCamera]);

  // Gentle 360° orbit rotation for sermon/presentation mode
  useEffect(() => {
    if (!autoRotate) return;

    let rafId: number | null = null;
    let lastTs: number | null = null;

    const tick = (ts: number) => {
      const map = mapRef.current;
      if (!autoRotateRef.current) return;

      if (map && isLoadedRef.current && !isFlyingRef.current) {
        if (lastTs !== null) {
          const dtSec = Math.min(0.1, (ts - lastTs) / 1000);
          const nextBearing = (map.getBearing() + AUTO_ROTATE_DEG_PER_SEC * dtSec) % 360;
          map.setBearing(nextBearing);
        }
        lastTs = ts;
      } else {
        lastTs = ts;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [autoRotate]);

  const atmosphereClass = `map-atmo-${effectiveAtmosphere}`;

  const renderFallbackCard = (isContextLost: boolean) => (
    <div className="glass-panel max-w-md rounded-3xl p-6 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.08] text-[#e5b869]">
        <Globe className="h-6 w-6" />
      </div>
      <h2 className="font-serif text-lg font-semibold text-[#f5f5f7]">
        {isContextLost
          ? '3D 지도 그래픽 연결이 잠시 중단되었습니다'
          : '이 환경에서는 3D 지도를 표시할 수 없습니다'}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#a1a1a6]">
        {isContextLost
          ? '그래픽 메모리 상태가 변경되어 3D 화면이 멈췄습니다. 잠시 후 복구되지 않으면 페이지를 새로고침해 주세요.'
          : '브라우저에서 WebGL 3D 가속을 사용할 수 없습니다. 최신 Chrome·Edge·Safari를 사용하거나 하드웨어 가속을 켜 주세요. 장소 목록과 성경 구절은 계속 열람할 수 있습니다.'}
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="btn-primary-apple mt-5 inline-flex cursor-pointer items-center justify-center rounded-full px-5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5b869]"
      >
        페이지 새로고침
      </button>
    </div>
  );

  if (mapInitBlocked) {
    return (
      <div className="relative flex h-full w-full items-center justify-center bg-[#0c0c0f] p-6 text-[#f5f5f7]">
        {renderFallbackCard(false)}
        {children}
      </div>
    );
  }

  return (
    <div className={`relative h-full w-full overflow-hidden bg-[#0c0c0f] ${atmosphereClass}`}>
      <div
        ref={containerRef}
        className="relative z-0 isolate h-full w-full"
        aria-label="성경 3D 지형 지도"
      />
      {fallbackReason === 'context-lost' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0c0c0f]/80 p-6 text-[#f5f5f7] backdrop-blur-md">
          {renderFallbackCard(true)}
        </div>
      )}
      {children}
    </div>
  );
}
