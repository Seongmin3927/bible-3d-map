import type { StoryTour } from '../types/bibleMap';
import toursData from './journeys/tours.json';

/**
 * 청년부 · 중고등부 설교용 성경 스토리 여정 프리셋.
 * - 원본 데이터: `src/data/journeys/tours.json`
 * - 저작권 정책: 개역개정판(1998) 무단 본문 미포함 (검증된 개역한글(KRV) 핵심 구절 또는 요약)
 */
export const STORY_TOURS: StoryTour[] = toursData as StoryTour[];

const LEGACY_TOUR_ALIASES: Record<string, string> = {
  'paul-missionary-journeys': 'paul-1st-journey',
};

export function getTourById(id: string | null | undefined): StoryTour | undefined {
  if (!id) return undefined;
  const normalized = id.trim().toLowerCase();
  if (!normalized) return undefined;
  const resolved = LEGACY_TOUR_ALIASES[normalized] ?? normalized;
  return STORY_TOURS.find((tour) => tour.id === resolved);
}
