import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Eye,
  EyeOff,
  HelpCircle,
  MapPin,
  Mountain,
  Moon,
  ScrollText,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import { captureThreeSlidePng } from '../../utils/slideCapture';
import type {
  AtmospherePreset,
  BiblicalSceneConfig,
  SceneHotspot,
  SceneViewpoint,
} from '../../types/bibleMap';
import { ATMOSPHERE_IDS, ATMOSPHERE_PRESETS } from '../map/mapStyle';
import { TRANSLATION_META } from '../common/placeMeta';
import {
  buildJerusalemWorld,
  type SceneQuality,
} from './jerusalemArchitecture';
import { getTerrainHeight } from './jerusalemHeightfield';
import { getKidronCenterX } from './jerusalemMath';
import type {
  SceneAtmosphereParams,
  ShaderLightingUniforms,
} from './jerusalemShaders';

export interface JerusalemSceneViewerProps {
  scene: BiblicalSceneConfig;
  atmosphere: AtmospherePreset;
  onChangeAtmosphere: (preset: AtmospherePreset) => void;
  onExit: () => void;
}

const ATMOSPHERE_PARAMS: Record<AtmospherePreset, SceneAtmosphereParams> = {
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
    ambientColor: '#8d92b5',
    ambientIntensity: 0.78,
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
    sepiaFactor: 0.58,
    exposure: 0.98,
    envIntensity: 0.52,
    altarLightIntensity: 2200,
  },
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function disposeObject3D(root: THREE.Object3D): void {
  const geoms = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const texs = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      obj.dispose();
    }
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.Points
    ) {
      if (obj.geometry && !geoms.has(obj.geometry)) {
        geoms.add(obj.geometry);
        obj.geometry.dispose();
      }
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (!m || mats.has(m)) continue;
        mats.add(m);
        const rec = m as unknown as Record<string, unknown>;
        for (const v of Object.values(rec)) {
          if (v instanceof THREE.Texture && !texs.has(v)) {
            texs.add(v);
            v.dispose();
          }
        }
        if (m instanceof THREE.ShaderMaterial && m.uniforms) {
          for (const u of Object.values(m.uniforms)) {
            if (u && u.value instanceof THREE.Texture && !texs.has(u.value)) {
              texs.add(u.value);
              u.value.dispose();
            }
          }
        }
        m.dispose();
      }
    }
  });
}

interface TerrainLabelItem {
  id: string;
  labelKo: string;
  position: [number, number, number];
}

const JERUSALEM_TERRAIN_LABELS: readonly TerrainLabelItem[] = [
  { id: 'jer-kidron', labelKo: '기드론 골짜기', position: [getKidronCenterX(180), getTerrainHeight(getKidronCenterX(180), 180) + 16, 180] },
  { id: 'jer-hinnom', labelKo: '힌놈 골짜기', position: [-220, getTerrainHeight(-220, 895) + 18, 895] },
  { id: 'jer-tyropoeon', labelKo: '티로포에온 골짜기', position: [-165, getTerrainHeight(-165, 420) + 18, 420] },
  { id: 'jer-olives', labelKo: '감람산', position: [820, getTerrainHeight(820, 10) + 28, 10] },
  { id: 'jer-moriah', labelKo: '모리아산', position: [0, getTerrainHeight(0, -10) + 46, -10] },
  { id: 'jer-zion', labelKo: '시온산', position: [-480, getTerrainHeight(-480, 340) + 24, 340] },
  { id: 'jer-ophel', labelKo: '오벨 능선', position: [-20, getTerrainHeight(-20, 460) + 20, 460] },
];

function isTerrainLabelOccluded(
  from: THREE.Vector3,
  to: [number, number, number],
  getH: (x: number, z: number) => number,
): boolean {
  const steps = 24;
  for (let i = 1; i < steps - 1; i += 1) {
    const t = i / steps;
    const sx = from.x + (to[0] - from.x) * t;
    const sy = from.y + (to[1] - from.y) * t;
    const sz = from.z + (to[2] - from.z) * t;
    if (getH(sx, sz) > sy + 6) return true;
  }
  return false;
}

interface CaptionContent {
  title: string;
  subtitle: string;
  verseRef: string;
  verseText: string;
  translation: SceneViewpoint['translation'];
  youthInsight: string;
}

export function JerusalemSceneViewer({
  scene: sceneConfig,
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: JerusalemSceneViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hotspotRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const terrainLabelRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const keysPressedRef = useRef<Set<string>>(new Set());
  const activeHotspotIdRef = useRef<string | null>(null);
  const showTerrainLabelsRef = useRef(false);
  const hudHiddenRef = useRef(false);

  const flyAnimRef = useRef<{
    startTime: number;
    duration: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
  } | null>(null);

  const engineRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    sun: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
    fog: THREE.FogExp2;
    skyMat: THREE.ShaderMaterial;
    sharedUniforms: ShaderLightingUniforms;
    altarParticleMat: THREE.ShaderMaterial;
    altarLight: THREE.PointLight | null;
    renderer: THREE.WebGLRenderer;
    baseAltarIntensity: number;
    updateShadowCamera: (force?: boolean) => void;
  } | null>(null);

  const savedCameraRef = useRef<{
    pos: [number, number, number];
    target: [number, number, number];
  } | null>(null);

  const [quality, setQuality] = useState<SceneQuality>('standard');
  const [contextRestoreKey, setContextRestoreKey] = useState(0);
  const [renderStats, setRenderStats] = useState({ triangles: 0, drawCalls: 0 });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeViewpointId, setActiveViewpointId] = useState<string>(
    sceneConfig.defaultViewpointId,
  );
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [showHotspots, setShowHotspots] = useState(true);
  const [showTerrainLabels, setShowTerrainLabels] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [showInsight, setShowInsight] = useState(false);
  const [showControlsTip, setShowControlsTip] = useState(false);

  const showDebugTelemetry =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === '1';

  const atmosphereIconMap: Record<AtmospherePreset, typeof Sun> = {
    day: Sun,
    dawn: Sunrise,
    sunset: Sunset,
    night: Moon,
    sepia: ScrollText,
  };

  activeHotspotIdRef.current = activeHotspotId;
  showTerrainLabelsRef.current = showTerrainLabels;
  hudHiddenRef.current = hudHidden;

  const activeViewpoint =
    sceneConfig.viewpoints.find((vp) => vp.id === activeViewpointId) ??
    sceneConfig.viewpoints[0];
  const activeHotspot =
    sceneConfig.hotspots.find((hs) => hs.id === activeHotspotId) ?? null;

  const caption: CaptionContent = activeHotspot
    ? {
        title: activeHotspot.titleKo,
        subtitle: activeHotspot.subtitleKo,
        verseRef: activeHotspot.verseRef,
        verseText: activeHotspot.verseText,
        translation: activeHotspot.translation,
        youthInsight: activeHotspot.youthInsight,
      }
    : {
        title: activeViewpoint.labelKo,
        subtitle: activeViewpoint.subtitle,
        verseRef: activeViewpoint.verseRef,
        verseText: activeViewpoint.verseText,
        translation: activeViewpoint.translation,
        youthInsight: activeViewpoint.youthInsight,
      };

  const flyTo = (
    pos: [number, number, number],
    target: [number, number, number],
    duration = 1400,
  ) => {
    const eng = engineRefs.current;
    if (!eng) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      flyAnimRef.current = null;
      eng.camera.position.set(...pos);
      eng.controls.target.set(...target);
      eng.controls.update();
      eng.updateShadowCamera(true);
      return;
    }
    flyAnimRef.current = {
      startTime: performance.now(),
      duration,
      fromPos: eng.camera.position.clone(),
      toPos: new THREE.Vector3(...pos),
      fromTarget: eng.controls.target.clone(),
      toTarget: new THREE.Vector3(...target),
    };
  };

  const handleSelectViewpoint = (vp: SceneViewpoint) => {
    setActiveViewpointId(vp.id);
    setActiveHotspotId(null);
    setShowInsight(false);
    if (vp.recommendedAtmosphere) {
      onChangeAtmosphere(vp.recommendedAtmosphere);
    }
    flyTo(vp.cameraPosition, vp.cameraTarget, 1450);
  };

  const handleSelectHotspot = (hs: SceneHotspot) => {
    setActiveHotspotId(hs.id);
    setShowInsight(false);
    flyTo(hs.cameraPosition, hs.cameraTarget, 1200);
  };

  // Build pure-code GLSL procedural Jerusalem scene (rebuilds cleanly when quality changes)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId: number | null = null;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const initialParams = ATMOSPHERE_PARAMS[atmosphere];
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(initialParams.fogColor, initialParams.fogDensity);
    scene.fog = fog;
    scene.background = new THREE.Color(initialParams.fogColor);

    const camera = new THREE.PerspectiveCamera(48, width / height, 1.5, 14000);
    const defaultVp =
      sceneConfig.viewpoints.find((vp) => vp.id === sceneConfig.defaultViewpointId) ??
      sceneConfig.viewpoints[0];
    const startPos = savedCameraRef.current?.pos ?? defaultVp.cameraPosition;
    const startTarget = savedCameraRef.current?.target ?? defaultVp.cameraTarget;
    camera.position.set(...startPos);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'default',
      });
    } catch (error) {
      console.error('Three.js WebGL initialization failed:', error);
      setLoadError('이 브라우저 환경에서 WebGL 3D 현장을 열 수 없습니다.');
      return;
    }

    const maxPixelRatio = quality === 'cinematic' ? 2.0 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialParams.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    container.appendChild(renderer.domElement);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      setLoadError('그래픽 장치(WebGL) 연결이 잠시 중단되었습니다. 지도로 돌아가거나 잠시 후 다시 시도해 주세요.');
    };
    const handleContextRestored = () => {
      setLoadError(null);
      setContextRestoreKey((prev) => prev + 1);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...startTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.068;
    controls.maxPolarAngle = Math.PI * 0.492;
    controls.minDistance = 12; // Multi-scale close-up right up to fluted columns & Siloam water!
    controls.maxDistance = 2600;
    controls.update();

    const cancelFlight = () => {
      flyAnimRef.current = null;
    };
    controls.addEventListener('start', cancelFlight);

    // Mount-once procedural PMREM environment map (no external HDR download!)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = initialParams.envIntensity;

    // Directional sun & hemisphere fill for MeshStandardMaterials (marble, gold, bronze, wood)
    const hemi = new THREE.HemisphereLight(
      initialParams.ambientColor,
      '#6b533b',
      initialParams.ambientIntensity,
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(
      initialParams.sunColor,
      initialParams.sunIntensity,
    );
    sun.position
      .set(...initialParams.sunDir)
      .normalize()
      .multiplyScalar(1550);
    sun.castShadow = true;
    const shadowSize = quality === 'cinematic' ? 2048 : 1024;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 600;
    sun.shadow.camera.far = 2500;
    let currentShadowExtent = 1120;
    sun.shadow.camera.left = -currentShadowExtent;
    sun.shadow.camera.right = currentShadowExtent;
    sun.shadow.camera.top = currentShadowExtent;
    sun.shadow.camera.bottom = -currentShadowExtent;
    sun.shadow.bias = -0.00012;
    sun.shadow.normalBias = 0.25;
    scene.add(sun);
    scene.add(sun.target);

    let altarLight: THREE.PointLight | null = null;
    if (sceneConfig.altarLightPosition) {
      altarLight = new THREE.PointLight(
        '#ff8f2e',
        initialParams.altarLightIntensity,
        260,
        1.55,
      );
      altarLight.position.set(...sceneConfig.altarLightPosition);
      scene.add(altarLight);
    }

    // Build procedural GLSL world instantly (zero network / GLB fetch!)
    let world: ReturnType<typeof buildJerusalemWorld>;
    try {
      world = buildJerusalemWorld(quality, initialParams);
      scene.add(world.group);
      setRenderStats(world.stats);
      setLoadError(null);
    } catch (error) {
      console.error('Failed to build procedural Jerusalem world:', error);
      setLoadError('3D 절차적 지형 생성 중 오류가 발생했습니다.');
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
      disposeObject3D(scene);
      scene.environment = null;
      envRT.dispose();
      pmremGenerator.dispose();
      controls.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        // Ignore if already lost
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      return;
    }

    // Texel-snapped dynamic shadow frustum (sharp close-ups, zero swimming!)
    const shadowWorldUp = new THREE.Vector3(0, 1, 0);
    const shadowLightDir = new THREE.Vector3();
    const shadowRight = new THREE.Vector3();
    const shadowUp = new THREE.Vector3();
    const snappedShadowCenter = new THREE.Vector3();
    const lastShadowCenter = new THREE.Vector3(Infinity, Infinity, Infinity);

    const pickShadowExtent = (dist: number, current: number): number => {
      const h = 35; // hysteresis band to prevent tier thrashing
      if (current === 280) {
        if (dist <= 310 + h) return 280;
        if (dist <= 650) return 540;
        return 1120;
      }
      if (current === 540) {
        if (dist <= 310 - h) return 280;
        if (dist <= 650 + h) return 540;
        return 1120;
      }
      if (dist <= 310 - h) return 280;
      if (dist <= 650 - h) return 540;
      return 1120;
    };

    const updateShadowCamera = (force = false) => {
      const dist = camera.position.distanceTo(controls.target);
      const nextSc = pickShadowExtent(dist, currentShadowExtent);
      const moveThresh = Math.max(24, nextSc * 0.12);
      if (
        !force &&
        nextSc === currentShadowExtent &&
        controls.target.distanceTo(lastShadowCenter) < moveThresh
      ) {
        return;
      }
      shadowLightDir.copy(world.sharedUniforms.uSunDir.value).normalize();
      if (Math.abs(shadowLightDir.y) > 0.99) {
        shadowRight.set(1, 0, 0);
      } else {
        shadowRight.crossVectors(shadowWorldUp, shadowLightDir).normalize();
      }
      shadowUp.crossVectors(shadowLightDir, shadowRight).normalize();

      const texelSize = (nextSc * 2) / shadowSize;
      const u = Math.round(controls.target.dot(shadowRight) / texelSize) * texelSize;
      const v = Math.round(controls.target.dot(shadowUp) / texelSize) * texelSize;
      const w = controls.target.dot(shadowLightDir);
      snappedShadowCenter
        .set(0, 0, 0)
        .addScaledVector(shadowRight, u)
        .addScaledVector(shadowUp, v)
        .addScaledVector(shadowLightDir, w);

      sun.target.position.copy(snappedShadowCenter);
      sun.target.updateMatrixWorld();
      sun.position.copy(snappedShadowCenter).addScaledVector(shadowLightDir, 1550);

      if (nextSc !== currentShadowExtent || force) {
        sun.shadow.camera.left = -nextSc;
        sun.shadow.camera.right = nextSc;
        sun.shadow.camera.top = nextSc;
        sun.shadow.camera.bottom = -nextSc;
        sun.shadow.camera.updateProjectionMatrix();
        currentShadowExtent = nextSc;
      }
      lastShadowCenter.copy(controls.target);
      renderer.shadowMap.needsUpdate = true;
    };

    // Apply atmosphere right after build so quality switches at night keep uNightFactor synced.
    const applyAtmosphereNow = (atmoKey: AtmospherePreset) => {
      const eng = engineRefs.current;
      if (!eng) return;
      const p = ATMOSPHERE_PARAMS[atmoKey];
      const dir = new THREE.Vector3(...p.sunDir).normalize();
      eng.sharedUniforms.uSunDir.value.copy(dir);
      eng.sharedUniforms.uSunColor.value.set(p.sunColor);
      eng.sharedUniforms.uSunIntensity.value = p.sunIntensity;
      eng.sharedUniforms.uAmbientColor.value.set(p.ambientColor);
      eng.sharedUniforms.uAmbientIntensity.value = p.ambientIntensity;
      eng.sharedUniforms.uFogColor.value.set(p.fogColor);
      eng.sharedUniforms.uFogDensity.value = p.fogDensity;
      eng.sharedUniforms.uNightFactor.value = p.nightFactor;
      eng.sharedUniforms.uSepiaFactor.value = p.sepiaFactor;
      eng.skyMat.uniforms.uTopColor.value.set(p.skyTop);
      eng.skyMat.uniforms.uHorizonColor.value.set(p.skyHorizon);
      eng.altarParticleMat.uniforms.uNightFactor.value = p.nightFactor;
      eng.fog.color.set(p.fogColor);
      eng.fog.density = p.fogDensity;
      eng.sun.color.set(p.sunColor);
      eng.sun.intensity = p.sunIntensity;
      eng.hemi.color.set(p.ambientColor);
      eng.hemi.intensity = p.ambientIntensity;
      eng.scene.environmentIntensity = p.envIntensity;
      eng.renderer.toneMappingExposure = p.exposure;
      eng.baseAltarIntensity = p.altarLightIntensity;
    };
    applyAtmosphereNow(atmosphere);
    updateShadowCamera(true);

    engineRefs.current = {
      scene,
      camera,
      controls,
      sun,
      hemi,
      fog,
      skyMat: world.skyMat,
      sharedUniforms: world.sharedUniforms,
      altarParticleMat: world.altarParticleMat,
      altarLight,
      renderer,
      baseAltarIntensity: initialParams.altarLightIntensity,
      updateShadowCamera,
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
    const upVec = new THREE.Vector3(0, 1, 0);
    const startTimeMs = performance.now();
    let lastTs = startTimeMs;
    let lastOcclusionCheckMs = 0;
    const occlusionMap = new Map<string, boolean>();

    const animate = (ts: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.06, (ts - lastTs) / 1000);
      const elapsedSec = (ts - startTimeMs) / 1000;
      lastTs = ts;

      // Update live GLSL shader time (clouds, water ripples/caustics, olive breeze, altar smoke)
      world.sharedUniforms.uTime.value = elapsedSec;
      world.altarParticleMat.uniforms.uTime.value = elapsedSec;

      // Smooth cubic-eased viewpoint/hotspot flight
      const fly = flyAnimRef.current;
      if (fly) {
        const rawT = Math.min(1, (ts - fly.startTime) / fly.duration);
        const eased =
          rawT < 0.5
            ? 4 * rawT * rawT * rawT
            : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
        camera.position.lerpVectors(fly.fromPos, fly.toPos, eased);
        controls.target.lerpVectors(fly.fromTarget, fly.toTarget, eased);
        if (rawT >= 1) {
          flyAnimRef.current = null;
          updateShadowCamera(true);
        }
      }
      updateShadowCamera(false);

      // Distance-adaptive WASD / Arrow horizontal navigation
      const keys = keysPressedRef.current;
      if (keys.size > 0 && !flyAnimRef.current) {
        const distToTarget = camera.position.distanceTo(controls.target);
        const speed = Math.max(45, Math.min(340, distToTarget * 0.85)) * dt;
        camera.getWorldDirection(forwardVec);
        forwardVec.y = 0;
        if (forwardVec.lengthSq() > 0.0001) forwardVec.normalize();
        rightVec.crossVectors(forwardVec, upVec).normalize();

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
        if (keys.has('d') || keys.has('arrowright')) {
          camera.position.addScaledVector(rightVec, speed);
          controls.target.addScaledVector(rightVec, speed);
          moved = true;
        }
        if (keys.has('a') || keys.has('arrowleft')) {
          camera.position.addScaledVector(rightVec, -speed);
          controls.target.addScaledVector(rightVec, -speed);
          moved = true;
        }
        if (moved) {
          const clampedX = THREE.MathUtils.clamp(camera.position.x, -1240, 1240);
          const clampedZ = THREE.MathUtils.clamp(camera.position.z, -1240, 1240);
          const dx = clampedX - camera.position.x;
          const dz = clampedZ - camera.position.z;
          camera.position.x = clampedX;
          camera.position.z = clampedZ;
          controls.target.x += dx;
          controls.target.z += dz;
        }
      }

      // Prevent camera dipping below local terrain height
      const minY = getTerrainHeight(camera.position.x, camera.position.z) + 5;
      if (camera.position.y < minY) {
        camera.position.y = minY;
      }

      // Gentle warm altar fire flicker
      const eng = engineRefs.current;
      if (eng?.altarLight) {
        const flicker =
          0.86 + 0.14 * Math.sin(ts * 0.008) * Math.cos(ts * 0.014);
        eng.altarLight.intensity = eng.baseAltarIntensity * flicker;
      }

      controls.update();
      renderer.render(scene, camera);

      // Project & smart-declutter 2D hotspot pills (foreground/selected wins!)
      const cw = container.clientWidth || width;
      const ch = container.clientHeight || height;
      const projectedList: Array<{
        hs: SceneHotspot;
        el: HTMLButtonElement;
        x: number;
        y: number;
        dist: number;
        selected: boolean;
        visible: boolean;
      }> = [];

      for (const hs of sceneConfig.hotspots) {
        const el = hotspotRefs.current.get(hs.id);
        if (!el) continue;
        tempVec.set(hs.position[0], hs.position[1], hs.position[2]);
        const dist = camera.position.distanceTo(tempVec);
        tempVec.project(camera);
        projectedList.push({
          hs,
          el,
          x: (tempVec.x * 0.5 + 0.5) * cw,
          y: (-tempVec.y * 0.5 + 0.5) * ch,
          dist,
          selected: hs.id === activeHotspotIdRef.current,
          visible: tempVec.z >= -1 && tempVec.z <= 1,
        });
      }

      // Sort: selected first, then closest to camera
      projectedList.sort((a, b) => {
        if (a.selected !== b.selected) return a.selected ? -1 : 1;
        return a.dist - b.dist;
      });

      const placedBoxes: Array<{ l: number; r: number; t: number; b: number }> = [];
      for (const item of projectedList) {
        if (
          !item.visible ||
          item.x < 48 ||
          item.x > cw - 48 ||
          item.y < 76 ||
          item.y > ch - 160
        ) {
          item.el.style.opacity = '0';
          item.el.style.visibility = 'hidden';
          item.el.style.pointerEvents = 'none';
          item.el.tabIndex = -1;
          item.el.setAttribute('aria-hidden', 'true');
          continue;
        }
        const halfW = 54;
        const box = {
          l: item.x - halfW,
          r: item.x + halfW,
          t: item.y - 30,
          b: item.y + 4,
        };
        const overlaps =
          !item.selected &&
          placedBoxes.some(
            (p) => !(box.r < p.l || box.l > p.r || box.b < p.t || box.t > p.b),
          );
        if (overlaps) {
          item.el.style.opacity = '0';
          item.el.style.visibility = 'hidden';
          item.el.style.pointerEvents = 'none';
          item.el.tabIndex = -1;
          item.el.setAttribute('aria-hidden', 'true');
        } else {
          item.el.style.opacity = '1';
          item.el.style.visibility = 'visible';
          item.el.style.pointerEvents = 'auto';
          item.el.tabIndex = 0;
          item.el.setAttribute('aria-hidden', 'false');
          item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
          placedBoxes.push(box);
        }
      }

      // Project 3D internal terrain labels (default OFF, 5Hz 24-step ray occlusion, yields to hotspots)
      if (!hudHiddenRef.current && showTerrainLabelsRef.current) {
        const runOcclusion = ts - lastOcclusionCheckMs >= 200;
        if (runOcclusion) lastOcclusionCheckMs = ts;

        for (const lbl of JERUSALEM_TERRAIN_LABELS) {
          const el = terrainLabelRefs.current.get(lbl.id);
          if (!el) continue;
          if (runOcclusion) {
            occlusionMap.set(
              lbl.id,
              isTerrainLabelOccluded(camera.position, lbl.position, getTerrainHeight),
            );
          }
          tempVec.set(...lbl.position).project(camera);
          const inFront = tempVec.z >= -1 && tempVec.z <= 1;
          const lx = (tempVec.x * 0.5 + 0.5) * cw;
          const ly = (-tempVec.y * 0.5 + 0.5) * ch;
          const occluded = occlusionMap.get(lbl.id) ?? false;
          const lbox = { l: lx - 48, r: lx + 48, t: ly - 16, b: ly + 6 };
          const lOverlaps = placedBoxes.some(
            (p) => !(lbox.r < p.l || lbox.l > p.r || lbox.b < p.t || lbox.t > p.b),
          );
          if (!inFront || occluded || lOverlaps || lx < 40 || lx > cw - 40 || ly < 64 || ly > ch - 125) {
            el.style.opacity = '0';
            el.style.visibility = 'hidden';
          } else {
            el.style.opacity = '0.86';
            el.style.visibility = 'visible';
            el.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) translate(-50%, -50%)`;
            placedBoxes.push(lbox);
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
      engineRefs.current = null;
      flyAnimRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
      controls.removeEventListener('start', cancelFlight);
      controls.dispose();
      disposeObject3D(scene);
      scene.environment = null;
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        // Ignore if already lost
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality, sceneConfig.placeId, contextRestoreKey]);

  // Synchronize all GLSL shader & Three.js light uniforms live on atmosphere switch
  useEffect(() => {
    const eng = engineRefs.current;
    if (!eng) return;
    const p = ATMOSPHERE_PARAMS[atmosphere];
    const dir = new THREE.Vector3(...p.sunDir).normalize();

    eng.sharedUniforms.uSunDir.value.copy(dir);
    eng.sharedUniforms.uSunColor.value.set(p.sunColor);
    eng.sharedUniforms.uSunIntensity.value = p.sunIntensity;
    eng.sharedUniforms.uAmbientColor.value.set(p.ambientColor);
    eng.sharedUniforms.uAmbientIntensity.value = p.ambientIntensity;
    eng.sharedUniforms.uFogColor.value.set(p.fogColor);
    eng.sharedUniforms.uFogDensity.value = p.fogDensity;
    eng.sharedUniforms.uNightFactor.value = p.nightFactor;
    eng.sharedUniforms.uSepiaFactor.value = p.sepiaFactor;

    eng.skyMat.uniforms.uTopColor.value.set(p.skyTop);
    eng.skyMat.uniforms.uHorizonColor.value.set(p.skyHorizon);
    eng.altarParticleMat.uniforms.uNightFactor.value = p.nightFactor;

    eng.fog.color.set(p.fogColor);
    eng.fog.density = p.fogDensity;
    eng.sun.color.set(p.sunColor);
    eng.sun.intensity = p.sunIntensity;
    eng.updateShadowCamera(true);
    eng.hemi.color.set(p.ambientColor);
    eng.hemi.intensity = p.ambientIntensity;
    eng.scene.environmentIntensity = p.envIntensity;
    eng.renderer.toneMappingExposure = p.exposure;
    eng.baseAltarIntensity = p.altarLightIntensity;
    if (eng.altarLight) {
      eng.altarLight.intensity = p.altarLightIntensity;
    }
  }, [atmosphere]);

  // Keyboard shortcuts: 1-6 viewpoints, H HUD toggle, Esc exit, WASD movement
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      const lower = event.key.toLowerCase();
      if (!event.ctrlKey && !event.metaKey && !event.altKey) {
        keysPressedRef.current.add(lower);
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        if (hudHidden) {
          setHudHidden(false);
        } else if (activeHotspotId) {
          setActiveHotspotId(null);
        } else {
          onExit();
        }
        return;
      }

      if (lower === 'h' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        setHudHidden((prev) => !prev);
        return;
      }

      if (event.code === 'KeyF' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        if (document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {});
        } else {
          void document.documentElement.requestFullscreen?.().catch(() => {});
        }
        return;
      }

      if (
        (event.code === 'Space' || event.code === 'PageDown' || event.code === 'PageUp') &&
        !(event.target instanceof HTMLButtonElement) &&
        !(event.target instanceof HTMLAnchorElement)
      ) {
        event.preventDefault();
        const curIdx = sceneConfig.viewpoints.findIndex((vp) => vp.id === activeViewpointId);
        const delta = event.code === 'PageUp' ? -1 : 1;
        const nextIdx =
          (Math.max(0, curIdx) + delta + sceneConfig.viewpoints.length) %
          sceneConfig.viewpoints.length;
        handleSelectViewpoint(sceneConfig.viewpoints[nextIdx]);
        return;
      }

      const num = Number(event.key);
      if (Number.isInteger(num) && num >= 1 && num <= sceneConfig.viewpoints.length) {
        event.preventDefault();
        handleSelectViewpoint(sceneConfig.viewpoints[num - 1]);
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      keysPressedRef.current.delete(event.key.toLowerCase());
    };

    const handleBlur = () => {
      keysPressedRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hudHidden, activeHotspotId, activeViewpointId, sceneConfig.viewpoints, onExit]);

  const transMeta = TRANSLATION_META[caption.translation];

  return (
    <section
      aria-label={`${sceneConfig.titleKo} 3D 현장 뷰어`}
      className="relative h-full w-full overflow-hidden bg-[#0c0c0f] text-[#f5f5f7]"
    >
      {/* Isolated WebGL canvas layer (strictly below HUD overlays) */}
      <div ref={containerRef} className="relative z-0 isolate h-full w-full" />

      {/* 3D projected hotspot pills — Apple Maps spatial glass callouts */}
      {!loadError && showHotspots && !hudHidden && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {sceneConfig.hotspots.map((hs) => {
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
                onClick={() => handleSelectHotspot(hs)}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  opacity: 0,
                  visibility: 'hidden',
                  willChange: 'transform',
                }}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shadow-lg backdrop-blur-xl transition-opacity [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3.5 ${
                  selected
                    ? 'border-[#e5b869]/80 bg-[#141418]/90 text-[#f5f5f7] ring-1 ring-[#e5b869]/40'
                    : 'border-white/20 bg-[#121216]/68 text-[#f5f5f7]/95 hover:border-white/40 hover:bg-[#141418]/85'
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

      {/* 3D Internal Terrain Labels (default OFF, zero backdrop-blur, 5Hz ray-occluded) */}
      {!loadError && showTerrainLabels && !hudHidden && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {JERUSALEM_TERRAIN_LABELS.map((lbl) => (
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

      {/* Error overlay */}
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
            <p className="mt-2 text-xs leading-relaxed text-[#a1a1a6]">
              {loadError}
            </p>
            <button
              type="button"
              onClick={onExit}
              className="btn-primary-apple mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              3D 지도로 돌아가기
            </button>
          </div>
        </div>
      )}

      {/* Pure 3D View Restore Chip (H key) */}
      {hudHidden && !loadError && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          className="glass-island fixed right-4 bottom-4 z-40 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-[#f5f5f7] transition hover:bg-white/[0.14] [@media(pointer:coarse)]:min-h-11"
        >
          <Eye className="h-3.5 w-3.5 text-[#e5b869]" />
          <span>UI 복원</span>
          <kbd className="text-[10px] text-[#8e8e93]">H</kbd>
        </button>
      )}

      {/* Single-row Balanced Top HUD Bar */}
      {!hudHidden && !loadError && (
        <div className="pointer-events-none absolute top-3 right-3 left-3 z-30 flex flex-nowrap items-center justify-between gap-2 sm:top-4 sm:right-4 sm:left-4">
          {/* Left: Return pill + calm title (telemetry hidden unless ?debug=1) */}
          <div className="glass-island pointer-events-auto flex h-11 min-w-0 shrink items-center gap-2 rounded-full px-2 pr-3.5">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.08] px-3 text-[12px] font-medium whitespace-nowrap text-[#f5f5f7] transition hover:bg-white/[0.16] [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-4"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#e5b869]" />
              <span>지도</span>
            </button>
            <div className="flex min-w-0 items-baseline gap-2 truncate">
              <span className="truncate font-serif text-[13.5px] font-semibold text-[#f5f5f7]">
                {sceneConfig.titleKo}
              </span>
              <span className="hidden rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium whitespace-nowrap text-[#f0d095] md:inline">
                {sceneConfig.eraLabel}
              </span>
              {showDebugTelemetry && (
                <span className="ml-1 hidden text-[10px] text-[#8e8e93] tabular-nums lg:inline">
                  {renderStats.triangles.toLocaleString()} tris · {renderStats.drawCalls} dc
                </span>
              )}
            </div>
          </div>

          {/* Right: Compact single-row controls */}
          <div className="glass-island pointer-events-auto relative flex h-11 shrink-0 flex-nowrap items-center gap-1.5 rounded-full px-2">
            {/* 5-preset icon atmosphere switcher */}
            <div
              className="flex items-center gap-0.5 rounded-full bg-white/[0.07] p-0.5"
              role="group"
              aria-label="분위기 전환"
            >
              {ATMOSPHERE_IDS.map((id) => {
                const active = atmosphere === id;
                const Icon = atmosphereIconMap[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeAtmosphere(id)}
                    aria-pressed={active}
                    aria-label={`${ATMOSPHERE_PRESETS[id].labelKo} 분위기`}
                    title={ATMOSPHERE_PRESETS[id].labelKo}
                    className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 ${
                      active
                        ? 'bg-white/[0.22] text-[#f0d095] shadow-sm'
                        : 'text-[#a1a1a6] hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <span className="hidden h-4 w-px bg-white/[0.12] sm:block" aria-hidden="true" />

            {/* Quality toggle */}
            <div
              role="group"
              aria-label="렌더링 화질 선택"
              className="hidden items-center gap-0.5 rounded-full bg-white/[0.07] p-0.5 sm:flex"
            >
              <button
                type="button"
                onClick={() => setQuality('standard')}
                aria-pressed={quality === 'standard'}
                title="표준 (경량 60fps 권장)"
                className={`h-7 cursor-pointer rounded-full px-2.5 text-[11px] font-medium whitespace-nowrap transition [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-4 ${
                  quality === 'standard'
                    ? 'bg-white/[0.2] text-white'
                    : 'text-[#a1a1a6] hover:text-white'
                }`}
              >
                표준
              </button>
              <button
                type="button"
                onClick={() => setQuality('cinematic')}
                aria-pressed={quality === 'cinematic'}
                title="시네마틱 (고해상도 지형·2048px 그림자)"
                className={`h-7 cursor-pointer rounded-full px-2.5 text-[11px] font-medium whitespace-nowrap transition [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-4 ${
                  quality === 'cinematic'
                    ? 'bg-white/[0.2] text-[#f0d095]'
                    : 'text-[#a1a1a6] hover:text-white'
                }`}
              >
                고화질
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowHotspots((prev) => !prev)}
              aria-pressed={showHotspots}
              aria-label="핫스팟 핀 표시 전환"
              title={showHotspots ? '핀 숨기기' : '핀 표시'}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 ${
                showHotspots
                  ? 'bg-white/[0.14] text-[#e5b869]'
                  : 'text-[#a1a1a6] hover:bg-white/[0.1] hover:text-white'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowTerrainLabels((prev) => !prev)}
              aria-pressed={showTerrainLabels}
              aria-label="지형명 라벨 표시 전환"
              title="3D 지형명 표시 (기본 꺼짐)"
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 ${
                showTerrainLabels
                  ? 'bg-white/[0.16] text-[#f0d095]'
                  : 'text-[#a1a1a6] hover:bg-white/[0.1] hover:text-white'
              }`}
            >
              <Mountain className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowControlsTip((prev) => !prev)}
              aria-expanded={showControlsTip}
              aria-label="조작 방법 안내"
              title="드래그 회전 · 휠 줌 · WASD 이동"
              className={`hidden h-8 w-8 cursor-pointer items-center justify-center rounded-full transition sm:flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 ${
                showControlsTip
                  ? 'bg-white/[0.16] text-[#f5f5f7]'
                  : 'text-[#a1a1a6] hover:bg-white/[0.1] hover:text-white'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                const eng = engineRefs.current;
                if (!eng) return;
                void captureThreeSlidePng({
                  renderAndGetCanvas: () => {
                    eng.renderer.render(eng.scene, eng.camera);
                    return eng.renderer.domElement;
                  },
                  title: caption.title,
                  subtitle: `${sceneConfig.eraLabel} · ${caption.subtitle}`,
                  verseRef: caption.verseRef,
                  verseText: caption.verseText,
                });
              }}
              aria-label="슬라이드 저장 (16:9 PNG)"
              title="16:9 슬라이드 PNG 저장 (1920×1080)"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#e5e5ea] transition hover:bg-white/[0.12] hover:text-white [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
            >
              <Camera className="h-3.5 w-3.5 text-[#e5b869]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setHudHidden(true)}
              aria-label="모든 UI 숨기기"
              title="순수 3D 뷰 (H)"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#a1a1a6] transition hover:bg-white/[0.1] hover:text-white [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>

            {showControlsTip && (
              <div className="glass-popover apple-enter absolute top-full right-0 mt-2 w-60 rounded-2xl p-3 text-[11.5px] leading-relaxed text-[#d1d1d6]">
                <p className="font-semibold text-[#f5f5f7]">카메라 조작</p>
                <ul className="mt-1.5 space-y-1 text-[#a1a1a6]">
                  <li>• 드래그: 시점 회전</li>
                  <li>• 휠: 확대/축소 (최소 12m)</li>
                  <li>• WASD / 화살표: 수평 이동</li>
                  <li>• 숫자 1–{sceneConfig.viewpoints.length}: 핵심 시점 · H: UI 숨김</li>
                </ul>
                <p className="mt-2 border-t border-white/[0.08] pt-1.5 text-[10.5px] leading-snug text-[#8e8e93]">
                  고증 안내: AD 30년경 기준. 십자가·굴림돌은 원거리 식별을 위해 확대 표현했으며, 미크베·안토니아 계단은 유적 기반 단순화 배치입니다.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Viewpoint Switcher + Keynote Scripture Card */}
      {!hudHidden && !loadError && (
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-30 flex flex-col items-center gap-2 sm:right-4 sm:bottom-4 sm:left-4">
          {/* 6 Curated Viewpoints — serene frosted Apple pill bar */}
          <div
            role="group"
            aria-label="1세기 예루살렘 핵심 시점"
            className="glass-island no-scrollbar pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full p-1"
          >
            {sceneConfig.viewpoints.map((vp) => {
              const active = !activeHotspotId && activeViewpointId === vp.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectViewpoint(vp)}
                  className={`inline-flex h-8 shrink-0 cursor-pointer items-center rounded-full px-3.5 text-[11.5px] font-medium whitespace-nowrap transition-all duration-200 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-4 ${
                    active
                      ? 'btn-primary-apple'
                      : 'text-[#d1d1d6] hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {vp.labelKo}
                </button>
              );
            })}
          </div>

          {/* Clean Scripture Subtitle Card (zero dev/keyboard clutter) */}
          <div className="glass-panel apple-enter pointer-events-auto w-full max-w-2xl rounded-3xl px-5 py-4 sm:px-7 sm:py-4.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h3 className="font-serif text-[16.5px] font-semibold text-[#f5f5f7] sm:text-[18px]">
                    {caption.title}
                  </h3>
                  <span className="text-[11.5px] text-[#8e8e93]">
                    {caption.subtitle}
                  </span>
                </div>
                <blockquote className="mt-2 font-serif text-[15px] leading-[1.68] text-[#f5f5f7] sm:text-[16.5px]">
                  “{caption.verseText}”
                </blockquote>
                <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px]">
                  <span className="font-medium text-[#f0d095]">
                    {caption.verseRef}
                  </span>
                  <span className="text-[#6e6e73]">· {transMeta.labelKo}</span>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5">
                {activeHotspot && (
                  <button
                    type="button"
                    onClick={() => setActiveHotspotId(null)}
                    aria-label="핫스팟 닫기"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#a1a1a6] transition hover:bg-white/[0.15] hover:text-white [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowInsight((prev) => !prev)}
                  aria-expanded={showInsight}
                  className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium whitespace-nowrap transition [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-4 ${
                    showInsight
                      ? 'bg-white/[0.16] text-[#f0d095]'
                      : 'bg-white/[0.06] text-[#d1d1d6] hover:bg-white/[0.12] hover:text-white'
                  }`}
                >
                  <Sparkles className="h-3 w-3 text-[#e5b869]" />
                  <span>왜 이곳?</span>
                </button>
              </div>
            </div>

            {showInsight && (
              <p className="apple-enter mt-2.5 border-l-2 border-[#e5b869]/55 pl-3 text-[12px] leading-relaxed text-[#d1d1d6]">
                {caption.youthInsight}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default JerusalemSceneViewer;
