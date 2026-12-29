import type { BiblePlace, RegionId } from '../../types/bibleMap';
import exodusMesopotamiaData from './exodus-mesopotamia.json';
import israelCoreData from './israel-core.json';
import romanEmpireData from './roman-empire.json';

export const ISRAEL_PLACES: BiblePlace[] = israelCoreData as BiblePlace[];
export const ROMAN_EMPIRE_PLACES: BiblePlace[] = romanEmpireData as BiblePlace[];
export const EXODUS_MESOPOTAMIA_PLACES: BiblePlace[] =
  exodusMesopotamiaData as BiblePlace[];

/**
 * 전체 성경 지명 컬렉션 (권역별 JSON 동기 병합).
 */
export const ALL_PLACES: BiblePlace[] = [
  ...ISRAEL_PLACES,
  ...ROMAN_EMPIRE_PLACES,
  ...EXODUS_MESOPOTAMIA_PLACES,
];

/**
 * 검수 완료(`reviewStatus !== 'draft'`)된 기본 노출 지명.
 */
export const VERIFIED_PLACES: BiblePlace[] = ALL_PLACES.filter(
  (place) => place.reviewStatus !== 'draft',
);

export function getPlacesByRegion(region: 'all' | RegionId): BiblePlace[] {
  if (region === 'all') {
    return ALL_PLACES;
  }
  return ALL_PLACES.filter((place) => place.region === region);
}

export function getPlaceById(id: string | null | undefined): BiblePlace | undefined {
  if (!id) {
    return undefined;
  }
  const normalized = id.trim().toLowerCase();
  return ALL_PLACES.find((place) => place.id === normalized);
}

export function getAdjacentPlaceIds(
  places: readonly BiblePlace[],
  currentId: string | null | undefined,
): { prevId: string | null; nextId: string | null } {
  if (!currentId || places.length === 0) {
    return { prevId: null, nextId: null };
  }
  const index = places.findIndex((place) => place.id === currentId);
  if (index === -1) {
    return { prevId: null, nextId: null };
  }
  if (places.length === 1) {
    return { prevId: null, nextId: null };
  }
  const prevIndex = (index - 1 + places.length) % places.length;
  const nextIndex = (index + 1) % places.length;
  return {
    prevId: places[prevIndex].id,
    nextId: places[nextIndex].id,
  };
}
