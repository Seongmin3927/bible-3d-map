import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createSharedUniforms } from '../../shared/sharedShaders';
import { TEST_DAY_ATMO, expectFullyDisposed, expectHousesGrounded, expectInstancingSafe, expectSharedSun } from '../../shared/sceneTestKit';
import { FIRST_TEMPLE_DIMENSIONS, FOREST_OF_LEBANON } from './solomonTemple';
import { buildSolomonWorld } from './solomonWorld';

describe('Solomon, about BC 950', () => {
  const shared = createSharedUniforms(TEST_DAY_ATMO);

  it('keeps the measures of 1 Kings 6-7 in one cubit', () => {
    const cubit = FIRST_TEMPLE_DIMENSIONS.lengthM / 60;
    expect(FOREST_OF_LEBANON.lengthM / cubit).toBeCloseTo(100, 0);
    expect(FOREST_OF_LEBANON.widthM / cubit).toBeCloseTo(50, 0);
    expect(FOREST_OF_LEBANON.heightM / cubit).toBeCloseTo(30, 0);
    expect(FOREST_OF_LEBANON.rows * FOREST_OF_LEBANON.perRow).toBe(45);
  });

  it('shows gold only at the nave doors, 45 cedar pillars, and grounds houses and people', () => {
    const w = buildSolomonWorld('standard', shared);
    const forest = w.group.getObjectByName('forest-of-lebanon-pillars') as THREE.InstancedMesh;
    expect(forest.count).toBe(45);

    const gold = new THREE.Box3();
    w.group.updateMatrixWorld(true);
    w.group.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (mat?.color?.getHexString?.() === 'd8aa43') gold.expandByObject(o);
    });
    expect(gold.isEmpty()).toBe(false);
    const size = gold.getSize(new THREE.Vector3());
    expect(size.y).toBeLessThan(8);
    expect(size.x).toBeLessThan(1);

    expectHousesGrounded(w.placedHouses, w.getTerrainHeight);
    for (const [x, y, z] of w.feet) expect(y).toBeGreaterThan(w.getTerrainHeight(x, z) - 0.05);
    expect(w.stats.triangles).toBeLessThanOrEqual(250_000);
    expect(w.stats.drawCalls).toBeLessThan(80);
    expectSharedSun(w.group, shared);
    expectInstancingSafe(w.group);
    expectFullyDisposed(w.group);
  }, 20_000);
});
