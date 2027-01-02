export type RegionId = 'israel-core' | 'roman-empire' | 'exodus-mesopotamia';

export type TestamentEra = 'old-testament' | 'new-testament' | 'both';

export type PlaceCategory = 'city' | 'mountain' | 'water' | 'wilderness' | 'region';

export type VerseTranslation = 'KRV' | 'SUMMARY' | 'CUSTOM';

export type PlaceCertainty = 'certain' | 'probable' | 'traditional' | 'disputed';

export type BasemapId = 'esri-satellite' | 'eox-sentinel2' | 'esri-shaded-relief';

/** @deprecated Use AtmospherePreset for v2 lighting/sky presets. */
export type MapTone = 'satellite' | 'sepia';

export type AtmospherePreset = 'day' | 'dawn' | 'sunset' | 'night' | 'sepia';

export type ViewPerspective = 'aerial' | 'eye-level';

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

export interface EyeLevelView {
  labelKo: string;
  caption: string;
  camera: CameraView;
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
  elevationMeters: number;
  scaleCompare: string;
  youthInsight: string;
  eyeLevelView?: EyeLevelView;
  camera: PlaceCamera;
  summary: string;
  modernInfo?: string;
  reviewStatus?: 'draft' | 'verified';
  verses: BibleVerseRef[];
  certainty: PlaceCertainty;
}

export interface TourStep {
  id: string;
  placeId: string;
  titleKo: string;
  narration: string;
  verseRef?: string;
  verseSnippet?: string;
  verseTranslation?: VerseTranslation;
  travelMode?: 'walk' | 'sea';
  useEyeLevel?: boolean;
  atmosphere?: AtmospherePreset;
  camera?: CameraView;
  exaggeration?: number;
}

export interface StoryTour {
  id: string;
  titleKo: string;
  subtitle: string;
  era: TestamentEra;
  estimatedMinutes: number;
  accentColor: string;
  steps: TourStep[];
}

export interface ElevationPoint {
  index: number;
  distanceKm: number;
  lng: number;
  lat: number;
  elevationMeters: number;
  sampledFromTerrain: boolean;
}

export interface KoreaComparison {
  distanceCompare: string;
  elevationCompare: string;
}

export interface WalkingStats {
  straightKm: number;
  walkKm: number;
  walkHours: number;
  walkDays: number;
}

export interface TerrainProfileResult {
  fromPlace: BiblePlace;
  toPlace: BiblePlace;
  points: ElevationPoint[];
  minElevationMeters: number;
  maxElevationMeters: number;
  elevationDiffMeters: number;
  gainMeters: number;
  lossMeters: number;
  walking: WalkingStats;
  comparison: KoreaComparison;
  usedLiveTerrainCount: number;
}

export interface ComparePairPreset {
  id: string;
  fromId: string;
  toId: string;
  labelKo: string;
  subtitle: string;
}

export interface FilterState {
  query: string;
  region: 'all' | RegionId;
  era: 'all' | TestamentEra;
  category: 'all' | PlaceCategory;
}

export interface SceneViewpoint {
  id: string;
  labelKo: string;
  subtitle: string;
  verseRef: string;
  verseText: string;
  translation: VerseTranslation;
  youthInsight: string;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  recommendedAtmosphere?: AtmospherePreset;
}

export interface SceneHotspot {
  id: string;
  titleKo: string;
  subtitleKo: string;
  position: [number, number, number];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  verseRef: string;
  verseText: string;
  translation: VerseTranslation;
  youthInsight: string;
  accentColor: string;
  certainty?: PlaceCertainty;
  sourceNote?: string;
}

export interface BiblicalSceneConfig {
  placeId: string;
  titleKo: string;
  eraLabel: string;
  glbUrl: string;
  dracoPath: string;
  modelTriangles: number;
  modelSizeLabel: string;
  defaultViewpointId: string;
  altarLightPosition?: [number, number, number];
  viewpoints: SceneViewpoint[];
  hotspots: SceneHotspot[];
}
