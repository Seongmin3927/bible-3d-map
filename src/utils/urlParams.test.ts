import { describe, expect, it } from 'vitest';
import {
  buildJourneyShareUrl,
  buildPlaceShareUrl,
  parsePlaceIdFromSearch,
  parseRouteFromLocation,
  syncPlaceParamInUrl,
} from './urlParams';

const VALID_IDS = new Set([
  'jerusalem',
  'bethlehem',
  'sea-of-galilee',
  'mount-sinai',
  'capernaum',
]);

const VALID_TOUR_IDS = new Set([
  'jesus-ministry',
  'paul-missionary-journeys',
]);

describe('parsePlaceIdFromSearch', () => {
  it('parses a valid place ID with or without leading question mark', () => {
    expect(parsePlaceIdFromSearch('?place=jerusalem', VALID_IDS)).toBe('jerusalem');
    expect(parsePlaceIdFromSearch('place=sea-of-galilee', VALID_IDS)).toBe('sea-of-galilee');
    expect(parsePlaceIdFromSearch('?foo=bar&place=bethlehem&baz=1', VALID_IDS)).toBe('bethlehem');
  });

  it('normalizes uppercase letters and surrounding whitespace', () => {
    expect(parsePlaceIdFromSearch('?place=%20Jerusalem%20', VALID_IDS)).toBe('jerusalem');
    expect(parsePlaceIdFromSearch('?place=MOUNT-SINAI', VALID_IDS)).toBe('mount-sinai');
  });

  it('returns null for unknown place IDs', () => {
    expect(parsePlaceIdFromSearch('?place=invalid-id', VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch('?place=atlantis', VALID_IDS)).toBeNull();
  });

  it('rejects injection attempts, path traversal, and special characters', () => {
    expect(parsePlaceIdFromSearch('?place=<script>alert(1)</script>', VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch('?place=%3Cscript%3Ealert(1)%3C/script%3E', VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch('?place=../etc/passwd', VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch('?place=jerusalem/../bethlehem', VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch("?place=jerusalem' OR '1'='1", VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch('?place=javascript:alert(1)', VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch('?place=jerusalem?evil=1', VALID_IDS)).toBeNull();
  });

  it('returns null for empty queries and missing values', () => {
    expect(parsePlaceIdFromSearch('', VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch('?', VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch('?place=', VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch('?place=%20%20', VALID_IDS)).toBeNull();
    expect(parsePlaceIdFromSearch('?other=jerusalem', VALID_IDS)).toBeNull();
  });

  it('returns null for excessively long inputs', () => {
    const longId = 'a'.repeat(120);
    expect(parsePlaceIdFromSearch(`?place=${longId}`, VALID_IDS)).toBeNull();
  });
});

describe('parseRouteFromLocation', () => {
  it('parses clean /place/:id and /journey/:id paths', () => {
    expect(
      parseRouteFromLocation('/place/capernaum', '', VALID_IDS, VALID_TOUR_IDS),
    ).toEqual({ placeId: 'capernaum', tourId: null, customParam: null });

    expect(
      parseRouteFromLocation('/journey/jesus-ministry/', '', VALID_IDS, VALID_TOUR_IDS),
    ).toEqual({ placeId: null, tourId: 'jesus-ministry', customParam: null });
  });

  it('falls back to legacy ?place= and reads ?custom= safely', () => {
    expect(
      parseRouteFromLocation('/', '?place=bethlehem', VALID_IDS, VALID_TOUR_IDS),
    ).toEqual({ placeId: 'bethlehem', tourId: null, customParam: null });

    expect(
      parseRouteFromLocation('/', '?custom=abc123', VALID_IDS, VALID_TOUR_IDS),
    ).toEqual({ placeId: null, tourId: null, customParam: 'abc123' });
  });
});

describe('buildPlaceShareUrl & buildJourneyShareUrl', () => {
  it('builds clean path URLs without stacking ?place= onto /place/:old', () => {
    expect(buildPlaceShareUrl('https://example.com/', 'jerusalem')).toBe(
      'https://example.com/place/jerusalem',
    );
    expect(
      buildPlaceShareUrl('https://example.com/place/capernaum?place=old', 'Sea-Of-Galilee'),
    ).toBe('https://example.com/place/sea-of-galilee');
    expect(buildJourneyShareUrl('https://example.com/place/old', 'jesus-ministry')).toBe(
      'https://example.com/journey/jesus-ministry',
    );
  });

  it('strips invalid place IDs instead of injecting unsafe values', () => {
    expect(
      buildPlaceShareUrl('https://example.com/?place=jerusalem', '<script>alert(1)</script>'),
    ).toBe('https://example.com/');
  });
});

describe('syncPlaceParamInUrl', () => {
  it('safely no-ops in non-browser (Node/SSR) environments', () => {
    expect(() => syncPlaceParamInUrl('jerusalem')).not.toThrow();
    expect(() => syncPlaceParamInUrl(null)).not.toThrow();
  });
});
