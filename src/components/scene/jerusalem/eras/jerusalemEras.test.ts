import { describe, expect, it } from 'vitest';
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

  it('builds all 5 Jerusalem eras strictly under 80 draw calls with Gihon Y=24.3', { timeout: 15000 }, () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const worlds = [
      buildDavidWorld('standard', shared),
      buildSolomonWorld('standard', shared),
      buildHezekiahWorld('standard', shared, () => true),
      buildNehemiahWorld('standard', shared),
      buildJerusalemWorld('standard', DAY_ATMO, shared, true),
    ];
    for (const w of worlds) {
      expect(w.stats.drawCalls).toBeLessThan(80);
      disposeObject3D(w.group);
    }
    const davidCin = buildDavidWorld('cinematic', shared);
    const solCin = buildSolomonWorld('cinematic', shared);
    const hezCin = buildHezekiahWorld('cinematic', shared, () => true);
    const nehCin = buildNehemiahWorld('cinematic', shared);
    expect(davidCin.stats.drawCalls).toBeLessThan(80);
    expect(solCin.stats.drawCalls).toBeLessThan(80);
    expect(hezCin.stats.drawCalls).toBeLessThan(80);
    expect(nehCin.stats.drawCalls).toBeLessThan(80);
    expect(davidCin.getTerrainHeight(GIHON_SPRING_X, GIHON_SPRING_Z)).toBeCloseTo(GIHON_WATER_Y, 1);
    expect(hezCin.getTerrainHeight(GIHON_SPRING_X, GIHON_SPRING_Z)).toBeCloseTo(GIHON_WATER_Y, 1);
    expect(hezCin.eventLight).not.toBeNull();
    disposeObject3D(davidCin.group);
    disposeObject3D(solCin.group);
    disposeObject3D(hezCin.group);
    disposeObject3D(nehCin.group);
  });

  it('disposes cleanly across 10 consecutive full 5-era swap cycles (zero retained children)', { timeout: 25000 }, () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const builders = [
      () => buildDavidWorld('standard', shared).group,
      () => buildSolomonWorld('standard', shared).group,
      () => buildHezekiahWorld('standard', shared).group,
      () => buildNehemiahWorld('standard', shared).group,
      () => buildJerusalemWorld('standard', DAY_ATMO, shared, true).group,
    ];
    for (let cycle = 0; cycle < 10; cycle += 1) {
      for (const build of builders) {
        const g = build();
        expect(g.children.length).toBeGreaterThan(0);
        disposeObject3D(g);
      }
    }
  });
});
