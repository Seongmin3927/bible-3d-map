import type { BiblePlace } from '../../types/bibleMap';
import israelCoreData from './israel-core.json';

/**
 * 이스라엘 및 인접 중동 핵심 성경 지명 30곳.
 * - 원본 데이터: `src/data/places/israel-core.json`
 * - 본문 정책: 저작권 만료 개역한글(KRV, 검증된 대표 구절) 또는 설교용 요약(SUMMARY)만 포함
 *   (개역개정판(1998) 무단 본문 미포함)
 */
export const ISRAEL_PLACES: BiblePlace[] = israelCoreData as BiblePlace[];
