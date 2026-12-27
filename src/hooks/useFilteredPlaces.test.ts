import { describe, expect, it } from 'vitest';
import { ISRAEL_PLACES } from '../data/places/israel';
import type { BiblePlace, FilterState } from '../types/bibleMap';
import { filterPlaces } from './useFilteredPlaces';

const BASE_FILTER: FilterState = {
  query: '',
  region: 'israel-core',
  era: 'all',
  category: 'all',
};

describe('filterPlaces', () => {
  it('기본 필터에서는 선택 지역의 전체 지명을 반환한다', () => {
    const result = filterPlaces(ISRAEL_PLACES, BASE_FILTER);
    expect(result).toHaveLength(ISRAEL_PLACES.length);
  });

  it('한글 지명과 공백 trim 검색을 지원한다', () => {
    const result = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      query: '  예루살렘  ',
    });
    expect(result.some((p) => p.id === 'jerusalem')).toBe(true);
    expect(result[0].id).toBe('jerusalem');
  });

  it('영문 지명 대소문자 무시 검색을 지원한다', () => {
    const lower = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      query: 'capernaum',
    });
    const upper = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      query: 'CAPERNAUM',
    });
    expect(lower.map((p) => p.id)).toContain('capernaum');
    expect(upper.map((p) => p.id)).toEqual(lower.map((p) => p.id));
  });

  it('별칭(시온) 검색으로 예루살렘을 찾는다', () => {
    const result = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      query: '시온',
    });
    expect(result.map((p) => p.id)).toContain('jerusalem');
  });

  it('구절 reference와 eventTitle로 검색할 수 있다', () => {
    const sample = ISRAEL_PLACES.find((p) => p.verses.some((v) => Boolean(v.eventTitle)));
    expect(sample).toBeDefined();
    const verse = sample!.verses.find((v) => Boolean(v.eventTitle))!;

    const byRef = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      query: verse.reference,
    });
    expect(byRef.map((p) => p.id)).toContain(sample!.id);

    const byEvent = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      query: verse.eventTitle!,
    });
    expect(byEvent.map((p) => p.id)).toContain(sample!.id);
  });

  it('구약/신약 필터는 both 시대 지명을 모두 포함한다', () => {
    const bothIds = ISRAEL_PLACES.filter((p) => p.era === 'both').map((p) => p.id);
    expect(bothIds.length).toBeGreaterThan(0);

    const otResult = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      era: 'old-testament',
    });
    const ntResult = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      era: 'new-testament',
    });
    const bothOnly = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      era: 'both',
    });

    for (const id of bothIds) {
      expect(otResult.map((p) => p.id)).toContain(id);
      expect(ntResult.map((p) => p.id)).toContain(id);
    }

    expect(otResult.every((p) => p.era === 'old-testament' || p.era === 'both')).toBe(true);
    expect(ntResult.every((p) => p.era === 'new-testament' || p.era === 'both')).toBe(true);
    expect(bothOnly.every((p) => p.era === 'both')).toBe(true);
  });

  it('카테고리와 지역 필터를 정확히 적용한다', () => {
    const mountains = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      category: 'mountain',
    });
    expect(mountains.length).toBeGreaterThan(0);
    expect(mountains.every((p) => p.category === 'mountain')).toBe(true);

    const plannedRegion = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      region: 'roman-empire',
    });
    expect(plannedRegion).toEqual([]);
  });

  it('일치 결과가 없을 때 빈 배열을 반환한다', () => {
    const result = filterPlaces(ISRAEL_PLACES, {
      ...BASE_FILTER,
      query: '존재하지않는성경지명XYZ999',
    });
    expect(result).toEqual([]);
  });

  it('특수문자 및 매우 긴 검색어에서도 예외 없이 안전하게 동작한다', () => {
    const trickyQueries = [
      '.*+?^${}()|[]\\',
      '<script>alert(1)</script>',
      '   ',
      'a'.repeat(5000),
      '예루살렘'.repeat(500),
    ];

    for (const query of trickyQueries) {
      expect(() =>
        filterPlaces(ISRAEL_PLACES, { ...BASE_FILTER, query }),
      ).not.toThrow();
    }

    expect(filterPlaces(ISRAEL_PLACES, { ...BASE_FILTER, query: '.*+?^${}()|[]\\' })).toEqual(
      [],
    );
    expect(filterPlaces(ISRAEL_PLACES, { ...BASE_FILTER, query: '   ' })).toHaveLength(
      ISRAEL_PLACES.length,
    );
  });

  it('alias가 없는 장소 객체도 안전하게 검색한다', () => {
    const minimalPlace: BiblePlace = {
      id: 'test-place',
      nameKo: '테스트 마을',
      nameEn: 'Test Village',
      region: 'israel-core',
      era: 'new-testament',
      category: 'city',
      lat: 31.7,
      lng: 35.2,
      elevationMeters: 300,
      scaleCompare: '남산과 비슷한 높이',
      youthInsight: '테스트용 지형 인사이트',
      camera: { zoom: 11, pitch: 55, bearing: 0 },
      summary: '테스트 요약',
      verses: [
        {
          id: 'v1',
          reference: '요 1:1',
          osis: 'John.1.1',
          translation: 'SUMMARY',
          text: '태초의 말씀에 대한 요약',
        },
      ],
      certainty: 'probable',
    };

    expect(filterPlaces([minimalPlace], { ...BASE_FILTER, query: '테스트' })).toHaveLength(1);
    expect(filterPlaces([minimalPlace], { ...BASE_FILTER, query: '없음' })).toHaveLength(0);
  });
});
