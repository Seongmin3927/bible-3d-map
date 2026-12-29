import { useMemo } from 'react';
import type { BiblePlace, FilterState } from '../types/bibleMap';

function matchesQuery(place: BiblePlace, normalizedQuery: string): boolean {
  if (!normalizedQuery) {
    return true;
  }

  if (place.nameKo.toLowerCase().includes(normalizedQuery)) return true;
  if (place.nameEn.toLowerCase().includes(normalizedQuery)) return true;
  if (place.summary.toLowerCase().includes(normalizedQuery)) return true;

  if (place.aliases?.some((alias) => alias.toLowerCase().includes(normalizedQuery))) {
    return true;
  }

  return place.verses.some(
    (verse) =>
      verse.reference.toLowerCase().includes(normalizedQuery) ||
      (verse.eventTitle?.toLowerCase().includes(normalizedQuery) ?? false),
  );
}

function matchesEra(place: BiblePlace, era: FilterState['era']): boolean {
  if (era === 'all') {
    return true;
  }
  if (era === 'old-testament') {
    return place.era === 'old-testament' || place.era === 'both';
  }
  if (era === 'new-testament') {
    return place.era === 'new-testament' || place.era === 'both';
  }
  return place.era === 'both';
}

export function filterPlaces(
  places: readonly BiblePlace[],
  filter: FilterState,
): BiblePlace[] {
  const normalizedQuery = filter.query.trim().toLowerCase();

  return places.filter((place) => {
    if (filter.region !== 'all' && place.region !== filter.region) return false;
    if (!matchesEra(place, filter.era)) return false;
    if (filter.category !== 'all' && place.category !== filter.category) return false;
    return matchesQuery(place, normalizedQuery);
  });
}

export function useFilteredPlaces(
  places: readonly BiblePlace[],
  filter: FilterState,
): BiblePlace[] {
  return useMemo(
    () => filterPlaces(places, filter),
    [places, filter.query, filter.region, filter.era, filter.category],
  );
}
