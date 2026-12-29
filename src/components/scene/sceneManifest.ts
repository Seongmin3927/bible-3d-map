/**
 * Ultra-lightweight 3D scene manifest imported statically by App.tsx.
 * Zero Three.js imports and zero heavy viewpoint/verse text in the main map bundle!
 */
export interface SceneManifestEntry {
  placeId: string;
  titleKo: string;
  eraLabel: string;
}

export const SCENE_MANIFEST: readonly SceneManifestEntry[] = [
  {
    placeId: 'jerusalem',
    titleKo: '1세기 예루살렘 · 헤롯 성전',
    eraLabel: 'AD 30년경 · 5대 시대 타임라인',
  },
  {
    placeId: 'capernaum',
    titleKo: '가버나움 · 갈릴리 호수',
    eraLabel: 'AD 30년경 · 예수님 공생애',
  },
  {
    placeId: 'mount-sinai',
    titleKo: '시내산 · 광야 성막',
    eraLabel: '출애굽기 · 전승 위치',
  },
  {
    placeId: 'ephesus',
    titleKo: '에베소 · 사도 바울',
    eraLabel: 'AD 55년경 · 3차 전도여행',
  },
];

const MANIFEST_SET = new Set(SCENE_MANIFEST.map((e) => e.placeId));

export function hasManifest3DScene(placeId: string | null | undefined): boolean {
  if (!placeId) return false;
  return MANIFEST_SET.has(placeId.trim().toLowerCase());
}

export function getManifestEntry(
  placeId: string | null | undefined,
): SceneManifestEntry | undefined {
  if (!placeId) return undefined;
  const key = placeId.trim().toLowerCase();
  return SCENE_MANIFEST.find((e) => e.placeId === key);
}
