import {
  compressToEncodedURIComponent,
  decompressFromEncodedURIComponent,
} from 'lz-string';
import type { BiblePlace, StoryTour, ViewPerspective } from '../types/bibleMap';

export const CUSTOM_JOURNEY_STORAGE_KEY = 'bible-3d-map:custom-journeys:v1';
export const MAX_CUSTOM_PARAM_LENGTH = 1800;
export const MAX_QR_URL_LENGTH = 300;
export const MIN_CUSTOM_STOPS = 2;
export const MAX_CUSTOM_STOPS = 6;

export interface CustomJourneyStop {
  placeId: string;
  perspective?: ViewPerspective;
  memo?: string;
}

export interface CustomJourneyDraft {
  id: string;
  title: string;
  stops: CustomJourneyStop[];
  createdAt?: number;
}

interface EncodedPayloadV1 {
  v: 1;
  t: string;
  s: Array<[string, 0 | 1] | [string, 0 | 1, string]>;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Encodes a custom journey draft into a compressed `?custom=` parameter string.
 * When `compactForQr` is true, strips memos and truncates title so the full
 * bulletin QR URL stays <= 300 characters for reliable mobile scanning.
 */
export function encodeCustomJourney(
  draft: CustomJourneyDraft,
  options?: { compactForQr?: boolean },
): string {
  const compact = Boolean(options?.compactForQr);
  const title = sanitizeText(draft.title || '나만의 설교 동선', compact ? 24 : 48);
  const stops = draft.stops.slice(0, MAX_CUSTOM_STOPS).map((stop) => {
    const pFlag: 0 | 1 = stop.perspective === 'eye-level' ? 1 : 0;
    const memo = compact ? '' : sanitizeText(stop.memo ?? '', 120);
    return memo
      ? ([stop.placeId.trim().toLowerCase(), pFlag, memo] as [string, 0 | 1, string])
      : ([stop.placeId.trim().toLowerCase(), pFlag] as [string, 0 | 1]);
  });

  const payload: EncodedPayloadV1 = {
    v: 1,
    t: title,
    s: stops,
  };

  return compressToEncodedURIComponent(JSON.stringify(payload));
}

export function buildCustomJourneyShareUrl(
  origin: string,
  draft: CustomJourneyDraft,
  options?: { compactForQr?: boolean },
): string {
  const encoded = encodeCustomJourney(draft, options);
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}/?custom=${encoded}`;
}

export function decodeCustomJourney(
  raw: string | null | undefined,
  validPlaceIds: ReadonlySet<string>,
  lookupPlace?: (id: string) => BiblePlace | undefined,
): StoryTour | null {
  if (!raw || typeof raw !== 'string') return null;
  if (raw.length === 0 || raw.length > MAX_CUSTOM_PARAM_LENGTH) return null;

  let jsonStr: string | null = null;
  try {
    jsonStr = decompressFromEncodedURIComponent(raw);
  } catch {
    return null;
  }
  if (!jsonStr || jsonStr.length > MAX_CUSTOM_PARAM_LENGTH * 4) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;

  const obj = parsed as Partial<EncodedPayloadV1>;
  if (obj.v !== 1 || !Array.isArray(obj.s)) return null;

  const validStops: CustomJourneyStop[] = [];
  for (const entry of obj.s) {
    if (!Array.isArray(entry) || entry.length < 2) continue;
    const idRaw = typeof entry[0] === 'string' ? entry[0].trim().toLowerCase() : '';
    if (!/^[a-z0-9-]+$/.test(idRaw) || !validPlaceIds.has(idRaw)) continue;
    const perspective: ViewPerspective = entry[1] === 1 ? 'eye-level' : 'aerial';
    const memo = entry.length >= 3 ? sanitizeText(entry[2], 120) : '';
    validStops.push({ placeId: idRaw, perspective, memo });
    if (validStops.length >= MAX_CUSTOM_STOPS) break;
  }

  if (validStops.length < MIN_CUSTOM_STOPS) return null;

  const title = sanitizeText(obj.t, 48) || '나만의 설교 동선';
  return draftToStoryTour(
    {
      id: `custom-${validStops.map((s) => s.placeId).join('-')}`,
      title,
      stops: validStops,
    },
    lookupPlace,
  );
}

export function draftToStoryTour(
  draft: CustomJourneyDraft,
  lookupPlace?: (id: string) => BiblePlace | undefined,
): StoryTour {
  return {
    id: draft.id || 'custom-journey',
    titleKo: sanitizeText(draft.title, 48) || '나만의 설교 동선',
    subtitle: `사용자 맞춤 설교 동선 · ${draft.stops.length}곳`,
    era: 'both',
    estimatedMinutes: Math.max(2, draft.stops.length * 2),
    accentColor: '#e5b869',
    steps: draft.stops.map((stop, idx) => {
      const place = lookupPlace?.(stop.placeId);
      const primaryVerse =
        place?.verses.find((v) => v.translation === 'KRV') ?? place?.verses[0];
      return {
        id: `${draft.id || 'custom'}-step-${idx + 1}-${stop.placeId}`,
        placeId: stop.placeId,
        titleKo: `${idx + 1}. ${place?.nameKo ?? stop.placeId}`,
        narration:
          sanitizeText(stop.memo, 120) ||
          place?.youthInsight ||
          `${place?.nameKo ?? stop.placeId} 현장으로 이동합니다.`,
        verseRef: primaryVerse?.reference,
        verseSnippet: primaryVerse?.text,
        verseTranslation: primaryVerse?.translation,
        travelMode: 'walk',
        useEyeLevel: stop.perspective === 'eye-level',
      };
    }),
  };
}

export function loadSavedCustomJourneys(): CustomJourneyDraft[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_JOURNEY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomJourneyDraft =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        Array.isArray(item.stops) &&
        item.stops.length >= MIN_CUSTOM_STOPS &&
        item.stops.length <= MAX_CUSTOM_STOPS,
    );
  } catch {
    return [];
  }
}

export function saveCustomJourney(draft: CustomJourneyDraft): CustomJourneyDraft[] {
  const existing = loadSavedCustomJourneys().filter((d) => d.id !== draft.id);
  const next = [
    {
      ...draft,
      title: sanitizeText(draft.title, 48) || '나만의 설교 동선',
      stops: draft.stops.slice(0, MAX_CUSTOM_STOPS).map((s) => ({
        placeId: s.placeId,
        perspective: s.perspective === 'eye-level' ? 'eye-level' as const : 'aerial' as const,
        memo: sanitizeText(s.memo ?? '', 120),
      })),
      createdAt: draft.createdAt ?? Date.now(),
    },
    ...existing,
  ].slice(0, 12);

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CUSTOM_JOURNEY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota/storage errors.
    }
  }
  return next;
}

export function deleteCustomJourney(id: string): CustomJourneyDraft[] {
  const next = loadSavedCustomJourneys().filter((d) => d.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CUSTOM_JOURNEY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota/storage errors.
    }
  }
  return next;
}
