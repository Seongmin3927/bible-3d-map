export type RegionId = 'israel-core' | 'roman-empire';

export type TestamentEra = 'old-testament' | 'new-testament' | 'both';

export type PlaceCategory = 'city' | 'mountain' | 'water' | 'wilderness' | 'region';

export type VerseTranslation = 'KRV' | 'SUMMARY' | 'CUSTOM';

export type PlaceCertainty = 'certain' | 'probable' | 'traditional';

export type BasemapId = 'esri-satellite' | 'eox-sentinel2';

export type MapTone = 'satellite' | 'sepia';

export type FontScale = 'md' | 'lg' | 'xl';

export interface CameraView {
  center: [number, number]; // [lng, lat]
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface PlaceCamera {
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface RegionConfig {
  id: RegionId;
  nameKo: string;
  nameEn: string;
  description: string;
  status: 'active' | 'planned';
  initialCamera: CameraView;
  previewNote?: string;
}

export interface BibleVerseRef {
  id: string;
  reference: string;
  osis: string;
  translation: VerseTranslation;
  text: string;
  eventTitle?: string;
}

export interface BiblePlace {
  id: string;
  nameKo: string;
  nameEn: string;
  aliases?: string[];
  region: RegionId;
  era: TestamentEra;
  category: PlaceCategory;
  lat: number;
  lng: number;
  elevationNote?: string;
  camera: PlaceCamera;
  summary: string;
  verses: BibleVerseRef[];
  certainty: PlaceCertainty;
}

export interface FilterState {
  query: string;
  region: RegionId;
  era: 'all' | TestamentEra;
  category: 'all' | PlaceCategory;
}
