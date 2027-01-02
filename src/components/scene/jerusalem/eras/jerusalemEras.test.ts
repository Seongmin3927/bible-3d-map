import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { disposeObject3D } from '../../shared/sharedGeometry';
import { CYPRESS_GLB_TRIS, OLIVE_GLB_TRIS } from '../../shared/sharedEffects';
import { createSharedUniforms, createWaveWaterMaterial } from '../../shared/sharedShaders';
import type { SceneAtmosphereParams } from '../../shared/sharedShaders';
import { createNaturalQuarryRockMaterial } from '../../jerusalemShaders';
import { buildJerusalemWorld } from '../../jerusalemArchitecture';
import { GIHON_SPRING_X, GIHON_SPRING_Z, GIHON_WATER_Y } from '../../jerusalemMath';
import { buildDavidWorld } from './davidWorld';
import { BROAD_WALL_POS, buildHezekiahWorld } from './hezekiahWorld';
import { NEHEMIAH_GATES, buildNehemiahWorld } from './nehemiahWorld';
import { FIRST_TEMPLE_DIMENSIONS } from './solomonTemple';
import { buildSolomonWorld } from './solomonWorld';

const DAY_ATMO: SceneAtmosphereParams = {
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

describe('Wave 1b/1c: All 5 Jerusalem eras + 10-cycle disposal gate', () => {
  it('uses canonical First Temple 60x20x30 cubit proportions, 7m Broad Wall, and Nehemiah East/Horse/Inspection gates', () => {
    expect(FIRST_TEMPLE_DIMENSIONS.lengthM).toBeCloseTo(29.0, 1);
    expect(FIRST_TEMPLE_DIMENSIONS.widthM).toBeCloseTo(10.0, 1);
    expect(FIRST_TEMPLE_DIMENSIONS.heightM).toBeCloseTo(14.5, 1);
    expect(FIRST_TEMPLE_DIMENSIONS.pillarHeightM).toBeCloseTo(8.7, 1);
    expect(BROAD_WALL_POS.thicknessM).toBeCloseTo(7.0, 1);
    expect(BROAD_WALL_POS.x).toBe(-370);
    expect(BROAD_WALL_POS.z).toBe(255);
    const gateNames = NEHEMIAH_GATES.map((g) => g.labelKo);
    expect(gateNames).toContain('마문');
    expect(gateNames).toContain('동문');
    expect(gateNames).toContain('함밉갓 문');
  });

  it('builds all 5 Jerusalem eras strictly under 80 draw calls & explicit triangle budgets at both quality levels', { timeout: 25000 }, () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const hezTunStd = buildHezekiahWorld('standard', shared, () => true, false, true);
    expect(hezTunStd.tunnelYProfile.length).toBeGreaterThanOrEqual(20);
    expect(hezTunStd.tunnelYProfile[0]).toBeCloseTo(GIHON_WATER_Y, 1);
    expect(hezTunStd.tunnelYProfile[hezTunStd.tunnelYProfile.length - 1]).toBeLessThanOrEqual(GIHON_WATER_Y - 0.30);
    for (let i = 0; i < hezTunStd.tunnelYProfile.length - 1; i += 1) {
      expect(hezTunStd.tunnelYProfile[i + 1]).toBeLessThanOrEqual(hezTunStd.tunnelYProfile[i] + 0.02);
    }
    const bcStd = [
      buildDavidWorld('standard', shared),
      buildSolomonWorld('standard', shared),
      buildHezekiahWorld('standard', shared, () => true),
      hezTunStd,
      buildNehemiahWorld('standard', shared),
    ];
    for (const w of bcStd) {
      expect(w.stats.drawCalls).toBeLessThan(80);
      expect(w.stats.triangles).toBeLessThanOrEqual(250000);
      let shadowCasters = 0;
      w.group.traverse((obj) => {
        if ((obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) && obj.castShadow) {
          shadowCasters += 1;
        }
      });
      expect(w.stats.drawCalls + shadowCasters).toBeLessThanOrEqual(135);
      disposeObject3D(w.group);
    }
    const herodStd = buildJerusalemWorld('standard', DAY_ATMO, shared, true);
    expect(herodStd.stats.drawCalls).toBeLessThan(80);
    // Include exact extra triangles from async-loaded ez-tree GLBs vs procedural fallbacks (244 olive / 164 cypress)!
    let oliveCount = 0;
    let cypressCount = 0;
    let oliveFallbackTris = 244;
    let cypressFallbackTris = 164;
    herodStd.group.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh && obj.count > 20 && obj.material instanceof THREE.MeshStandardMaterial && obj.instanceColor) {
        const triPerInst = (obj.geometry.index ? obj.geometry.index.count : obj.geometry.attributes.position.count) / 3;
        if (triPerInst >= 165) {
          oliveCount += obj.count;
          oliveFallbackTris = Math.max(oliveFallbackTris, triPerInst + 64);
        } else if (triPerInst >= 130) {
          cypressCount += obj.count;
          cypressFallbackTris = Math.max(cypressFallbackTris, triPerInst + 20);
        }
      }
    });
    const glbExtraTris =
      oliveCount * Math.max(0, OLIVE_GLB_TRIS - oliveFallbackTris) +
      cypressCount * Math.max(0, CYPRESS_GLB_TRIS - cypressFallbackTris);
    expect(herodStd.stats.triangles + glbExtraTris).toBeLessThanOrEqual(450000);
    let herodShadowCasters = 0;
    herodStd.group.traverse((obj) => {
      if ((obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) && obj.castShadow) {
        herodShadowCasters += 1;
      }
    });
    expect(herodStd.stats.drawCalls + herodShadowCasters).toBeLessThanOrEqual(135);
    disposeObject3D(herodStd.group);

    const davidCin = buildDavidWorld('cinematic', shared);
    const solCin = buildSolomonWorld('cinematic', shared);
    const hezCin = buildHezekiahWorld('cinematic', shared, () => true);
    const hezTunCin = buildHezekiahWorld('cinematic', shared, () => true, false, true);
    const nehCin = buildNehemiahWorld('cinematic', shared);
    for (const w of [davidCin, solCin, hezCin, hezTunCin, nehCin]) {
      expect(w.stats.drawCalls).toBeLessThan(80);
      expect(w.stats.triangles).toBeLessThanOrEqual(380000);
    }
    const herodCin = buildJerusalemWorld('cinematic', DAY_ATMO, shared, true);
    expect(herodCin.stats.drawCalls).toBeLessThan(80);
    expect(herodCin.stats.triangles).toBeLessThanOrEqual(560000);
    expect(davidCin.getTerrainHeight(GIHON_SPRING_X, GIHON_SPRING_Z)).toBeCloseTo(GIHON_WATER_Y, 1);
    expect(hezCin.getTerrainHeight(GIHON_SPRING_X, GIHON_SPRING_Z)).toBeCloseTo(GIHON_WATER_Y, 1);
    expect(hezCin.eventLight).not.toBeNull();
    disposeObject3D(davidCin.group);
    disposeObject3D(solCin.group);
    disposeObject3D(hezCin.group);
    disposeObject3D(hezTunCin.group);
    disposeObject3D(nehCin.group);
    disposeObject3D(herodCin.group);
  });

  it('supports USE_INSTANCING on custom rock/water shaders and keeps shared uSunDir linked across Herod meshes', { timeout: 25000 }, () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const rockMat = createNaturalQuarryRockMaterial(shared);
    expect(rockMat.vertexShader).toContain('#ifdef USE_INSTANCING');
    expect(rockMat.vertexShader).toContain('instanceMatrix');
    rockMat.dispose();

    const waterMat = createWaveWaterMaterial(shared, { value: 0 });
    expect(waterMat.vertexShader).toContain('#ifdef USE_INSTANCING');
    expect(waterMat.vertexShader).toContain('instanceMatrix');
    waterMat.dispose();

    const herod = buildJerusalemWorld('standard', DAY_ATMO, shared, true);
    let checkedSharedMats = 0;
    herod.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh)) return;
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (m instanceof THREE.ShaderMaterial && m.uniforms?.uSunDir) {
          expect(m.uniforms.uSunDir.value).toBe(shared.uSunDir.value);
          checkedSharedMats += 1;
        }
      }
    });
    expect(checkedSharedMats).toBeGreaterThan(0);
    disposeObject3D(herod.group);
  });

  it('disposes real GPU resources across 10 consecutive full 5-era swap cycles (verified via dispose spies)', { timeout: 120000 }, async () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const geoSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    const matSpy = vi.spyOn(THREE.Material.prototype, 'dispose');
    const texSpy = vi.spyOn(THREE.Texture.prototype, 'dispose');
    const builders = [
      () => buildDavidWorld('standard', shared).group,
      () => buildSolomonWorld('standard', shared).group,
      () => buildHezekiahWorld('standard', shared).group,
      () => buildNehemiahWorld('standard', shared).group,
      () => buildJerusalemWorld('standard', DAY_ATMO, shared, true).group,
    ];
    let createdMeshes = 0;
    let uniqueMatCount = 0;
    for (let cycle = 0; cycle < 10; cycle += 1) {
      for (const build of builders) {
        const g = build();
        expect(g.children.length).toBeGreaterThan(0);
        const matsInBuild = new Set<THREE.Material>();
        g.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
            createdMeshes += 1;
            const list = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of list) matsInBuild.add(m);
          }
        });
        uniqueMatCount += matsInBuild.size;
        disposeObject3D(g);
      }
      // Yield to event loop so Vitest worker RPC heartbeat (`onTaskUpdate`) never times out!
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    // Every created mesh's geometry, every UNIQUE material, AND real urban mask DataTextures must be disposed!
    expect(geoSpy.mock.calls.length).toBeGreaterThanOrEqual(createdMeshes);
    expect(matSpy.mock.calls.length).toBeGreaterThanOrEqual(uniqueMatCount);
    expect(texSpy.mock.calls.length).toBeGreaterThanOrEqual(50);

    geoSpy.mockRestore();
    matSpy.mockRestore();
    texSpy.mockRestore();
  });
});
