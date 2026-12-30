import { describe, expect, it } from 'vitest';
import {
  buildFortification,
} from './sharedFortification';
import {
  createClassicalColumnGeometry,
  createFlutedColumnGeometry,
  disposeObject3D,
} from './sharedGeometry';
import { createSteppedStoneTerraceMesh } from './sharedRocks';
import { createSharedUniforms, type SceneAtmosphereParams } from './sharedShaders';
import { buildDavidWorld } from '../jerusalem/eras/davidWorld';
import { BROAD_WALL_POS, buildHezekiahWorld } from '../jerusalem/eras/hezekiahWorld';
import { NEHEMIAH_GATES, buildNehemiahWorld } from '../jerusalem/eras/nehemiahWorld';
import { buildSolomonWorld } from '../jerusalem/eras/solomonWorld';
import * as THREE from 'three';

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

describe('M27 Geometric Regression Gates (Opus 5.6 Hardened)', () => {
  it('guarantees real concave fluting and entasis bulge on classical columns (fixes heightSegments=1 bug)', () => {
    const r = 1.0;
    const h = 16;
    const geo = createFlutedColumnGeometry(r, h, 12);
    const pos = geo.attributes.position;
    let midMin = Infinity;
    let midMax = -Infinity;
    let midSum = 0;
    let midN = 0;
    let capSum = 0;
    let capN = 0;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const rad = Math.hypot(x, z);
      if (rad < 1e-3) continue;
      if (Math.abs(y) < h * 0.12) {
        if (rad < midMin) midMin = rad;
        if (rad > midMax) midMax = rad;
        midSum += rad;
        midN += 1;
      } else if (Math.abs(y) > h * 0.48) {
        capSum += rad;
        capN += 1;
      }
    }
    expect(midN).toBeGreaterThan(20);
    expect(midMax - midMin).toBeGreaterThan(r * 0.035);
    expect(midSum / midN).toBeGreaterThan((capSum / capN) * 0.94);
    geo.dispose();

    for (const order of ['doric', 'ionic', 'corinthian', 'proto-aeolic'] as const) {
      const col = createClassicalColumnGeometry(order, 0.9, 12, 'standard');
      expect(col.attributes.position.count).toBeGreaterThan(200);
      col.dispose();
    }
  });

  it('rejects mismatched closed:true fortification endpoints (>5m gap)', () => {
    expect(() =>
      buildFortification({
        path: [[-76, 62], [-100, 300], [76, 62]],
        closed: true,
        getH: () => 100,
        masonry: 'iron-age',
        quality: 'standard',
        wallHeightM: 10,
        thicknessM: 4.5,
      }),
    ).toThrow(/closed=true/);
  });

  it('orients Stepped Stone Structure risers outward (+X toward Kidron)', () => {
    const mat = new THREE.MeshBasicMaterial();
    const mesh = createSteppedStoneTerraceMesh(315, 36, 52, 86, 4, (x) => 120 - (x - 52) * 1.1, mat);
    const norm = mesh.geometry.attributes.normal;
    let outwardCount = 0;
    let inwardCount = 0;
    for (let i = 0; i < norm.count; i += 1) {
      const nx = norm.getX(i);
      if (nx > 0.4) outwardCount += 1;
      if (nx < -0.4) inwardCount += 1;
    }
    expect(outwardCount).toBeGreaterThan(inwardCount);
    disposeObject3D(mesh);
  });

  it('keeps every <=6m wall station within [5m, 15m] above terrain with zero giant closing slabs', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const worlds = [
      { name: 'david', w: buildDavidWorld('standard', shared, true) },
      { name: 'solomon', w: buildSolomonWorld('standard', shared, true) },
      { name: 'hezekiah', w: buildHezekiahWorld('standard', shared, () => true, true) },
      { name: 'nehemiah', w: buildNehemiahWorld('standard', shared, true) },
    ];
    for (const { name, w } of worlds) {
      expect(w.fortification.samples.length, `${name} samples`).toBeGreaterThan(50);
      expect(w.fortification.maxStationGapM, `${name} max gap`).toBeLessThanOrEqual(6.2);
      for (const st of w.fortification.samples) {
        const relH = st.topY - st.groundY;
        expect(relH, `${name} @ (${st.x.toFixed(1)}, ${st.z.toFixed(1)})`).toBeLessThanOrEqual(15.0);
        expect(relH, `${name} @ (${st.x.toFixed(1)}, ${st.z.toFixed(1)})`).toBeGreaterThanOrEqual(5.0);
      }
      expect(w.stats.drawCalls, `${name} drawCalls`).toBeLessThan(80);
      expect(w.stats.triangles, `${name} standard tris`).toBeLessThanOrEqual(250000);
      disposeObject3D(w.group);
    }
  });

  it('aligns every gate <= 1.0m from its real wall centerline with exact carved pass-through edges', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const david = buildDavidWorld('standard', shared);
    const solomon = buildSolomonWorld('standard', shared);
    const hezekiah = buildHezekiahWorld('standard', shared);
    const nehemiah = buildNehemiahWorld('standard', shared);

    expect(nehemiah.fortification.resolvedGates.length).toBe(NEHEMIAH_GATES.length);
    for (const w of [david, solomon, hezekiah, nehemiah]) {
      expect(w.fortification.resolvedGates.length).toBeGreaterThan(0);
      for (const g of w.fortification.resolvedGates) {
        expect(g.distToWallM, `${g.labelKo} real dist`).toBeLessThanOrEqual(1.0);
        expect(g.hasOpening, `${g.labelKo} carved edge`).toBe(true);
      }
      disposeObject3D(w.group);
    }
  });

  it('integrates Hezekiah 7.0m Broad Wall directly into the outer fortification circuit', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const hez = buildHezekiahWorld('standard', shared);
    let minDist = Infinity;
    let broadThick = 0;
    for (const st of hez.fortification.samples) {
      const d = Math.hypot(st.x - BROAD_WALL_POS.x, st.z - BROAD_WALL_POS.z);
      if (d < minDist) {
        minDist = d;
        broadThick = st.thicknessM;
      }
    }
    expect(minDist).toBeLessThanOrEqual(2.0);
    expect(broadThick).toBeGreaterThanOrEqual(6.8);
    disposeObject3D(hez.group);
  });
});
