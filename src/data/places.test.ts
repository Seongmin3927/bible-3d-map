import { describe, expect, it } from 'vitest';
import type { VerseTranslation } from '../types/bibleMap';
import { ALL_PLACES, getAdjacentPlaceIds, getPlaceById, getPlacesByRegion } from './places';
import { ISRAEL_PLACES } from './places/israel';
import { DEFAULT_REGION_ID, REGIONS, getRegionById } from './regions';

const ALLOWED_TRANSLATIONS = new Set<VerseTranslation>(['KRV', 'SUMMARY', 'CUSTOM']);

describe('regions configuration', () => {
  it('defines israel-core as active default region', () => {
    const israel = getRegionById(DEFAULT_REGION_ID);
    expect(israel).toBeDefined();
    expect(israel?.id).toBe('israel-core');
    expect(israel?.status).toBe('active');
    expect(israel?.initialCamera.center).toHaveLength(2);
    expect(israel?.initialCamera.zoom).toBeGreaterThanOrEqual(5);
    expect(israel?.initialCamera.zoom).toBeLessThanOrEqual(16);
  });

  it('activates roman-empire and exodus-mesopotamia expansion regions', () => {
    const roman = getRegionById('roman-empire');
    const exodus = getRegionById('exodus-mesopotamia');
    expect(roman).toBeDefined();
    expect(roman?.status).toBe('active');
    expect(exodus).toBeDefined();
    expect(exodus?.status).toBe('active');
    expect(REGIONS.map((r) => r.id)).toEqual([
      'israel-core',
      'roman-empire',
      'exodus-mesopotamia',
    ]);
  });
});

describe('biblical places integrity', () => {
  it('contains at least 137 curated biblical places with unique IDs', () => {
    expect(ISRAEL_PLACES.length).toBeGreaterThanOrEqual(60);
    expect(ALL_PLACES.length).toBeGreaterThanOrEqual(137);

    const ids = ALL_PLACES.map((place) => place.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const keyId of ['tarshish', 'smyrna', 'laodicea', 'megiddo', 'rameses']) {
      expect(getPlaceById(keyId)?.reviewStatus).toBe('verified');
    }
  });

  it('keeps all coordinates within Israel to Mount Sinai bounding box', () => {
    for (const place of ISRAEL_PLACES) {
      expect(place.lat, `${place.id} lat`).toBeGreaterThanOrEqual(28);
      expect(place.lat, `${place.id} lat`).toBeLessThanOrEqual(34);
      expect(place.lng, `${place.id} lng`).toBeGreaterThanOrEqual(33);
      expect(place.lng, `${place.id} lng`).toBeLessThanOrEqual(37);
    }
  });

  it('has valid 3D camera settings, non-empty summaries, and unique verses with safe translation tags', () => {
    const verseIds = new Set<string>();

    for (const place of ALL_PLACES) {
      expect(place.nameKo.trim().length, `${place.id} nameKo`).toBeGreaterThan(0);
      expect(place.nameEn.trim().length, `${place.id} nameEn`).toBeGreaterThan(0);
      expect(place.summary.trim().length, `${place.id} summary`).toBeGreaterThan(0);

      expect(place.camera.zoom, `${place.id} zoom`).toBeGreaterThanOrEqual(5);
      expect(place.camera.zoom, `${place.id} zoom`).toBeLessThanOrEqual(16);
      expect(place.camera.pitch, `${place.id} pitch`).toBeGreaterThanOrEqual(0);
      expect(place.camera.pitch, `${place.id} pitch`).toBeLessThanOrEqual(85);
      expect(place.camera.bearing, `${place.id} bearing`).toBeGreaterThanOrEqual(-180);
      expect(place.camera.bearing, `${place.id} bearing`).toBeLessThanOrEqual(180);

      expect(place.verses.length, `${place.id} verses`).toBeGreaterThanOrEqual(1);

      for (const verse of place.verses) {
        expect(verseIds.has(verse.id), `duplicate verse id: ${verse.id}`).toBe(false);
        verseIds.add(verse.id);

        expect(verse.reference.trim().length, `${verse.id} reference`).toBeGreaterThan(0);
        expect(verse.osis.trim().length, `${verse.id} osis`).toBeGreaterThan(0);
        expect(verse.osis, `${verse.id} osis format`).toMatch(
          /^[1-3]?[A-Za-z]+\.\d+\.\d+(-[1-3]?[A-Za-z]+\.\d+\.\d+)?$/,
        );
        expect(ALLOWED_TRANSLATIONS.has(verse.translation), `${verse.id} translation`).toBe(true);
        expect(verse.text.trim().length, `${verse.id} text`).toBeGreaterThan(0);
      }
    }
  });
  it('includes v2 elevationMeters, scaleCompare, youthInsight on all places and >= 15 eye-level POVs', () => {
    let eyeLevelCount = 0;

    for (const place of ALL_PLACES) {
      expect(Number.isFinite(place.elevationMeters), `${place.id} elevationMeters`).toBe(true);
      expect(place.elevationMeters, `${place.id} elevationMeters min`).toBeGreaterThanOrEqual(-500);
      expect(place.elevationMeters, `${place.id} elevationMeters max`).toBeLessThanOrEqual(3500);
      expect(place.scaleCompare.trim().length, `${place.id} scaleCompare`).toBeGreaterThan(0);
      expect(place.youthInsight.trim().length, `${place.id} youthInsight`).toBeGreaterThan(0);

      if (place.eyeLevelView) {
        eyeLevelCount += 1;
        expect(place.eyeLevelView.labelKo.trim().length, `${place.id} pov label`).toBeGreaterThan(0);
        expect(place.eyeLevelView.caption.trim().length, `${place.id} pov caption`).toBeGreaterThan(0);
        expect(place.eyeLevelView.camera.center).toHaveLength(2);
        expect(place.eyeLevelView.camera.pitch, `${place.id} pov pitch`).toBeGreaterThanOrEqual(72);
        expect(place.eyeLevelView.camera.pitch, `${place.id} pov pitch`).toBeLessThanOrEqual(83);
        expect(place.eyeLevelView.camera.zoom, `${place.id} pov zoom`).toBeGreaterThanOrEqual(10);
        expect(place.eyeLevelView.camera.zoom, `${place.id} pov zoom`).toBeLessThanOrEqual(16);
      }
    }

    expect(eyeLevelCount).toBeGreaterThanOrEqual(15);
  });
});

describe('places lookup helpers', () => {
  it('filters places by region including all', () => {
    expect(getPlacesByRegion('israel-core').length).toBeGreaterThanOrEqual(60);
    expect(getPlacesByRegion('roman-empire').length).toBeGreaterThanOrEqual(53);
    expect(getPlacesByRegion('exodus-mesopotamia').length).toBeGreaterThanOrEqual(24);
    expect(getPlacesByRegion('all').length).toBe(ALL_PLACES.length);
  });

  it('safely returns undefined for invalid or empty IDs', () => {
    expect(getPlaceById('jerusalem')?.nameKo).toBe('예루살렘');
    expect(getPlaceById('  JERUSALEM  ')?.id).toBe('jerusalem');
    expect(getPlaceById('invalid-place-id')).toBeUndefined();
    expect(getPlaceById('')).toBeUndefined();
    expect(getPlaceById(null)).toBeUndefined();
    expect(getPlaceById(undefined)).toBeUndefined();
  });

  it('computes previous and next adjacent place IDs with wrap-around', () => {
    const first = ISRAEL_PLACES[0].id;
    const last = ISRAEL_PLACES[ISRAEL_PLACES.length - 1].id;

    expect(getAdjacentPlaceIds(ISRAEL_PLACES, first)).toEqual({
      prevId: last,
      nextId: ISRAEL_PLACES[1].id,
    });
    expect(getAdjacentPlaceIds(ISRAEL_PLACES, last)).toEqual({
      prevId: ISRAEL_PLACES[ISRAEL_PLACES.length - 2].id,
      nextId: first,
    });
    expect(getAdjacentPlaceIds(ISRAEL_PLACES, 'unknown')).toEqual({
      prevId: null,
      nextId: null,
    });
    expect(getAdjacentPlaceIds([], first)).toEqual({
      prevId: null,
      nextId: null,
    });
    expect(getAdjacentPlaceIds([ISRAEL_PLACES[0]], first)).toEqual({
      prevId: null,
      nextId: null,
    });
  });
});
