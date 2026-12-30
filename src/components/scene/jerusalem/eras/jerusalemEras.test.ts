import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { disposeObject3D } from '../../shared/sharedGeometry';
import { createSharedUniforms } from '../../shared/sharedShaders';
import type { SceneAtmosphereParams } from '../../shared/sharedShaders';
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
    const bcStd = [
      buildDavidWorld('standard', shared),
      buildSolomonWorld('standard', shared),
      buildHezekiahWorld('standard', shared, () => true),
      buildNehemiahWorld('standard', shared),
    ];
    for (const w of bcStd) {
      expect(w.stats.drawCalls).toBeLessThan(80);
      expect(w.stats.triangles).toBeLessThanOrEqual(250000);
      disposeObject3D(w.group);
    }
    const herodStd = buildJerusalemWorld('standard', DAY_ATMO, shared, true);
    expect(herodStd.stats.drawCalls).toBeLessThan(80);
    expect(herodStd.stats.triangles).toBeLessThanOrEqual(450000);
    disposeObject3D(herodStd.group);

    const davidCin = buildDavidWorld('cinematic', shared);
    const solCin = buildSolomonWorld('cinematic', shared);
    const hezCin = buildHezekiahWorld('cinematic', shared, () => true);
    const nehCin = buildNehemiahWorld('cinematic', shared);
    for (const w of [davidCin, solCin, hezCin, nehCin]) {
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
    disposeObject3D(nehCin.group);
    disposeObject3D(herodCin.group);
  });

  it('disposes real GPU resources across 10 consecutive full 5-era swap cycles (verified via dispose spies)', { timeout: 30000 }, () => {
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
    }
    // Every created mesh's geometry and every UNIQUE material across all 50 builds must be disposed
    expect(geoSpy.mock.calls.length).toBeGreaterThanOrEqual(createdMeshes);
    expect(matSpy.mock.calls.length).toBeGreaterThanOrEqual(uniqueMatCount);

    // Non-empty texture disposal check: attach mock DataTextures & confirm 100% are disposed!
    texSpy.mockClear();
    const mockTexA = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const mockTexB = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    const mockMat = new THREE.MeshStandardMaterial({ map: mockTexA, normalMap: mockTexB });
    const mockMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mockMat);
    const mockGroup = new THREE.Group();
    mockGroup.add(mockMesh);
    disposeObject3D(mockGroup);
    expect(texSpy.mock.calls.length).toBe(2);

    geoSpy.mockRestore();
    matSpy.mockRestore();
    texSpy.mockRestore();
  });
});
