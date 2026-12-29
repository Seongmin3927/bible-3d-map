import * as THREE from 'three';
import type { BuiltSceneWorld, ShellQuality } from '../../shared/SceneViewerShell';
import { addDetailedHouse, addPitchedTent } from '../../shared/sharedEffects';
import {
  StaticBoxBatcher,
  computeMeshStats,
  createWorldScaledBoxGeometry,
} from '../../shared/sharedGeometry';
import {
  createAltarSmokeAndEmbers,
  createLimestoneTerrainMaterial,
  type ShaderLightingUniforms,
} from '../../shared/sharedShaders';
import { createMarbleTextureSet } from '../../shared/sharedTextures';
import { buildTerrainGeometry } from '../../jerusalemHeightfield';
import {
  GIHON_SPRING_X,
  GIHON_SPRING_Z,
  GIHON_WATER_Y,
  SILOAM_CENTER_X,
  SILOAM_CENTER_Z,
  SILOAM_TERRACE_Y,
  createJerusalemHeightfield,
} from '../../jerusalemMath';
import { addFirstTempleComplex } from './solomonTemple';

export const BROAD_WALL_POS = { x: -370, z: 255, thicknessM: 7.0, lengthM: 120 } as const;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildHezekiahWorld(
  quality: ShellQuality,
  sharedUniforms: ShaderLightingUniforms,
  getSiegeHighlight: () => boolean = () => false,
): BuiltSceneWorld {
  const heightfield = createJerusalemHeightfield('hezekiah');
  const getH = heightfield.getHeight;
  const group = new THREE.Group();
  const batcher = new StaticBoxBatcher();

  const segs = quality === 'cinematic' ? 176 : 128;
  const terrainMat = createLimestoneTerrainMaterial(sharedUniforms, 0.0);
  const terrainMesh = new THREE.Mesh(buildTerrainGeometry(segs, getH), terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const ashlarTex = createMarbleTextureSet(2, 2);
  const mats = {
    limestone: new THREE.MeshStandardMaterial({ color: '#ddd0b6', roughness: 0.85, metalness: 0.02, ...ashlarTex }),
    limestoneDark: new THREE.MeshStandardMaterial({ color: '#a8997e', roughness: 0.92, metalness: 0.01 }),
    cedar: new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.82, metalness: 0.04 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d8aa43', roughness: 0.3, metalness: 0.86 }),
    bronze: new THREE.MeshStandardMaterial({ color: '#8f6232', roughness: 0.38, metalness: 0.78 }),
    plaster: new THREE.MeshStandardMaterial({ color: '#e2d7c2', roughness: 0.88, metalness: 0.01 }),
  };

  // Reuse First Temple module (unchanged Solomon temple structure!)
  const { altarPos } = addFirstTempleComplex(group, batcher, getH, mats, {
    includeSolomonPalace: true,
    includeCourtWall: true,
  });

  // Broad Wall at (-370, +255) — 7m thick defensive rampart against Assyria (Isa 22:10)
  const bwY = getH(BROAD_WALL_POS.x, BROAD_WALL_POS.z);
  batcher.add(
    group,
    createWorldScaledBoxGeometry(BROAD_WALL_POS.lengthM, 18, BROAD_WALL_POS.thicknessM, 12),
    BROAD_WALL_POS.x,
    bwY + 4,
    BROAD_WALL_POS.z,
    mats.limestoneDark,
    0.18,
  );
  // Expanded Western Hill (Mishneh) fortification ring
  const wallPts: ReadonlyArray<[number, number]> = [
    [-76, 62], [-310, 145], [-430, 265], [-465, 510], [-360, 725],
    [-110, 845], [-10, 825], [68, 560], [74, 290], [76, 62],
  ];
  for (let i = 0; i < wallPts.length - 1; i += 1) {
    const [x0, z0] = wallPts[i];
    const [x1, z1] = wallPts[i + 1];
    const spanLen = Math.hypot(x1 - x0, z1 - z0);
    const subCount = Math.max(1, Math.ceil(spanLen / 24));
    for (let s = 0; s < subCount; s += 1) {
      const t0 = s / subCount;
      const t1 = (s + 1) / subCount;
      const sx0 = x0 + (x1 - x0) * t0;
      const sz0 = z0 + (z1 - z0) * t0;
      const sx1 = x0 + (x1 - x0) * t1;
      const sz1 = z0 + (z1 - z0) * t1;
      const len = Math.hypot(sx1 - sx0, sz1 - sz0);
      const mx = (sx0 + sx1) * 0.5;
      const mz = (sz0 + sz1) * 0.5;
      const minY = Math.min(getH(sx0, sz0), getH(mx, mz), getH(sx1, sz1));
      const maxY = Math.max(getH(sx0, sz0), getH(mx, mz), getH(sx1, sz1));
      const h = maxY - minY + 18;
      batcher.add(
        group,
        createWorldScaledBoxGeometry(len + 4, h, 5.2, 10),
        mx,
        minY + h * 0.5 - 6,
        mz,
        mats.limestoneDark,
        -Math.atan2(sz1 - sz0, sx1 - sx0),
      );
    }
  }

  // City of David + dense Western Hill refugee housing w/ doorways, windows & pergolas!
  const mDark = new THREE.MeshStandardMaterial({ color: '#1f1914', roughness: 0.96 });
  const rng = mulberry32(701);
  for (let i = 0; i < 130; i += 1) {
    const inWest = i >= 50;
    const hx = inWest ? -405 + rng() * 290 : -45 + rng() * 96;
    const hz = inWest ? 275 + rng() * 420 : 210 + rng() * 520;
    const hy = getH(hx, hz);
    addDetailedHouse(
      group,
      batcher,
      hx,
      hy,
      hz,
      8 + rng() * 8.5,
      8 + rng() * 7.5,
      4.2 + rng() * 4.5,
      (rng() - 0.5) * 0.4,
      rng() > 0.35 ? mats.plaster : mats.limestoneDark,
      mats.limestone,
      mats.limestoneDark,
      mDark,
      { pergola: i % 5 === 0, woodMat: mats.cedar, skirtDepth: 12 },
    );
  }

  // Hezekiah's Tunnel glowing cyan surface route markers: Gihon (80, 555) Y=24.3 -> Siloam (-40, 815) Y=23.96
  const mTunnel = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });
  const mWater = new THREE.MeshStandardMaterial({ color: '#2b7b94', roughness: 0.25, metalness: 0.15 });
  const gihonWater = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 1.2, 16), mWater);
  gihonWater.position.set(GIHON_SPRING_X, GIHON_WATER_Y - 0.4, GIHON_SPRING_Z);
  group.add(gihonWater);
  const siloamWater = new THREE.Mesh(new THREE.BoxGeometry(28, 1.2, 34), mWater);
  siloamWater.position.set(SILOAM_CENTER_X, SILOAM_TERRACE_Y + 1.5, SILOAM_CENTER_Z);
  group.add(siloamWater);

  const tunnelPts: ReadonlyArray<[number, number]> = [
    [GIHON_SPRING_X, GIHON_SPRING_Z],
    [45, 595],
    [68, 650],
    [12, 705],
    [-25, 755],
    [SILOAM_CENTER_X, SILOAM_CENTER_Z],
  ];
  for (let i = 0; i < tunnelPts.length - 1; i += 1) {
    const [x0, z0] = tunnelPts[i];
    const [x1, z1] = tunnelPts[i + 1];
    const steps = 4;
    for (let s = 0; s < steps; s += 1) {
      const t = (s + 0.5) / steps;
      const tx = x0 + (x1 - x0) * t;
      const tz = z0 + (z1 - z0) * t;
      batcher.add(group, createWorldScaledBoxGeometry(3.4, 2.2, 3.4, 2), tx, getH(tx, tz) + 1.5, tz, mTunnel);
    }
  }

  // Distant Assyrian siege camp pitched tents (northwest ridge outside Broad Wall)
  const mTent = new THREE.MeshStandardMaterial({ color: '#5c342e', roughness: 0.92 });
  for (let i = 0; i < 20; i += 1) {
    const tx = -760 + rng() * 190;
    const tz = -310 + rng() * 220;
    addPitchedTent(group, batcher, tx, getH(tx, tz), tz, 9, 12, 6, rng() * 0.4, mTent, mats.cedar);
  }

  const { points: smokePoints, material: altarParticleMat } = createAltarSmokeAndEmbers(
    new THREE.Vector3(...altarPos),
  );
  altarParticleMat.uniforms.uNightFactor = sharedUniforms.uNightFactor;
  group.add(smokePoints);

  batcher.flush();
  const siegeCampY = getH(-665, -200);
  return {
    group,
    stats: computeMeshStats(group),
    getTerrainHeight: getH,
    altarLightPos: altarPos,
    altarParticleMat,
    eventLight: getSiegeHighlight()
      ? { position: [-665, siegeCampY + 40, -200], color: '#ff6b35', radius: 340, intensity: 1.6 }
      : null,
    onFrame: (elapsedSec) => {
      altarParticleMat.uniforms.uTime.value = elapsedSec;
    },
  };
}
