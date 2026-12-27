import type { BiblePlace, RegionId } from '../../types/bibleMap';
import { ISRAEL_PLACES } from './israel';

/**
 * 전체 성경 지명 컬렉션.
 * 추후 `roman-empire.ts`를 추가할 때 이 배열에 스프레드 병합하면
 * 검색·지도·패널이 수정 없이 로마 전역으로 확장된다.
 */
export const ALL_PLACES: BiblePlace[] = [...ISRAEL_PLACES];

export function getPlacesByRegion(region: RegionId): BiblePlace[] {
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
