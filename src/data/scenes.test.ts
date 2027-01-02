import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildJerusalemWorld } from '../components/scene/jerusalemArchitecture';
import {
  createAltarSmokeAndEmbers,
  createAtmosphericSkyMaterial,
  createHerodianAshlarMaterial,
  createLimestoneTerrainMaterial,
  createNaturalQuarryRockMaterial,
  createSharedUniforms,
  createSiloamWaterMaterial,
  createWindOliveFoliageMaterial,
  type SceneAtmosphereParams,
} from '../components/scene/jerusalemShaders';
import {
  HULDA_TRIPLE_FOOT_X,
  HULDA_TRIPLE_FOOT_Z,
  JERUSALEM_LANDMARKS,
  SILOAM_CENTER_X,
  SILOAM_CENTER_Z,
  SILOAM_TERRACE_Y,
  TEMPLE_ALTAR_HEIGHT,
  TEMPLE_ALTAR_X,
  TEMPLE_COURT_Z,
  TEMPLE_MOUNT_SKEW_RAD,
  getPilgrimageRoadX,
  getTerrainHeight,
  sampleKidronPathPoints,
  samplePilgrimageRoadPoints,
  templeMountToWorld,
  worldToTempleMount,
} from '../components/scene/jerusalemMath';
import { getPlaceById } from './places';
import { BIBLICAL_SCENES, getSceneByPlaceId, has3DScene } from './scenes';

describe('jerusalem procedural heightfield', () => {
  it('returns finite continuous heights across the diorama with dramatic valley relief', () => {
    const templeGround = getTerrainHeight(0, 0);
    const kidronFloor = getTerrainHeight(270, 80);
    const olivesPeak = getTerrainHeight(840, 10);
    const siloam = getTerrainHeight(-40, 815);
    const golgotha = getTerrainHeight(-545, -55);

    for (const h of [templeGround, kidronFloor, olivesPeak, siloam, golgotha]) {
      expect(Number.isFinite(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(6);
      expect(h).toBeLessThanOrEqual(310);
    }

    // Kidron valley drops deeply below Temple Mount and Mount of Olives
    expect(kidronFloor).toBeLessThan(templeGround - 50);
    expect(olivesPeak).toBeGreaterThan(kidronFloor + 120);
    // Pool of Siloam sits far below Temple Mount
    expect(siloam).toBeLessThan(templeGround - 80);
    // Landmarks stay finite
    expect(Number.isFinite(JERUSALEM_LANDMARKS.templeTopY)).toBe(true);
    expect(Number.isFinite(JERUSALEM_LANDMARKS.siloamWaterY)).toBe(true);
  });

  it('matches Three.js right-handed rotation.y and aligns altar light/smoke with altar center', () => {
    const samples: Array<[number, number, number]> = [
      [28, 12, -18],
      [-36, 5, -18],
      [120, 0, 180],
    ];
    for (const [lx, ly, lz] of samples) {
      const [wx, wy, wz] = templeMountToWorld(lx, ly, lz);
      const v = new THREE.Vector3(lx, ly, lz).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        TEMPLE_MOUNT_SKEW_RAD,
      );
      expect(Math.abs(wx - v.x)).toBeLessThan(1e-6);
      expect(Math.abs(wy - v.y)).toBeLessThan(1e-6);
      expect(Math.abs(wz - v.z)).toBeLessThan(1e-6);
    }

    const [ax, , az] = templeMountToWorld(TEMPLE_ALTAR_X, 0, TEMPLE_COURT_Z);
    const lightDist = Math.hypot(
      JERUSALEM_LANDMARKS.altarLight[0] - ax,
      JERUSALEM_LANDMARKS.altarLight[2] - az,
    );
    const originDist = Math.hypot(
      JERUSALEM_LANDMARKS.altarOrigin[0] - ax,
      JERUSALEM_LANDMARKS.altarOrigin[2] - az,
    );
    expect(lightDist).toBeLessThan(0.01);
    expect(originDist).toBeLessThan(0.01);
  });

  it('calibrates Gethsemane terrace elevation and connects Pilgrimage Road from Siloam to Hulda Steps', () => {
    const templeGround = getTerrainHeight(0, 0);
    const gethY = getTerrainHeight(395, -145);
    const kidronFloor = getTerrainHeight(270, 80);
    const olivesPeak = getTerrainHeight(840, 10);

    // Gethsemane sits closer to Temple Mount elevation while Kidron remains deep
    expect(Math.abs(templeGround - gethY)).toBeLessThan(35);
    expect(kidronFloor).toBeLessThan(templeGround - 50);
    expect(olivesPeak).toBeGreaterThan(kidronFloor + 120);

    // Pilgrimage Road smoothly connects Siloam (-40, 770) to Southern Hulda Triple Gate foot (+8 deg)
    expect(getPilgrimageRoadX(770)).toBeCloseTo(-40, 1);
    expect(getPilgrimageRoadX(HULDA_TRIPLE_FOOT_Z)).toBeCloseTo(HULDA_TRIPLE_FOOT_X, 1);
    expect(Number.isFinite(getPilgrimageRoadX(510))).toBe(true);
    // Real-world Temple Mount north end tilts WEST (-X)
    const [nwX] = templeMountToWorld(-140, 0, -224);
    const [swX] = templeMountToWorld(-140, 0, 224);
    expect(nwX).toBeLessThan(swX);
  });

  it('round-trips worldToTempleMount, flattens NE corner, carves Siloam basin, and syncs tomb', () => {
    const locals: Array<[number, number]> = [
      [0, 0],
      [140, -224],
      [-140, 224],
      [140, 224],
      [-140, -224],
    ];
    for (const [lx, lz] of locals) {
      const [wx, , wz] = templeMountToWorld(lx, 0, lz);
      const [rx, rz] = worldToTempleMount(wx, wz);
      expect(Math.abs(rx - lx)).toBeLessThan(1e-6);
      expect(Math.abs(rz - lz)).toBeLessThan(1e-6);
    }

    // NE corner (140, -224) is properly flattened instead of dropping ~35 m
    const tmGround = getTerrainHeight(0, 0);
    const [neX, , neZ] = templeMountToWorld(140, 0, -224);
    expect(Math.abs(getTerrainHeight(neX, neZ) - tmGround)).toBeLessThan(20);

    // Siloam cavity sits > 2 m below SILOAM_TERRACE_Y while waterline references terrace
    expect(getTerrainHeight(SILOAM_CENTER_X, SILOAM_CENTER_Z)).toBeLessThan(SILOAM_TERRACE_Y - 2.0);
    expect(JERUSALEM_LANDMARKS.siloamWaterY).toBeCloseTo(SILOAM_TERRACE_Y + 1.96, 4);

    // Garden Tomb landmark matches actual geometry center (-587, -17)
    expect(JERUSALEM_LANDMARKS.tomb[0]).toBe(-587);
    expect(JERUSALEM_LANDMARKS.tomb[2]).toBe(-17);
    expect(JERUSALEM_LANDMARKS.tomb[1]).toBeCloseTo(getTerrainHeight(-587, -17) + 8, 4);
  });

  it('keeps Pilgrimage Road and Kidron switchback step rises <= 0.55 m between consecutive points', () => {
    const pilgrim = samplePilgrimageRoadPoints();
    expect(pilgrim.length).toBeGreaterThan(100);
    expect(pilgrim[0].z).toBeCloseTo(768, 1);
    expect(pilgrim[pilgrim.length - 1].z).toBeCloseTo(HULDA_TRIPLE_FOOT_Z, 1);
    for (let i = 0; i < pilgrim.length - 1; i += 1) {
      expect(Math.abs(pilgrim[i + 1].y - pilgrim[i].y)).toBeLessThanOrEqual(0.55);
    }

    const kidron = sampleKidronPathPoints();
    expect(kidron.length).toBeGreaterThan(150);
    const [egX, , egZ] = templeMountToWorld(163, 0, -6);
    expect(Math.hypot(kidron[0].x - egX, kidron[0].z - egZ)).toBeLessThan(0.1);
    expect(Math.hypot(kidron[kidron.length - 1].x - 347, kidron[kidron.length - 1].z - -145)).toBeLessThan(0.1);
    for (let i = 0; i < kidron.length - 1; i += 1) {
      expect(Math.abs(kidron[i + 1].y - kidron[i].y)).toBeLessThanOrEqual(0.55);
    }
  });
});

describe('biblical 3D scenes integrity', () => {
  it('registers Jerusalem 1st-century procedural scene with valid placeId', () => {
    const jerusalem = getSceneByPlaceId('jerusalem');
    expect(jerusalem).toBeDefined();
    expect(has3DScene('jerusalem')).toBe(true);
    expect(has3DScene('  JERUSALEM  ')).toBe(true);
    expect(has3DScene('non-existent')).toBe(false);
    expect(getSceneByPlaceId(null)).toBeUndefined();
    expect(getPlaceById(jerusalem!.placeId)).toBeDefined();
  });

  it('enforces generic multi-scene contract for all registered 3D scenes', () => {
    for (const scene of BIBLICAL_SCENES) {
      expect(getPlaceById(scene.placeId)).toBeDefined();
      expect(scene.viewpoints.length).toBeGreaterThanOrEqual(3);
      expect(scene.hotspots.length).toBeGreaterThanOrEqual(4);

      const vpIds = scene.viewpoints.map((vp) => vp.id);
      expect(new Set(vpIds).size).toBe(vpIds.length);
      expect(vpIds).toContain(scene.defaultViewpointId);

      const hsIds = scene.hotspots.map((hs) => hs.id);
      expect(new Set(hsIds).size).toBe(hsIds.length);

      for (const vp of scene.viewpoints) {
        expect(vp.labelKo.trim().length).toBeGreaterThan(0);
        expect(vp.verseText.trim().length).toBeGreaterThan(0);
        expect(vp.youthInsight.trim().length).toBeGreaterThan(0);
        for (const n of [...vp.cameraPosition, ...vp.cameraTarget]) {
          expect(Number.isFinite(n)).toBe(true);
        }
      }

      for (const hs of scene.hotspots) {
        expect(hs.titleKo.trim().length).toBeGreaterThan(0);
        expect(hs.verseText.trim().length).toBeGreaterThan(0);
        expect(hs.accentColor).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(hs.certainty).toBeDefined();
        expect(hs.sourceNote?.trim().length).toBeGreaterThan(0);
        for (const n of [...hs.position, ...hs.cameraPosition, ...hs.cameraTarget]) {
          expect(Number.isFinite(n)).toBe(true);
        }
      }
    }
  });

  it('enforces AD 30 Jerusalem-specific viewpoints and Middot altar geometry', () => {
    const jerusalem = getSceneByPlaceId('jerusalem')!;
    const vpIds = jerusalem.viewpoints.map((vp) => vp.id);
    expect(vpIds.length).toBeGreaterThanOrEqual(5);
    expect(jerusalem.hotspots.length).toBeGreaterThanOrEqual(6);
    expect(vpIds).toContain('temple');
    expect(vpIds).toContain('golgotha');
    expect(vpIds).toContain('siloam');
    expect(TEMPLE_ALTAR_HEIGHT).toBe(5.0);
    expect(JERUSALEM_LANDMARKS.altarOrigin[1]).toBeCloseTo(
      JERUSALEM_LANDMARKS.courtY + TEMPLE_ALTAR_HEIGHT + 1.7,
      4,
    );
  });
});

describe('M23 shaders, shadows, and static box batching', () => {
  const sampleAtmo: SceneAtmosphereParams = {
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
  };

  it('includes tone mapping and colorspace chunks in all 7 custom GLSL shaders and shadows in opaque shaders', () => {
    const shared = createSharedUniforms(sampleAtmo);
    const opaqueMats = [
      createLimestoneTerrainMaterial(shared),
      createHerodianAshlarMaterial('#cbb694', '#86745b', 10, 4, shared),
      createNaturalQuarryRockMaterial(shared),
      createWindOliveFoliageMaterial(shared),
    ];
    const otherMats = [
      createAtmosphericSkyMaterial(sampleAtmo, shared),
      createSiloamWaterMaterial(shared),
      createAltarSmokeAndEmbers(new THREE.Vector3(0, 0, 0)).material,
    ];

    for (const mat of [...opaqueMats, ...otherMats]) {
      expect(mat.fragmentShader).toContain('#include <tonemapping_fragment>');
      expect(mat.fragmentShader).toContain('#include <colorspace_fragment>');
    }
    for (const mat of opaqueMats) {
      expect(mat.lights).toBe(true);
      expect(mat.fragmentShader).toContain('#include <shadowmap_pars_fragment>');
      expect(mat.vertexShader).toContain('#include <shadowmap_vertex>');
      // Verify live shared uniform references are preserved (not cloned by UniformsUtils.merge)
      expect(mat.uniforms.uSunDir).toBe(shared.uSunDir);
      expect(mat.uniforms.uSunColor).toBe(shared.uSunColor);
      expect(mat.uniforms.uSunIntensity).toBe(shared.uSunIntensity);
      expect(mat.uniforms.uAmbientColor).toBe(shared.uAmbientColor);
      expect(mat.uniforms.uAmbientIntensity).toBe(shared.uAmbientIntensity);
      expect(mat.uniforms.uFogColor).toBe(shared.uFogColor);
      expect(mat.uniforms.uFogDensity).toBe(shared.uFogDensity);
      expect(mat.uniforms.uSepiaFactor).toBe(shared.uSepiaFactor);
      expect(mat.uniforms.uEventLightPos).toBe(shared.uEventLightPos);
      expect(mat.uniforms.uEventLightColor).toBe(shared.uEventLightColor);
      expect(mat.uniforms.uEventLightRadius).toBe(shared.uEventLightRadius);
      expect(mat.uniforms.uEventLightIntensity).toBe(shared.uEventLightIntensity);
    }
  });

  it('batches static box geometries and keeps draw calls under 80 draw-call ceiling', { timeout: 30000 }, () => {
    const stdWorld = buildJerusalemWorld('standard', sampleAtmo);
    const cinWorld = buildJerusalemWorld('cinematic', sampleAtmo);
    expect(stdWorld.stats.drawCalls).toBeLessThan(80);
    expect(cinWorld.stats.drawCalls).toBeLessThan(80);
    expect(stdWorld.stats.triangles).toBeGreaterThan(100000);
    expect(stdWorld.stats.triangles).toBeLessThanOrEqual(450000);
    expect(cinWorld.stats.triangles).toBeLessThanOrEqual(560000);
  });
});
