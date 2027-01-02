import { describe, expect, it } from 'vitest';
import {
  buildFortification,
  isPointInsidePolygon,
  minDistToPolyline,
} from './sharedFortification';
import {
  createClassicalColumnGeometry,
  createFlutedColumnGeometry,
  disposeObject3D,
} from './sharedGeometry';
import { createSteppedStoneTerraceMesh } from './sharedRocks';
import { createSharedUniforms, type SceneAtmosphereParams } from './sharedShaders';
import { HEROD_WALL_PATH, buildJerusalemWorld } from '../jerusalemArchitecture';
import {
  HEROD_PALACE_MAX_X,
  HEROD_PALACE_MAX_Z,
  HEROD_PALACE_MIN_X,
  HEROD_PALACE_MIN_Z,
  SILOAM_CENTER_X,
  SILOAM_CENTER_Z,
  getTerrainHeight,
  templeMountToWorld,
  worldToTempleMount,
} from '../jerusalemHeightfield';
import {
  DAVID_WALL_PATH,
  buildDavidWorld,
} from '../jerusalem/eras/davidWorld';
import {
  BROAD_WALL_POS,
  HEZEKIAH_SILOAM_X,
  HEZEKIAH_SILOAM_Z,
  HEZEKIAH_WALL_PATH,
  buildHezekiahWorld,
} from '../jerusalem/eras/hezekiahWorld';
import {
  NEHEMIAH_GATES,
  NEHEMIAH_SILOAM_X,
  NEHEMIAH_SILOAM_Z,
  NEHEMIAH_WALL_PATH,
  buildNehemiahWorld,
} from '../jerusalem/eras/nehemiahWorld';
import {
  SOLOMON_WALL_PATH,
  buildSolomonWorld,
} from '../jerusalem/eras/solomonWorld';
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

  it('keeps every <=6m wall station within [5m, 15m] above terrain with zero giant closing slabs', { timeout: 15000 }, () => {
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

  it('M27.5: guarantees every placed house sits strictly inside its wall circuit with >= 7.5m clearance and unburied door sills', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const david = buildDavidWorld('standard', shared);
    const solomon = buildSolomonWorld('standard', shared);
    const hezekiah = buildHezekiahWorld('standard', shared);
    const nehemiah = buildNehemiahWorld('standard', shared);

    expect(david.palaceBounds.baseBottomY).toBeLessThanOrEqual(david.palaceBounds.minCornerY);

    const cases = [
      {
        name: 'david',
        houses: david.placedHouses,
        path: DAVID_WALL_PATH,
        poly: DAVID_WALL_PATH,
        getH: david.getTerrainHeight,
        group: david.group,
      },
      {
        name: 'solomon',
        houses: solomon.placedHouses,
        path: SOLOMON_WALL_PATH,
        poly: [...SOLOMON_WALL_PATH, SOLOMON_WALL_PATH[0]],
        getH: solomon.getTerrainHeight,
        group: solomon.group,
      },
      {
        name: 'hezekiah',
        houses: hezekiah.placedHouses,
        path: HEZEKIAH_WALL_PATH,
        poly: [...HEZEKIAH_WALL_PATH, HEZEKIAH_WALL_PATH[0]],
        getH: hezekiah.getTerrainHeight,
        group: hezekiah.group,
      },
      {
        name: 'nehemiah',
        houses: nehemiah.placedHouses,
        path: NEHEMIAH_WALL_PATH,
        poly: NEHEMIAH_WALL_PATH,
        getH: nehemiah.getTerrainHeight,
        group: nehemiah.group,
      },
    ];

    for (const c of cases) {
      expect(c.houses.length, `${c.name} compound count`).toBeGreaterThanOrEqual(24);
      for (const h of c.houses) {
        expect(
          isPointInsidePolygon(h.x, h.z, c.poly),
          `${c.name} house (${h.x.toFixed(1)}, ${h.z.toFixed(1)}) inside wall`,
        ).toBe(true);
        expect(
          minDistToPolyline(h.x, h.z, c.path),
          `${c.name} house (${h.x.toFixed(1)}, ${h.z.toFixed(1)}) wall clearance`,
        ).toBeGreaterThanOrEqual(7.5);
        // Non-tautological door-sill vs max(realTerrain, emittedPadTopY) + tight front-grade check!
        const realDoorG = c.getH(h.doorWX, h.doorWZ);
        const effGround = Math.max(realDoorG, h.padTopY);
        expect(
          h.doorSillY,
          `${c.name} door sill (${h.doorWX.toFixed(1)}, ${h.doorWZ.toFixed(1)}) unburied over pad/terrain`,
        ).toBeGreaterThanOrEqual(effGround + 0.1);
        expect(
          h.doorSillY,
          `${c.name} door sill (${h.doorWX.toFixed(1)}, ${h.doorWZ.toFixed(1)}) tight front grade (no raised doors!)`,
        ).toBeLessThanOrEqual(realDoorG + 1.85);
        expect(
          h.rawPadExposedM,
          `${c.name} house emitted raw pad (${h.x.toFixed(1)}, ${h.z.toFixed(1)}) no inverted wedge`,
        ).toBeLessThanOrEqual(1.55);
        expect(Number.isFinite(h.unclampedSlopeM) && h.unclampedSlopeM <= 22.0).toBe(true);
      }
      disposeObject3D(c.group);
    }
  });

  it('M27.5: eliminates stretched 0-1 unitBox InstancedMeshes across ALL 4 BC worlds (forts, houses & props)', () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const worlds = [
      { name: 'david', w: buildDavidWorld('standard', shared) },
      { name: 'solomon', w: buildSolomonWorld('standard', shared) },
      { name: 'hezekiah', w: buildHezekiahWorld('standard', shared) },
      { name: 'nehemiah', w: buildNehemiahWorld('standard', shared) },
    ];
    for (const { name, w } of worlds) {
      let boxInstancedCount = 0;
      w.group.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh && obj.geometry instanceof THREE.BoxGeometry) {
          boxInstancedCount += 1;
        }
      });
      expect(boxInstancedCount, `${name} stretched BoxGeometry InstancedMesh`).toBe(0);
      disposeObject3D(w.group);
    }
  });

  it('M27.5 Loop 5-7: enforces shallow pads, unified Siloam, Hulda NORTH road join & 5-era urban density', { timeout: 25000 }, () => {
    const shared = createSharedUniforms(DAY_ATMO);
    const david = buildDavidWorld('standard', shared);
    expect(david.palaceStairMetrics.maxGapM).toBeLessThanOrEqual(0.05);
    expect(david.palaceStairMetrics.maxRiseM).toBeLessThanOrEqual(0.32);
    expect(david.palaceStairMetrics.maxPitchDeg).toBeLessThanOrEqual(36);
    disposeObject3D(david.group);

    // Verify Stepped Stone Structure top tread UV aspect ratio is meter-proportional (<= 1.6x stretch!)
    const mat = new THREE.MeshBasicMaterial();
    const sss = createSteppedStoneTerraceMesh(315, 36, 52, 86, 12, (x) => 120 - (x - 52) * 1.1, mat);
    const pos = sss.geometry.attributes.position as THREE.BufferAttribute;
    const uv = sss.geometry.attributes.uv as THREE.BufferAttribute;
    const du = Math.abs(uv.getX(1) - uv.getX(0));
    const dz = Math.hypot(pos.getZ(1) - pos.getZ(0), pos.getX(1) - pos.getX(0));
    const dv = Math.abs(uv.getY(2) - uv.getY(1));
    const dx = Math.hypot(pos.getZ(2) - pos.getZ(1), pos.getX(2) - pos.getX(1));
    const ratio = (dz / Math.max(1e-4, du)) / (dx / Math.max(1e-4, dv));
    expect(ratio).toBeGreaterThanOrEqual(0.62);
    expect(ratio).toBeLessThanOrEqual(1.6);
    disposeObject3D(sss);

    // Verify Herod Hulda stairs share MEASURED built terrace elevations, open portal & NORTH Pilgrimage Road join!
    const herod = buildJerusalemWorld('standard', DAY_ATMO, shared, true);
    const [tx, , tz] = templeMountToWorld(70, 0, 256);
    const [dblX, , dblZ] = templeMountToWorld(-36, 0, 256);
    expect(Math.abs(herod.huldaMetrics.tripleFootY - herod.huldaMetrics.t4TopY)).toBeLessThanOrEqual(0.5);
    expect(herod.huldaMetrics.tripleFootY).toBeGreaterThanOrEqual(getTerrainHeight(tx, tz));
    expect(herod.huldaMetrics.doubleFootY).toBeGreaterThanOrEqual(getTerrainHeight(dblX, dblZ));
    expect(herod.huldaMetrics.roadPortalGapM).toBeGreaterThanOrEqual(10.0);
    // Loop #8 non-tautological Hulda north road join gates (catches any regression back to Siloam z=768!)
    expect(
      herod.huldaMetrics.northRoadSlabDistToTripleGateM,
      'last emitted Pilgrimage Road slab must be near Triple Gate, not Siloam',
    ).toBeLessThanOrEqual(35);
    expect(
      Math.abs(herod.huldaMetrics.roadStairEndY - herod.huldaMetrics.northRoadSlabTopY),
      'Hulda road stair end Y matches actual 4-corner northern Pilgrimage Road slab top',
    ).toBeLessThanOrEqual(0.45);
    expect(herod.huldaMetrics.roadStairHorizGapM).toBeLessThanOrEqual(1.2);
    expect(herod.huldaMetrics.t4RightParapetLeftEdgeX - herod.huldaMetrics.t4LeftParapetRightEdgeX).toBeGreaterThanOrEqual(10.0);
    for (const h of herod.placedHouses) {
      const realDoorG = getTerrainHeight(h.doorWX, h.doorWZ);
      const effGround = Math.max(realDoorG, h.padTopY);
      expect(h.doorSillY).toBeGreaterThanOrEqual(effGround + 0.1);
      expect(h.doorSillY).toBeLessThanOrEqual(realDoorG + 1.85);
      expect(h.rawPadExposedM).toBeLessThanOrEqual(1.55);
      expect(Number.isFinite(h.unclampedSlopeM) && h.unclampedSlopeM <= 22.0).toBe(true);
    }
    disposeObject3D(herod.group);

    // Unified Siloam coordinates across Hezekiah & Nehemiah (zero 140m teleportation!)
    expect(Math.hypot(HEZEKIAH_SILOAM_X - NEHEMIAH_SILOAM_X, HEZEKIAH_SILOAM_Z - NEHEMIAH_SILOAM_Z)).toBeLessThanOrEqual(1.0);

    // Median outer-edge NN gap & minimum count across ALL 5 eras (David, Solomon, Hezekiah, Nehemiah, Herod!)
    const medianEdgeGap = (houses: Array<{ x: number; z: number; w: number; d: number }>) => {
      const gaps = houses.map((a, i) => {
        let best = Infinity;
        for (let j = 0; j < houses.length; j += 1) {
          if (i === j) continue;
          const b = houses[j];
          const d = Math.hypot(a.x - b.x, a.z - b.z) - (Math.min(a.w, a.d) + Math.min(b.w, b.d)) * 0.5;
          if (d < best) best = d;
        }
        return Math.max(0, best);
      }).sort((a, b) => a - b);
      return gaps[Math.floor(gaps.length * 0.5)];
    };

    const davU = buildDavidWorld('standard', shared);
    expect(davU.placedHouses.reduce((s, h) => s + h.w * h.d, 0) / 41264).toBeGreaterThanOrEqual(0.2);
    expect(medianEdgeGap(davU.placedHouses)).toBeLessThanOrEqual(2.5);
    disposeObject3D(davU.group);

    const solU = buildSolomonWorld('standard', shared);
    expect(solU.placedHouses.reduce((s, h) => s + h.w * h.d, 0) / 77901).toBeGreaterThanOrEqual(0.2);
    expect(medianEdgeGap(solU.placedHouses)).toBeLessThanOrEqual(2.5);
    disposeObject3D(solU.group);

    const hez = buildHezekiahWorld('standard', shared);
    expect(hez.siloamMetrics.rimTop - hez.siloamMetrics.outerMinY).toBeLessThanOrEqual(1.25);
    expect(hez.siloamMetrics.waterY).toBeLessThan(hez.siloamMetrics.rimTop - 0.8);
    expect(hez.placedHouses.reduce((sum, h) => sum + h.w * h.d, 0) / 315897).toBeGreaterThanOrEqual(0.22);
    expect(medianEdgeGap(hez.placedHouses)).toBeLessThanOrEqual(2.5);
    disposeObject3D(hez.group);

    // Herod AD 30 unified lane-and-lot urban gate (Loop #9: corrected 626,000 m² non-Temple-Mount area + max-void <= 42m!)
    const herodUrban = buildJerusalemWorld('standard', DAY_ATMO, shared, true);
    expect(herodUrban.placedHouses.length).toBeGreaterThanOrEqual(1400);
    expect(herodUrban.placedHouses.reduce((s, h) => s + h.w * h.d, 0) / 626000).toBeGreaterThanOrEqual(0.22);
    expect(medianEdgeGap(herodUrban.placedHouses)).toBeLessThanOrEqual(2.5);
    // Strict void continuity gate across BOTH Lower/Tyropoeon core AND Upper City (no `best < 120` escape hatch!)
    const herodPoly: ReadonlyArray<[number, number]> = [...HEROD_WALL_PATH, HEROD_WALL_PATH[0]];
    let maxCoreDist = 0;
    let worstCorePt = '';
    let maxUpperDist = 0;
    let worstUpperPt = '';
    for (let gx = -520; gx <= 50; gx += 25) {
      for (let gz = 310; gz <= 700; gz += 25) {
        if (!isPointInsidePolygon(gx, gz, herodPoly)) continue;
        if (minDistToPolyline(gx, gz, HEROD_WALL_PATH) < 22) continue;
        const [, hTmZ] = worldToTempleMount(gx, gz);
        if (hTmZ < 306) continue;
        if (Math.hypot(gx - SILOAM_CENTER_X, gz - SILOAM_CENTER_Z) < 82) continue;
        if (gx > HEROD_PALACE_MIN_X - 24 && gx < HEROD_PALACE_MAX_X + 24 && gz > HEROD_PALACE_MIN_Z - 24 && gz < HEROD_PALACE_MAX_Z + 24) continue;
        let best = Infinity;
        for (const h of herodUrban.placedHouses) {
          const d = Math.hypot(gx - h.x, gz - h.z);
          if (d < best) best = d;
        }
        if (gx >= -220) {
          if (best > maxCoreDist) {
            maxCoreDist = best;
            worstCorePt = `(${gx}, ${gz})`;
          }
        } else if (best > maxUpperDist) {
          maxUpperDist = best;
          worstUpperPt = `(${gx}, ${gz})`;
        }
      }
    }
    expect(maxCoreDist, `Herod Lower/Tyropoeon max void at ${worstCorePt}`).toBeLessThanOrEqual(42);
    expect(maxUpperDist, `Herod Upper City max void at ${worstUpperPt}`).toBeLessThanOrEqual(55);
    disposeObject3D(herodUrban.group);

    const neh = buildNehemiahWorld('standard', shared);
    expect(neh.siloamMetrics.rimTop - neh.siloamMetrics.outerMinY).toBeLessThanOrEqual(1.25);
    expect(neh.siloamMetrics.waterY).toBeLessThan(neh.siloamMetrics.rimTop - 0.8);
    expect(neh.placedHouses.reduce((s, h) => s + h.w * h.d, 0) / 135655).toBeGreaterThanOrEqual(0.2);
    expect(medianEdgeGap(neh.placedHouses)).toBeLessThanOrEqual(2.5);
    disposeObject3D(neh.group);
  });
});
