import { describe, expect, it } from 'vitest';
import { getPlaceById } from './places';
import { BIBLICAL_SCENES, getSceneByPlaceId, has3DScene } from './scenes';

describe('biblical 3D scenes integrity', () => {
  it('registers Jerusalem 1st-century diorama with valid placeId', () => {
    const jerusalem = getSceneByPlaceId('jerusalem');
    expect(jerusalem).toBeDefined();
    expect(has3DScene('jerusalem')).toBe(true);
    expect(has3DScene('  JERUSALEM  ')).toBe(true);
    expect(has3DScene('non-existent')).toBe(false);
    expect(getSceneByPlaceId(null)).toBeUndefined();
    expect(getPlaceById(jerusalem!.placeId)).toBeDefined();
  });

  it('has unique viewpoints and hotspots with finite coordinates and required emphasis landmarks', () => {
    for (const scene of BIBLICAL_SCENES) {
      expect(scene.glbUrl).toMatch(/^\/scenes\/.+\.glb$/);
      expect(scene.dracoPath).toBe('/draco/');
      expect(scene.viewpoints.length).toBeGreaterThanOrEqual(5);
      expect(scene.hotspots.length).toBeGreaterThanOrEqual(6);

      const vpIds = scene.viewpoints.map((vp) => vp.id);
      expect(new Set(vpIds).size).toBe(vpIds.length);
      expect(vpIds).toContain(scene.defaultViewpointId);

      const hsIds = scene.hotspots.map((hs) => hs.id);
      expect(new Set(hsIds).size).toBe(hsIds.length);

      // Must include Herod's Temple, Golgotha, and Pool of Siloam
      expect(vpIds).toContain('temple');
      expect(vpIds).toContain('golgotha');
      expect(vpIds).toContain('siloam');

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
        for (const n of [...hs.position, ...hs.cameraPosition, ...hs.cameraTarget]) {
          expect(Number.isFinite(n)).toBe(true);
        }
      }
    }
  });
});
