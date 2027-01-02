import { useCallback, useMemo, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { CARMEL_LANDMARKS } from './carmelMath';
import { buildCarmelWorld } from './carmelWorld';

const ALTAR_CAMERA: [number, number, number] = [-43, 152.6, 17];
const ALTAR_TARGET: [number, number, number] = [CARMEL_LANDMARKS.elijahAltar[0] + 1, 149.2, CARMEL_LANDMARKS.elijahAltar[2]];

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'car-overview',
    labelKo: '갈멜산 무흐라카',
    subtitle: '지중해와 이스르엘 평원이 함께 내려다보이는 480m 능선',
    verseRef: '열왕기상 18:21',
    verseText: '엘리야가 모든 백성에게 나아가 너희가 어느 때까지 둘 사이에서 머뭇머뭇 하려느냐 외쳤습니다.',
    translation: 'SUMMARY',
    youthInsight: '전승 위치인 무흐라카(약 480m)는 서쪽으로 지중해가, 동쪽으로 이스르엘 평원과 기손 시내가 동시에 보입니다.',
    cameraPosition: [14, 206, 136],
    cameraTarget: [0, 138, -12],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'car-altar',
    labelKo: '12돌 제단 · 불의 응답',
    subtitle: '상단 [하늘의 불 내리기]를 누르면 불기둥이 제단에 내립니다',
    recommendedAtmosphere: 'sunset',
    verseRef: '열왕기상 18:38',
    verseText: '이에 여호와의 불이 내려서 번제물과 나무와 돌과 흙을 태우고 또 도랑의 물을 핥은지라',
    translation: 'KRV',
    youthInsight: '저녁 소제를 드릴 무렵이었습니다. 불은 제물과 나무, 돌과 흙까지 태웠고 도랑의 물도 핥아 말렸습니다. 백성은 이를 보고 얼굴을 땅에 대고 엎드렸습니다(18:39).',
    cameraPosition: ALTAR_CAMERA,
    cameraTarget: ALTAR_TARGET,
  },
  {
    id: 'car-cloud',
    labelKo: '바다의 작은 구름',
    subtitle: '불이 내린 뒤, 수평선의 작은 구름이 큰 비구름으로 자랍니다',
    verseRef: '열왕기상 18:44',
    verseText: '일곱 번째 이르러서는 바다에서 사람의 손 만한 작은 구름이 일어난다고 보고했습니다.',
    translation: 'SUMMARY',
    youthInsight: '엘리야가 응답이 올 때까지 일곱 번 기도한 끝에 지중해 수평선에서 비의 징조가 나타났습니다. 본문에서는 불이 내린 다음의 일이라, 이 현장에서도 불을 내린 뒤에 구름이 커집니다.',
    cameraPosition: [-66, 158, 26],
    cameraTarget: [-420, 122, -24],
    recommendedAtmosphere: 'sunset',
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-car-elijah',
    titleKo: '엘리야의 12돌 제단',
    subtitleKo: '열두 지파의 돌 · 통 넷으로 세 번 부은 물 · 도랑',
    position: [CARMEL_LANDMARKS.elijahAltar[0], 152, 0],
    cameraPosition: ALTAR_CAMERA,
    cameraTarget: ALTAR_TARGET,
    verseRef: '열왕기상 18:31-38',
    verseText: '야곱의 아들들의 지파 수를 따라 열두 돌을 취해 제단을 쌓고 여호와께 응답을 구했습니다.',
    translation: 'SUMMARY',
    youthInsight: '분열된 북이스라엘과 남유다 모두가 여전히 한 언약 백성임을 상징하는 12돌 제단입니다.',
    accentColor: '#ff8a24',
    certainty: 'traditional',
    sourceNote: '위치는 무흐라카(약 480m) 전승을 따름. 본문은 산의 어느 지점인지 밝히지 않음. 제단 크기와 모양은 추정',
  },
  {
    id: 'hs-car-baal',
    titleKo: '바알의 제단',
    subtitleKo: '아침부터 저녁까지 아무 응답도 없었던 제단',
    position: [CARMEL_LANDMARKS.baalAltar[0], 153, 12],
    cameraPosition: [46, 156, 36],
    cameraTarget: [CARMEL_LANDMARKS.baalAltar[0], 147.5, 12],
    verseRef: '열왕기상 18:29',
    verseText: '저녁 소제 드릴 때까지 미친 듯이 떠들었으나 아무 소리도, 응답도 없었습니다.',
    translation: 'SUMMARY',
    youthInsight: '풍요와 비의 신이라 불리던 바알 앞에서 진짜 생명과 비의 주인이 누구신지 드러났습니다.',
    accentColor: '#94a3b8',
    certainty: 'traditional',
    sourceNote: '왕상 18장 본문에 따른 모식 배치. 두 제단의 거리와 바알 제단의 모양은 추정. 선지자 450명은 62명으로 줄여 표현',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'car-sea', labelKo: '지중해 (서쪽)', position: [-480, 14, 0] },
  { id: 'car-jez', labelKo: '이스르엘 평원', position: [380, 28, -40] },
  { id: 'car-kis', labelKo: '기손 시내', position: [330, 16, 40] },
  { id: 'car-muh', labelKo: '무흐라카 (~480m)', position: [0, 168, -28] },
];

export default function CarmelSceneViewer({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const [fireSeq, setFireSeq] = useState(0);
  const fireActive = fireSeq > 0;

  const buildWorld = useCallback(
    (quality: 'standard' | 'cinematic', shared: Parameters<typeof buildCarmelWorld>[1]) =>
      buildCarmelWorld(quality, shared, fireActive, fireSeq),
    [fireActive, fireSeq],
  );

  const eventToggles = useMemo(
    () =>
      fireActive
        ? [
            {
              id: 'carmel-fire-replay',
              labelKo: '불 내리기 다시 재생',
              active: true,
              isAction: true,
              onToggle: () => setFireSeq((n) => n + 1),
            },
            {
              id: 'carmel-fire-stop',
              labelKo: '불 끄기',
              active: false,
              onToggle: () => {
                setFireSeq(0);
                onChangeAtmosphere('day');
              },
            },
          ]
        : [
            {
              id: 'carmel-fire-start',
              labelKo: '하늘의 불 내리기',
              active: false,
              onToggle: () => {
                setFireSeq(1);
                onChangeAtmosphere('sunset');
              },
            },
          ],
    [fireActive, onChangeAtmosphere],
  );

  return (
    <SceneViewerShell
      titleKo="갈멜산 · 무흐라카"
      eraLabel="왕상 18장 · 엘리야"
      disclaimerNote="고증 안내: 무흐라카(약 480m)는 전승 위치이며, 본문은 정확한 지점을 밝히지 않습니다. 바다는 실제로 훨씬 멀지만 한눈에 보이도록 거리를 줄였습니다. 3년 가뭄 끝의 마른 산으로 표현했고, 제단 모양과 군중 수는 추정·축약입니다."
      defaultViewpointId="car-overview"
      viewpoints={VIEWPOINTS}
      hotspots={HOTSPOTS}
      terrainLabels={TERRAIN_LABELS}
      atmosphere={atmosphere}
      onChangeAtmosphere={onChangeAtmosphere}
      onExit={onExit}
      buildWorld={buildWorld}
      worldKey={`carmel-${fireSeq}`}
      eventToggles={eventToggles}
      cameraBoundsHalf={650}
      shadowConfig={{ sunDistance: 1050, near: 320, far: 1850, extents: [200, 420, 820] }}
      minDistance={10}
      maxDistance={1500}
    />
  );
}
