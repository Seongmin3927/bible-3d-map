import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  AlertCircle,
  ArrowLeft,
  Compass,
  Eye,
  EyeOff,
  Loader2,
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

export interface JerusalemSceneViewerProps {
  scene: BiblicalSceneConfig;
  atmosphere: AtmospherePreset;
  onChangeAtmosphere: (preset: AtmospherePreset) => void;
  onExit: () => void;
}

interface LightingConfig {
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  altarLightIntensity: number;
  exposure: number;
}

const SCENE_LIGHTING: Record<AtmospherePreset, LightingConfig> = {
  day: {
    skyTop: '#2f65a3',
    skyHorizon: '#dfe9f3',
    fogColor: '#d9cbb5',
    fogDensity: 0.00038,
    sunColor: '#fff5e0',
    sunIntensity: 2.35,
    sunPos: [950, 1200, 620],
    hemiSky: '#c7ddf5',
    hemiGround: '#8b6f4e',
    hemiIntensity: 1.05,
    altarLightIntensity: 600,
    exposure: 1.02,
  },
  dawn: {
    skyTop: '#314f7c',
    skyHorizon: '#f2c3a4',
    fogColor: '#c9a99c',
    fogDensity: 0.00055,
    sunColor: '#ffd4ab',
    sunIntensity: 1.75,
    sunPos: [1400, 420, -280],
    hemiSky: '#9fb4d8',
    hemiGround: '#6b5344',
    hemiIntensity: 0.88,
    altarLightIntensity: 2200,
    exposure: 1.0,
  },
  sunset: {
    skyTop: '#3a3052',
    skyHorizon: '#f08a4b',
    fogColor: '#b97b55',
    fogDensity: 0.00048,
    sunColor: '#ffae66',
    sunIntensity: 2.15,
    sunPos: [-1450, 380, 160],
    hemiSky: '#d49a7c',
    hemiGround: '#593d2d',
    hemiIntensity: 0.82,
    altarLightIntensity: 3800,
    exposure: 1.04,
  },
  night: {
    skyTop: '#071120',
    skyHorizon: '#1c2f4d',
    fogColor: '#132036',
    fogDensity: 0.00052,
    sunColor: '#9fbfff',
    sunIntensity: 0.65,
    sunPos: [700, 1100, -500],
    hemiSky: '#476594',
    hemiGround: '#1b1d24',
    hemiIntensity: 0.55,
    altarLightIntensity: 9500,
    exposure: 0.96,
  },
  sepia: {
    skyTop: '#5e4c36',
    skyHorizon: '#d9c095',
    fogColor: '#c3a97f',
    fogDensity: 0.00048,
    sunColor: '#f7deb0',
    sunIntensity: 1.95,
    sunPos: [1050, 820, 460],
    hemiSky: '#e0c9a2',
    hemiGround: '#6d5438',
    hemiIntensity: 0.95,
    altarLightIntensity: 2000,
    exposure: 0.98,
  },
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function createSkyDome(initial: LightingConfig): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
} {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(initial.skyTop) },
      bottomColor: { value: new THREE.Color(initial.skyHorizon) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = clamp(pow(max(h, 0.0), 0.65), 0.0, 1.0);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5200, 24, 16), material);
  return { mesh, material };
}

function disposeObject3D(root: THREE.Object3D): void {
  const disposedGeoms = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      if (obj.geometry && !disposedGeoms.has(obj.geometry)) {
        disposedGeoms.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat || disposedMats.has(mat)) continue;
        disposedMats.add(mat);
        const rec = mat as unknown as Record<string, unknown>;
        for (const value of Object.values(rec)) {
          if (value instanceof THREE.Texture && !disposedTex.has(value)) {
            disposedTex.add(value);
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

interface ProjectedHotspot {
  id: string;
  x: number;
  y: number;
  visible: boolean;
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

  const flyAnimRef = useRef<{
    startTime: number;
    duration: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
  } | null>(null);

  const engineRefs = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    sun: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
    fog: THREE.FogExp2;
    skyMat: THREE.ShaderMaterial;
    altarLight: THREE.PointLight | null;
    renderer: THREE.WebGLRenderer;
    baseAltarIntensity: number;
  } | null>(null);

  const [loadProgress, setLoadProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeViewpointId, setActiveViewpointId] = useState<string>(
    sceneConfig.defaultViewpointId,
  );
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [showHotspots, setShowHotspots] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);
  const [showInsight, setShowInsight] = useState(false);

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

  // Initialize Three.js WebGL scene (strict 1-context lifecycle + full dispose)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId: number | null = null;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const initialLight = SCENE_LIGHTING[atmosphere];
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(initialLight.fogColor, initialLight.fogDensity);
    scene.fog = fog;
    scene.background = new THREE.Color(initialLight.fogColor);

    const camera = new THREE.PerspectiveCamera(48, width / height, 2, 12000);
    const defaultVp =
      sceneConfig.viewpoints.find((vp) => vp.id === sceneConfig.defaultViewpointId) ??
      sceneConfig.viewpoints[0];
    camera.position.set(...defaultVp.cameraPosition);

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

    // Cap pixel ratio at 1.5 to protect Intel UHD / 8GB RAM laptops
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialLight.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...defaultVp.cameraTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.maxPolarAngle = Math.PI * 0.488;
    controls.minDistance = 42;
    controls.maxDistance = 2400;
    controls.update();

    const cancelFlight = () => {
      flyAnimRef.current = null;
    };
    controls.addEventListener('start', cancelFlight);

    // Sky dome
    const skyDome = createSkyDome(initialLight);
    scene.add(skyDome.mesh);

    // Lightweight dignified lighting (1 directional + 1 hemisphere + altar glow)
    const hemi = new THREE.HemisphereLight(
      initialLight.hemiSky,
      initialLight.hemiGround,
      initialLight.hemiIntensity,
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(initialLight.sunColor, initialLight.sunIntensity);
    sun.position.set(...initialLight.sunPos);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 100;
    sun.shadow.camera.far = 3800;
    const sc = 1150;
    sun.shadow.camera.left = -sc;
    sun.shadow.camera.right = sc;
    sun.shadow.camera.top = sc;
    sun.shadow.camera.bottom = -sc;
    sun.shadow.bias = -0.0007;
    scene.add(sun);

    let altarLight: THREE.PointLight | null = null;
    if (sceneConfig.altarLightPosition) {
      altarLight = new THREE.PointLight(
        '#ff9233',
        initialLight.altarLightIntensity,
        240,
        1.6,
      );
      altarLight.position.set(...sceneConfig.altarLightPosition);
      scene.add(altarLight);
    }

    engineRefs.current = {
      camera,
      controls,
      sun,
      hemi,
      fog,
      skyMat: skyDome.material,
      altarLight,
      renderer,
      baseAltarIntensity: initialLight.altarLightIntensity,
    };

    // Load Draco-compressed GLB model from local /draco/ decoder
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(sceneConfig.dracoPath);
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    setLoadError(null);
    setLoaded(false);
    setLoadProgress(0);

    gltfLoader.load(
      sceneConfig.glbUrl,
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const root = gltf.scene;
        root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const isTerrain = obj.name.includes('Terrain');
          obj.castShadow = !isTerrain;
          obj.receiveShadow = true;

          // Subtle runtime material tuning for richer rock & water realism
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
            if (mat.name === 'GolgothaRock') {
              mat.color.set('#7a6249');
              mat.roughness = 0.96;
            } else if (mat.name === 'SiloamWater') {
              mat.color.set('#126073');
              mat.roughness = 0.1;
              mat.metalness = 0.28;
            } else if (mat.name === 'TempleGold') {
              mat.metalness = 0.9;
              mat.roughness = 0.24;
            }
          }
        });
        scene.add(root);
        setLoadProgress(100);
        setLoaded(true);
      },
      (progress) => {
        if (disposed) return;
        if (progress.total > 0) {
          setLoadProgress(Math.min(99, Math.round((progress.loaded / progress.total) * 100)));
        }
      },
      (error) => {
        if (disposed) return;
        console.error('Failed to load GLB scene:', error);
        setLoadError('3D 현장 모델 파일을 불러오지 못했습니다. 지도로 돌아가 다시 시도해 주세요.');
      },
    );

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
    let lastTs = performance.now();

    const animate = (ts: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(0.06, (ts - lastTs) / 1000);
      lastTs = ts;

      // Smooth eased viewpoint/hotspot flight
      const fly = flyAnimRef.current;
      if (fly) {
        const rawT = Math.min(1, (ts - fly.startTime) / fly.duration);
        const eased = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
        camera.position.lerpVectors(fly.fromPos, fly.toPos, eased);
        controls.target.lerpVectors(fly.fromTarget, fly.toTarget, eased);
        if (rawT >= 1) {
          flyAnimRef.current = null;
        }
      }

      // WASD / Arrow smooth horizontal exploration
      const keys = keysPressedRef.current;
      if (keys.size > 0 && !flyAnimRef.current) {
        const speed = 220 * dt;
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
          // Keep camera inside diorama bounds
          camera.position.x = THREE.MathUtils.clamp(camera.position.x, -1250, 1250);
          camera.position.z = THREE.MathUtils.clamp(camera.position.z, -1250, 1250);
        }
      }

      // Gentle warm altar fire flicker
      const eng = engineRefs.current;
      if (eng?.altarLight) {
        const flicker = 0.88 + 0.12 * Math.sin(ts * 0.0075) * Math.cos(ts * 0.013);
        eng.altarLight.intensity = eng.baseAltarIntensity * flicker;
      }

      controls.update();
      renderer.render(scene, camera);

      // Update projected 2D hotspot pills directly via DOM refs (zero React re-render overhead!)
      const cw = container.clientWidth || width;
      const ch = container.clientHeight || height;
      for (const hs of sceneConfig.hotspots) {
        const el = hotspotRefs.current.get(hs.id);
        if (!el) continue;
        tempVec.set(hs.position[0], hs.position[1], hs.position[2]);
        tempVec.project(camera);
        const projected: ProjectedHotspot = {
          id: hs.id,
          x: (tempVec.x * 0.5 + 0.5) * cw,
          y: (-tempVec.y * 0.5 + 0.5) * ch,
          visible: tempVec.z >= -1 && tempVec.z <= 1,
        };
        if (
          !projected.visible ||
          projected.x < -80 ||
          projected.x > cw + 80 ||
          projected.y < -40 ||
          projected.y > ch + 40
        ) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        } else {
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${projected.x.toFixed(1)}px, ${projected.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      engineRefs.current = null;
      flyAnimRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', cancelFlight);
      controls.dispose();
      dracoLoader.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        // Ignore if context already lost
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Intentionally initialize once per sceneConfig.glbUrl
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneConfig.glbUrl]);

  // Sync atmosphere preset live without reloading the GLB
  useEffect(() => {
    const eng = engineRefs.current;
    if (!eng) return;
    const cfg = SCENE_LIGHTING[atmosphere];
    eng.skyMat.uniforms.topColor.value.set(cfg.skyTop);
    eng.skyMat.uniforms.bottomColor.value.set(cfg.skyHorizon);
    eng.fog.color.set(cfg.fogColor);
    eng.fog.density = cfg.fogDensity;
    eng.sun.color.set(cfg.sunColor);
    eng.sun.intensity = cfg.sunIntensity;
    eng.sun.position.set(...cfg.sunPos);
    eng.hemi.color.set(cfg.hemiSky);
    eng.hemi.groundColor.set(cfg.hemiGround);
    eng.hemi.intensity = cfg.hemiIntensity;
    eng.renderer.toneMappingExposure = cfg.exposure;
    eng.baseAltarIntensity = cfg.altarLightIntensity;
    if (eng.altarLight) {
      eng.altarLight.intensity = cfg.altarLightIntensity;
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
      {/* Isolated WebGL canvas layer (always strictly below HUD overlays) */}
      <div ref={containerRef} className="relative z-0 isolate h-full w-full" />

      {/* 3D projected hotspot pills (z-10, strictly below toolbars/subtitles) */}
      {loaded && showHotspots && !hudHidden && (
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
                className={`group flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shadow-xl backdrop-blur-md transition-colors ${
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

      {/* Loading overlay */}
      {!loaded && !loadError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-stone-950/92 backdrop-blur-sm">
          <div className="w-72 rounded-2xl border border-amber-400/30 bg-stone-900/90 p-6 text-center shadow-2xl">
            <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-amber-400" />
            <h2 className="font-serif text-base font-bold text-amber-200">
              {sceneConfig.titleKo}
            </h2>
            <p className="mt-1 text-xs text-stone-400">
              3D 디오라마 불러오는 중 ({loadProgress}%) · {sceneConfig.modelSizeLabel}
            </p>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className="h-full rounded-full bg-amber-400 transition-all duration-150"
                style={{ width: `${Math.max(8, loadProgress)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Error overlay */}
      {loadError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-stone-950/92 p-6 backdrop-blur-sm">
          <div className="max-w-sm rounded-2xl border border-rose-500/40 bg-stone-900/95 p-6 text-center shadow-2xl">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-rose-400" />
            <h2 className="font-serif text-base font-semibold text-stone-100">
              3D 현장 로드 실패
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-400">{loadError}</p>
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
          className="fixed right-4 bottom-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-stone-600/70 bg-stone-950/75 px-3.5 py-2 text-xs font-semibold text-stone-200 shadow-2xl backdrop-blur-md transition hover:border-amber-400/60 hover:text-amber-200"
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
              className="inline-flex items-center gap-1 rounded-xl border border-amber-400/45 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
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
              <p className="text-[10.5px] text-stone-400">
                {sceneConfig.eraLabel} · {sceneConfig.modelTriangles.toLocaleString()} tris
              </p>
            </div>
          </div>

          {/* Right: Atmosphere presets + hotspot toggle + hide HUD */}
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
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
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

            <button
              type="button"
              onClick={() => setShowHotspots((prev) => !prev)}
              aria-pressed={showHotspots}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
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
              className="inline-flex h-8 items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-900/80 px-2 text-[11px] font-semibold text-stone-300 transition hover:border-amber-400/40 hover:text-amber-200"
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
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11.5px] font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-amber-400 text-stone-950 shadow-sm'
                      : 'text-stone-300 hover:bg-stone-800 hover:text-amber-100'
                  }`}
                >
                  <span
                    className={`rounded px-1 text-[10px] font-bold ${
                      active ? 'bg-stone-950/20 text-stone-950' : 'bg-stone-800 text-stone-400'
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
                  <span className="font-semibold text-amber-300">— {caption.verseRef}</span>
                  <span
                    className={`rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${transMeta.badgeClass}`}
                  >
                    {transMeta.labelKo}
                  </span>
                  <span className="hidden text-stone-500 sm:inline">
                    · 드래그 회전 / 휠 줌 / WASD 이동
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5">
                {activeHotspot && (
                  <button
                    type="button"
                    onClick={() => setActiveHotspotId(null)}
                    aria-label="핫스팟 닫기"
                    className="rounded-lg p-1 text-stone-400 transition hover:bg-stone-800 hover:text-stone-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowInsight((prev) => !prev)}
                  aria-expanded={showInsight}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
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
