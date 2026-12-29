import { useCallback, useMemo, useState } from 'react';
import type { SceneHotspot, SceneViewpoint } from '../../../types/bibleMap';
import type { GenericSceneViewerProps } from '../registry';
import {
  SceneViewerShell,
  type SceneTerrainLabel,
} from '../shared/SceneViewerShell';
import { BETHLEHEM_LANDMARKS } from './bethlehemMath';
import { buildBethlehemWorld } from './bethlehemWorld';

const VIEWPOINTS: readonly SceneViewpoint[] = [
  {
    id: 'bth-overview',
    labelKo: '베들레헴 언덕 전경',
    subtitle: 'BC 6~4년경 유다 산지의 56채 석조 마을과 계단식 밭',
    verseRef: '미가 5:2',
    verseText: '베들레헴 에브라다야 너는 유다 족속 중에 작을지라도 이스라엘을 다스릴 자가 네게서 내게로 나올 것이라',
    translation: 'KRV',
    youthInsight: '헤롯 사망(BC 4년) 이전의 살아 숨 쉬는 유다 산촌입니다. 4세기 탄생교회를 제외한 당대 석조 가옥·골목·감람숲·동굴 구유 전승을 담았습니다.',
    cameraPosition: [148, 134, 198],
    cameraTarget: [-28, 42, 10],
    recommendedAtmosphere: 'day',
  },
  {
    id: 'bth-manger',
    labelKo: '동굴 구유 (전승)',
    subtitle: '소·나귀·구유·등불과 상단 [성탄의 밤 별빛]',
    verseRef: '누가복음 2:7',
    verseText: '첫아들을 낳아 강보로 싸서 구유에 뉘었으니 이는 여관에 있을 곳이 없었기 때문입니다.',
    translation: 'SUMMARY',
    youthInsight: '유대 산지의 가옥은 바위 동굴을 가축 우리로 함께 사용했고, 구유는 돌이나 나무에 짚을 채워 만들었습니다.',
    cameraPosition: [52, 82, 58],
    cameraTarget: [BETHLEHEM_LANDMARKS.caveManger[0] + 10, BETHLEHEM_LANDMARKS.caveManger[1] + 16, BETHLEHEM_LANDMARKS.caveManger[2]],
  },
  {
    id: 'bth-shepherds',
    labelKo: '목자들의 들판',
    subtitle: '망대(믹달 에델)·양 우리·모닥불·양 떼',
    verseRef: '누가복음 2:10-11',
    verseText: '천사는 목자들에게 다윗의 고향 베들레헴에 구원자 곧 그리스도 주님이 태어나셨다고 알렸습니다.',
    translation: 'SUMMARY',
    youthInsight: '당대 가장 낮게 여겨지던 목자들에게 역사의 가장 큰 복음이 제일 먼저 선포되었습니다.',
    cameraPosition: [222, 42, 118],
    cameraTarget: [BETHLEHEM_LANDMARKS.shepherdsField[0] - 42, 38, BETHLEHEM_LANDMARKS.shepherdsField[2]],
    recommendedAtmosphere: 'night',
  },
];

const HOTSPOTS: readonly SceneHotspot[] = [
  {
    id: 'hs-bth-manger',
    titleKo: '동굴 구유 (전승)',
    subtitleKo: 'BC 6~4년경 · 소·나귀·나무 구유·등불',
    position: [BETHLEHEM_LANDMARKS.caveManger[0] + 9, BETHLEHEM_LANDMARKS.caveManger[1] + 14, BETHLEHEM_LANDMARKS.caveManger[2]],
    cameraPosition: [52, 82, 58],
    cameraTarget: [BETHLEHEM_LANDMARKS.caveManger[0] + 10, BETHLEHEM_LANDMARKS.caveManger[1] + 16, BETHLEHEM_LANDMARKS.caveManger[2]],
    verseRef: '누가복음 2:12',
    verseText: '천에 싸인 채 구유에 누워 있는 아기를 찾는 것이 하나님이 주신 표적이라고 전했습니다.',
    translation: 'SUMMARY',
    youthInsight: '4세기 이후 세워진 예수탄생교회를 제외하고 1세기 이전 동굴 마구간 양식으로 복원했습니다.',
    accentColor: '#ffe08a',
    certainty: 'traditional',
    sourceNote: '베들레헴 석회암 동굴 구유 전승(탄생교회 제외, BC 6~4년경)',
  },
  {
    id: 'hs-bth-shep',
    titleKo: '목자들의 들판',
    subtitleKo: '돌 망대 · 양 우리 · 28마리 양 떼 · 모닥불',
    position: [BETHLEHEM_LANDMARKS.shepherdsField[0], 30, BETHLEHEM_LANDMARKS.shepherdsField[2]],
    cameraPosition: [222, 42, 118],
    cameraTarget: [BETHLEHEM_LANDMARKS.shepherdsField[0] - 42, 38, BETHLEHEM_LANDMARKS.shepherdsField[2]],
    verseRef: '누가복음 2:8-14',
    verseText: '하늘의 천군 천사가 높은 곳에서는 하나님께 영광이요, 땅에서는 주님의 은혜를 입은 이들에게 평화가 임하기를 노래했습니다.',
    translation: 'SUMMARY',
    youthInsight: '베들레헴 동쪽 경사면 아래 펼쳐진 들판에서 밤을 지키던 목자들이 천사의 찬송을 들었습니다.',
    accentColor: '#e5b869',
    certainty: 'traditional',
    sourceNote: '베이트 사후르(목자들의 들판) 전승 지형 모식 재현',
  },
];

const TERRAIN_LABELS: readonly SceneTerrainLabel[] = [
  { id: 'bth-vil', labelKo: '베들레헴 마을', position: [-95, 108, 0] },
  { id: 'bth-fld', labelKo: '목자들의 들판', position: [155, 32, 35] },
];

export default function BethlehemSceneViewer({
  atmosphere,
  onChangeAtmosphere,
  onExit,
}: GenericSceneViewerProps) {
  const [starNight, setStarNight] = useState(false);

  const buildWorld = useCallback(
    (quality: 'standard' | 'cinematic', shared: Parameters<typeof buildBethlehemWorld>[1]) =>
      buildBethlehemWorld(quality, shared, starNight),
    [starNight],
  );

  const eventToggles = useMemo(
    () => [
      {
        id: 'bethlehem-star',
        labelKo: starNight ? '성탄의 밤 별빛 ON' : '성탄의 밤 별빛',
        active: starNight,
        onToggle: () => {
          setStarNight((prev) => {
            const next = !prev;
            onChangeAtmosphere(next ? 'night' : 'day');
            return next;
          });
        },
      },
    ],
    [starNight, onChangeAtmosphere],
  );

  return (
    <SceneViewerShell
      titleKo="베들레헴 · 성탄의 언덕"
      eraLabel="BC 6~4년경 · 예수 탄생"
      disclaimerNote="고증 안내: 헤롯 대왕 사망(BC 4년) 이전인 BC 6~4년경 기준이며, 4세기 예수탄생교회를 제외한 동굴 구유 전승(traditional)으로 표현했습니다."
      defaultViewpointId="bth-overview"
      viewpoints={VIEWPOINTS}
      hotspots={HOTSPOTS}
      terrainLabels={TERRAIN_LABELS}
      atmosphere={atmosphere}
      onChangeAtmosphere={onChangeAtmosphere}
      onExit={onExit}
      buildWorld={buildWorld}
      worldKey={starNight ? 'star' : 'day'}
      eventToggles={eventToggles}
      cameraBoundsHalf={580}
      shadowConfig={{ sunDistance: 950, near: 280, far: 1650, extents: [180, 380, 740] }}
      minDistance={10}
      maxDistance={1400}
    />
  );
}
