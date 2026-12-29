import { describe, expect, it } from 'vitest';
import {
  MAX_QR_URL_LENGTH,
  buildCustomJourneyShareUrl,
  decodeCustomJourney,
  encodeCustomJourney,
  type CustomJourneyDraft,
} from './customJourney';

const VALID_IDS = new Set([
  'jerusalem',
  'bethlehem',
  'nazareth',
  'capernaum',
  'jericho',
  'ephesus',
  'rome',
]);

describe('customJourney utilities', () => {
  const sampleDraft: CustomJourneyDraft = {
    id: 'test-draft',
    title: '주일 청년부 설교 동선',
    stops: [
      { placeId: 'bethlehem', perspective: 'aerial', memo: '겸손의 시작 <script>alert(1)</script>' },
      { placeId: 'nazareth', perspective: 'eye-level', memo: '숨은 성장의 시간' },
      { placeId: 'jerusalem', perspective: 'eye-level', memo: '십자가와 부활의 절정' },
    ],
  };

  it('round-trips encode/decode and sanitizes XSS/control chars in memos', () => {
    const encoded = encodeCustomJourney(sampleDraft, { compactForQr: false });
    const decoded = decodeCustomJourney(encoded, VALID_IDS);
    expect(decoded).not.toBeNull();
    expect(decoded?.steps).toHaveLength(3);
    expect(decoded?.steps[0].placeId).toBe('bethlehem');
    expect(decoded?.steps[0].narration).not.toContain('<script>');
    expect(decoded?.steps[1].useEyeLevel).toBe(true);
  });

  it('keeps compact bulletin QR URL <= 300 chars and omits memos', () => {
    const qrUrl = buildCustomJourneyShareUrl(
      'https://bible-3d-map.wbluddy.workers.dev',
      sampleDraft,
      { compactForQr: true },
    );
    expect(qrUrl.length).toBeLessThanOrEqual(MAX_QR_URL_LENGTH);
    const param = new URL(qrUrl).searchParams.get('custom');
    const decoded = decodeCustomJourney(param, VALID_IDS);
    expect(decoded?.steps).toHaveLength(3);
    expect(decoded?.steps[0].narration).not.toContain('겸손의 시작');
  });

  it('rejects unknown place IDs, oversized payloads, and malformed data', () => {
    const invalidDraft: CustomJourneyDraft = {
      id: 'bad',
      title: 'bad',
      stops: [
        { placeId: 'atlantis', perspective: 'aerial' },
        { placeId: 'jerusalem', perspective: 'aerial' },
      ],
    };
    const encodedBad = encodeCustomJourney(invalidDraft);
    // Only 1 valid stop left (< MIN_CUSTOM_STOPS = 2) -> rejected
    expect(decodeCustomJourney(encodedBad, VALID_IDS)).toBeNull();
    expect(decodeCustomJourney('a'.repeat(1900), VALID_IDS)).toBeNull();
    expect(decodeCustomJourney('not-valid-lz!!!', VALID_IDS)).toBeNull();
    expect(decodeCustomJourney('', VALID_IDS)).toBeNull();
  });
});
