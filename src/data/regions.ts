import type { CameraView, RegionConfig, RegionId } from '../types/bibleMap';

export const DEFAULT_REGION_ID: RegionId = 'israel-core';

export const ALL_REGIONS_CAMERA: CameraView = {
  center: [31.5, 34.8],
  zoom: 4.3,
  pitch: 40,
  bearing: 0,
};

export const REGIONS: RegionConfig[] = [
  {
    id: 'israel-core',
    nameKo: '이스라엘·유다',
    nameEn: 'Israel & Judea',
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
    nameKo: '로마·지중해',
    nameEn: 'Roman Empire',
    description: '수리아 안디옥·에베소·빌립보·아덴·고린도·로마 등 바울 전도여행과 초대교회 확장 무대 22곳',
    status: 'active',
    initialCamera: {
      center: [25.0, 38.2],
      zoom: 4.9,
      pitch: 44,
      bearing: 0,
    },
  },
  {
    id: 'exodus-mesopotamia',
    nameKo: '출애굽·메소포타미아',
    nameEn: 'Exodus & Mesopotamia',
    description: '우르·하란·고센·홍해·바벨론·수산·니느웨 등 구약 언약과 포로·귀환의 무대 8곳',
    status: 'active',
    initialCamera: {
      center: [39.5, 31.8],
      zoom: 4.8,
      pitch: 44,
      bearing: 0,
    },
  },
];

export function getRegionById(id: 'all' | RegionId): RegionConfig | undefined {
  if (id === 'all') return undefined;
  return REGIONS.find((region) => region.id === id);
}
