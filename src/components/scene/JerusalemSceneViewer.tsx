import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertCircle,
  ArrowLeft,
  Compass,
  Eye,
  EyeOff,
  MapPin,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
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
        m.dispose();
      }
    }
  });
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
  const keysPressedRef = useRef<Set<string>>(new Set());
  const activeHotspotIdRef = useRef<string | null>(null);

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
  const [renderStats, setRenderStats] = useState({ triangles: 0, drawCalls: 0 });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeViewpointId, setActiveViewpointId] = useState<string>(
    sceneConfig.defaultViewpointId,
  );
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [showHotspots, setShowHotspots] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);
  const [showInsight, setShowInsight] = useState(false);

  activeHotspotIdRef.current = activeHotspotId;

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
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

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
    pmremGenerator.compileEquirectangularShader();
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
    sun.shadow.camera.near = 100;
    sun.shadow.camera.far = 4200;
    let currentShadowExtent = 1120;
    sun.shadow.camera.left = -currentShadowExtent;
    sun.shadow.camera.right = currentShadowExtent;
    sun.shadow.camera.top = currentShadowExtent;
    sun.shadow.camera.bottom = -currentShadowExtent;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.08;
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
      scene.environment = null;
      envRT.dispose();
      pmremGenerator.dispose();
      controls.dispose();
      renderer.dispose();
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
        if (dist <= 260 + h) return 280;
        if (dist <= 650) return 540;
        return 1120;
      }
      if (current === 540) {
        if (dist <= 260 - h) return 280;
        if (dist <= 650 + h) return 540;
        return 1120;
      }
      if (dist <= 260 - h) return 280;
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
    };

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
      } else {
        updateShadowCamera(false);
      }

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
          camera.position.x = THREE.MathUtils.clamp(camera.position.x, -1240, 1240);
          camera.position.z = THREE.MathUtils.clamp(camera.position.z, -1240, 1240);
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
          item.el.style.pointerEvents = 'none';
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
          item.el.style.pointerEvents = 'none';
        } else {
          item.el.style.opacity = '1';
          item.el.style.pointerEvents = 'auto';
          item.el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
          placedBoxes.push(box);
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
  }, [quality, sceneConfig.placeId]);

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
      keysPressedRef.current.add(lower);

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
  }, [hudHidden, activeHotspotId, sceneConfig.viewpoints, onExit]);

  const transMeta = TRANSLATION_META[caption.translation];

  return (
    <section
      aria-label={`${sceneConfig.titleKo} 3D 현장 뷰어`}
      className="relative h-full w-full overflow-hidden bg-stone-950 text-stone-100"
    >
      {/* Isolated WebGL canvas layer (strictly below HUD overlays) */}
      <div ref={containerRef} className="relative z-0 isolate h-full w-full" />

      {/* 3D projected hotspot pills with smart overlap decluttering */}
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
                onClick={() => handleSelectHotspot(hs)}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  opacity: 0,
                  willChange: 'transform',
                }}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shadow-xl backdrop-blur-md transition-opacity ${
                  selected
                    ? 'border-amber-300 bg-stone-950/95 text-amber-200 ring-2 ring-amber-400/45'
                    : 'border-stone-500/60 bg-stone-950/78 text-stone-100 hover:border-amber-300 hover:text-amber-200'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full ring-1 ring-white/60"
                  style={{ backgroundColor: hs.accentColor }}
                />
                <span>{hs.titleKo}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Error overlay */}
      {loadError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-stone-950/92 p-6 backdrop-blur-sm">
          <div className="max-w-sm rounded-2xl border border-rose-500/40 bg-stone-900/95 p-6 text-center shadow-2xl">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-rose-400" />
            <h2 className="font-serif text-base font-semibold text-stone-100">
              3D 현장 초기화 실패
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-400">
              {loadError}
            </p>
            <button
              type="button"
              onClick={onExit}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              3D 지도로 돌아가기
            </button>
          </div>
        </div>
      )}

      {/* Pure 3D View Restore Chip (H key) */}
      {hudHidden && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          className="fixed right-4 bottom-4 z-40 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-600/70 bg-stone-950/75 px-3.5 py-2 text-xs font-semibold text-stone-200 shadow-2xl backdrop-blur-md transition hover:border-amber-400/60 hover:text-amber-200"
        >
          <Eye className="h-3.5 w-3.5 text-amber-400" />
          <span>UI 복원</span>
          <kbd className="rounded border border-stone-700 bg-stone-800/80 px-1 py-0.5 text-[10px] text-stone-400">
            H
          </kbd>
        </button>
      )}

      {/* Top HUD Bar */}
      {!hudHidden && (
        <div className="pointer-events-none absolute top-3 right-3 left-3 z-30 flex flex-wrap items-start justify-between gap-2 sm:top-4 sm:right-4 sm:left-4">
          {/* Left: Return to Globe + Title */}
          <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-700/65 bg-stone-950/84 px-2.5 py-2 shadow-2xl backdrop-blur-md">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-400/45 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>지도로 돌아가기</span>
            </button>
            <div className="hidden pr-1 sm:block">
              <div className="flex items-center gap-1.5">
                <Compass className="h-3.5 w-3.5 text-amber-400" />
                <span className="font-serif text-sm font-bold text-amber-100">
                  {sceneConfig.titleKo}
                </span>
              </div>
              <p className="text-[10.5px] text-stone-400 tabular-nums">
                GLSL 실시간 셰이더 · {renderStats.triangles.toLocaleString()} tris ·{' '}
                {renderStats.drawCalls} draw calls
              </p>
            </div>
          </div>

          {/* Right: Atmosphere + Quality + Hotspot + Hide HUD */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-stone-700/65 bg-stone-950/84 p-1.5 shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-0.5 rounded-xl border border-stone-800 bg-stone-900/80 p-0.5">
              <Sun className="mx-1 h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              {ATMOSPHERE_IDS.map((id) => {
                const active = atmosphere === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeAtmosphere(id)}
                    aria-pressed={active}
                    className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                      active
                        ? 'bg-amber-400 text-stone-950'
                        : 'text-stone-300 hover:bg-stone-800 hover:text-stone-100'
                    }`}
                  >
                    {ATMOSPHERE_PRESETS[id].shortLabelKo}
                  </button>
                );
              })}
            </div>

            {/* Quality toggle */}
            <div
              role="group"
              aria-label="렌더링 화질 선택"
              className="flex items-center rounded-xl border border-stone-800 bg-stone-900/80 p-0.5"
            >
              <button
                type="button"
                onClick={() => setQuality('standard')}
                aria-pressed={quality === 'standard'}
                title="Intel UHD 노트북 권장 (60fps 경량)"
                className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                  quality === 'standard'
                    ? 'bg-stone-200 text-stone-950'
                    : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                표준
              </button>
              <button
                type="button"
                onClick={() => setQuality('cinematic')}
                aria-pressed={quality === 'cinematic'}
                title="고해상도 지형·2048px 그림자·고밀도 가옥/숲"
                className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                  quality === 'cinematic'
                    ? 'bg-amber-400 text-stone-950'
                    : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                시네마틱
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowHotspots((prev) => !prev)}
              aria-pressed={showHotspots}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                showHotspots
                  ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                  : 'border-stone-700/80 bg-stone-900/80 text-stone-400 hover:text-stone-200'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>핀</span>
            </button>

            <button
              type="button"
              onClick={() => setHudHidden(true)}
              aria-label="모든 UI 숨기기"
              title="순수 3D 뷰 (H)"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-900/80 px-2 text-[11px] font-semibold text-stone-300 transition hover:border-amber-400/40 hover:text-amber-200"
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span className="hidden md:inline">숨기기</span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Viewpoint Switcher + Cinematic Subtitle Bar */}
      {!hudHidden && (
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-30 flex flex-col items-center gap-2 sm:right-4 sm:bottom-4 sm:left-4">
          {/* 6 Curated Viewpoints */}
          <div
            role="tablist"
            aria-label="1세기 예루살렘 핵심 시점"
            className="thin-scroll pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-stone-700/65 bg-stone-950/84 p-1.5 shadow-2xl backdrop-blur-md"
          >
            {sceneConfig.viewpoints.map((vp, idx) => {
              const active = !activeHotspotId && activeViewpointId === vp.id;
              return (
                <button
                  key={vp.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectViewpoint(vp)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11.5px] font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-amber-400 text-stone-950 shadow-sm'
                      : 'text-stone-300 hover:bg-stone-800 hover:text-amber-100'
                  }`}
                >
                  <span
                    className={`rounded px-1 text-[10px] font-bold ${
                      active
                        ? 'bg-stone-950/20 text-stone-950'
                        : 'bg-stone-800 text-stone-400'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span>{vp.labelKo}</span>
                </button>
              );
            })}
          </div>

          {/* Cinematic Verse Subtitle Card */}
          <div className="pointer-events-auto w-full max-w-3xl rounded-2xl border border-amber-400/35 bg-stone-950/88 px-4 py-3 shadow-2xl backdrop-blur-md sm:px-5 sm:py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif text-base font-bold text-amber-200 sm:text-lg">
                    {caption.title}
                  </h3>
                  <span className="text-[11px] font-medium text-stone-400">
                    {caption.subtitle}
                  </span>
                </div>
                <blockquote className="mt-1.5 font-serif text-[14.5px] leading-relaxed text-stone-100 sm:text-[16px]">
                  “{caption.verseText}”
                </blockquote>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-semibold text-amber-300">
                    — {caption.verseRef}
                  </span>
                  <span
                    className={`rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${transMeta.badgeClass}`}
                  >
                    {transMeta.labelKo}
                  </span>
                  <span className="hidden text-stone-500 sm:inline">
                    · 드래그 회전 / 휠 줌(최소 12m 초근접) / WASD 이동
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5">
                {activeHotspot && (
                  <button
                    type="button"
                    onClick={() => setActiveHotspotId(null)}
                    aria-label="핫스팟 닫기"
                    className="cursor-pointer rounded-lg p-1 text-stone-400 transition hover:bg-stone-800 hover:text-stone-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowInsight((prev) => !prev)}
                  aria-expanded={showInsight}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                    showInsight
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-stone-700/80 bg-stone-900/80 text-stone-300 hover:border-amber-400/40 hover:text-amber-200'
                  }`}
                >
                  <Sparkles className="h-3 w-3 text-amber-400" />
                  <span>왜 이곳?</span>
                </button>
              </div>
            </div>

            {showInsight && (
              <p className="mt-2.5 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-100">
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
