import type { RegionConfig, RegionId } from '../types/bibleMap';

export const DEFAULT_REGION_ID: RegionId = 'israel-core';

export const REGIONS: RegionConfig[] = [
  {
    id: 'israel-core',
    nameKo: '이스라엘 핵심',
    nameEn: 'Israel Core',
    description: '갈릴리·사마리아·유다·사해·시내산 등 구약과 신약의 핵심 성경 지형 30곳',
    status: 'active',
    initialCamera: {
      center: [35.22, 31.85],
      zoom: 7.6,
      pitch: 54,
      bearing: -12,
    },
  },
  {
    id: 'roman-empire',
    nameKo: '로마 전역 (준비 중)',
    nameEn: 'Roman Empire (Planned)',
    description: '안디옥·에베소·빌립보·고린도·로마 등 바울 전도여행과 초대교회 확장 무대',
    status: 'planned',
    initialCamera: {
      center: [21.5, 38.8],
      zoom: 4.4,
      pitch: 38,
      bearing: 0,
    },
    previewNote:
      '현재 버전은 이스라엘·인접 중동 핵심 30곳이 활성화되어 있습니다. 추후 src/data/places/roman-empire.ts 데이터를 연결하면 엔진 수정 없이 지중해 로마 전역과 바울의 전도여행 경로로 확장할 수 있습니다.',
  },
];

export function getRegionById(id: 'all' | RegionId): RegionConfig | undefined {
  if (id === 'all') return undefined;
  return REGIONS.find((region) => region.id === id);
}
