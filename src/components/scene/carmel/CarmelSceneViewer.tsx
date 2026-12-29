import { useCallback, useMemo, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { CARMEL_LANDMARKS } from './carmelMath';
import { buildCarmelWorld } from './carmelWorld';

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'car-overview',
    labelKo: '갈멜산 무흐라카',
    subtitle: '지중해와 이스르엘 평원이 함께 내려다보이는 480m 능선',
    verseRef: '열왕기상 18:21',
    verseText: '엘리야가 모든 백성에게 나아가 너희가 어느 때까지 둘 사이에서 머뭇머뭇 하려느냐 외쳤습니다.',
    translation: 'SUMMARY',
    youthInsight: '전승 위치인 무흐라카(약 480m)는 서쪽으로 지중해가, 동쪽으로 이스르엘 평원과 기손 시내가 동시에 보입니다.',
    cameraPosition: [148, 224, 172],
    cameraTarget: [-4, 148, 4],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'car-altar',
    labelKo: '12돌 제단 · 불의 응답',
    subtitle: '상단 [하늘의 불]을 누르면 불덩어리가 하늘에서 제단으로 낙하합니다',
    verseRef: '열왕기상 18:38',
    verseText: '이에 여호와의 불이 내려서 번제물과 나무와 돌과 흙을 태우고 또 도랑의 물을 핥은지라',
    translation: 'KRV',
    youthInsight: '하늘에서 내리꽂힌 불덩어리가 제단을 사르고 물 도랑에서 수증기가 솟구치는 장면을 연속 시퀀스로 재현했습니다.',
    cameraPosition: [-66, 174, 58],
    cameraTarget: [CARMEL_LANDMARKS.elijahAltar[0] + 2, 152, CARMEL_LANDMARKS.elijahAltar[2]],
  },
  {
    id: 'car-cloud',
    labelKo: '지중해 폭풍 구름',
    subtitle: '3년 반 가뭄 끝에 서쪽 바다에서 몰려온 구름',
    verseRef: '열왕기상 18:44',
    verseText: '일곱 번째 이르러서는 바다에서 사람의 손 만한 작은 구름이 일어난다고 보고했습니다.',
    translation: 'SUMMARY',
    youthInsight: '엘리야가 응답이 올 때까지 일곱 번 기도한 끝에 지중해 수평선에서 큰 비의 징조가 몰려왔습니다.',
    cameraPosition: [-145, 162, 52],
    cameraTarget: [-435, 118, -22],
    recommendedAtmosphere: 'sunset',
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-car-elijah',
    titleKo: '엘리야의 12돌 제단',
    subtitleKo: '열두 지파의 돌 · 물 항아리 4개 · 물 도랑',
    position: [CARMEL_LANDMARKS.elijahAltar[0], 158, 0],
    cameraPosition: [-66, 174, 58],
    cameraTarget: [CARMEL_LANDMARKS.elijahAltar[0] + 2, 152, 0],
    verseRef: '열왕기상 18:31-38',
    verseText: '야곱의 아들들의 지파 수를 따라 열두 돌을 취해 제단을 쌓고 여호와께 응답을 구했습니다.',
    translation: 'SUMMARY',
    youthInsight: '분열된 북이스라엘과 남유다 모두가 여전히 한 언약 백성임을 상징하는 12돌 제단입니다.',
    accentColor: '#ff8a24',
    certainty: 'traditional',
    sourceNote: '갈멜산 무흐라카(El-Muhraka, 약 480m) 전승 위치 기준',
  },
  {
    id: 'hs-car-baal',
    titleKo: '바알의 제단',
    subtitleKo: '아침부터 저녁까지 아무 응답도 없었던 제단',
    position: [CARMEL_LANDMARKS.baalAltar[0], 156, 12],
    cameraPosition: [68, 168, 52],
    cameraTarget: [CARMEL_LANDMARKS.baalAltar[0], 149, 12],
    verseRef: '열왕기상 18:29',
    verseText: '저녁 소제 드릴 때까지 미친 듯이 떠들었으나 아무 소리도, 응답도 없었습니다.',
    translation: 'SUMMARY',
    youthInsight: '풍요와 비의 신이라 불리던 바알 앞에서 진짜 생명과 비의 주인이 누구신지 드러났습니다.',
    accentColor: '#94a3b8',
    certainty: 'traditional',
    sourceNote: '왕상 18장 대결 구도 모식 배치',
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
      disclaimerNote="고증 안내: 전승 위치(무흐라카 약 480m) 기준입니다. 서쪽 지중해와 동쪽 이스르엘 평원·기손 시내를 한눈에 조망하도록 거리를 단순화했습니다."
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
