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
    color: '#f59e0b',
    bgClass: 'bg-amber-500/15',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400/35',
    dotClass: 'bg-amber-400',
  },
  mountain: {
    labelKo: '산',
    chipLabelKo: '산',
    color: '#10b981',
    bgClass: 'bg-emerald-500/15',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-400/35',
    dotClass: 'bg-emerald-400',
  },
  water: {
    labelKo: '바다·강',
    chipLabelKo: '바다·강',
    color: '#38bdf8',
    bgClass: 'bg-sky-500/15',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/35',
    dotClass: 'bg-sky-400',
  },
  wilderness: {
    labelKo: '광야',
    chipLabelKo: '광야',
    color: '#fb923c',
    bgClass: 'bg-orange-500/15',
    textClass: 'text-orange-300',
    borderClass: 'border-orange-400/35',
    dotClass: 'bg-orange-400',
  },
  region: {
    labelKo: '지역',
    chipLabelKo: '지역',
    color: '#a78bfa',
    bgClass: 'bg-violet-500/15',
    textClass: 'text-violet-300',
    borderClass: 'border-violet-400/35',
    dotClass: 'bg-violet-400',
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
    badgeClass: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  },
  probable: {
    labelKo: '유력',
    description: '학계에서 가장 유력하게 비정되는 장소입니다.',
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
  },
  traditional: {
    labelKo: '전승',
    description: '교회사·지역 전승으로 이어져 온 장소입니다.',
    badgeClass: 'border-stone-400/40 bg-stone-500/20 text-stone-300',
  },
};

export const TRANSLATION_META: Record<
  VerseTranslation,
  { labelKo: string; badgeClass: string }
> = {
  KRV: {
    labelKo: '개역한글',
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
  },
  SUMMARY: {
    labelKo: '설교 요약',
    badgeClass: 'border-stone-600/80 bg-stone-800/80 text-stone-300',
  },
  CUSTOM: {
    labelKo: '사용자 입력',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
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
