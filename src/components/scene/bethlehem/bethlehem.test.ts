import * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { CYPRESS_GLB_TRIS, OLIVE_GLB_TRIS } from '../shared/sharedEffects';
import { disposeObject3D } from '../shared/sharedGeometry';
import { createSharedUniforms } from '../shared/sharedShaders';
import type { SceneAtmosphereParams } from '../shared/sharedShaders';
import {
  BETHLEHEM_CAVE,
  BETHLEHEM_FRAMING,
  BETHLEHEM_MANGER_HOUSE,
  BETHLEHEM_PINS,
  getBethlehemHeight,
} from './bethlehemMath';
import { buildBethlehemWorld, type BethlehemWorldResult } from './bethlehemWorld';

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
  altarLightIntensity: 0,
};

const shared = createSharedUniforms(DAY_ATMO);
const worlds = {
  standard: buildBethlehemWorld('standard', shared, false),
  standardStar: buildBethlehemWorld('standard', shared, true),
  cinematic: buildBethlehemWorld('cinematic', shared, false),
  cinematicStar: buildBethlehemWorld('cinematic', shared, true),
};
const day = worlds.standard;
const star = worlds.standardStar;

/** Triangles once the browser swaps the procedural trees for the larger GLB ones. */
function trianglesWithGlbTrees(w: BethlehemWorldResult): number {
  const { olive, cypress } = w.treeCounts;
  let tris = w.stats.triangles + olive * OLIVE_GLB_TRIS + cypress * CYPRESS_GLB_TRIS;
  w.group.traverse((o) => {
    if (!(o instanceof THREE.InstancedMesh) || (o.count !== olive && o.count !== cypress)) return;
    const g = o.geometry;
    tris -= ((g.index?.count ?? g.attributes.position.count) / 3) * o.count;
  });
  return tris;
}

function shaderMaterials(w: BethlehemWorldResult): THREE.ShaderMaterial[] {
  const out = new Set<THREE.ShaderMaterial>();
  w.group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.ShaderMaterial) out.add(o.material);
  });
  return [...out];
}

describe('Bethlehem (BC 6-4)', () => {
  afterAll(() => Object.values(worlds).forEach((w) => disposeObject3D(w.group)));

  it.each([
    ['standard', 250_000],
    ['standardStar', 250_000],
    ['cinematic', 380_000],
    ['cinematicStar', 380_000],
  ] as const)('%s stays under 80 draws and its triangle budget, points and GLB trees included', (key, budget) => {
    const w = worlds[key];
    let points = 0;
    w.group.traverse((o) => {
      if (o instanceof THREE.Points) points += 1;
    });
    expect(w.stats.drawCalls + points).toBeLessThan(80);
    expect(w.stats.triangles).toBeLessThanOrEqual(budget);
    expect(trianglesWithGlbTrees(w)).toBeLessThanOrEqual(budget);
  });

  it('builds a dense village with rooftop stairs', () => {
    expect(day.placedHouses.length).toBeGreaterThanOrEqual(120);
    expect(day.rooftopStairCount).toBeGreaterThanOrEqual(10);
  });

  it('buries every house and prop foundation below its lowest ground', () => {
    for (const h of day.placedHouses) expect(h.baseBottomY).toBeLessThan(h.minCornerY - 0.5);
    expect(day.groundedProps.length).toBeGreaterThan(200);
    for (const p of day.groundedProps) expect(p.bottomY, p.id).toBeLessThan(p.minGroundY - 0.3);
  });

  it('keeps every door sill above grade and within reach of its steps', () => {
    for (const h of day.placedHouses) {
      expect(h.doorSillY).toBeGreaterThan(h.doorGroundY);
      expect(h.doorSillY - h.doorGroundY).toBeLessThan(1.8);
    }
  });

  it('joins the manger stall to a house with a guest room, and keeps terrain out of the stall', () => {
    const { guestRoom } = BETHLEHEM_MANGER_HOUSE;
    const { mouthX, z, depthM, halfWidthM, heightM, floorY } = BETHLEHEM_CAVE;
    expect(guestRoom.x - guestRoom.w / 2).toBeLessThan(mouthX - depthM);
    expect(Math.abs(guestRoom.z - z) + halfWidthM).toBeLessThan(guestRoom.d / 2);
    expect(guestRoom.floorAboveStallM).toBeGreaterThan(heightM);
    for (let x = mouthX - depthM; x <= mouthX + 3; x += 0.5) {
      for (const dz of [-halfWidthM, 0, halfWidthM]) expect(getBethlehemHeight(x, z + dz)).toBeLessThan(floorY);
    }
    const nearest = Math.min(...day.placedHouses.map((h) => Math.hypot(h.x - guestRoom.x, h.z - guestRoom.z)));
    expect(nearest).toBeLessThan(30);
  });

  it('brightens the event light and lamps for the star night', () => {
    expect(star.eventLight?.intensity ?? 0).toBeGreaterThan(day.eventLight?.intensity ?? 0);
    const glow = (w: BethlehemWorldResult) => {
      const lights: number[] = [];
      w.group.traverse((o) => {
        if (o instanceof THREE.PointLight) lights.push(o.intensity);
      });
      return lights;
    };
    expect(glow(star)).toHaveLength(glow(day).length); // same light count: no shader recompile on toggle
    glow(star).forEach((v, i) => expect(v).toBeGreaterThan(glow(day)[i]));
  });

  it('shares live sun/fog uniforms and never double-tints the rock', () => {
    const lit = shaderMaterials(star).filter((m) => m.uniforms.uSunDir);
    expect(lit.length).toBeGreaterThanOrEqual(2);
    for (const m of lit) {
      expect(m.uniforms.uSunDir).toBe(shared.uSunDir);
      expect(m.uniforms.uFogColor).toBe(shared.uFogColor);
      expect(m.uniforms.uEventLightIntensity).toBe(shared.uEventLightIntensity);
      if (m.uniforms.uTint) expect((m.uniforms.uTint.value as THREE.Color).getHexString()).toBe('ffffff');
    }
    day.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh && o.material instanceof THREE.ShaderMaterial) {
        expect(o.material.vertexShader).toContain('USE_INSTANCING');
      }
    });
  });

  it.each(['manger', 'shepherds'] as const)('frames the %s pin on screen with a clear line of sight', (key) => {
    const { camera, target } = BETHLEHEM_FRAMING[key];
    const pin = new THREE.Vector3(...BETHLEHEM_PINS[key]);
    for (const aspect of [16 / 9, 9 / 16]) {
      const cam = new THREE.PerspectiveCamera(46, aspect, 2, 9500);
      cam.position.set(...camera);
      cam.lookAt(...target);
      cam.updateMatrixWorld();
      const ndc = pin.clone().project(cam);
      expect(Math.abs(ndc.x)).toBeLessThan(0.9);
      expect(Math.abs(ndc.y)).toBeLessThan(0.8);
    }
    day.group.updateMatrixWorld(true);
    const from = new THREE.Vector3(...camera);
    const dist = from.distanceTo(pin);
    const ray = new THREE.Raycaster(from, pin.clone().sub(from).normalize(), 0, dist - 0.3);
    const hits = ray.intersectObjects(day.group.children.filter((o) => o instanceof THREE.Mesh), false);
    expect(hits).toHaveLength(0);
  });
});
