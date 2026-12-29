import type {
  PlaceCategory,
  PlaceCertainty,
  TestamentEra,
  VerseTranslation,
} from '../../types/bibleMap';

export interface CategoryMeta {
  labelKo: string;
  chipLabelKo: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
}

export const CATEGORY_META: Record<PlaceCategory, CategoryMeta> = {
  city: {
    labelKo: '도시',
    chipLabelKo: '도시',
    color: '#e5b869',
    bgClass: 'bg-white/[0.08]',
    textClass: 'text-[#f0d095]',
    borderClass: 'border-white/[0.14]',
    dotClass: 'bg-[#e5b869]',
  },
  mountain: {
    labelKo: '산',
    chipLabelKo: '산',
    color: '#7cc4a6',
    bgClass: 'bg-white/[0.08]',
    textClass: 'text-[#bfe4d4]',
    borderClass: 'border-white/[0.14]',
    dotClass: 'bg-[#7cc4a6]',
  },
  water: {
    labelKo: '바다·강',
    chipLabelKo: '바다·강',
    color: '#74b9e8',
    bgClass: 'bg-white/[0.08]',
    textClass: 'text-[#b7dbf4]',
    borderClass: 'border-white/[0.14]',
    dotClass: 'bg-[#74b9e8]',
  },
  wilderness: {
    labelKo: '광야',
    chipLabelKo: '광야',
    color: '#de9a70',
    bgClass: 'bg-white/[0.08]',
    textClass: 'text-[#f0cdb6]',
    borderClass: 'border-white/[0.14]',
    dotClass: 'bg-[#de9a70]',
  },
  region: {
    labelKo: '지역',
    chipLabelKo: '지역',
    color: '#a8a2e6',
    bgClass: 'bg-white/[0.08]',
    textClass: 'text-[#d4d1f4]',
    borderClass: 'border-white/[0.14]',
    dotClass: 'bg-[#a8a2e6]',
  },
};

export const CATEGORY_ORDER: readonly PlaceCategory[] = [
  'city',
  'mountain',
  'water',
  'wilderness',
  'region',
];

export const ERA_LABEL: Record<TestamentEra, string> = {
  'old-testament': '구약',
  'new-testament': '신약',
  both: '구약·신약',
};

export const CERTAINTY_META: Record<
  PlaceCertainty,
  { labelKo: string; description: string; badgeClass: string }
> = {
  certain: {
    labelKo: '확정',
    description: '고고학·문헌상 위치가 명확히 확정된 장소입니다.',
    badgeClass: 'bg-white/[0.07] text-[#bfe4d4]',
  },
  probable: {
    labelKo: '유력',
    description: '학계에서 가장 유력하게 비정되는 장소입니다.',
    badgeClass: 'bg-white/[0.07] text-[#f0d095]',
  },
  traditional: {
    labelKo: '전승',
    description: '교회사·지역 전승으로 이어져 온 장소입니다.',
    badgeClass: 'bg-white/[0.07] text-[#a1a1a6]',
  },
  disputed: {
    labelKo: '논쟁 중',
    description: '정확한 위치나 연대에 대해 학계의 여러 견해가 병존합니다.',
    badgeClass: 'bg-white/[0.07] text-[#f0cdb6]',
  },
};

export const TRANSLATION_META: Record<
  VerseTranslation,
  { labelKo: string; badgeClass: string }
> = {
  KRV: {
    labelKo: '개역한글',
    badgeClass: 'bg-white/[0.06] text-[#a1a1a6]',
  },
  SUMMARY: {
    labelKo: '설교 요약',
    badgeClass: 'bg-white/[0.06] text-[#a1a1a6]',
  },
  CUSTOM: {
    labelKo: '사용자 입력',
    badgeClass: 'bg-white/[0.06] text-[#b7dbf4]',
  },
};

export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(3)}°${latDir}, ${Math.abs(lng).toFixed(3)}°${lngDir}`;
}

export function formatElevationLabel(meters: number): string {
  const rounded = Math.round(meters);
  if (rounded < 0) {
    return `해저 ${rounded.toLocaleString('ko-KR')}m`;
  }
  if (rounded > 0) {
    return `해발 +${rounded.toLocaleString('ko-KR')}m`;
  }
  return '해수면 0m';
}

export function formatSignedMeters(meters: number): string {
  const rounded = Math.round(meters);
  if (rounded > 0) return `+${rounded.toLocaleString('ko-KR')}m`;
  return `${rounded.toLocaleString('ko-KR')}m`;
}
