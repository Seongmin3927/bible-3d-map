import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  Mountain,
  ScrollText,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import type {
  AtmospherePreset,
  SceneHotspot,
  SceneViewpoint,
} from '../../../types/bibleMap';
import { useFullscreen } from '../../../hooks/useFullscreen';
import { useInstallPrompt } from '../../../hooks/useInstallPrompt';
import { captureThreeSlidePng } from '../../../utils/slideCapture';
import { ATMOSPHERE_IDS, ATMOSPHERE_PRESETS } from '../../map/mapStyle';
import { TRANSLATION_META } from '../../common/placeMeta';
import {
  createAtmosphericSkyMaterial,
  createSharedUniforms,
  type SceneAtmosphereParams,
  type ShaderLightingUniforms,
} from './sharedShaders';
import { disposeObject3D } from './sharedGeometry';

export type ShellQuality = 'standard' | 'cinematic';
type RenderPreset = 'eco' | 'standard' | 'cinematic';

function detectDefaultRenderPreset(): RenderPreset {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'standard';
  const lowCores = (navigator.hardwareConcurrency ?? 8) <= 4;
  const isMobileTouch =
    window.innerWidth < 768 &&
    Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  return lowCores || isMobileTouch ? 'eco' : 'standard';
}

export interface SceneTerrainLabel {
  id: string;
  labelKo: string;
  position: [number, number, number];
}

export interface SceneEventToggle {
  id: string;
  labelKo: string;
  active: boolean;
  isAction?: boolean;
  onToggle: () => void;
}

export interface SceneTimelineOption {
  id: string;
  labelKo: string;
  yearLabel: string;
}

export interface SceneEventLightState {
  position: [number, number, number];
  color: string;
  radius: number;
  intensity: number;
}

export interface BuiltSceneWorld {
  group: THREE.Group;
  stats: { triangles: number; drawCalls: number };
  getTerrainHeight: (x: number, z: number) => number;
  onFrame?: (elapsedSec: number, dt: number) => void;
  eventLight?: SceneEventLightState | null;
  altarLightPos?: [number, number, number] | null;
  altarParticleMat?: THREE.ShaderMaterial | null;
  skipDisposeMaterials?: ReadonlySet<THREE.Material>;
}

export interface SceneViewerShellProps {
  titleKo: string;
  eraLabel: string;
  disclaimerNote: string;
  defaultViewpointId: string;
  viewpoints: readonly SceneViewpoint[];
  hotspots: readonly SceneHotspot[];
  terrainLabels?: readonly SceneTerrainLabel[];
  atmosphere: AtmospherePreset;
  onChangeAtmosphere: (preset: AtmospherePreset) => void;
  onExit: () => void;
  buildWorld: (
    quality: ShellQuality,
    sharedUniforms: ShaderLightingUniforms,
    atmo: SceneAtmosphereParams,
    eraKey: string,
  ) => BuiltSceneWorld;
  worldKey?: string;
  eraTimeline?: {
    options: readonly SceneTimelineOption[];
    activeId: string;
    onSelect: (id: string) => void;
    onJumpToRepView?: () => void;
  };
  eventToggles?: readonly SceneEventToggle[];
  showCertaintyLegend?: boolean;
  cameraBoundsHalf?: number;
  shadowConfig?: {
    sunDistance?: number;
    near?: number;
    far?: number;
    extents?: [number, number, number];
  };
  minDistance?: number;
  maxDistance?: number;
}

export const SHELL_ATMOSPHERE_PARAMS: Record<AtmospherePreset, SceneAtmosphereParams> = {
  day: {
    sunDir: [0.58, 0.72, 0.38],
    sunColor: '#fff5e0',
    sunIntensity: 2.35,
    ambientColor: '#bed7f2',
    ambientIntensity: 0.92,
    skyTop: '#23599c',
    skyHorizon: '#d8e6f2',
    fogColor: '#d9ccb6',
    fogDensity: 0.00033,
    nightFactor: 0,
    sepiaFactor: 0,
    exposure: 1.0,
    envIntensity: 0.75,
    altarLightIntensity: 650,
  },
  dawn: {
    sunDir: [0.88, 0.27, -0.35],
    sunColor: '#ffd7ad',
    sunIntensity: 2.0,
    ambientColor: '#9eb8dd',
    ambientIntensity: 0.84,
    skyTop: '#2b4775',
    skyHorizon: '#f0c7a8',
    fogColor: '#c9ada0',
    fogDensity: 0.00044,
    nightFactor: 0.12,
    sepiaFactor: 0,
    exposure: 1.0,
    envIntensity: 0.58,
    altarLightIntensity: 2400,
  },
  sunset: {
    sunDir: [-0.91, 0.26, 0.22],
    sunColor: '#ffc27a',
    sunIntensity: 2.2,
    ambientColor: '#b5a49a',
    ambientIntensity: 0.96,
    skyTop: '#232e54',
    skyHorizon: '#e89558',
    fogColor: '#b38162',
    fogDensity: 0.00038,
    nightFactor: 0.18,
    sepiaFactor: 0,
    exposure: 1.04,
    envIntensity: 0.65,
    altarLightIntensity: 4800,
  },
  night: {
    sunDir: [0.45, 0.78, -0.42],
    sunColor: '#9ab9ff',
    sunIntensity: 0.62,
    ambientColor: '#3f5f8f',
    ambientIntensity: 0.52,
    skyTop: '#050d1a',
    skyHorizon: '#162844',
    fogColor: '#0e1a2e',
    fogDensity: 0.00046,
    nightFactor: 1.0,
    sepiaFactor: 0,
    exposure: 0.96,
    envIntensity: 0.2,
    altarLightIntensity: 11500,
  },
  sepia: {
    sunDir: [0.68, 0.56, 0.44],
    sunColor: '#f5d7a3',
    sunIntensity: 2.0,
    ambientColor: '#d9c29c',
    ambientIntensity: 0.88,
    skyTop: '#574630',
    skyHorizon: '#d8be90',
    fogColor: '#c4a97d',
    fogDensity: 0.00042,
    nightFactor: 0,
    sepiaFactor: 0.82,
    exposure: 0.98,
    envIntensity: 0.62,
    altarLightIntensity: 1800,
  },
};

const ATMO_ICON: Record<AtmospherePreset, typeof Sun> = {
  day: Sun,
  dawn: Sunrise,
  sunset: Sunset,
  night: Moon,
  sepia: ScrollText,
};

/**
 * Reusable pure-code 3D viewer shell (Wave 0B):
 * - Owns renderer, PMREM, sky dome, shared GLSL uniforms (incl. uEventLight*),
 *   sun + single persistent altarLight, shadow map, OrbitControls, PNG capture.
 * - Swaps BuiltSceneWorld atomically: build new -> attach -> dispose old (zero shader recompile!).
 * - Includes built-in optional Era Timeline Bar, Sermon Event Toggles, and
 *   5Hz ray-occluded 3D internal terrain labels (`지형명`, default OFF, max 8).
 */
export function SceneViewerShell({
  titleKo,
  eraLabel,
  disclaimerNote,
  defaultViewpointId,
  viewpoints,
  hotspots,
  terrainLabels = [],
  atmosphere,
  onChangeAtmosphere,
  onExit,
  buildWorld,
  worldKey = 'default',
  eraTimeline,
  eventToggles = [],
  showCertaintyLegend = false,
  cameraBoundsHalf = 1240,
  shadowConfig,
  minDistance = 12,
  maxDistance = 2600,
}: SceneViewerShellProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hotspotRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const terrainLabelRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const keysPressedRef = useRef<Set<string>>(new Set());
  const activeHotspotIdRef = useRef<string | null>(null);
  const showHotspotsRef = useRef(true);
  const showTerrainLabelsRef = useRef(false);
  const hudHiddenRef = useRef(false);
  const terrainLabelsDataRef = useRef(terrainLabels);
  terrainLabelsDataRef.current = terrainLabels;
  const hotspotsDataRef = useRef(hotspots);
  hotspotsDataRef.current = hotspots;
  const buildWorldRef = useRef(buildWorld);
  buildWorldRef.current = buildWorld;
  const atmoRef = useRef(atmosphere);
  atmoRef.current = atmosphere;

  const flyAnimRef = useRef<{
    startTime: number;
    duration: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
  } | null>(null);

  const savedCameraRef = useRef<{
    pos: [number, number, number];
    target: [number, number, number];
  } | null>(null);

  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    sun: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
    fog: THREE.FogExp2;
    skyMat: THREE.ShaderMaterial;
    sharedUniforms: ShaderLightingUniforms;
    altarLight: THREE.PointLight;
    renderer: THREE.WebGLRenderer;
    world: BuiltSceneWorld | null;
    updateShadowCamera: (force?: boolean) => void;
    applyAtmo: (key: AtmospherePreset) => void;
  } | null>(null);

  const [renderPreset, setRenderPreset] = useState<RenderPreset>(detectDefaultRenderPreset);
  const quality: ShellQuality = renderPreset === 'cinematic' ? 'cinematic' : 'standard';
  const [contextRestoreKey, setContextRestoreKey] = useState(0);
  const [renderStats, setRenderStats] = useState({ triangles: 0, drawCalls: 0 });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeViewpointId, setActiveViewpointId] = useState(defaultViewpointId);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [showHotspots, setShowHotspots] = useState(true);
  const [showTerrainLabels, setShowTerrainLabels] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [showInsight, setShowInsight] = useState(false);
  const [showControlsTip, setShowControlsTip] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [eraMenuOpen, setEraMenuOpen] = useState(false);
  const orbitEndTimerRef = useRef<number | null>(null);
  const markSceneActiveRef = useRef<(() => void) | null>(null);
  const projectionDirtyRef = useRef(true);
  const lastGpuCallsRef = useRef(-1);
  const lastGpuCallUpdateMsRef = useRef(0);
  const prevBaseEraRef = useRef(worldKey.split(':')[0]);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const eraMenuRef = useRef<HTMLDivElement | null>(null);

  const { fullscreenSupported, isFullscreen, toggleFullscreen } = useFullscreen();
  const { canInstall, isStandalone, promptInstall } = useInstallPrompt();

  const showDebugStats = useMemo(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('debug') === '1',
    [],
  );

  // Close popovers on outside click
  useEffect(() => {
    if (!settingsOpen && !eraMenuOpen) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        settingsOpen &&
        settingsRef.current &&
        !settingsRef.current.contains(target)
      ) {
        setSettingsOpen(false);
      }
      if (
        eraMenuOpen &&
        eraMenuRef.current &&
        !eraMenuRef.current.contains(target)
      ) {
        setEraMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [settingsOpen, eraMenuOpen]);

  // Reset active viewpoint & hotspot cleanly whenever era switches so pills never go stale!
  useEffect(() => {
    setActiveViewpointId(defaultViewpointId);
    setActiveHotspotId(null);
  }, [defaultViewpointId]);

  // Clear pending orbit debounce timer on unmount
  useEffect(() => {
    return () => {
      if (orbitEndTimerRef.current !== null) {
        window.clearTimeout(orbitEndTimerRef.current);
      }
    };
  }, []);

  activeHotspotIdRef.current = activeHotspotId;
  showHotspotsRef.current = showHotspots;
  showTerrainLabelsRef.current = showTerrainLabels;
  hudHiddenRef.current = hudHidden;

  const activeHotspot = activeHotspotId
    ? hotspots.find((h) => h.id === activeHotspotId) ?? null
    : null;
  const activeViewpoint =
    viewpoints.find((v) => v.id === activeViewpointId) ?? viewpoints[0];

  const caption = activeHotspot
    ? {
        title: activeHotspot.titleKo,
        subtitle: activeHotspot.subtitleKo,
        verseRef: activeHotspot.verseRef,
        verseText: activeHotspot.verseText,
        translation: activeHotspot.translation,
        youthInsight: activeHotspot.youthInsight,
      }
    : {
        title: activeViewpoint?.labelKo ?? titleKo,
        subtitle: activeViewpoint?.subtitle ?? eraLabel,
        verseRef: activeViewpoint?.verseRef ?? '',
        verseText: activeViewpoint?.verseText ?? '',
        translation: activeViewpoint?.translation ?? 'SUMMARY',
        youthInsight: activeViewpoint?.youthInsight ?? '',
      };

  const flyTo = (
    camPos: [number, number, number],
    camTarget: [number, number, number],
    duration = 1050,
  ) => {
    const eng = engineRef.current;
    if (!eng) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      eng.camera.position.set(...camPos);
      eng.controls.target.set(...camTarget);
      eng.controls.update();
      eng.updateShadowCamera(true);
      return;
    }
    flyAnimRef.current = {
      startTime: performance.now(),
      duration,
      fromPos: eng.camera.position.clone(),
      toPos: new THREE.Vector3(...camPos),
      fromTarget: eng.controls.target.clone(),
      toTarget: new THREE.Vector3(...camTarget),
    };
  };

  // Mount persistent WebGL shell ONCE per quality / context restore
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let disposed = false;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const initialAtmo = SHELL_ATMOSPHERE_PARAMS[atmoRef.current];

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(initialAtmo.fogColor, initialAtmo.fogDensity);
    scene.fog = fog;

    const startVp =
      viewpoints.find((v) => v.id === defaultViewpointId) ?? viewpoints[0];
    const startPos = savedCameraRef.current?.pos ?? startVp?.cameraPosition ?? [0, 220, 420];
    const startTarget = savedCameraRef.current?.target ?? startVp?.cameraTarget ?? [0, 20, 0];

    const camera = new THREE.PerspectiveCamera(46, width / height, 2.0, 9500);
    camera.position.set(...startPos);

    let renderer: THREE.WebGLRenderer;
    try {
      const dpr = window.devicePixelRatio || 1;
      renderer = new THREE.WebGLRenderer({
        antialias: renderPreset !== 'eco' || dpr < 1.5,
        powerPreference: renderPreset === 'eco' ? 'default' : 'high-performance',
      });
    } catch {
      setLoadError('WebGL을 초기화할 수 없습니다.');
      return;
    }
    const maxDpr = renderPreset === 'cinematic' ? 2.0 : renderPreset === 'eco' ? 1.0 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialAtmo.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const handleContextRestored = () => {
      setContextRestoreKey((k) => k + 1);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...startTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.068;
    controls.maxPolarAngle = Math.PI * 0.492;
    controls.minDistance = minDistance;
    controls.maxDistance = maxDistance;
    controls.update();

    let lastActiveMs = performance.now();
    const markActive = () => {
      lastActiveMs = performance.now();
      projectionDirtyRef.current = true;
    };
    markSceneActiveRef.current = markActive;

    const handleOrbitStart = () => {
      flyAnimRef.current = null;
      markActive();
      if (orbitEndTimerRef.current !== null) {
        window.clearTimeout(orbitEndTimerRef.current);
        orbitEndTimerRef.current = null;
      }
      sectionRef.current?.setAttribute('data-scene-orbiting', 'true');
    };
    const handleOrbitChange = () => {
      markActive();
    };
    const handleOrbitEnd = () => {
      if (orbitEndTimerRef.current !== null) {
        window.clearTimeout(orbitEndTimerRef.current);
      }
      orbitEndTimerRef.current = window.setTimeout(() => {
        orbitEndTimerRef.current = null;
        sectionRef.current?.removeAttribute('data-scene-orbiting');
      }, 220);
    };
    controls.addEventListener('start', handleOrbitStart);
    controls.addEventListener('change', handleOrbitChange);
    controls.addEventListener('end', handleOrbitEnd);
    renderer.domElement.addEventListener('pointerdown', markActive, { passive: true });
    renderer.domElement.addEventListener('wheel', markActive, { passive: true });
    renderer.domElement.addEventListener('touchstart', markActive, { passive: true });

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = initialAtmo.envIntensity;

    const sharedUniforms = createSharedUniforms(initialAtmo);
    const skyMat = createAtmosphericSkyMaterial(initialAtmo, sharedUniforms);
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(5200, 32, 20), skyMat);
    scene.add(skyDome);

    const hemi = new THREE.HemisphereLight(
      initialAtmo.ambientColor,
      '#6b533b',
      initialAtmo.ambientIntensity,
    );
    scene.add(hemi);

    const sunDist = shadowConfig?.sunDistance ?? 1550;
    const sunNear = shadowConfig?.near ?? 600;
    const sunFar = shadowConfig?.far ?? 2500;
    const extents = shadowConfig?.extents ?? [280, 540, 1120];
    let currentSc = extents[2];

    const sun = new THREE.DirectionalLight(initialAtmo.sunColor, initialAtmo.sunIntensity);
    sun.position.set(...initialAtmo.sunDir).normalize().multiplyScalar(sunDist);
    sun.castShadow = true;
    const shadowSize = quality === 'cinematic' ? 2048 : 1024;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = sunNear;
    sun.shadow.camera.far = sunFar;
    sun.shadow.camera.left = -currentSc;
    sun.shadow.camera.right = currentSc;
    sun.shadow.camera.top = currentSc;
    sun.shadow.camera.bottom = -currentSc;
    sun.shadow.bias = -0.00012;
    sun.shadow.normalBias = 0.25;
    scene.add(sun);
    scene.add(sun.target);

    // Single persistent PointLight (program key stability: keep intensity 0 when unused!)
    const altarLight = new THREE.PointLight('#ff8f2e', 0, 260, 1.55);
    scene.add(altarLight);

    const worldUp = new THREE.Vector3(0, 1, 0);
    const lightDir = new THREE.Vector3();
    const lightRight = new THREE.Vector3();
    const lightUp = new THREE.Vector3();
    const snappedCenter = new THREE.Vector3();
    const lastCenter = new THREE.Vector3(Infinity, Infinity, Infinity);

    const updateShadowCamera = (force = false) => {
      const dist = camera.position.distanceTo(controls.target);
      const nextSc = dist <= 310 ? extents[0] : dist <= 650 ? extents[1] : extents[2];
      const moveThresh = Math.max(24, nextSc * 0.12);
      if (
        !force &&
        nextSc === currentSc &&
        controls.target.distanceTo(lastCenter) < moveThresh
      ) {
        return;
      }
      lightDir.copy(sharedUniforms.uSunDir.value).normalize();
      if (Math.abs(lightDir.y) > 0.99) lightRight.set(1, 0, 0);
      else lightRight.crossVectors(worldUp, lightDir).normalize();
      lightUp.crossVectors(lightDir, lightRight).normalize();
      const texel = (nextSc * 2) / shadowSize;
      const u = Math.round(controls.target.dot(lightRight) / texel) * texel;
      const v = Math.round(controls.target.dot(lightUp) / texel) * texel;
      const w = controls.target.dot(lightDir);
      snappedCenter
        .set(0, 0, 0)
        .addScaledVector(lightRight, u)
        .addScaledVector(lightUp, v)
        .addScaledVector(lightDir, w);
      sun.target.position.copy(snappedCenter);
      sun.target.updateMatrixWorld();
      sun.position.copy(snappedCenter).addScaledVector(lightDir, sunDist);
      if (nextSc !== currentSc || force) {
        sun.shadow.camera.left = -nextSc;
        sun.shadow.camera.right = nextSc;
        sun.shadow.camera.top = nextSc;
        sun.shadow.camera.bottom = -nextSc;
        sun.shadow.camera.updateProjectionMatrix();
        currentSc = nextSc;
      }
      lastCenter.copy(controls.target);
      renderer.shadowMap.needsUpdate = true;
    };

    const applyAtmo = (key: AtmospherePreset) => {
      const p = SHELL_ATMOSPHERE_PARAMS[key];
      const dir = new THREE.Vector3(...p.sunDir).normalize();
      sharedUniforms.uSunDir.value.copy(dir);
      sharedUniforms.uSunColor.value.set(p.sunColor);
      sharedUniforms.uSunIntensity.value = p.sunIntensity;
      sharedUniforms.uAmbientColor.value.set(p.ambientColor);
      sharedUniforms.uAmbientIntensity.value = p.ambientIntensity;
      sharedUniforms.uFogColor.value.set(p.fogColor);
      sharedUniforms.uFogDensity.value = p.fogDensity;
      sharedUniforms.uNightFactor.value = p.nightFactor;
      sharedUniforms.uSepiaFactor.value = p.sepiaFactor;
      skyMat.uniforms.uTopColor.value.set(p.skyTop);
      skyMat.uniforms.uHorizonColor.value.set(p.skyHorizon);
      fog.color.set(p.fogColor);
      fog.density = p.fogDensity;
      sun.color.set(p.sunColor);
      sun.intensity = p.sunIntensity;
      hemi.color.set(p.ambientColor);
      hemi.intensity = p.ambientIntensity;
      scene.environmentIntensity = p.envIntensity;
      renderer.toneMappingExposure = p.exposure;
      const eng = engineRef.current;
      if (eng?.world?.altarParticleMat) {
        eng.world.altarParticleMat.uniforms.uNightFactor.value = p.nightFactor;
      }
      if (eng?.world?.altarLightPos) {
        altarLight.position.set(...eng.world.altarLightPos);
        altarLight.intensity = p.altarLightIntensity;
      } else {
        altarLight.intensity = 0;
      }
      updateShadowCamera(true);
    };

    engineRef.current = {
      scene,
      camera,
      controls,
      sun,
      hemi,
      fog,
      skyMat,
      sharedUniforms,
      altarLight,
      renderer,
      world: null,
      updateShadowCamera,
      applyAtmo,
    };

    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const tempVec = new THREE.Vector3();
    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();
    const startMs = performance.now();
    let lastTs = startMs;
    let lastRenderMs = 0;
    let lastOcclusionCheckMs = 0;
    const occlusionMap = new Map<string, boolean>();
    const lastCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
    const lastCamQuat = new THREE.Quaternion();
    let lastViewW = 0;
    let lastViewH = 0;
    let lastProjStateKey = '';
    const hotspotCache = new Map<string, { visible: boolean; x: number; y: number }>();
    const terrainLabelCache = new Map<string, { visible: boolean; x: number; y: number }>();
    let rafId: number | null = null;

    const isLineOccluded = (
      from: THREE.Vector3,
      to: [number, number, number],
      getH: (x: number, z: number) => number,
    ): boolean => {
      const steps = 24;
      for (let i = 1; i < steps - 1; i += 1) {
        const t = i / steps;
        const sx = from.x + (to[0] - from.x) * t;
        const sy = from.y + (to[1] - from.y) * t;
        const sz = from.z + (to[2] - from.z) * t;
        if (getH(sx, sz) > sy + 6) return true;
      }
      return false;
    };

    const animate = (ts: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      if (typeof document !== 'undefined' && document.hidden) return;

      const activeWorld = engineRef.current?.world;
      const hasEventLight = Boolean(activeWorld?.eventLight && activeWorld.eventLight.intensity > 0);
      const isSceneActive =
        flyAnimRef.current !== null ||
        keysPressedRef.current.size > 0 ||
        hasEventLight ||
        renderer.shadowMap.needsUpdate ||
        ts - lastActiveMs < 1200;

      // Adaptive idle throttle: ~15fps when camera & events are idle (saves ~75% GPU!)
      if (!isSceneActive && ts - lastRenderMs < 66) {
        return;
      }
      lastRenderMs = ts;

      const dt = Math.min(0.06, (ts - lastTs) / 1000);
      const elapsedSec = (ts - startMs) / 1000;
      lastTs = ts;

      sharedUniforms.uTime.value = elapsedSec;
      if (activeWorld) {
        activeWorld.onFrame?.(elapsedSec, dt);
        if (activeWorld.eventLight && activeWorld.eventLight.intensity > 0) {
          sharedUniforms.uEventLightPos.value.set(...activeWorld.eventLight.position);
          sharedUniforms.uEventLightColor.value.set(activeWorld.eventLight.color);
          sharedUniforms.uEventLightRadius.value = activeWorld.eventLight.radius;
          sharedUniforms.uEventLightIntensity.value = activeWorld.eventLight.intensity;
        } else {
          sharedUniforms.uEventLightIntensity.value = 0;
        }
        if (activeWorld.altarParticleMat) {
          activeWorld.altarParticleMat.uniforms.uTime.value = elapsedSec;
        }
        if (activeWorld.altarLightPos) {
          const base = SHELL_ATMOSPHERE_PARAMS[atmoRef.current].altarLightIntensity;
          altarLight.intensity =
            base * (0.9 + 0.1 * Math.sin(elapsedSec * 7.2) + 0.06 * Math.sin(elapsedSec * 13.7));
        }
      }

      const fly = flyAnimRef.current;
      if (fly) {
        markActive();
        const rawT = Math.min(1, (ts - fly.startTime) / fly.duration);
        const eased = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
        camera.position.lerpVectors(fly.fromPos, fly.toPos, eased);
        controls.target.lerpVectors(fly.fromTarget, fly.toTarget, eased);
        if (rawT >= 1) {
          flyAnimRef.current = null;
          updateShadowCamera(true);
        }
      }
      updateShadowCamera(false);

      // Distance-adaptive WASD / arrow movement
      const keys = keysPressedRef.current;
      if (keys.size > 0 && !flyAnimRef.current) {
        markActive();
        const distToTarget = camera.position.distanceTo(controls.target);
        const speed = Math.max(40, Math.min(340, distToTarget * 0.85)) * dt;
        camera.getWorldDirection(forwardVec);
        forwardVec.y = 0;
        if (forwardVec.lengthSq() > 0.0001) forwardVec.normalize();
        rightVec.crossVectors(forwardVec, worldUp).normalize();
        let moved = false;
        if (keys.has('w') || keys.has('arrowup')) {
          camera.position.addScaledVector(forwardVec, speed);
          controls.target.addScaledVector(forwardVec, speed);
          moved = true;
        }
        if (keys.has('s') || keys.has('arrowdown')) {
          camera.position.addScaledVector(forwardVec, -speed);
          controls.target.addScaledVector(forwardVec, -speed);
          moved = true;
        }
        if (keys.has('a') || keys.has('arrowleft')) {
          camera.position.addScaledVector(rightVec, -speed);
          controls.target.addScaledVector(rightVec, -speed);
          moved = true;
        }
        if (keys.has('d') || keys.has('arrowright')) {
          camera.position.addScaledVector(rightVec, speed);
          controls.target.addScaledVector(rightVec, speed);
          moved = true;
        }
        if (moved) {
          controls.target.x = Math.max(-cameraBoundsHalf, Math.min(cameraBoundsHalf, controls.target.x));
          controls.target.z = Math.max(-cameraBoundsHalf, Math.min(cameraBoundsHalf, controls.target.z));
        }
      }

      controls.update();
      const didShadowPass = renderer.shadowMap.needsUpdate;
      renderer.render(scene, camera);

      const gpuCalls = renderer.info.render.calls;
      if (
        !didShadowPass &&
        gpuCalls > 0 &&
        activeWorld &&
        gpuCalls !== lastGpuCallsRef.current &&
        ts - lastGpuCallUpdateMsRef.current >= (lastGpuCallsRef.current < 0 ? 0 : 1000)
      ) {
        lastGpuCallsRef.current = gpuCalls;
        lastGpuCallUpdateMsRef.current = ts;
        setRenderStats((prev) =>
          prev.drawCalls === gpuCalls ? prev : { ...prev, drawCalls: gpuCalls },
        );
      }

      const viewW = container.clientWidth || window.innerWidth;
      const viewH = container.clientHeight || window.innerHeight;
      const projStateKey = `${hudHiddenRef.current ? 1 : 0}|${showHotspotsRef.current ? 1 : 0}|${showTerrainLabelsRef.current ? 1 : 0}|${activeHotspotIdRef.current ?? ''}|${hotspotsDataRef.current.length}`;
      const camMoved =
        lastCamPos.distanceToSquared(camera.position) > 1e-4 ||
        Math.abs(lastCamQuat.dot(camera.quaternion)) < 0.999999;
      const needsProjection =
        projectionDirtyRef.current ||
        camMoved ||
        viewW !== lastViewW ||
        viewH !== lastViewH ||
        projStateKey !== lastProjStateKey;

      if (!needsProjection) return;
      projectionDirtyRef.current = false;
      lastCamPos.copy(camera.position);
      lastCamQuat.copy(camera.quaternion);
      lastViewW = viewW;
      lastViewH = viewH;
      lastProjStateKey = projStateKey;

      const placedBoxes: Array<{ l: number; r: number; t: number; b: number }> = [];

      // Project hotspots first (higher priority, dirty-checked per node)
      if (!hudHiddenRef.current && showHotspotsRef.current) {
        const currentHs = hotspotsDataRef.current;
        for (const hs of currentHs) {
          const el = hotspotRefs.current.get(hs.id);
          if (!el) continue;
          tempVec.set(...hs.position).project(camera);
          const inFront = tempVec.z >= -1 && tempVec.z <= 1;
          const x = (tempVec.x * 0.5 + 0.5) * viewW;
          const y = (-tempVec.y * 0.5 + 0.5) * viewH;
          const isSelected = hs.id === activeHotspotIdRef.current;
          const off = !inFront || x < 40 || x > viewW - 40 || y < 64 || y > viewH - 135;
          const box = { l: x - 64, r: x + 64, t: y - 28, b: y + 4 };
          const overlaps =
            !isSelected &&
            placedBoxes.some(
              (b) => !(box.r < b.l || box.l > b.r || box.b < b.t || box.t > b.b),
            );
          const visible = !off && !overlaps;
          const prev = hotspotCache.get(hs.id);
          if (!visible) {
            if (!prev || prev.visible) {
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
              el.style.pointerEvents = 'none';
              el.tabIndex = -1;
              el.setAttribute('aria-hidden', 'true');
              hotspotCache.set(hs.id, { visible: false, x: -9999, y: -9999 });
            }
          } else {
            if (!prev || !prev.visible) {
              el.style.opacity = '1';
              el.style.visibility = 'visible';
              el.style.pointerEvents = 'auto';
              el.tabIndex = 0;
              el.setAttribute('aria-hidden', 'false');
            }
            if (!prev || !prev.visible || Math.abs(x - prev.x) >= 0.5 || Math.abs(y - prev.y) >= 0.5) {
              el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
              hotspotCache.set(hs.id, { visible: true, x, y });
            }
            placedBoxes.push(box);
          }
        }
      }

      // Project 3D terrain labels (max 8, 5Hz ray-occlusion check, yields to hotspots!)
      if (!hudHiddenRef.current && showTerrainLabelsRef.current && activeWorld) {
        const labels = terrainLabelsDataRef.current.slice(0, 8);
        const runOcclusion = ts - lastOcclusionCheckMs >= 200;
        if (runOcclusion) lastOcclusionCheckMs = ts;

        for (const lbl of labels) {
          const el = terrainLabelRefs.current.get(lbl.id);
          if (!el) continue;
          if (runOcclusion) {
            occlusionMap.set(
              lbl.id,
              isLineOccluded(camera.position, lbl.position, activeWorld.getTerrainHeight),
            );
          }
          tempVec.set(...lbl.position).project(camera);
          const inFront = tempVec.z >= -1 && tempVec.z <= 1;
          const x = (tempVec.x * 0.5 + 0.5) * viewW;
          const y = (-tempVec.y * 0.5 + 0.5) * viewH;
          const occluded = occlusionMap.get(lbl.id) ?? false;
          const box = { l: x - 48, r: x + 48, t: y - 16, b: y + 6 };
          const overlaps = placedBoxes.some(
            (b) => !(box.r < b.l || box.l > b.r || box.b < b.t || box.t > b.b),
          );
          const visible = inFront && !occluded && !overlaps && x >= 40 && x <= viewW - 40 && y >= 64 && y <= viewH - 125;
          const prev = terrainLabelCache.get(lbl.id);
          if (!visible) {
            if (!prev || prev.visible) {
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
              terrainLabelCache.set(lbl.id, { visible: false, x: -9999, y: -9999 });
            }
          } else {
            if (!prev || !prev.visible) {
              el.style.opacity = '0.86';
              el.style.visibility = 'visible';
            }
            if (!prev || !prev.visible || Math.abs(x - prev.x) >= 0.5 || Math.abs(y - prev.y) >= 0.5) {
              el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
              terrainLabelCache.set(lbl.id, { visible: true, x, y });
            }
            placedBoxes.push(box);
          }
        }
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      savedCameraRef.current = {
        pos: [camera.position.x, camera.position.y, camera.position.z],
        target: [controls.target.x, controls.target.y, controls.target.z],
      };
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
      controls.removeEventListener('start', handleOrbitStart);
      controls.removeEventListener('change', handleOrbitChange);
      controls.removeEventListener('end', handleOrbitEnd);
      renderer.domElement.removeEventListener('pointerdown', markActive);
      renderer.domElement.removeEventListener('wheel', markActive);
      renderer.domElement.removeEventListener('touchstart', markActive);
      sectionRef.current?.removeAttribute('data-scene-orbiting');
      markSceneActiveRef.current = null;
      if (orbitEndTimerRef.current !== null) {
        window.clearTimeout(orbitEndTimerRef.current);
        orbitEndTimerRef.current = null;
      }
      controls.dispose();
      const prevWorld = engineRef.current?.world;
      if (prevWorld) {
        scene.remove(prevWorld.group);
        disposeObject3D(prevWorld.group, prevWorld.skipDisposeMaterials);
      }
      skyDome.geometry.dispose();
      skyMat.dispose();
      scene.environment = null;
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        // Ignore already lost
      }
      engineRef.current = null;
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderPreset, contextRestoreKey]);

  // Atomic world swap on `worldKey` / `quality` / `contextRestoreKey`:
  // Build NEW -> attach -> adjust camera Y delta -> applyAtmo -> shadow update -> dispose OLD!
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    try {
      const prevWorld = eng.world;
      const nextWorld = buildWorldRef.current(
        quality,
        eng.sharedUniforms,
        SHELL_ATMOSPHERE_PARAMS[atmoRef.current],
        worldKey,
      );
      eng.scene.add(nextWorld.group);
      eng.world = nextWorld;

      if (prevWorld) {
        const curBaseEra = worldKey.split(':')[0];
        const eraChanged = curBaseEra !== prevBaseEraRef.current;
        prevBaseEraRef.current = curBaseEra;
        if (eraChanged) {
          flyAnimRef.current = null;
          const vp = viewpoints.find((v) => v.id === defaultViewpointId) ?? viewpoints[0];
          if (vp) {
            eng.camera.position.set(...vp.cameraPosition);
            eng.controls.target.set(...vp.cameraTarget);
            eng.controls.update();
          }
          markSceneActiveRef.current?.();
          setActiveViewpointId(defaultViewpointId);
        } else {
          const oldGround = prevWorld.getTerrainHeight(eng.controls.target.x, eng.controls.target.z);
          const newGround = nextWorld.getTerrainHeight(eng.controls.target.x, eng.controls.target.z);
          const dy = newGround - oldGround;
          if (Number.isFinite(dy) && Math.abs(dy) > 0.25 && Math.abs(dy) < 120) {
            eng.controls.target.y += dy;
            eng.camera.position.y += dy;
            eng.controls.update();
          }
        }
        eng.scene.remove(prevWorld.group);
        disposeObject3D(prevWorld.group, prevWorld.skipDisposeMaterials);
      } else {
        prevBaseEraRef.current = worldKey.split(':')[0];
      }

      lastGpuCallsRef.current = -1;
      lastGpuCallUpdateMsRef.current = 0;
      setRenderStats(nextWorld.stats);
      setLoadError(null);
      setActiveHotspotId(null);
      projectionDirtyRef.current = true;
      markSceneActiveRef.current?.();
      eng.applyAtmo(atmoRef.current);
    } catch (err) {
      console.error('SceneViewerShell world build failed:', err);
      setLoadError('3D 장면 생성 중 오류가 발생했습니다.');
    }
  }, [worldKey, renderPreset, contextRestoreKey]);

  // Live atmosphere switch
  useEffect(() => {
    markSceneActiveRef.current?.();
    engineRef.current?.applyAtmo(atmosphere);
  }, [atmosphere]);

  // Keyboard navigation
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (settingsOpen) setSettingsOpen(false);
        else if (eraMenuOpen) setEraMenuOpen(false);
        else if (hudHidden) setHudHidden(false);
        else if (captionExpanded || activeHotspotId) {
          setCaptionExpanded(false);
          setActiveHotspotId(null);
        } else onExit();
        return;
      }
      if (e.code === 'KeyH') {
        e.preventDefault();
        setHudHidden((v) => !v);
        return;
      }
      if (/^Digit[1-9]$/.test(e.code)) {
        const idx = Number(e.code.slice(5)) - 1;
        const vp = viewpoints[idx];
        if (vp) {
          e.preventDefault();
          setActiveHotspotId(null);
          setActiveViewpointId(vp.id);
          flyTo(vp.cameraPosition, vp.cameraTarget);
          if (vp.recommendedAtmosphere) onChangeAtmosphere(vp.recommendedAtmosphere);
        }
        return;
      }
      keysPressedRef.current.add(e.key.toLowerCase());
    };
    const onUp = (e: KeyboardEvent) => keysPressedRef.current.delete(e.key.toLowerCase());
    const onBlur = () => keysPressedRef.current.clear();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hudHidden, activeHotspotId, captionExpanded, settingsOpen, eraMenuOpen, viewpoints, onExit]);

  const transMeta = TRANSLATION_META[caption.translation];
  const sceneFadeAllowed = !settingsOpen && !eraMenuOpen && !captionExpanded;
  const activeEraOpt = eraTimeline
    ? eraTimeline.options.find((o) => o.id === eraTimeline.activeId) ?? eraTimeline.options[0]
    : null;
  // Promote at most 1 primary non-certainty event toggle on sm+ screens
  const primaryEventToggle = eventToggles.find((tg) => !tg.id.includes('certainty')) ?? null;

  const renderSettingsContent = (isMobileSheet: boolean) => (
    <div className="space-y-3 text-[#f5f5f7]">
      {isMobileSheet && (
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-2">
          <span className="text-[13px] font-semibold">설정</span>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label="설정 닫기"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/[0.08] text-[#a1a1a6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Atmosphere 5 presets */}
      <div>
        <p className="mb-1.5 text-[10.5px] font-medium text-[#8e8e93]">분위기</p>
        <div
          className="seg-track grid grid-cols-5 gap-0.5"
          role="group"
          aria-label="분위기 전환"
        >
          {ATMOSPHERE_IDS.map((id) => {
            const active = atmosphere === id;
            const Icon = ATMO_ICON[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeAtmosphere(id)}
                aria-pressed={active}
                aria-label={`${ATMOSPHERE_PRESETS[id].labelKo} 분위기`}
                title={ATMOSPHERE_PRESETS[id].labelKo}
                className={`flex h-8 cursor-pointer items-center justify-center rounded-[9px] transition ${
                  active
                    ? 'seg-active text-[#f0d095]'
                    : 'text-[#a1a1a6] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Quality */}
      <div>
        <p className="mb-1.5 text-[10.5px] font-medium text-[#8e8e93]">화질</p>
        <div
          role="group"
          aria-label="렌더링 화질 선택"
          className="seg-track grid grid-cols-3 gap-0.5"
        >
          <button
            type="button"
            onClick={() => setRenderPreset('eco')}
            aria-pressed={renderPreset === 'eco'}
            className={`h-8 cursor-pointer rounded-[9px] text-[11.5px] font-medium transition ${
              renderPreset === 'eco' ? 'seg-active' : 'text-[#a1a1a6]'
            }`}
          >
            쾌적
          </button>
          <button
            type="button"
            onClick={() => setRenderPreset('standard')}
            aria-pressed={renderPreset === 'standard'}
            className={`h-8 cursor-pointer rounded-[9px] text-[11.5px] font-medium transition ${
              renderPreset === 'standard' ? 'seg-active' : 'text-[#a1a1a6]'
            }`}
          >
            표준
          </button>
          <button
            type="button"
            onClick={() => setRenderPreset('cinematic')}
            aria-pressed={renderPreset === 'cinematic'}
            className={`h-8 cursor-pointer rounded-[9px] text-[11.5px] font-medium transition ${
              renderPreset === 'cinematic' ? 'seg-active text-[#f0d095]' : 'text-[#a1a1a6]'
            }`}
          >
            고화질
          </button>
        </div>
      </div>

      {/* Display switches */}
      <div className="space-y-1.5 border-t border-white/[0.08] pt-2.5">
        <p className="mb-1 text-[10.5px] font-medium text-[#8e8e93]">표시</p>
        <button
          type="button"
          onClick={() => setShowHotspots((v) => !v)}
          aria-pressed={showHotspots}
          className="flex h-8 w-full cursor-pointer items-center justify-between rounded-xl px-2.5 text-[12px] text-[#e5e5ea] transition hover:bg-white/[0.08]"
        >
          <span className="inline-flex items-center gap-2">
            <MapPin className={`h-3.5 w-3.5 ${showHotspots ? 'text-[#e5b869]' : 'text-[#8e8e93]'}`} />
            장소 핀
          </span>
          <span className={`text-[10.5px] ${showHotspots ? 'text-[#f0d095]' : 'text-[#8e8e93]'}`}>
            {showHotspots ? '켜짐' : '꺼짐'}
          </span>
        </button>

        {terrainLabels.length > 0 && (
          <button
            type="button"
            onClick={() => setShowTerrainLabels((v) => !v)}
            aria-pressed={showTerrainLabels}
            className="flex h-8 w-full cursor-pointer items-center justify-between rounded-xl px-2.5 text-[12px] text-[#e5e5ea] transition hover:bg-white/[0.08]"
          >
            <span className="inline-flex items-center gap-2">
              <Mountain className={`h-3.5 w-3.5 ${showTerrainLabels ? 'text-[#e5b869]' : 'text-[#8e8e93]'}`} />
              지형명
            </span>
            <span className={`text-[10.5px] ${showTerrainLabels ? 'text-[#f0d095]' : 'text-[#8e8e93]'}`}>
              {showTerrainLabels ? '켜짐' : '꺼짐'}
            </span>
          </button>
        )}

        {eventToggles.map((tg) => (
          <button
            key={tg.id}
            type="button"
            aria-pressed={tg.isAction ? undefined : tg.active}
            onClick={() => {
              tg.onToggle();
              if (isMobileSheet && tg.isAction) setSettingsOpen(false);
            }}
            className="flex h-8 w-full cursor-pointer items-center justify-between rounded-xl px-2.5 text-[12px] text-[#e5e5ea] transition hover:bg-white/[0.08]"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className={`h-3.5 w-3.5 ${tg.active ? 'text-[#e5b869]' : 'text-[#8e8e93]'}`} />
              {tg.labelKo}
            </span>
            {!tg.isAction && (
              <span className={`text-[10.5px] ${tg.active ? 'text-[#f0d095]' : 'text-[#8e8e93]'}`}>
                {tg.active ? '켜짐' : '꺼짐'}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tools */}
      <div className="space-y-1 border-t border-white/[0.08] pt-2.5">
        <button
          type="button"
          onClick={() => {
            const eng = engineRef.current;
            if (!eng) return;
            void captureThreeSlidePng({
              renderAndGetCanvas: () => {
                eng.renderer.render(eng.scene, eng.camera);
                return eng.renderer.domElement;
              },
              title: caption.title,
              subtitle: `${eraLabel} · ${caption.subtitle}`,
              verseRef: caption.verseRef,
              verseText: caption.verseText,
            });
            setSettingsOpen(false);
          }}
          className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 text-[12px] text-[#e5e5ea] transition hover:bg-white/[0.08]"
        >
          <Camera className="h-3.5 w-3.5 text-[#e5b869]" />
          슬라이드 저장 (PNG)
        </button>

        {fullscreenSupported && (
          <button
            type="button"
            onClick={() => {
              toggleFullscreen();
              setSettingsOpen(false);
            }}
            className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 text-[12px] text-[#e5e5ea] transition hover:bg-white/[0.08]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5 text-[#a1a1a6]" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 text-[#e5b869]" />
            )}
            {isFullscreen ? '전체화면 종료' : '전체화면'}
          </button>
        )}

        {canInstall && !isStandalone && (
          <button
            type="button"
            onClick={() => {
              void promptInstall();
              setSettingsOpen(false);
            }}
            className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-xl bg-[#e5b869]/12 px-2.5 text-[12px] font-medium text-[#f0d095] transition hover:bg-[#e5b869]/22"
          >
            <Download className="h-3.5 w-3.5" />
            앱으로 설치 (주소창 숨김)
          </button>
        )}
      </div>

      {/* Collapsible Controls & Fidelity Tip */}
      <div className="border-t border-white/[0.08] pt-2">
        <button
          type="button"
          onClick={() => setShowControlsTip((v) => !v)}
          aria-expanded={showControlsTip}
          className="flex h-7 w-full cursor-pointer items-center justify-between rounded-lg px-2 text-[11px] text-[#a1a1a6] hover:text-white"
        >
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle className="h-3.5 w-3.5" />
            조작 · 고증 안내
          </span>
          {showControlsTip ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
        {showControlsTip && (
          <div className="mt-1.5 space-y-1.5 rounded-xl bg-white/[0.04] p-2.5 text-[11px] leading-relaxed text-[#a1a1a6]">
            <p>드래그 회전 · 휠/핀치 줌 · WASD 이동 · 1–{viewpoints.length} 시점 · H UI 숨김</p>
            <p className="text-[10.5px] text-[#8e8e93]">{disclaimerNote}</p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <section
      ref={sectionRef}
      data-scene-fade-allowed={sceneFadeAllowed ? 'true' : 'false'}
      aria-label={`${titleKo} 3D 현장 뷰어`}
      className="relative h-full w-full overflow-hidden bg-[#0c0c0f] text-[#f5f5f7]"
    >
      <div ref={containerRef} className="relative z-0 isolate h-full w-full" />

      {/* 3D Hotspots */}
      {!loadError && showHotspots && !hudHidden && (
        <div
          className={`chrome-fade-target pointer-events-none absolute inset-0 z-10 overflow-hidden ${
            settingsOpen || eraMenuOpen ? 'opacity-0' : ''
          }`}
        >
          {hotspots.map((hs) => {
            const selected = hs.id === activeHotspotId;
            return (
              <button
                key={hs.id}
                ref={(node) => {
                  if (node) hotspotRefs.current.set(hs.id, node);
                  else hotspotRefs.current.delete(hs.id);
                }}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => {
                  setActiveHotspotId(hs.id);
                  setCaptionExpanded(true);
                  setShowInsight(false);
                  flyTo(hs.cameraPosition, hs.cameraTarget);
                }}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  opacity: 0,
                  visibility: 'hidden',
                }}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shadow-lg transition-opacity [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3.5 ${
                  selected
                    ? 'border-[#e5b869]/80 bg-[#141418]/94 text-[#f5f5f7] ring-1 ring-[#e5b869]/40'
                    : 'border-white/20 bg-[#121216]/88 text-[#f5f5f7]/95 hover:border-white/40 hover:bg-[#141418]/94'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: hs.accentColor }}
                />
                <span>{hs.titleKo}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 3D Internal Terrain Labels (default OFF, zero backdrop-blur, max 8) */}
      {!loadError && showTerrainLabels && !hudHidden && terrainLabels.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {terrainLabels.slice(0, 8).map((lbl) => (
            <span
              key={lbl.id}
              ref={(node) => {
                if (node) terrainLabelRefs.current.set(lbl.id, node);
                else terrainLabelRefs.current.delete(lbl.id);
              }}
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                opacity: 0,
                visibility: 'hidden',
                pointerEvents: 'none',
                textShadow: '0 1px 4px rgba(0,0,0,0.95), 0 0 10px rgba(0,0,0,0.75)',
              }}
              className="text-[11px] font-medium italic tracking-wider whitespace-nowrap text-[#e5d4b3]"
            >
              {lbl.labelKo}
            </span>
          ))}
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#0c0c0f]/88 p-6 backdrop-blur-md"
        >
          <div className="glass-panel max-w-sm rounded-3xl p-6 text-center">
            <AlertCircle className="mx-auto mb-3 h-7 w-7 text-[#de9a70]" />
            <h2 className="font-serif text-base font-semibold text-[#f5f5f7]">
              3D 현장 초기화 실패
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#a1a1a6]">{loadError}</p>
            <button
              type="button"
              onClick={onExit}
              className="btn-primary-apple mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              3D 지도로 돌아가기
            </button>
          </div>
        </div>
      )}

      {hudHidden && !loadError && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          className="glass-island fixed right-4 bottom-4 z-40 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-[#f5f5f7]"
        >
          <Eye className="h-3.5 w-3.5 text-[#e5b869]" />
          <span>UI 복원</span>
          <kbd className="text-[10px] text-[#8e8e93]">H</kbd>
        </button>
      )}

      {/* Minimal Single-Row Top HUD */}
      {!hudHidden && !loadError && (
        <div
          className="chrome-fade-target pt-safe pointer-events-none absolute top-2.5 right-2.5 left-2.5 z-30 flex flex-nowrap items-center justify-between gap-2 sm:top-3.5 sm:right-4 sm:left-4"
        >
          {/* Left: Back + Title + Era Dropdown */}
          <div className="glass-island pointer-events-auto relative flex h-10 min-w-0 shrink items-center gap-1.5 rounded-full px-1.5 pr-3">
            <button
              type="button"
              onClick={onExit}
              aria-label="지도로 돌아가기"
              className="touch-target-safe inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-white/[0.08] px-2.5 text-[11.5px] font-medium whitespace-nowrap text-[#f5f5f7] transition hover:bg-white/[0.16]"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#e5b869]" />
              <span className="hidden sm:inline">지도</span>
            </button>

            <span className="truncate font-serif text-[13px] font-semibold text-[#f5f5f7]">
              {titleKo}
            </span>

            {eraTimeline && activeEraOpt && (
              <div ref={eraMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEraMenuOpen((v) => !v);
                    setSettingsOpen(false);
                  }}
                  aria-expanded={eraMenuOpen}
                  aria-label="시대 선택"
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-white/[0.09] px-2 text-[10.5px] font-medium whitespace-nowrap text-[#f0d095] transition hover:bg-white/[0.16]"
                >
                  <span>{activeEraOpt.labelKo}</span>
                  <span className="hidden opacity-75 md:inline">{activeEraOpt.yearLabel}</span>
                  <ChevronDown className={`h-3 w-3 transition-transform ${eraMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {eraMenuOpen && (
                  <div
                    role="menu"
                    aria-label="시대 타임라인 전환"
                    className="glass-popover apple-enter absolute top-full left-0 z-50 mt-2 w-48 space-y-0.5 rounded-2xl p-1.5"
                  >
                    {eraTimeline.options.map((opt) => {
                      const active = opt.id === eraTimeline.activeId;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            eraTimeline.onSelect(opt.id);
                            setEraMenuOpen(false);
                          }}
                          className={`flex h-9 w-full cursor-pointer items-center justify-between rounded-xl px-3 text-[12px] font-medium transition ${
                            active
                              ? 'bg-white/[0.16] text-[#f0d095]'
                              : 'text-[#d1d1d6] hover:bg-white/[0.08] hover:text-white'
                          }`}
                        >
                          <span>{opt.labelKo}</span>
                          <span className="text-[10.5px] opacity-75">{opt.yearLabel}</span>
                        </button>
                      );
                    })}
                    {eraTimeline.onJumpToRepView && (
                      <button
                        type="button"
                        onClick={() => {
                          eraTimeline.onJumpToRepView?.();
                          setEraMenuOpen(false);
                        }}
                        className="mt-1 flex h-8 w-full cursor-pointer items-center justify-center rounded-xl border-t border-white/[0.08] pt-1 text-[11px] font-medium text-[#e5b869] hover:bg-white/[0.06]"
                      >
                        대표 시점
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {showDebugStats && (
              <span className="hidden rounded-full bg-black/40 px-2 py-0.5 font-mono text-[10px] text-[#8e8e93] tabular-nums xl:inline">
                {renderStats.triangles.toLocaleString()} tris · {renderStats.drawCalls} dc
              </span>
            )}
          </div>

          {/* Right: 1 Primary Event Chip (sm+) + Fullscreen (1-tap) + Settings + Hide UI */}
          <div className="glass-island pointer-events-auto relative flex h-10 shrink-0 flex-nowrap items-center gap-0.5 rounded-full px-1.5">
            {primaryEventToggle && (
              <button
                type="button"
                aria-pressed={primaryEventToggle.isAction ? undefined : primaryEventToggle.active}
                onClick={primaryEventToggle.onToggle}
                className={`hidden h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium whitespace-nowrap transition sm:inline-flex ${
                  primaryEventToggle.active
                    ? 'bg-[#e5b869]/28 text-[#f0d095] ring-1 ring-[#e5b869]/55'
                    : 'text-[#d1d1d6] hover:bg-white/[0.1] hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3 text-[#e5b869]" aria-hidden="true" />
                <span>{primaryEventToggle.labelKo}</span>
              </button>
            )}

            {fullscreenSupported && (
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? '전체화면 종료' : '전체화면'}
                title={isFullscreen ? '전체화면 종료' : '전체화면'}
                className="touch-target-safe flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#d1d1d6] transition hover:bg-white/[0.1] hover:text-white"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}

            <div ref={settingsRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen((v) => !v);
                  setEraMenuOpen(false);
                }}
                aria-expanded={settingsOpen}
                aria-label="설정"
                title="분위기 · 화질 · 표시 · 도구"
                className={`touch-target-safe inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2 text-[11.5px] font-medium transition ${
                  settingsOpen
                    ? 'bg-white/[0.18] text-[#f0d095]'
                    : 'text-[#d1d1d6] hover:bg-white/[0.1] hover:text-white'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">설정</span>
              </button>

              {/* Desktop popover */}
              {settingsOpen && (
                <>
                  <div className="glass-popover apple-enter absolute top-full right-0 z-50 mt-2 hidden w-64 rounded-2xl bg-[#101016]/[0.95] p-3.5 md:block">
                    {renderSettingsContent(false)}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setHudHidden(true)}
              aria-label="UI 숨기기"
              title="UI 숨기기 (H)"
              className="touch-target-safe flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#a1a1a6] transition hover:bg-white/[0.1] hover:text-white"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Settings Bottom Sheet */}
      {!hudHidden && !loadError && settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-[2px] md:hidden"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="glass-popover mobile-bottom-sheet apple-enter max-h-[82dvh] w-full overflow-y-auto rounded-t-3xl px-4 pt-3 pb-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-white/25" aria-hidden="true" />
            {renderSettingsContent(true)}
          </div>
        </div>
      )}

      {/* Subtle certainty legend pill ONLY when certainty overlay is active */}
      {!hudHidden && !loadError && showCertaintyLegend && (
        <div
          role="status"
          aria-label="고증 확실성 범례"
          className="chrome-fade-target glass-island pointer-events-auto absolute top-[58px] left-3 z-25 flex items-center gap-2 rounded-full px-2.5 py-1 text-[10px] font-medium text-[#e4e4e7] sm:left-4"
        >
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" aria-hidden="true" />
            확실
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#f59e0b]" aria-hidden="true" />
            유력
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8b5cf6]" aria-hidden="true" />
            논쟁
          </span>
        </div>
      )}

      {/* Bottom Thumb-Zone: Compact Viewpoints + 1-Line Expandable Scripture Pill */}
      {!hudHidden && !loadError && (
        <div
          className="chrome-fade-target pb-safe pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 z-30 flex flex-col items-center gap-1.5 sm:right-4 sm:bottom-3.5 sm:left-4"
        >
          <div
            role="group"
            aria-label="핵심 시점"
            className="glass-island no-scrollbar pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full p-1"
          >
            {viewpoints.map((vp) => {
              const active = !activeHotspotId && activeViewpointId === vp.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setActiveHotspotId(null);
                    setActiveViewpointId(vp.id);
                    flyTo(vp.cameraPosition, vp.cameraTarget);
                    if (vp.recommendedAtmosphere) onChangeAtmosphere(vp.recommendedAtmosphere);
                  }}
                  style={{
                    backgroundColor: active ? '#f5f5f7' : 'transparent',
                    color: active ? '#141418' : '#d1d1d6',
                  }}
                  className={`inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[11px] font-medium whitespace-nowrap [@media(pointer:coarse)]:min-h-9 ${
                    active ? 'btn-primary-apple font-semibold' : 'bg-transparent text-[#d1d1d6] hover:bg-white/[0.08]'
                  }`}
                >
                  {vp.labelKo}
                </button>
              );
            })}
          </div>

          {!captionExpanded ? (
            <button
              type="button"
              onClick={() => setCaptionExpanded(true)}
              aria-expanded={false}
              className="glass-island pointer-events-auto flex h-9 max-w-[min(520px,94vw)] cursor-pointer items-center gap-2 rounded-full px-3.5 text-left text-[12px] transition hover:bg-white/[0.12]"
            >
              <span className="shrink-0 font-serif font-semibold text-[#f5f5f7]">
                {caption.title}
              </span>
              {(caption.verseText || caption.subtitle) && (
                <>
                  <span className="text-[#48484a]">·</span>
                  <span className="min-w-0 truncate text-[11.5px] text-[#d1d1d6]">
                    {caption.verseText ? caption.verseText : caption.subtitle}
                  </span>
                </>
              )}
              <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#e5b869]" aria-hidden="true" />
            </button>
          ) : (
            <div className="glass-panel apple-enter pointer-events-auto w-full max-w-lg rounded-2xl px-4 py-3 sm:px-5">
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h3 className="font-serif text-[15px] font-semibold text-[#f5f5f7]">
                      {caption.title}
                    </h3>
                    <span className="text-[11px] text-[#8e8e93]">{caption.subtitle}</span>
                  </div>
                  {caption.verseText && (
                    <blockquote className="mt-1.5 font-serif text-[14px] leading-[1.65] text-[#f5f5f7]">
                      “{caption.verseText}”
                    </blockquote>
                  )}
                  {caption.verseRef && (
                    <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                      <span className="font-medium text-[#f0d095]">{caption.verseRef}</span>
                      <span className="text-[#6e6e73]">· {transMeta.labelKo}</span>
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {caption.youthInsight && (
                    <button
                      type="button"
                      onClick={() => setShowInsight((v) => !v)}
                      aria-expanded={showInsight}
                      className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-[10.5px] font-medium transition ${
                        showInsight ? 'bg-white/[0.16] text-[#f0d095]' : 'bg-white/[0.06] text-[#d1d1d6]'
                      }`}
                    >
                      <Sparkles className="h-3 w-3 text-[#e5b869]" />
                      <span className="hidden sm:inline">왜 이곳?</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCaptionExpanded(false)}
                    aria-label="성경구절 접기"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] hover:text-white"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  {activeHotspot && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveHotspotId(null);
                        setCaptionExpanded(false);
                      }}
                      aria-label="핫스팟 닫기"
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              {showInsight && caption.youthInsight && (
                <p className="apple-enter mt-2 border-l-2 border-[#e5b869]/55 pl-3 text-[11.5px] leading-relaxed text-[#d1d1d6]">
                  {caption.youthInsight}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
